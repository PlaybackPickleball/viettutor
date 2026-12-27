"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AudioTraceBadge } from "@/components/familyInbox/AudioTraceBadge";
import { BrandMark } from "@/components/BrandMark";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { ListenControls } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import { SOUTHERN_TONE_NOTE } from "@/lib/alphabetFoundations/coachHonesty";
import { gradeInboxReply, nextInboxMission } from "@/lib/familyInbox/missions";
import type { InboxMission } from "@/lib/familyInbox/types";
import {
  completeInboxMission,
  loadFamilyInbox,
  markInboxTransferDone,
  touchInboxMission,
} from "@/lib/familyInbox/progress";
import { browserStore } from "@/lib/experience/store";
import { touchFamilyInboxActivity } from "@/lib/experience/resume";
import { stopSpeaking } from "@/lib/audio";
import { playAnswerCue } from "@/lib/sfx";

type Step = "hear" | "understand" | "decode" | "reply" | "transfer" | "done";

type Props = { mission: InboxMission };

export function FamilyInboxMissionClient({ mission }: Props) {
  const [step, setStep] = useState<Step>("hear");
  const [ready, setReady] = useState(false);
  const [heard, setHeard] = useState(false);
  const [showGloss, setShowGloss] = useState(false);
  const [partsSeen, setPartsSeen] = useState<string[]>([]);
  const [decodeSolved, setDecodeSolved] = useState(false);
  const [decodeFeedback, setDecodeFeedback] = useState<string | null>(null);
  const [selectedDecode, setSelectedDecode] = useState<string | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [showType, setShowType] = useState(false);
  const [replyFeedback, setReplyFeedback] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [reactionEn, setReactionEn] = useState<string | null>(null);
  const [understandPick, setUnderstandPick] = useState<string | null>(null);
  const [understandFeedback, setUnderstandFeedback] = useState<string | null>(null);
  const [understandSolved, setUnderstandSolved] = useState(false);
  const [transferSolved, setTransferSolved] = useState(false);
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);
  const [showTransferAudio, setShowTransferAudio] = useState(false);
  const [spokeOptional, setSpokeOptional] = useState(false);
  const [skippedSpeak, setSkippedSpeak] = useState(false);

  const next = nextInboxMission(mission.id);

  useEffect(() => {
    const store = browserStore();
    const state = loadFamilyInbox(store);
    const prog = state.missions[mission.id];
    const start = (prog?.step as Step | undefined) ?? "hear";
    const safe: Step =
      start === "done" ||
      start === "hear" ||
      start === "understand" ||
      start === "decode" ||
      start === "reply" ||
      start === "transfer"
        ? start === "done"
          ? "done"
          : start === "understand" && !mission.understand
            ? "decode"
            : start
        : "hear";
    setStep(safe === "transfer" && !mission.transfer ? "done" : safe);
    touchFamilyInboxActivity(store, mission.id, stepIndex(safe));
    touchInboxMission(store, mission.id, safe === "done" ? "done" : safe);
    setReady(true);
    return () => stopSpeaking();
  }, [mission.id, mission.transfer]);

  function stepIndex(s: Step): number {
    return { hear: 0, understand: 1, decode: 2, reply: 3, transfer: 4, done: 5 }[s];
  }

  function go(nextStep: Step) {
    stopSpeaking();
    setStep(nextStep);
    const store = browserStore();
    touchInboxMission(store, mission.id, nextStep === "done" ? "done" : nextStep);
    touchFamilyInboxActivity(store, mission.id, stepIndex(nextStep));
  }

  function finishMission() {
    const store = browserStore();
    completeInboxMission(store, mission.id);
    touchFamilyInboxActivity(store, mission.id, 4);
    go("done");
  }

  if (!ready) {
    return (
      <div className="studio-shell scene-wash" role="status">
        <BrandMark />
        <p className="mt-10 text-ink/75">Opening inbox…</p>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
        <BrandMark href="/family-inbox" />
        <p className="quiet-label mt-4">Message handled</p>
        <h1 className="mt-1 font-display text-3xl text-ink">{mission.reply.outcomeEn}</h1>
        <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-ink/80">
          {reactionEn ?? mission.reply.reactionEn}
        </p>
        <p className="mt-4 text-sm text-ink/75">Fun is the chat reaction — not stars or timers.</p>
        <div className="mt-8 flex flex-col gap-3">
          {next ? (
            <Link href={`/family-inbox/m/${next.id}`} className="teacher-btn-primary w-full text-center">
              Next message · {next.titleEn}
            </Link>
          ) : null}
          <Link href="/family-inbox" className="teacher-btn-secondary w-full text-center">
            Family Inbox
          </Link>
          <Link href="/alphabet" className="text-center text-sm text-ink/75 underline">
            Need a letter? Chart / Alphabet · one tap back anytime
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <BrandMark href="/family-inbox" />
          <p className="quiet-label mt-3">Tin nhắn gia đình · Fiction</p>
          <h1 className="mt-1 font-display text-2xl text-ink">{mission.titleEn}</h1>
          <p className="mt-1 text-sm text-ink/75">
            {mission.fromName} · {mission.fromRoleEn}
          </p>
        </div>
        <Link
          href="/family-inbox"
          className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-ink/75 ring-1 ring-[#e8d9c8]"
        >
          Exit
        </Link>
      </header>

      {/* Chat bubble */}
      <div className="ami-card px-4 py-4">
        <p className="text-xs text-ink/75">{mission.fromName}</p>
        <p className="mt-2 font-display text-2xl text-ink" lang="vi">
          {mission.incoming.written}
        </p>
        {showGloss ? (
          <p className="mt-2 text-sm text-ink/75">{mission.incoming.glossEn}</p>
        ) : (
          <button
            type="button"
            className="mt-2 text-sm font-medium text-coral-ink underline"
            onClick={() => setShowGloss(true)}
          >
            Show translation
          </button>
        )}
      </div>

      {step === "hear" ? (
        <section className="ami-card mt-4 px-4 py-5">
          <p className="text-sm text-ink/75">
            One bubble · one action. Translation stays behind the tap until you want it.
          </p>
          <div className="mt-4">
            <ListenControls
              text={mission.incoming.audio.text}
              nativePath={mission.incoming.audio.nativePath}
              onListened={() => setHeard(true)}
            />
            <AudioTraceBadge
              status={mission.incoming.audio.status}
              traceNote={mission.incoming.audio.traceNote}
            />
          </div>
          {!heard ? (
            <button
              type="button"
              className="mt-3 w-full text-sm text-ink/75 underline"
              onClick={() => {
                stopSpeaking();
                setHeard(true);
              }}
            >
              Continue without audio
            </button>
          ) : null}
          <button
            type="button"
            className={`teacher-btn-primary mt-6 w-full ${heard ? "" : "opacity-40"}`}
            disabled={!heard}
            onClick={() => go(mission.understand ? "understand" : "decode")}
          >
            Continue
          </button>
        </section>
      ) : null}

      {step === "understand" && mission.understand ? (
        <section className="ami-card mt-4 px-4 py-5">
          <p className="text-sm font-medium text-ink">{mission.understand.promptEn}</p>
          <ul className="mt-3 space-y-2">
            {mission.understand.choices.map((choice) => (
              <li key={choice.id}>
                <button
                  type="button"
                  className={`w-full rounded-2xl px-4 py-3 text-left text-sm ring-1 ${
                    understandPick === choice.id ? "bg-coral/15 ring-coral/40" : "bg-soft ring-transparent"
                  }`}
                  disabled={understandSolved}
                  onClick={() => {
                    if (understandSolved) return;
                    setUnderstandPick(choice.id);
                    if (choice.id === mission.understand?.correctId) {
                      setUnderstandSolved(true);
                      setUnderstandFeedback(mission.understand.explainEn);
                      playAnswerCue("correct");
                    } else {
                      setUnderstandFeedback("Not that one. Listen again, then choose what Má is asking.");
                      playAnswerCue("retry");
                    }
                  }}
                >
                  {choice.labelEn}
                </button>
              </li>
            ))}
          </ul>
          {understandFeedback ? (
            <p className="mt-3 text-sm text-ink/75" role="status">
              {understandFeedback}
            </p>
          ) : null}
          {understandSolved ? (
            <button type="button" className="teacher-btn-primary mt-6 w-full" onClick={() => go("decode")}>
              Look at a useful word
            </button>
          ) : null}
        </section>
      ) : null}

      {step === "decode" ? (
        <section className="ami-card mt-4 px-4 py-5">
          <p className="text-sm text-ink/75">{mission.decode.promptEn}</p>
          <p className="mt-4 text-center font-display text-5xl text-ink" lang="vi">
            {mission.decode.targetWord}
          </p>
          <p className="mt-1 text-center text-sm text-ink/75">{mission.decode.targetGlossEn}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {mission.decode.parts.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`rounded-2xl px-4 py-3 font-display text-xl ring-1 ${
                  partsSeen.includes(p.id) ? "bg-coral/15 ring-coral/40" : "bg-soft ring-[#e8d9c8]"
                }`}
                lang="vi"
                onClick={() =>
                  setPartsSeen((prev) => (prev.includes(p.id) ? prev : [...prev, p.id]))
                }
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-center text-xs text-ink/75">
            Teaching parts + natural whole word — not every letter.
          </p>
          <div className="mt-4">
            <ListenControls
              text={mission.decode.wordAudio.text}
              nativePath={mission.decode.wordAudio.nativePath}
            />
            <AudioTraceBadge
              status={mission.decode.wordAudio.status}
              traceNote={mission.decode.wordAudio.traceNote}
            />
          </div>
          <p className="mt-5 text-sm font-medium text-ink">{mission.decode.contrastPromptEn}</p>
          {decodeFeedback && !decodeSolved ? (
            <p className="mt-1 text-xs text-ink/75">{mission.decode.contrastHintEn}</p>
          ) : null}
          <ul className="mt-3 space-y-2">
            {mission.decode.choices.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`w-full rounded-2xl px-4 py-3 text-left text-sm ring-1 ${
                    selectedDecode === c.id ? "bg-coral/15 ring-coral/40" : "bg-soft ring-transparent"
                  }`}
                  disabled={decodeSolved}
                  onClick={() => {
                    if (decodeSolved) return;
                    setSelectedDecode(c.id);
                    if (c.id === mission.decode.correctId) {
                      setDecodeSolved(true);
                      setDecodeFeedback("Got it.");
                      playAnswerCue("correct");
                    } else {
                      setDecodeFeedback(mission.decode.wrongHintEn);
                      playAnswerCue("retry");
                    }
                  }}
                >
                  <span lang="vi">{c.label}</span>
                  {c.glossEn ? (
                    <span className="mt-0.5 block text-xs text-ink/75">{c.glossEn}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          {decodeFeedback ? <p className="mt-3 text-sm text-ink/75">{decodeFeedback}</p> : null}
          {decodeSolved ? (
            <button type="button" className="teacher-btn-primary mt-6 w-full" onClick={() => go("reply")}>
              Build a reply
            </button>
          ) : null}
          <p className="mt-4 text-center text-xs text-ink/75">
            Miss a letter?{" "}
            <Link href="/alphabet/chart" className="underline">
              Open chart
            </Link>{" "}
            — drill ≠ reading mastery.
          </p>
        </section>
      ) : null}

      {step === "reply" ? (
        <section className="ami-card mt-4 px-4 py-5">
          <p className="text-sm text-ink/75">{mission.reply.promptEn}</p>
          <p className="mt-4 min-h-[2.5rem] text-center font-display text-2xl text-ink" lang="vi">
            {tiles.join(" ") || "·"}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {mission.reply.tileBank.map((tile, i) => (
              <button
                key={`${tile}-${i}`}
                type="button"
                className="rounded-2xl bg-soft px-3 py-2 text-sm text-ink ring-1 ring-[#e8d9c8]"
                lang="vi"
                disabled={sent}
                onClick={() => setTiles((t) => [...t, tile])}
              >
                {tile}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="flex-1 text-sm text-ink/75 underline"
              disabled={sent}
              onClick={() => {
                setTiles([]);
                setTyped("");
                setReplyFeedback(null);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="flex-1 text-sm text-ink/75 underline"
              disabled={sent || tiles.length === 0}
              onClick={() => setTiles((current) => current.slice(0, -1))}
            >
              Remove last tile
            </button>
            <button
              type="button"
              className="flex-1 text-sm text-ink/75 underline"
              onClick={() => setShowType((v) => !v)}
            >
              {showType ? "Hide typing" : "Type instead (optional)"}
            </button>
          </div>
          {showType ? (
            <>
            <div className="mt-3 flex justify-end">
              <KeyboardSetupLink />
            </div>
            <input
              className="mt-3 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-3 py-3 text-ink"
              lang="vi"
              value={typed}
              disabled={sent}
              onChange={(e) => setTyped(e.target.value)}
              aria-label="Type your reply"
              placeholder="Type your reply"
            />
            </>
          ) : null}

          {/* Optional say — tiles are decoding, not spoken proof */}
          <div className="mt-5 rounded-2xl bg-soft px-3 py-3">
            <p className="text-xs text-ink/75">Optional · Say it aloud / Build the sound</p>
            <p className="mt-1 text-xs text-ink/75">{SOUTHERN_TONE_NOTE}</p>
            {!skippedSpeak ? (
              <>
                <div className="mt-3">
                  <SpeakCompareAssess
                    itemId={`inbox-${mission.id}-reply`}
                    expectedText={mission.reply.primary.written}
                    onPracticed={() => setSpokeOptional(true)}
                  />
                </div>
                <button
                  type="button"
                  title="Skip speaking"
                  className="mt-2 w-full text-sm text-ink/75 underline"
                  onClick={() => setSkippedSpeak(true)}
                >
                  Skip speaking
                </button>
              </>
            ) : (
              <p className="mt-2 text-xs text-ink/75">Speaking skipped — tiles still count as decoding.</p>
            )}
            {spokeOptional ? (
              <p className="mt-2 text-xs text-ink/75">Recorded once — soft match only, never a %.</p>
            ) : null}
          </div>

          {!sent ? (
            <button
              type="button"
              className="teacher-btn-primary mt-6 w-full"
              onClick={() => {
                const result = gradeInboxReply(mission, tiles, typed);
                setReplyFeedback(result.tipEn);
                if (result.ok) {
                  setSent(true);
                  setReactionEn(result.reactionEn);
                  playAnswerCue("correct");
                } else {
                  playAnswerCue("retry");
                }
              }}
            >
              Send practice reply
            </button>
          ) : (
            <>
              <p className="mt-4 rounded-2xl bg-coral/10 px-4 py-3 text-ink">
                {reactionEn ?? mission.reply.reactionEn}
              </p>
              {replyFeedback ? <p className="mt-2 text-sm text-ink/75">{replyFeedback}</p> : null}
              <button
                type="button"
                className="teacher-btn-primary mt-6 w-full"
                onClick={() => {
                  if (mission.transfer) go("transfer");
                  else finishMission();
                }}
              >
                {mission.transfer ? "Next bubble" : "Done"}
              </button>
            </>
          )}
          {replyFeedback && !sent ? (
            <p className="mt-3 text-sm text-coral-ink" role="status">
              {replyFeedback}
            </p>
          ) : null}
          <p className="mt-3 text-xs text-ink/75">
            Practice send only — never a real text. One Send · no Continue then Next.
          </p>
        </section>
      ) : null}

      {step === "transfer" && mission.transfer ? (
        <section className="ami-card mt-4 px-4 py-5">
          <p className="quiet-label">Later / next pattern</p>
          <p className="mt-2 text-sm text-ink/75">{mission.transfer.promptEn}</p>
          <p className="mt-4 font-display text-2xl text-ink" lang="vi">
            {mission.transfer.written}
          </p>
          {!showTransferAudio ? (
            <p className="mt-2 text-xs text-ink/75">No answer or audio before your attempt.</p>
          ) : (
            <div className="mt-3">
              <ListenControls
                text={mission.transfer.audio.text}
                nativePath={mission.transfer.audio.nativePath}
              />
              <AudioTraceBadge status={mission.transfer.audio.status} />
            </div>
          )}
          <ul className="mt-4 space-y-2">
            {mission.transfer.choices.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="w-full rounded-2xl bg-soft px-4 py-3 text-left text-sm"
                  disabled={transferSolved}
                  onClick={() => {
                    if (transferSolved) return;
                    if (c.id === mission.transfer!.correctId) {
                      setTransferSolved(true);
                      setTransferFeedback("Nice — you transferred the pattern.");
                      markInboxTransferDone(browserStore(), mission.id);
                      playAnswerCue("correct");
                    } else {
                      setTransferFeedback(mission.transfer!.wrongHintEn);
                      playAnswerCue("retry");
                    }
                  }}
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
          {transferFeedback ? <p className="mt-3 text-sm text-ink/75">{transferFeedback}</p> : null}
          {!showTransferAudio ? (
            <button
              type="button"
              className="mt-3 text-sm text-ink/75 underline"
              onClick={() => setShowTransferAudio(true)}
            >
              Hear after attempt
            </button>
          ) : null}
          {transferSolved ? (
            <button type="button" className="teacher-btn-primary mt-6 w-full" onClick={finishMission}>
              Done
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
