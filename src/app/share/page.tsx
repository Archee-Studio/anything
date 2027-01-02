import type { Metadata } from "next";

import { AnythingAppShell } from "@/components/AnythingAppShell";

export const metadata: Metadata = {
  title: "Share a Mechanical Design · Archee Anything",
  description: "Draft and preview .arcl source code and build CLI publish commands.",
  alternates: {
    canonical: "https://anything.archee.studio/share",
  },
};

export default function SharePage() {
  return <AnythingAppShell />;
}
