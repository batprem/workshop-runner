import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteReading } from "@/app/content-actions";
import AutoRefresh from "@/components/AutoRefresh";
import ConfirmButton from "@/components/ConfirmButton";
import Header from "@/components/Header";
import ReadingBody from "@/components/ReadingBody";
import ReadingComments from "@/components/ReadingComments";
import Window from "@/components/Window";
import { ago } from "@/lib/ago";
import { courseMembers } from "@/lib/members";
import { courses, readings, reads } from "@/lib/mongo";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TeacherReading({ params }: PageProps<"/teacher/readings/[id]">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const r = await (await readings()).findOne({ _id: id, teacherId: user._id });
  if (!r) notFound();
  const [course, members, readDocs] = await Promise.all([
    (await courses()).findOne({ _id: r.courseId }),
    courseMembers(r.courseId),
    (await reads()).find({ readingId: id }).toArray(),
  ]);
  const readAt = new Map(readDocs.map((d) => [d.studentId, d.readAt]));
  // Counted over the enrolled students, so someone who read it and then left the course isn't included.
  const rows = members
    .map((m) => ({ id: m.studentId, name: m.label, at: readAt.get(m.studentId) }))
    .sort((a, b) => Number(Boolean(a.at)) - Number(Boolean(b.at)) || a.name.localeCompare(b.name));
  const readCount = rows.filter((x) => x.at).length;

  return (
    <>
      <Header user={user} />
      <AutoRefresh ms={10000} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            {course && (
              <p className="text-sm font-semibold">
                <Link href={`/teacher/courses/${course._id}`} className="underline decoration-dotted hover:text-peri">◀ {course.title}</Link>
              </p>
            )}
            <h1 className="text-3xl font-bold">{r.title}</h1>
            <p className="mt-2"><span className="badge bg-bubble">Reading</span></p>
          </div>
          <form action={deleteReading.bind(null, r._id)}>
            <ConfirmButton question="Delete this reading?" confirmLabel="Yes, delete" align="end">Delete</ConfirmButton>
          </form>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Window title="What students see" tone="bubble">
              <ReadingBody body={r.body} url={r.url} />
            </Window>
            <ReadingComments readingId={r._id} courseId={r.courseId} viewer={user} />
          </div>
          <Window title="Read by" tone="peri" aside={<span className="badge num bg-paper">{readCount}/{rows.length}</span>}>
            {rows.length === 0 ? (
              <p>No students have joined the course yet.</p>
            ) : (
              <ul className="space-y-1">
                {rows.map((x) => (
                  <li key={x.id} className="flex items-center gap-2">
                    <span className="pix shrink-0" data-s={x.at ? "done" : "todo"}>{x.at ? "✓" : ""}</span>
                    <span className="flex-1 truncate font-semibold">{x.name}</span>
                    {x.at && <span className="num opacity-70">{ago(x.at.toISOString())}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Window>
        </div>
      </main>
    </>
  );
}
