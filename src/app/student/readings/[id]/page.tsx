import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { setRead } from "@/app/content-actions";
import AutoRefresh from "@/components/AutoRefresh";
import Header from "@/components/Header";
import ReadingBody from "@/components/ReadingBody";
import ReadingComments from "@/components/ReadingComments";
import SubmitButton from "@/components/SubmitButton";
import Window from "@/components/Window";
import { isEnrolled } from "@/lib/access";
import { courses, readings, reads } from "@/lib/mongo";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function StudentReading({ params }: PageProps<"/student/readings/[id]">) {
  const { id } = await params;
  const user = await requireUser("student");
  const r = await (await readings()).findOne({ _id: id });
  if (!r) notFound();
  if (!(await isEnrolled(user, r.courseId))) redirect("/student");
  const [course, read] = await Promise.all([
    (await courses()).findOne({ _id: r.courseId }),
    (await reads()).findOne({ _id: `${id}:${user._id}` }),
  ]);

  return (
    <>
      <Header user={user} />
      {/* New comments from classmates and the teacher show up without a reload. */}
      <AutoRefresh ms={10000} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        {course && (
          <p className="mb-3 text-sm font-semibold">
            <Link href={`/student/courses/${course._id}`} className="underline decoration-dotted hover:text-peri">◀ {course.title}</Link>
          </p>
        )}
        <Window title={r.title} tone={read ? "leaf" : "bubble"} aside={<span className={`badge ${read ? "bg-leaf" : "bg-paper"}`}>{read ? "Read" : "Reading"}</span>}>
          <ReadingBody body={r.body} url={r.url} />
          <form action={setRead.bind(null, r._id, !read)} className="mt-6 border-t-2 border-dotted border-ink/30 pt-4">
            {read ? (
              <SubmitButton className="btn-sm">Mark as unread</SubmitButton>
            ) : (
              <SubmitButton>✓ Mark as read</SubmitButton>
            )}
          </form>
        </Window>
        <ReadingComments readingId={r._id} courseId={r.courseId} viewer={user} className="mt-6" />
      </main>
    </>
  );
}
