import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Window from "@/components/Window";
import { courses } from "@/lib/mongo";
import { requireUser } from "@/lib/session";
import NewReadingForm from "./NewReadingForm";

export default async function NewReading({ params }: PageProps<"/teacher/courses/[id]/readings/new">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const c = await (await courses()).findOne({ _id: id, teacherId: user._id });
  if (!c) notFound();
  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <p className="mb-3 text-sm font-semibold">
          <Link href={`/teacher/courses/${c._id}`} className="underline decoration-dotted hover:text-peri">◀ {c.title}</Link>
        </p>
        <Window title="New reading" tone="bubble" bodyClassName="p-5">
          <NewReadingForm courseId={c._id} />
        </Window>
      </main>
    </>
  );
}
