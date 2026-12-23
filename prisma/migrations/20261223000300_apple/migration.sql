BEGIN;
-- File distincte : les tables et les vues historiques restent exclusivement Google.
CREATE OR REPLACE FUNCTION public.demo_command(fingerprint text, ip text, account text, cmd jsonb, limits jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE
  trial boolean := account LIKE 'apple:%';
  prefix text := CASE WHEN trial THEN 'apple:' ELSE '' END;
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
      PERFORM public.demo_take(prefix||'issue:day',86400,(limits->>'day')::int);
      PERFORM public.demo_take(prefix||'issue:ip:'||ip,3600,(limits->>'ip')::int);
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
  PERFORM public.demo_take(prefix||'session:'||s.generation,60,(limits->>'minute')::int);
  PERFORM public.demo_take(prefix||'actions:day',86400,(limits->>'actionsDay')::int);
  PERFORM public.demo_take(prefix||'actions:ip:'||identity_ip,3600,(limits->>'actionsIp')::int);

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
  -- L'état Apple est lu directement. La file des terminaux assure la reprise.
  IF trial THEN
    UPDATE public.demo_sessions SET due=NULL,issued=true WHERE hash=s.hash RETURNING * INTO s;
    RETURN jsonb_build_object('state',public.demo_view(s),'issued',true);
  END IF;
  IF s.due<=clock_at AND s.attempts<5 THEN
    UPDATE public.demo_sessions SET lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '30 seconds',
      attempts=attempts+1 WHERE hash=s.hash RETURNING * INTO s;
    RETURN jsonb_build_object('state',public.demo_view(s),'lease',s.lease,'issued',s.issued);
  END IF;
  RETURN jsonb_build_object('state',public.demo_view(s),'issued',s.issued);
EXCEPTION WHEN SQLSTATE 'P0401' THEN RETURN '{"error":"RATE_LIMITED"}';
END $$;

CREATE SCHEMA apple;
REVOKE ALL ON SCHEMA apple FROM PUBLIC;
CREATE TABLE apple.clock (singleton boolean PRIMARY KEY CHECK(singleton), stamp bigint NOT NULL,
 modified timestamptz NOT NULL, ambiguous boolean NOT NULL);
INSERT INTO apple.clock VALUES(true,0,'epoch',false);
-- Contrairement à nextval, le verrou de ligne est gardé jusqu'au commit.
CREATE FUNCTION apple.tick() RETURNS apple.clock LANGUAGE sql AS $$
 UPDATE apple.clock SET stamp=stamp+1,
   ambiguous=date_trunc('second',clock_timestamp())<=modified,
   modified=greatest(modified,date_trunc('second',clock_timestamp())) RETURNING *
$$;

CREATE TABLE apple.passes (
 serial uuid PRIMARY KEY DEFAULT gen_random_uuid(), scope text NOT NULL,
 card uuid REFERENCES public.cards(id), program uuid REFERENCES public.programs(id),
 demo uuid REFERENCES public.demo_sessions(generation) ON DELETE CASCADE,
 CHECK ((card IS NOT NULL AND program IS NOT NULL AND demo IS NULL)
     OR (card IS NULL AND program IS NULL AND demo IS NOT NULL)),
 UNIQUE(scope,card), UNIQUE(scope,demo), stamp bigint NOT NULL, modified timestamptz NOT NULL, ambiguous boolean NOT NULL
);
CREATE INDEX ON apple.passes(card);
CREATE INDEX ON apple.passes(program);
CREATE INDEX ON apple.passes(demo);
CREATE TABLE apple.designs (
 program uuid PRIMARY KEY REFERENCES public.programs(id), stamp bigint NOT NULL, modified timestamptz NOT NULL, ambiguous boolean NOT NULL
);
CREATE TABLE apple.registrations (
 serial uuid REFERENCES apple.passes ON DELETE CASCADE, device text NOT NULL, push text NOT NULL,
 PRIMARY KEY(serial,device), registered bigint NOT NULL, sent bigint NOT NULL DEFAULT 0,
 target bigint NOT NULL DEFAULT 0, attempts int NOT NULL DEFAULT 0, due timestamptz NOT NULL DEFAULT now(),
 lease uuid, until_at timestamptz
);
CREATE INDEX ON apple.registrations(device);
CREATE INDEX ON apple.registrations(due);
CREATE VIEW apple.current_pass AS
 SELECT p.*, greatest(p.stamp,d.stamp) AS revision,greatest(p.modified,d.modified) AS changed,
   CASE WHEN d.stamp>p.stamp THEN d.ambiguous ELSE p.ambiguous END AS uncertain
 FROM apple.passes p LEFT JOIN apple.designs d USING(program)
 LEFT JOIN public.demo_sessions s ON s.generation=p.demo
 WHERE p.demo IS NULL OR s.expires>now();

CREATE FUNCTION apple.changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE v apple.clock;
BEGIN
 IF TG_TABLE_NAME='programs' THEN
   IF EXISTS(SELECT FROM apple.passes WHERE program=NEW.id) THEN
     v:=apple.tick();
     INSERT INTO apple.designs VALUES(NEW.id,v.stamp,v.modified,v.ambiguous)
       ON CONFLICT(program) DO UPDATE SET stamp=excluded.stamp,modified=excluded.modified,ambiguous=excluded.ambiguous;
   END IF;
 ELSIF TG_TABLE_NAME='cards' THEN
   IF EXISTS(SELECT FROM apple.passes WHERE card=NEW.id) THEN
     v:=apple.tick();
     UPDATE apple.passes SET stamp=v.stamp,modified=v.modified,ambiguous=v.ambiguous WHERE card=NEW.id;
   END IF;
 ELSIF NEW.issuer LIKE 'apple:%' THEN
   v:=apple.tick();
   UPDATE apple.passes SET stamp=v.stamp,modified=v.modified,ambiguous=v.ambiguous WHERE demo=NEW.generation;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER apple_card AFTER UPDATE OF version,status,qr_version ON public.cards
 FOR EACH ROW EXECUTE FUNCTION apple.changed();
CREATE TRIGGER apple_design AFTER UPDATE ON public.programs
 FOR EACH ROW WHEN (NEW.revision<>OLD.revision) EXECUTE FUNCTION apple.changed();
CREATE TRIGGER apple_demo AFTER UPDATE OF version ON public.demo_sessions
 FOR EACH ROW EXECUTE FUNCTION apple.changed();

CREATE FUNCTION public.apple_issue(ns text, target uuid, fingerprint text, trial boolean)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE v apple.clock; pid uuid; result uuid;
BEGIN
 IF trial THEN
   PERFORM FROM public.demo_sessions WHERE generation=target AND hash=fingerprint
     AND issuer='apple:'||ns AND expires>clock_timestamp() FOR UPDATE;
   IF NOT FOUND THEN RETURN NULL; END IF;
   SELECT serial INTO result FROM apple.passes WHERE scope=ns AND demo=target;
 ELSE
   SELECT c.program_id INTO pid FROM public.cards c
     JOIN public.card_sessions s ON (s.card_id,s.merchant_id)=(c.id,c.merchant_id)
     JOIN public.programs p ON p.id=c.program_id AND p.merchant_id=c.merchant_id
     WHERE c.id=target AND s.session_hash=fingerprint AND s.revoked_at IS NULL
       AND s.expires_at>clock_timestamp() AND c.status='ACTIVE' AND p.status='ACTIVE'
       AND public.shop_writable(c.merchant_id) FOR UPDATE OF c FOR SHARE OF p;
   IF NOT FOUND THEN RETURN NULL; END IF;
   SELECT serial INTO result FROM apple.passes WHERE scope=ns AND card=target;
 END IF;
 IF result IS NULL THEN
   v:=apple.tick();
   INSERT INTO apple.passes(scope,card,program,demo,stamp,modified,ambiguous)
     VALUES(ns,CASE WHEN NOT trial THEN target END,pid,CASE WHEN trial THEN target END,v.stamp,v.modified,v.ambiguous)
     RETURNING serial INTO result;
 END IF;
 RETURN result;
END $$;

CREATE FUNCTION public.apple_read(ns text, subject uuid) RETURNS jsonb
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT jsonb_build_object('serial',a.serial,'changed',a.changed,'ambiguous',a.uncertain,'revision',a.revision::text,
   'design',coalesce(s.design,jsonb_build_object('merchantName',m.name,'title',p.title,
     'color',p.color,'rewardLabel',p.reward_label,'threshold',p.threshold)),
   'logo',encode(l.png,'base64'),'expires',s.expires,'step',s.step,'blocked',c.status='BLOCKED',
   'balance',c.balance,'lookupCode',c.lookup_code,'qrVersion',c.qr_version,'cardId',c.id,'merchantId',c.merchant_id)
 FROM apple.current_pass a LEFT JOIN public.demo_sessions s ON s.generation=a.demo
 LEFT JOIN public.cards c ON c.id=a.card LEFT JOIN public.merchants m ON m.id=c.merchant_id
 LEFT JOIN public.programs p ON p.id=a.program LEFT JOIN public.program_logos l ON l.id=p.logo_id
 WHERE a.scope=ns AND a.serial=subject
$$;

CREATE FUNCTION public.apple_register(ns text, subject uuid, fingerprint text, encrypted text)
 RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE v apple.clock; rev bigint;
BEGIN
 SELECT revision INTO rev FROM apple.current_pass WHERE scope=ns AND serial=subject;
 IF NOT FOUND THEN RETURN 404; END IF;
 IF encrypted IS NULL THEN
   DELETE FROM apple.registrations WHERE serial=subject AND device=fingerprint;
   RETURN 200;
 END IF;
 v:=apple.tick();
 INSERT INTO apple.registrations(serial,device,push,registered,sent)
   VALUES(subject,fingerprint,encrypted,v.stamp,0) ON CONFLICT DO NOTHING;
 IF FOUND THEN RETURN 201; END IF;
 UPDATE apple.registrations SET push=encrypted,lease=NULL,until_at=NULL,attempts=0,due=now()
   WHERE serial=subject AND device=fingerprint;
 RETURN 200;
END $$;

CREATE FUNCTION public.apple_list(ns text, fingerprint text, since bigint)
 RETURNS TABLE(serial uuid, stamp text) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT a.serial,greatest(a.revision,r.registered)::text FROM apple.current_pass a
 JOIN apple.registrations r USING(serial)
 WHERE a.scope=ns AND r.device=fingerprint AND greatest(a.revision,r.registered)>since
 ORDER BY greatest(a.revision,r.registered) DESC
$$;

-- Chaque page réserve uniquement les appareils en retard, même après un changement commun.
CREATE FUNCTION public.apple_claim(ns text, focus uuid)
 RETURNS TABLE(lease uuid,push text) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH page AS (
   SELECT r.serial,r.device,a.revision FROM apple.registrations r JOIN apple.current_pass a USING(serial)
   WHERE a.scope=ns AND (focus IS NULL OR focus IN (a.program,a.card,a.demo))
     AND r.sent<a.revision AND (r.until_at IS NULL OR r.until_at<=now())
     AND (r.target<a.revision OR (r.attempts<5 AND r.due<=now()))
   ORDER BY r.due,r.serial,r.device LIMIT 8 FOR UPDATE OF r SKIP LOCKED
 )
 UPDATE apple.registrations r SET lease=gen_random_uuid(),until_at=now()+interval '60 seconds',
   target=p.revision,attempts=CASE WHEN r.target<p.revision THEN 0 ELSE r.attempts END
 FROM page p WHERE (r.serial,r.device)=(p.serial,p.device) RETURNING r.lease,r.push
$$;
CREATE UNIQUE INDEX ON apple.registrations(lease) WHERE lease IS NOT NULL;

CREATE FUNCTION public.apple_finish(ticket uuid, outcome text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF outcome='invalid' THEN
   DELETE FROM apple.registrations WHERE lease=ticket AND until_at>now();
 ELSE
   UPDATE apple.registrations SET lease=NULL,until_at=NULL,
     sent=CASE WHEN outcome='ok' THEN target ELSE sent END,
     attempts=CASE outcome WHEN 'ok' THEN 0 WHEN 'retry' THEN attempts+1 ELSE 5 END,
     due=CASE WHEN outcome='retry' THEN now()+interval '1 minute'*(1<<attempts) ELSE now() END
   WHERE lease=ticket AND until_at>now();
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.apple_issue(text,uuid,text,boolean),public.apple_read(text,uuid),
 public.apple_register(text,uuid,text,text),public.apple_list(text,text,bigint),
 public.apple_claim(text,uuid),public.apple_finish(uuid,text) FROM PUBLIC;
COMMIT;
