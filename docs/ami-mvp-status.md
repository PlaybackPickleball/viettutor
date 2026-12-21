# ÁMi Lingua MVP status

Resumable checklist for the Cursor implementation brief. Status values: verified, implemented but unverified, blocked, deferred.

Latest local checks on `cursor/ami-mvp-guest-reliability-a325`: `npx vitest run` — 65 files, 304 passed, 1 skipped. `npx tsc --noEmit` passed.

## 0 · Scope map

| Area | Location | Status |
|---|---|---|
| Onboarding | `src/app/onboarding/page.tsx`, `src/components/ViOnboardingFlow.tsx`, `src/lib/viOnboarding.ts` | Family goal starts Dinner with Má — verified in browser |
| Family inbox | `src/lib/familyInbox/missions.ts`, `src/components/familyInbox/FamilyInboxMissionClient.tsx` | Fair vowel choices, understand step, multiple replies — verified in browser for dinner |
| Quick Translate | `src/components/quickTranslate/QuickTranslateClient.tsx`, `src/lib/quickTranslate/` | Addressee changes “Have you eaten yet?” — unit and browser verified |
| Karaoke | `src/app/sing/`, `src/components/karaoke/` | Hạt Mưa Learn tap is a preview; Save writes the deck |
| Vocab | `src/lib/vocab/store.ts`, `src/app/vocab/` | Explicit song save survives reload — verified in browser |
| Đánh Vần path | `src/components/phonics/path/` | Blind listening check hides the answer until playback — verified on w0-l01 |
| Đánh Vần review | `src/app/danh-van/review/DailyReviewClient.tsx` | Empty state shows saved count; a saved song word appears as due |
| Home / resume | `src/lib/experience/resume.ts` | Family continue path exists; reload persistence not rechecked |

## 1 · Trust and data

| Item | Status | Notes |
|---|---|---|
| 1A karaoke playback controller | deferred | Shared idle/loading/error controller and 8s stall help not started |
| 1A family continue without audio | verified | Button stops speech and unlocks Continue |
| 1B durable vocab | verified | Tap does not save. Save shows “Saved on this device” and View deck. Hạt and mưa survived reload |
| 1B review empty state | verified | Fresh guest sees “You’re caught up” and “0 words saved. Nothing is due today.” |
| 1B local review dates | implemented but unverified | Path and vocab due dates use the local calendar. Midnight rollover not clock-tested |
| 1B corrected misses at session end | deferred | Daily Review still advances after Again; session-end requeue not added |
| 1C fair listening check | verified | w0-l01 hides title, summary, glosses, and audio ids. Choices stay disabled until Listen. Correct choice is not pinned first |
| 1C reading alternative | implemented but unverified | “Sound unavailable · reading practice” unlocks the attempt and marks it as reading practice |
| 1D dinner replies | verified | Ate and not-yet accepted with distinct Má follow-ups. Eating branch unit-tested. Southern review still needed |
| 1D heading home and visit branches | implemented but unverified | Two branches each, pending Southern review |
| 1D translate addressee | verified | child/mother/friend change the Vietnamese line. Context change clears the previous result |

## 2–4 · Later phases

| Item | Status |
|---|---|
| Personalized first session beyond family start route | deferred |
| Visual system, scene crops, Home/Learn redesign | deferred |
| Copy cleanup beyond family audio badges and listening headers | deferred |

## 5 · Verification

- Unit: family grading, translate addressee, onboarding href, vocab save idempotence — passed.
- Browser: family onboarding, dinner negative reply, translate addressee, w0-l01 listening check, karaoke Save → `/vocab` reload, empty Daily Review.
- Production build, iOS Safari, Android Chrome — not run.
- No deploy.

## Gaps

- Dinner, heading-home, and visit reply copy needs native Southern review.
- Guest TTS/translate 401s were not re-measured in this pass. Paid translate stays signed-in.
- Licensed karaoke masters for the two remaining songs were verified earlier on the parent branch, not again after these edits.
- Session-end replay of corrected misses, shared karaoke stall controller, and the visual redesign remain open.
