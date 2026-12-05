"use client";

import { useCallback, useEffect, useState } from "react";
import type { LiveView } from "@/lib/types";

/** Each choice keeps one colour and shape through a session, so it can be found at a glance. */
const CHOICE_STYLE = [
  { cls: "bg-cherry text-white", glyph: "▲" },
  { cls: "bg-peri", glyph: "◆" },
  { cls: "bg-sun", glyph: "●" },
  { cls: "bg-leaf", glyph: "■" },
];

/**
 * Polls a live session once a second. The countdown runs off the time left as the server reported
 * it, measured from when that reply arrived, so a wrong clock on the device doesn't matter.
 */
export function useLive(quizId: string, initial: LiveView) {
  const [snap, setSnap] = useState({ view: initial, at: 0 });
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`/api/quizzes/${quizId}/live`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const view: LiveView = await r.json();
      const at = Date.now();
      setSnap({ view, at });
      setNow(at);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [quizId]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 1000);
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [refresh]);

  const q = snap.view.question;
  const remainingMs = !q ? 0 : snap.at ? Math.max(0, q.remainingMs - Math.max(0, now - snap.at)) : q.remainingMs;
  /** `synced` is false until the first poll lands; until then the view is the server-rendered one. */
  return { view: snap.view, remainingMs, offline, refresh, synced: snap.at > 0 };
}

export function Countdown({ ms, seconds }: { ms: number; seconds: number }) {
  const left = Math.ceil(ms / 1000);
  return (
    <div className="flex items-center gap-3">
      <div className="meter flex-1" role="timer" aria-label={`${left} seconds left`}>
        <span style={{ width: `${Math.min(100, (ms / (seconds * 1000)) * 100)}%` }} />
      </div>
      <span className={`badge num ${left <= 5 ? "bg-cherry text-white" : "bg-paper"}`}>{left}s</span>
    </div>
  );
}

/**
 * The answer choices. Buttons when `onPick` is given, plain tiles otherwise (host screen, or a
 * player who can no longer answer). Once the answer is known the wrong ones fade and every tile
 * shows how many picked it.
 */
export function Choices({
  question: q,
  picked,
  onPick,
}: {
  question: NonNullable<LiveView["question"]>;
  picked?: number;
  onPick?: (choice: number) => void;
}) {
  const shown = q.answer !== undefined;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {q.choices.map((c, i) => {
        const s = CHOICE_STYLE[i % CHOICE_STYLE.length];
        const cls = `flex w-full items-center gap-3 rounded-[5px] border-2 border-ink px-4 py-3 text-left font-semibold ${s.cls} ${
          shown && q.answer !== i ? "opacity-40" : ""
        } ${picked === i ? "ring-4 ring-ink" : ""}`;
        const inner = (
          <>
            <span aria-hidden>{s.glyph}</span>
            <span className="flex-1">{c}</span>
            {picked === i && <span className="badge bg-paper text-ink">Yours</span>}
            {shown && q.answer === i && <span className="badge bg-paper text-ink">✓ Correct</span>}
            {q.counts && <span className="badge num bg-paper text-ink">{q.counts[i]}</span>}
          </>
        );
        return (
          <li key={i}>
            {onPick ? (
              <button type="button" onClick={() => onPick(i)} className={`${cls} cursor-pointer hover:brightness-110 active:translate-0.5`}>
                {inner}
              </button>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Podium({ top, meId }: { top: LiveView["top"]; meId?: string }) {
  if (top.length === 0) return <p>No players yet.</p>;
  return (
    <ol className="space-y-1">
      {top.map((r, i) => (
        <li key={r.studentId} className={`flex items-center gap-3 rounded-[5px] px-2 py-1 ${r.studentId === meId ? "bg-sun" : ""}`}>
          <span className={`badge num ${i < 3 && r.score > 0 ? "bg-sun" : "bg-paper"}`}>{i + 1}</span>
          <span className="flex-1 truncate font-semibold">{r.name}</span>
          <span className="num">{r.score}</span>
        </li>
      ))}
    </ol>
  );
}
