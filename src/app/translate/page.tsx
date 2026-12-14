import { QuickTranslateClient } from "@/components/quickTranslate/QuickTranslateClient";

export const metadata = {
  title: "Quick Translate · ÁMi Lingua",
  description: "EN ↔ VI quick translate — lesson lexicon first, short sentences.",
};

export default function TranslatePage() {
  return <QuickTranslateClient autofocus />;
}
