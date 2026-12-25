import { useState } from "react";
import { ArrowUp, Eye } from "lucide-react";
import { ary } from "@/i18n/ary";
import type { Presentation } from "@/modules/programs/presentation";
import { ProfileDetails } from "./profile-details";
import type { PublicProfile } from "@/modules/merchants/profile";
import { Pass } from "./pass";

const t = ary.program;
const formats = { web: t.web, google: "Google Wallet", apple: "Apple Wallet" } as const;

export function ProgramPreview({ fields, logo, owner, profile }: { profile?:PublicProfile; fields: Presentation; logo?: string; owner: boolean }) {
  const [format, setFormat] = useState<keyof typeof formats>("web");
  const [sample, setSample] = useState(1);
  const balance = sample === 0 ? 0 : sample === 1 ? Math.floor(fields.threshold / 2) : fields.threshold;
  return <aside className="stage" id="preview" tabIndex={-1}>
    <h2><Eye size={19} aria-hidden />{t.previewTitle}</h2>
    <div className="choices formats" role="group" aria-label={t.preview}>
      {(["web", "google", "apple"] as const).map(key => <button key={key} type="button"
        aria-pressed={key === format} onClick={() => setFormat(key)}><bdi>{formats[key]}</bdi></button>)}
    </div>
    <Pass fields={fields} preview={{ balance, logo, format }} />
    <div className="choices" role="group" aria-label={ary.card.balance}>
      {t.samples.map((label, index) => <button key={index} type="button" aria-pressed={sample === index}
        onClick={() => setSample(index)}>{label}</button>)}
    </div>
    <ProfileDetails profile={profile} />
    {format !== "web" && <small>{format === "apple" ? t.apple : t.estimate}</small>}
    {owner && <a className="flat mobile-preview" href="#designer"><ArrowUp size={18} aria-hidden />{t.returnEdit}</a>}
  </aside>;
}
