"use client";
import { useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

export function Shell({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  const [collapsed, set] = useState(false);
  return (
    <div className={"platform" + (collapsed ? " compact" : "")} lang="fr" dir="ltr">
      <aside>
        <div className="bar">
          <b>
            <span>✦</span> Cliyan
          </b>
          <button aria-label="Menu" aria-expanded={!collapsed} onClick={() => set(!collapsed)}>
            {collapsed ? <Menu /> : <X />}
          </button>
        </div>
        <nav aria-label="Administration">{nav}</nav>
      </aside>
      <main>{children}</main>
    </div>
  );
}

export async function post(input: object) {
  const response = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "Conflit. Rechargez la page et vérifiez les données."
        : response.status === 403
          ? "Accès refusé. Vérifiez votre session et vos droits d’administration."
          : "Échec de la demande. Vérifiez les données et l’historique avant de réessayer.",
    );
}
type Props = {
  label: string;
  target: string;
  description: string;
  payload: Record<string, string | boolean>;
  quota?: number;
};
export function Action({ label, target, description, payload, quota }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <>
      <button className="apply" onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog ref={dialog} aria-label={label}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const fields = new FormData(event.currentTarget);
            setBusy(true);
            setError("");
            try {
              await post({
                ...payload,
                reason: fields.get("reason"),
                ...(quota !== undefined ? { quota: Number(fields.get("quota")) } : {}),
                ...(payload.kind === "note" ? { body: fields.get("body") } : {}),
              });
              location.reload();
            } catch (e) {
              setBusy(false);
              setError((e as Error).message);
            }
          }}
        >
          <h2>{label}</h2>
          <strong>{target}</strong>
          <small>{payload.target}</small>
          <p>{description}</p>
          {quota !== undefined && (
            <label>
              Plafond de commerces
              <input required name="quota" type="number" min={1} max={100000} defaultValue={quota} />
            </label>
          )}
          {payload.kind === "note" && (
            <label>
              Note privée
              <textarea required name="body" maxLength={1000} />
            </label>
          )}
          <label>
            Motif, sans donnée sensible
            <input name="reason" required minLength={3} maxLength={300} />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="bar">
            <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>
              Annuler
            </button>
            <button className="apply" disabled={busy}>
              Confirmer
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
