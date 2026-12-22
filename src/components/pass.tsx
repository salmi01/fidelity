import { Check, QrCode, Store } from "lucide-react";
import Image from "next/image";
import { QRCodeSVG } from "qrcode.react";
import type { CSSProperties, ReactNode } from "react";
import { ary } from "@/i18n/ary";
import { number, points } from "@/i18n/format";
import { logoSource, presentation, type Presentation } from "@/modules/programs/presentation";
import { progress } from "@/modules/cards/progress";
import { Stamp } from "./stamp";
import type { WebCard } from "@/modules/cards/service";

const t = ary.card;

export function theme(color: string) {
  // Luminance relative sRGB. Maintenir le contraste même avec un fond pastel.
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return {
    "--tint": color, "--on-tint": .2126 * r + .7152 * g + .0722 * b > .179 ? "#000000" : "#ffffff",
  } as CSSProperties;
}

export function PersonalQr({ qr }: { qr: string }) {
  return <QRCodeSVG value={qr} size={320} level="M" marginSize={4} title={t.code} role="img" />;
}

type Props = {
  fields: Presentation;
  card?: WebCard;
  preview?: { balance: number; logo?: string; format: "web" | "google" | "apple" };
  children?: ReactNode;
};

export function Pass({ fields: source, card, preview, children }: Props) {
  const fields = presentation(source);
  const logo = preview ? preview.logo : logoSource(fields.logoId);
  const { current, rewardsAvailable: gifts, remaining } = progress(card?.balance ?? preview?.balance ?? 0, fields.threshold);
  const format = preview?.format ?? "web";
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
      {gifts > 0 && <div className="earned"><strong>{t.available}</strong>
        <p>{t.gifts} <bdi dir="ltr">{number.format(gifts)}</bdi></p>
      </div>}
      <p className="remaining">{gifts > 0 ? <>{t.next} · {points(remaining)}</>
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
    <div className="pass-paper">
      {card && <>
        {children}
        <bdi dir="ltr" className="manual">{card.lookupCode}</bdi>
        <small>{t.manual}</small>
      </>}
      {preview && <div className="dummy-qr"><QrCode size={80} aria-hidden />{ary.program.previewCode}</div>}
      <div className="signature" dir="ltr"><span aria-hidden>✦</span> Cliyan</div>
    </div>
  </article>;
}
