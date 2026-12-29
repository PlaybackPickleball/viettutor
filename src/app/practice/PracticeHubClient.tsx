"use client";

import Link from "next/link";
import { useState } from "react";
import { TutorImage } from "@/components/liveTutor/TutorPortrait";
import { AppHeader } from "@/components/nav/AppHeader";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LinkRow, RowList } from "@/components/ui/ListRow";
import { useOnShow } from "@/hooks/useOnShow";
import { browserStore } from "@/lib/experience/store";
import { todaysRecommendations, type Recommendation } from "@/lib/learn/recommendations";
import { continueHref, loadProgress } from "@/lib/progress";
import { reviewCount } from "@/lib/review/queue";
import { loadVocab } from "@/lib/vocab/store";

type Skill = "speak" | "read" | "write";
type Drill = { href: string; title: string; titleVi: string; detail?: string };

type PracticeState = {
  due: number;
  savedWords: number;
  studioHref: string;
  speakHref: string;
  recommendations: Recommendation[];
};

export function PracticeHubClient() {
  const [state, setState] = useState<PracticeState | null>(null);
  const [open, setOpen] = useState<Skill | null>(null);

  useOnShow(() => {
    const letters = loadProgress();
    setState({
      due: reviewCount(),
      savedWords: loadVocab().length,
      studioHref: continueHref(letters),
      speakHref: `/studio/${letters.currentLetterId || "a"}/say`,
      recommendations: todaysRecommendations(browserStore()),
    });
  });

  const due = state?.due ?? 0;
  const skills: { id: Skill; icon: IconName; title: string; drills: Drill[] }[] = [
    {
      id: "speak",
      icon: "sound",
      title: "Listen & Speak",
      drills: [
        { href: state?.speakHref ?? "/studio/a/say", title: "Say a letter", titleVi: "Nói chữ cái" },
        { href: "/dau-thanh?chapter=practice", title: "Tones", titleVi: "Dấu thanh" },
      ],
    },
    {
      id: "read",
      icon: "learn",
      title: "Read & Spell",
      drills: [
        { href: "/danh-van", title: "Spelling aloud", titleVi: "Đánh vần" },
        { href: "/vocab/pack", title: "First 100 words", titleVi: "100 từ đầu tiên" },
      ],
    },
    {
      id: "write",
      icon: "write",
      title: "Write & Type",
      drills: [
        { href: "/hear-write", title: "Hear and write", titleVi: "Nghe và viết" },
        { href: "/keyboard/telex", title: "Type Vietnamese", titleVi: "Gõ tiếng Việt" },
        { href: "/practice/handwriting", title: "Handwriting", titleVi: "Viết tay", detail: "Optional" },
        {
          href: state?.studioHref ?? "/studio/a",
          title: "Alphabet Studio",
          titleVi: "Luyện chữ cái",
          detail: "Optional: hear, say, and write one letter",
        },
      ],
    },
  ];

  const shown = skills.find((s) => s.id === open);

  return (
    <div className="studio-shell overflow-x-clip">
      <AppHeader title="Practice" intro="Keep a little Vietnamese in every day." />
      <HeroArt scene="practice" />

      <section className="ami-card mt-4 px-4 py-4" aria-labelledby="review-heading">
        {due > 0 ? <span className="pill-green">Due today</span> : null}
        <h2 className={`font-display text-lg text-ink ${due > 0 ? "mt-2" : ""}`} id="review-heading">
          Review
        </h2>
        <p className="mt-0.5 text-sm text-ink/75">
          {!state
            ? "Loading…"
            : due > 0
              ? `${due} item${due === 1 ? "" : "s"} ready to review.`
              : "Nothing is due right now. What you learn comes back here."}
        </p>
        {due > 0 ? (
          <Link href="/danh-van/review" className="teacher-btn-primary mt-3 w-full">
            <Icon name="play" size={18} />
            Start review
          </Link>
        ) : null}
      </section>

      <section className="ami-card mt-3 px-4 py-4" aria-labelledby="tutor-heading">
        <div className="flex items-center gap-3.5">
          <TutorImage tutor="female" className="h-16 w-16 rounded-full" />
          <div className="min-w-0 flex-1">
            <span className="pill-coral">Pilot</span>
            <h2 className="mt-1.5 font-display text-lg text-ink" id="tutor-heading">
              AI Live Tutor
            </h2>
            <p className="text-sm text-ink/75">Talk with a patient tutor in everyday Vietnamese.</p>
          </div>
        </div>
        <Link
          href="/practice/tutor"
          className={`${state && due === 0 ? "teacher-btn-primary" : "teacher-btn-secondary"} mt-3 w-full`}
        >
          <Icon name="mic" size={18} />
          Talk with your tutor
        </Link>
      </section>

      <section className="mt-5" aria-labelledby="skills-heading">
        <h2 className="font-display text-base text-ink" id="skills-heading">
          Choose a skill
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2.5">
          {skills.map((skill) => (
            <button
              key={skill.id}
              type="button"
              aria-expanded={open === skill.id}
              aria-controls="skill-drills"
              className={`${TILE} ${open === skill.id ? "!border-coral !bg-coral-soft" : ""}`}
              onClick={() => setOpen(open === skill.id ? null : skill.id)}
            >
              <Icon name={skill.icon} className="text-leaf" />
              <span className="flex-1">{skill.title}</span>
              <Icon name="down" size={16} className={open === skill.id ? "rotate-180" : ""} />
            </button>
          ))}
          <Link href="/vocab" className={TILE}>
            <Icon name="star" className="text-leaf" />
            <span>
              Saved words
              {state ? (
                <span className="block text-xs font-normal text-ink/75">{state.savedWords} saved</span>
              ) : null}
            </span>
          </Link>
        </div>
        <div id="skill-drills">
          {shown ? (
            <RowList className="mt-2.5">
              {shown.drills.map((drill) => (
                <LinkRow key={drill.title} {...drill} />
              ))}
            </RowList>
          ) : null}
        </div>
        <RowList className="mt-2.5">
          <LinkRow href="/scan" icon="scan" title="Scan Vietnamese" detail="Read a sign, menu or note" />
        </RowList>
      </section>

      {state && state.recommendations.length > 0 ? (
        <section className="mt-5">
          <h2 className="font-display text-base text-ink">Today’s recommendations</h2>
          <RowList className="mt-2">
            {state.recommendations.map((r) => (
              <LinkRow
                key={r.id}
                href={r.href}
                icon={r.id === "song" ? "music" : "learn"}
                title={r.titleEn}
                detail={r.detailEn}
              />
            ))}
          </RowList>
        </section>
      ) : null}
    </div>
  );
}

const TILE =
  "ami-card flex min-h-[3.75rem] items-center gap-2.5 px-3.5 py-2 text-left text-sm font-semibold leading-tight text-ink hover:bg-soft/60";
