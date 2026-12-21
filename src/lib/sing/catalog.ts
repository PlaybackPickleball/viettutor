import type { SingSong } from "./types";
import { canShowCatalogCard } from "./rights";
import { SAMPLE_TIMED_LINE, timedLineToLyricLine } from "./timedLine";

/**
 * Catalog: licensed free-to-use ballads + original practice line + rights metadata.
 * Unlicensed titles must stay pending with empty assets.
 */
export const SING_SONGS: SingSong[] = [
  {
    id: "ngay-mai-nguoi-ta-lay-chong",
    title: "Ngày Mai Người Ta Lấy Chồng",
    titleEn: "Tomorrow Someone Gets Married",
    artist: "Nguyễn Thành Đạt",
    songwriter: "Đông Thiên Đức",
    language: "vi",
    genre: "Emotional Ballad",
    style: "ballad",
    vocalType: "male",
    difficulty: "intermediate",
    dialect: "southern",
    durationSec: 420,
    estimatedLessonMin: 25,
    tags: ["ballad", "male", "intermediate", "emotional", "licensed"],
    skills: [
      "Listening comprehension",
      "Pronunciation",
      "Emotional expressions",
      "Vietnamese vocabulary",
      "Sentence comprehension",
    ],
    summary:
      "Licensed & free to use for ÁMi Lingua. Full karaoke learning — time your own lyrics locally or use the timing editor.",
    category: "Male Vocals",
    featured: true,
    source: "licensed",
    audioUrl: "master:ngay-mai-nguoi-ta-lay-chong.mp3",
    rights: {
      status: "approved",
      compositionOwner: "Đông Thiên Đức",
      masterOwner: "Nguyễn Thành Đạt / authorized master",
      territory: "WW",
      allowedUses: [
        "metadata",
        "audio_playback",
        "lyrics_display",
        "karaoke_instrumental",
        "synchronization",
        "ugc_recording",
        "commercial",
      ],
      effectiveDate: "2026-11-14",
      documentationRef: "nicola-free-to-use-ngay-mai",
      note: "Licensed and free to use in ÁMi Lingua (Nicola). Master served only via gated /api/sing/stream; local import still supported.",
    },
    lines: [],
  },
  {
    id: "hat-mua-vuong-van",
    title: "Hạt Mưa Vương Vấn",
    titleEn: "Lingering Raindrops",
    artist: "Kiều Chi",
    songwriter: "Đinh Hoàng Quốc",
    language: "vi",
    genre: "Romantic Ballad",
    style: "ballad",
    vocalType: "female",
    difficulty: "elementary",
    dialect: "southern",
    durationSec: 273,
    estimatedLessonMin: 20,
    tags: ["ballad", "female", "elementary", "romantic", "licensed"],
    skills: [
      "Listening comprehension",
      "Pronunciation",
      "Word recognition",
      "Repetition",
      "Lyric comprehension",
    ],
    summary:
      "Licensed & free to use (Đinh Hoàng Quốc × Kiều Chi). Paste lyrics you supply into the local timing editor to sync.",
    category: "Female Vocals",
    featured: true,
    source: "licensed",
    audioUrl: "master:hat-mua-vuong-van.mp3",
    rights: {
      status: "approved",
      compositionOwner: "Đinh Hoàng Quốc",
      masterOwner: "Kiều Chi / authorized master",
      territory: "WW",
      allowedUses: [
        "metadata",
        "audio_playback",
        "lyrics_display",
        "karaoke_instrumental",
        "synchronization",
        "ugc_recording",
        "commercial",
      ],
      effectiveDate: "2026-11-14",
      documentationRef: "nicola-free-to-use-hat-mua",
      note: "Licensed and free to use in ÁMi Lingua (Nicola). Master served only via gated /api/sing/stream; local import still supported.",
    },
    lines: [],
  },
  {
    id: "practice_001",
    title: "Em yêu anh",
    titleEn: "I Love You (practice line)",
    artist: "ÁMi Lingua Practice",
    songwriter: "ÁMi Lingua",
    language: "vi",
    genre: "Educational",
    style: "educational",
    vocalType: "mixed",
    difficulty: "beginner",
    dialect: "southern",
    durationSec: 15,
    estimatedLessonMin: 5,
    tags: ["practice", "beginner", "romance", "original"],
    skills: ["Word recognition", "Pronunciation", "Tap-to-learn"],
    summary:
      "Short educational practice line with word-level timings (TimedLyricLine JSON). Use Speak / Understand without a commercial track.",
    category: "Beginner Songs",
    featured: true,
    source: "original",
    rights: {
      status: "approved",
      compositionOwner: "ÁMi Lingua",
      masterOwner: "ÁMi Lingua",
      territory: "WW",
      allowedUses: [
        "metadata",
        "audio_playback",
        "lyrics_display",
        "synchronization",
        "ugc_recording",
        "commercial",
      ],
      effectiveDate: "2026-11-14",
      documentationRef: "original-practice-001",
      note: "Original educational phrase. Timings follow the TimedLyricLine interchange format.",
    },
    lines: [timedLineToLyricLine(SAMPLE_TIMED_LINE, 0)],
  },
];

export function getSong(id: string): SingSong | undefined {
  return SING_SONGS.find((s) => s.id === id);
}

export function listCatalogSongs(): SingSong[] {
  return SING_SONGS.filter(canShowCatalogCard);
}

export function searchSongs(query: string): SingSong[] {
  const q = query.trim().toLowerCase();
  const base = listCatalogSongs();
  if (!q) return base;
  return base.filter((s) => {
    const hay = [s.title, s.titleEn, s.artist, s.summary, s.genre, ...s.tags, ...s.skills]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function lineAtTime(song: SingSong, t: number) {
  return song.lines.find((l) => t >= l.start && t < l.end) ?? null;
}

export function tokenAtTime(song: SingSong, t: number) {
  for (const line of song.lines) {
    const tok = line.tokens.find((x) => t >= x.start && t < x.end);
    if (tok) return { line, token: tok };
  }
  return null;
}

export function formatLessonDuration(song: SingSong): string {
  if (song.estimatedLessonMin > 0) return `~${song.estimatedLessonMin} min lesson`;
  return "Lesson length TBD";
}
