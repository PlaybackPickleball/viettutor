# ÁMi Lingua MVP status

Resumable checklist for the Cursor implementation brief. Status values: verified, implemented but unverified, blocked, deferred.

Baseline on `cursor/ami-mvp-guest-reliability-a325` (includes the Xin chào removal from the previous branch): `npx vitest run` — 65 files, 301 passed, 1 skipped. `npx tsc --noEmit` passed.

## 0 · Scope map

| Area | Location | Status |
|---|---|---|
| Onboarding | `src/app/onboarding/page.tsx`, `src/components/ViOnboardingFlow.tsx`, `src/lib/viOnboarding.ts` | Family goal starts Dinner with Má — verified in browser |
| Family inbox | `src/lib/familyInbox/missions.ts`, `src/components/familyInbox/FamilyInboxMissionClient.tsx` | Fair vowel choices, understand step, multiple replies — verified in browser for dinner |
| Quick Translate | `src/components/quickTranslate/QuickTranslateClient.tsx`, `src/lib/quickTranslate/` | Addressee changes “Have you eaten yet?” — unit and browser verified |
| Karaoke | `src/app/sing/`, `src/components/karaoke/` | Xin chào removed on parent branch; Hạt Mưa and Ngày Mai played locally earlier |
| Vocab | `src/lib/vocab/store.ts`, `src/app/vocab/` | Existing local store reused; save-to-deck flow not rechecked in this pass |
| Đánh Vần review | `src/app/danh-van/review/DailyReviewClient.tsx` | Due queue inspected; corrected-item timing not rechecked |
| Home / resume | `src/lib/experience/resume.ts` | Family continue path exists; reload persistence not rechecked |

## 1 · Trust and data

| Item | Status | Notes |
|---|---|---|
| 1A karaoke playback controller | deferred | Shared idle/loading/error controller and 8s stall help not started |
| 1A family continue without audio | verified | Button stops speech and unlocks Continue |
| 1B durable vocab | deferred | Tap still auto-saves in Learn; explicit Save contract not changed yet |
| 1C fair vowel question | verified | “correct here” removed; contrast hint hidden until a miss |
| 1D dinner replies | verified | Ate and not-yet accepted with distinct Má follow-ups. Eating branch unit-tested. Southern review still needed |
| 1D heading home and visit branches | implemented but unverified | Two branches each, pending Southern review |
| 1D translate addressee | verified | child/mother/friend change the Vietnamese line. Context change clears the previous result |

## 2–4 · Later phases

| Item | Status |
|---|---|
| Personalized first session beyond family start route | deferred |
| Visual system, scene crops, Home/Learn redesign | deferred |
| Copy cleanup beyond family audio badges | deferred |

## 5 · Verification

- Unit: family grading, translate addressee, onboarding href — passed after the edits above.
- Browser: family onboarding lands on Dinner with Má; negative dinner reply accepted; translate child/Má/friend lines verified locally.
- Production build, iOS Safari, Android Chrome — not run.
- No deploy.

## Gaps

- Dinner, heading-home, and visit reply copy needs native Southern review.
- Guest TTS/translate 401s were not re-measured in this pass. Paid translate stays signed-in.
- Licensed karaoke masters for the two remaining songs were verified earlier on the parent branch, not again after these edits.
