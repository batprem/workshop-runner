import ConfirmButton from "@/components/ConfirmButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import JoinQR from "@/components/JoinQR";
import Header from "@/components/Header";
import Window from "@/components/Window";
import { deleteCourse, removeStudent, setWorkshopCourse } from "@/app/actions";
import AutoRefresh from "@/components/AutoRefresh";
import { Meter } from "@/components/StatusBadge";
import { courses, enrollments, progress, quizzes, readings, reads, responses, users, workshops } from "@/lib/mongo";
import { requireUser } from "@/lib/session";
import { buildBoard, buildLeaderboard } from "@/lib/status";

export const dynamic = "force-dynamic";

export default async function TeacherCourse({ params }: PageProps<"/teacher/courses/[id]">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const c = await (await courses()).findOne({ _id: id, teacherId: user._id });
  if (!c) notFound();

  const wcol = await workshops();
  const [inCourse, others, enrolledDocs] = await Promise.all([
    wcol.find({ courseId: id, teacherId: user._id }).sort({ createdAt: 1 }).toArray(),
    wcol.find({ teacherId: user._id, courseId: { $ne: id } }, { projection: { title: 1 } }).sort({ createdAt: -1 }).toArray(),
    (await enrollments()).find({ courseId: id }).toArray(),
  ]);
  const enrolled = enrolledDocs.length;
  const [docs, names] = await Promise.all([
    (await progress()).find({ workshopId: { $in: inCourse.map((w) => w._id) } }).toArray(),
    (await users()).find({ _id: { $in: enrolledDocs.map((e) => e.studentId) } }, { projection: { name: 1 } }).toArray(),
  ]);
  const boards = inCourse.map((w) => buildBoard(w, docs.filter((p) => p.workshopId === w._id)));
  const nameOf = new Map(names.map((u) => [u._id, u.name]));
  const leaders = buildLeaderboard(
    inCourse,
    docs,
    enrolledDocs.flatMap((e) => {
      const name = nameOf.get(e.studentId);
      return name ? [{ studentId: e.studentId, studentName: name, joinedAt: e.joinedAt }] : [];
    }),
  );
  const totalSteps = inCourse.reduce((n, w) => n + w.steps.length, 0);

  const [readingList, quizList] = await Promise.all([
    (await readings()).find({ courseId: id }, { projection: { title: 1 } }).sort({ createdAt: 1 }).toArray(),
    (await quizzes()).find({ courseId: id }, { projection: { title: 1, mode: 1, isOpen: 1, live: 1 } }).sort({ createdAt: 1 }).toArray(),
  ]);
  const countBy = (rows: { _id: string; n: number }[]) => new Map(rows.map((r) => [r._id, r.n]));
  const [readCount, responseCount] = await Promise.all([
    (await reads())
      .aggregate<{ _id: string; n: number }>([{ $match: { readingId: { $in: readingList.map((r) => r._id) } } }, { $group: { _id: "$readingId", n: { $sum: 1 } } }])
      .toArray()
      .then(countBy),
    (await responses())
      .aggregate<{ _id: string; n: number }>([{ $match: { quizId: { $in: quizList.map((q) => q._id) } } }, { $group: { _id: "$quizId", n: { $sum: 1 } } }])
      .toArray()
      .then(countBy),
  ]);
  const selfQuizzes = quizList.filter((q) => q.mode === "self");
  const liveSessions = quizList.filter((q) => q.mode === "live");
  // The four activity boxes are one height; a long list scrolls inside its box.
  const box = "h-48 overflow-y-auto";
  const winShadow = "shadow-[4px_4px_0_var(--color-ink)]";
  const row = "flex items-center gap-2 border-t-2 border-dotted border-ink/30 px-4 py-2 first:border-t-0 hover:bg-paper";

  return (
    <>
      <Header user={user} />
      {/* Keeps the leaderboard current while the class works. */}
      <AutoRefresh ms={10000} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold opacity-70">Course</p>
            <h1 className="text-3xl font-bold">{c.title}</h1>
            {c.description && <p className="mt-1">{c.description}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-2">
              Join code
              <span className="joincode rounded-[5px] border-2 border-ink bg-sun px-3 py-0.5 text-2xl">{c.code}</span>
              <CopyButton text={c.code} />
              <JoinQR code={c.code} />
              <span className="badge bg-paper">{enrolled} enrolled</span>
            </p>
            <p className="mt-2 text-sm opacity-70">Students who join with this code get every workshop in the course.</p>
          </div>
          <div className="flex gap-2">
            <form action={deleteCourse.bind(null, c._id)}>
              <ConfirmButton question="Delete this course? Workshops are kept; reading and quizzes are deleted." confirmLabel="Yes, delete" align="end">Delete course</ConfirmButton>
            </form>
          </div>
        </div>

        {/* One column per kind of activity, each a list with its own "+ Add". */}
        <div className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Window title="Workshops" tone="mint" bodyClassName={box} className={winShadow} aside={<Link href={`/teacher/new?course=${c._id}`} className="btn btn-sm">+ Add</Link>}>
            {boards.length === 0 ? (
              <p className="p-4 text-sm">No workshops yet.</p>
            ) : (
              <ul>
                {boards.map((b) => (
                  // relative: the "remove from course" question covers exactly this row
                  <li key={b.workshop.id} className="relative flex items-center border-t-2 border-dotted border-ink/30 first:border-t-0 hover:bg-paper">
                    <Link href={`/teacher/${b.workshop.id}`} className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-4">
                      <span className="flex-1 truncate font-semibold">{b.workshop.title}</span>
                      {!b.workshop.isOpen && <span className="badge bg-paper">Closed</span>}
                      {b.summary.needsHelp > 0 && <span className="badge num bg-cherry text-white">{b.summary.needsHelp} stuck</span>}
                      <span className="badge num bg-paper">{b.summary.completed}/{b.summary.students} done</span>
                    </Link>
                    <form action={setWorkshopCourse} className="px-2">
                      <input type="hidden" name="workshopId" value={b.workshop.id} />
                      <input type="hidden" name="courseId" value="" />
                      <ConfirmButton
                        question="Remove?"
                        confirmLabel="Yes"
                        floating
                        className="pix cursor-pointer hover:bg-cherry hover:text-white"
                        title={`Remove ${b.workshop.title} from course`}
                      >
                        {/* Bin, drawn with square strokes to sit with the pixel font. */}
                        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
                          <path d="M2 4h12M6 4V2h4v2M4 4v10h8V4M7 7v4M9 7v4" />
                        </svg>
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Window>
          <Window title="Reading" tone="bubble" bodyClassName={box} className={winShadow} aside={<Link href={`/teacher/courses/${c._id}/readings/new`} className="btn btn-sm">+ Add</Link>}>
            {readingList.length === 0 ? (
              <p className="p-4 text-sm">No reading material yet.</p>
            ) : (
              <ul>
                {readingList.map((r) => (
                  <li key={r._id}>
                    <Link href={`/teacher/readings/${r._id}`} className={row}>
                      <span className="flex-1 truncate font-semibold">{r.title}</span>
                      <span className="badge num bg-paper">{readCount.get(r._id) ?? 0} read</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Window>
          <Window title="Quizzes" tone="sun" bodyClassName={box} className={winShadow} aside={<Link href={`/teacher/courses/${c._id}/quizzes/new`} className="btn btn-sm">+ Add</Link>}>
            {selfQuizzes.length === 0 ? (
              <p className="p-4 text-sm">No quizzes yet.</p>
            ) : (
              <ul>
                {selfQuizzes.map((q) => (
                  <li key={q._id}>
                    <Link href={`/teacher/quizzes/${q._id}`} className={row}>
                      <span className="flex-1 truncate font-semibold">{q.title}</span>
                      {!q.isOpen && <span className="badge bg-paper">Closed</span>}
                      <span className="badge num bg-paper">{responseCount.get(q._id) ?? 0} submitted</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Window>
          <Window title="Live sessions" tone="tang" bodyClassName={box} className={winShadow} aside={<Link href={`/teacher/courses/${c._id}/quizzes/new?mode=live`} className="btn btn-sm">+ Add</Link>}>
            {liveSessions.length === 0 ? (
              <p className="p-4 text-sm">No live sessions yet.</p>
            ) : (
              <ul>
                {liveSessions.map((q) => {
                  const state = q.live?.state ?? "lobby";
                  return (
                    <li key={q._id}>
                      <Link href={`/teacher/quizzes/${q._id}`} className={row}>
                        <span className="flex-1 truncate font-semibold">{q.title}</span>
                        <span className={`badge ${state === "ended" ? "bg-paper" : state === "lobby" ? "bg-sun" : "bg-leaf"}`}>
                          {state === "ended" ? "Ended" : state === "lobby" ? "Ready" : "Live"}
                        </span>
                        <span className="badge num bg-paper">{responseCount.get(q._id) ?? 0} joined</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Window>
        </div>

        <Window title="Leaderboard" tone="peri" bodyClassName="" className="mt-8">
          {leaders.length === 0 ? (
            <p className="p-4">No students have joined yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b-2 border-ink bg-paper text-left text-sm">
                  <tr>
                    <th className="px-4 py-2">Rank</th>
                    <th className="px-4 py-2">Student</th>
                    <th className="px-4 py-2">Workshops done</th>
                    <th className="px-4 py-2">Steps done</th>
                    <th className="px-4 py-2"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {leaders.map((r, i) => (
                    <tr key={r.studentId} className="border-t-2 border-dotted border-ink/40 first:border-t-0">
                      <td className="px-4 py-2">
                        <span className={`badge num ${i < 3 && r.stepsDone > 0 ? "bg-sun" : "bg-paper"}`}>{i + 1}</span>
                      </td>
                      <td className="px-4 py-2 font-semibold">{r.studentName}</td>
                      <td className="num px-4 py-2">{r.workshopsDone}/{inCourse.length}</td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Meter done={r.stepsDone} total={totalSteps} className="w-28" />
                          <span className="num">{r.stepsDone}/{totalSteps}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <form action={removeStudent.bind(null, c._id, r.studentId)}>
                          <ConfirmButton
                            question={`Remove ${r.studentName} and their progress?`}
                            confirmLabel="Yes, remove"
                            align="end"
                            className="pix cursor-pointer hover:bg-cherry hover:text-white"
                            title={`Remove ${r.studentName} from course`}
                          >
                            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
                              <path d="M2 4h12M6 4V2h4v2M4 4v10h8V4M7 7v4M9 7v4" />
                            </svg>
                          </ConfirmButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Window>

        {others.length > 0 && (
          <Window title="Add an existing workshop" tone="sun" className="mt-8 max-w-xl">
            <form action={setWorkshopCourse} className="flex items-stretch gap-2">
              <input type="hidden" name="courseId" value={c._id} />
              <select name="workshopId" required aria-label="Workshop to add" className="field flex-1">
                {others.map((w) => (
                  <option key={w._id} value={w._id}>{w.title}</option>
                ))}
              </select>
              <button className="btn btn-sun">Add</button>
            </form>
          </Window>
        )}
      </main>
    </>
  );
}
