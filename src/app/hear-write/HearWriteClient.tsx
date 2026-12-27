"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { LetterTraceCanvas } from "@/components/LetterTraceCanvas";
import { ListenControls } from "@/components/ListenControls";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { alphabetPlaybackPathForGrapheme } from "@/lib/alphabetAudio";
import {
  HEAR_WRITE_ITEMS,
  HEAR_WRITE_LEVELS,
  answersMatch,
  getHearWriteLevel,
  itemsForLevel,
  levelMasteryCounts,
  loadHearWriteProgress,
  recordHearWriteAttempt,
  unlockRequirementLabel,
  type HearWriteItem,
  type HearWriteLevelId,
  type HearWriteProgressState,
} from "@/lib/hearWrite";
import { getLetter } from "@/lib/letters";

export function HearWriteClient({
  initialLevel,
  initialWritten,
}: {
  initialLevel?: HearWriteLevelId;
  initialWritten?: string;
} = {}) {
  const searchParams = useSearchParams();
  const writtenParam = initialWritten ?? searchParams.get("written") ?? undefined;
  const [progress, setProgress] = useState<HearWriteProgressState | null>(null);
  const [level, setLevel] = useState<HearWriteLevelId>(initialLevel ?? 1);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [heard, setHeard] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [showPad, setShowPad] = useState(false);

  useEffect(() => {
    const p = loadHearWriteProgress();
    setProgress(p);
    if (writtenParam) {
      const hit = HEAR_WRITE_ITEMS.find((x) => x.written.normalize("NFC") === writtenParam.normalize("NFC"));
      if (hit) {
        setLevel(hit.level);
        return;
      }
    }
    setLevel(initialLevel ?? p.unlockedLevel);
  }, [initialLevel, writtenParam]);

  const pool = useMemo(() => itemsForLevel(level), [level]);

  useEffect(() => {
    if (!pool.length) return;
    if (writtenParam) {
      const i = pool.findIndex((x) => x.written === writtenParam.normalize("NFC"));
      if (i >= 0) setIndex(i);
      else setIndex(0);
    } else {
      setIndex(0);
    }
    setTyped("");
    setHeard(false);
    setFeedback(null);
    setRevealed(false);
    setShowPad(false);
  }, [level, pool, writtenParam]);

  if (!progress) {
    return (
      <div className="studio-shell scene-wash">
        <p className="mt-10 text-ink/75">Loading…</p>
      </div>
    );
  }

  const item: HearWriteItem | undefined = pool[index];
  const counts = levelMasteryCounts(progress, level);
  const levelMeta = getHearWriteLevel(level);
  const letterStrokes =
    item && graphemeIsSingleLetter(item.written)
      ? getLetter(letterIdForGrapheme(item.written))?.strokes
      : undefined;

  function check() {
    if (!item || !progress) return;
    const ok = answersMatch(item.written, typed);
    const next = recordHearWriteAttempt(progress, item.id, ok);
    setProgress(next);
    if (ok) {
      setFeedback("Correct.");
      setRevealed(true);
    } else {
      setFeedback("Not quite. Listen again and try once more.");
      setRevealed(false);
    }
  }

  function nextItem() {
    setTyped("");
    setHeard(false);
    setFeedback(null);
    setRevealed(false);
    setShowPad(false);
    if (index + 1 >= pool.length) {
      setIndex(0);
      return;
    }
    setIndex((i) => i + 1);
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader backHref="/practice" backLabel="Practice" title="Hear and write" titleVi="Nghe và viết" />

      <section className="ami-card px-4 py-4">
        <p className="quiet-label">Level</p>
        <div className="mt-3 flex flex-col gap-2">
          {HEAR_WRITE_LEVELS.map((l) => {
            const locked = l.id > progress.unlockedLevel;
            const active = l.id === level;
            const unlockHint = locked ? unlockRequirementLabel(progress, l.id) : null;
            return (
              <div key={l.id} className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => setLevel(l.id)}
                  className={`rounded-2xl px-3 py-2 text-sm transition ${
                    active
                      ? "bg-coral/15 font-medium text-ink ring-2 ring-coral"
                      : locked
                        ? "bg-ink/5 text-ink/75"
                        : "bg-soft text-ink/75 hover:ring-1 hover:ring-coral/30"
                  }`}
                >
                  {l.titleEn}
                  {locked ? " · opens later" : ""}
                </button>
                {unlockHint ? <span className="text-xs text-ink/75">{unlockHint}</span> : null}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-ink/75">
          {levelMeta.summaryEn} · {counts.mastered} of {counts.total} done
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all"
            style={{
              width: `${counts.total ? Math.round((counts.mastered / counts.total) * 100) : 0}%`,
            }}
          />
        </div>
      </section>

      {item ? (
        <section className="ami-card mt-5 space-y-4 px-4 py-5">
          <div className="flex items-center justify-between gap-2 text-xs text-ink/75">
            <span>
              Sound {index + 1} of {pool.length}
              {progress.items[item.id]?.mastered ? " · done" : ""}
            </span>
          </div>

          <p className="font-display text-xl text-ink">Hear the sound, then write it</p>

          <ListenControls
            text={item.listenText}
            nativePath={
              // Level 1 (1 letter): Thanh Ngọc ElevenLabs letter clips when present.
              item.level === 1 ? alphabetPlaybackPathForGrapheme(item.listenText) : null
            }
            onListened={() => setHeard(true)}
            onContinueWithoutAudio={nextItem}
          />

          <div className="flex items-center justify-between gap-2">
            <span className="quiet-label">Your writing</span>
            <KeyboardSetupLink />
          </div>
          <label className="block">
            <span className="sr-only">Your writing</span>
            <input
              type="text"
              inputMode="text"
              lang="vi"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={typed}
              disabled={!heard && !revealed}
              onChange={(e) => setTyped(e.target.value.normalize("NFC"))}
              onKeyDown={(e) => {
                if (e.key === "Enter") check();
              }}
              placeholder={heard ? "Type what you heard…" : "Listen first…"}
              className="mt-2 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink outline-none ring-coral/40 focus:ring-2"
            />
          </label>

          <ViDiacriticHelper
            disabled={(!heard && !revealed) || Boolean(feedback?.startsWith("Correct"))}
            onInsert={(ch) => setTyped((t) => (t + ch).normalize("NFC"))}
          />

          <button type="button" className="text-link" onClick={() => setShowPad((v) => !v)}>
            {showPad ? "Hide handwriting" : "Write it by hand (optional)"}
          </button>

          {showPad ? (
            <div className="border-t border-[#e8d9c8] pt-4">
              <p className="text-xs text-ink/75">
                Practice the shape here if you like. Check reads your typed answer.
              </p>
              <LetterTraceCanvas
                strokes={letterStrokes ?? []}
                grapheme={revealed ? item.written : "·"}
                praiseMode="unrecognized"
                idleHint="Write what you heard."
              />
            </div>
          ) : null}

          {feedback ? <p className="text-sm text-ink/75">{feedback}</p> : null}
          {revealed ? (
            <p className="text-center font-hand text-5xl text-coral-ink" lang="vi">
              {item.written}
            </p>
          ) : null}
        </section>
      ) : (
        <p className="mt-6 text-ink/75">No items in this level yet.</p>
      )}

      {item ? (
        <LessonAction>
          {revealed ? (
            <button type="button" className="teacher-btn-primary w-full" onClick={nextItem}>
              Next sound
            </button>
          ) : (
            <>
              <button
                type="button"
                className="teacher-btn-primary w-full"
                disabled={!heard || !typed.trim()}
                onClick={check}
              >
                Check
              </button>
              {feedback ? (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setRevealed(true);
                    setTyped(item.written);
                  }}
                >
                  Show answer
                </button>
              ) : null}
            </>
          )}
        </LessonAction>
      ) : null}
    </div>
  );
}

function graphemeIsSingleLetter(written: string): boolean {
  return [...written.normalize("NFC")].length === 1;
}

function letterIdForGrapheme(g: string): string {
  const map: Record<string, string> = {
    a: "a",
    ă: "a-breve",
    â: "a-circumflex",
    e: "e",
    ê: "e-circumflex",
    i: "i",
    o: "o",
    ô: "o-circumflex",
    ơ: "o-horn",
    u: "u",
    ư: "u-horn",
    b: "b",
    m: "m",
    n: "n",
    t: "t",
    h: "h",
    l: "l",
    c: "c",
    k: "k",
    v: "v",
    g: "g",
    p: "p",
    q: "qu",
    r: "r",
  };
  return map[g] ?? g;
}
