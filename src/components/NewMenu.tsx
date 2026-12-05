"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * "+ New" button that drops down the kinds of activity a teacher can create. Reading, quizzes and
 * live sessions live inside a course, so with several courses the menu asks which one first.
 */
export default function NewMenu({ courses }: { courses: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const box = useRef<HTMLDivElement>(null);

  // Clicking elsewhere or pressing Escape closes the menu.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "flex items-center gap-2 px-3 py-2 hover:bg-paper";
  const inCourse = [
    { label: "Reading", dot: "bg-bubble!", href: `/teacher/courses/${courseId}/readings/new` },
    { label: "Quiz", dot: "bg-sun!", href: `/teacher/courses/${courseId}/quizzes/new` },
    { label: "Live session", dot: "bg-tang!", href: `/teacher/courses/${courseId}/quizzes/new?mode=live` },
  ];

  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn btn-primary">
        + New <span aria-hidden>▾</span>
      </button>
      {open && (
        <div role="menu" className="win absolute right-0 z-30 mt-2 w-64 text-left">
          <Link role="menuitem" href="/teacher/new" className={item}>
            <span className="pix h-3! w-3! bg-mint!" aria-hidden /> Workshop
          </Link>
          <div className="border-t-2 border-dotted border-ink/30">
            {courses.length === 0 ? (
              <p className="px-3 py-2 text-sm opacity-70">Reading, quizzes and live sessions go inside a course. Create a course first.</p>
            ) : (
              <>
                {courses.length > 1 && (
                  <label className="block px-3 pt-2 text-sm">
                    <span className="mb-1 block opacity-70">In course</span>
                    <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="field py-1!">
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </label>
                )}
                {inCourse.map((x) => (
                  <Link key={x.label} role="menuitem" href={x.href} className={item}>
                    <span className={`pix h-3! w-3! ${x.dot}`} aria-hidden /> {x.label}
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
