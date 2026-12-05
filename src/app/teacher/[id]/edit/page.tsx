import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Window from "@/components/Window";
import { workshops } from "@/lib/mongo";
import { requireUser } from "@/lib/session";
import NewWorkshopForm from "../../new/NewWorkshopForm";

export const dynamic = "force-dynamic";

export default async function EditWorkshop({ params }: PageProps<"/teacher/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const w = await (await workshops()).findOne({ _id: id, teacherId: user._id });
  if (!w) notFound();
  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <p className="mb-3 text-sm font-semibold">
          <Link href={`/teacher/${w._id}`} className="underline decoration-dotted hover:text-peri">◀ {w.title}</Link>
        </p>
        <Window title="Edit workshop" bodyClassName="p-5">
          <NewWorkshopForm
            workshop={{ id: w._id, title: w.title, description: w.description ?? "", steps: w.steps.map((s) => ({ id: s.id, title: s.title, hint: s.description ?? "" })) }}
          />
        </Window>
      </main>
    </>
  );
}
