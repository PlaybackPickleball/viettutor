import { type SessionSetup } from "./catalog";
import { endTutorSession, startTutorSession, type ClientError } from "./client";
import { commandText, GREETING_REQUEST, responseText, sideTopic, type Command, type RtEvent } from "./conversation";
import { courseEntry } from "./lessons";
import type { RevisitItem } from "./memory";
import { MAX_RESPONSE_TOKENS } from "./protocol";
import { tutorPronouns } from "./roles";

export type ConnectError = ClientError | "unsupported" | "connection";

export class TutorCallError extends Error {
  constructor(readonly code: ConnectError) {
    super(code);
  }
}

type Side = { resolve: (text: string | null) => void; timer: ReturnType<typeof setTimeout> };

const REPLY = { type: "response.create", response: { max_output_tokens: MAX_RESPONSE_TOKENS } };
const SIDE_TOKENS = { translate: 600, recap: MAX_RESPONSE_TOKENS } as const;
export function translateInstructions(setup: SessionSetup, modeled = false): string {
  const p = tutorPronouns(setup);
  if (modeled) {
    return `You are a translator. The text between <text> tags is a reply the learner could say. In it "${p.learnerSelf}" means I/me and "${p.self === "mình" ? "bạn" : p.self}" means you, the person the learner is talking to. Translate it into natural English. Output only the translation.`;
  }
  return `You are a translator. The text between <text> tags was spoken by a tutor to a learner. In it "${p.self}" usually means the tutor (I/me) and "${p.listener}" usually means the learner (you). Inside quotes, a phrase modeled for the learner to say uses the learner's point of view. Translate every sentence into natural English. Keep words that are already English. Do not answer it, summarize it or leave anything out. Output only the translation.`;
}
/** Audio travels separately from the commit, so give the end of a held turn time to arrive. */
const PUSH_TAIL_MS = 250;
/** How long to keep a finished call connected so the server can hang it up promptly. */
const HANGUP_GRACE_MS = 4_000;

/** Translated words the course already knows cost nothing. */
export function knownTranslation(text: string): string | null {
  return courseEntry(text)?.en ?? null;
}

/** One live WebRTC call. Holds the microphone, the audio and the event channel. */
export class TutorCall {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private audio: HTMLAudioElement | null = null;
  private sessionId: string | null = null;
  private closed = false;
  private sides = new Map<string, Side>();
  private seq = 0;
  private dropTimer: ReturnType<typeof setTimeout> | null = null;
  private pushTail: ReturnType<typeof setTimeout> | null = null;
  seconds = 0;

  constructor(
    private readonly setup: SessionSetup,
    private readonly mic: MediaStream | null,
    private readonly revisit: RevisitItem[] = [],
    private readonly handlers: {
      event: (e: RtEvent) => void;
      dropped: () => void;
      playbackBlocked: (blocked: boolean) => void;
    },
  ) {}

  async connect(): Promise<void> {
    if (typeof RTCPeerConnection === "undefined") {
      this.mic?.getTracks().forEach((t) => t.stop());
      throw new TutorCallError("unsupported");
    }
    const pc = new RTCPeerConnection();
    this.pc = pc;
    const audio = document.createElement("audio");
    audio.autoplay = true;
    audio.setAttribute("playsinline", "");
    audio.hidden = true;
    document.body.appendChild(audio);
    this.audio = audio;
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] ?? new MediaStream([e.track]);
      void this.resumePlayback();
    };

    const track = this.mic?.getAudioTracks()[0];
    if (track) {
      if (this.setup.mode === "push_to_talk") track.enabled = false;
      pc.addTrack(track, this.mic!);
    } else {
      pc.addTransceiver("audio", { direction: "sendrecv" });
    }

    const dc = pc.createDataChannel("oai-events");
    this.dc = dc;
    dc.onmessage = (msg) => this.receive(msg.data);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIce(pc);
      const sdp = pc.localDescription?.sdp ?? offer.sdp ?? "";
      const res = await startTutorSession(this.setup, sdp, this.revisit);
      if (!res.ok) throw new TutorCallError(res.code);
      this.sessionId = res.data.session.sessionId;
      this.seconds = res.data.session.seconds;
      if (this.closed) {
        void endTutorSession(this.sessionId);
        throw new TutorCallError("connection");
      }
      const opened = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new TutorCallError("connection")), 15_000);
        dc.onopen = () => {
          clearTimeout(timer);
          resolve();
        };
        dc.onclose = () => {
          clearTimeout(timer);
          reject(new TutorCallError("connection"));
        };
      });
      await pc.setRemoteDescription({ type: "answer", sdp: res.data.session.sdp });
      await opened;
      if (this.closed) throw new TutorCallError("connection");
    } catch (error) {
      this.close();
      throw error instanceof TutorCallError ? error : new TutorCallError("connection");
    }

    dc.onclose = () => this.drop();
    pc.onconnectionstatechange = () => {
      if (this.dropTimer) clearTimeout(this.dropTimer);
      if (pc.connectionState === "failed" || pc.connectionState === "closed") this.drop();
      if (pc.connectionState === "disconnected") this.dropTimer = setTimeout(() => this.drop(), 6_000);
    };
  }

  private drop() {
    if (!this.closed) this.handlers.dropped();
  }

  async resumePlayback() {
    if (!this.audio?.srcObject) return;
    try {
      await this.audio.play();
      this.handlers.playbackBlocked(false);
    } catch {
      if (!this.closed) this.handlers.playbackBlocked(true);
    }
  }

  private receive(data: unknown) {
    if (this.closed || typeof data !== "string") return;
    let event: RtEvent;
    try {
      event = JSON.parse(data) as RtEvent;
    } catch {
      return;
    }
    if (event.type === "response.done") {
      const side = sideTopic(event);
      if (side?.ref) {
        const pending = this.sides.get(side.ref);
        if (pending) {
          clearTimeout(pending.timer);
          this.sides.delete(side.ref);
          const status = (event.response as { status?: string }).status;
          pending.resolve(status === "completed" ? responseText(event).trim() || null : null);
        }
      }
    }
    this.handlers.event(event);
  }

  private send(event: RtEvent): boolean {
    if (this.closed || this.dc?.readyState !== "open") return false;
    this.dc.send(JSON.stringify(event));
    return true;
  }

  greet() {
    this.system(GREETING_REQUEST);
    this.send(REPLY);
  }

  private system(text: string) {
    this.send({ type: "conversation.item.create", item: { type: "message", role: "system", content: [{ type: "input_text", text }] } });
  }

  setMic(on: boolean) {
    this.mic?.getAudioTracks().forEach((t) => (t.enabled = on));
  }

  interrupt(responding: string | null, playing: boolean) {
    if (responding !== null) this.send({ type: "response.cancel" });
    if (playing) this.send({ type: "output_audio_buffer.clear" });
  }

  command(word: Command, line: string | null = null) {
    this.system(commandText(word, line, tutorPronouns(this.setup).learnerSelf));
    this.send(REPLY);
  }

  /** Returns the id the caption can use. */
  say(text: string): string {
    const id = `typed_${(this.seq += 1)}`;
    this.send({
      type: "conversation.item.create",
      item: { id, type: "message", role: "user", content: [{ type: "input_text", text }] },
    });
    this.send(REPLY);
    return id;
  }

  pushStart(responding: string | null, playing: boolean) {
    if (this.pushTail) this.commitPush();
    this.interrupt(responding, playing);
    this.send({ type: "input_audio_buffer.clear" });
    this.setMic(true);
  }

  pushEnd(heldMs: number): boolean {
    if (heldMs < 400) {
      this.setMic(false);
      this.send({ type: "input_audio_buffer.clear" });
      return false;
    }
    this.pushTail = setTimeout(() => this.commitPush(), PUSH_TAIL_MS);
    return true;
  }

  private commitPush() {
    if (this.pushTail) clearTimeout(this.pushTail);
    this.pushTail = null;
    this.setMic(false);
    this.send({ type: "input_audio_buffer.commit" });
    this.send(REPLY);
  }

  /** A silent text answer from the same session, kept out of the conversation. */
  aside(topic: "translate" | "recap", instructions: string, input: string | null, timeoutMs: number, tool?: object) {
    return new Promise<string | null>((resolve) => {
      const ref = `${topic}_${(this.seq += 1)}`;
      const sent = this.send({
        type: "response.create",
        response: {
          conversation: "none",
          metadata: { topic, ref },
          output_modalities: ["text"],
          max_output_tokens: SIDE_TOKENS[topic],
          instructions,
          ...(tool ? { tools: [tool], tool_choice: "required" } : {}),
          ...(input === null
            ? {}
            : { input: [{ type: "message", role: "user", content: [{ type: "input_text", text: input }] }] }),
        },
      });
      if (!sent) return resolve(null);
      const timer = setTimeout(() => {
        this.sides.delete(ref);
        resolve(null);
      }, timeoutMs);
      this.sides.set(ref, { resolve, timer });
    });
  }

  translate(text: string, modeled = false) {
    return this.aside("translate", translateInstructions(this.setup, modeled), `<text>${text.slice(0, 600)}</text>`, 10_000).then(
      (en) => en?.replace(/<\/?text>/g, "").trim() || null,
    );
  }

  silence() {
    if (this.pushTail) clearTimeout(this.pushTail);
    this.pushTail = null;
    this.mic?.getTracks().forEach((t) => t.stop());
    if (this.audio) this.audio.muted = true;
  }

  get isClosed() {
    return this.closed;
  }

  remoteStream(): MediaStream | null {
    const src = this.audio?.srcObject;
    return src instanceof MediaStream ? src : null;
  }

  localStream(): MediaStream | null {
    return this.mic;
  }

  /** Stops the microphone and audio, closes the connection and asks the server to hang up. */
  close(): Promise<{ usedSeconds: number } | null> {
    if (this.closed) return Promise.resolve(null);
    this.closed = true;
    if (this.dropTimer) clearTimeout(this.dropTimer);
    if (this.pushTail) clearTimeout(this.pushTail);
    for (const side of this.sides.values()) {
      clearTimeout(side.timer);
      side.resolve(null);
    }
    this.sides.clear();
    this.mic?.getTracks().forEach((t) => t.stop());
    if (this.audio) {
      this.audio.pause();
      this.audio.srcObject = null;
      this.audio.remove();
    }
    const ended = this.sessionId
      ? endTutorSession(this.sessionId).then((r) => (r.ok ? r.data : null))
      : Promise.resolve(null);
    const disconnect = () => {
      try {
        this.dc?.close();
        this.pc?.close();
      } catch {
        /* Already closed. */
      }
    };
    if (this.sessionId && this.pc?.connectionState === "connected") {
      // The provider ends a connected call at once but is slow once the browser has left.
      const timer = setTimeout(disconnect, HANGUP_GRACE_MS);
      void ended.then(() => {
        clearTimeout(timer);
        disconnect();
      });
    } else {
      disconnect();
    }
    return ended;
  }
}

/** Gives the browser a moment to gather network candidates. */
function waitForIce(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", check);
      resolve();
    };
    const check = () => pc.iceGatheringState === "complete" && done();
    const timer = setTimeout(done, 1_000);
    pc.addEventListener("icegatheringstatechange", check);
  });
}
