import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";

export default function EnglishCourseLayout({ children }: { children: ReactNode }) {
  if (!ENGLISH_COURSE_ENABLED) redirect("/");
  return children;
}
