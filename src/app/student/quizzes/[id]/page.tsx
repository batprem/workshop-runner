import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { submitQuiz } from "@/app/content-actions";
import Header from "@/components/Header";
import { Meter } from "@/components/StatusBadge";
import SubmitButton from "@/components/SubmitButton";
import Window from "@/components/Window";
import { isEnrolled } from "@/lib/access";
import { courses, quizzes, responses } from "@/lib/mongo";
import { buildLiveView, quizScore } from "@/lib/quiz";
import { requireUser } from "@/lib/session";
import LivePlayer from "./LivePlayer";

export const dynamic = "force-dynamic";

export default async function StudentQuiz({ params }: PageProps<"/student/quizzes/[id]">) {
  const { id } = await params;
  const user = await requireUser("student");
  const q = await (await quizzes()).findOne({ _id: id });
  if (!q) notFound();
  if (!(await isEnrolled(user, q.courseId))) redirect("/student");
  const course = await (await courses()).findOne({ _id: q.courseId });
  const back = course && (
    <p className="mb-3 text-sm font-semibold">
      <Link href={`/student/courses/${course._id}`} className="underline decoration-dotted hover:text-peri">◀ {course.title}</Link>
    </p>
  );

  if (q.mode === "live") {
    const docs = await (await responses()).find({ quizId: id }).toArray();
    return (
      <>
        <Header user={user} />
        <main className="mx-auto w-full max-w-2xl px-4 py-8">
          {back}
          <h1 className="mb-4 text-2xl font-bold">{q.title}</h1>
          <LivePlayer quizId={q._id} studentId={user._id} initial={buildLiveView(q, docs, user._id)} />
        </main>
      </>
    );
  }

  const mine = await (await responses()).findOne({ _id: `${id}:${user._id}` });
  const total = q.questions.length;
  const score = mine ? quizScore(q, mine.answers) : 0;

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        {back}
        <Window title={q.title} tone={mine ? "leaf" : "sun"} aside={<span className="badge bg-paper">Quiz</span>} className="mb-6">
          {q.description && <p>{q.description}</p>}
          {mine ? (
            <div className="mt-1 flex items-center gap-3">
              <Meter done={score} total={total} className="flex-1" />
              <span className="text-sm">You scored {score}/{total}</span>
            </div>
          ) : q.isOpen ? (
            <p className="text-sm opacity-70">{total} {total === 1 ? "question" : "questions"}. You can submit once.</p>
          ) : (
            <p className="mt-1 rounded-[5px] border-2 border-ink bg-sun p-2 text-sm">This quiz has been closed by the teacher.</p>
          )}
        </Window>

        {(mine || q.isOpen) && (
          <form action={submitQuiz} className="space-y-4">
            <input type="hidden" name="quizId" value={q._id} />
            <ol className="space-y-4">
              {q.questions.map((question, i) => {
                const chosen = mine?.answers[question.id]?.choice;
                return (
                  <li key={question.id}>
                    <Window
                      title={`Question ${i + 1}`}
                      tone={!mine ? "mint" : chosen === question.answer ? "leaf" : "tang"}
                      aside={mine && <span className="badge bg-paper">{chosen === question.answer ? "✓ Correct" : "✕ Wrong"}</span>}
                    >
                      <fieldset>
                        <legend className="mb-2 font-semibold">{question.text}</legend>
                        <ul className="space-y-2">
                          {question.choices.map((c, j) => (
                            <li key={j}>
                              {mine ? (
                                // After submitting: the right answer is ticked, and the student's own pick is labelled.
                                <div className={`flex items-center gap-2 rounded-[5px] border-2 border-ink px-3 py-2 ${j === question.answer ? "bg-leaf" : "bg-paper"}`}>
                                  <span className="pix shrink-0" data-s={j === question.answer ? "done" : "todo"}>{j === question.answer ? "✓" : ""}</span>
                                  <span className="flex-1">{c}</span>
                                  {chosen === j && <span className="badge bg-paper">Your answer</span>}
                                </div>
                              ) : (
                                <label className="flex cursor-pointer items-center gap-3 rounded-[5px] border-2 border-ink bg-paper px-3 py-2 has-checked:bg-sun">
                                  <input type="radio" name={`q:${question.id}`} value={j} required className="h-5 w-5 shrink-0 accent-ink" />
                                  <span>{c}</span>
                                </label>
                              )}
                            </li>
                          ))}
                        </ul>
                      </fieldset>
                    </Window>
                  </li>
                );
              })}
            </ol>
            {!mine && <SubmitButton pendingText="Submitting…">Submit answers</SubmitButton>}
          </form>
        )}
      </main>
    </>
  );
}
