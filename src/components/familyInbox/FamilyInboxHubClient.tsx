"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { listInboxMissions } from "@/lib/familyInbox/missions";
import {
  inboxOverall,
  inboxReviewDue,
  loadFamilyInbox,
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
        <LessonHeader backHref="/learn" backLabel="Learn" title="Family Inbox" titleVi="Tin nhắn gia đình" />
        <p className="text-ink/75">Loading messages…</p>
      </div>
    );
  }

  const prog = inboxOverall(state);
  const cont = resolveInboxContinue(state);
  const due = inboxReviewDue(state);
  const missions = listInboxMissions();

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <LessonHeader backHref="/learn" backLabel="Learn" title="Family Inbox" titleVi="Tin nhắn gia đình" />
      <p className="text-ink/80">
        Read a message from a Vietnamese family, hear it, and write back. The family is made up, and nothing
        is really sent.
      </p>
      <p className="mt-3 text-sm text-ink/80">
        {prog.completed} of {prog.total} messages answered · about 2 min each
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
          style={{ width: `${prog.pct}%` }}
        />
      </div>

      {due.length > 0 ? (
        <Link href="/danh-van/review" className="text-link mt-3 self-start">
          {due.length} message{due.length === 1 ? "" : "s"} ready to review
        </Link>
      ) : null}

      <ol className="mt-5 space-y-3">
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
                  {done ? "Read again" : "Open"}
                </Link>
              ) : (
                <p className="mt-2 text-xs text-ink/75">Finish the previous message first.</p>
              )}
            </li>
          );
        })}
      </ol>

      <LessonAction>
        <Link href={cont.href} className="teacher-btn-primary w-full text-center">
          {cont.ctaKind === "resume" ? "Continue" : prog.completed === prog.total ? "Read again" : "Open"}:{" "}
          {cont.titleEn}
        </Link>
      </LessonAction>
    </div>
  );
}
