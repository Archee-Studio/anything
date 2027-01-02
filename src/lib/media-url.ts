import { getMediaBase } from "./env";

export function getMediaBaseUrl(): string {
  return getMediaBase();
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
