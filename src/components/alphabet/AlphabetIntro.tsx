import Link from "next/link";

export function AlphabetIntro() {
  return (
    <section className="ami-card px-4 py-4">
      <h2 className="font-display text-xl text-ink">One letter, two ways to say it</h2>
      <p className="mt-2 text-ink/80">
        Every letter has a name and a sound. The letter B is called <span lang="vi">bê</span>, but you read it
        as <span lang="vi">bờ</span>: <span lang="vi">bờ + a = ba</span>.
      </p>
      <p className="mt-2 text-sm text-ink/75">
        For 17 consonants the name and the sound are different. Q always comes with U. C and K share a sound,
        and so do I and Y.
      </p>
      <Link href="/danh-van" className="text-link mt-1">
        Ready to blend? Start Đánh Vần
      </Link>
    </section>
  );
}
