import type { ExploreEntry } from "../views/explore";
import { escapeHtml } from "./html";

export interface CreatorProfile {
  handle: string;
  displayName: string;
  bio: string;
  location: string;
  role: string;
  avatarUrl?: string;
  repos: ExploreEntry[];
  totalStars: number;
  totalInstalls: number;
  builtCount: number;
  arcCount: number;
}

const AVATAR_PALETTE: readonly string[] = [
  "#0969da",
  "#1a7f37",
  "#8250df",
  "#bf8700",
  "#cf222e",
  "#0a7b83",
  "#6e40c9",
  "#9a6700",
];

const KNOWN_CREATORS: Readonly<
  Record<
    string,
    { displayName: string; bio: string; location: string; role: string; avatarUrl?: string }
  >
> = {
  archee: {
    displayName: "Archee Canon",
    bio: "Chi tiết cơ khí ISO/DIN/TCVN đã xác minh do Archee Studio duy trì.",
    location: "TP. Hồ Chí Minh",
    role: "Kho chính thức",
  },
  nhankun: {
    displayName: "Nhan Luong",
    bio: "CAD mã nguồn mở, bánh răng tham số và kiểm tra cơ khí trên trình duyệt.",
    location: "TP. Hồ Chí Minh",
    role: "Maintainer",
  },
  biennguy: {
    displayName: "Bien Nguyen",
    bio: "Danh mục chi tiết ghép, ổ lăn và mối ghép chuẩn ISO & TCVN.",
    location: "Việt Nam",
    role: "Contributor",
  },
  anhtri24: {
    displayName: "Tri Nguyen",
    bio: "Bản vẽ kỹ thuật 2D, GD&T và dựng hình CAD tương tác.",
    location: "Việt Nam",
    role: "Contributor",
  },
};

export function assignFallbackOwner(slug: string, index: number): string {
  const lower = slug.toLowerCase();
  if (lower.includes("bearing") || lower.includes("fastener") || lower.includes("bolt")) {
    return "biennguy";
  }
  if (lower.includes("bracket") || lower.includes("mount")) {
    return "nhankun";
  }
  if (lower.includes("planetary") || lower.includes("stage")) {
    return "anhtri24";
  }
  return index % 4 === 1 ? "nhankun" : "archee";
}

export function buildCreatorDirectory(entries: readonly ExploreEntry[]): CreatorProfile[] {
  const grouped = new Map<string, ExploreEntry[]>();
  for (const entry of entries) {
    const existing = grouped.get(entry.owner);
    if (existing) {
      existing.push(entry);
    } else {
      grouped.set(entry.owner, [entry]);
    }
  }

  const profiles: CreatorProfile[] = [];
  for (const [handle, repos] of grouped) {
    const meta = KNOWN_CREATORS[handle.toLowerCase()];
    let totalStars = 0;
    let totalInstalls = 0;
    let builtCount = 0;
    let arcCount = 0;
    for (const repo of repos) {
      totalStars += repo.stars;
      totalInstalls += repo.installs;
      if (repo.verificationTier === "built") builtCount += 1;
      if (repo.verificationTier === "arc") arcCount += 1;
    }
    profiles.push({
      handle,
      displayName: meta?.displayName ?? `@${handle}`,
      bio: meta?.bio ?? "Kỹ sư cơ khí chia sẻ thiết kế .arcl mở trên Archee Anything.",
      location: meta?.location ?? "Global",
      role: meta?.role ?? "Community",
      avatarUrl: meta?.avatarUrl,
      repos,
      totalStars,
      totalInstalls,
      builtCount,
      arcCount,
    });
  }

  profiles.sort((a, b) => b.repos.length - a.repos.length || b.totalStars - a.totalStars);
  return profiles;
}

export function findCreatorByHandle(
  profiles: readonly CreatorProfile[],
  handle: string,
): CreatorProfile | null {
  const target = handle.trim().toLowerCase();
  return profiles.find((p) => p.handle.toLowerCase() === target) ?? null;
}

export function initialsForHandle(handle: string): string {
  const clean = handle.replaceAll(/[^a-zA-Z0-9]/g, "");
  return (clean.slice(0, 2) || "AR").toUpperCase();
}

export function avatarColorForHandle(handle: string): string {
  const clean = handle.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]!;
}

export function resolveAvatarUrl(handle: string, explicit?: string): string | undefined {
  if (explicit && explicit.trim().length > 0) return explicit.trim();
  return KNOWN_CREATORS[handle.trim().toLowerCase()]?.avatarUrl;
}

export function renderAvatarHtml(
  handle: string,
  size: "xs" | "sm" | "md" | "lg" = "sm",
  avatarUrl?: string,
): string {
  const cleanHandle = handle.replace(/^@/, "");
  const initials = escapeHtml(initialsForHandle(cleanHandle));
  const bg = avatarColorForHandle(cleanHandle);
  const url = resolveAvatarUrl(cleanHandle, avatarUrl);
  const safeHandle = escapeHtml(cleanHandle);
  const sizeCls = size === "md" ? "avatar-circle" : `avatar-circle ${size}`;
  if (url) {
    const safeUrl = escapeHtml(url);
    return `<span class="${sizeCls} has-img" style="--avatar-bg:${bg}" title="@${safeHandle}"><img src="${safeUrl}" alt="@${safeHandle}" loading="lazy" decoding="async" /><span class="avatar-fallback" aria-hidden="true">${initials}</span></span>`;
  }
  return `<span class="${sizeCls}" style="--avatar-bg:${bg}" title="@${safeHandle}" aria-hidden="true">${initials}</span>`;
}
