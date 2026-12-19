"use client";

import { Download, ExternalLink, Printer } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { useRef, useState } from "react";
import { ary } from "@/i18n/ary";
import { points } from "@/i18n/format";
import type { ProgramFields } from "@/modules/programs/input";
import { Brand } from "./brand";
import { theme } from "./pass";

const t = ary.poster;

export function Poster({ offer, name, url }: { offer: ProgramFields; name: string; url: string }) {
  const qr = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);
  const rule = ary.card.rule(points(offer.threshold));

  async function download() {
    try {
      await document.fonts.ready;
      const page = document.createElement("canvas");
      page.width = 1600;
      page.height = 2263;
      const ctx = page.getContext("2d")!;
      ctx.fillStyle = "#FFF8E9";
      ctx.fillRect(0, 0, page.width, page.height);
      ctx.fillStyle = offer.color;
      ctx.fillRect(0, 0, page.width, 32);
      ctx.textAlign = "center";
      function line(text: string, y: number, size: number, weight = 800) {
        ctx.direction = "rtl";
        ctx.fillStyle = "#003F36";
        ctx.font = weight + " " + size + "px 'Noto Sans Arabic Variable', Arial, sans-serif";
        ctx.fillText(text, 800, y, 1430);
      }
      line(name, 220, 98);
      line(t.heading, 425, 76);
      ctx.drawImage(qr.current!, 288, 505, 1024, 1024);
      line(rule, 1710, 66, 600);
      line(offer.rewardLabel, 1880, 100);
      line(t.note, 2050, 55, 500);
      const logo = new Image();
      logo.src = "/brand/cliyan-logo.svg";
      await logo.decode();
      ctx.drawImage(logo, 640, 2130, 320, 76);
      const a = document.createElement("a");
      a.href = page.toDataURL("image/png");
      a.download = "cliyan-poster.png";
      a.click();
    } catch { setError(true); }
  }

  return <section className="sheet poster-section">
    <h2>{t.title}</h2>
    <div className="poster" style={theme(offer.color)}>
      <strong><bdi dir="auto">{name}</bdi></strong>
      <div>{t.heading}</div>
      <QRCodeCanvas ref={qr} value={url} title={t.qr} role="img" aria-label={t.qr} marginSize={4} level="M" size={1024} />
      <div>{rule} <strong><bdi dir="auto">{offer.rewardLabel}</bdi></strong></div>
      <small>{t.note}</small>
      <Brand />
    </div>
    <div className="actions">
      <button className="btn primary" onClick={download}><Download size={19} aria-hidden />{t.download}</button>
      <button className="flat" onClick={() => window.print()}><Printer size={19} aria-hidden />{t.print}</button>
    </div>
    {error && <p role="alert">{ary.unavailable}</p>}
    <a href={url} className="flat">{ary.program.joinPage}<ExternalLink size={17} aria-hidden /></a>
    {url.startsWith("http://") && <small className="local-note">{t.local}</small>}
  </section>;
}
