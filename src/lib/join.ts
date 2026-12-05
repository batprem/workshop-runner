import { assists, courses, enrollments, ensureIndexes, progress, workshops } from "@/lib/mongo";
import type { UserDoc } from "@/lib/types";

export function normalizeCode(raw: string) {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

type JoinResult = { dest: string } | { error: string };

/** Joins a student or TA to the workshop or course behind `code`. Returns where to send them, or why not. */
export async function joinByCode(user: UserDoc, code: string): Promise<JoinResult> {
  if (user.role === "ta") return joinTa(user, code);
  if (user.role !== "student") return { error: "Only students and TAs join with a code." };

  const w = await (await workshops()).findOne({ code });
  if (!w) {
    // Not a workshop code: it may be a course code, which enrols the student in the whole course.
    const c = await (await courses()).findOne({ code });
    if (!c) return { error: "That code was not found. Check it with your teacher." };
    await ensureIndexes();
    await (await enrollments()).updateOne(
      { _id: `${c._id}:${user._id}` },
      { $setOnInsert: { courseId: c._id, studentId: user._id, joinedAt: new Date() } },
      { upsert: true },
    );
    return { dest: `/student/courses/${c._id}` };
  }
  if (!w.isOpen) return { error: "This workshop is closed." };

  await ensureIndexes();
  const now = new Date();
  await (await progress()).updateOne(
    { _id: `${w._id}:${user._id}` },
    {
      $setOnInsert: { workshopId: w._id, studentId: user._id, steps: {}, joinedAt: now },
      $set: { studentName: user.name, lastActiveAt: now },
    },
    { upsert: true },
  );
  return { dest: `/student/${w._id}` };
}

async function joinTa(ta: UserDoc, code: string): Promise<JoinResult> {
  const [w, c] = await Promise.all([(await workshops()).findOne({ code }), (await courses()).findOne({ code })]);
  if (!w && !c) return { error: "That code was not found. Check it with the teacher." };

  await ensureIndexes();
  const target = c ? { courseId: c._id } : { workshopId: w!._id };
  await (await assists()).updateOne(
    { _id: `${ta._id}:${c ? c._id : w!._id}` },
    { $setOnInsert: { taId: ta._id, ...target, joinedAt: new Date() } },
    { upsert: true },
  );
  return { dest: c ? `/ta/courses/${c._id}` : `/ta/${w!._id}` };
}
