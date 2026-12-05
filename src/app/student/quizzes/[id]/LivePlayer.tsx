"use client";

import { useEffect, useRef, useState } from "react";
import { answerLive, joinLive } from "@/app/content-actions";
import { Choices, Countdown, Podium, useLive } from "@/components/live";
import Window from "@/components/Window";
import type { LiveView } from "@/lib/types";

export default function LivePlayer({ quizId, studentId, initial }: { quizId: string; studentId: string; initial: LiveView }) {
  const { view, remainingMs, offline, refresh, synced } = useLive(quizId, initial);
  // The tap is shown at once; the server's copy takes over when the next poll arrives.
  const [tapped, setTapped] = useState<{ questionId: string; choice: number } | null>(null);
  const q = view.question;
  const me = view.me;

  // Join on arrival, and again if the teacher restarted the session (which clears the players).
  const joining = useRef(false);
  useEffect(() => {
    if (!synced || me || view.state === "ended" || joining.current) return;
    joining.current = true;
    joinLive(quizId)
      .then(refresh)
      .finally(() => {
        joining.current = false;
      });
  }, [synced, me, view.state, quizId, refresh]);

  const picked = me?.choice ?? (q && tapped?.questionId === q.id ? tapped.choice : undefined);
  const canAnswer = view.state === "question" && !!me && picked === undefined && remainingMs > 0;

  function pick(choice: number) {
    if (!q) return;
    setTapped({ questionId: q.id, choice });
    answerLive(quizId, q.id, choice).then(refresh);
  }

  return (
    <div className="space-y-6">
      {offline && <p className="badge bg-cherry text-white">! Connection lost, retrying…</p>}

      {view.state === "lobby" && (
        <Window title="Get ready" tone="peri">
          <p className="text-lg font-bold">{me ? `You're in, ${me.name}!` : "Joining…"}</p>
          <p className="mt-1">Waiting for your teacher to start. {view.players} {view.players === 1 ? "player" : "players"} here.</p>
        </Window>
      )}

      {q && (
        <Window
          title={`Question ${view.index + 1}/${view.total}`}
          tone={view.state === "reveal" ? (me?.gained ? "leaf" : "tang") : "sun"}
          aside={me && <span className="badge num bg-paper">{me.score} pts</span>}
          bodyClassName="space-y-4 p-4"
        >
          <p className="text-xl font-bold">{q.text}</p>
          {view.state === "question" && <Countdown ms={remainingMs} seconds={q.seconds} />}
          <Choices question={q} picked={picked} onPick={canAnswer ? pick : undefined} />
          {view.state === "question" && picked !== undefined && <p>Answer locked in. Waiting for the others…</p>}
          {view.state === "question" && picked === undefined && remainingMs <= 0 && <p>Time&apos;s up!</p>}
          {view.state === "reveal" && me && (
            <p className={`rounded-[5px] border-2 border-ink p-2 font-semibold ${me.gained ? "bg-leaf" : "bg-paper"}`}>
              {me.gained ? `★ Correct! +${me.gained} points` : picked === undefined ? "No answer this time." : "Not this time."} You are #{me.rank} of {view.players}.
            </p>
          )}
        </Window>
      )}

      {view.state === "ended" && (
        <Window title="Finished" tone="leaf">
          {me ? (
            <p className="text-lg font-bold">You finished #{me.rank} of {view.players} with {me.score} points.</p>
          ) : (
            <p>This session has ended.</p>
          )}
        </Window>
      )}

      {(view.state === "reveal" || view.state === "ended") && (
        <Window title="Top players" tone="peri">
          <Podium top={view.top} meId={studentId} />
        </Window>
      )}
    </div>
  );
}
