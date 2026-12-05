"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";

/** Button that opens a projection-sized QR code linking to /join/<code>. */
export default function JoinQR({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState("");
  const [copied, setCopied] = useState(false);
  // The full link needs location.origin, so it is built on the client when the dialog opens.
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!open || !url) return;
    QRCode.toDataURL(url, { margin: 1, width: 720, errorCorrectionLevel: "M" }).then(setSrc).catch(() => setSrc(""));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, url]);

  function show() {
    setUrl(`${location.origin}/join/${code}`);
    setOpen(true);
  }

  return (
    <>
      <button type="button" onClick={show} className="btn btn-sm" aria-haspopup="dialog">
        QR code
      </button>
      {/* Portaled: the trigger lives inside a <p>, which must not contain the dialog's divs. */}
      {open && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`QR code to join with code ${code}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"
        >
          <div className="flex max-h-full flex-col items-center gap-3 overflow-auto rounded-[5px] border-2 border-ink bg-paper p-5 text-center">
            {src ? (
              // Data URL rendered on the client; next/image adds nothing here.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={`QR code for ${url}`} className="aspect-square w-[min(60vh,80vw)] border-2 border-ink" />
            ) : (
              <p className="p-10">Making the QR code…</p>
            )}
            <p className="joincode rounded-[5px] border-2 border-ink bg-sun px-4 py-1 text-3xl">{code}</p>
            <p className="num text-sm">{url}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(url).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
                className="btn btn-sm"
              >
                {copied ? "Copied!" : "Copy URL"}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-sm" autoFocus>
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
