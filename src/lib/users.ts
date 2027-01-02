import type { ExploreEntry } from "../views/explore";

export interface CreatorProfile {
  handle: string;
  displayName: string;
  bio: string;
  location: string;
  role: string;
  repos: ExploreEntry[];
  totalStars: number;
  totalInstalls: number;
  builtCount: number;
  arcCount: number;
}

const KNOWN_CREATORS: Readonly<
  Record<string, { displayName: string; bio: string; location: string; role: string }>
> = {
  archee: {
    displayName: "Archee Canon",
    bio: "Chi tiết cơ khí ISO/DIN/TCVN đã xác minh và các cụm lắp tham chiếu do Archee Studio duy trì.",
    location: "TP. Hồ Chí Minh",
    role: "Kho chính thức",
  },
  nhankun: {
    displayName: "Nhan Luong",
    bio: "Công cụ CAD mã nguồn mở, bánh răng tham số và quy trình kiểm tra cơ khí ngay trên trình duyệt.",
    location: "TP. Hồ Chí Minh",
    role: "Người duy trì",
  },
  biennguy: {
    displayName: "Bien Nguyen",
    bio: "Danh mục chi tiết ghép, ổ lăn và mối ghép trục–lỗ chuẩn hóa theo ISO & TCVN.",
    location: "Việt Nam",
    role: "Đóng góp tiêu chuẩn",
  },
  anhtri24: {
    displayName: "Tri Nguyen",
    bio: "Bản vẽ kỹ thuật 2D, ghi chú GD&T và pipeline dựng hình CAD tương tác.",
    location: "Việt Nam",
    role: "Đóng góp bản vẽ",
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
      location: meta?.location ?? "Toàn cầu",
      role: meta?.role ?? "Kỹ sư cộng đồng",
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
