"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { useOnShow } from "@/hooks/useOnShow";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";
import {
  chooseTrack,
  needsHomePathChooser,
  resolveHomePrimary,
  type HomePrimaryTarget,
  type ViTrack,
} from "@/lib/experience/resume";
import { browserStore } from "@/lib/experience/store";
import { reviewCount } from "@/lib/review/queue";
import { pullMasteryFromServer } from "@/lib/vocabulary/mastery";

type HomeState = { primary: HomePrimaryTarget; chooser: boolean; due: number };

function readHome(): HomeState {
  const store = browserStore();
  return { primary: resolveHomePrimary(store), chooser: needsHomePathChooser(store), due: reviewCount() };
}

export function DashboardClient() {
  const [home, setHome] = useState<HomeState | null>(null);
  const [changing, setChanging] = useState(false);
  const [failed, setFailed] = useState(false);
  usePracticeClock(true);

  function refresh() {
    try {
      setHome(readHome());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  useOnShow(() => {
    refresh();
    void pullMasteryFromServer().then(refresh);
  });

  function choose(track: ViTrack) {
    try {
      chooseTrack(browserStore(), track);
      setChanging(false);
      refresh();
    } catch {
      setFailed(true);
    }
  }

  const choosing = Boolean(home && (home.chooser || changing));

  return (
    <div className="studio-shell scene-wash overflow-x-hidden">
      <div className="relative -mx-5 -mt-6 px-5 pt-6">
        <Image
          src="/home/home-hero-pagoda.jpg"
          alt=""
          fill
          priority
          className="pointer-events-none object-cover object-[center_30%] opacity-[0.35]"
          sizes="(max-width: 512px) 100vw, 512px"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f8f1e7]/50 via-[#f8f1e7]/75 to-[#f8f1e7]" />
        <div className="relative z-[1]">
          <AppHeader title="Home" titleVi="Trang chủ" />
        </div>
      </div>

      {failed ? (
        <div className="rounded-2xl bg-coral/10 px-4 py-3" role="alert">
          <p className="text-ink">We couldn’t load your place. Your progress is still on this device.</p>
          <button type="button" className="text-link" onClick={refresh}>
            Try again
          </button>
        </div>
      ) : null}

      {!home && !failed ? (
        <p className="text-ink/75" role="status">
          Loading your place…
        </p>
      ) : null}

      {home && choosing ? (
        <section className="ami-card px-4 py-5" aria-labelledby="path-chooser">
          <h2 className="font-display text-2xl text-ink" id="path-chooser">
            Where would you like to start?
          </h2>
          <button
            type="button"
            className="teacher-btn-secondary mt-4 w-full flex-col !items-start text-left"
            onClick={() => choose("alphabet")}
          >
            <span className="font-display text-lg">I’m brand new</span>
            <span className="text-sm font-normal text-ink/80">Start with the alphabet</span>
          </button>
          <button
            type="button"
            className="teacher-btn-secondary mt-3 w-full flex-col !items-start text-left"
            onClick={() => choose("family_inbox")}
          >
            <span className="font-display text-lg">I understand some Vietnamese</span>
            <span className="text-sm font-normal text-ink/80">Read and answer family messages</span>
          </button>
          {home.chooser ? null : (
            <button type="button" className="text-link mt-2" onClick={() => setChanging(false)}>
              Keep my current path
            </button>
          )}
        </section>
      ) : null}

      {home && !choosing ? (
        <>
          <section className="ami-card px-4 py-5" aria-labelledby="continue-heading">
            {home.primary.finishedNote ? (
              <p className="mb-2 text-sm text-ink/80">{home.primary.finishedNote}</p>
            ) : null}
            <p className="text-sm text-ink/75">{home.primary.courseLabel}</p>
            <h2 className="mt-1 font-display text-2xl text-ink" id="continue-heading">
              {home.primary.lessonTitle}
            </h2>
            <p className="mt-1 text-ink/80">
              {home.primary.stepNumber && home.primary.stepTotal
                ? `Step ${home.primary.stepNumber} of ${home.primary.stepTotal} · about ${home.primary.minutesLeft} min left`
                : `About ${home.primary.minutesLeft} min`}
            </p>
            <Link href={home.primary.href} className="teacher-btn-primary mt-4 w-full text-center" data-home-primary="">
              {home.primary.ctaKind === "resume" ? "Continue" : "Start"}
            </Link>
            <button type="button" className="text-link mt-1 w-full" onClick={() => setChanging(true)}>
              Change path
            </button>
          </section>

          {home.due > 0 ? (
            <Link href="/danh-van/review" className="teacher-btn-secondary mt-4 w-full text-center">
              Review {home.due} item{home.due === 1 ? "" : "s"}
            </Link>
          ) : (
            <p className="mt-4 text-center text-sm text-ink/75">Nothing to review right now.</p>
          )}
        </>
      ) : null}

      {home ? (
        <nav className="mt-4 grid grid-cols-2 gap-3" aria-label="Shortcuts">
          <Shortcut href="/family-inbox" title="Family Inbox" titleVi="Tin nhắn gia đình" />
          <Shortcut href="/sing" title="Karaoke" titleVi="Hát theo lời" />
        </nav>
      ) : null}

      {ENGLISH_COURSE_ENABLED ? (
        <Link href="/welcome" className="text-link mt-4">
          Switch course
        </Link>
      ) : null}
    </div>
  );
}

function Shortcut({ href, title, titleVi }: { href: string; title: string; titleVi: string }) {
  return (
    <Link href={href} className="flex min-h-11 flex-col justify-center rounded-2xl bg-soft px-4 py-3">
      <span className="font-medium text-ink">{title}</span>
      <span className="text-sm text-ink/75" lang="vi">
        {titleVi}
      </span>
    </Link>
  );
}
