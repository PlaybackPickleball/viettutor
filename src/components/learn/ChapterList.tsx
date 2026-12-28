"use client";

import Link from "next/link";
import { useState } from "react";
import { checkpointStatus, checkpointTitle, ListMarker } from "@/components/learn/CheckpointNode";
import { progressText, type Chapter, type Checkpoint, type MapSection } from "@/lib/learn/adventureMap";

const sectionKey = (chapter: Chapter, section: MapSection) => `${chapter.id}:${section.id}`;

/** The same chapters and lessons as the map, as plain rows. */
export function ChapterList({ chapters, resumeStep }: { chapters: Chapter[]; resumeStep: string | null }) {
  const [open, setOpen] = useState<Set<string>>(() => {
    for (const chapter of chapters) {
      const section = chapter.sections.find((s) => s.checkpoints.some((c) => c.state === "current"));
      if (section) return new Set([chapter.id, sectionKey(chapter, section)]);
    }
    return new Set();
  });

  function toggle(key: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  return (
    <ol className="space-y-4" aria-label="Chapters">
      {chapters.map((chapter) => {
        const shown = open.has(chapter.id);
        return (
          <li key={chapter.id} className="ami-card px-4 py-4" data-chapter={chapter.id}>
            <h2>
              <span className="block text-sm text-ink/80">
                Chapter {chapter.order} · {chapter.subjectEn}
              </span>
              <span className="font-display text-xl text-ink">{chapter.placeEn}</span>{" "}
              <span className="text-sm text-ink/80" lang="vi">
                {chapter.placeVi}
              </span>
            </h2>
            <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-ink bg-soft">
              <div
                className="h-full bg-coral-deep"
                style={{ width: `${Math.round((chapter.completed / Math.max(1, chapter.total)) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-sm font-medium text-ink/85" data-chapter-progress="">
              {progressText(chapter)}
            </p>
            <button
              type="button"
              className="teacher-btn-secondary mt-3 w-full !py-2 !text-base"
              aria-expanded={shown}
              onClick={() => toggle(chapter.id)}
            >
              {shown ? "Hide" : "Show"} {chapter.total} lessons
              <span className="sr-only"> in {chapter.placeEn}</span>
              <Chevron open={shown} />
            </button>
            {shown
              ? chapter.sections.map((section) => {
                  const key = sectionKey(chapter, section);
                  const sectionOpen = !section.titleEn || open.has(key);
                  return (
                    <div key={section.id}>
                      {section.titleEn ? (
                        <h3 className="mt-2">
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-soft px-4 py-2 text-left"
                            aria-expanded={sectionOpen}
                            onClick={() => toggle(key)}
                          >
                            <span className="min-w-0">
                              <span className="block font-medium text-ink">{section.titleEn}</span>
                              <span className="block text-sm text-ink/80">
                                {section.completed} of {section.total} completed
                              </span>
                            </span>
                            <Chevron open={sectionOpen} />
                          </button>
                        </h3>
                      ) : null}
                      {sectionOpen ? (
                        <ol className="mt-2 divide-y divide-rule">
                          {section.checkpoints.map((c) => (
                            <Row key={c.id} checkpoint={c} resumeStep={resumeStep} />
                          ))}
                        </ol>
                      ) : null}
                    </div>
                  );
                })
              : null}
            {shown && chapter.more ? (
              <Link href={chapter.more.href} className="text-link px-1">
                {chapter.more.label}
              </Link>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function Row({ checkpoint, resumeStep }: { checkpoint: Checkpoint; resumeStep: string | null }) {
  const current = checkpoint.state === "current";
  const data = { "data-checkpoint": checkpoint.id, "data-state": checkpoint.state };
  const className = "flex min-h-[3.5rem] items-center gap-3 py-2";
  const content = (
    <>
      <ListMarker checkpoint={checkpoint} />
      <span className="min-w-0 leading-snug">
        <span className="block font-medium text-ink">{checkpointTitle(checkpoint)}</span>
        <span className={`block text-sm ${current ? "font-semibold text-coral-ink" : "text-ink/80"}`}>
          {checkpointStatus(checkpoint, resumeStep)}
        </span>
        {checkpoint.detail ? <span className="block text-sm text-ink/80">{checkpoint.detail}</span> : null}
      </span>
    </>
  );
  return (
    <li>
      {checkpoint.href ? (
        <Link
          href={checkpoint.href}
          prefetch={current}
          className={className}
          aria-current={current ? "step" : undefined}
          {...data}
        >
          {content}
        </Link>
      ) : (
        <div className={className} {...data}>
          {content}
        </div>
      )}
    </li>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 text-coral-ink ${open ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path
        d="m6 9 6 6 6-6"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
