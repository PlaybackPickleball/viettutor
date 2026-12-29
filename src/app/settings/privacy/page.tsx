import { LessonHeader } from "@/components/lesson/LessonHeader";

export const metadata = { title: "Privacy and audio · ẤMi Viet" };

const STAYS = [
  [
    "Your progress",
    "Lessons, stars, stamps, saved words and recent translations are kept in this browser. Clearing its data removes them.",
  ],
  [
    "Your voice in lessons",
    "Recordings you make to compare by ear play back on this device and are not uploaded.",
  ],
  [
    "AI Live Tutor transcripts",
    "Transcripts stay in this browser only if you choose to save them. You can delete them on the AI Live Tutor screen.",
  ],
  [
    "AI Live Tutor memory",
    "Mistakes and phrases you choose to save stay in this browser so a later conversation can revisit them. You can delete them on the AI Live Tutor screen. Replay clips stay in memory for the conversation and recap only.",
  ],
  ["Your songs", "Music you add to My songs is stored on this device."],
  ["Family Inbox", "The family is made up. Your replies are practice and nobody receives them."],
];

const SENT = [
  [
    "Translations",
    "Text goes to a translation service when you tap Translate or press Enter. Song lyrics go only when you ask to translate them.",
  ],
  [
    "Spoken examples",
    "Words without a recording are sent as text to a voice service, which returns the audio.",
  ],
  [
    "Match automatically",
    "This sends the song’s audio file to be timed. Matching the words yourself does not.",
  ],
  ["Find lyrics", "The song title and artist go to the lyrics library you search."],
  [
    "Scan",
    "The part of the photo you select, and words you ask about, are sent to be read and explained. If that isn’t available, the photo is read on this device.",
  ],
  ["Microphone in Translate", "Your browser turns speech into text, and may use its own online service."],
  [
    "AI Live Tutor",
    "After you start a conversation, your microphone audio or typed replies go to OpenAI, which creates the tutor’s AI voice, captions and recap. We also send your chosen tutor settings, conversation and lesson words, and at most two phrases you saved to revisit. ẤMi Viet does not upload replay clips. Our server keeps your pilot access and the time and cost of each conversation.",
  ],
  ["Word lessons", "Results are also sent to the app’s server. It keeps them only for signed-in accounts."],
];

export default function PrivacyPage() {
  return (
    <div className="studio-shell">
      <LessonHeader backHref="/settings" backLabel="Settings" title="Privacy and audio" />
      <Group title="Stays on this device" rows={STAYS} />
      <Group title="Sent when you use it" rows={SENT} />
    </div>
  );
}

function Group({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <section className="mb-5">
      <h2 className="font-display text-base text-ink">{title}</h2>
      <dl className="mt-2 divide-y divide-[#eee8df] rounded-2xl border border-rule bg-paper">
        {rows.map(([name, detail]) => (
          <div key={name} className="px-4 py-3">
            <dt className="font-semibold text-ink">{name}</dt>
            <dd className="mt-0.5 text-sm text-ink/75">{detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
