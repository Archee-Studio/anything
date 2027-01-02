import type { Metadata } from "next";

import { AnythingAppShell } from "@/components/AnythingAppShell";

export const metadata: Metadata = {
  title: "Engineers & Contributors · Archee Anything",
  description: "Browse creators publishing verified .arcl mechanical repositories.",
  alternates: {
    canonical: "https://anything.archee.studio/users",
  },
};

export default function UsersPage() {
  return <AnythingAppShell />;
}
