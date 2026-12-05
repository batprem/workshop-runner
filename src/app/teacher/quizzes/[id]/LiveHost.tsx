"use client";

import { useEffect, useRef, useTransition } from "react";
import { resetLive, stepLive } from "@/app/content-actions";
import ConfirmButton from "@/components/ConfirmButton";
import { Choices, Countdown, Podium, useLive } from "@/components/live";
import Window from "@/components/Window";
import type { LiveView } from "@/lib/types";

/** The teacher's screen for a live session. Made to be projected: it never shows an answer early. */
export default function LiveHost({ quizId, initial }: { quizId: string; initial: LiveView }) {
  const { view, remainingMs, offline, refresh, synced } = useLive(quizId, initial);
  const [pending, start] = useTransition();
  const q = view.question;

  function step() {
    start(async () => {
      await stepLive(quizId, view.state, view.index);
      await refresh();
    });
  }

  // Shows the answer by itself when time runs out or everyone has answered.
  const due = synced && view.state === "question" && !!q && (remainingMs <= 0 || (view.players > 0 && q.answered >= view.players));
  const autoStepped = useRef(-1);
  useEffect(() => {
    if (view.state === "lobby") autoStepped.current = -1; // session was reset
    if (!due || autoStepped.current === view.index) return;
    autoStepped.current = view.index;
    stepLive(quizId, "question", view.index).then(refresh);
  }, [due, view.state, view.index, quizId, refresh]);

  const last = view.index + 1 >= view.total;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge bg-peri">{view.players} {view.players === 1 ? "player" : "players"}</span>
        {q && <span className="badge bg-paper">Question {view.index + 1}/{view.total}</span>}
        {q && <span className="badge bg-paper">{q.answered}/{view.players} answered</span>}
        {offline && <span className="badge bg-cherry text-white">! Connection lost, retrying…</span>}
      </div>

      {view.state === "lobby" && (
        <Window title="Lobby" tone="peri">
          <p className="mb-3">Students open this session from the course page. Start when everyone is in.</p>
          {view.names && view.names.length > 0 ? (
            <ul className="mb-4 flex flex-wrap gap-2">
              {view.names.map((n, i) => (
                <li key={i} className="badge bg-paper">{n}</li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm opacity-70">Nobody has joined yet.</p>
          )}
          <button type="button" onClick={step} disabled={pending} className="btn btn-primary">Start</button>
        </Window>
      )}

      {q && (
        <Window title={`Question ${view.index + 1}`} tone={view.state === "reveal" ? "leaf" : "sun"} bodyClassName="space-y-4 p-4">
          <p className="text-2xl font-bold">{q.text}</p>
          {view.state === "question" && <Countdown ms={remainingMs} seconds={q.seconds} />}
          <Choices question={q} />
          <button type="button" onClick={step} disabled={pending} className="btn btn-primary">
            {view.state === "question" ? "Show answer" : last ? "Finish" : "Next question"}
          </button>
        </Window>
      )}

      {(view.state === "reveal" || view.state === "ended") && (
        <Window title={view.state === "ended" ? "Final results" : "Leaderboard"} tone="peri">
          <Podium top={view.top} />
        </Window>
      )}

      {view.state !== "lobby" && (
        <form action={resetLive.bind(null, quizId)}>
          <ConfirmButton question="Start over? Scores from this run are deleted." confirmLabel="Yes, restart" className="btn">
            {view.state === "ended" ? "Play again" : "Restart session"}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
