/** "ta" = teaching assistant: sees dashboards and resolves help requests, but can't create or change anything. */
export type Role = "teacher" | "student" | "ta";

export const ROLE_LABEL: Record<Role, string> = { teacher: "Teacher", student: "Student", ta: "TA" };

/** A TA who joined a course or a single workshop with its join code. */
export interface AssistDoc {
  _id: string; // `${taId}:${courseId ?? workshopId}`
  taId: string;
  courseId?: string;
  workshopId?: string;
  joinedAt: Date;
}

export type StepStatus = "todo" | "done" | "stuck";

export interface UserDoc {
  _id: string;
  name: string;
  nameKey: string; // lowercased name. Unique for teachers; students may share a name.
  role: Role;
  /** Students only: the browser this account belongs to. Same name on another device = another student. */
  deviceId?: string;
  /** Students only: typed with the name to sign in to this account from another device. */
  returnCode?: string;
  createdAt: Date;
}

export interface WorkshopStep {
  id: string;
  title: string;
  description?: string;
}

/** A course groups workshops under one join code. */
export interface CourseDoc {
  _id: string;
  title: string;
  description?: string;
  code: string; // join code; shares one namespace with workshop codes
  teacherId: string;
  teacherName: string;
  createdAt: Date;
}

/** A student who joined a course. Gives access to every workshop in it. */
export interface EnrollmentDoc {
  _id: string; // `${courseId}:${studentId}`
  courseId: string;
  studentId: string;
  joinedAt: Date;
}

export interface WorkshopDoc {
  _id: string;
  /** Set when the workshop belongs to a course. */
  courseId?: string;
  title: string;
  description?: string;
  code: string; // join code shown to students
  teacherId: string;
  teacherName: string;
  steps: WorkshopStep[];
  isOpen: boolean;
  createdAt: Date;
}

/** Largest image a help reply can carry. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Reserved pseudo-step id for a help request not tied to any step. It lives in
 * `progress.steps` like a real step (real ids are UUIDs, so no collision) but never
 * in `workshop.steps`, so progress counts ignore it.
 */
export const GENERAL_HELP = "_general";
export const GENERAL_HELP_TITLE = "General question";

/** One reply in the thread on a help request. */
export interface HelpReply {
  id: string;
  authorId: string;
  authorName: string;
  role: Role;
  text: string;
  /** File name of an attached image, served from `/api/uploads/[name]`. */
  image?: string;
  at: Date;
  /** Set when the author changed the text after posting. */
  editedAt?: Date;
}

export interface StepProgress {
  status: StepStatus;
  note?: string;
  /** File name of an image sent with the help request, served from `/api/uploads/[name]`. */
  noteImage?: string;
  /** Set when the student changed their request note after sending it. */
  noteEditedAt?: Date;
  /** Replies while the step is stuck. Dropped with the note when the status changes. */
  replies?: HelpReply[];
  updatedAt: Date;
}

export interface ProgressDoc {
  _id: string; // `${workshopId}:${studentId}`
  workshopId: string;
  studentId: string;
  studentName: string;
  steps: Record<string, StepProgress>;
  joinedAt: Date;
  lastActiveAt: Date;
}

export type StudentOverall = "not_started" | "in_progress" | "needs_help" | "completed";

export interface StudentRow {
  studentId: string;
  studentName: string;
  overall: StudentOverall;
  doneCount: number;
  steps: Record<string, StepProgress>;
  lastActiveAt: string;
}

/** One student's standing across every workshop in a course. */
export interface LeaderRow {
  studentId: string;
  studentName: string;
  stepsDone: number;
  workshopsDone: number;
}

export interface HelpItem {
  studentId: string;
  studentName: string;
  stepId: string;
  stepTitle: string;
  note?: string;
  noteImage?: string;
  noteEdited?: boolean;
  replies: { id: string; authorId: string; authorName: string; role: Role; text: string; image?: string; at: string; edited?: boolean }[];
  since: string;
}

export interface BoardData {
  workshop: {
    id: string;
    title: string;
    code: string;
    isOpen: boolean;
    steps: WorkshopStep[];
  };
  summary: {
    students: number;
    completed: number;
    needsHelp: number;
    inProgress: number;
    notStarted: number;
  };
  rows: StudentRow[];
  help: HelpItem[];
  generatedAt: string;
}

// ---------- course content besides workshops ----------

/** Reading material in a course: text the teacher wrote, optionally with a link. */
export interface ReadingDoc {
  _id: string;
  courseId: string;
  teacherId: string;
  title: string;
  body: string;
  url?: string;
  createdAt: Date;
}

/** A student marked a reading as read. */
export interface ReadDoc {
  _id: string; // `${readingId}:${studentId}`
  readingId: string;
  studentId: string;
  readAt: Date;
}

export interface QuizQuestion {
  id: string;
  text: string;
  choices: string[];
  /** Index of the correct choice. */
  answer: number;
}

export type LiveState = "lobby" | "question" | "reveal" | "ended";

/**
 * Multiple-choice questions in a course. "self" is a quiz each student takes once at their own
 * pace; "live" is a session the teacher runs question by question against a timer.
 */
export interface QuizDoc {
  _id: string;
  courseId: string;
  teacherId: string;
  title: string;
  description?: string;
  mode: "self" | "live";
  questions: QuizQuestion[];
  /** Self-paced only: whether students may still submit. */
  isOpen: boolean;
  /** Live only: seconds to answer each question. */
  seconds?: number;
  /** Live only: where the session is. `startedAt` is when the current question opened. */
  live?: { state: LiveState; index: number; startedAt?: Date };
  createdAt: Date;
}

/** One student's answers to a quiz or live session. Scores are computed on read. */
export interface ResponseDoc {
  _id: string; // `${quizId}:${studentId}`
  quizId: string;
  studentId: string;
  studentName: string;
  /** By question id. `ms` (live only) is how long the student took, for speed points. */
  answers: Record<string, { choice: number; ms?: number }>;
  joinedAt: Date;
  /** Self-paced only. */
  submittedAt?: Date;
}

/** What the live-session screens poll for. Host and players get the same shape. */
export interface LiveView {
  state: LiveState;
  index: number;
  total: number;
  players: number;
  /** The current question. `answer` and `counts` appear only once it is revealed. */
  question?: {
    id: string;
    text: string;
    choices: string[];
    seconds: number;
    remainingMs: number;
    answered: number;
    answer?: number;
    counts?: number[];
  };
  /** The polling student, once they have joined. */
  me?: { name: string; choice?: number; score: number; rank: number; gained?: number };
  top: { studentId: string; name: string; score: number }[];
  /** Who is waiting, while in the lobby. */
  names?: string[];
}

/** A comment under a reading. Enrolled students and the course's teacher can post and see them. */
export interface CommentDoc {
  _id: string;
  readingId: string;
  authorId: string;
  /** Name when posted. Students are shown through `displayNames` instead while they are enrolled. */
  authorName: string;
  role: Role;
  text: string;
  at: Date;
  /** Set when the author changed the text after posting. */
  editedAt?: Date;
}
