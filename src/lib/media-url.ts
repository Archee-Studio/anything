export function getMediaBaseUrl(): string {
  const raw =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_MEDIA_BASE_URL as string | undefined)
      : undefined;
  return (raw ?? "").trim().replace(/\/+$/, "");
}

export function hasExternalMedia(): boolean {
  return getMediaBaseUrl().length > 0;
}

export function resolveMediaUrl(path: string | undefined): string | undefined {
  if (!path) return undefined;
  if (!path.startsWith("/media/")) return path;
  const base = getMediaBaseUrl();
  if (!base) return undefined;
  return `${base}${path}`;
}
