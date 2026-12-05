import Link from "next/link";
import { notFound } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import Header from "@/components/Header";
import ReadingBody from "@/components/ReadingBody";
import ReadingComments from "@/components/ReadingComments";
import Window from "@/components/Window";
import { taCourse } from "@/lib/access";
import { readings } from "@/lib/mongo";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** A TA reads the material and joins the discussion; only the teacher can change or delete it. */
export default async function TaReading({ params }: PageProps<"/ta/readings/[id]">) {
  const { id } = await params;
  const user = await requireUser("ta");
  const r = await (await readings()).findOne({ _id: id });
  const course = r ? await taCourse(user, r.courseId) : null;
  if (!r || !course) notFound();

  return (
    <>
      <Header user={user} />
      <AutoRefresh ms={10000} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <p className="mb-3 text-sm font-semibold">
          <Link href={`/ta/courses/${course._id}`} className="underline decoration-dotted hover:text-peri">◀ {course.title}</Link>
        </p>
        <Window title={r.title} tone="bubble" aside={<span className="badge bg-paper">Reading</span>}>
          <ReadingBody body={r.body} url={r.url} />
        </Window>
        <ReadingComments readingId={r._id} courseId={r.courseId} viewer={user} className="mt-6" />
      </main>
    </>
  );
}
