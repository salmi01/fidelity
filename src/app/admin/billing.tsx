"use client";
import { useRef, useState, type FormEvent } from "react";
import { post } from "./controls";
import { coverage, methods, money, plans, type Terms } from "@/modules/admin/terms";
import { change } from "@/modules/admin/input";
import { shift, day } from "@/modules/admin/calendar";

type Props = {
  name: string;
  id: string;
  today: string;
  revision: number;
  terms: Terms;
  suspended: boolean;
  correction?: { id: string; amount: number; restore: boolean; previous: Terms; paidOn: string };
};
function cents(text: string) {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : -1;
}

export function Billing({ name, id, today, revision, terms: t, suspended, correction: c }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, choose] = useState("payment"),
    [months, setMonths] = useState(1);
  const [resume, setResume] = useState(today);
  const [review, setReview] = useState<{ payload: object; summary: string } | null>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [key, setKey] = useState("");
  const { start, end } = coverage(
    t.ends,
    day.safeParse(resume).success ? resume : today,
    Math.min(120, Math.max(1, Math.trunc(months) || 1)),
    today,
  );
  const labels: Record<string, string> = {
    contract: "Formule et essai",
    extend: "Prolonger",
    payment: "Encaisser",
    pause: suspended ? "Reprendre" : "Suspendre",
    correct: "Corriger",
  };
  function open(action: string) {
    choose(action);
    setReview(null);
    setError("");
    setKey(crypto.randomUUID());
    setMonths(1);
    setResume(today);
    dialog.current?.showModal();
  }
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "").trim();
    const base = { kind, target: id, revision, today, reason: value("reason") };
    let input: object, summary: string;
    if (kind === "correct" && c) {
      const restore = form.has("restore");
      input = { ...base, original: c.id, key, restore };
      summary =
        "Contre-écriture de " +
        money(-c.amount) +
        " le " +
        today +
        " pour le règlement du " +
        c.paidOn +
        ". " +
        (restore
          ? "Retour à " + c.previous.plan + " · " + (c.previous.ends ?? "sans échéance") + "."
          : "Droits inchangés.");
    } else if (kind === "pause") {
      input = { ...base, enabled: !suspended };
      summary = suspended
        ? "Retire la suspension d’abonnement sans repousser la date de fin."
        : "Bloque les nouvelles cartes et la caisse pour toute l’équipe.";
    } else if (kind === "contract") {
      const plan = value("plan"),
        price = cents(value("price")),
        starts = value("starts"),
        ends = value("ends") || null,
        trial = form.has("trial");
      if ((!ends && (trial || price !== 0 || plan !== "Pilote")) || (ends && ends < starts))
        return setError("Vérifiez les dates. Seul un pilote gratuit sans essai peut être illimité.");
      input = { ...base, terms: { plan, price, starts, ends, trial } };
      summary =
        "Remplace les conditions actuelles. " +
        plan +
        " · " +
        money(price) +
        "/mois · " +
        (trial ? "Essai" : "Activation") +
        " du " +
        starts +
        " au " +
        (ends ?? "terme illimité") +
        ". Aucun encaissement.";
    } else {
      input = { ...base, start, end, resume, months };
      summary = t.plan + " · " + months + " mois du " + start + " au " + end + " inclus.";
      if (kind === "payment") {
        const amount = cents(value("amount"));
        input = {
          ...input,
          key,
          amount,
          method: value("method"),
          paidOn: value("paidOn"),
          reference: value("reference"),
          note: value("note"),
        };
        summary =
          money(amount) +
          " · " +
          value("method") +
          " · " +
          value("paidOn") +
          " · " +
          summary +
          " " +
          value("reference") +
          " " +
          value("note");
      } else summary += " Sans encaissement.";
    }
    const parsed = change.safeParse(input);
    if (!parsed.success) return setError("Vérifiez le montant, les dates et le motif.");
    setError("");
    setReview({ payload: parsed.data, summary });
  }
  return (
    <div className="filters">
      {(c ? ["correct"] : ["payment", "contract", "extend", "pause"]).map((k) => (
        <button className="apply" key={k} onClick={() => open(k)}>
          {labels[k]}
        </button>
      ))}
      <dialog
        ref={dialog}
        aria-label={labels[kind]}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2>
          {labels[kind]} · {name}
        </h2>
        <small>{id}</small>
        <p>
          {t.plan} · {money(t.price)} / mois · Fin incluse {t.ends ?? "illimitée"}
        </p>
        <form key={key} style={review ? { display: "none" } : undefined} onSubmit={prepare}>
          {kind === "contract" && (
            <>
              <label>
                Formule
                <select name="plan" defaultValue={t.plan}>
                  {plans.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Prix mensuel MAD
                <input name="price" required inputMode="decimal" defaultValue={(t.price / 100).toFixed(2)} />
              </label>
              <label>
                Début
                <input name="starts" type="date" defaultValue={t.starts} max={today} required />
              </label>
              <label>
                Dernier jour inclus · vide pour Pilote gratuit
                <input name="ends" type="date" defaultValue={t.ends ?? ""} />
              </label>
              <label>
                <input name="trial" type="checkbox" defaultChecked={t.trial} />
                Accorder un essai
              </label>
            </>
          )}
          {(kind === "extend" || kind === "payment") && (
            <>
              <label>
                Durée en mois
                <input
                  type="number"
                  required
                  min={1}
                  max={120}
                  value={months || ""}
                  onChange={(e) => setMonths(Number(e.target.value))}
                />
              </label>
              {(!t.ends || t.ends < today) && (
                <label>
                  Date de reprise
                  <input
                    type="date"
                    required
                    max={today}
                    min={t.ends ? shift(t.ends, 1) : undefined}
                    value={resume}
                    onChange={(e) => setResume(e.target.value)}
                  />
                </label>
              )}
              <p>
                Période couverte du {start} au {end} inclus.{" "}
                {t.ends === null && "Remplace la durée illimitée."}
              </p>
            </>
          )}
          {kind === "payment" && (
            <>
              <label>
                Montant encaissé en MAD
                <input name="amount" inputMode="decimal" required placeholder="0,00" />
              </label>
              <label>
                Date d’encaissement
                <input type="date" name="paidOn" required defaultValue={today} max={today} />
              </label>
              <label>
                Moyen
                <select name="method">
                  {methods.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Référence facultative
                <input name="reference" maxLength={120} />
              </label>
              <label>
                Note facultative
                <textarea name="note" maxLength={500} />
              </label>
            </>
          )}
          {c &&
            (c.restore ? (
              <label>
                <input type="checkbox" name="restore" />
                Restaurer les conditions précédentes · {c.previous.plan} · {c.previous.ends ?? "illimité"}
              </label>
            ) : (
              <p>Conditions modifiées depuis ce paiement. Seul le montant sera corrigé.</p>
            ))}
          <label>
            Motif sans donnée sensible
            <input name="reason" minLength={3} required maxLength={300} />
          </label>
          <button className="apply">Vérifier</button>
        </form>
        {review && (
          <>
            <h3>Récapitulatif</h3>
            <p>{review.summary}</p>
            <p>Les autres restrictions restent en place.</p>
            <div className="filters">
              <button
                disabled={busy}
                onClick={async () => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    await post(review.payload);
                    location.reload();
                  } catch (e) {
                    setError((e as Error).message);
                    setBusy(false);
                  }
                }}
              >
                Confirmer
              </button>
              <button disabled={busy} onClick={() => setReview(null)}>
                Modifier
              </button>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} onClick={() => dialog.current?.close()}>
          Annuler
        </button>
      </dialog>
    </div>
  );
}
