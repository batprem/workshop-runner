import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Window from "@/components/Window";
import { courses } from "@/lib/mongo";
import { requireUser } from "@/lib/session";
import QuizForm from "./QuizForm";

/** `?mode=live` makes a live session; anything else a self-paced quiz. */
export default async function NewQuiz({ params, searchParams }: PageProps<"/teacher/courses/[id]/quizzes/new">) {
  const { id } = await params;
  const user = await requireUser("teacher");
  const c = await (await courses()).findOne({ _id: id, teacherId: user._id });
  if (!c) notFound();
  const mode = (await searchParams).mode === "live" ? "live" : "self";
  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <p className="mb-3 text-sm font-semibold">
          <Link href={`/teacher/courses/${c._id}`} className="underline decoration-dotted hover:text-peri">◀ {c.title}</Link>
        </p>
        <Window title={mode === "live" ? "New live session" : "New quiz"} tone={mode === "live" ? "tang" : "sun"} bodyClassName="p-5">
          <QuizForm courseId={c._id} mode={mode} />
        </Window>
      </main>
    </>
  );
}
