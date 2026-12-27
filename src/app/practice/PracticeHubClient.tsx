"use client";

import Link from "next/link";
import { useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { useOnShow } from "@/hooks/useOnShow";
import { browserStore } from "@/lib/experience/store";
import { todaysRecommendations, type Recommendation } from "@/lib/learn/recommendations";
import { continueHref, loadProgress } from "@/lib/progress";
import { reviewCount } from "@/lib/review/queue";
import { loadVocab } from "@/lib/vocab/store";

type Drill = { href: string; title: string; titleVi: string; blurb?: string };

type PracticeState = {
  due: number;
  savedWords: number;
  studioHref: string;
  speakHref: string;
  recommendations: Recommendation[];
};

export function PracticeHubClient() {
  const [state, setState] = useState<PracticeState | null>(null);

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
  const groups: { title: string; titleVi: string; drills: Drill[] }[] = [
    {
      title: "Listen & Speak",
      titleVi: "Nghe và nói",
      drills: [
        { href: state?.speakHref ?? "/studio/a/say", title: "Say a letter", titleVi: "Nói chữ cái" },
        { href: "/dau-thanh?chapter=practice", title: "Tones", titleVi: "Dấu thanh" },
      ],
    },
    {
      title: "Read & Spell",
      titleVi: "Đọc và đánh vần",
      drills: [
        { href: "/danh-van", title: "Spelling aloud", titleVi: "Đánh vần" },
        { href: "/vocab/pack", title: "First 100 words", titleVi: "100 từ đầu tiên" },
        {
          href: "/vocab",
          title: "Saved words",
          titleVi: "Từ đã lưu",
          blurb: state ? `${state.savedWords} saved` : undefined,
        },
        { href: "/scan", title: "Scan Vietnamese", titleVi: "Quét chữ", blurb: "Read a sign, menu or note" },
      ],
    },
    {
      title: "Write & Type",
      titleVi: "Viết và gõ",
      drills: [
        { href: "/hear-write", title: "Hear and write", titleVi: "Nghe và viết" },
        { href: "/keyboard/telex", title: "Type Vietnamese", titleVi: "Gõ tiếng Việt" },
        { href: "/practice/handwriting", title: "Handwriting", titleVi: "Viết tay", blurb: "Optional" },
        {
          href: state?.studioHref ?? "/studio/a",
          title: "Alphabet Studio",
          titleVi: "Luyện chữ cái",
          blurb: "Optional: hear, say, and write one letter",
        },
      ],
    },
  ];

  return (
    <div className="studio-shell scene-wash overflow-x-hidden">
      <AppHeader title="Practice" titleVi="Luyện tập" />

      <section className="ami-card px-4 py-5" aria-labelledby="review-heading">
        <h2 className="font-display text-2xl text-ink" id="review-heading">
          Review{" "}
          <span className="text-base text-ink/75" lang="vi">
            Ôn tập
          </span>
        </h2>
        <p className="mt-1 text-ink/80">
          {!state
            ? "Loading…"
            : due > 0
              ? `${due} item${due === 1 ? "" : "s"} ready to review.`
              : "Nothing is due right now. What you learn comes back here."}
        </p>
        {due > 0 ? (
          <Link href="/danh-van/review" className="teacher-btn-primary mt-4 w-full text-center">
            Start review
          </Link>
        ) : null}
      </section>

      {groups.map((group) => (
        <section key={group.title} className="mt-6">
          <h2 className="font-display text-lg text-ink">
            {group.title}{" "}
            <span className="text-sm text-ink/75" lang="vi">
              {group.titleVi}
            </span>
          </h2>
          <ul className="mt-2 divide-y divide-[#e8d9c8] rounded-2xl bg-paper ring-1 ring-[#e8d9c8]">
            {group.drills.map((drill) => (
              <Row key={drill.title} {...drill} />
            ))}
          </ul>
        </section>
      ))}

      {state && state.recommendations.length > 0 ? (
        <section className="mt-6">
          <h2 className="font-display text-lg text-ink">Today’s recommendations</h2>
          <ul className="mt-2 divide-y divide-[#e8d9c8] rounded-2xl bg-paper ring-1 ring-[#e8d9c8]">
            {state.recommendations.map((r) => (
              <Row key={r.id} href={r.href} title={r.titleEn} blurb={r.detailEn} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Row({ href, title, titleVi, blurb }: { href: string; title: string; titleVi?: string; blurb?: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-[3.25rem] items-center justify-between gap-3 px-4 py-2.5">
        <span>
          <span className="font-medium text-ink">{title}</span>
          {titleVi ? (
            <span className="ml-2 text-sm text-ink/75" lang="vi">
              {titleVi}
            </span>
          ) : null}
          {blurb ? <span className="block text-sm text-ink/75">{blurb}</span> : null}
        </span>
        <span className="text-coral-ink" aria-hidden>
          →
        </span>
      </Link>
    </li>
  );
}
