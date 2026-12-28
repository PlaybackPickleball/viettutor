"use client";

import Link from "next/link";
import { useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LinkRow, RowList } from "@/components/ui/ListRow";
import { ProgressBar } from "@/components/ui/ProgressBar";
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
import { loadAdventureMap, mapPositions, type Chapter } from "@/lib/learn/adventureMap";
import { reviewCount } from "@/lib/review/queue";
import { pullMasteryFromServer } from "@/lib/vocabulary/mastery";

type HomeState = {
  primary: HomePrimaryTarget;
  /** The chapter this lesson belongs to. Null when it is not on the journey map. */
  chapter: Chapter | null;
  chooser: boolean;
  due: number;
};

function readHome(): HomeState {
  const store = browserStore();
  const primary = resolveHomePrimary(store);
  const place = mapPositions(loadAdventureMap()).find((p) => p.checkpoint.href === primary.href);
  return {
    primary,
    chapter: place?.chapter ?? null,
    chooser: needsHomePathChooser(store),
    due: reviewCount(),
  };
}

export function DashboardClient() {
  const [home, setHome] = useState<HomeState | null>(null);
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
      refresh();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="studio-shell overflow-x-clip">
      <AppHeader />
      <h1 className="font-display text-2xl text-ink">
        <span className="sr-only">Home: </span>
        <span lang="vi">Chào bạn!</span>
      </h1>
      <p className="mt-0.5 text-sm text-ink/75">
        {home?.chooser
          ? "Learn to read, write and talk with the people you love."
          : "Your next step is ready."}
      </p>
      <HeroArt scene="home" className="mt-3" />

      {failed ? (
        <div className="mt-4 rounded-2xl bg-coral-soft px-4 py-3" role="alert">
          <p className="text-ink">We couldn’t load your place. Your progress is still on this device.</p>
          <button type="button" className="text-link" onClick={refresh}>
            Try again
          </button>
        </div>
      ) : null}

      {!home && !failed ? (
        <p className="mt-4 text-ink/75" role="status">
          Loading your place…
        </p>
      ) : null}

      {home?.chooser ? (
        <section className="mt-5" aria-labelledby="path-chooser">
          <h2 className="font-display text-lg text-ink" id="path-chooser">
            Where are you starting?
          </h2>
          <div className="mt-3 space-y-3">
            <StartChoice
              icon="learn"
              title="I’m brand new"
              detail="Start with the alphabet"
              primary
              onClick={() => choose("alphabet")}
            />
            <StartChoice
              icon="mail"
              title="I understand some Vietnamese"
              detail="Read and answer family messages"
              onClick={() => choose("family_inbox")}
            />
          </div>
        </section>
      ) : null}

      {home && !home.chooser ? (
        <>
          <section className="ami-card mt-4 !border-coral/25 px-4 py-4" aria-labelledby="continue-heading">
            <div className="flex items-center justify-between gap-3">
              <span className="pill-coral">Your next lesson</span>
              <span className="text-right text-xs text-ink/75">{home.primary.courseLabel}</span>
            </div>
            {home.primary.finishedNote ? (
              <p className="mt-2 text-sm text-ink/80">{home.primary.finishedNote}</p>
            ) : null}
            <h2 className="mt-2 font-display text-lg text-ink" id="continue-heading">
              {home.primary.lessonTitle}
            </h2>
            <p className="mt-0.5 text-sm text-ink/75">
              {home.primary.stepTotal
                ? `Step ${home.primary.stepNumber ?? 1} of ${home.primary.stepTotal} · about ${home.primary.minutesLeft} min left`
                : `About ${home.primary.minutesLeft} min`}
            </p>
            {home.chapter ? (
              <>
                <ProgressBar value={home.chapter.completed} total={home.chapter.total} className="mt-3" />
                <p className="mt-1.5 text-xs text-ink/75">
                  {home.chapter.placeEn}: {home.chapter.completed} of {home.chapter.total} lessons completed
                </p>
              </>
            ) : null}
            <Link href={home.primary.href} className="teacher-btn-primary mt-3 w-full" data-home-primary="">
              <Icon name="play" size={18} />
              {home.primary.ctaKind === "resume" ? "Continue" : "Start"}
            </Link>
          </section>

          <section className="ami-card mt-3 flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <h2 className="font-semibold text-ink">Today’s review</h2>
              <p className="text-sm text-ink/75">
                {home.due > 0
                  ? `${home.due} item${home.due === 1 ? "" : "s"} to go over again`
                  : "Nothing to review right now."}
              </p>
            </div>
            {home.due > 0 ? (
              <Link
                href="/danh-van/review"
                className="teacher-btn-secondary !text-sm"
                aria-label={`Review ${home.due} item${home.due === 1 ? "" : "s"}`}
              >
                Review
              </Link>
            ) : null}
          </section>
        </>
      ) : null}

      {home ? (
        <nav className="mt-5" aria-labelledby="explore">
          <h2 className="font-display text-base text-ink" id="explore">
            Explore while you learn
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <Shortcut href="/family-inbox" icon="mail" title="Family Inbox" />
            <Shortcut href="/sing" icon="music" title="Karaoke" />
          </div>
          <RowList className="mt-2.5">
            <LinkRow href="/learn" icon="flag" title="Your journey" detail="See every chapter and stamp" />
          </RowList>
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

function StartChoice({
  icon,
  title,
  detail,
  primary,
  onClick,
}: {
  icon: IconName;
  title: string;
  detail: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${primary ? "teacher-btn-primary" : "teacher-btn-secondary"} w-full !justify-start !gap-3 !py-3.5 text-left`}
      onClick={onClick}
    >
      <Icon name={icon} />
      <span className="flex-1">
        {title}
        <span className={`mt-0.5 block text-sm font-normal ${primary ? "" : "text-ink/75"}`}>{detail}</span>
      </span>
      <Icon name="right" size={18} />
    </button>
  );
}

function Shortcut({ href, icon, title }: { href: string; icon: IconName; title: string }) {
  return (
    <Link href={href} className="ami-card flex min-h-[3.75rem] items-center gap-2.5 px-3.5 hover:bg-soft/60">
      <Icon name={icon} className="text-leaf" />
      <span className="text-sm font-semibold text-ink">{title}</span>
    </Link>
  );
}
