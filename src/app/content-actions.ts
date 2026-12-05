"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/app/actions";
import { isEnrolled, taCourse } from "@/lib/access";
import { comments, courses, ensureIndexes, quizzes, readings, reads, responses } from "@/lib/mongo";
import { DEFAULT_SECONDS } from "@/lib/quiz";
import { requireUser } from "@/lib/session";
import type { LiveState, QuizDoc, QuizQuestion } from "@/lib/types";

// ---------- teacher: reading ----------

async function ownedCourseId(courseId: string) {
  const teacher = await requireUser("teacher");
  const c = await (await courses()).findOne({ _id: courseId, teacherId: teacher._id }, { projection: { _id: 1 } });
  return c ? { teacher, courseId: c._id } : null;
}

export async function createReading(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const owned = await ownedCourseId(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "That course no longer exists." };
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const body = String(formData.get("body") ?? "").trim().slice(0, 20000);
  const url = String(formData.get("url") ?? "").trim().slice(0, 500);
  if (!title) return { error: "Give the reading a title." };
  if (!body && !url) return { error: "Add some text or a link." };
  // Only web links, so a stored "javascript:" URL can never end up in an href.
  if (url && !/^https?:\/\//i.test(url)) return { error: "The link must start with http:// or https://" };

  await ensureIndexes();
  const id = randomUUID();
  await (await readings()).insertOne({
    _id: id,
    courseId: owned.courseId,
    teacherId: owned.teacher._id,
    title,
    body,
    url: url || undefined,
    createdAt: new Date(),
  });
  redirect(`/teacher/courses/${owned.courseId}`);
}

export async function deleteReading(readingId: string) {
  const teacher = await requireUser("teacher");
  const r = await (await readings()).findOne({ _id: readingId, teacherId: teacher._id });
  if (!r) throw new Error("Reading not found");
  await Promise.all([
    (await readings()).deleteOne({ _id: r._id }),
    (await reads()).deleteMany({ readingId: r._id }),
    (await comments()).deleteMany({ readingId: r._id }),
  ]);
  redirect(`/teacher/courses/${r.courseId}`);
}

// ---------- teacher: quizzes and live sessions ----------

export async function createQuiz(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const owned = await ownedCourseId(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "That course no longer exists." };
  const mode = formData.get("mode") === "live" ? "live" : "self";
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const description = String(formData.get("description") ?? "").trim().slice(0, 300);
  if (!title) return { error: "Give it a title." };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("questions") ?? "[]"));
  } catch {
    raw = null;
  }
  if (!Array.isArray(raw)) return { error: "Could not read the questions. Please try again." };

  const questions: QuizQuestion[] = [];
  for (const item of raw.slice(0, 50) as { text?: unknown; choices?: unknown; answer?: unknown }[]) {
    const text = String(item?.text ?? "").trim().slice(0, 300);
    const all = (Array.isArray(item?.choices) ? item.choices : []).slice(0, 4).map((c) => String(c ?? "").trim().slice(0, 120));
    // Choices left blank are dropped, so the correct index is re-pointed at what remains.
    const kept = all.map((c, i) => ({ c, i })).filter((x) => x.c);
    if (!text && kept.length === 0) continue; // a row left entirely blank
    const n = questions.length + 1;
    if (!text) return { error: `Question ${n} needs its question text.` };
    if (kept.length < 2) return { error: `Question ${n} needs at least two choices.` };
    const answer = kept.findIndex((x) => x.i === Number(item?.answer));
    if (answer < 0) return { error: `Mark the correct choice for question ${n}.` };
    questions.push({ id: randomUUID(), text, choices: kept.map((x) => x.c), answer });
  }
  if (questions.length === 0) return { error: "Add at least one question." };

  const seconds = Math.min(120, Math.max(5, Number(formData.get("seconds")) || DEFAULT_SECONDS));

  await ensureIndexes();
  const id = randomUUID();
  await (await quizzes()).insertOne({
    _id: id,
    courseId: owned.courseId,
    teacherId: owned.teacher._id,
    title,
    description: description || undefined,
    mode,
    questions,
    isOpen: true,
    ...(mode === "live" ? { seconds, live: { state: "lobby" as const, index: 0 } } : {}),
    createdAt: new Date(),
  });
  redirect(`/teacher/quizzes/${id}`);
}

async function ownedQuiz(quizId: string): Promise<QuizDoc> {
  const teacher = await requireUser("teacher");
  const q = await (await quizzes()).findOne({ _id: quizId, teacherId: teacher._id });
  if (!q) throw new Error("Quiz not found");
  return q;
}

export async function toggleQuizOpen(quizId: string) {
  const q = await ownedQuiz(quizId);
  await (await quizzes()).updateOne({ _id: q._id }, { $set: { isOpen: !q.isOpen } });
  revalidatePath(`/teacher/quizzes/${quizId}`);
}

export async function deleteQuiz(quizId: string) {
  const q = await ownedQuiz(quizId);
  await Promise.all([(await quizzes()).deleteOne({ _id: q._id }), (await responses()).deleteMany({ quizId: q._id })]);
  redirect(`/teacher/courses/${q.courseId}`);
}

/**
 * Moves a live session one stage on: lobby → question 1 → its answer → question 2 … → ended.
 * The caller says which stage it saw, and that is part of the query, so two clicks (or the host
 * screen's own timer firing alongside a click) can't skip a stage.
 */
export async function stepLive(quizId: string, from: LiveState, index: number) {
  const q = await ownedQuiz(quizId);
  if (q.mode !== "live" || from === "ended") return;
  const next =
    from === "lobby"
      ? { state: "question" as const, index: 0, startedAt: new Date() }
      : from === "question"
        ? { state: "reveal" as const, index }
        : index + 1 < q.questions.length
          ? { state: "question" as const, index: index + 1, startedAt: new Date() }
          : { state: "ended" as const, index };
  await (await quizzes()).updateOne({ _id: q._id, "live.state": from, "live.index": index }, { $set: { live: next } });
}

/** Back to the lobby with a clean slate, to run the same session again. */
export async function resetLive(quizId: string) {
  const q = await ownedQuiz(quizId);
  if (q.mode !== "live") return;
  await Promise.all([
    (await quizzes()).updateOne({ _id: q._id }, { $set: { live: { state: "lobby", index: 0 } } }),
    (await responses()).deleteMany({ quizId: q._id }),
  ]);
  revalidatePath(`/teacher/quizzes/${quizId}`);
}

// ---------- student ----------

export async function setRead(readingId: string, read: boolean) {
  const student = await requireUser("student");
  const r = await (await readings()).findOne({ _id: readingId }, { projection: { courseId: 1 } });
  if (!r || !(await isEnrolled(student, r.courseId))) throw new Error("Reading not found");
  const _id = `${readingId}:${student._id}`;
  if (read) {
    await (await reads()).updateOne({ _id }, { $setOnInsert: { readingId, studentId: student._id, readAt: new Date() } }, { upsert: true });
  } else {
    await (await reads()).deleteOne({ _id, studentId: student._id });
  }
  revalidatePath(`/student/readings/${readingId}`);
}

/** One attempt per student: a second submit leaves the first untouched. */
export async function submitQuiz(formData: FormData) {
  const student = await requireUser("student");
  const quizId = String(formData.get("quizId") ?? "");
  const q = await (await quizzes()).findOne({ _id: quizId, mode: "self" });
  if (!q || !(await isEnrolled(student, q.courseId))) throw new Error("Quiz not found");
  if (!q.isOpen) throw new Error("Quiz is closed");

  const answers: Record<string, { choice: number }> = {};
  for (const question of q.questions) {
    const v = formData.get(`q:${question.id}`);
    const choice = Number(v);
    if (v !== null && Number.isInteger(choice) && choice >= 0 && choice < question.choices.length) answers[question.id] = { choice };
  }
  const now = new Date();
  await (await responses()).updateOne(
    { _id: `${quizId}:${student._id}` },
    { $setOnInsert: { quizId, studentId: student._id, studentName: student.name, answers, joinedAt: now, submittedAt: now } },
    { upsert: true },
  );
  revalidatePath(`/student/quizzes/${quizId}`);
}

/** Puts the student in a live session's player list. Safe to call again. */
export async function joinLive(quizId: string) {
  const student = await requireUser("student");
  const q = await (await quizzes()).findOne({ _id: quizId, mode: "live" }, { projection: { courseId: 1 } });
  if (!q || !(await isEnrolled(student, q.courseId))) throw new Error("Session not found");
  await (await responses()).updateOne(
    { _id: `${quizId}:${student._id}` },
    { $setOnInsert: { quizId, studentId: student._id, studentName: student.name, answers: {}, joinedAt: new Date() } },
    { upsert: true },
  );
}

/** Records a live answer: only for the question on screen, within its time, and only the first one. */
export async function answerLive(quizId: string, questionId: string, choice: number) {
  const student = await requireUser("student");
  const q = await (await quizzes()).findOne({ _id: quizId, mode: "live" });
  const live = q?.live;
  if (!q || live?.state !== "question" || !live.startedAt) return;
  const question = q.questions[live.index];
  if (!question || question.id !== questionId) return;
  if (!Number.isInteger(choice) || choice < 0 || choice >= question.choices.length) return;
  const ms = Date.now() - live.startedAt.getTime();
  // A second of grace for answers sent right at the buzzer.
  if (ms > (q.seconds ?? DEFAULT_SECONDS) * 1000 + 1000) return;
  // Matches only a student who joined (enrolment was checked then) and hasn't answered this yet.
  await (await responses()).updateOne(
    { _id: `${quizId}:${student._id}`, studentId: student._id, [`answers.${questionId}`]: { $exists: false } },
    { $set: { [`answers.${questionId}`]: { choice, ms: Math.max(0, ms) } } },
  );
}

// ---------- reading comments ----------

/** The reading, if this user may discuss it: the teacher who owns it, a TA assisting its course, or an enrolled student. */
async function discussableReading(readingId: string) {
  const user = await requireUser();
  const r = await (await readings()).findOne({ _id: readingId }, { projection: { courseId: 1, teacherId: 1 } });
  const ok =
    r &&
    (user.role === "teacher"
      ? r.teacherId === user._id
      : user.role === "ta"
        ? Boolean(await taCourse(user, r.courseId))
        : await isEnrolled(user, r.courseId));
  if (!r || !ok) throw new Error("Reading not found");
  return { user, reading: r };
}

function revalidateReading(readingId: string) {
  revalidatePath(`/student/readings/${readingId}`);
  revalidatePath(`/teacher/readings/${readingId}`);
  revalidatePath(`/ta/readings/${readingId}`);
}

export async function addReadingComment(formData: FormData) {
  const readingId = String(formData.get("readingId") ?? "");
  const text = String(formData.get("text") ?? "").trim().slice(0, 1000);
  if (!text) return;
  const { user } = await discussableReading(readingId);
  await ensureIndexes();
  await (await comments()).insertOne({ _id: randomUUID(), readingId, authorId: user._id, authorName: user.name, role: user.role, text, at: new Date() });
  revalidateReading(readingId);
}

/** Authors remove their own comments; the teacher can remove any. */
export async function deleteReadingComment(readingId: string, commentId: string) {
  const { user } = await discussableReading(readingId);
  await (await comments()).deleteOne({ _id: commentId, readingId, ...(user.role === "teacher" ? {} : { authorId: user._id }) });
  revalidateReading(readingId);
}

/** Only the author can change a comment's text; the author id is part of the query. */
export async function editReadingComment(formData: FormData) {
  const readingId = String(formData.get("readingId") ?? "");
  const commentId = String(formData.get("commentId") ?? "");
  const text = String(formData.get("text") ?? "").trim().slice(0, 1000);
  if (!text) return;
  const { user } = await discussableReading(readingId);
  await (await comments()).updateOne({ _id: commentId, readingId, authorId: user._id }, { $set: { text, editedAt: new Date() } });
  revalidateReading(readingId);
}
