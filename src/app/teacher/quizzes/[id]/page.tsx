import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteQuiz, toggleQuizOpen } from "@/app/content-actions";
import AutoRefresh from "@/components/AutoRefresh";
import ConfirmButton from "@/components/ConfirmButton";
import Header from "@/components/Header";
import { Meter } from "@/components/StatusBadge";
import Window from "@/components/Window";
import { ago } from "@/lib/ago";
import { courses, quizzes, responses } from "@/lib/mongo";
import { buildLiveView, quizScore } from "@/lib/quiz";
import { requireUser } from "@/lib/session";
import { displayNames } from "@/lib/status";
import LiveHost from "./LiveHost";

export const dynamic = "force-dynamic";

export default async function TeacherQuiz({ params }: PageProps<"/teacher/quizzes/[id]">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const q = await (await quizzes()).findOne({ _id: id, teacherId: user._id });
  if (!q) notFound();
  const [course, docs] = await Promise.all([
    (await courses()).findOne({ _id: q.courseId }),
    (await responses()).find({ quizId: id }).toArray(),
  ]);
  const live = q.mode === "live";
  const total = q.questions.length;

  const labels = displayNames(docs);
  const rows = docs
    .map((d) => ({ id: d.studentId, name: labels.get(d.studentId) ?? d.studentName, score: quizScore(q, d.answers), at: d.submittedAt ?? d.joinedAt }))
    .sort((a, b) => b.score - a.score || a.at.getTime() - b.at.getTime() || a.name.localeCompare(b.name));

  return (
    <>
      <Header user={user} />
      {/* The live host screen polls for itself. */}
      {!live && <AutoRefresh ms={8000} />}
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            {course && (
              <p className="text-sm font-semibold">
                <Link href={`/teacher/courses/${course._id}`} className="underline decoration-dotted hover:text-peri">◀ {course.title}</Link>
              </p>
            )}
            <h1 className="text-3xl font-bold">{q.title}</h1>
            {q.description && <p className="mt-1">{q.description}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`badge ${live ? "bg-tang" : "bg-sun"}`}>{live ? "Live session" : "Quiz"}</span>
              <span className="badge bg-paper">{total} {total === 1 ? "question" : "questions"}</span>
              {live && <span className="badge bg-paper">{q.seconds}s each</span>}
              {!live && !q.isOpen && <span className="badge bg-paper">Closed</span>}
            </p>
          </div>
          <div className="flex gap-2">
            {!live && (
              <form action={toggleQuizOpen.bind(null, q._id)}>
                <button className="btn">{q.isOpen ? "Close quiz" : "Reopen quiz"}</button>
              </form>
            )}
            <form action={deleteQuiz.bind(null, q._id)}>
              <ConfirmButton question={live ? "Delete this session and its scores?" : "Delete this quiz and all answers?"} confirmLabel="Yes, delete" align="end">Delete</ConfirmButton>
            </form>
          </div>
        </div>

        {live ? (
          <LiveHost quizId={q._id} initial={buildLiveView(q, docs)} />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Window title="Results" tone="peri" bodyClassName="" aside={<span className="badge num bg-paper">{rows.length} submitted</span>}>
              {rows.length === 0 ? (
                <p className="p-4">Nobody has submitted yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="border-b-2 border-ink bg-paper text-left text-sm">
                      <tr>
                        <th className="px-4 py-2">Student</th>
                        <th className="px-4 py-2">Score</th>
                        <th className="px-4 py-2">Submitted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id} className="border-t-2 border-dotted border-ink/40 first:border-t-0">
                          <td className="px-4 py-2 font-semibold">{r.name}</td>
                          <td className="px-4 py-2 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <Meter done={r.score} total={total} className="w-24" />
                              <span className="num">{r.score}/{total}</span>
                            </div>
                          </td>
                          <td className="num px-4 py-2 opacity-70">{ago(r.at.toISOString())}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Window>

            <Window title="Questions" tone="sun">
              <ol className="space-y-4">
                {q.questions.map((question, i) => {
                  const right = docs.filter((d) => d.answers[question.id]?.choice === question.answer).length;
                  return (
                    <li key={question.id}>
                      <p className="font-semibold">{i + 1}. {question.text}</p>
                      <ul className="mt-1 space-y-1 text-sm">
                        {question.choices.map((c, j) => {
                          const n = docs.filter((d) => d.answers[question.id]?.choice === j).length;
                          return (
                            <li key={j} className="flex items-center gap-2">
                              <span className="pix shrink-0" data-s={j === question.answer ? "done" : "todo"}>{j === question.answer ? "✓" : ""}</span>
                              <span className="flex-1">{c}</span>
                              <span className="num opacity-70">{n}</span>
                            </li>
                          );
                        })}
                      </ul>
                      {docs.length > 0 && <p className="num mt-1 opacity-70">{right}/{docs.length} correct</p>}
                    </li>
                  );
                })}
              </ol>
            </Window>
          </div>
        )}
      </main>
    </>
  );
}
