# AI Bilingual Karaoke Engine (MVP)

Built on ẤMi Viet Sing. Playback never re-runs AI — only approved `KaraokeSong` JSON.

## Modes
- **Learn** — progressive word fill, contextual glosses (phrase-grouped), full-line EN, tone cue, tap-to-vocab
- **Sing** — clean lyrics, translations hidden
- **Practice** — loop line, TTS, mic + pronunciation hook

## Data (ms)
`LyricToken`: text, startMs, endMs, contextualEnglish, toneMetadata, lineId, phraseGroupId?, alignmentConfidence?, reviewStatus?

## Pipeline (offline stubs)
`src/lib/karaoke/pipeline.ts` — Demucs → WhisperX (preserve verified lyrics) → LLM enrich → flag uncertain → persist JSON.

## Try it
1. `/sing/hat-mua-vuong-van` · `/sing/ngay-mai-nguoi-ta-lay-chong` — licensed masters + forced-aligned karaoke JSON  
2. Admin sync: `/sing/admin/align/<songId>` (upload, Demucs, forced align, offset, approve)  
3. Sync guide: [`docs/ami-sing-karaoke-sync.md`](./ami-sing-karaoke-sync.md)
