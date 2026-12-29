"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { readyAllowance, TutorAccess, useTutorStatus } from "@/components/liveTutor/TutorAccess";
import { TutorNotice } from "@/components/liveTutor/TutorNotice";
import { LivePortrait, TutorImage } from "@/components/liveTutor/TutorPortrait";
import { Icon } from "@/components/ui/Icon";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { LineReplay } from "@/components/liveTutor/LineReplay";
import { heldSetup, holdRecap } from "@/lib/liveTutor/browserStore";
import { holdClips, rememberClip, type LineClip } from "@/lib/liveTutor/clips";
import { revisitForSession } from "@/lib/liveTutor/memory";
import { scenarioById, type SessionSetup } from "@/lib/liveTutor/catalog";
import {
  EMPTY_CONVERSATION,
  reduceConversation,
  upsertCaption,
  visibleCaptions,
  type Command,
  type Conversation,
  type RtEvent,
} from "@/lib/liveTutor/conversation";
import { forgetTabPage } from "@/lib/nav/memory";
import { clock, minutesLabel } from "@/lib/liveTutor/protocol";
import { knownTranslation, TutorCall, TutorCallError } from "@/lib/liveTutor/realtime";
import {
  buildRecap,
  parseRecapJson,
  RECAP_TOOL,
  recapInput,
  recapRequest,
  recapSuggestion,
  recapTurns,
  type Recap,
} from "@/lib/liveTutor/recap";

type Phase = "ready" | "connecting" | "live" | "wrapping" | "error";

/** Seconds held back before the deadline so the tutor can write the recap. */
const RECAP_WINDOW = 8;
/** Translations asked for at once, so a long backlog does not flood the session. */
const TRANSLATE_AT_ONCE = 3;

export function LiveTutorClient() {
  const router = useRouter();
  const { status, refresh } = useTutorStatus();
  const [setup, setSetup] = useState<SessionSetup | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState<string>("unavailable");
  const [talk, setTalk] = useState<Conversation>(EMPTY_CONVERSATION);
  const [elapsed, setElapsed] = useState(0);
  const [total, setTotal] = useState(0);
  const [muted, setMuted] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [english, setEnglish] = useState(false);
  const [typed, setTyped] = useState("");
  const [blockedAudio, setBlockedAudio] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const call = useRef<TutorCall | null>(null);
  const convo = useRef<Conversation>(EMPTY_CONVERSATION);
  const startedAt = useRef(0);
  const ending = useRef(false);
  const asking = useRef(false);
  const active = useRef<SessionSetup | null>(null);
  const pushAt = useRef(0);
  const translating = useRef(new Set<string>());
  const inFlight = useRef(0);
  /** The tutor turn the controls refer to, kept while replies to those controls play. */
  const subject = useRef<string | null>(null);
  const modeling = useRef(false);
  const captionsRef = useRef<HTMLOListElement>(null);
  const clips = useRef<LineClip[]>([]);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<BlobPart[]>([]);
  const recordingId = useRef<string | null>(null);
  const recordingWho = useRef<LineClip["who"]>("learner");

  usePracticeClock(phase === "live");

  useEffect(() => {
    setSetup(heldSetup());
    window.setTimeout(() => forgetTabPage("/practice/tutor/live"), 0);
  }, []);

  const update = useCallback((next: Conversation) => {
    convo.current = next;
    setTalk(next);
  }, []);

  const stopClip = useCallback(() => {
    const rec = recorder.current;
    recorder.current = null;
    if (rec && rec.state !== "inactive") rec.stop();
  }, []);

  const startClip = useCallback(
    (id: string, who: LineClip["who"], stream: MediaStream | null) => {
      stopClip();
      if (!id || !stream || typeof MediaRecorder === "undefined") return;
      try {
        const rec = new MediaRecorder(stream);
        chunks.current = [];
        recordingId.current = id;
        recordingWho.current = who;
        rec.ondataavailable = (e) => {
          if (e.data.size) chunks.current.push(e.data);
        };
        rec.onstop = () => {
          const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
          if (!blob.size || !recordingId.current) return;
          const clip = { id: recordingId.current, who: recordingWho.current, url: URL.createObjectURL(blob) };
          clips.current = [...clips.current.filter((c) => c.id !== clip.id), clip];
          rememberClip(clip);
        };
        recorder.current = rec;
        rec.start();
      } catch {
        recorder.current = null;
      }
    },
    [stopClip],
  );

  const teardown = useCallback(() => {
    const c = call.current;
    call.current = null;
    return c ? c.close() : Promise.resolve(null);
  }, []);

  useEffect(() => {
    const leave = () => {
      ending.current = true;
      void teardown();
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [teardown]);

  // A page restored from the back-forward cache has no call left.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        ending.current = false;
        setPhase("ready");
      }
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const finish = useCallback(
    async (endedBy: Recap["endedBy"]) => {
      const c = call.current;
      const s = active.current;
      if (!c || !s || ending.current) return;
      ending.current = true;
      setPhase("wrapping");
      const seconds = Math.min(c.seconds, (Date.now() - startedAt.current) / 1000);
      c.silence();
      let suggestion: Record<string, unknown> | null = null;
      const spoke = convo.current.captions.some((x) => x.who === "learner" && x.text.trim());
      if (endedBy !== "dropped" && spoke) {
        c.interrupt(convo.current.responding, convo.current.playing);
        // Captions can trail speech by a moment.
        const trailing = () => convo.current.captions.some((x) => x.who === "learner" && !x.done);
        for (let waited = 0; waited < 800 && trailing(); waited += 100) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        const turns = recapTurns(convo.current.captions);
        const until = Math.min(Date.now() + RECAP_WINDOW * 1000, startedAt.current + c.seconds * 1000 - 300);
        const input = recapInput(turns);
        for (let attempt = 0; attempt < 2 && !suggestion; attempt += 1) {
          const wait = until - Date.now();
          if (wait <= (attempt ? 2_500 : 1_500)) break;
          const raw = await c.aside("recap", recapRequest(s), input, wait, RECAP_TOOL);
          suggestion = recapSuggestion(raw ? parseRecapJson(raw) : null, turns);
        }
      }
      if (call.current !== c) return;
      void teardown();
      holdClips(clips.current);
      holdRecap(buildRecap({ setup: s, seconds, captions: convo.current.captions, suggestion, endedBy }));
      router.replace("/practice/tutor/recap");
    },
    [router, teardown],
  );

  useEffect(() => {
    if (phase !== "live") return;
    const tick = () => {
      const c = call.current;
      if (!c) return;
      const now = (Date.now() - startedAt.current) / 1000;
      setElapsed(now);
      const spoke = convo.current.captions.some((x) => x.who === "learner" && x.text.trim());
      const stopAt = spoke ? c.seconds - RECAP_WINDOW : c.seconds - 1;
      if (now >= stopAt) void finish("time");
    };
    tick();
    const id = window.setInterval(tick, 250);
    const offline = () => void finish("dropped");
    window.addEventListener("offline", offline);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("offline", offline);
    };
  }, [phase, finish]);

  const onEvent = useCallback(
    (e: RtEvent) => {
      const before = convo.current;
      let next = reduceConversation(before, e);
      if (modeling.current && e.type === "response.output_audio_transcript.delta") {
        const id = String(e.item_id ?? "");
        if (!before.captions.some((x) => x.id === id)) {
          next = { ...next, captions: upsertCaption(next.captions, id, "tutor", { modeled: true }) };
        }
      }
      if (next !== before) update(next);
      if (e.type === "response.output_audio_transcript.delta" || e.type === "response.output_audio_transcript.done") {
        const id = String(e.item_id ?? "");
        if (id && recordingWho.current === "tutor") recordingId.current = id;
      }
      if (e.type === "input_audio_buffer.speech_started") {
        subject.current = null;
        modeling.current = false;
        setHinted(false);
        setNote(null);
        startClip(String(e.item_id ?? ""), "learner", call.current?.localStream() ?? null);
      }
      if (e.type === "input_audio_buffer.speech_stopped") stopClip();
      if (e.type === "output_audio_buffer.started") {
        startClip(`tutor-${Date.now()}`, "tutor", call.current?.remoteStream() ?? null);
      }
      if (e.type === "output_audio_buffer.stopped" || e.type === "output_audio_buffer.cleared") stopClip();
      if (e.type === "error") {
        const kind = (e.error as { type?: string } | undefined)?.type;
        if (kind === "server_error" || kind === "insufficient_quota") void finish("dropped");
      }
      if (e.type === "response.done") {
        const r = e.response as { status?: string; metadata?: unknown };
        if (!r?.metadata) modeling.current = false;
        if (r?.status === "failed" && !r.metadata) setNote("The tutor missed that reply. Please say it again.");
      }
    },
    [finish, startClip, stopClip, update],
  );

  // English appears only while it is switched on.
  useEffect(() => {
    const c = call.current;
    if (!english || !c || phase !== "live") return;
    // Newest first, so the line on screen is translated before older ones.
    for (const cap of [...talk.captions].reverse()) {
      if (cap.who !== "tutor" || !cap.done || !cap.text || cap.en !== undefined) continue;
      if (translating.current.has(cap.id)) continue;
      const put = (en: string) =>
        update({ ...convo.current, captions: upsertCaption(convo.current.captions, cap.id, "tutor", { en }) });
      const known = knownTranslation(cap.text);
      if (known) {
        translating.current.add(cap.id);
        put(known);
        continue;
      }
      if (inFlight.current >= TRANSLATE_AT_ONCE) continue;
      translating.current.add(cap.id);
      inFlight.current += 1;
      void c.translate(cap.text, cap.modeled).then((en) => {
        if (call.current !== c) return;
        inFlight.current -= 1;
        put(en ?? "");
      });
    }
  }, [english, talk.captions, phase, update]);

  const captions = visibleCaptions(talk);
  const lastLength = captions.length * 1000 + (captions.at(-1)?.text.length ?? 0);
  const englishLength = english ? captions.reduce((sum, x) => sum + 1 + (x.en?.length ?? 0), 1) : 0;
  useEffect(() => {
    const list = captionsRef.current;
    // Streaming captions restart a smooth scroll on every word, so follow them directly.
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "auto" });
  }, [lastLength, englishLength]);

  async function start(useTyping = false) {
    if (!setup || call.current || asking.current) return;
    asking.current = true;
    const s: SessionSetup = useTyping ? { ...setup, mode: "typed" } : setup;
    ending.current = false;
    setPhase("connecting");
    let mic: MediaStream | null = null;
    if (s.mode !== "typed") {
      try {
        mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      } catch {
        asking.current = false;
        if (ending.current) return;
        setError("mic");
        setPhase("error");
        return;
      }
    }
    asking.current = false;
    if (ending.current) {
      mic?.getTracks().forEach((t) => t.stop());
      return;
    }
    active.current = s;
    setSetup(s);
    update(EMPTY_CONVERSATION);
    translating.current.clear();
    inFlight.current = 0;
    subject.current = null;
    modeling.current = false;
    clips.current = [];
    const c = new TutorCall(s, mic, revisitForSession(), {
      event: onEvent,
      dropped: () => void finish("dropped"),
      playbackBlocked: setBlockedAudio,
    });
    call.current = c;
    try {
      await c.connect();
    } catch (err) {
      if (call.current !== c) return;
      call.current = null;
      setError(err instanceof TutorCallError ? err.code : "connection");
      setPhase("error");
      void refresh();
      return;
    }
    if (ending.current) return void teardown();
    mic?.getAudioTracks()[0]?.addEventListener("ended", () => {
      if (!ending.current) void finish("dropped");
    });
    startedAt.current = Date.now();
    setTotal(c.seconds);
    setElapsed(0);
    setMuted(false);
    setHinted(false);
    setNote(null);
    setPhase("live");
    c.greet();
  }

  if (setup === undefined) return <div className="studio-shell" />;
  if (setup === null) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/practice/tutor" backLabel="AI Live Tutor" title="AI Live Tutor" />
        <div className="ami-card px-4 py-4">
          <p className="text-sm text-ink">Pick a conversation to begin.</p>
        </div>
        <LessonAction>
          <Link href="/practice/tutor" className="teacher-btn-primary w-full">
            Set up your tutor
          </Link>
        </LessonAction>
      </div>
    );
  }

  const scenario = scenarioById(setup.scenario)!;

  if (phase === "ready" || phase === "connecting" || phase === "error") {
    const allowance = readyAllowance(status);
    const blocked = status !== null && (!allowance || Boolean(allowance.blocked));
    // These come from the allowance, which is rechecked on its own.
    const fromAllowance = ["active_session", "learner_quota", "budget", "busy", "unauthorized"].includes(error);
    const showError = phase === "error" && !blocked && !fromAllowance;
    return (
      <div className="studio-shell">
        <LessonHeader
          backHref="/practice/tutor/scenarios"
          backLabel="conversations"
          title={scenario.title}
          titleVi={scenario.titleVi}
        />
        <div className="space-y-4">
          {showError ? (
            <TutorNotice code={error}>
              {error === "mic" ? (
                <button type="button" className="teacher-btn-secondary" onClick={() => void start(false)}>
                  Try microphone again
                </button>
              ) : null}
            </TutorNotice>
          ) : null}
          {blocked && phase !== "connecting" ? <TutorAccess status={status} refresh={refresh} /> : null}
          {!blocked ? (
            <section className="ami-card flex flex-col items-center px-4 py-5 text-center">
              <TutorImage tutor={setup.tutor} className="mb-3 h-28 w-28 rounded-full" />
              <h2 className="font-display text-lg text-ink">Ready to talk?</h2>
              <p className="mt-1 text-sm text-ink/80">{scenario.goal}</p>
              <p className="mt-2 text-sm font-semibold text-ink">
                {allowance ? `${minutesLabel(allowance.nextSessionSeconds)} available` : "Checking your practice time…"}
              </p>
            </section>
          ) : null}
          {!blocked ? (
            <p className="rounded-2xl bg-soft px-4 py-3 text-sm text-ink">
              <strong>This is an AI voice.</strong> When you start, your microphone turns on and what you say or type is
              sent to OpenAI so the tutor can reply. Replay clips stay on this device for this conversation and recap,
              then disappear. ẤMi Viet doesn’t upload those clips.
            </p>
          ) : null}
        </div>
        {!blocked ? (
          <LessonAction>
            {showError && error === "mic" ? (
              <button type="button" className="teacher-btn-primary w-full" onClick={() => void start(true)}>
                Type instead
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="teacher-btn-primary w-full"
                  disabled={!allowance || phase === "connecting"}
                  onClick={() => void start(setup.mode === "typed")}
                >
                  <Icon name="mic" size={18} />
                  {phase === "connecting" ? "Connecting…" : showError ? "Try again" : "Start conversation"}
                </button>
                {phase === "connecting" ? (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      ending.current = true;
                      void teardown();
                      setPhase("ready");
                      window.setTimeout(() => void refresh(), 1_500);
                    }}
                  >
                    Cancel
                  </button>
                ) : setup.mode === "typed" ? null : (
                  <button type="button" className="text-link" disabled={!allowance} onClick={() => void start(true)}>
                    Practice by typing
                  </button>
                )}
              </>
            )}
          </LessonAction>
        ) : null}
      </div>
    );
  }

  const c = call.current;
  const typing = setup.mode === "typed";
  const ptt = setup.mode === "push_to_talk";
  const micOn = !typing && (ptt ? pushing : !muted) && phase === "live";
  const remaining = Math.max(0, total - elapsed);
  const wrap = phase === "wrapping";
  const lastTutor = [...captions].reverse().find((x) => x.who === "tutor");

  /** Stops the current reply and runs the next request once the session is free. */
  const afterInterrupt = (conn: TutorCall, next: () => void) => {
    conn.interrupt(convo.current.responding, convo.current.playing);
    const asked = Date.now();
    const go = () => {
      if (conn.isClosed || ending.current) return;
      if (convo.current.responding !== null && Date.now() - asked < 2_000) {
        window.setTimeout(go, 50);
        return;
      }
      next();
    };
    go();
  };

  const command = (word: Command) => {
    if (!c || wrap) return;
    subject.current ??= lastTutor?.text ?? null;
    const line = subject.current;
    afterInterrupt(c, () => {
      modeling.current = word === "HINT";
      c.command(word, line);
    });
  };

  const pushDown = () => {
    if (!c || pushing || wrap) return;
    subject.current = null;
    modeling.current = false;
    pushAt.current = Date.now();
    setPushing(true);
    setHinted(false);
    c.pushStart(convo.current.responding, convo.current.playing);
    update({ ...convo.current, mood: "listening" });
  };
  const pushUp = () => {
    if (!pushAt.current) return;
    const held = Date.now() - pushAt.current;
    pushAt.current = 0;
    setPushing(false);
    const sent = call.current?.pushEnd(held) ?? false;
    update({ ...convo.current, mood: sent ? "thinking" : "idle" });
    setNote(sent ? null : "Hold the button while you talk, then let go.");
  };

  const sendTyped = (e: FormEvent) => {
    e.preventDefault();
    const text = typed.trim().slice(0, 400);
    if (!c || !text || wrap) return;
    afterInterrupt(c, () => {
      const id = c.say(text);
      update({ ...convo.current, captions: upsertCaption(convo.current.captions, id, "learner", { text, done: true }) });
    });
    setTyped("");
    subject.current = null;
    modeling.current = false;
    setHinted(false);
  };

  return (
    <div className="studio-shell">
      <header className="top-bar mb-3 justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-[1.0625rem] leading-snug text-ink">{scenario.title}</h1>
          <p className="text-xs text-ink/75">AI voice</p>
        </div>
        <p className="shrink-0 text-right text-xs tabular-nums text-ink/75" aria-label="Conversation time">
          <span className="block text-sm font-semibold text-ink">{clock(elapsed)}</span>
          {clock(remaining)} left
        </p>
      </header>

      <LivePortrait tutor={setup.tutor} mood={wrap ? "thinking" : talk.mood} />

      {blockedAudio ? (
        <button type="button" className="teacher-btn-secondary mt-2" onClick={() => void c?.resumePlayback()}>
          Tap to hear the tutor
        </button>
      ) : null}

      <ol
        ref={captionsRef}
        // Size containment lets the list fill the free space and scroll inside it.
        className="mt-3 h-40 min-h-[7rem] flex-1 space-y-2 overflow-y-auto rounded-2xl border border-rule bg-paper p-3 [contain:size] md:max-h-[28rem]"
        aria-label="Conversation captions"
        aria-live="polite"
        tabIndex={0}
      >
        {captions.length === 0 ? <li className="text-sm text-ink/75">Captions will appear here.</li> : null}
        {captions.map((cap) => (
          <li key={cap.id} className={cap.who === "learner" ? "ml-8 rounded-xl bg-leaf-soft px-3 py-2" : "mr-8"}>
            <p className="text-[0.7rem] font-semibold text-ink/75">{cap.who === "tutor" ? "Tutor" : "You"}</p>
            <p className="text-[0.95rem] text-ink" lang="vi">
              {cap.text}
            </p>
            {english && cap.who === "tutor" && cap.done ? (
              <p className="mt-0.5 text-sm text-ink/75">
                {cap.en === undefined ? "Translating…" : cap.en || "Translation unavailable."}
              </p>
            ) : null}
            {cap.done && cap.text ? <LineReplay id={cap.id} text={cap.text} /> : null}
          </li>
        ))}
      </ol>

      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink" role="status" data-mic={micOn ? "on" : "off"}>
          <span className={`h-2.5 w-2.5 rounded-full ${micOn ? "bg-leaf" : "bg-[#8f877c]"}`} aria-hidden />
          {typing ? "Typing mode" : micOn ? "Microphone on" : "Microphone off"}
        </p>
        <button
          type="button"
          className="text-link px-2"
          aria-pressed={english}
          disabled={wrap}
          onClick={() => setEnglish((v) => !v)}
        >
          {english ? "Hide translation" : "Show translation"}
        </button>
      </div>
      {note ? (
        <p className="text-sm text-ink/80" role="alert">
          {note}
        </p>
      ) : null}

      <LessonAction>
        {wrap ? (
          <p className="py-3 text-center text-sm font-semibold text-ink" role="status">
            Preparing your recap…
          </p>
        ) : (
          <>
            {typing ? (
              <form className="flex gap-2" onSubmit={sendTyped}>
                <input
                  className="field min-w-0 flex-1"
                  aria-label="Type your reply"
                  placeholder="Type in Vietnamese or English"
                  value={typed}
                  maxLength={400}
                  onChange={(e) => setTyped(e.target.value)}
                  enterKeyHint="send"
                />
                <button type="submit" className="teacher-btn-secondary !px-3" disabled={!typed.trim()}>
                  Send
                </button>
              </form>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="teacher-btn-secondary !px-2 !py-2 !text-sm"
                disabled={!lastTutor || pushing}
                onClick={() => command("REPEAT_SLOWLY")}
              >
                <Icon name="repeat" size={16} />
                Repeat slowly
              </button>
              <button
                type="button"
                className="teacher-btn-secondary !px-2 !py-2 !text-sm"
                disabled={!lastTutor || pushing}
                onClick={() => {
                  command(hinted ? "FULL_ANSWER" : "HINT");
                  setHinted(true);
                }}
              >
                <Icon name="help" size={16} />
                {hinted ? "Show the answer" : "Help me answer"}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ptt ? (
                <button
                  type="button"
                  className={`teacher-btn-secondary touch-none select-none !px-2 !text-sm ${pushing ? "!bg-leaf-soft" : ""}`}
                  aria-pressed={pushing}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pushDown();
                  }}
                  onPointerUp={pushUp}
                  onPointerCancel={pushUp}
                  onContextMenu={(e) => e.preventDefault()}
                  onKeyDown={(e) => {
                    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                      e.preventDefault();
                      pushDown();
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === " " || e.key === "Enter") pushUp();
                  }}
                  onBlur={pushUp}
                >
                  <Icon name="mic" size={16} />
                  {pushing ? "Release to send" : "Hold to talk"}
                </button>
              ) : (
                <button
                  type="button"
                  className="teacher-btn-secondary !px-2 !text-sm"
                  aria-pressed={muted}
                  disabled={typing}
                  onClick={() => {
                    c?.setMic(muted);
                    setMuted(!muted);
                  }}
                >
                  <Icon name="mic" size={16} />
                  {muted ? "Unmute" : "Mute"}
                </button>
              )}
              <button type="button" className="teacher-btn-primary !px-2 !text-sm" onClick={() => void finish("learner")}>
                End session
              </button>
            </div>
          </>
        )}
      </LessonAction>
    </div>
  );
}
