import { addReadingComment } from "@/app/content-actions";
import CommentItem from "@/components/CommentItem";
import SubmitButton from "@/components/SubmitButton";
import Window from "@/components/Window";
import { ago } from "@/lib/ago";
import { courseMembers } from "@/lib/members";
import { comments } from "@/lib/mongo";
import { ROLE_LABEL, type UserDoc } from "@/lib/types";

/** The discussion under a reading, shared by the student, TA and teacher pages. */
export default async function ReadingComments({ readingId, courseId, viewer, className = "" }: { readingId: string; courseId: string; viewer: UserDoc; className?: string }) {
  const [list, members] = await Promise.all([(await comments()).find({ readingId }).sort({ at: 1 }).toArray(), courseMembers(courseId)]);
  const labelOf = new Map(members.map((m) => [m.studentId, m.label]));
  return (
    <Window title="Comments" tone="peri" className={className} aside={list.length > 0 ? <span className="badge num bg-paper">{list.length}</span> : null}>
      {list.length === 0 ? (
        <p className="mb-4 text-sm opacity-70">No comments yet.</p>
      ) : (
        <ul className="mb-4 space-y-3">
          {list.map((c) => (
            <CommentItem
              key={c._id}
              readingId={readingId}
              comment={{
                id: c._id,
                name: labelOf.get(c.authorId) ?? c.authorName,
                staffLabel: c.role === "student" ? undefined : ROLE_LABEL[c.role],
                text: c.text,
                when: ago(c.at.toISOString()),
                edited: Boolean(c.editedAt),
                mine: c.authorId === viewer._id,
                canDelete: c.authorId === viewer._id || viewer.role === "teacher",
              }}
            />
          ))}
        </ul>
      )}
      <form action={addReadingComment} className="space-y-2">
        <input type="hidden" name="readingId" value={readingId} />
        <textarea name="text" required rows={2} maxLength={1000} aria-label="Your comment" placeholder={viewer.role === "student" ? "Ask a question or share a thought…" : "Reply to the class…"} className="field" />
        <SubmitButton className="btn-primary btn-sm" pendingText="Posting…">Post comment</SubmitButton>
      </form>
    </Window>
  );
}
