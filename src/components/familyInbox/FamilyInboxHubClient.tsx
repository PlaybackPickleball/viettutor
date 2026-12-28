"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { Icon } from "@/components/ui/Icon";
import { LinkRow, RowList, TextRow } from "@/components/ui/ListRow";
import { ProgressBar } from "@/components/ui/ProgressBar";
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
      <div className="studio-shell" role="status">
        <LessonHeader backHref="/learn" backLabel="Learn" title="Family Inbox" titleVi="Tin nhắn gia đình" />
        <p className="text-ink/75">Loading messages…</p>
      </div>
    );
  }

  const prog = inboxOverall(state);
  const cont = resolveInboxContinue(state);
  const due = inboxReviewDue(state);
  const missions = listInboxMissions();
  const allDone = prog.completed === prog.total;
  const featured = missions.find((m) => m.id === cont.missionId) ?? missions[0]!;

  return (
    <div className="studio-shell animate-riseIn overflow-x-clip">
      <LessonHeader backHref="/learn" backLabel="Learn" title="Family Inbox" titleVi="Tin nhắn gia đình" />
      <p className="text-ink/80">Read a message, hear it, and write back in everyday Vietnamese.</p>

      <section className="ami-card mt-4 !border-coral/25 px-4 py-4" aria-label="Next message">
        <div className="flex items-center justify-between gap-3">
          <span className="pill-coral">
            {allDone ? "Read again" : cont.ctaKind === "resume" ? "In progress" : "New message"}
          </span>
          <span className="pill">Practice</span>
        </div>
        <h2 className="mt-3 font-display text-lg text-ink">
          {featured.fromName} · {featured.titleEn}
        </h2>
        <p className="mt-0.5 text-ink/80" lang="vi">
          {featured.incoming.written}
        </p>
        <Link href={cont.href} className="teacher-btn-primary mt-4 w-full">
          <Icon name="mail" size={20} />
          {cont.ctaKind === "resume" ? "Continue" : "Open message"}
        </Link>
      </section>

      <p className="mt-5 text-sm text-ink/80">
        {prog.completed} of {prog.total} messages answered · about 2 min each
      </p>
      <ProgressBar value={prog.completed} total={prog.total} className="mt-2" />
      {due.length > 0 ? (
        <Link href="/danh-van/review" className="text-link mt-2 self-start">
          {due.length} message{due.length === 1 ? "" : "s"} ready to review
        </Link>
      ) : null}

      <h2 className="mt-5 font-display text-base text-ink">Other messages</h2>
      <RowList className="mt-2">
        {missions.map((m, i) => {
          if (m === featured) return null;
          const done = Boolean(state.missions[m.id]?.completed);
          const open = done || i === 0 || Boolean(state.missions[missions[i - 1]!.id]?.completed);
          return open ? (
            <LinkRow
              key={m.id}
              href={`/family-inbox/m/${m.id}`}
              icon={done ? "check" : "mail"}
              title={m.titleEn}
              detail={done ? "Answered" : m.threadPreviewEn}
            />
          ) : (
            <TextRow
              key={m.id}
              icon="lock"
              title={m.titleEn}
              detail={`Answer “${missions[i - 1]!.titleEn}” first`}
            />
          );
        })}
      </RowList>
      <p className="mt-4 text-sm text-ink/75">The family is made up, and nothing is really sent.</p>
    </div>
  );
}
