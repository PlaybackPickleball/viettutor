"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { listInboxMissions } from "@/lib/familyInbox/missions";
import {
  inboxOverall,
  inboxReviewDue,
  loadFamilyInbox,
  markInboxReviewed,
  resolveInboxContinue,
  type FamilyInboxState,
} from "@/lib/familyInbox/progress";
import { browserStore } from "@/lib/experience/store";

export function FamilyInboxHubClient() {
  const [state, setState] = useState<FamilyInboxState | null>(null);

  useEffect(() => {
    setState(loadFamilyInbox(browserStore()));
  }, []);

  if (!state) {
    return (
      <div className="studio-shell scene-wash" role="status">
        <BrandMark />
        <p className="mt-10 text-ink/75">Loading inbox…</p>
      </div>
    );
  }

  const prog = inboxOverall(state);
  const cont = resolveInboxContinue(state);
  const due = inboxReviewDue(state);
  const missions = listInboxMissions();

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-6">
        <BrandMark />
        <p className="quiet-label mt-3">Main Vietnamese demo · heritage adults</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Tin nhắn gia đình</h1>
        <p className="mt-1 font-display text-xl text-ink/75">Family Inbox</p>
        <p className="mt-2 text-ink/75">
          Simulated chats with a fictional family · Hear → Decode → Reply · Southern first
        </p>
      </header>

      <section className="ami-card px-4 py-5">
        <p className="quiet-label">Continue</p>
        <p className="mt-1 font-display text-xl text-ink">{cont.titleEn}</p>
        <p className="mt-1 text-sm text-ink/75">
          {prog.completed}/{prog.total} messages · ~2 min each
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
            style={{ width: `${prog.pct}%` }}
          />
        </div>
        <Link href={cont.href} className="teacher-btn-primary mt-4 w-full text-center">
          {cont.ctaKind === "resume"
            ? "Resume"
            : cont.ctaKind === "start_next"
              ? "Next message"
              : "Try a family message"}
        </Link>
      </section>

      {due.length > 0 ? (
        <section className="ami-card mt-4 px-4 py-4" aria-labelledby="inbox-review">
          <p className="quiet-label" id="inbox-review">
            Review due
          </p>
          <ul className="mt-2 space-y-2">
            {due.map((d) => (
              <li key={d.missionId} className="flex items-center justify-between gap-2">
                <Link
                  href={`/family-inbox/m/${d.missionId}`}
                  className="font-medium text-ink underline"
                  onClick={() => {
                    markInboxReviewed(browserStore(), d.missionId);
                    setState(loadFamilyInbox(browserStore()));
                  }}
                >
                  {d.titleEn}
                </Link>
                <span className="text-xs text-coral-ink">Due</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ol className="mt-8 space-y-3">
        {missions.map((m, idx) => {
          const done = Boolean(state.missions[m.id]?.completed);
          const unlocked = idx === 0 || Boolean(state.missions[missions[idx - 1]!.id]?.completed);
          return (
            <li key={m.id} className="ami-card px-4 py-3">
              <p className="font-display text-lg text-ink">
                {m.order}. {m.titleEn}
              </p>
              <p className="text-xs text-ink/75" lang="vi">
                {m.titleVi} · {m.fromName}
              </p>
              <p className="mt-1 text-sm text-ink/75">{m.threadPreviewEn}</p>
              {unlocked || done ? (
                <Link
                  href={`/family-inbox/m/${m.id}`}
                  className="teacher-btn-secondary mt-3 w-full text-center text-sm"
                >
                  {done ? "Review message" : m.id === cont.missionId ? "Continue" : "Open"}
                </Link>
              ) : (
                <p className="mt-2 text-xs text-ink/75">Finish the previous message first.</p>
              )}
            </li>
          );
        })}
      </ol>

      <section className="mt-8 border-t border-[#e0d0bc] pt-6 space-y-3">
        <p className="quiet-label">Other paths</p>
        <Link href="/alphabet" className="teacher-btn-secondary w-full text-center block">
          Brand new? Start Alphabet
        </Link>
        <Link href="/learn/u1-l01" className="block text-center text-sm font-medium text-coral-ink underline">
          Optional · Saigon café Xin chào preview
        </Link>
        <p className="text-xs text-ink/75">
          No real texts, contacts, or outbound messages. Messages are not gated behind alphabet.
        </p>
      </section>
    </div>
  );
}
