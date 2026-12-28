"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ReviewResult } from "@/components/lesson/ReviewResult";
import { ListenControls } from "@/components/ListenControls";
import { stripVietnameseAccents } from "@/lib/myKaraoke/audioMeta";
import {
  dueVocab,
  gradeVocabItem,
  isSongVocab,
  loadVocab,
  removeVocabItem,
  type SavedVocabItem,
} from "@/lib/vocab/store";

type Filter = "all" | "songs";

/** Accents are optional, so "pho" finds "phở". */
const plain = (text: string) => stripVietnameseAccents(text).toLowerCase().trim();

export function VocabClient() {
  const [items, setItems] = useState<SavedVocabItem[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [revealed, setRevealed] = useState(false);
  /** The cards for this sitting, fixed when it starts. Null means the list is showing. */
  const [queue, setQueue] = useState<SavedVocabItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const grading = useRef<string | null>(null);

  useEffect(() => {
    setItems(loadVocab());
  }, []);

  const visible = useMemo(() => (filter === "songs" ? items.filter(isSongVocab) : items), [items, filter]);
  const due = useMemo(() => dueVocab(visible), [visible]);
  const found = useMemo(() => {
    const query = plain(search);
    return visible.filter((item) => plain(`${item.expression} ${item.meaningEn}`).includes(query));
  }, [visible, search]);

  function startReview() {
    setQueue(due);
    setIndex(0);
    setRevealed(false);
    grading.current = null;
  }

  function grade(result: "know" | "again") {
    const card = queue?.[index];
    if (!card || grading.current === card.id) return;
    grading.current = card.id;
    setItems(gradeVocabItem(card.id, result));
    setRevealed(false);
    setIndex(index + 1);
  }

  if (queue) {
    const card = queue[index];
    return (
      <div className="studio-shell">
        <LessonHeader
          backHref="/practice"
          backLabel="Practice"
          title={card ? "Saved words" : "Review complete"}
          step={card ? index + 1 : undefined}
          total={card ? queue.length : undefined}
          unit="Word"
          art={card ? undefined : false}
        />
        {card ? (
          <section key={card.id} className="ami-card px-4 py-5 text-center" aria-live="polite">
            <p className="font-hand text-5xl text-ink" lang="vi">
              {card.expression}
            </p>
            <ListenControls className="mt-4 justify-center" text={card.expression} />
            {revealed ? <p className="mt-4 text-lg text-ink">{card.meaningEn}</p> : null}
          </section>
        ) : (
          <ReviewResult done={queue.length} total={queue.length} unit="words" />
        )}
        <LessonAction>
          {!card ? (
            <button type="button" className="teacher-btn-primary w-full" onClick={() => setQueue(null)}>
              Back to saved words
            </button>
          ) : revealed ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="teacher-btn-secondary" onClick={() => grade("again")}>
                Again
              </button>
              <button type="button" className="teacher-btn-primary" onClick={() => grade("know")}>
                I remember
              </button>
            </div>
          ) : (
            <button type="button" className="teacher-btn-primary w-full" onClick={() => setRevealed(true)}>
              Show meaning
            </button>
          )}
        </LessonAction>
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <LessonHeader backHref="/practice" backLabel="Practice" title="Saved words" titleVi="Từ đã lưu" />
      {items.length > 0 ? (
        <input
          type="search"
          className="field mb-3"
          placeholder="Search saved words"
          aria-label="Search saved words"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", `All (${items.length})`],
            ["songs", `From songs (${items.filter(isSongVocab).length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            className={`rounded-2xl px-4 py-2 text-sm font-medium ${
              filter === id ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink"
            }`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 text-ink/80">
          {filter === "songs"
            ? "No song words yet. Open a song, tap a word, then tap Save."
            : "No saved words yet. Save them from a song, a translation, or a scan."}
        </p>
      ) : found.length === 0 ? (
        <p className="mt-6 text-ink/80" role="status">
          No saved word matches “{search.trim()}”.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {found.map((item) => (
            <li key={item.id} className="ami-card px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl text-ink" lang="vi">
                    {item.expression}
                  </p>
                  <p className="text-ink/80">{item.meaningEn}</p>
                  {item.originalSentence ? (
                    <p className="mt-1 text-sm text-ink/75">
                      From: <span lang="vi">{item.originalSentence}</span>
                    </p>
                  ) : null}
                </div>
                <ListenControls text={item.expression} compact />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm text-ink/75">
                <span>
                  {isSongVocab(item)
                    ? "From a song"
                    : item.sourceLessonId === "quick-translate"
                      ? "From Translate"
                      : "From a scan"}
                </span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setItems(removeVocabItem(item.id))}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {due.length > 0 ? (
        <LessonAction>
          <button type="button" className="teacher-btn-primary w-full" onClick={startReview}>
            Review {due.length} word{due.length === 1 ? "" : "s"}
          </button>
        </LessonAction>
      ) : null}
    </div>
  );
}
