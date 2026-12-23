"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Invite } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Opens the guest site's RSVP page with this invite already picked (see WeddingRsvp's `prefill`). */
export function inviteRsvpLink(invite: Pick<Invite, "id" | "name">): string {
  const url = new URL("/", window.location.origin);
  url.searchParams.set("page", "rsvp");
  url.searchParams.set("invite", invite.id);
  url.searchParams.set("name", invite.name);
  return url.toString();
}

const CARD_WIDTH = 640;
const QR_SIZE = 520;
const PADDING = 60;
const NAME_LINE_HEIGHT = 46;

// Splits the name into lines that fit the card, so long names don't run off the edge.
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a shareable card: the QR code, the guest's name and a short prompt. */
async function drawInviteCard(canvas: HTMLCanvasElement, invite: Invite): Promise<void> {
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, inviteRsvpLink(invite), {
    width: QR_SIZE,
    margin: 0,
    errorCorrectionLevel: "M",
  });

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const nameFont = "600 36px Inter, system-ui, sans-serif";
  ctx.font = nameFont;
  const nameLines = wrapText(ctx, invite.name, CARD_WIDTH - PADDING * 2);

  canvas.width = CARD_WIDTH;
  canvas.height = PADDING + QR_SIZE + 48 + nameLines.length * NAME_LINE_HEIGHT + 40 + PADDING;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(qr, (CARD_WIDTH - QR_SIZE) / 2, PADDING);

  ctx.fillStyle = "#111827";
  ctx.font = nameFont;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  let y = PADDING + QR_SIZE + 48;
  for (const line of nameLines) {
    ctx.fillText(line, CARD_WIDTH / 2, y);
    y += NAME_LINE_HEIGHT;
  }

  ctx.fillStyle = "#6b7280";
  ctx.font = "400 24px Inter, system-ui, sans-serif";
  ctx.fillText("Scan to RSVP", CARD_WIDTH / 2, y + 8);
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not render image"))), "image/png")
  );
}

function fileName(invite: Invite): string {
  const slug = invite.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `rsvp-qr-${slug || invite.id}.png`;
}

export function InviteQrDialog({ invite, onClose }: { invite: Invite; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (canvasRef.current) drawInviteCard(canvasRef.current, invite);
  }, [invite]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      // Passing the promise (not the blob) keeps Safari's user-gesture check happy.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": canvasToPng(canvas) })]);
      setNotice({ text: "Image copied. Paste it into your chat." });
    } catch {
      setNotice({ text: "This browser can't copy images. Use Download instead.", error: true });
    }
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = URL.createObjectURL(await canvasToPng(canvas));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName(invite);
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteRsvpLink(invite));
      setNotice({ text: "Link copied." });
    } catch {
      setNotice({ text: "Couldn't copy the link.", error: true });
    }
  };

  const buttonClasses =
    "px-4 py-2 rounded-lg font-medium transition-all bg-white border border-admin-border text-admin-fg hover:bg-gray-50";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`RSVP QR code for ${invite.name}`}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-admin-fg">RSVP QR code</h3>
            <p className="text-sm text-admin-muted">
              Scanning opens the RSVP page with this invite already selected.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-admin-muted hover:text-admin-fg text-xl leading-none ml-4"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <canvas ref={canvasRef} className="w-full h-auto rounded-lg border border-admin-border" />

        <div className="grid grid-cols-2 gap-2 mt-4">
          <button
            onClick={handleCopyImage}
            className="col-span-2 px-4 py-2 rounded-lg font-medium transition-all bg-admin-accent text-white hover:bg-teal-800"
          >
            Copy image
          </button>
          <button onClick={handleDownload} className={buttonClasses}>
            Download
          </button>
          <button onClick={handleCopyLink} className={buttonClasses}>
            Copy link
          </button>
        </div>

        {notice && (
          <p className={cn("text-sm mt-3 text-center", notice.error ? "text-red-600" : "text-emerald-700")}>
            {notice.text}
          </p>
        )}
      </div>
    </div>
  );
}
