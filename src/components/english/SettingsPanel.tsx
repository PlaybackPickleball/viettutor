"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  browserStore,
  loadCourse,
  setActiveCourse,
  setTextSize,
  type ExperienceId,
  type TextSize,
} from "@/lib/experience/store";
import { loadEnglishProgress } from "@/lib/english/progress";
import { loadSfxEnabled, playAnswerCue, setSfxEnabled, unlockSfx } from "@/lib/sfx";
import { EnShell, primaryBtn, secondaryBtn } from "./EnShell";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";

export function SettingsPanel() {
  const router = useRouter();
  const [active, setActive] = useState<ExperienceId | null>(null);
  const [textSize, setSize] = useState<TextSize>("standard");
  const [sfxOn, setSfxOn] = useState(true);

  useEffect(() => {
    const store = browserStore();
    const record = loadCourse(store).record;
    setActive(record?.active ?? null);
    setSize(record?.textSize ?? "standard");
    setSfxOn(loadSfxEnabled(store));
  }, []);

  function applySize(next: TextSize) {
    const size = setTextSize(browserStore(), next);
    setSize(size);
    document.documentElement.dataset.textSize = size;
  }

  function applySfx(next: boolean) {
    unlockSfx();
    const enabled = setSfxEnabled(browserStore(), next);
    setSfxOn(enabled);
    if (enabled) {
      playAnswerCue("correct", { enabled: true });
    }
  }

  function switchCourse(id: ExperienceId) {
    const store = browserStore();
    setActiveCourse(store, id);
    setActive(id);
    document.documentElement.lang = id === "vi_to_en" ? "vi" : "en";
    if (id === "en_to_vi") {
      router.push("/");
      return;
    }
    // English home supports trial without forcing the questionnaire.
    void loadEnglishProgress(store);
    router.push("/en");
  }

  if (!ENGLISH_COURSE_ENABLED) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/profile" backLabel="Profile" title="Settings" />
        <Choice
          legend="Text size"
          value={textSize}
          options={[
            ["standard", "Standard"],
            ["large", "Large"],
          ]}
          onChange={applySize}
        />
        <Choice
          legend="Sound effects"
          note="Short sounds after you check an answer. Lesson audio always plays."
          value={sfxOn ? "on" : "off"}
          options={[
            ["on", "On"],
            ["off", "Off"],
          ]}
          onChange={(value) => applySfx(value === "on")}
        />
      </div>
    );
  }

  return (
    <EnShell
      title={ENGLISH_COURSE_ENABLED ? "Cài đặt" : "Settings"}
      backHref={ENGLISH_COURSE_ENABLED && active === "vi_to_en" ? "/en" : "/"}
      backLabel={ENGLISH_COURSE_ENABLED ? "Quay lại" : "Back"}
      settingsLabel={ENGLISH_COURSE_ENABLED ? "Cài đặt" : "Settings"}
      skipLabel={ENGLISH_COURSE_ENABLED ? "Tới nội dung" : "Skip to content"}
    >
      {ENGLISH_COURSE_ENABLED ? (
        <section className="space-y-3">
          <h2 className="en-instruction">Switch Language / Đổi khóa học</h2>
          <p>Đổi khóa học không xóa tiến độ của khóa kia.</p>
          <button
            type="button"
            className={active === "en_to_vi" ? primaryBtn : secondaryBtn}
            onClick={() => switchCourse("en_to_vi")}
          >
            Learn Vietnamese
          </button>
          <button
            type="button"
            className={active === "vi_to_en" ? primaryBtn : secondaryBtn}
            onClick={() => switchCourse("vi_to_en")}
          >
            Học Tiếng Anh
          </button>
        </section>
      ) : null}
      <section className={ENGLISH_COURSE_ENABLED ? "mt-8 space-y-3" : "space-y-3"}>
        <h2 className="en-instruction">{ENGLISH_COURSE_ENABLED ? "Chữ lớn / Large Text" : "Large text"}</h2>
        <button
          type="button"
          className={textSize === "standard" ? primaryBtn : secondaryBtn}
          onClick={() => applySize("standard")}
        >
          {ENGLISH_COURSE_ENABLED ? "Chuẩn / Standard" : "Standard"}
        </button>
        <button
          type="button"
          className={textSize === "large" ? primaryBtn : secondaryBtn}
          onClick={() => applySize("large")}
        >
          {ENGLISH_COURSE_ENABLED ? "Chữ lớn / Large" : "Large"}
        </button>
      </section>
      <section className="mt-8 space-y-3">
        <h2 className="en-instruction">
          {ENGLISH_COURSE_ENABLED ? "Sound effects / Hiệu ứng âm thanh" : "Sound effects"}
        </h2>
        <p className="text-sm text-ink/75">
          Short correct / retry cues after you check an answer. Turning this off does not mute lesson audio or
          Má’s voice.
        </p>
        <button type="button" className={sfxOn ? primaryBtn : secondaryBtn} onClick={() => applySfx(true)}>
          {ENGLISH_COURSE_ENABLED ? "On / Bật" : "On"}
        </button>
        <button type="button" className={!sfxOn ? primaryBtn : secondaryBtn} onClick={() => applySfx(false)}>
          {ENGLISH_COURSE_ENABLED ? "Off / Tắt" : "Off"}
        </button>
      </section>
    </EnShell>
  );
}

function Choice<T extends string>({
  legend,
  note,
  value,
  options,
  onChange,
}: {
  legend: string;
  note?: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="font-display text-xl text-ink">{legend}</legend>
      {note ? <p className="mt-1 text-sm text-ink/75">{note}</p> : null}
      <div className="mt-2 grid grid-cols-2 gap-2">
        {options.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            className={`rounded-2xl px-4 py-3 font-medium ring-1 ${
              value === id ? "bg-coral-deep text-paper ring-coral-deep" : "bg-paper text-ink ring-[#e8d9c8]"
            }`}
            onClick={() => onChange(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
