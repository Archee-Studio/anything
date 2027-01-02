"use client";

import { useEffect, useRef } from "react";

import { mountCloudflareAnalytics } from "@/lib/analytics";
import { mountAnythingApp } from "@/lib/anything-app";

export function AnythingAppShell() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    mountCloudflareAnalytics(document);
    const dispose = mountAnythingApp(root);
    return () => {
      dispose();
      root.innerHTML = "";
    };
  }, []);

  return <div id="app" ref={rootRef} className="app-shell" />;
}
