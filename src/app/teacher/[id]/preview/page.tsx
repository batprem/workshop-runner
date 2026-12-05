import Link from "next/link";
import LinkText from "@/components/LinkText";
import { notFound } from "next/navigation";
import StepCard from "@/app/student/[id]/StepCard";
import Header from "@/components/Header";
import { Meter, OverallBadge } from "@/components/StatusBadge";
import Window from "@/components/Window";
import { workshops } from "@/lib/mongo";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The workshop as a student who has just joined sees it. Nothing here can be clicked into effect. */
export default async function PreviewWorkshop({ params }: PageProps<"/teacher/[id]/preview">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const w = await (await workshops()).findOne({ _id: id, teacherId: user._id });
  if (!w) notFound();

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[5px] border-2 border-ink bg-sun p-2 text-sm">
          <span className="font-semibold">Preview: this is what a student sees. The buttons do nothing here.</span>
          <span className="flex gap-2">
            <Link href={`/teacher/${w._id}/edit`} className="btn btn-sm">Edit</Link>
            <Link href={`/teacher/${w._id}`} className="btn btn-sm">Back</Link>
          </span>
        </div>

        <Window title={w.title} tone="mint" aside={<OverallBadge value="not_started" />} className="mb-6">
          {w.description && <p><LinkText text={w.description} /></p>}
          <p className="text-sm opacity-70">Teacher: {w.teacherName}</p>
          <div className="mt-3 flex items-center gap-3">
            <Meter done={0} total={w.steps.length} className="flex-1" />
            <span className="text-sm">0/{w.steps.length} done</span>
          </div>
          {!w.isOpen && (
            <p className="mt-3 rounded-[5px] border-2 border-ink bg-sun p-2 text-sm">
              This workshop has been closed by the teacher. You can still review your steps.
            </p>
          )}
        </Window>

        <ol className="space-y-4">
          {w.steps.map((s, i) => (
            <StepCard key={s.id} index={i + 1} workshopId={w._id} step={s} studentName={user.name} studentId={user._id} disabled={!w.isOpen} preview={w.isOpen} />
          ))}
        </ol>
      </main>
    </>
  );
}
