"use client";

import { useActionState, useState } from "react";
import { createReading } from "@/app/content-actions";
import SubmitButton from "@/components/SubmitButton";

export default function NewReadingForm({ courseId }: { courseId: string }) {
  const [state, action] = useActionState(createReading, undefined);
  // Controlled, so a rejected submit doesn't wipe what the teacher wrote.
  const [v, setV] = useState({ title: "", body: "", url: "" });
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="courseId" value={courseId} />
      <label className="block">
        <span className="mb-1 block font-semibold">Title</span>
        <input name="title" required maxLength={120} autoFocus value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className="field" placeholder="Before class: what is a DataFrame?" />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Text</span>
        <textarea name="body" rows={12} maxLength={20000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} className="field" placeholder="Write or paste the material here." />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Link (optional)</span>
        <input name="url" type="url" maxLength={500} value={v.url} onChange={(e) => setV({ ...v, url: e.target.value })} className="field" placeholder="https://…" />
      </label>
      {state?.error && <p className="badge bg-cherry text-white">! {state.error}</p>}
      <SubmitButton>Add reading</SubmitButton>
    </form>
  );
}
