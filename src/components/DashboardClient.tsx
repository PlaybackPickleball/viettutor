"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { browserStore } from "@/lib/experience/store";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";
import {
  needsHomePathChooser,
  resolveHomePrimary,
  type HomePrimaryTarget,
} from "@/lib/experience/resume";
import { setInboxPathChoice, inboxReviewDue } from "@/lib/familyInbox/progress";
import {
  assembleDailyJourney,
  journeyHomeStats,
  type DailyJourneyPlan,
} from "@/lib/journey";
import { masteryDueCount, pullMasteryFromServer } from "@/lib/vocabulary/mastery";

type HomeStats = {
  streakDays: number;
  xp: number;
  minutesToday: number;
  reviewDueHint: number;
};

export function DashboardClient() {
  const [primary, setPrimary] = useState<HomePrimaryTarget | null>(null);
  const [stats, setStats] = useState<HomeStats | null>(null);
  const [daily, setDaily] = useState<DailyJourneyPlan | null>(null);
  const [vocabDue, setVocabDue] = useState(0);
  const [showChooser, setShowChooser] = useState(false);
  const [inboxDue, setInboxDue] = useState<{ missionId: string; titleEn: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  usePracticeClock(true);

  useEffect(() => {
    void pullMasteryFromServer().then(() => setVocabDue(masteryDueCount()));
    const refresh = () => {
      try {
        const store = browserStore();
        setShowChooser(needsHomePathChooser(store));
        setPrimary(resolveHomePrimary(store));
        setStats(journeyHomeStats());
        setDaily(assembleDailyJourney());
        setVocabDue(masteryDueCount());
        setInboxDue(inboxReviewDue());
        setLoadError(null);
      } catch {
        setLoadError("Couldn’t refresh Home. Your progress is still on this device.");
      }
    };
    refresh();
    const id = window.setInterval(refresh, 12_000);
    return () => window.clearInterval(id);
  }, []);

  function choosePath(choice: "heritage" | "brand_new") {
    try {
      const store = browserStore();
      setInboxPathChoice(store, choice);
      setShowChooser(false);
      setPrimary(resolveHomePrimary(store));
      setInboxDue(inboxReviewDue());
    } catch {
      setLoadError("Couldn’t save your path choice. Progress on this device is safe — retry.");
    }
  }

  if (loadError && !primary) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark size="lg" href={undefined} />
        <p className="mt-10 text-ink/60" role="alert">
          {loadError}
        </p>
        <button
          type="button"
          className="teacher-btn-primary mt-4 w-full"
          onClick={() => {
            try {
              setPrimary(resolveHomePrimary(browserStore()));
              setStats(journeyHomeStats());
              setDaily(assembleDailyJourney());
              setLoadError(null);
            } catch {
              /* keep error */
            }
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!primary || !stats || !daily) {
    return (
      <div className="studio-shell scene-wash" role="status" aria-live="polite">
        <BrandMark size="lg" href={undefined} />
        <p className="mt-10 text-ink/50">Loading your place…</p>
      </div>
    );
  }

  const reviewDue = stats.reviewDueHint + vocabDue;
  const journeyBlocks = collapseDuplicateJourneyBlocks(daily);

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="relative -mx-5 -mt-6 min-h-[10rem] overflow-hidden px-5 pb-4 pt-6">
        <Image
          src="/home/home-hero-pagoda.jpg"
          alt=""
          fill
          priority
          className="pointer-events-none object-cover object-[center_30%] opacity-[0.42]"
          sizes="(max-width: 512px) 100vw, 512px"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f8f1e7]/40 via-[#f8f1e7]/70 to-[#f8f1e7]" />
        <div className="relative z-[1]">
          <div className="flex items-start justify-between gap-3">
            <BrandMark size="lg" href={undefined} />
            {ENGLISH_COURSE_ENABLED ? (
              <Link
                href="/welcome"
                className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-ink/70 ring-1 ring-[#e8d9c8] transition hover:bg-paper"
                aria-label="Switch course"
              >
                Switch course
                <span className="mt-0.5 block text-[10px] font-normal text-ink/45" lang="vi">
                  Đổi khóa học
                </span>
              </Link>
            ) : null}
          </div>
          <p className="mt-6 font-display text-3xl text-ink">ẤMi Viet</p>
          <p className="mt-1 text-ink/55">Southern Vietnamese · cream & coral</p>
        </div>
      </header>

      {showChooser ? (
        <section className="ami-card relative mt-2 overflow-hidden px-4 py-5" aria-labelledby="path-chooser">
          <p className="quiet-label" id="path-chooser">
            First visit
          </p>
          <p className="mt-1 font-display text-2xl text-ink">How do you know Vietnamese?</p>
          <p className="mt-2 text-sm text-ink/60">
            Adults who understand family chat but freeze on reading — start with messages. Brand-new
            readers start with letters. Café is a quick optional preview.
          </p>
          <button
            type="button"
            className="teacher-btn-primary mt-5 w-full text-left"
            onClick={() => choosePath("heritage")}
          >
            <span className="block font-display text-lg">I understand some Vietnamese</span>
            <span className="mt-1 block text-sm font-normal text-paper/85">
              Try a family message · Tin nhắn gia đình
            </span>
          </button>
          <button
            type="button"
            className="teacher-btn-secondary mt-3 w-full text-left"
            onClick={() => choosePath("brand_new")}
          >
            <span className="block font-display text-lg text-ink">I’m brand new</span>
            <span className="mt-1 block text-sm font-normal text-ink/55">Start Alphabet · letters first</span>
          </button>
          <Link
            href="/learn/u1-l01"
            className="mt-4 block text-center text-sm font-medium text-coral underline"
          >
            Optional · Saigon café Xin chào preview
          </Link>
        </section>
      ) : (
        <section className="ami-card relative mt-2 overflow-hidden px-4 py-5" aria-labelledby="continue-heading">
          <p className="quiet-label" id="continue-heading">
            {primary.courseLabel}
          </p>
          <p className="mt-1 font-display text-2xl text-ink">{primary.lessonTitle}</p>
          <p className="mt-1 text-sm text-ink/65">
            {primary.progressLabel}
            {primary.durationMin > 0 ? (
              <span className="text-ink/45"> · ~{primary.durationMin} min</span>
            ) : null}
          </p>
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-sm text-ink/55">
              <span>{primary.ctaKind === "resume" ? "In progress" : "Ready"}</span>
              <span>{primary.progressPct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-coral transition-all"
                style={{ width: `${primary.progressPct}%` }}
              />
            </div>
          </div>
          <Link href={primary.href} className="teacher-btn-primary mt-5 w-full sm:w-auto">
            <PlayIcon />
            {primary.ctaLabel}
          </Link>
          {primary.track === "family_inbox" ? (
            <p className="mt-3 text-xs text-ink/45">
              Brand-new to letters?{" "}
              <Link href="/alphabet" className="font-medium text-ink/70 underline">
                Start Alphabet
              </Link>
              {" · "}
              <Link href="/learn/u1-l01" className="font-medium text-ink/70 underline">
                Café preview
              </Link>
            </p>
          ) : primary.track !== "alphabet" ? (
            <p className="mt-3 text-xs text-ink/45">
              Family messages:{" "}
              <Link href="/family-inbox" className="font-medium text-ink/70 underline">
                Tin nhắn gia đình
              </Link>
              {" · "}
              <Link href="/alphabet" className="font-medium text-ink/70 underline">
                Alphabet
              </Link>
            </p>
          ) : (
            <p className="mt-3 text-xs text-ink/45">
              Ready for family chat?{" "}
              <Link href="/family-inbox" className="font-medium text-ink/70 underline">
                Family Inbox
              </Link>
            </p>
          )}
        </section>
      )}

      <Link
        href="/translate"
        className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-soft/90 px-4 py-3 ring-1 ring-[#e8d9c8] transition hover:bg-paper"
        aria-label="Quick Translate — open input"
      >
        <span>
          <span className="block text-sm font-medium text-ink">Quick Translate</span>
          <span className="mt-0.5 block text-[11px] text-ink/50">EN ↔ VI · type or paste</span>
        </span>
        <span className="shrink-0 text-coral" aria-hidden>
          →
        </span>
      </Link>

      {reviewDue > 0 || inboxDue.length > 0 ? (
        <section className="ami-card mt-4 px-4 py-4" aria-labelledby="review-heading">
          <p className="quiet-label" id="review-heading">
            Review due
          </p>
          <p className="mt-1 font-display text-xl text-ink">
            {reviewDue + inboxDue.length} item{reviewDue + inboxDue.length === 1 ? "" : "s"} waiting
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {inboxDue.map((d) => (
              <Link
                key={d.missionId}
                href={`/family-inbox/m/${d.missionId}`}
                className="teacher-btn-secondary flex-1 text-center"
              >
                Inbox · {d.titleEn}
              </Link>
            ))}
            {vocabDue > 0 ? (
              <Link href="/vocab/pack/review" className="teacher-btn-secondary flex-1 text-center">
                Vocabulary · {vocabDue}
              </Link>
            ) : null}
            {stats.reviewDueHint > 0 ? (
              <Link href="/danh-van/review" className="teacher-btn-secondary flex-1 text-center">
                Đánh Vần skills · {stats.reviewDueHint}
              </Link>
            ) : null}
          </div>
        </section>
      ) : (
        <p className="mt-4 text-center text-sm text-ink/45">
          Practice is clear — nothing due for spaced review right now.
        </p>
      )}

      {journeyBlocks.length > 0 ? (
        <section className="ami-card mt-6 px-4 py-5" aria-labelledby="daily-journey-heading">
          <p className="quiet-label" id="daily-journey-heading">
            Daily Journey · ~{journeyBlocks.reduce((n, b) => n + b.durationMin, 0)} min
          </p>
          <p className="mt-1 font-display text-xl text-ink">One clear next step</p>
          {journeyBlocks.length === 1 ? (
            <p className="mt-1 text-sm text-ink/55">{journeyBlocks[0]!.blurb}</p>
          ) : (
            <ol className="mt-4 space-y-2">
              {journeyBlocks.map((block) => (
                <li key={block.phase}>
                  <Link
                    href={block.href}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-soft px-3 py-2.5 text-sm transition hover:bg-paper"
                  >
                    <span>
                      <span className="font-medium text-ink">{block.titleEn}</span>
                      <span className="mt-0.5 block text-[11px] text-ink/45">{block.blurb}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-coral">~{block.durationMin}m</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          <Link
            href={journeyBlocks[0]?.href ?? primary.href}
            className="teacher-btn-primary mt-4 w-full text-center"
          >
            {journeyBlocks.length === 1 ? primary.ctaLabel : "Start Daily Journey"}
          </Link>
        </section>
      ) : null}

      <section className="mt-6 ami-card px-4 py-4">
        <p className="quiet-label">Path</p>
        <p className="mt-1 font-display text-lg text-ink">Full curriculum</p>
        <p className="mt-1 text-sm text-ink/55">
          Guided course on Learn · Đánh Vần · Build syllables as its own world.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link href="/learn" className="teacher-btn-secondary flex-1 text-center">
            Open Learn
          </Link>
          <Link href="/danh-van" className="teacher-btn-secondary flex-1 text-center">
            Đánh Vần · Build syllables
          </Link>
        </div>
      </section>

      <section className="border-t border-[#e0d0bc] pt-6 text-sm text-ink/45">
        <p>Streak, XP, and settings live on Profile.</p>
        <p className="mt-3">
          <Link href="/profile" className="font-medium text-ink underline">
            Profile & settings
          </Link>
        </p>
      </section>
    </div>
  );
}

/** If Warm up / Learn / Speak all share one href, keep a single primary action. */
function collapseDuplicateJourneyBlocks(daily: DailyJourneyPlan): DailyJourneyPlan["blocks"] {
  const hrefs = new Set(daily.blocks.map((b) => b.href));
  if (hrefs.size === 1) {
    const only = daily.blocks[0]!;
    return [
      {
        ...only,
        phase: "learn",
        titleEn: only.titleEn.replace(/^Warm up · /, "Learn · "),
        blurb: "Your next lesson — one place to continue.",
      },
    ];
  }
  // Drop speak/warmup when they duplicate the learn destination.
  const learnHref = daily.blocks.find((b) => b.phase === "learn")?.href;
  return daily.blocks.filter((b) => {
    if ((b.phase === "warmup" || b.phase === "speak") && learnHref && b.href === learnHref) {
      return false;
    }
    return true;
  });
}

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13l11-6.5L8 5.5Z" />
    </svg>
  );
}
