import Link from "next/link";

type Props = {
  href?: string;
  size?: "sm" | "lg";
};

export function BrandMark({ href = "/", size = "sm" }: Props) {
  const name = (
    <span
      className={`font-display leading-none text-ink ${size === "lg" ? "text-4xl" : "text-[1.375rem]"}`}
      lang="vi"
    >
      ẤMi <span className="text-coral">Viet</span>
    </span>
  );
  if (!href) return name;
  return (
    <Link href={href} className="inline-flex min-h-11 items-center">
      {name}
    </Link>
  );
}
