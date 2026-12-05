import { displayNames } from "./status";
import type { LiveView, QuizDoc, QuizQuestion, ResponseDoc } from "./types";

export const DEFAULT_SECONDS = 20;

/** Correct answers in a self-paced quiz. Iterates the quiz's questions, so stray answers are ignored. */
export function quizScore(quiz: QuizDoc, answers: ResponseDoc["answers"]): number {
  let n = 0;
  for (const q of quiz.questions) if (answers[q.id]?.choice === q.answer) n++;
  return n;
}

/** Live points for one question: 500 for being right, plus up to 500 more for being fast. */
export function livePoints(q: QuizQuestion, a: ResponseDoc["answers"][string] | undefined, seconds: number): number {
  if (!a || a.choice !== q.answer) return 0;
  return Math.round(500 + 500 * Math.max(0, 1 - (a.ms ?? 0) / (seconds * 1000)));
}

/**
 * The state of a live session for one screen. Pass `viewerId` for a student; leave it out for the
 * host. Scores only count questions whose answer has been shown, so the ranking can't leak the
 * answer to the question still being played.
 */
export function buildLiveView(quiz: QuizDoc, docs: ResponseDoc[], viewerId?: string): LiveView {
  const live = quiz.live ?? { state: "lobby" as const, index: 0 };
  const seconds = quiz.seconds ?? DEFAULT_SECONDS;
  const total = quiz.questions.length;
  const revealed = live.state === "lobby" ? 0 : live.state === "question" ? live.index : live.state === "reveal" ? live.index + 1 : total;

  const labels = displayNames(docs);
  const ranked = docs
    .map((d) => {
      let score = 0;
      for (const q of quiz.questions.slice(0, revealed)) score += livePoints(q, d.answers[q.id], seconds);
      return { studentId: d.studentId, name: labels.get(d.studentId) ?? d.studentName, score };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const q = live.state === "question" || live.state === "reveal" ? quiz.questions[live.index] : undefined;
  const shown = live.state === "reveal";
  const view: LiveView = {
    state: live.state,
    index: live.index,
    total,
    players: docs.length,
    top: viewerId ? (shown || live.state === "ended" ? ranked.slice(0, 5) : []) : ranked.slice(0, 10),
  };
  if (live.state === "lobby") view.names = ranked.slice(0, 200).map((r) => r.name);

  if (q) {
    const counts = q.choices.map(() => 0);
    let answered = 0;
    for (const d of docs) {
      const a = d.answers[q.id];
      if (!a) continue;
      answered++;
      if (a.choice >= 0 && a.choice < counts.length) counts[a.choice]++;
    }
    const endsAt = (live.startedAt?.getTime() ?? 0) + seconds * 1000;
    view.question = {
      id: q.id,
      text: q.text,
      choices: q.choices,
      seconds,
      remainingMs: live.state === "question" ? Math.max(0, endsAt - Date.now()) : 0,
      answered,
      ...(shown ? { answer: q.answer, counts } : {}),
    };
  }

  const mine = viewerId ? docs.find((d) => d.studentId === viewerId) : undefined;
  if (mine) {
    const rank = ranked.findIndex((r) => r.studentId === mine.studentId);
    view.me = {
      name: ranked[rank].name,
      choice: q ? mine.answers[q.id]?.choice : undefined,
      score: ranked[rank].score,
      rank: rank + 1,
      ...(q && shown ? { gained: livePoints(q, mine.answers[q.id], seconds) } : {}),
    };
  }
  return view;
}
