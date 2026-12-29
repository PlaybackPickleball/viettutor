# Live AI Tutor pilot

The AI Live Tutor holds a real-time voice conversation over the OpenAI Realtime API (WebRTC). It is off unless configured and is limited to invited pilot learners.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `LIVE_TUTOR_ENABLED` | off | Must be `1`. |
| `OPENAI_API_KEY` | none | Server-only provider key. |
| `DATABASE_URL` | local PGlite | Postgres for access grants and the spend ledger. The published app refuses to run the tutor without it. |
| `LIVE_TUTOR_PILOT_INVITES` | none | `learnerId:code,otherId:code`. Codes are 12–128 characters. With no invites the tutor stays off. |
| `LIVE_TUTOR_WATCHDOG` | required | `external` or `in-process`. See “Deadline”. |
| `LIVE_TUTOR_WATCHDOG_SECRET` | none | Bearer secret, at least 24 characters, for `POST /api/live-tutor/sweep`. Required with `external`. |
| `LIVE_TUTOR_MODEL` | `gpt-realtime-2.1-mini` | Also `gpt-realtime-2.1` or `gpt-realtime-1.5`. Unknown models disable the tutor. There is no automatic fallback to another model. |
| `LIVE_TUTOR_VOICE_FEMALE` | `marin` | Voice for the female tutor. |
| `LIVE_TUTOR_VOICE_MALE` | `cedar` | Voice for the male tutor. |
| `LIVE_TUTOR_TRANSCRIBE_MODEL` | `gpt-live-transcribe` | Learner captions inside the same session. `off` disables them, and the recap then has no corrections. |
| `LIVE_TUTOR_DAILY_MINUTES` | `3` | Per learner per UTC day. |
| `LIVE_TUTOR_MAX_SESSION_SECONDS` | up to `240` | One session’s maximum length. |
| `LIVE_TUTOR_MAX_STARTS_PER_DAY` | `6` | Attempts per learner per day, including failed provider starts. |
| `LIVE_TUTOR_MAX_CONCURRENT` | `3` | Open sessions across all learners. |
| `LIVE_TUTOR_DAILY_BUDGET_USD` | `3` | Global USD budget per UTC day. |
| `LIVE_TUTOR_MONTHLY_BUDGET_USD` | `25` | Global USD budget per UTC month. |
| `LIVE_TUTOR_RESERVE_USD_PER_MINUTE` | `0.10` mini, `0.40` full | Amount reserved per minute of a session. |
| `LIVE_TUTOR_SILENCE_MS` | `1800` | Kept for configuration checks. Hands-free calls now use semantic turn detection, which waits through a mid-sentence pause. |

Any invalid value disables the tutor. Run `npm run build` to apply `migrations/005_live_tutor.sql`.

## Authorize a pilot learner

1. Generate a random code, for example with `openssl rand -hex 16`.
2. Add `learnerId:code` to `LIVE_TUTOR_PILOT_INVITES`. Use a stable, non-personal `learnerId`.
3. Send the code to the learner privately. They enter it once under Practice, then AI Live Tutor.

The server stores only a hash of the resulting device token in `live_tutor_access` and sets an HttpOnly, SameSite=Strict cookie scoped to `/api/live-tutor` for 30 days. Minutes and the one-session limit follow `learnerId`, so clearing the browser or using another device does not reset them. Remove or change an entry to revoke that learner.

## Budget

Starting a session takes a Postgres transaction lock, checks the learner’s minutes, the start limit, concurrency and both global budgets, and reserves minutes and money in the same step. A unique index allows one open session per learner. The learner’s browser never sees the provider call ID.

After creating the call, the server opens a sideband connection to read provider usage. A session ends when its measured cost reaches its reservation. On a clean end the reservation is replaced by the measured cost. If the server could not watch the whole session, the full reservation stays charged. Both reservations and usage are recorded in `live_tutor_sessions`.

Also set a spending limit on the OpenAI project itself.

## Deadline

Every session stores a deadline in Postgres. Within the session request’s lifetime, a background task (`after()`) hangs up the call at that deadline with `POST /v1/realtime/calls/{id}/hangup`, whether or not the browser is still open. If the server cannot attach its sideband, it ends the call.

That background task lasts only as long as the host keeps the function running. Grok Build apps document no cron or durable scheduler, so:

- `LIVE_TUTOR_WATCHDOG=external`: run a scheduler that sends `POST /api/live-tutor/sweep` with `Authorization: Bearer <LIVE_TUTOR_WATCHDOG_SECRET>` once a minute. New sessions are refused if no sweep has arrived in the last 150 seconds. A sweep hangs up any call more than 5 seconds past its deadline, or whose watcher has been silent for 30 seconds.
- `LIVE_TUTOR_WATCHDOG=in-process`: relies on the background task alone. Overdue calls are also swept when an invited learner opens the tutor or starts a session. If the host stops or freezes the function mid-call, the call can outlive its deadline until the next sweep or OpenAI’s own session limit. Use this for local testing or a small pilot you accept this risk for.

## Translation and recap

Captions come from the Realtime session. Show translation uses the course dictionary when the line matches; otherwise it asks the same session for a silent text answer, only while translation is on. The recap is one more silent answer from the same session, returned through a required tool call that points at numbered transcript lines. Both count toward that session’s cost. The provider often reports no input tokens for these silent answers, so the ledger counts at least 300 per translation and 2,000 per recap. Corrections and the goal result appear only when they quote the learner’s captions.

Recap audio uses the course recording when one exists, otherwise the device’s built-in voice. During a conversation and on the recap, each line can be replayed at normal or slower speed. Captured clips stay in memory for that recap only.

## Learning memory

Saved mistakes and useful phrases stay in this browser under `ami-lingua.live-tutor-memory.v1`. The learner chooses what to save. At the start of a later session the app sends at most two of those items, and the tutor weaves one or two into the conversation. The rest of the learner’s history stays out of the session. Saved items can be deleted on the AI Live Tutor screen.

The recap turns corrections into a short hear-then-type or hear-then-say exercise with one retry. Saving a correction also puts the better phrase into My Words for Review. The tutor does not award stars. AI suggestions stay labeled separately from course content.
