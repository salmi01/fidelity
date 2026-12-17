"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, ImagePlus, ScanLine } from "lucide-react";
import { ary } from "@/i18n/ary";
import type { ScanInput } from "@/modules/loyalty/input";

const t = ary.scan;
async function decode(source: CanvasImageSource, width: number, height: number) {
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1024 / Math.max(width, height));
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error();
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(image.data, image.width, image.height)?.data;
}

type Props = { read: (value: ScanInput) => void; busy: boolean; message: (text: string) => void };

function CameraReader({ read, close }: { read: Props["read"]; close: (failed: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const handlers = useRef({ read, close });
  useEffect(() => {
    let done = false;
    let stream: MediaStream | undefined;
    let timer: number;
    const { read, close } = handlers.current;
    function stop() {
      done = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    }
    function fail() {
      if (!done) { stop(); close(true); }
    }
    async function frame() {
      const element = video.current;
      if (!element || done) return;
      try {
        const qr = element.readyState >= 2 && await decode(element, element.videoWidth, element.videoHeight);
        if (done) return;
        if (qr) {
          stop();
          close(false);
          read({ qr });
        } else timer = window.setTimeout(frame, 180);
      } catch { fail(); }
    }
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
      if (done || !video.current) return stop();
      stream.getVideoTracks()[0]?.addEventListener("ended", fail);
      video.current.srcObject = stream;
      await video.current.play();
      await frame();
    }
    function hide() {
      if (document.hidden) { stop(); close(false); }
    }
    document.addEventListener("visibilitychange", hide);
    void start().catch(fail);
    return () => { stop(); document.removeEventListener("visibilitychange", hide); };
  }, []);
  return <>
    <video ref={video} muted playsInline aria-label={t.title} />
    <button className="btn outline" onClick={() => close(false)}>{t.stop}</button>
  </>;
}

export function Reader({ read, message, busy }: Props) {
  const [camera, setCamera] = useState(false);
  const [processing, setProcessing] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function image(file: File) {
    setProcessing(true);
    message("");
    try {
      if (file.size > 12 * 1024 * 1024) throw new Error();
      const bitmap = await createImageBitmap(file);
      try {
        const qr = await decode(bitmap, bitmap.width, bitmap.height);
        if (!qr) throw new Error();
        read({ qr });
      } finally { bitmap.close(); }
    } catch { message(t.invalid); }
    finally { setProcessing(false); }
  }
  const disabled = busy || processing;
  return <>
    {camera ? <CameraReader read={read} close={failed => {
      setCamera(false);
      if (failed) message(t.unavailable);
    }} /> : <>
      <div className="lens"><ScanLine size={78} strokeWidth={1.3} aria-hidden /></div>
      <button className="btn primary" disabled={disabled} onClick={() => { message(""); setCamera(true); }}>
        <Camera aria-hidden />{t.start}
      </button>
      <input type="file" hidden ref={file} accept="image/png,image/jpeg,image/webp" onChange={event => {
        const photo = event.target.files?.[0];
        event.target.value = "";
        if (photo) void image(photo);
      }} />
      <button className="btn outline" disabled={disabled} onClick={() => file.current?.click()}>
        <ImagePlus aria-hidden />{t.image}
      </button>
    </>}
    <form noValidate onSubmit={event => {
      event.preventDefault();
      const lookupCode = String(new FormData(event.currentTarget).get("code")).replace(/\s/g, "").toUpperCase();
      if (!/^[A-Z2-7]{16}$/.test(lookupCode)) return message(t.invalid);
      setCamera(false);
      read({ lookupCode });
    }}>
      <label htmlFor="lookup">{t.manual}</label>
      <input id="lookup" dir="ltr" name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false}
        maxLength={24} disabled={disabled} />
      <button className="btn outline" disabled={disabled}>{disabled ? ary.loading : t.open}</button>
    </form>
  </>;
}
