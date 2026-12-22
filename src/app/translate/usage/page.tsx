import { TranslateUsageClient } from "./TranslateUsageClient";

export const metadata = {
  title: "Translation usage · ẤMi Viet",
  description: "Admin translation usage.",
  robots: { index: false, follow: false },
};

export default function TranslateUsagePage() {
  return <TranslateUsageClient />;
}
