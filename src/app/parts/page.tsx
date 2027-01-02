import type { Metadata } from "next";

import { AnythingAppShell } from "@/components/AnythingAppShell";

export const metadata: Metadata = {
  title: "Parametric Workbench · Archee Anything",
  description: "Port-typed ISO/DIN mechanical components with live browser parametric remix.",
  alternates: {
    canonical: "https://anything.archee.studio/parts",
  },
};

export default function PartsPage() {
  return <AnythingAppShell />;
}
