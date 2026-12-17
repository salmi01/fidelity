import { Gift, QrCode, Sparkles } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { CSSProperties, ReactNode } from "react";
import { ary } from "@/i18n/ary";
import { number, points } from "@/i18n/format";
import type { ProgramFields } from "@/modules/programs/input";
import type { WebCard } from "@/modules/cards/service";

const t = ary.card;

export function theme(color: string) {
  // Luminance relative sRGB. Maintenir le contraste même avec un fond pastel.
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return {
    "--tint": color, "--on-tint": .2126 * r + .7152 * g + .0722 * b > .179 ? "#07050f" : "#ffffff",
  } as CSSProperties;
}

export function PersonalQr({ qr }: { qr: string }) {
  return <QRCodeSVG value={qr} size={196} level="M" marginSize={4} title={t.code} role="img" />;
}

type Props = {
  fields: ProgramFields;
  merchantName: string;
  card?: WebCard;
  preview?: boolean;
  children?: ReactNode;
};

export function Pass({ fields, merchantName, card, preview, children }: Props) {
  const current = card?.current ?? 0;
  const gifts = card?.rewardsAvailable ?? 0;
  return <article className="pass" style={theme(fields.color)} aria-label={t.label}>
    <div className="pass-face">
      <svg className="rosette" viewBox="-100 -100 200 200" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) =>
          <path d="M0 -96 Q5 -46 33 -33 Q46 -5 96 0 Q46 5 33 33 Q5 46 0 96 Q-5 46 -33 33 Q-46 5 -96 0 Q-46 -5 -33 -33 Q-5 -46 0 -96Z"
            key={i} transform={`rotate(${i * 5}) scale(${1 - i * .021})`} />)}
      </svg>
      <div className="pass-heading">
        <bdi dir="auto">{merchantName}</bdi>
        <span className="foil" aria-hidden><Sparkles size={21} /></span>
      </div>
      <h2><bdi dir="auto">{fields.title}</bdi></h2>
      <div className="pass-gift"><Gift size={19} aria-hidden /><bdi dir="auto">{fields.rewardLabel}</bdi></div>
      <div className="pass-numbers">
        <strong>{card && card.balance > 0 ? points(card.balance) : t.balance}</strong>
        <bdi dir="ltr">{number.format(current)}/{number.format(fields.threshold)}</bdi>
      </div>
      <div role="progressbar" aria-label={t.balance} aria-valuenow={current}
        aria-valuemin={0} aria-valuemax={fields.threshold} className="meter">
        <div style={{ inlineSize: (100 * current / fields.threshold) + "%" }} />
      </div>
    </div>
    <div className="pass-paper">
      {card && <>
        {gifts > 0 && <div className="earned"><strong>{t.available}</strong>
          <p>{t.gifts} <bdi dir="ltr">{number.format(gifts)}</bdi></p>
        </div>}
        <p className="remaining">{gifts > 0 ? <>{t.next} · {points(card.remaining)}</>
          : card.remaining === 1 ? t.one : t.left(points(card.remaining))}</p>
        <div className="perforation" />
        <strong>{t.show}</strong>
        {children}
        <small>{t.manual}</small>
        <bdi dir="ltr" className="manual">{card.lookupCode}</bdi>
      </>}
      {!card && <>
        <p>{t.rule(points(fields.threshold))}</p>
        <strong><bdi dir="auto">{fields.rewardLabel}</bdi></strong>
        {preview && <div className="dummy-qr"><QrCode size={44} aria-hidden />{ary.program.previewCode}</div>}
      </>}
    </div>
  </article>;
}
