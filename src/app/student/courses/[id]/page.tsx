import ConfirmButton from "@/components/ConfirmButton";
import { redirect } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import Header from "@/components/Header";
import Window from "@/components/Window";
import { Meter, OverallBadge } from "@/components/StatusBadge";
import { leaveCourse } from "@/app/actions";
import { courses, enrollments, progress, quizzes, readings, reads, responses, workshops } from "@/lib/mongo";
import { requireUser } from "@/lib/session";
import { quizScore } from "@/lib/quiz";
import { overallFor } from "@/lib/status";

export const dynamic = "force-dynamic";

export default async function StudentCourse({ params }: PageProps<"/student/courses/[id]">) {
  const { id } = await params;
  const user = await requireUser("student");
  const [c, enrolled] = await Promise.all([
    (await courses()).findOne({ _id: id }),
    (await enrollments()).findOne({ _id: `${id}:${user._id}` }),
  ]);
  if (!c || !enrolled) redirect("/student");

  const list = await (await workshops()).find({ courseId: id }).sort({ createdAt: 1 }).toArray();
  const mine = await (await progress()).find({ studentId: user._id, workshopId: { $in: list.map((w) => w._id) } }).toArray();
  const byWorkshop = new Map(mine.map((p) => [p.workshopId, p]));
  const finished = list.filter((w) => {
    const p = byWorkshop.get(w._id);
    return p && overallFor(w, p.steps).overall === "completed";
  }).length;

  const [readingList, quizList] = await Promise.all([
    (await readings()).find({ courseId: id }, { projection: { title: 1 } }).sort({ createdAt: 1 }).toArray(),
    (await quizzes()).find({ courseId: id }).sort({ createdAt: 1 }).toArray(),
  ]);
  const [myReads, myResponses] = await Promise.all([
    (await reads()).find({ studentId: user._id, readingId: { $in: readingList.map((r) => r._id) } }, { projection: { readingId: 1 } }).toArray(),
    (await responses()).find({ studentId: user._id, quizId: { $in: quizList.map((q) => q._id) } }).toArray(),
  ]);
  const haveRead = new Set(myReads.map((r) => r.readingId));
  const responseOf = new Map(myResponses.map((r) => [r.quizId, r]));
  const selfQuizzes = quizList.filter((q) => q.mode === "self");
  const liveSessions = quizList.filter((q) => q.mode === "live");
  // Each kind of activity keeps one title-bar colour (workshop mint, live tang, reading bubble,
  // quiz sun); progress is shown by the badge, not the colour.
  const empty = list.length + readingList.length + quizList.length === 0;

  return (
    <>
      <Header user={user} />
      {/* New items the teacher adds, and a live session starting, show up without a manual reload. */}
      <AutoRefresh ms={10000} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <Window title={c.title} tone="peri" aside={<span className="badge bg-paper">Course</span>} className="mb-6">
          {c.description && <p>{c.description}</p>}
          <p className="text-sm opacity-70">Teacher: {c.teacherName}</p>
          <div className="mt-3 flex items-center gap-3">
            <Meter done={finished} total={list.length} className="flex-1" />
            <span className="text-sm">{finished}/{list.length} workshops done</span>
          </div>
        </Window>

        {liveSessions.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-2 font-bold">Live sessions</h2>
            <ul className="space-y-4">
              {liveSessions.map((q) => {
                const state = q.live?.state ?? "lobby";
                return (
                  <li key={q._id}>
                    <Window
                      href={`/student/quizzes/${q._id}`}
                      title={q.title}
                      tone="tang"
                      aside={
                        <span className={`badge ${state === "ended" ? "bg-paper" : state === "lobby" ? "bg-sun" : "bg-leaf"}`}>
                          {state === "ended" ? "Ended" : state === "lobby" ? "Join now" : "Live now"}
                        </span>
                      }
                    >
                      <p className="text-sm">{q.description || `${q.questions.length} ${q.questions.length === 1 ? "question" : "questions"}, answered together against the clock.`}</p>
                    </Window>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {empty ? (
          <div className="checker p-8 text-center">
            <p>Nothing in this course yet. Things appear here when your teacher adds them.</p>
          </div>
        ) : list.length === 0 ? null : (
          <section>
          <h2 className="mb-2 font-bold">Workshops</h2>
          <ol className="space-y-4">
            {list.map((w, i) => {
              const p = byWorkshop.get(w._id);
              const { overall, doneCount } = overallFor(w, p?.steps ?? {});
              // A closed workshop the student never started can't be opened, so it isn't a link.
              const canOpen = w.isOpen || Boolean(p);
              return (
                <li key={w._id}>
                  <Window
                    href={canOpen ? `/student/${w._id}` : undefined}
                    title={`${i + 1}. ${w.title}`}
                    tone="mint"
                    aside={w.isOpen || p ? <OverallBadge value={overall} /> : <span className="badge bg-paper">Closed</span>}
                  >
                    {w.description && <p className="mb-2 text-sm">{w.description}</p>}
                    <div className="flex items-center gap-3">
                      <Meter done={doneCount} total={w.steps.length} className="flex-1" />
                      <span className="text-sm">{doneCount}/{w.steps.length} steps{w.isOpen ? "" : " · closed"}</span>
                    </div>
                  </Window>
                </li>
              );
            })}
          </ol>
          </section>
        )}

        {readingList.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-2 font-bold">Reading</h2>
            <ul className="space-y-4">
              {readingList.map((r) => (
                <li key={r._id}>
                  <Window
                    href={`/student/readings/${r._id}`}
                    title={r.title}
                    tone="bubble"
                    aside={<span className={`badge ${haveRead.has(r._id) ? "bg-leaf" : "bg-paper"}`}>{haveRead.has(r._id) ? "Read" : "Not read"}</span>}
                  >
                    <p className="text-sm">Open to read.</p>
                  </Window>
                </li>
              ))}
            </ul>
          </section>
        )}

        {selfQuizzes.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-2 font-bold">Quizzes</h2>
            <ul className="space-y-4">
              {selfQuizzes.map((q) => {
                const mine = responseOf.get(q._id);
                const score = mine ? quizScore(q, mine.answers) : 0;
                return (
                  <li key={q._id}>
                    <Window
                      href={`/student/quizzes/${q._id}`}
                      title={q.title}
                      tone="sun"
                      aside={<span className={`badge ${mine ? "bg-leaf" : "bg-paper"}`}>{mine ? "Submitted" : q.isOpen ? "Not taken" : "Closed"}</span>}
                    >
                      {q.description && <p className="mb-2 text-sm">{q.description}</p>}
                      <div className="flex items-center gap-3">
                        <Meter done={score} total={q.questions.length} className="flex-1" />
                        <span className="text-sm">{mine ? `${score}/${q.questions.length} correct` : `${q.questions.length} ${q.questions.length === 1 ? "question" : "questions"}`}</span>
                      </div>
                    </Window>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <form action={leaveCourse.bind(null, c._id)} className="mt-10 text-right">
          <ConfirmButton question="Leave this course?" confirmLabel="Yes, leave" className="text-sm underline decoration-dotted hover:text-cherry cursor-pointer" align="end">Leave this course</ConfirmButton>
        </form>
      </main>
    </>
  );
}
