import Link from "next/link";
import { ClerkProvider, SignIn, UserButton } from "@clerk/nextjs";
import { Billing } from "./billing";
import { snapshot } from "@/modules/admin/billing";
import { plans, states, state, methods, money, terms, ymd } from "@/modules/admin/terms";
import { shift } from "@/modules/admin/calendar";
import { CalendarDays, Banknote, ChartNoAxesCombined, Users, Store, History } from "lucide-react";
import { platform } from "@/server/admin";
import { loadAdmin, size } from "@/server/admin-read";
import { AccessError } from "@/modules/merchants/errors";
import { query, type Query } from "@/modules/admin/input";
import { zone } from "@/modules/admin/calendar";
import { Action, Shell } from "./controls";
import "./admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administration · Cliyan", robots: { index: false, follow: false } };
const sections = {
  dashboard: "Tableau de bord",
  users: "Utilisateurs",
  shops: "Commerces",
  subscriptions: "Abonnements",
  payments: "Paiements",
  history: "Historique",
};
const icons = {
  dashboard: ChartNoAxesCombined,
  users: Users,
  shops: Store,
  subscriptions: CalendarDays,
  payments: Banknote,
  history: History,
};
const format = new Intl.DateTimeFormat("fr-FR", { timeZone: zone, dateStyle: "medium", timeStyle: "short" });
const date = (d: Date | number | null) => (d ? format.format(d) : "—");
const shopLink = (id: string, name: string) => <a href={"/admin?section=shops&shop=" + id}>{name}</a>;
const actions: Record<string, string> = {
  pilot: "Accès pilote",
  suspend: "Suspension du compte",
  quota: "Quota",
  shop: "État du commerce",
  note: "Note interne",
  contract: "Conditions",
  pause: "Suspension abonnement",
  payment: "Paiement",
  correct: "Correction",
  extend: "Prolongation",
};
type Data = Awaited<ReturnType<typeof loadAdmin>>;
function Dashboard({ data: d, q }: { data: Extract<Data, { kind: "dashboard" }>; q: Query }) {
  const sums = d.series.reduce(
    (s, v) => [s[0]! + v.signups, s[1]! + v.cards, s[2]! + v.visits, s[3]! + v.rewards],
    [0, 0, 0, 0],
  );
  const max = Math.max(1, ...d.series.flatMap((x) => [x.signups, x.visits, x.rewards, x.cards]));
  return (
    <>
      <h2>Situation actuelle</h2>
      <div className="tiles">
        {["Inscrits", "En attente", "Propriétaires actifs", "Commerces actifs", "Suspendus"].map(
          (label, i) => (
            <article key={label}>
              {label}
              <b>{[d.accounts, d.pending, d.owners, d.active, d.suspended][i]}</b>
            </article>
          ),
        )}
      </div>
      <h2>Activité · heure du Maroc</h2>
      <div className="filters">
        {[
          ["1", "Aujourd’hui"],
          ["7", "7 jours"],
          ["30", "30 jours"],
        ].map(([n, t]) => (
          <a key={n} aria-current={n === q.range ? "page" : undefined} href={"/admin?range=" + n}>
            {t}
          </a>
        ))}
        <form>
          <input type="hidden" name="range" value="custom" />
          <input aria-label="Du" type="date" name="from" required defaultValue={d.from} />
          <input aria-label="Au" type="date" name="to" required defaultValue={d.to} />
          <button>Appliquer</button>
        </form>
      </div>
      <div className="tiles accent">
        {["Inscriptions", "Cartes créées", "Visites créditées", "Cadeaux remis"].map((label, i) => (
          <article key={label}>
            {label}
            <b>{sums[i]}</b>
          </article>
        ))}
      </div>
      <article>
        <h2>Évolution quotidienne</h2>
        <div className="trend">
          <table>
            <thead>
              <tr>
                {["Jour", "Inscrits", "Cartes", "Visites", "Cadeaux"].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.series.toReversed().map((x) => (
                <tr key={x.d}>
                  <td>{x.d}</td>
                  {[x.signups, x.cards, x.visits, x.rewards].map((v, i) => (
                    <td key={i}>
                      <meter min="0" max={max} value={v} /> {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
      <div className="duo">
        <article>
          <h2>Top 10 · visites</h2>
          {!d.ranking.length && "Aucune visite"}
          {d.ranking.map((m) => (
            <div className="bar" key={m.id}>
              {shopLink(m.id, m.name)}
              <b>{m.visits}</b>
            </div>
          ))}
        </article>
        <article>
          <h2>Sans visite depuis 30 jours</h2>
          {!d.inactive.length && "Aucun commerce"}
          {d.inactive.map((m) => (
            <p key={m.id}>{shopLink(m.id, m.name)}</p>
          ))}
        </article>
      </div>
    </>
  );
}
function ChangeDetails({ value }: { value: unknown }) {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const show = (s: unknown) => {
    if (typeof s === "boolean") return s ? "Oui" : "Non";
    if (typeof s === "string") return s === "ACTIVE" ? "Actif" : s === "SUSPENDED" ? "Suspendu" : s;
    if (typeof s === "number") return String(s);
    const parsed = terms.safeParse(s);
    if (!parsed.success) return "En attente";
    const t = parsed.data;
    return [
      t.plan,
      t.trial ? "Essai" : "Contrat",
      money(t.price) + "/mois",
      t.starts,
      t.ends ?? "Illimité",
    ].join(" · ");
  };
  const p = v.payment as { amount: number; id: string; reverses?: string } | null;
  return (
    <div>
      {"before" in v && (
        <small>
          {show(v.before)} → {show(v.after)}
        </small>
      )}
      {p && (
        <small>
          {money(p.amount)} · {p.id} {p.reverses && " · Annule " + p.reverses}
        </small>
      )}
      {typeof v.noteId === "string" && <small>Note {v.noteId}</small>}
    </div>
  );
}
function Results({ data: d, q }: { data: Data; q: Query }) {
  if (d.kind === "dashboard") return <Dashboard data={d} q={q} />;
  if (d.kind === "detail") {
    const m = d.shop,
      active = m.status === "ACTIVE";
    return (
      <>
        <a href="/admin?section=shops">← Liste</a>
        <article>
          <h2>{m.name}</h2>
          <small>
            {m.id} · Créé le {date(m.createdAt)} · {m.timezone}
          </small>
          <p>{active ? "Actif" : "Suspendu · " + (d.latest?.reason ?? "Motif historique non renseigné")}</p>
          <Action
            label={active ? "Suspendre le commerce" : "Réactiver le commerce"}
            target={m.name}
            description={
              active
                ? "Bloque les nouvelles cartes et les opérations de toute l’équipe. Les soldes restent consultables."
                : "Retire la suspension manuelle sans modifier l’abonnement."
            }
            payload={{ kind: "shop", target: m.id, enabled: !active }}
          />
          {m.subscription && (
            <p>
              Abonnement {m.subscription.plan} ·{" "}
              {state({ ...snapshot(m.subscription), suspended: m.subscription.suspended })}{" "}
              {m.subscription.suspensionReason} ·{" "}
              <a href={"/admin?section=subscriptions&shop=" + m.id}>Gérer</a>
            </p>
          )}
          <h2>Programme · {m.program?.status === "ACTIVE" ? "actif" : "brouillon"}</h2>
          <p>
            {m.program?.title} · {m.program?.threshold ?? "—"} points · {m.program?.rewardLabel} · Activation{" "}
            {date(m.program?.activatedAt ?? null)}
          </p>
          <h2>Équipe</h2>
          {m.memberships.map((x) => (
            <p key={x.id}>
              {x.role === "OWNER" ? "Propriétaire" : "Employé"} ·{" "}
              <a href={"/admin?section=users&q=" + x.clerkUserId}>{x.clerkUserId}</a> · {date(x.createdAt)}
              {d.restrictions
                .filter((r) => r.userId === x.clerkUserId)
                .map((r) => (
                  <b key={r.userId}> · Suspendu · {r.reason}</b>
                ))}
            </p>
          ))}
        </article>
        <article>
          <h2>Activité cumulée</h2>
          <p>
            {d.stats?.cards} cartes · {d.stats?.visits} visites · {d.stats?.rewards} cadeaux
          </p>
          {d.activity.map((x) => (
            <p key={x.id}>
              {date(x.createdAt)} ·{" "}
              {x.kind === "EARN" ? "Visite" : x.kind === "REDEEM" ? "Récompense" : "Annulation"}
            </p>
          ))}
        </article>
        <article>
          <h2>Notes internes</h2>
          <Action
            label="Ajouter une note"
            target={m.name}
            description="Visible uniquement dans l’administration."
            payload={{ kind: "note", target: m.id }}
          />
          {m.notes.map((n) => (
            <div key={n.id}>
              <small>
                {date(n.createdAt)} · {n.actor}
              </small>
              <p>{n.body}</p>
            </div>
          ))}
        </article>
      </>
    );
  }
  const url = (page: number) => "/admin?" + new URLSearchParams({ ...q, page: String(page) }).toString();
  return (
    <>
      <form className="filters">
        <input type="hidden" name="section" value={d.kind} />
        <input
          name="q"
          aria-label="Rechercher"
          defaultValue={q.q}
          placeholder={d.kind === "history" ? "Identifiant cible" : "Rechercher…"}
        />
        {d.kind === "shops" && (
          <select name="status" aria-label="État" defaultValue={q.status}>
            <option value="">Tous les états</option>
            <option value="ACTIVE">Actifs</option>
            <option value="SUSPENDED">Suspendus</option>
          </select>
        )}
        {d.kind === "history" && (
          <>
            <input
              name="actor"
              aria-label="Administrateur"
              placeholder="Identifiant administrateur"
              defaultValue={q.actor}
            />
            <select name="action" aria-label="Action" defaultValue={q.action}>
              <option value="">Toutes les actions</option>
              {Object.entries(actions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </>
        )}
        {q.shop && <input name="shop" type="hidden" value={q.shop} />}
        {d.kind === "subscriptions" && (
          <>
            <select name="plan" aria-label="Formule" defaultValue={q.plan}>
              <option value="">Formules</option>
              {plans.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select name="state" aria-label="État" defaultValue={q.state}>
              <option value="">États</option>
              {states.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select name="due" aria-label="Échéance" defaultValue={q.due}>
              <option value="">Échéances</option>
              <option value="soon">Sous 7 jours</option>
              <option value="past">Dépassée</option>
            </select>
          </>
        )}
        {d.kind === "payments" && (
          <>
            <select name="method" aria-label="Moyen" defaultValue={q.method}>
              <option value="">Tous les moyens</option>
              {methods.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <input type="date" name="from" aria-label="Du" defaultValue={q.from} />
            <input type="date" name="to" aria-label="Au" defaultValue={q.to} />
          </>
        )}
        <button>Filtrer</button> <a href={"/admin?section=" + d.kind}>Effacer</a>
      </form>
      <p>
        {d.total} résultat(s) · Page {q.page}
      </p>
      {!d.rows.length && <article>Aucun résultat pour cette page.</article>}
      {d.kind === "subscriptions" &&
        d.rows.map((s) => {
          const t = snapshot(s),
            last = s.merchant.payments[0];
          return (
            <article key={s.merchantId}>
              <div className="bar">
                <h2>{shopLink(s.merchantId, s.merchant.name)}</h2>
                <em>{state({ ...t, suspended: s.suspended }, d.today)}</em>
              </div>
              <strong>
                {s.plan} · {money(s.price)} / mois
              </strong>
              <p>
                Début {t.starts} · Fin incluse {t.ends ?? "illimitée"} · Prochaine échéance{" "}
                {t.ends ? shift(t.ends, 1) : "—"}
              </p>
              <p>Dernier paiement {last ? money(last.amount) + " le " + ymd(last.paidOn) : "—"}</p>
              {s.merchant.status === "SUSPENDED" && <p>Commerce suspendu manuellement</p>}
              {s.suspended && <p>Abonnement suspendu · {s.suspensionReason}</p>}
              <Billing
                id={s.merchantId}
                name={s.merchant.name}
                terms={t}
                today={d.today}
                revision={s.revision}
                suspended={s.suspended}
              />
              <a href={"/admin?section=payments&shop=" + s.merchantId}>Paiements</a> ·{" "}
              <a href={"/admin?section=history&q=" + s.merchantId}>Historique</a>
            </article>
          );
        })}
      {d.kind === "payments" && (
        <>
          <article>
            <h2>Net encaissé · {money(d.net)}</h2>
            <a href="/admin?section=subscriptions">Choisir un commerce pour encaisser</a>
          </article>
          {d.rows.map((p) => {
            const s = p.merchant.subscription;
            return (
              <article key={p.id}>
                <div className="bar">
                  {shopLink(p.merchantId, p.merchant.name)}
                  <strong>
                    {money(p.amount)} · {p.method}
                  </strong>
                </div>
                <p>
                  {ymd(p.paidOn)} · {p.plan} · Tarif {money(p.price)} / mois
                </p>
                <p>
                  Du {ymd(p.coveredFrom)} au {ymd(p.coveredTo)} inclus
                </p>
                <p>
                  {p.reference} {p.note}
                </p>
                <small>
                  {p.id}{" "}
                  {p.reverses
                    ? " · Contre-écriture de " + p.reverses
                    : p.correction
                      ? " · Corrigé par " + p.correction.id
                      : ""}
                </small>
                {s && !p.reverses && !p.correction && (
                  <Billing
                    name={p.merchant.name}
                    id={p.merchantId}
                    revision={s.revision}
                    today={d.today}
                    terms={snapshot(s)}
                    suspended={s.suspended}
                    correction={{
                      id: p.id,
                      paidOn: ymd(p.paidOn),
                      amount: p.amount,
                      restore: p.revision === s.rightsRevision,
                      previous: terms.parse(p.previous),
                    }}
                  />
                )}
              </article>
            );
          })}
        </>
      )}
      {d.kind === "users" &&
        d.rows.map((u) => {
          const suspended = !!u.limit?.suspended,
            quota = u.limit?.quota ?? 1;
          const name = u.email || u.phone || u.id;
          return (
            <article key={u.id}>
              <div className="bar">
                <h2>{u.name || name}</h2>
                <em>
                  {suspended
                    ? "Suspendu"
                    : u.pilot === undefined
                      ? "En attente"
                      : u.pilot
                        ? "Validé"
                        : "Retiré"}
                </em>
              </div>
              <p>
                {u.email} · {u.phone || "—"} · {u.state}
              </p>
              <small>
                {u.id} · Inscription {date(u.since)} · Connexion {date(u.last)}
              </small>
              <p>
                Commerces détenus {u.memberships.filter((x) => x.role === "OWNER").length} / {quota}
              </p>
              {u.memberships.map((x) => (
                <p key={x.id}>
                  {x.role === "OWNER" ? "Propriétaire" : "Employé"} ·{" "}
                  {shopLink(x.merchantId, x.merchant.name)}
                </p>
              ))}
              {u.limit?.reason && <p>Suspension · {u.limit.reason}</p>}
              {u.lastPilot && <small>Dernière décision · {u.lastPilot.reason}</small>}
              <div className="filters">
                <Action
                  target={name}
                  label={u.pilot ? "Retirer la validation" : "Valider"}
                  description={
                    u.pilot
                      ? "Bloque uniquement la création de nouveaux commerces."
                      : "Autorise la création dans la limite du quota, sauf suspension."
                  }
                  payload={{ kind: "pilot", target: u.id, enabled: !u.pilot }}
                />
                <Action
                  target={name}
                  label="Modifier le quota"
                  quota={quota}
                  description="Les commerces existants sont conservés, y compris les suspendus."
                  payload={{ kind: "quota", target: u.id }}
                />
                <Action
                  target={name}
                  label={suspended ? "Réactiver" : "Suspendre"}
                  description={
                    suspended
                      ? "Rétablit les droits conservés."
                      : "Bloque ce compte dans tous ses commerces sans affecter les collègues."
                  }
                  payload={{ kind: "suspend", target: u.id, enabled: !suspended }}
                />
              </div>
            </article>
          );
        })}
      {d.kind === "shops" &&
        d.rows.map((m) => (
          <article key={m.id}>
            <div className="bar">
              {shopLink(m.id, m.name)}
              <em>{m.status === "ACTIVE" ? "Actif" : "Suspendu"}</em>
            </div>
            <small>
              {m.memberships.map((x) => x.clerkUserId).join(", ")} · {date(m.createdAt)} · {m.slug}
            </small>
          </article>
        ))}
      {d.kind === "history" &&
        d.rows.map((a) => (
          <article key={a.id}>
            <div className="bar">
              <b>{actions[a.action] ?? a.action}</b>
              <small>{date(a.createdAt)}</small>
            </div>
            <p>
              {a.actor} → {a.target}
            </p>
            <strong>{a.reason}</strong>
            <ChangeDetails value={a.changes} />
          </article>
        ))}
      <div className="bar">
        {q.page > 1 && <a href={url(q.page - 1)}>← Précédent</a>}
        {q.page * size < d.total && <a href={url(q.page + 1)}>Suivant →</a>}
      </div>
    </>
  );
}

export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const access = await platform().catch((e: unknown) =>
    e instanceof AccessError ? e.code : ("UNEXPECTED" as const),
  );
  if (typeof access === "string")
    return (
      <main className="panel" lang="fr" dir="ltr">
        <h1>Administration Cliyan</h1>
        <ClerkProvider>
          {access === "UNAUTHENTICATED" ? (
            <SignIn routing="hash" forceRedirectUrl="/admin" />
          ) : (
            <>
              <p>
                {access === "UNEXPECTED"
                  ? "Service indisponible. Vérifiez la configuration serveur."
                  : "Accès refusé. Vérifiez que vous utilisez le compte autorisé à administrer Cliyan."}
              </p>
              <UserButton />
            </>
          )}
        </ClerkProvider>
      </main>
    );
  const params = Object.fromEntries(Object.entries(await searchParams).filter(([, val]) => val !== ""));
  const parsed = query.safeParse(params);
  const q = parsed.success ? parsed.data : query.parse({});
  const result = parsed.success
    ? await loadAdmin(access, q).catch((e: unknown) =>
        e instanceof AccessError ? e.code : ("UNEXPECTED" as const),
      )
    : "INVALID_INPUT";
  return (
    <ClerkProvider>
      <Shell
        nav={
          <>
            {(Object.keys(sections) as Query["section"][]).map((key) => {
              const Icon = icons[key];
              return (
                <a
                  key={key}
                  aria-current={q.section === key ? "page" : undefined}
                  href={"/admin?section=" + key}
                >
                  <Icon size={19} />
                  {sections[key]}
                </a>
              );
            })}
            <Link href="/app" prefetch={false}>
              Espace commerçant ↗
            </Link>
          </>
        }
      >
        <div className="bar">
          <small>ADMINISTRATION · {access.actor}</small>
          <UserButton />
        </div>
        <h1>{sections[q.section]}</h1>
        {typeof result === "string" ? (
          <article role="alert">
            {result === "INVALID_INPUT"
              ? "Filtres invalides. Choisissez au maximum 366 jours passés ou en cours."
              : result === "NOT_FOUND"
                ? "Commerce introuvable."
                : "Données indisponibles. Vérifiez Clerk et la connexion à la base, puis réessayez."}
          </article>
        ) : (
          <Results q={q} data={result} />
        )}
      </Shell>
    </ClerkProvider>
  );
}
