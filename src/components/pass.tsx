import { Check, QrCode, Store } from "lucide-react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { ary } from "@/i18n/ary";
import { number, points } from "@/i18n/format";
import { logoSource, presentation, type Presentation } from "@/modules/programs/presentation";
import { progress } from "@/modules/cards/progress";
import { contrast, appleFields } from "@/modules/apple/fields";
import { Stamp } from "./stamp";
import type { WebCard } from "@/modules/cards/service";

const t = ary.card;

export function theme(color: string) {
  return {
    "--tint": color, "--on-tint": contrast(color),
  } as CSSProperties;
}

type Props = {
  fields: Presentation;
  card?: WebCard;
  preview?: { balance: number; logo?: string; format: "web" | "google" | "apple" };
  children?: ReactNode;
  demo?: { status: string; label: string };
};

export function Pass({ fields: source, card, preview, children, demo }: Props) {
  const fields = presentation(source);
  const logo = preview ? preview.logo : logoSource(fields.logoId);
  const { current, rewardsAvailable: gifts, remaining } = progress(card?.balance ?? preview?.balance ?? 0, fields.threshold);
  const format = preview?.format ?? "web";
  if (format === "apple") {
    const { score,reward,status } = appleFields(fields,preview!.balance);
    return <article className="pass pass-apple" style={theme(fields.color)} aria-label={t.label}>
      <div className="pass-face">
        <div className="pass-heading">
          <Image className="shop-logo" unoptimized alt="" src={logo || "/brand/icon-192.png"} width={50} height={50} />
          <bdi dir="auto">{fields.merchantName}</bdi>
        </div>
        <p>{score.label}</p><strong dir="ltr" style={{fontSize:"2rem"}}>{score.value}</strong>
        <div className="pass-numbers">{[reward,status].map(field =>
          <div key={field.key}><small>{field.label}</small><div><bdi>{field.value}</bdi></div></div>)}</div>
      </div>
      <div className="pass-paper"><div className="dummy-qr"><QrCode size={80} aria-hidden />{ary.program.previewCode}</div></div>
    </article>;
  }
  const stamps = fields.threshold <= 12 && format === "web";
  const shown = gifts && !current ? fields.threshold : current;
  return <article className={"pass pass-" + format} style={theme(fields.color)} aria-label={t.label}>
    <div className="pass-face">
      <div className="pass-heading">
        {logo ? <Image alt="" className="shop-logo" unoptimized src={logo} width={52} height={52} /> :
          <span className="shop-symbol">{fields.icon ? <Stamp icon={fields.icon} size={26} /> : <Store size={25} aria-hidden />}</span>}
        <div><bdi dir="auto">{fields.merchantName}</bdi>
          <h2><bdi dir="auto">{fields.title}</bdi></h2></div>
      </div>
      <div className="pass-gift"><bdi dir="auto">{fields.rewardLabel}</bdi></div>
      {!demo && gifts > 0 && <div className="earned"><strong>{t.available}</strong>
        <p>{t.gifts} <bdi dir="ltr">{number.format(gifts)}</bdi></p>
      </div>}
      <p className="remaining">{demo ? demo.status : gifts > 0 ? <>{t.next} · {points(remaining)}</>
        : remaining === 1 ? t.one : t.left(points(remaining))}</p>
      <div role="progressbar" aria-label={t.balance} aria-valuenow={shown}
        aria-valuemin={0} aria-valuemax={fields.threshold} className={stamps ? "stamps" : "meter"}>
        {stamps ? Array.from({ length: fields.threshold }, (_, i) =>
          <span key={i} data-filled={i < shown}>{fields.icon ? <Stamp icon={fields.icon} size={16} /> :
            i < shown && <Check size={15} strokeWidth={3} aria-hidden />}</span>)
          : <div style={{ inlineSize: (100 * shown / fields.threshold) + "%" }} />}
      </div>
      <div className="pass-numbers">
        <strong>{t.balance}</strong>
        <bdi dir="ltr">{number.format(shown)}/{number.format(fields.threshold)}</bdi>
      </div>
    </div>
    {demo ? <div className="sample-note"><QrCode size={32} aria-hidden />{demo.label}</div> : <div className="pass-paper">
      {card && <>
        {children}
        <bdi dir="ltr" className="manual">{card.lookupCode}</bdi>
        <small>{t.manual}</small>
      </>}
      {preview && <div className="dummy-qr"><QrCode size={80} aria-hidden />{ary.program.previewCode}</div>}
      <div className="signature" dir="ltr"><span aria-hidden>✦</span> Cliyan</div>
    </div>}
  </article>;
}
