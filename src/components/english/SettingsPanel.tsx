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
          <button type="button" className={active === "en_to_vi" ? primaryBtn : secondaryBtn} onClick={() => switchCourse("en_to_vi")}>
            Learn Vietnamese
          </button>
          <button type="button" className={active === "vi_to_en" ? primaryBtn : secondaryBtn} onClick={() => switchCourse("vi_to_en")}>
            Học Tiếng Anh
          </button>
        </section>
      ) : null}
      <section className={ENGLISH_COURSE_ENABLED ? "mt-8 space-y-3" : "space-y-3"}>
        <h2 className="en-instruction">{ENGLISH_COURSE_ENABLED ? "Chữ lớn / Large Text" : "Large text"}</h2>
        <button type="button" className={textSize === "standard" ? primaryBtn : secondaryBtn} onClick={() => applySize("standard")}>
          {ENGLISH_COURSE_ENABLED ? "Chuẩn / Standard" : "Standard"}
        </button>
        <button type="button" className={textSize === "large" ? primaryBtn : secondaryBtn} onClick={() => applySize("large")}>
          {ENGLISH_COURSE_ENABLED ? "Chữ lớn / Large" : "Large"}
        </button>
      </section>
      <section className="mt-8 space-y-3">
        <h2 className="en-instruction">{ENGLISH_COURSE_ENABLED ? "Sound effects / Hiệu ứng âm thanh" : "Sound effects"}</h2>
        <p className="text-sm text-ink/65">
          Short correct / retry cues after you check an answer. Turning this off does not mute lesson audio or Má’s voice.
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
