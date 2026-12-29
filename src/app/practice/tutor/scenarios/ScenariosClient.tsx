"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { readyAllowance, TutorAccess, useTutorStatus } from "@/components/liveTutor/TutorAccess";
import { Icon } from "@/components/ui/Icon";
import { RowList, SwitchRow } from "@/components/ui/ListRow";
import { completedLessons, holdSetup, loadPrefs } from "@/lib/liveTutor/browserStore";
import {
  needsSelfRole,
  parseSetup,
  roleOptions,
  SCENARIOS,
  scenarioById,
  SELF_ROLES,
  type Scenario,
  type SelfRole,
} from "@/lib/liveTutor/catalog";
import { practiceLesson, type PracticeLesson } from "@/lib/liveTutor/lessons";
import { minutesLabel } from "@/lib/liveTutor/protocol";
import type { TranslateContext } from "@/lib/quickTranslate/types";

export function ScenariosClient() {
  const router = useRouter();
  const { status, refresh } = useTutorStatus();
  const [picked, setPicked] = useState<Scenario | null>(null);
  const [lessons, setLessons] = useState<PracticeLesson[] | null>(null);
  const [lessonId, setLessonId] = useState("");
  const [fromLesson, setFromLesson] = useState<string | null>(null);
  const [role, setRole] = useState<TranslateContext | "">("");
  const [selfRole, setSelfRole] = useState<SelfRole | "">("");
  const [pushToTalk, setPushToTalk] = useState(false);

  useEffect(() => {
    const done = completedLessons();
    const asked = practiceLesson(new URLSearchParams(window.location.search).get("lesson"));
    // A learner arriving from a result screen just finished that lesson.
    const list = asked && !done.some((l) => l.id === asked.id) ? [asked, ...done] : done;
    setLessons(list);
    setLessonId(asked?.id ?? list[0]?.id ?? "");
    if (asked) {
      setFromLesson(asked.id);
      setPicked(scenarioById("lesson")!);
    }
    const params = new URLSearchParams(window.location.search);
    const offer = scenarioById(params.get("offer"));
    if (offer && offer.id !== "lesson") {
      setPicked(offer);
      const wanted = params.get("role");
      if (wanted && offer.roles?.includes(wanted as TranslateContext)) setRole(wanted as TranslateContext);
    }
  }, []);

  const back = fromLesson ? `/practice/tutor?lesson=${fromLesson}` : "/practice/tutor";
  const allowance = readyAllowance(status);
  const unavailable = status !== null && (!allowance || Boolean(allowance.blocked));

  if (!picked || unavailable) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref={back} backLabel="tutor setup" title="Choose a conversation" />
        {unavailable ? (
          <div>
            <TutorAccess status={status} refresh={refresh} />
          </div>
        ) : (
          <ul className="grid gap-2.5">
            {SCENARIOS.map((s) => {
              const locked = s.id === "lesson" && lessons?.length === 0;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    className="ami-card flex w-full items-center gap-3 p-3 text-left enabled:hover:bg-soft/60 disabled:opacity-60"
                    disabled={locked}
                    onClick={() => {
                      setPicked(s);
                      setRole("");
                      setSelfRole("");
                      window.scrollTo(0, 0);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.art} alt="" className="art-only h-16 w-16 shrink-0 rounded-xl object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{s.title}</span>
                      <span className="block text-xs text-ink/75" lang="vi">
                        {s.titleVi}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink/75">
                        {locked ? "Finish a words or sentences lesson to use this." : s.blurb}
                      </span>
                    </span>
                    <Icon name={locked ? "lock" : "right"} size={18} className="shrink-0 text-ink/60" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {unavailable ? (
          <div className="mt-3">
            <Link href={back} className="text-link">
              Back to tutor setup
            </Link>
          </div>
        ) : null}
      </div>
    );
  }

  const roles = roleOptions(picked);
  const chosenRole = roles.find((r) => r.id === role);
  const lesson = picked.id === "lesson" ? lessons?.find((l) => l.id === lessonId) : undefined;
  const complete =
    (!picked.roles || (role && (!needsSelfRole(role) || selfRole))) && (picked.id !== "lesson" || lesson);

  const next = () => {
    const setup = parseSetup({
      ...loadPrefs(),
      scenario: picked.id,
      mode: pushToTalk ? "push_to_talk" : "hands_free",
      role,
      selfRole,
      lessonId,
    });
    if (!setup) return;
    holdSetup(setup);
    router.push("/practice/tutor/live");
  };

  return (
    <div className="studio-shell">
      <header className="mb-4">
        <div className="top-bar gap-2">
          <button
            type="button"
            aria-label="Back to conversations"
            className="-ml-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-soft"
            onClick={() => {
              setPicked(null);
              setFromLesson(null);
              window.history.replaceState(null, "", "/practice/tutor/scenarios");
            }}
          >
            <Icon name="back" size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[1.0625rem] leading-snug text-ink">{picked.title}</h1>
            <p className="text-xs text-ink/75" lang="vi">
              {picked.titleVi}
            </p>
          </div>
        </div>
      </header>
      <div className="space-y-5">

        <section className="ami-card px-4 py-3">
          <span className="pill-green">Your goal</span>
          <p className="mt-2 text-sm text-ink">{picked.goal}</p>
          {allowance ? (
            <p className="mt-1 text-xs text-ink/75">Up to {minutesLabel(allowance.nextSessionSeconds)} for this conversation.</p>
          ) : null}
        </section>

        {picked.roles ? (
          <section>
            <label className="text-sm font-semibold text-ink" htmlFor="tutor-role">
              Who are you talking to?
            </label>
            <select
              id="tutor-role"
              className="field mt-1"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as TranslateContext);
                setSelfRole("");
              }}
            >
              <option value="" disabled>
                Choose one
              </option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-ink/75">
              {chosenRole ? chosenRole.hint : "Vietnamese words for “you” and “I” depend on this."}
            </p>
            {role && needsSelfRole(role) ? (
              <fieldset className="mt-3">
                <legend className="text-sm font-semibold text-ink">How should they address you?</legend>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {SELF_ROLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      lang="vi"
                      className="answer font-semibold"
                      aria-pressed={selfRole === s.id}
                      data-answer={selfRole === s.id ? "picked" : undefined}
                      onClick={() => setSelfRole(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null}
          </section>
        ) : null}

        {picked.id === "lesson" && lessons ? (
          <section>
            <label className="text-sm font-semibold text-ink" htmlFor="tutor-lesson">
              Lesson to practice
            </label>
            <select id="tutor-lesson" className="field mt-1" value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
            {lesson ? (
              <ul className="mt-2 divide-y divide-[#eee8df] rounded-2xl border border-rule bg-paper">
                {lesson.items.slice(0, 5).map((i) => (
                  <li key={i.vi} className="px-3.5 py-2 text-sm">
                    <span className="font-semibold text-ink" lang="vi">
                      {i.vi}
                    </span>
                    <span className="ml-2 text-ink/75">{i.en}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <RowList>
          <SwitchRow
            checked={pushToTalk}
            onChange={setPushToTalk}
            title="Push to talk"
            detail="For noisy places. Hold the button while you speak."
          />
        </RowList>
      </div>

      <LessonAction>
        <button type="button" className="teacher-btn-primary w-full" disabled={!complete || !allowance} onClick={next}>
          Continue
        </button>
      </LessonAction>
    </div>
  );
}
