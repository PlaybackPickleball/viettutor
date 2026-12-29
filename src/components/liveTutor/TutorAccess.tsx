"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useOnShow } from "@/hooks/useOnShow";
import { endTutorSession, fetchTutorStatus, tutorRequest } from "@/lib/liveTutor/client";
import { minutesLabel, type Allowance } from "@/lib/liveTutor/protocol";
import { TutorNotice } from "./TutorNotice";

export type Status = Awaited<ReturnType<typeof fetchTutorStatus>>;

export function useTutorStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  const refresh = useCallback(async () => setStatus(await fetchTutorStatus()), []);
  useOnShow(() => void refresh());
  return { status, refresh };
}

export function readyAllowance(status: Status | null): Allowance | null {
  return status?.available && status.authorized ? status.allowance : null;
}

/** Shows the remaining time, the pilot code form, or why the tutor can’t be used. */
export function TutorAccess({ status, refresh }: { status: Status | null; refresh: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!status) return <p className="ami-card px-4 py-3 text-sm text-ink/75">Checking your practice time…</p>;

  if (!status.available) {
    const retry = status.reason === "network" || status.reason === "unavailable";
    return (
      <TutorNotice code={status.reason}>
        {retry ? (
          <button type="button" className="teacher-btn-secondary" onClick={() => void refresh()}>
            Try again
          </button>
        ) : null}
      </TutorNotice>
    );
  }

  if (!status.authorized) {
    const submit = async (event: FormEvent) => {
      event.preventDefault();
      setBusy(true);
      setProblem(null);
      const res = await tutorRequest("access", { body: { code: code.trim() } });
      setBusy(false);
      if (res.ok) {
        setCode("");
        await refresh();
        return;
      }
      setProblem(
        res.code === "invalid_invite" || res.code === "invalid"
          ? "That code didn’t work. Check it and try again."
          : res.code === "rate_limited"
            ? "Too many tries. Wait a few minutes and try again."
            : "We couldn’t check that code. Check your connection and try again.",
      );
    };
    return (
      <form className="ami-card px-4 py-4" onSubmit={submit}>
        <span className="pill-coral">Pilot</span>
        <h2 className="mt-2 font-display text-base text-ink">Enter your pilot code</h2>
        <p className="mt-1 text-sm text-ink/75">
          Pilot learners get {minutesLabel(status.dailySeconds)} of live conversation a day.
        </p>
        <label className="mt-3 block text-sm font-semibold text-ink" htmlFor="tutor-code">
          Pilot code
        </label>
        <input
          id="tutor-code"
          className="field mt-1"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={128}
        />
        {problem ? (
          <p className="mt-2 text-sm text-coral-ink" role="alert">
            {problem}
          </p>
        ) : null}
        <button type="submit" className="teacher-btn-primary mt-3 w-full" disabled={busy || !code.trim()}>
          {busy ? "Checking…" : "Unlock the tutor"}
        </button>
      </form>
    );
  }

  const a = status.allowance;
  return (
    <div className="space-y-3">
      <section className="ami-card px-4 py-3" aria-label="Practice time">
        <p className="mb-2 flex items-baseline justify-between gap-3 text-sm text-ink">
          <span className="font-semibold">{minutesLabel(a.remainingSeconds)} left today</span>
          <span className="text-ink/75">of {minutesLabel(a.dailySeconds)}</span>
        </p>
        <ProgressBar value={a.remainingSeconds} total={a.dailySeconds} />
      </section>
      {a.blocked === "active_session" && a.activeSessionId ? (
        <TutorNotice code="active_session">
          <button
            type="button"
            className="teacher-btn-secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await endTutorSession(a.activeSessionId!);
              await refresh();
              setBusy(false);
            }}
          >
            {busy ? "Ending…" : "End the other conversation"}
          </button>
        </TutorNotice>
      ) : a.blocked ? (
        <TutorNotice code={a.blocked} />
      ) : null}
    </div>
  );
}
