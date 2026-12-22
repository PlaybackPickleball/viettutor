import { QuickTranslateClient } from "@/components/quickTranslate/QuickTranslateClient";

export const metadata = {
  title: "Quick Translator · ẤMi Viet",
  description:
    "Translate Vietnamese and English instantly. Learn new words and communicate with confidence.",
};

export default function TranslatePage() {
  return <QuickTranslateClient autofocus />;
}
