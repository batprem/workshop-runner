// No "use client": only client components (StepCard, GeneralHelp) import this.
import { setStepStatus } from "@/app/actions";
import { ImageButton, ImagePreview, useImagePicker } from "@/components/ImagePicker";
import SubmitButton from "@/components/SubmitButton";

/** The "I need help" form: an optional note and an optional image. */
export default function AskForm({ workshopId, stepId, onClose }: { workshopId: string; stepId: string; onClose: () => void }) {
  const picker = useImagePicker();
  return (
    <form action={setStepStatus} className="space-y-2" onSubmit={onClose}>
      <input type="hidden" name="workshopId" value={workshopId} />
      <input type="hidden" name="stepId" value={stepId} />
      <input type="hidden" name="status" value="stuck" />
      <textarea name="note" rows={2} maxLength={500} autoFocus placeholder="What's going wrong? (optional)" className="field" onPaste={picker.onPaste} />
      <ImagePreview picker={picker} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="btn-danger" pendingText="Sending…">Send help request</SubmitButton>
        <button type="button" onClick={onClose} className="btn">Cancel</button>
        <ImageButton picker={picker} className="ml-auto" />
      </div>
    </form>
  );
}
