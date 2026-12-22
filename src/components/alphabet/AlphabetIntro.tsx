import Link from "next/link";

export function AlphabetIntro() {
  return (
    <section className="ami-card mb-5 px-4 py-5">
      <h2 className="font-display text-2xl text-ink">One Letter, Two Ways to Read It</h2>
      <p className="mt-3 text-sm leading-6 text-ink/70">
        Just like in English, Vietnamese letters have names and sounds. Knowing a letter’s name helps
        you recognize and identify it. Knowing its sound helps you combine letters to read words.
      </p>
      <p className="mt-3 text-sm leading-6 text-ink/70">
        For example, the letter B is called bê, but when we spell the word ba, we use its sound bờ: bờ
        + a = ba.
      </p>
      <p className="mt-3 text-sm leading-6 text-ink/70">
        Learn both, and you’ll discover how Vietnamese words are built.
      </p>
      <p className="mt-3 text-sm leading-6 text-ink/65">
        There are 17 consonant letters with different names and spelling sounds. Q is taught with U as
        QU. C and K share the same basic starting sound and follow different spelling rules. I and Y
        are different letters that can represent the same vowel sound.
      </p>
      <Link href="/danh-van" className="teacher-btn-primary mt-4 w-full text-center">
        Ready to blend? Start Đánh Vần
      </Link>
    </section>
  );
}
