import { describe, expect, it } from "vitest";
import { ALPHABET_CHART_LETTERS } from "./chart";
import {
  CONSONANT_NAME_SOUND,
  getLetterTeach,
  letterNameCue,
  letterSoundCue,
  listLetterTeach,
  nameSoundPracticeForGroup,
  spellingSequenceParts,
} from "./letterSounds";
import {
  loadNameSoundProgress,
  markNameSoundPracticeComplete,
  NAME_SOUND_PROGRESS_KEY,
} from "./nameSoundProgress";
import {
  ALPHABET_FOUNDATIONS_KEY,
  completeAlphabetGroup,
  loadAlphabetFoundations,
} from "./progress";
import { memoryStore } from "@/lib/experience/store";

describe("letter names and spelling sounds", () => {
  it("covers all 29 letters and the 17 consonant name/sound pairs", () => {
    expect(listLetterTeach()).toHaveLength(29);
    expect(CONSONANT_NAME_SOUND).toHaveLength(17);
    for (const row of CONSONANT_NAME_SOUND) {
      const teach = getLetterTeach(row.letter);
      expect(teach?.letter.letterNameVi).toBe(row.name);
      expect(teach?.letter.danhVanSound).toBe(row.sound);
      expect(letterSoundCue(row.letter)?.nativePath).toBeNull();
      expect(letterNameCue(row.letter)?.nativePath).toContain("/audio/vi/alphabet/");
      expect(letterSoundCue(row.letter)?.text).toBe(row.sound);
    }
    expect(letterSoundCue("a")?.nativePath).toContain("/audio/vi/alphabet/");
    expect(letterSoundCue("ă")?.nativePath).toContain("alphabet_02_aw");
    expect(letterSoundCue("â")?.nativePath).toContain("alphabet_03_aa");
    expect(letterSoundCue("i")?.nativePath).toBeNull();
    expect(letterSoundCue("y")?.nativePath).toBeNull();
  });

  it("keeps ă and â as vowels, and teaches C/K and Q with spelling", () => {
    expect(getLetterTeach("ă")?.letter.letterNameVi).toBe("ă");
    expect(getLetterTeach("â")?.letter.letterNameVi).toBe("â");
    expect(getLetterTeach("ă")?.letter.kind).toBe("vowel");
    expect(getLetterTeach("k")?.letter.danhVanSound).toBe("cờ");
    expect(getLetterTeach("c")?.letter.danhVanSound).toBe("cờ");
    expect(getLetterTeach("q")?.blend.parts[0]).toBe("quờ");
    expect(getLetterTeach("b")?.blend.word).toBe("ba");
    expect(getLetterTeach("h")?.blend.parts).toEqual(["hờ", "a", "i"]);
    expect(getLetterTeach("y")?.blend.word).toBe("ly");
    expect(getLetterTeach("b")?.blend.wordCue.nativePath).toContain("v006");
    expect(ALPHABET_CHART_LETTERS).toHaveLength(29);
  });

  it("puts the tone name into spelling sequences that carry an accent", () => {
    expect(spellingSequenceParts("bá", ["bờ", "a"])).toEqual(["bờ", "a", "ba", "sắc"]);
    expect(getLetterTeach("b", { forChart: true })?.blend.parts).toEqual(["bờ", "a", "ba", "sắc"]);
    expect(getLetterTeach("a", { forChart: true })?.blend.parts).toEqual(["bờ", "a", "ba", "sắc"]);
    expect(getLetterTeach("c")?.blend.parts).toEqual(["cờ", "a", "ca", "sắc"]);
    expect(getLetterTeach("l")?.blend.parts).toEqual(["lờ", "a", "la", "sắc"]);
    expect(getLetterTeach("g")?.blend.parts).toEqual(["gờ", "a", "ga", "huyền"]);
    expect(getLetterTeach("v")?.blend.parts).toContain("huyền");
    expect(getLetterTeach("m")?.blend.parts).toEqual(["mờ", "a"]);
    expect(letterSoundCue("b", { forChart: true })?.nativePath).toBeNull();
    expect(letterSoundCue("a", { forChart: true })?.nativePath).toBeNull();
    expect(letterSoundCue("a")?.nativePath).toContain("/audio/vi/alphabet/");
  });

  it("keeps ba in the first lesson and its practice, where tones are not taught yet", () => {
    expect(getLetterTeach("a")?.blend.parts).toEqual(["bờ", "a"]);
    expect(getLetterTeach("b", { forChart: true })?.blend.word).toBe("bá");
    const g1 = nameSoundPracticeForGroup("g1");
    expect(g1.find((q) => q.kind === "blend")?.correctId).toBe("ba");
    expect(g1.find((q) => q.kind === "type")?.cue.nativePath).toContain("v006");
  });

  it("does not ask sound questions that C/K or I/Y would make ambiguous", () => {
    const g3 = nameSoundPracticeForGroup("g3");
    const g5 = nameSoundPracticeForGroup("g5");
    const sound3 = g3.find((q) => q.kind === "sound");
    const sound5 = g5.find((q) => q.kind === "sound");
    expect(sound3?.choices?.map((c) => c.id)).not.toContain("y");
    expect(sound5?.choices?.map((c) => c.id)).not.toContain("k");
    expect(g3.some((q) => q.id === "g3-iy" && q.correctId === "i")).toBe(true);
    expect(g5.some((q) => q.id === "g5-ck" && q.correctId === "c")).toBe(true);
    expect(g3.map((q) => q.kind)).toEqual(expect.arrayContaining(["name", "sound", "blend", "type", "spell"]));
    for (const groupId of ["g1", "g2", "g3", "g4", "g5", "g6", "g7"]) {
      const questions = nameSoundPracticeForGroup(groupId);
      expect(questions.map((q) => q.kind)).toEqual(
        expect.arrayContaining(["name", "sound", "blend", "type"]),
      );
      const sound = questions.find((q) => q.kind === "sound");
      const sounds = (sound?.choices ?? []).map((choice) => letterSoundCue(choice.id)?.text);
      expect(new Set(sounds).size).toBe(sounds.length);
      expect(sound?.choices?.some((choice) => choice.id === sound.correctId)).toBe(true);
    }
  });

  it("saves practice without rewriting alphabet group progress", () => {
    const store = memoryStore();
    completeAlphabetGroup(store, "g1");
    const before = store.getItem(ALPHABET_FOUNDATIONS_KEY);
    markNameSoundPracticeComplete(store, "g1");
    expect(store.getItem(ALPHABET_FOUNDATIONS_KEY)).toBe(before);
    expect(loadAlphabetFoundations(store).groups.g1?.completed).toBe(true);
    expect(loadNameSoundProgress(store).completedGroupIds).toContain("g1");
    expect(store.getItem(NAME_SOUND_PROGRESS_KEY)).toContain("g1");
  });
});
