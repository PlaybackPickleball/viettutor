"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AudioTraceBadge } from "@/components/familyInbox/AudioTraceBadge";
import { BrandMark } from "@/components/BrandMark";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader, minutesLeft } from "@/components/lesson/LessonHeader";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import { gradeInboxReply, inboxSteps, nextInboxMission } from "@/lib/familyInbox/missions";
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
import { forgetTabPage } from "@/lib/nav/memory";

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
  const [showDecodeHint, setShowDecodeHint] = useState(false);
  const listenRef = useRef<ListenControlsHandle | null>(null);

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
    forgetTabPage(`/family-inbox/m/${mission.id}`);
    go("done");
  }

  function sendReply() {
    const result = gradeInboxReply(mission, tiles, typed);
    setReplyFeedback(result.tipEn);
    if (result.ok) {
      setSent(true);
      setReactionEn(result.reactionEn);
    }
    playAnswerCue(result.ok ? "correct" : "retry");
  }

  /** Reading a finished message again. Its completion and review date stay as they are. */
  function readAgain() {
    setHeard(false);
    setShowGloss(false);
    setPartsSeen([]);
    setDecodeSolved(false);
    setDecodeFeedback(null);
    setShowDecodeHint(false);
    setSelectedDecode(null);
    setTiles([]);
    setTyped("");
    setReplyFeedback(null);
    setSent(false);
    setReactionEn(null);
    setUnderstandPick(null);
    setUnderstandFeedback(null);
    setUnderstandSolved(false);
    setTransferSolved(false);
    setTransferFeedback(null);
    setShowTransferAudio(false);
    go("hear");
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
      <div className="studio-shell scene-wash animate-riseIn">
        <LessonHeader backHref="/family-inbox" backLabel="Family Inbox" title="Message answered" />
        <p className="font-display text-xl text-ink">{mission.reply.outcomeEn}</p>
        <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-ink">{reactionEn ?? mission.reply.reactionEn}</p>
        <button type="button" className="text-link mt-3 self-start" onClick={readAgain}>
          Read this message again
        </button>
        <LessonAction>
          <Link
            href={next ? `/family-inbox/m/${next.id}` : "/"}
            className="teacher-btn-primary w-full text-center"
          >
            {next ? `Next message: ${next.titleEn}` : "See what’s next"}
          </Link>
        </LessonAction>
      </div>
    );
  }

  const steps = inboxSteps(mission);
  const position = Math.max(0, steps.findIndex((s) => s === step));

  return (
    <div className="studio-shell scene-wash">
      <LessonHeader
        backHref="/family-inbox"
        backLabel="Family Inbox"
        title={mission.titleEn}
        titleVi={mission.titleVi}
        step={position + 1}
        total={steps.length}
        minutesLeft={minutesLeft(mission.durationMin, position, steps.length)}
      />

      {step !== "transfer" ? (
        <div className="ami-card px-4 py-3">
          <p className="text-sm text-ink/75">{mission.fromName}</p>
          <p className="mt-1 font-display text-2xl text-ink" lang="vi">
            {mission.incoming.written}
          </p>
          {showGloss ? (
            <p className="mt-1 text-sm text-ink/80">{mission.incoming.glossEn}</p>
          ) : (
            <button type="button" className="text-link" onClick={() => setShowGloss(true)}>
              Show translation
            </button>
          )}
        </div>
      ) : null}

      {step === "hear" ? (
        <section className="mt-4">
          <ListenControls
            ref={listenRef}
            text={mission.incoming.audio.text}
            nativePath={mission.incoming.audio.nativePath}
            onListened={() => setHeard(true)}
            onContinueWithoutAudio={() => go(mission.understand ? "understand" : "decode")}
          />
          <AudioTraceBadge status={mission.incoming.audio.status} />
        </section>
      ) : null}

      {step === "understand" && mission.understand ? (
        <section className="ami-card mt-4 px-4 py-5">
          <h2 className="font-display text-lg text-ink">{mission.understand.promptEn}</h2>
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
        </section>
      ) : null}

      {step === "decode" ? (
        <section className="ami-card mt-4 px-4 py-5">
          <h2 className="font-display text-lg text-ink">{mission.decode.promptEn}</h2>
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
          <div className="mt-4">
            <ListenControls
              text={mission.decode.wordAudio.text}
              nativePath={mission.decode.wordAudio.nativePath}
            />
            <AudioTraceBadge
              status={mission.decode.wordAudio.status}
            />
          </div>
          <p className="mt-5 text-sm font-medium text-ink">{mission.decode.contrastPromptEn}</p>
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
                  {decodeSolved && c.glossEn ? (
                    <span className="mt-0.5 block text-xs text-ink/75">{c.glossEn}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          {decodeFeedback ? <p className="mt-3 text-sm text-ink/75">{decodeFeedback}</p> : null}
          {!decodeSolved ? (
            showDecodeHint ? (
              <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-sm text-ink/80">
                Hint: {mission.decode.contrastHintEn}
              </p>
            ) : (
              <button type="button" className="text-link" onClick={() => setShowDecodeHint(true)}>
                Need a hint?
              </button>
            )
          ) : null}
        </section>
      ) : null}

      {step === "reply" ? (
        <section className="ami-card mt-4 px-4 py-5">
          <h2 className="font-display text-lg text-ink">{mission.reply.promptEn}</h2>
          <p className="mt-4 min-h-[2.5rem] text-center font-display text-2xl text-ink" lang="vi">
            {tiles.join(" ") || "·"}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {mission.reply.tileBank.map((tile, i) => (
              <button
                key={`${tile}-${i}`}
                type="button"
                className="rounded-2xl bg-soft px-4 py-2 text-base text-ink ring-1 ring-[#e8d9c8]"
                lang="vi"
                disabled={sent}
                onClick={() => setTiles((t) => [...t, tile])}
              >
                {tile}
              </button>
            ))}
          </div>
          {!sent ? (
            <div className="mt-2 flex flex-wrap justify-center gap-x-5">
              {tiles.length > 0 ? (
                <>
                  <button type="button" className="text-link" onClick={() => setTiles((t) => t.slice(0, -1))}>
                    Undo
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setTiles([]);
                      setReplyFeedback(null);
                    }}
                  >
                    Clear
                  </button>
                </>
              ) : null}
              <button type="button" className="text-link" onClick={() => setShowType((v) => !v)}>
                {showType ? "Hide typing" : "Type instead"}
              </button>
            </div>
          ) : null}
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

          {sent ? (
            <p className="mt-4 rounded-2xl bg-coral/10 px-4 py-3 text-ink">
              {reactionEn ?? mission.reply.reactionEn}
            </p>
          ) : null}
          {replyFeedback ? (
            <p className="mt-3 text-sm font-medium text-ink" role="status">
              {replyFeedback}
            </p>
          ) : null}

          <details className="mt-4 rounded-2xl bg-soft px-4 py-2">
            <summary className="flex cursor-pointer items-center text-sm font-medium text-ink">
              Say your reply aloud (optional)
            </summary>
            <div className="pb-3">
              <SpeakCompareAssess
                itemId={`inbox-${mission.id}-reply`}
                expectedText={mission.reply.primary.written}
              />
            </div>
          </details>
          <p className="mt-3 text-sm text-ink/75">This is practice. Nothing is sent to anyone.</p>
        </section>
      ) : null}

      {step === "transfer" && mission.transfer ? (
        <section className="ami-card mt-4 px-4 py-5">
          <h2 className="font-display text-lg text-ink">{mission.transfer.promptEn}</h2>
          <p className="mt-4 font-display text-2xl text-ink" lang="vi">
            {mission.transfer.written}
          </p>
          {!showTransferAudio ? null : (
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
                      setTransferFeedback("Nice, you used the word in a new message.");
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
          {!showTransferAudio && transferFeedback ? (
            <button
              type="button"
              className="text-link mt-1"
              onClick={() => setShowTransferAudio(true)}
            >
              Hear it
            </button>
          ) : null}
        </section>
      ) : null}

      <LessonAction>
        {step === "hear" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() =>
              heard ? go(mission.understand ? "understand" : "decode") : void listenRef.current?.play(false)
            }
          >
            {heard ? "Continue" : "Listen first"}
          </button>
        ) : step === "understand" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!understandSolved}
            onClick={() => go("decode")}
          >
            Next
          </button>
        ) : step === "decode" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!decodeSolved}
            onClick={() => go("reply")}
          >
            Build a reply
          </button>
        ) : step === "reply" && !sent ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={tiles.length === 0 && !typed.trim()}
            onClick={sendReply}
          >
            Send practice reply
          </button>
        ) : step === "reply" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => (mission.transfer ? go("transfer") : finishMission())}
          >
            {mission.transfer ? "Next" : "Finish"}
          </button>
        ) : (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!transferSolved}
            onClick={finishMission}
          >
            Finish
          </button>
        )}
      </LessonAction>
    </div>
  );
}
