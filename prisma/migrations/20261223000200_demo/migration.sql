BEGIN;
CREATE TABLE public.demo_sessions (
  hash text PRIMARY KEY CHECK (hash ~ '^[a-f0-9]{64}$'),
  generation uuid NOT NULL DEFAULT gen_random_uuid(),
  issuer text NOT NULL, source text NOT NULL,
  design jsonb NOT NULL, step integer NOT NULL CHECK (step BETWEEN 0 AND 3),
  version integer NOT NULL DEFAULT 0, expires timestamptz NOT NULL,
  issued boolean NOT NULL DEFAULT false, due timestamptz, attempts integer NOT NULL DEFAULT 0,
  lease uuid, lease_until timestamptz
);
CREATE UNIQUE INDEX demo_sessions_generation_key ON public.demo_sessions(generation);
CREATE INDEX demo_sessions_expires_idx ON public.demo_sessions(expires);
CREATE INDEX demo_sessions_due_idx ON public.demo_sessions(due);
CREATE TABLE public.demo_actions (
  generation uuid NOT NULL REFERENCES public.demo_sessions(generation) ON DELETE CASCADE ON UPDATE CASCADE,
  key uuid NOT NULL, PRIMARY KEY(generation,key)
);
CREATE TABLE public.demo_counters (
  bucket text PRIMARY KEY, total integer NOT NULL, expires timestamptz NOT NULL
);
CREATE INDEX demo_counters_expires_idx ON public.demo_counters(expires);

-- Fenêtres fixes UTC. Une exception annule aussi les incréments des autres axes.
CREATE FUNCTION public.demo_take(k text, duration integer, ceiling integer) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
DECLARE boundary timestamptz := to_timestamp((floor(extract(epoch FROM now()) / duration)+1)*duration);
BEGIN
  INSERT INTO public.demo_counters AS c VALUES(k,1,boundary)
  ON CONFLICT(bucket) DO UPDATE SET
    total=CASE WHEN c.expires<=now() THEN 1 ELSE c.total+1 END, expires=boundary
    WHERE c.expires<=now() OR c.total<ceiling;
  IF NOT FOUND OR ceiling<1 THEN RAISE EXCEPTION USING ERRCODE='P0401'; END IF;
END $$;

CREATE FUNCTION public.demo_view(s public.demo_sessions) RETURNS jsonb
LANGUAGE sql SET search_path=pg_catalog,pg_temp AS $$
  SELECT jsonb_build_object('design',s.design,'generation',s.generation,'step',s.step,
    'version',s.version,'expires',s.expires,'pending',NOT s.issued OR s.due IS NOT NULL)
$$;

-- Un aller-retour Neon. L'objet, le bail et le résultat sont dérivés de la session verrouillée.
CREATE FUNCTION public.demo_command(fingerprint text, ip text, account text, cmd jsonb, limits jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE
  op text := cmd->>'action';
  s public.demo_sessions;
  clock_at timestamptz := now();
  identity_ip text := ip;
  conflict boolean := false;
BEGIN
  IF op='worker' THEN
    SELECT * INTO s FROM public.demo_sessions
      WHERE issuer=account AND due<=clock_at AND expires>clock_at AND attempts<5
        AND (lease_until IS NULL OR lease_until<=clock_at)
      ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF NOT FOUND THEN RETURN '{}'; END IF;
    identity_ip := s.source;
  ELSE
    SELECT * INTO s FROM public.demo_sessions WHERE hash=fingerprint FOR UPDATE;
    IF NOT FOUND AND op='prepare' AND (cmd->>'fresh')::boolean THEN
      PERFORM public.demo_take('issue:day',86400,(limits->>'day')::int);
      PERFORM public.demo_take('issue:ip:'||ip,3600,(limits->>'ip')::int);
      INSERT INTO public.demo_sessions(hash,issuer,source,design,step,expires)
      VALUES(fingerprint,account,ip,cmd->'design',(cmd->>'step')::int,clock_at+interval '24 hours')
      RETURNING * INTO s;
    END IF;
    IF s.hash IS NULL OR s.expires<=clock_timestamp() OR s.issuer<>account OR
       (op<>'prepare' AND s.generation IS DISTINCT FROM (cmd->>'generation')::uuid)
      THEN RETURN '{"error":"SESSION_INVALID"}'; END IF;
  END IF;

  IF op='end' AND s.version=(cmd->>'version')::int THEN
    DELETE FROM public.demo_sessions WHERE hash=s.hash;
    RETURN '{"ended":true}';
  END IF;
  PERFORM public.demo_take('session:'||s.generation,60,(limits->>'minute')::int);
  PERFORM public.demo_take('actions:day',86400,(limits->>'actionsDay')::int);
  PERFORM public.demo_take('actions:ip:'||identity_ip,3600,(limits->>'actionsIp')::int);

  IF op='prepare' THEN
    RETURN jsonb_build_object('state',public.demo_view(s));
  END IF;
  IF op<>'worker' THEN
    conflict := s.version IS DISTINCT FROM (cmd->>'version')::int OR s.lease_until>clock_at;
    IF coalesce(conflict,false) OR op='end' OR
      (op<>'open' AND op<>CASE WHEN s.step=3 THEN 'restart' WHEN s.step=2 THEN 'give' ELSE 'visit' END)
    THEN RETURN jsonb_build_object('state',public.demo_view(s),'stale',true); END IF;
    IF op<>'open' THEN
      INSERT INTO public.demo_actions VALUES(s.generation,(cmd->>'key')::uuid) ON CONFLICT DO NOTHING;
      IF NOT FOUND THEN RETURN jsonb_build_object('state',public.demo_view(s),'stale',true); END IF;
      UPDATE public.demo_sessions SET step=(step+1)%4, version=version+1,
        due=coalesce(due,clock_at)
        WHERE hash=s.hash RETURNING * INTO s;
    ELSIF NOT s.issued AND s.due IS NULL THEN
      UPDATE public.demo_sessions SET due=clock_at WHERE hash=s.hash RETURNING * INTO s;
    END IF;
  END IF;
  IF s.due<=clock_at AND s.attempts<5 THEN
    UPDATE public.demo_sessions SET lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '30 seconds',
      attempts=attempts+1 WHERE hash=s.hash RETURNING * INTO s;
    RETURN jsonb_build_object('state',public.demo_view(s),'lease',s.lease,'issued',s.issued);
  END IF;
  RETURN jsonb_build_object('state',public.demo_view(s),'issued',s.issued);
EXCEPTION WHEN SQLSTATE 'P0401' THEN RETURN '{"error":"RATE_LIMITED"}';
END $$;

CREATE FUNCTION public.demo_finish(subject uuid, token uuid, revision integer, ok boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE s public.demo_sessions;
BEGIN
  UPDATE public.demo_sessions SET lease=NULL,lease_until=NULL,issued=issued OR ok,
    attempts=CASE WHEN ok THEN 0 ELSE attempts END,
    due=CASE WHEN ok THEN NULL ELSE now()+interval '15 seconds' * power(2,attempts-1) END
    WHERE generation=subject AND version=revision AND lease=token
      AND lease_until>clock_timestamp() AND expires>clock_timestamp()
    RETURNING * INTO s;
  IF NOT FOUND THEN RETURN '{"error":"SESSION_INVALID"}'; END IF;
  RETURN jsonb_build_object('state',public.demo_view(s),'issued',s.issued);
END $$;

CREATE FUNCTION public.demo_clean() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE n integer; m integer;
BEGIN
  DELETE FROM public.demo_sessions WHERE hash IN
    (SELECT hash FROM public.demo_sessions WHERE expires<=now() ORDER BY expires LIMIT 25 FOR UPDATE SKIP LOCKED);
  GET DIAGNOSTICS n=ROW_COUNT;
  DELETE FROM public.demo_counters WHERE bucket IN
    (SELECT bucket FROM public.demo_counters WHERE expires<=now() ORDER BY expires LIMIT 250 FOR UPDATE SKIP LOCKED);
  GET DIAGNOSTICS m=ROW_COUNT;
  RETURN n+m;
END $$;

REVOKE ALL ON public.demo_sessions,public.demo_actions,public.demo_counters FROM PUBLIC;
REVOKE ALL ON FUNCTION public.demo_take(text,integer,integer),public.demo_view(public.demo_sessions),
  public.demo_command(text,text,text,jsonb,jsonb),public.demo_finish(uuid,uuid,integer,boolean),
  public.demo_clean() FROM PUBLIC;
COMMIT;
