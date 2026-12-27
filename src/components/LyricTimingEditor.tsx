"use client";

import { useState } from "react";
import {
  markLineEnd,
  markLineStart,
  parseUserLyricText,
  saveLocalLyrics,
  type LocalLyricDraft,
} from "@/lib/sing/localLyrics";
import {
  lyricLineToTimedLine,
  parseTimedLyricJson,
  SAMPLE_TIMED_LINE,
} from "@/lib/sing/timedLine";
import type { LyricLine } from "@/lib/sing/types";
import { formatKaraokeTime } from "@/components/KaraokePlayer";

type Props = {
  songId: string;
  durationSec: number;
  currentTime: number;
  draft: LocalLyricDraft | null;
  onSaved: (draft: LocalLyricDraft) => void;
};

/**
 * Private local lyric-timing editor.
 * Accepts only user-supplied text / timed JSON — never fetches commercial lyrics.
 */
export function LyricTimingEditor({
  songId,
  durationSec,
  currentTime,
  draft,
  onSaved,
}: Props) {
  const [rawVi, setRawVi] = useState(draft?.rawVi ?? "");
  const [rawEn, setRawEn] = useState(draft?.rawEn ?? "");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [lines, setLines] = useState<LyricLine[]>(draft?.lines ?? []);
  const [activeLineId, setActiveLineId] = useState<string | null>(
    draft?.lines[0]?.id ?? null,
  );
  const [open, setOpen] = useState(!(draft?.lines.length));

  function rebuildFromText() {
    const next = parseUserLyricText(rawVi, rawEn, durationSec);
    setLines(next);
    setActiveLineId(next[0]?.id ?? null);
  }

  function persist(nextLines: LyricLine[], nextVi = rawVi, nextEn = rawEn) {
    const saved: LocalLyricDraft = {
      songId,
      rawVi: nextVi,
      rawEn: nextEn,
      lines: nextLines,
      updatedAt: new Date().toISOString(),
    };
    saveLocalLyrics(saved);
    setLines(nextLines);
    onSaved(saved);
  }

  function saveAll() {
    const next = lines.length ? lines : parseUserLyricText(rawVi, rawEn, durationSec);
    persist(next);
    setOpen(false);
  }

  function importTimedJson(raw: string) {
    setJsonError(null);
    try {
      const parsed = parseTimedLyricJson(raw);
      const nextVi = parsed.timed.map((l) => l.line).join("\n");
      const nextEn = parsed.timed.map((l) => l.translation || "").join("\n");
      setRawVi(nextVi);
      setRawEn(nextEn);
      setLines(parsed.lines);
      setActiveLineId(parsed.lines[0]?.id ?? null);
      persist(parsed.lines, nextVi, nextEn);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : "Invalid timed lyric JSON");
    }
  }

  return (
    <section className="ami-card mt-5 px-4 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="quiet-label">Local lyric timing</p>
          <h2 className="mt-1 font-display text-xl text-ink">Timing editor</h2>
        </div>
        <button
          type="button"
          className="text-sm text-coral-ink underline-offset-2 hover:underline"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Hide" : "Edit"}
        </button>
      </div>
      <p className="mt-2 text-sm text-ink/75">
        Paste lyrics you are authorized to type. Timings stay on this device only.
      </p>

      {open ? (
        <>
          <label className="quiet-label mt-4 block">Vietnamese (one line per lyric)</label>
          <textarea
            value={rawVi}
            onChange={(e) => setRawVi(e.target.value)}
            rows={6}
            className="ami-card mt-1 w-full px-3 py-2 text-sm"
            lang="vi"
            placeholder={"Xin chào bạn ơi\nTôi học tiếng Việt"}
          />
          <label className="quiet-label mt-3 block">English (optional, same line count)</label>
          <textarea
            value={rawEn}
            onChange={(e) => setRawEn(e.target.value)}
            rows={4}
            className="ami-card mt-1 w-full px-3 py-2 text-sm"
            placeholder={"Hello dear friend\nI am learning Vietnamese"}
          />
          <button
            type="button"
            className="teacher-btn-secondary mt-3 w-full"
            onClick={rebuildFromText}
          >
            Build lines from text
          </button>

          {lines.length ? (
            <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {lines.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    className={`w-full rounded-2xl px-3 py-2 text-left text-sm ${
                      activeLineId === l.id ? "bg-coral/15 ring-1 ring-coral/40" : "bg-soft"
                    }`}
                    onClick={() => setActiveLineId(l.id)}
                  >
                    <span lang="vi" className="font-medium text-ink">
                      {l.tokens.map((t) => t.text).join(" ")}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink/75">
                      {formatKaraokeTime(l.start)} – {formatKaraokeTime(l.end)}
                      {l.translationEn ? ` · ${l.translationEn}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <p className="mt-3 text-xs text-ink/75">
            Playhead {formatKaraokeTime(currentTime)} — select a line, then mark start/end.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="teacher-btn-secondary flex-1 py-2 text-sm"
              disabled={!activeLineId}
              onClick={() => {
                if (!activeLineId) return;
                persist(markLineStart(lines, activeLineId, currentTime));
              }}
            >
              Mark start
            </button>
            <button
              type="button"
              className="teacher-btn-secondary flex-1 py-2 text-sm"
              disabled={!activeLineId}
              onClick={() => {
                if (!activeLineId) return;
                persist(markLineEnd(lines, activeLineId, currentTime));
              }}
            >
              Mark end
            </button>
          </div>
          <button type="button" className="teacher-btn-primary mt-3 w-full" onClick={saveAll}>
            Save timings on this device
          </button>

          <p className="quiet-label mt-5">Import timed JSON</p>
          <p className="mt-1 text-xs text-ink/75">
            Paste a TimedLyricLine (or an array / document with lines) with word-level start/end.
          </p>
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={5}
            className="ami-card mt-2 w-full px-3 py-2 font-mono text-xs"
            placeholder='{"songId":"…","line":"Em yêu anh","translation":"I love you","start":12.4,"end":14.8,"words":[…]}'
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="teacher-btn-secondary py-2 text-sm"
              onClick={() => importTimedJson(jsonText)}
              disabled={!jsonText.trim()}
            >
              Import JSON
            </button>
            <button
              type="button"
              className="teacher-btn-secondary py-2 text-sm"
              onClick={() => {
                const sample = JSON.stringify(SAMPLE_TIMED_LINE, null, 2);
                setJsonText(sample);
                importTimedJson(sample);
              }}
            >
              Load sample “Em yêu anh”
            </button>
            {lines.length ? (
              <button
                type="button"
                className="teacher-btn-secondary py-2 text-sm"
                onClick={() => {
                  const payload =
                    lines.length === 1
                      ? lyricLineToTimedLine(lines[0], songId)
                      : { songId, lines: lines.map((l) => lyricLineToTimedLine(l, songId)) };
                  setJsonText(JSON.stringify(payload, null, 2));
                }}
              >
                Export JSON
              </button>
            ) : null}
          </div>
          {jsonError ? <p className="mt-2 text-sm text-coral-ink">{jsonError}</p> : null}
        </>
      ) : (
        <p className="mt-3 text-sm text-ink/75">
          {draft?.lines.length
            ? `${draft.lines.length} local lines saved.`
            : "No local lyrics yet."}
        </p>
      )}
    </section>
  );
}
