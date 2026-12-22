"use client";

import { useEffect, useRef } from "react";
import { KaraokeWord } from "@/components/karaoke/KaraokeWord";
import { phraseGlosses } from "@/lib/karaoke/engine";
import type { KaraokeMode, KaraokeSong, LyricLine, LyricToken } from "@/lib/karaoke/types";
import { findLineAtMs, findTokenAtMs } from "@/lib/karaoke/engine";

type Props = {
  song: KaraokeSong;
  currentMs: number;
  mode: KaraokeMode;
  selectedId: string | null;
  /** Token currently being spoken by AI. */
  speakingId?: string | null;
  onTapToken: (token: LyricToken) => void;
  /** Practice: AI reads the full lyric phrase (not a single word). */
  onHearPhrase?: (line: LyricLine) => void;
  /** When false, hide glosses and the full-line English. Catalog Learn leaves this on. */
  showEnglish?: boolean;
  /** Imported songs can hide Vietnamese while keeping translations. Catalog leaves this on. */
  showVietnamese?: boolean;
  /** Defaults to the Learn-mode English gloss layer. */
  showWordGlosses?: boolean;
  /** Defaults to the full-line English layer. */
  showSentenceTranslation?: boolean;
  /** Imported songs label generated English. */
  machineTranslated?: boolean;
  tapHint?: string;
};

export function BilingualKaraokeStage({
  song,
  currentMs,
  mode,
  selectedId,
  speakingId = null,
  onTapToken,
  onHearPhrase,
  showEnglish = true,
  showVietnamese = true,
  showWordGlosses,
  showSentenceTranslation,
  machineTranslated = false,
  tapHint = "Tap any lyric word to hear AI say it",
}: Props) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  // Stay dark until the highlight clock reaches a lyric. Falling back to line 0
  // made earlier/later look frozen during the intro and before the first stamp.
  const activeLine = findLineAtMs(song.lines, currentMs);
  const activeTok = findTokenAtMs(song.lines, currentMs);

  useEffect(() => {
    if (!activeLine) return;
    const el = scrollerRef.current?.querySelector(`[data-line-id="${activeLine.id}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeLine?.id]);

  const showGloss = showWordGlosses ?? (mode === "learn" && showEnglish);
  const showLineTranslation = showSentenceTranslation ?? (mode !== "sing" && showEnglish);

  return (
    <div
      ref={scrollerRef}
      className="ami-card max-h-[min(52vh,28rem)] overflow-y-auto scroll-smooth px-3 py-4"
    >
      <p className="mb-3 text-center text-[11px] text-ink/40">
        {tapHint}
      </p>
      <ul className="space-y-6">
        {song.lines.map((line) => {
          const isActive = activeLine?.id === line.id;
          const glosses = phraseGlosses(line);

          return (
            <li
              key={line.id}
              data-line-id={line.id}
              className={`rounded-2xl px-2 py-3 transition ${
                isActive ? "bg-coral/10" : "bg-transparent"
              }`}
            >
              <div className="flex flex-wrap items-start justify-center gap-x-1 gap-y-2" lang="vi">
                {glosses.map((g) => {
                  const members = g.tokenIds
                    .map((id) => line.tokens.find((t) => t.id === id))
                    .filter((t): t is LyricToken => Boolean(t));
                  const first = members[0];
                  if (!first) return null;
                  const selected = members.some((m) => selectedId === m.id);
                  const speaking = members.some((m) => speakingId === m.id);
                  const distinctGlosses = members.some(
                    (m) => m.contextualEnglish && m.contextualEnglish !== first.contextualEnglish,
                  );
                  return (
                    <span
                      key={g.id}
                      className="inline-flex max-w-[min(100%,11rem)] flex-col items-center"
                    >
                      <span className="inline-flex flex-nowrap items-start justify-center">
                        {members.map((tok) => (
                          <span key={tok.id} className="inline-flex flex-col items-center">
                            {showVietnamese ? (
                              <KaraokeWord
                                token={tok}
                                currentMs={
                                  isActive ? currentMs : tok.endMs < currentMs ? tok.endMs : tok.startMs
                                }
                                showGloss={false}
                                selected={selected || selectedId === tok.id}
                                speaking={speakingId === tok.id}
                                onTap={onTapToken}
                              />
                            ) : null}
                            {showGloss && distinctGlosses && tok.contextualEnglish ? (
                              <button
                                type="button"
                                className={`mt-0.5 max-w-[6.5rem] whitespace-normal break-words px-0.5 text-center text-[11px] leading-tight ${
                                  selected ? "text-coral" : "text-ink/45"
                                }`}
                                onClick={() => onTapToken(tok)}
                              >
                                {tok.contextualEnglish}
                              </button>
                            ) : null}
                          </span>
                        ))}
                      </span>
                      {showGloss && !distinctGlosses && g.textEn ? (
                        <button
                          type="button"
                          className={`mt-0.5 w-full whitespace-normal break-words px-0.5 text-center text-[11px] leading-tight ${
                            selected ? "text-coral" : "text-ink/45"
                          }`}
                          onClick={() => onTapToken(first)}
                        >
                          {g.textEn}
                        </button>
                      ) : null}
                      {speaking ? (
                        <span className="mt-0.5 text-[10px] font-medium text-coral">AI…</span>
                      ) : null}
                    </span>
                  );
                })}
              </div>
              {showLineTranslation && line.translationEn ? (
                <p
                  className={`mt-2 text-center text-base leading-snug ${
                    isActive ? "text-ink/70" : "text-ink/40"
                  }`}
                >
                  {line.translationEn}
                </p>
              ) : null}
              {showLineTranslation && machineTranslated && line.translationEn ? (
                <p className="mt-1 text-center text-[10px] uppercase tracking-wide text-ink/35">
                  Machine translated
                </p>
              ) : null}
              {mode === "practice" && onHearPhrase ? (
                <button
                  type="button"
                  className={`mx-auto mt-2 block rounded-xl px-3 py-1.5 text-sm ${
                    isActive ? "bg-coral text-paper" : "bg-soft text-ink/70"
                  }`}
                  onClick={() => onHearPhrase(line)}
                >
                  Hear whole phrase (AI)
                </button>
              ) : null}
              {isActive && activeTok && mode === "learn" ? (
                <p className="mt-1 text-center text-[11px] text-ink/40">
                  Tone: {activeTok.token.toneMetadata.label}
                  {activeTok.token.toneMetadata.note
                    ? ` · ${activeTok.token.toneMetadata.note}`
                    : ""}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
