import { NextResponse } from "next/server";
import { isEnrolled } from "@/lib/access";
import { quizzes, responses } from "@/lib/mongo";
import { buildLiveView } from "@/lib/quiz";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Polled by the host screen (the teacher who owns the session) and by each player. */
export async function GET(_req: Request, ctx: RouteContext<"/api/quizzes/[id]/live">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const q = await (await quizzes()).findOne({ _id: id, mode: "live" });
  const allowed = q && (user.role === "teacher" ? q.teacherId === user._id : await isEnrolled(user, q.courseId));
  if (!q || !allowed) return NextResponse.json({ error: "not found" }, { status: 404 });

  const docs = await (await responses()).find({ quizId: id }).toArray();
  const view = buildLiveView(q, docs, user.role === "student" ? user._id : undefined);
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
