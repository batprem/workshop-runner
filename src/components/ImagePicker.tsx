"use client";

import { useEffect, useState } from "react";
import { MAX_IMAGE_BYTES } from "@/lib/types";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/**
 * State for attaching one image to a form: the file input (named `image`), a local preview, and
 * a size check matching the server's. Render `ImageButton` and `ImagePreview` inside the form,
 * and put `onPaste` on its textarea so a pasted screenshot becomes the attachment.
 */
export function useImagePicker() {
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  function show(input: HTMLInputElement) {
    const file = input.files?.[0];
    const tooBig = Boolean(file && file.size > MAX_IMAGE_BYTES);
    if (tooBig) input.value = "";
    setError(tooBig ? "Image must be 5 MB or smaller." : undefined);
    setPreview(file && !tooBig ? { url: URL.createObjectURL(file), name: file.name } : null);
  }
  /** Drops the attachment. Pass the form to empty its file input too (a submitted form resets itself). */
  function clear(form?: HTMLFormElement | null) {
    const input = form && fileInput(form);
    if (input) input.value = "";
    setError(undefined);
    setPreview(null);
  }
  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const file = [...e.clipboardData.files].find((f) => IMAGE_TYPES.includes(f.type));
    const input = e.currentTarget.form && fileInput(e.currentTarget.form);
    if (!file || !input) return;
    e.preventDefault();
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    show(input);
  }
  return { preview, error, show, clear, onPaste };
}

function fileInput(form: HTMLFormElement) {
  return form.querySelector<HTMLInputElement>('input[type="file"][name="image"]');
}

type Picker = ReturnType<typeof useImagePicker>;

export function ImageButton({ picker, className = "" }: { picker: Picker; className?: string }) {
  return (
    <label className={`btn cursor-pointer focus-within:outline-2 focus-within:outline-peri ${className}`}>
      {picker.preview ? "Change image" : "Attach image"}
      <input type="file" name="image" accept={IMAGE_TYPES.join(",")} onChange={(e) => picker.show(e.currentTarget)} className="sr-only" />
    </label>
  );
}

export function ImagePreview({ picker, className = "" }: { picker: Picker; className?: string }) {
  return (
    <>
      {picker.preview && (
        <div className={`flex items-start gap-2 ${className}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
          <img src={picker.preview.url} alt="" className="max-h-24 max-w-40 rounded-[3px] border-2 border-ink object-contain" />
          <span className="min-w-0 flex-1 truncate text-sm opacity-70">{picker.preview.name}</span>
          <button type="button" onClick={(e) => picker.clear(e.currentTarget.form)} className="cursor-pointer text-sm underline decoration-dotted hover:text-peri">
            Remove
          </button>
        </div>
      )}
      {picker.error && <p role="alert" className={`text-sm font-bold ${className}`}>{picker.error}</p>}
    </>
  );
}
