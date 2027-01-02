import type { Metadata } from "next";

import { AnythingAppShell } from "@/components/AnythingAppShell";

export const metadata: Metadata = {
  title: "Explore Mechanical Designs · Archee Anything",
  description: "Explore open .arcl parts, assemblies, 3D previews, 2D drawings, and BOMs.",
  alternates: {
    canonical: "https://anything.archee.studio/explore",
  },
};

export default function ExplorePage() {
  return <AnythingAppShell />;
}
