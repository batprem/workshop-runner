"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { createQuiz } from "@/app/content-actions";

type Q = { key: number; text: string; choices: string[]; answer: number };
const blank = (key: number): Q => ({ key, text: "", choices: ["", "", "", ""], answer: 0 });

export default function QuizForm({ courseId, mode }: { courseId: string; mode: "self" | "live" }) {
  const [state, action, pending] = useActionState(createQuiz, undefined);
  const nextKey = useRef(1);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [seconds, setSeconds] = useState("20");
  const [qs, setQs] = useState<Q[]>([blank(0)]);

  function update(key: number, patch: Partial<Q>) {
    setQs((list) => list.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  }

  return (
    <form
      // Submitted by hand rather than through `action`: React resets a form after its action, which
      // would put the timer and the correct-answer dots back to their defaults on a rejected submit.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-5"
    >
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="mode" value={mode} />
      {/* The questions travel as one JSON field; the server validates every part of it. */}
      <input type="hidden" name="questions" value={JSON.stringify(qs.map(({ text, choices, answer }) => ({ text, choices, answer })))} />

      <label className="block">
        <span className="mb-1 block font-semibold">Title</span>
        <input name="title" required maxLength={120} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder={mode === "live" ? "Friday recap" : "Week 1 check"} />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Description (optional)</span>
        <input name="description" maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} className="field" />
      </label>
      {mode === "live" && (
        <label className="block">
          <span className="mb-1 block font-semibold">Time per question</span>
          <select name="seconds" value={seconds} onChange={(e) => setSeconds(e.target.value)} className="field">
            {[10, 20, 30, 60, 90].map((s) => (
              <option key={s} value={s}>{s} seconds</option>
            ))}
          </select>
        </label>
      )}

      <fieldset>
        <legend className="mb-1 font-semibold">Questions</legend>
        <ol className="space-y-4">
          {qs.map((q, i) => (
            <li key={q.key} className="rounded-[5px] border-2 border-ink bg-paper p-3">
              <div className="mb-2 flex items-start gap-2">
                <span className="pix mt-1.5 shrink-0" aria-hidden>{i + 1}</span>
                <input
                  value={q.text}
                  onChange={(e) => update(q.key, { text: e.target.value })}
                  required={i === 0}
                  maxLength={300}
                  aria-label={`Question ${i + 1}`}
                  placeholder="Question"
                  className="field"
                />
                <button
                  type="button"
                  onClick={() => setQs((list) => (list.length > 1 ? list.filter((x) => x.key !== q.key) : list))}
                  disabled={qs.length === 1}
                  aria-label={`Remove question ${i + 1}`}
                  title="Remove question"
                  className="btn btn-danger btn-sm mt-1 shrink-0 text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ✕
                </button>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {q.choices.map((c, j) => (
                  <li key={j} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${q.key}`}
                      checked={q.answer === j}
                      onChange={() => update(q.key, { answer: j })}
                      aria-label={`Choice ${j + 1} is correct`}
                      title="Correct answer"
                      className="h-5 w-5 shrink-0 accent-leaf"
                    />
                    <input
                      value={c}
                      onChange={(e) => update(q.key, { choices: q.choices.map((x, k) => (k === j ? e.target.value : x)) })}
                      maxLength={120}
                      aria-label={`Question ${i + 1} choice ${j + 1}`}
                      placeholder={j < 2 ? `Choice ${j + 1}` : `Choice ${j + 1} (optional)`}
                      className="field"
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm opacity-70">Select the dot beside the correct choice.</p>
        <button type="button" onClick={() => setQs((list) => [...list, blank(nextKey.current++)])} className="btn btn-sun btn-sm mt-3">
          + Add question
        </button>
      </fieldset>

      {state?.error && <p className="badge bg-cherry text-white">! {state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Loading…" : mode === "live" ? "Create live session" : "Create quiz"}
      </button>
    </form>
  );
}
