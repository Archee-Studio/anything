export function getApiBase(): string {
  const configured =
    typeof process !== "undefined"
      ? (process.env.NEXT_PUBLIC_API_BASE ?? process.env.VITE_API_BASE)
      : undefined;
  if (typeof configured === "string" && configured.trim().length > 0) {
    return configured.trim();
  }
  if (typeof process !== "undefined" && process.env.NODE_ENV === "development") {
    return "https://api.tryarchee.tech";
  }
  return "https://api.archee.studio";
}

export function getMediaBase(): string {
  const raw =
    typeof process !== "undefined"
      ? (process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? process.env.VITE_MEDIA_BASE_URL)
      : undefined;
  return typeof raw === "string" ? raw.trim().replace(/\/+$/, "") : "";
}

export function getCfBeaconToken(): string {
  const envToken =
    typeof process !== "undefined"
      ? (process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? process.env.VITE_CF_BEACON_TOKEN)
      : undefined;
  return typeof envToken === "string" ? envToken.trim() : "";
}
