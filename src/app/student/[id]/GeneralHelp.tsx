"use client";

import { useState } from "react";
import { setStepStatus } from "@/app/actions";
import HelpThread from "@/components/HelpThread";
import { GENERAL_HELP, type StepProgress } from "@/lib/types";
import AskForm from "./AskForm";

/**
 * "I need help" for things that aren't a step: one open request per student per workshop.
 * Lives inside the workshop header Window (whose body must be `relative`): idle it is a
 * button pinned to the top-right corner; active it expands below the window's content.
 */
export default function GeneralHelp({
  workshopId, state, studentName, studentId, disabled,
}: {
  workshopId: string;
  state?: StepProgress;
  studentName: string;
  studentId: string;
  disabled: boolean;
}) {
  const stuck = state?.status === "stuck";
  const [asking, setAsking] = useState(false);

  if (disabled) return null;

  if (stuck) {
    return (
      <div className="mt-3 space-y-2 rounded-[5px] border-2 border-ink bg-cream p-2">
        <p className="text-sm font-semibold">Help requested (not tied to a step). Your teacher can see this and reply here.</p>
        <HelpThread
          workshopId={workshopId}
          stepId={GENERAL_HELP}
          studentName={studentName}
          note={state?.note}
          noteImage={state?.noteImage}
          noteEdited={Boolean(state?.noteEditedAt)}
          viewerId={studentId}
          canEditNote
          since={new Date(state?.updatedAt ?? 0).toISOString()}
          replies={state?.replies?.map((r) => ({ id: r.id, authorId: r.authorId, authorName: r.authorName, role: r.role, text: r.text, image: r.image, at: new Date(r.at).toISOString(), edited: Boolean(r.editedAt) }))}
        />
        <form action={setStepStatus}>
          <input type="hidden" name="workshopId" value={workshopId} />
          <input type="hidden" name="stepId" value={GENERAL_HELP} />
          <input type="hidden" name="status" value="todo" />
          <button className="btn btn-sm">All sorted, close request</button>
        </form>
      </div>
    );
  }

  if (asking) {
    return (
      <div className="mt-3 rounded-[5px] border-2 border-ink bg-cream p-2">
        <p className="mb-2 text-sm font-semibold">Ask for help with something that isn&apos;t a step.</p>
        <AskForm workshopId={workshopId} stepId={GENERAL_HELP} onClose={() => setAsking(false)} />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setAsking(true)}
      title="For questions not tied to a step"
      className="btn btn-danger btn-sm absolute top-3 right-3"
    >
      I need help
    </button>
  );
}
