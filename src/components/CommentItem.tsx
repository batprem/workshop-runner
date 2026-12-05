"use client";

import { useState, useTransition } from "react";
import { deleteReadingComment, editReadingComment } from "@/app/content-actions";
import ConfirmButton from "@/components/ConfirmButton";

export type CommentView = {
  id: string;
  name: string;
  /** "Teacher" or "TA"; unset for students. */
  staffLabel?: string;
  text: string;
  when: string;
  edited: boolean;
  mine: boolean;
  canDelete: boolean;
};

const link = "cursor-pointer text-sm underline decoration-dotted";

/** One comment under a reading. Its author can edit it in place. */
export default function CommentItem({ readingId, comment: c }: { readingId: string; comment: CommentView }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();

  return (
    <li className={`rounded-[5px] border-2 border-ink p-3 ${c.staffLabel ? "bg-sun" : "bg-paper"}`}>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">{c.name}</span>
        {c.staffLabel && <span className="badge bg-paper">{c.staffLabel}</span>}
        {c.mine && <span className="badge bg-paper">You</span>}
        <span className="num opacity-70">{c.when}{c.edited ? " · edited" : ""}</span>
        {!editing && (c.mine || c.canDelete) && (
          <span className="ml-auto flex items-center gap-3">
            {c.mine && (
              <button type="button" onClick={() => setEditing(true)} className={`${link} hover:text-peri`}>Edit</button>
            )}
            {c.canDelete && (
              <form action={deleteReadingComment.bind(null, readingId, c.id)}>
                <ConfirmButton question="Delete?" confirmLabel="Yes" align="end" className={`${link} hover:text-cherry`}>Delete</ConfirmButton>
              </form>
            )}
          </span>
        )}
      </div>
      {editing ? (
        <form
          // Submitted by hand so the box closes only once the save has gone through.
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            start(async () => {
              await editReadingComment(data);
              setEditing(false);
            });
          }}
          className="space-y-2"
        >
          <input type="hidden" name="readingId" value={readingId} />
          <input type="hidden" name="commentId" value={c.id} />
          <textarea name="text" required rows={2} maxLength={1000} defaultValue={c.text} autoFocus aria-label="Edit your comment" className="field bg-white" />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="btn btn-primary btn-sm">{pending ? "Saving…" : "Save"}</button>
            <button type="button" disabled={pending} onClick={() => setEditing(false)} className="btn btn-sm">Cancel</button>
          </div>
        </form>
      ) : (
        <p className="whitespace-pre-wrap break-words">{c.text}</p>
      )}
    </li>
  );
}
