import type { ReactNode } from "react";

const COPY: Record<string, { title: string; body: string }> = {
  disabled: {
    title: "The live tutor isn’t open yet",
    body: "We’re trying it with a small group first. Your lessons and review are ready in the meantime.",
  },
  missing_key: {
    title: "The live tutor isn’t available right now",
    body: "The tutor’s voice service hasn’t been set up. Please check back later.",
  },
  unavailable: {
    title: "The live tutor is taking a break",
    body: "Something on our side isn’t responding. Please try again in a few minutes.",
  },
  network: {
    title: "You’re offline",
    body: "We couldn’t reach the tutor. Check your connection and try again.",
  },
  connection: {
    title: "The call didn’t connect",
    body: "Your network may be blocking voice calls. Try again, or switch between Wi-Fi and mobile data.",
  },
  unsupported: {
    title: "This browser can’t start a voice call",
    body: "Try the latest Safari or Chrome.",
  },
  provider_rejected: {
    title: "The tutor couldn’t join this call",
    body: "The voice service turned down the request. This didn’t use your practice time.",
  },
  provider_unavailable: {
    title: "The tutor couldn’t join this call",
    body: "The voice service isn’t answering. Please try again in a moment.",
  },
  learner_quota: {
    title: "You’ve used today’s practice time",
    body: "Your live conversation time comes back tomorrow. You can review your saved words in the meantime.",
  },
  budget: {
    title: "The tutor is resting for now",
    body: "The pilot has reached its current limit. Please come back later.",
  },
  busy: {
    title: "The tutor is busy",
    body: "Other learners are talking with the tutor. Try again in a few minutes.",
  },
  active_session: {
    title: "You already have a conversation open",
    body: "End the other conversation before starting a new one.",
  },
  rate_limited: {
    title: "Too many tries",
    body: "Wait a few minutes, then try again.",
  },
  unauthorized: {
    title: "Enter your pilot code again",
    body: "Your access on this device has ended.",
  },
  mic: {
    title: "The tutor can’t hear your microphone",
    body: "Allow the microphone in your browser settings and try again, or type your replies and listen to the tutor.",
  },
};

export function noticeCopy(code: string) {
  return COPY[code] ?? COPY.unavailable!;
}

export function TutorNotice({ code, children }: { code: string; children?: ReactNode }) {
  const copy = noticeCopy(code);
  return (
    <section className="ami-card px-4 py-4" role="alert" data-tutor-notice={code}>
      <h2 className="font-display text-base text-ink">{copy.title}</h2>
      <p className="mt-1 text-sm text-ink/75">{copy.body}</p>
      {children ? <div className="mt-3 grid gap-2">{children}</div> : null}
    </section>
  );
}
