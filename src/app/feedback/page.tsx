import type { Metadata } from "next";

import { AnythingAppShell } from "@/components/AnythingAppShell";

export const metadata: Metadata = {
  title: "Feedback & Roadmap · Archee Anything",
  description: "Share product feedback, bug reports, and mechanical standards requests.",
  alternates: {
    canonical: "https://anything.archee.studio/feedback",
  },
};

export default function FeedbackPage() {
  return <AnythingAppShell />;
}
