import type { Page } from "@playwright/test";

type Fake = {
  micRequests: number;
  tracks: { enabled: boolean; stopped: boolean }[];
  sent: Record<string, unknown>[];
  peers: number;
  closed: number;
  emit: (event: Record<string, unknown>) => void;
  reply: (text: string) => void;
  learner: (text: string) => void;
  drop: () => void;
  autoReply: boolean;
};

declare global {
  interface Window {
    fakeTutor: Fake;
  }
}

/** Stands in for the microphone and the WebRTC connection to the voice provider. */
export async function installFakeCall(page: Page, opts: { denyMic?: boolean } = {}) {
  await page.addInitScript((deny) => {
    type Ev = Record<string, unknown> & { type: string };
    let seq = 0;
    let send_: (e: Record<string, unknown>) => void = () => undefined;
    let close_: () => void = () => undefined;
    const fake = {
      micRequests: 0,
      tracks: [] as { enabled: boolean; stopped: boolean }[],
      sent: [] as Ev[],
      peers: 0,
      closed: 0,
      emit: (e: Record<string, unknown>) => send_(e),
      reply: (text: string) => {
        const id = `t${(seq += 1)}`;
        send_({ type: "response.created", response: { id, conversation_id: "c" } });
        send_({ type: "output_audio_buffer.started", response_id: id });
        send_({ type: "response.output_audio_transcript.done", item_id: id, transcript: text });
        send_({ type: "response.done", response: { id, conversation_id: "c", status: "completed" } });
        send_({ type: "output_audio_buffer.stopped", response_id: id });
      },
      learner: (text: string) => {
        const id = `l${(seq += 1)}`;
        send_({ type: "input_audio_buffer.speech_started", item_id: id });
        send_({ type: "input_audio_buffer.speech_stopped", item_id: id });
        send_({ type: "input_audio_buffer.committed", item_id: id });
        send_({ type: "conversation.item.input_audio_transcription.completed", item_id: id, transcript: text });
      },
      drop: () => close_(),
      autoReply: true,
    };
    (window as unknown as { fakeTutor: typeof fake }).fakeTutor = fake;

    const media = {
      getUserMedia: async () => {
        fake.micRequests += 1;
        if (deny) throw new DOMException("denied", "NotAllowedError");
        const track = {
          enabled: true,
          stopped: false,
          stop() {
            this.stopped = true;
          },
          addEventListener() {},
        };
        fake.tracks.push(track);
        return { getTracks: () => [track], getAudioTracks: () => [track] };
      },
    };
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: media });

    const side = (r: { metadata: Record<string, string>; input: { content: { text: string }[] }[] }) => {
      const asked = r.input[0]!.content[0]!.text;
      let item: Record<string, unknown>;
      if (r.metadata.topic === "translate") {
        const text = asked.includes("uống") ? "Hi, what would you like to drink?" : "Okay, one iced milk coffee coming up.";
        item = { content: [{ text }] };
      } else {
        const line = asked.split("\n").findIndex((l) => l.includes("LEARNER:")) + 1;
        item = {
          type: "function_call",
          arguments: JSON.stringify({
            goal_reached: true,
            goal_line: line,
            corrections: [{ line, corrected_vietnamese: "một ly cà phê sữa đá", reason_in_english: "Drinks use the word ly." }],
            vocabulary: [
              { vietnamese: "cà phê sữa đá", english: "iced milk coffee" },
              { vietnamese: "sữa", english: "milk" },
              { vietnamese: "một ly", english: "one glass" },
            ],
          }),
        };
      }
      setTimeout(() => {
        const response = { id: `s${(seq += 1)}`, conversation_id: null, metadata: r.metadata };
        send_({ type: "response.created", response });
        send_({ type: "response.done", response: { ...response, status: "completed", output: [item] } });
      }, 50);
    };

    class Channel {
      readyState = "connecting";
      onopen: (() => void) | null = null;
      onclose: (() => void) | null = null;
      onmessage: ((m: { data: string }) => void) | null = null;
      send(data: string) {
        const e = JSON.parse(data) as Ev;
        fake.sent.push(e);
        if (e.type !== "response.create") return;
        const r = e.response as
          | { conversation?: string; metadata: Record<string, string>; input: { content: { text: string }[] }[] }
          | undefined;
        if (r?.conversation === "none") return side(r);
        if (fake.autoReply) setTimeout(() => fake.reply("Chào em, em uống gì?"), 50);
      }
      close() {
        this.readyState = "closed";
      }
    }

    class Peer {
      iceGatheringState = "complete";
      connectionState = "new";
      localDescription: { sdp: string } | null = null;
      ontrack = null;
      onconnectionstatechange = null;
      channel = new Channel();
      constructor() {
        fake.peers += 1;
        send_ = (e) => this.channel.onmessage?.({ data: JSON.stringify(e) });
        close_ = () => this.channel.onclose?.();
      }
      addTrack() {}
      addTransceiver() {}
      createDataChannel() {
        return this.channel;
      }
      async createOffer() {
        return { type: "offer", sdp: "v=0\r\nm=audio 9\r\n" };
      }
      async setLocalDescription(d: { sdp: string }) {
        this.localDescription = d;
      }
      async setRemoteDescription() {
        setTimeout(() => {
          this.channel.readyState = "open";
          this.channel.onopen?.();
        }, 20);
      }
      addEventListener() {}
      removeEventListener() {}
      close() {
        fake.closed += 1;
        this.connectionState = "closed";
      }
    }
    Object.defineProperty(window, "RTCPeerConnection", { configurable: true, writable: true, value: Peer });
  }, Boolean(opts.denyMic));
}

export type TutorMock = {
  authorized: boolean;
  remaining: number;
  seconds: number;
  status: Record<string, unknown> | null;
  startError: string | null;
  blocked: string | null;
  starts: Record<string, unknown>[];
  ends: string[];
};

/** Replaces every live tutor API call, so browser tests never start a paid session. */
export async function mockTutorApi(page: Page, init: Partial<TutorMock> = {}): Promise<TutorMock> {
  const mock: TutorMock = {
    authorized: true,
    remaining: 180,
    seconds: 180,
    status: null,
    startError: null,
    blocked: null,
    starts: [],
    ends: [],
    ...init,
  };
  await page.route("**/api/live-tutor/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/live-tutor/", "");
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    if (path === "status") {
      const status =
        mock.status ??
        (mock.authorized
          ? {
              available: true,
              authorized: true,
              allowance: {
                dailySeconds: 180,
                remainingSeconds: mock.remaining,
                nextSessionSeconds: mock.blocked ? 0 : Math.min(mock.remaining, mock.seconds),
                blocked: mock.blocked,
                activeSessionId: mock.blocked === "active_session" ? "other" : null,
              },
            }
          : { available: true, authorized: false, dailySeconds: 180 });
      return route.fulfill({ json: { ok: true, status } });
    }
    if (path === "access") {
      if (route.request().method() === "DELETE") {
        mock.authorized = false;
        return route.fulfill({ json: { ok: true } });
      }
      if (body.code !== "pilot-test-code") return route.fulfill({ status: 401, json: { ok: false, code: "invalid_invite" } });
      mock.authorized = true;
      return route.fulfill({ json: { ok: true } });
    }
    if (path === "session") {
      mock.starts.push(body);
      if (mock.startError) return route.fulfill({ status: 502, json: { ok: false, code: mock.startError } });
      return route.fulfill({ json: { ok: true, session: { sessionId: "s1", sdp: "v=0\r\n", seconds: mock.seconds } } });
    }
    if (path === "session/end") {
      mock.ends.push(String(body.sessionId));
      if (mock.blocked === "active_session") mock.blocked = null;
      return route.fulfill({ json: { ok: true, usedSeconds: 5 } });
    }
    return route.fulfill({ status: 404, json: { ok: false, code: "invalid" } });
  });
  return mock;
}

export const sentTypes = (page: Page) => page.evaluate(() => window.fakeTutor.sent.map((e) => e.type as string));
