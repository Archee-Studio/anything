import { resolveMediaUrl } from "./media-url";

// Real engineering media & multilingual search metadata (VI / EN / JP / DE / Standards)

export interface RealBuildVideo {
  id: string;
  label: string;
  url: string;
  note: string;
}

export interface RealYouTubeVideo {
  id: string;
  videoId: string;
  title: string;
  titleEn: string;
  author: string;
  role: string;
  roleEn: string;
  url: string;
}

export interface RealDrawingSheet {
  id: string;
  title: string;
  sub: string;
  imgUrl: string;
  pdfUrl: string;
  pdfName: string;
  tag: string;
}

export interface RealMachineMedia {
  thumb3d?: string;
  thumb2d?: string;
  alt2d?: { labelA: string; urlA: string; labelB: string; urlB: string };
  videoUrl?: string;
  realVideos?: readonly RealBuildVideo[];
  webgl?: { jsonUrl: string; binUrl: string; partsCount: number };
  proceduralWebgl?:
    | "winch-de3"
    | "steam-p0003"
    | "stirling-p0006"
    | "gom01-twin-steam"
    | "gom02-factory-steam"
    | "gom04-beam-pump"
    | "gom05-vert-stirling"
    | "gom07-radial-pneumatic"
    | "gom08-toggle-clamp"
    | "lms-tuan44-coupling";
  winch2d?: { assemblyPng: string; assemblyPdf: string; assemblyDwg: string };
  drawingSheets?: readonly RealDrawingSheet[];
  fullPdf?: { url: string; filename: string; pages: number; label: string; labelEn: string };
  youtubeVideos?: readonly RealYouTubeVideo[];
  assetBadge?: string;
  enTitle: string;
  enSummary: string;
  origin?: string;
  searchAliases: readonly string[];
}

export const REAL_MACHINE_MEDIA: Readonly<Record<string, RealMachineMedia>> = {
  "steam-engine-p0003": {
    thumb3d: "/media/steam/steam-P0003-assembly.png",
    thumb2d: "/media/steam/steam-P0003-assembly.png",
    proceduralWebgl: "steam-p0003",
    fullPdf: {
      url: "/media/steam/steam-engine-P0003-full.pdf",
      filename: "InventorWizard-P0003-Vertical-Steam-Engine-44p.pdf",
      pages: 44,
      label: "Trọn bộ bản vẽ A1 + 43 tờ chi tiết A3 (44 trang · InventorWizard P0003)",
      labelEn: "Complete A1 Assembly + 43× A3 Detail Sheets (44 pages · InventorWizard P0003)",
    },
    drawingSheets: [
      {
        id: "steam-a1",
        title: "A1 Top Assembly · 60 Parts",
        sub: "Bản vẽ lắp tổng thể A1 — Vertical Steam Engine with Reverse Gear (anno 1830)",
        imgUrl: "/media/steam/steam-P0003-assembly.png",
        pdfUrl: "/media/steam/steam-engine-P0003-full.pdf",
        pdfName: "InventorWizard-P0003-Vertical-Steam-Engine-44p.pdf",
        tag: "A1 PDF",
      },
      {
        id: "steam-base",
        title: "Sheet 000.001 · Base Cast (Cast Iron)",
        sub: "Thân đế gang đúc — rãnh trượt và gối trục khuỷu",
        imgUrl: "/media/steam/steam-P0003-base-cast.png",
        pdfUrl: "/media/steam/steam-engine-P0003-full.pdf",
        pdfName: "InventorWizard-P0003-Vertical-Steam-Engine-44p.pdf",
        tag: "A3",
      },
      {
        id: "steam-cyl",
        title: "Sheet 000.007 · Cylinder (Cast Iron)",
        sub: "Xi-lanh gang đúc & hộp van trượt hơi nước",
        imgUrl: "/media/steam/steam-P0003-cylinder.png",
        pdfUrl: "/media/steam/steam-engine-P0003-full.pdf",
        pdfName: "InventorWizard-P0003-Vertical-Steam-Engine-44p.pdf",
        tag: "A3",
      },
      {
        id: "steam-flywheel",
        title: "Sheet 000.016 · Flywheel Ø94 (Cast Iron)",
        sub: "Bánh đà gang đúc Ø94 mm 6 nan hoa cong",
        imgUrl: "/media/steam/steam-P0003-flywheel.png",
        pdfUrl: "/media/steam/steam-engine-P0003-full.pdf",
        pdfName: "InventorWizard-P0003-Vertical-Steam-Engine-44p.pdf",
        tag: "A3",
      },
      {
        id: "steam-crosshead",
        title: "Sheet 000.020 · Crosshead (Soft Yellow Brass)",
        sub: "Đầu chữ thập đồng thau vàng trượt trong rãnh dẫn hướng",
        imgUrl: "/media/steam/steam-P0003-crosshead.png",
        pdfUrl: "/media/steam/steam-engine-P0003-full.pdf",
        pdfName: "InventorWizard-P0003-Vertical-Steam-Engine-44p.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-steam-1830",
        videoId: "nOlM9RgAhjQ",
        title: "Động cơ hơi nước đứng có cơ cấu đảo chiều (anno 1830)",
        titleEn: "Vertical Steam Engine with Reverse Gear (anno 1830)",
        author: "Mr. Tesla28",
        role: "Đúng mẫu P0003",
        roleEn: "Exact P0003 Model",
        url: "https://www.youtube.com/watch?v=nOlM9RgAhjQ",
      },
      {
        id: "yt-steam-mini",
        videoId: "6l6EF34G208",
        title: "Chạy thật động cơ hơi nước đứng 1 xi-lanh đảo chiều",
        titleEn: "Mini Vertical Single-Cylinder Steam Engine with Reversing Mechanism",
        author: "ENGINEDIY",
        role: "Chạy thực tế",
        roleEn: "Live Running",
        url: "https://www.youtube.com/watch?v=6l6EF34G208",
      },
      {
        id: "yt-steam-twin",
        videoId: "6yfc5RXeMuc",
        title: "Cơ cấu đảo chiều Stephenson & lắp ráp trục khuỷu",
        titleEn: "Vertical Steam Engine Reverse Gear Assembly & Kinematics",
        author: "EnjoyLinux Lab",
        role: "Lắp ráp & đảo chiều",
        roleEn: "Reverse Linkage",
        url: "https://www.youtube.com/watch?v=6yfc5RXeMuc",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 44p InventorWizard PDF · Reverse Gear",
    enTitle: "Vertical Steam Engine with Reverse Gear (P0003 · anno 1830)",
    enSummary:
      "Authentic 60-part InventorWizard P0003 engine: Cast Iron frame & flywheel, Soft Yellow Brass bearings & crosshead, Soft Tin Bronze piston & slide valve, Copper Stephenson reverse gear, Oak stand — 44-page real blueprint package.",
    origin: "InventorWizard · ME Lab ME2090",
    searchAliases: [
      "steam engine",
      "động cơ hơi nước",
      "reverse gear",
      "đảo chiều",
      "stephenson",
      "P0003",
      "InventorWizard",
      "ME2090",
      "thầy Thịnh",
      "cast iron",
      "brass",
      "bronze",
      "copper",
      "flywheel",
      "ME Lab",
      "蒸気機関",
      "Dampfmaschine",
    ],
  },
  "stirling-engine-p0006": {
    thumb3d: "/media/stirling/stirling-p1.png",
    thumb2d: "/media/stirling/stirling-p1.png",
    proceduralWebgl: "stirling-p0006",
    fullPdf: {
      url: "/media/stirling/stirling-motor-full.pdf",
      filename: "InventorWizard-Horizontal-Stirling-Engine-27p.pdf",
      pages: 27,
      label: "Trọn bộ bản vẽ A2 + 26 tờ chi tiết A3 (27 trang · InventorWizard)",
      labelEn: "Complete A2 Assembly + 26× A3 Detail Sheets (27 pages · InventorWizard)",
    },
    drawingSheets: [
      {
        id: "stir-a2",
        title: "A2 Assembly · 37 Parts (Section A-A / B-B)",
        sub: "Bản vẽ lắp tổng thể A2 mặt cắt A-A / B-B — 37 chi tiết chuẩn InventorWizard",
        imgUrl: "/media/stirling/stirling-p1.png",
        pdfUrl: "/media/stirling/stirling-motor-full.pdf",
        pdfName: "InventorWizard-Horizontal-Stirling-Engine-27p.pdf",
        tag: "A2 PDF",
      },
      {
        id: "stir-base-asm",
        title: "Assembly Base · Standard & Power Cylinder",
        sub: "Cụm bệ máy, gối đỡ và xi-lanh công tác đặt đứng",
        imgUrl: "/media/stirling/stirling-p2.png",
        pdfUrl: "/media/stirling/stirling-motor-full.pdf",
        pdfName: "InventorWizard-Horizontal-Stirling-Engine-27p.pdf",
        tag: "A2",
      },
      {
        id: "stir-he",
        title: "Assembly Heat Exchange Cylinder (9 Fins)",
        sub: "Xi-lanh trao đổi nhiệt thép không gỉ 9 cánh tản nhiệt",
        imgUrl: "/media/stirling/stirling-p3.png",
        pdfUrl: "/media/stirling/stirling-motor-full.pdf",
        pdfName: "InventorWizard-Horizontal-Stirling-Engine-27p.pdf",
        tag: "A3",
      },
      {
        id: "stir-flywheel",
        title: "Sheet · Flywheel (Red Hub + Turned Steel Rim)",
        sub: "Bánh đà 2 vật liệu: may-ơ sơn đỏ & vành thép tiện bóng",
        imgUrl: "/media/stirling/flywheel.png",
        pdfUrl: "/media/stirling/stirling-motor-full.pdf",
        pdfName: "InventorWizard-Horizontal-Stirling-Engine-27p.pdf",
        tag: "A3",
      },
      {
        id: "stir-crank",
        title: "Sheet · Crankshaft (Stainless Steel)",
        sub: "Trục khuỷu thép không gỉ lệch pha 90° Gamma",
        imgUrl: "/media/stirling/crankshaft.png",
        pdfUrl: "/media/stirling/stirling-motor-full.pdf",
        pdfName: "InventorWizard-Horizontal-Stirling-Engine-27p.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-stir-run",
        videoId: "fvkAJ4UvSfU",
        title: "Động cơ nhiệt Stirling nằm ngang chạy thực tế",
        titleEn: "Horizontal Stirling Engine Running Demo",
        author: "ultrabuddi",
        role: "Chạy thực tế",
        roleEn: "Live Running",
        url: "https://www.youtube.com/watch?v=fvkAJ4UvSfU",
      },
      {
        id: "yt-stir-brass",
        videoId: "VRA6O2_nyPs",
        title: "Chế tạo động cơ Stirling đồng thau & bánh đà ngoài xưởng",
        titleEn: "Building a Brass Stirling Engine (Shop Machining)",
        author: "Maverick GEARS",
        role: "Gia công tiện phay",
        roleEn: "Shop Machining",
        url: "https://www.youtube.com/watch?v=VRA6O2_nyPs",
      },
      {
        id: "yt-stir-diy",
        videoId: "T-ngIraUhOk",
        title: "Hướng dẫn gia công từng chi tiết động cơ Stirling",
        titleEn: "Step-by-Step Stirling Engine Fabrication Guide",
        author: "AB-SHOP",
        role: "Chế tạo từng bước",
        roleEn: "Fabrication",
        url: "https://www.youtube.com/watch?v=T-ngIraUhOk",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 27p InventorWizard PDF · 90° Gamma",
    enTitle: "Horizontal Stirling Engine — 90° Gamma Hot Air Motor",
    enSummary:
      "Authentic 37-part InventorWizard hot-air engine: Stainless 9-fin heat exchanger, pure Copper horizontal displacer & crankrod, Soft Yellow Brass crosshead & bearing support, vertical steel power cylinder, crimson-steel flywheel — 27-page real CAD set.",
    origin: "InventorWizard · ME Lab ME2090",
    searchAliases: [
      "stirling",
      "stirling engine",
      "động cơ stirling",
      "động cơ nhiệt",
      "hot air engine",
      "gamma",
      "InventorWizard",
      "ME2090",
      "thầy Thịnh",
      "copper",
      "brass",
      "stainless",
      "flywheel",
      "ME Lab",
      "スターリングエンジン",
      "Stirlingmotor",
    ],
  },
  "tang-toi-keo-de3": {
    thumb3d: "/media/winch/tang-toi-keo-A3.png",
    thumb2d: "/media/winch/tang-toi-keo-A3.png",
    proceduralWebgl: "winch-de3",
    winch2d: {
      assemblyPng: "/media/winch/tang-toi-keo-A3.png",
      assemblyPdf: "/media/winch/tang-toi-keo-A3.pdf",
      assemblyDwg: "/media/winch/tang-toi-keo-A3.dwg",
    },
    youtubeVideos: [
      {
        id: "yt-what-is",
        videoId: "oucfakSXk4c",
        title: "Nguyên lý tang tời cáp kéo nâng tải thực tế",
        titleEn: "How an Electric Wire Rope Hoist Drum Works",
        author: "Mechanical Reference",
        role: "Trực quan nguyên lý",
        roleEn: "What it does",
        url: "https://www.youtube.com/watch?v=oucfakSXk4c",
      },
      {
        id: "yt-anim",
        videoId: "t6BknKM3zmY",
        title: "Hoạt ảnh 3D truyền động & cuốn cáp tang tời",
        titleEn: "Winch Drum 3D Operating Animation",
        author: "AlliedWinches",
        role: "Hoạt ảnh cơ cấu",
        roleEn: "3D Mechanism",
        url: "https://www.youtube.com/watch?v=t6BknKM3zmY",
      },
      {
        id: "yt-machining",
        videoId: "p_W8ftGFnbQ",
        title: "Tiện gia công tang tời kéo thép ngoài xưởng",
        titleEn: "Hoist Drum CNC/Lathe Machining in Shop",
        author: "Watch Wes Work",
        role: "Gia công tiện",
        roleEn: "Drum Machining",
        url: "https://www.youtube.com/watch?v=p_W8ftGFnbQ",
      },
      {
        id: "yt-mfg",
        videoId: "x2OrR0n3NDM",
        title: "Quy trình chế tạo & lắp ráp tời kéo công nghiệp",
        titleEn: "Industrial Winch Manufacturing & Assembly Process",
        author: "Amazing Mechanics",
        role: "Chế tạo & lắp ráp",
        roleEn: "Shop Assembly",
        url: "https://www.youtube.com/watch?v=x2OrR0n3NDM",
      },
    ],
    assetBadge: "WebGL2 3D PBR · A3 TCVN thật · YouTube",
    enTitle: "Cable Hoist Winch Drum — ME2089 (Built from 1× 2D Drawing)",
    enSummary:
      "Full engineering project reconstructed from 1× A3 TCVN 2D drawing (De3_loi_giai): PBR 3D assembly, 8-part BOM, stress & bearing checks, detail drawings, and real YouTube shop references.",
    origin: "ME Lab · ME2089",
    searchAliases: [
      "tang tời kéo",
      "tang toi keo",
      "tời kéo",
      "tời cáp",
      "winch drum",
      "cable winch",
      "hoist drum",
      "cable hoist",
      "ME2089",
      "Đề 3",
      "De3",
      "TCVN",
      "TCVN 2261",
      "6003-Z",
      "GX15-32",
      "C45",
      "CT3",
      "ME Lab",
      "Bách Khoa",
      "ウインチ",
      "ドラム",
      "Seilwinde",
      "Windentrommel",
    ],
  },
  "hop-giam-toc-2-cap": {
    thumb3d: "/media/gearbox-workshop-thumb.jpg",
    thumb2d: "/media/a0.webp",
    alt2d: {
      labelA: "7 kW · 588 mm (hop.svg)",
      urlA: "/media/hop.svg",
      labelB: "15 kW · 722 mm (hop-15kw.svg)",
      urlB: "/media/hop-15kw.svg",
    },
    webgl: {
      jsonUrl: "/media/gearbox-7kw.json",
      binUrl: "/media/gearbox-7kw.bin",
      partsCount: 173,
    },
    realVideos: [
      {
        id: "workshop-3d",
        label: "Hộp 3D trong nhà xưởng thật",
        url: "/media/hop-so-xuong.mp4",
        note: "Video dựng 3D hộp giảm tốc đặt trong không gian nhà xưởng thực tế",
      },
      {
        id: "assembly-step",
        label: "Lắp ghép từng cụm (7 kW → 15 kW)",
        url: "/media/hop-lap-ghep.mp4",
        note: "Trình tự lắp ghép 173 chi tiết thực tế + lan truyền thay đổi 7 kW → 15 kW",
      },
    ],
    assetBadge: "WebGL2 3D · Video xưởng · A0 thật",
    enTitle: "2-Stage Coaxial Spur Gearbox (173 parts)",
    enSummary: "Real Arc 0.1.0 assembly: 7 kW → 15 kW parametric propagation, 1,745/1,745 checks passed, TCVN/ISO A0 sheet.",
    origin: "ME Lab · HCMC",
    searchAliases: [
      "hộp giảm tốc", "bánh răng", "đồng trục", "gearbox", "reducer", "coaxial", "drivetrain",
      "減速機", "歯車", "同軸", "Getriebe", "Stirnradgetriebe", "7 kW", "15 kW", "TCVN", "ISO 53", "DIN 867", "42CrMo4", "173",
      "ME Lab", "Bách Khoa", "ĐH Bách Khoa", "Ho Chi Minh City University of Technology", "ME2089", "Thủ Đức", "TPHCM",
    ],
  },
  "twin-steam-engine-p0001": {
    thumb3d: "/media/gom01/twin-steam-P0001-sheet-1.png",
    thumb2d: "/media/gom01/twin-steam-P0001-sheet-1.png",
    proceduralWebgl: "gom01-twin-steam",
    fullPdf: {
      url: "/media/gom01/twin-steam-P0001-full.pdf",
      filename: "twin-steam-P0001-full.pdf",
      pages: 56,
      label: "Trọn bộ bản vẽ A1 + 55 tờ chi tiết A3 (56 trang · InventorWizard GOM P0001)",
      labelEn: "Complete A1 Assembly + 55× A3 Detail Sheets (56 pages · InventorWizard GOM P0001)",
    },
    drawingSheets: [
      {
        id: "twin-steam-P0001-s1",
        title: "A1 Top Assembly · 59 BOM Items",
        sub: "Bản vẽ lắp tổng thể A1 (tỉ lệ 1:2) — Vertical Twin Steam Engine with Reverse Gear",
        imgUrl: "/media/gom01/twin-steam-P0001-sheet-1.png",
        pdfUrl: "/media/gom01/twin-steam-P0001-full.pdf",
        pdfName: "twin-steam-P0001-full.pdf",
        tag: "A1 PDF",
      },
      {
        id: "twin-steam-P0001-s2",
        title: "Sheet 2 · Base & Main Bearings",
        sub: "Cụm thân bệ thép & gối đỡ trục khuỷu đồng thau vàng",
        imgUrl: "/media/gom01/twin-steam-P0001-sheet-2.png",
        pdfUrl: "/media/gom01/twin-steam-P0001-full.pdf",
        pdfName: "twin-steam-P0001-full.pdf",
        tag: "A3",
      },
      {
        id: "twin-steam-P0001-s3",
        title: "Sheet 3 · Twin Cylinders & Steam Chest",
        sub: "Cụm 2 xi-lanh thép đúc đối xứng & hộp van trượt D-slide",
        imgUrl: "/media/gom01/twin-steam-P0001-sheet-3.png",
        pdfUrl: "/media/gom01/twin-steam-P0001-full.pdf",
        pdfName: "twin-steam-P0001-full.pdf",
        tag: "A3",
      },
      {
        id: "twin-steam-P0001-s4",
        title: "Sheet 4 · Stephenson Reverse Linkage",
        sub: "Cơ cấu đảo chiều Stephenson hai cam lệch tâm bằng đồng đỏ",
        imgUrl: "/media/gom01/twin-steam-P0001-sheet-4.png",
        pdfUrl: "/media/gom01/twin-steam-P0001-full.pdf",
        pdfName: "twin-steam-P0001-full.pdf",
        tag: "A3",
      },
      {
        id: "twin-steam-P0001-s5",
        title: "Sheet 5 · Crankshaft & Flywheel",
        sub: "Trục khuỷu thép không gỉ & bánh đà thép cân bằng động",
        imgUrl: "/media/gom01/twin-steam-P0001-sheet-5.png",
        pdfUrl: "/media/gom01/twin-steam-P0001-full.pdf",
        pdfName: "twin-steam-P0001-full.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-gom01-1",
        videoId: "gzh-lqlmSgg",
        title: "4K | Stephenson Reversing Linkage on Vertical Two-Cylinder Steam Engine",
        titleEn: "4K | Stephenson Reversing Linkage on Vertical Two-Cylinder Steam Engine",
        author: "Retro Techy Nerdy Stuff",
        role: "Đảo chiều Stephenson 4K",
        roleEn: "4K Stephenson Linkage",
        url: "https://www.youtube.com/watch?v=gzh-lqlmSgg",
      },
      {
        id: "yt-gom01-2",
        videoId: "OJ8YujrxUzQ",
        title: "First running of 2 cylinder double acting engine",
        titleEn: "First running of 2 cylinder double acting engine",
        author: "Fred Miller",
        role: "Chạy thử 2 xi-lanh",
        roleEn: "Live Running",
        url: "https://www.youtube.com/watch?v=OJ8YujrxUzQ",
      },
      {
        id: "yt-gom01-3",
        videoId: "3IFC0d0VpBI",
        title: "2 CYLINDER VERTICAL COMPOUND MARINE STEAM ENGINE 1",
        titleEn: "2 CYLINDER VERTICAL COMPOUND MARINE STEAM ENGINE 1",
        author: "Jacques Clabaux",
        role: "Động cơ hàng hải 2 xi-lanh",
        roleEn: "Marine Compound",
        url: "https://www.youtube.com/watch?v=3IFC0d0VpBI",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 56p InventorWizard PDF · 59 BOM",
    enTitle: "Vertical Twin Steam Engine with Reverse Gear (GOM P0001)",
    enSummary: "Authentic 59-row BOM InventorWizard P0001 blueprint (Galba, J., 2010 · 22.687 kg): twin Cast Steel cylinders, Stainless crankshaft, Brass bearings & crossheads, Copper Stephenson reverse gear, Oak stand — 56-page PDF.",
    origin: "InventorWizard · GOM P0001",
    searchAliases: ["twin steam engine", "động cơ hơi nước đôi", "động cơ hơi nước 2 xi-lanh", "reverse gear", "đảo chiều", "stephenson", "P0001", "GOM", "GOM P0001", "InventorWizard", "Galba", "cast steel", "brass", "copper", "steam engine", "ME2090", "ME Lab", "2気筒蒸気機関", "Zweizylinder-Dampfmaschine"],
  },
  "factory-twin-steam-p0002": {
    thumb3d: "/media/gom02/factory-steam-P0002-sheet-1.png",
    thumb2d: "/media/gom02/factory-steam-P0002-sheet-1.png",
    proceduralWebgl: "gom02-factory-steam",
    fullPdf: {
      url: "/media/gom02/factory-steam-P0002-full.pdf",
      filename: "factory-steam-P0002-full.pdf",
      pages: 48,
      label: "Trọn bộ bản vẽ A2 + 47 tờ chi tiết A3 (48 trang · InventorWizard GOM P0002)",
      labelEn: "Complete A2 Assembly + 47× A3 Detail Sheets (48 pages · InventorWizard GOM P0002)",
    },
    drawingSheets: [
      {
        id: "factory-steam-P0002-s1",
        title: "A2 Top Assembly · 30 BOM Items",
        sub: "Bản vẽ lắp tổng thể A2 — Dual Horizontal Steam Engine for Factory Layout",
        imgUrl: "/media/gom02/factory-steam-P0002-sheet-1.png",
        pdfUrl: "/media/gom02/factory-steam-P0002-full.pdf",
        pdfName: "factory-steam-P0002-full.pdf",
        tag: "A2 PDF",
      },
      {
        id: "factory-steam-P0002-s2",
        title: "Sheet 2 · Cylinder Assembly (001.000)",
        sub: "Cụm xi-lanh đôi nằm ngang & bích nối ống hơi M6×0.5",
        imgUrl: "/media/gom02/factory-steam-P0002-sheet-2.png",
        pdfUrl: "/media/gom02/factory-steam-P0002-full.pdf",
        pdfName: "factory-steam-P0002-full.pdf",
        tag: "A3",
      },
      {
        id: "factory-steam-P0002-s3",
        title: "Sheet 3 · Crosshead & Connecting Rod",
        sub: "Cụm đầu chữ thập đồng thau vàng & thanh truyền song hành",
        imgUrl: "/media/gom02/factory-steam-P0002-sheet-3.png",
        pdfUrl: "/media/gom02/factory-steam-P0002-full.pdf",
        pdfName: "factory-steam-P0002-full.pdf",
        tag: "A3",
      },
      {
        id: "factory-steam-P0002-s4",
        title: "Sheet 4 · Rocker Shaft & Eccentrics",
        sub: "Cơ cấu trục lắc, cam lệch tâm & càng gạt van trượt",
        imgUrl: "/media/gom02/factory-steam-P0002-sheet-4.png",
        pdfUrl: "/media/gom02/factory-steam-P0002-full.pdf",
        pdfName: "factory-steam-P0002-full.pdf",
        tag: "A3",
      },
      {
        id: "factory-steam-P0002-s5",
        title: "Sheet 5 · Flywheel & Steam Piping",
        sub: "Bánh đà thép không gỉ 1.497 kg & đường ống đồng cấp/xả hơi",
        imgUrl: "/media/gom02/factory-steam-P0002-sheet-5.png",
        pdfUrl: "/media/gom02/factory-steam-P0002-full.pdf",
        pdfName: "factory-steam-P0002-full.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-gom02-1",
        videoId: "0XLVNQawjyc",
        title: "One Engine Ran This Entire Factory",
        titleEn: "One Engine Ran This Entire Factory",
        author: "Forgotten Engineering",
        role: "Động cơ chạy nhà máy",
        roleEn: "Factory Steam Engine",
        url: "https://www.youtube.com/watch?v=0XLVNQawjyc",
      },
      {
        id: "yt-gom02-2",
        videoId: "cjFBUVPzQpg",
        title: "The Line Shaft — That Powered 100,000 American Factories",
        titleEn: "The Line Shaft — That Powered 100,000 American Factories",
        author: "Iron & Engine",
        role: "Trục truyền động nhà xưởng",
        roleEn: "Line Shaft Drive",
        url: "https://www.youtube.com/watch?v=cjFBUVPzQpg",
      },
      {
        id: "yt-gom02-3",
        videoId: "ZASZV_3F9EM",
        title: "Old Steam Powered Machine Shop 64  Rust on the pulleys",
        titleEn: "Old Steam Powered Machine Shop 64  Rust on the pulleys",
        author: "David Richards",
        role: "Xưởng máy hơi nước cổ",
        roleEn: "Steam Machine Shop",
        url: "https://www.youtube.com/watch?v=ZASZV_3F9EM",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 48p InventorWizard PDF · 10/10 Grade",
    enTitle: "Dual Horizontal Steam Engine for Factory Layout (GOM P0002)",
    enSummary: "Authentic 30-row BOM InventorWizard P0002 blueprint (Galba, J., 2012 · 9.906 kg): dual horizontal cylinders, 1.497 kg stainless flywheel, Brass eccentrics & crossheads, Copper steam pipes — 48-page PDF.",
    origin: "InventorWizard · GOM P0002 (10/10)",
    searchAliases: ["factory steam engine", "dual horizontal steam engine", "động cơ hơi nước nằm ngang", "nhà máy hơi nước", "line shaft", "P0002", "GOM", "GOM P0002", "InventorWizard", "Galba", "10/10", "flywheel", "brass", "copper", "ME2090", "ME Lab", "横型蒸気機関", "liegende Dampfmaschine"],
  },
  "beam-engine-pump-p0004": {
    thumb3d: "/media/gom04/beam-pump-P0004-sheet-1.png",
    thumb2d: "/media/gom04/beam-pump-P0004-sheet-1.png",
    proceduralWebgl: "gom04-beam-pump",
    fullPdf: {
      url: "/media/gom04/beam-pump-P0004-full.pdf",
      filename: "beam-pump-P0004-full.pdf",
      pages: 44,
      label: "Trọn bộ bản vẽ A1 + 43 tờ chi tiết A3 (44 trang · InventorWizard GOM P0004)",
      labelEn: "Complete A1 Assembly + 43× A3 Detail Sheets (44 pages · InventorWizard GOM P0004)",
    },
    drawingSheets: [
      {
        id: "beam-pump-P0004-s1",
        title: "A1 Top Assembly · 51 BOM Items",
        sub: "Bản vẽ lắp tổng thể A1 — Beam Engine with Centrifugal Pump",
        imgUrl: "/media/gom04/beam-pump-P0004-sheet-1.png",
        pdfUrl: "/media/gom04/beam-pump-P0004-full.pdf",
        pdfName: "beam-pump-P0004-full.pdf",
        tag: "A1 PDF",
      },
      {
        id: "beam-pump-P0004-s2",
        title: "Sheet 2 · Base, Column & Walking Beam",
        sub: "Đế máy 190×74 mm, trụ đứng & đòn gánh ngang (walking beam)",
        imgUrl: "/media/gom04/beam-pump-P0004-sheet-2.png",
        pdfUrl: "/media/gom04/beam-pump-P0004-full.pdf",
        pdfName: "beam-pump-P0004-full.pdf",
        tag: "A3",
      },
      {
        id: "beam-pump-P0004-s3",
        title: "Sheet 3 · Steam Cylinder & Slide Valve",
        sub: "Xi-lanh hơi nước đứng, hộp van trượt & cam lệch tâm",
        imgUrl: "/media/gom04/beam-pump-P0004-sheet-3.png",
        pdfUrl: "/media/gom04/beam-pump-P0004-full.pdf",
        pdfName: "beam-pump-P0004-full.pdf",
        tag: "A3",
      },
      {
        id: "beam-pump-P0004-s4",
        title: "Sheet 4 · V-Belt Pulley Drive",
        sub: "Cụm puly & truyền động đai thang kéo bơm ly tâm",
        imgUrl: "/media/gom04/beam-pump-P0004-sheet-4.png",
        pdfUrl: "/media/gom04/beam-pump-P0004-full.pdf",
        pdfName: "beam-pump-P0004-full.pdf",
        tag: "A3",
      },
      {
        id: "beam-pump-P0004-s5",
        title: "Sheet 5 · Centrifugal Pump Assembly",
        sub: "Bơm ly tâm: vỏ xoắn ốc, bánh công tác & ống hút/xả",
        imgUrl: "/media/gom04/beam-pump-P0004-sheet-5.png",
        pdfUrl: "/media/gom04/beam-pump-P0004-full.pdf",
        pdfName: "beam-pump-P0004-full.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-gom04-1",
        videoId: "wAIJ_5GPRhY",
        title: "A BALANCE BEAM STEAM ENGINE WITH CENTRIFUGAL PUMP  - 1",
        titleEn: "A BALANCE BEAM STEAM ENGINE WITH CENTRIFUGAL PUMP  - 1",
        author: "Jacques Clabaux",
        role: "Chạy thật động cơ đòn gánh",
        roleEn: "Live Beam Engine",
        url: "https://www.youtube.com/watch?v=wAIJ_5GPRhY",
      },
      {
        id: "yt-gom04-2",
        videoId: "rpGFLRAyBDM",
        title: "Blueprints Steam Engine with Horizontal Beam and Centrifugal Pump 3D animation video",
        titleEn: "Blueprints Steam Engine with Horizontal Beam and Centrifugal Pump 3D animation video",
        author: "MECHANICAL LIFE",
        role: "Hoạt ảnh 3D bơm ly tâm",
        roleEn: "3D Pump Animation",
        url: "https://www.youtube.com/watch?v=rpGFLRAyBDM",
      },
      {
        id: "yt-gom04-3",
        videoId: "6Ys-Qz4t2B4",
        title: "Solidworks Tutorial Steam engine with Horizontal beam and Centrifugal Pump",
        titleEn: "Solidworks Tutorial Steam engine with Horizontal beam and Centrifugal Pump",
        author: "CAD CAM TUTORIAL BY MAHTABALAM",
        role: "Hướng dẫn CAD SolidWorks",
        roleEn: "CAD Tutorial",
        url: "https://www.youtube.com/watch?v=6Ys-Qz4t2B4",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 44p InventorWizard PDF · 51 BOM",
    enTitle: "Beam Engine with Centrifugal Pump (GOM P0004)",
    enSummary: "Authentic 51-row BOM InventorWizard P0004 blueprint (Galba, J., 2010 · 10.645 kg): horizontal walking beam steam engine driving a centrifugal pump via V-belt pulley — 44-page PDF.",
    origin: "InventorWizard · GOM P0004",
    searchAliases: ["beam engine", "centrifugal pump", "động cơ đòn gánh", "bơm ly tâm", "walking beam", "V-belt", "P0004", "GOM", "GOM P0004", "InventorWizard", "Galba", "steam pump", "ME2090", "ME Lab", "ビームエンジン", "遠心ポンプ", "Balancierdampfmaschine", "Kreiselpumpe"],
  },
  "vertical-stirling-p0005": {
    thumb3d: "/media/gom05/vertical-stirling-P0005-sheet-1.png",
    thumb2d: "/media/gom05/vertical-stirling-P0005-sheet-1.png",
    proceduralWebgl: "gom05-vert-stirling",
    fullPdf: {
      url: "/media/gom05/vertical-stirling-P0005-full.pdf",
      filename: "vertical-stirling-P0005-full.pdf",
      pages: 32,
      label: "Trọn bộ bản vẽ A2 + 31 tờ chi tiết A3 (32 trang · InventorWizard GOM P0005)",
      labelEn: "Complete A2 Assembly + 31× A3 Detail Sheets (32 pages · InventorWizard GOM P0005)",
    },
    drawingSheets: [
      {
        id: "vertical-stirling-P0005-s1",
        title: "A2 Top Assembly · 39 BOM Items",
        sub: "Bản vẽ lắp tổng thể A2 (tỉ lệ 1:1) — Vertical Stirling Engine with Glass Dome",
        imgUrl: "/media/gom05/vertical-stirling-P0005-sheet-1.png",
        pdfUrl: "/media/gom05/vertical-stirling-P0005-full.pdf",
        pdfName: "vertical-stirling-P0005-full.pdf",
        tag: "A2 PDF",
      },
      {
        id: "vertical-stirling-P0005-s2",
        title: "Sheet 2 · Oak Standard & Stainless Base",
        sub: "Bệ đỡ gỗ sồi & tấm đế thép không gỉ",
        imgUrl: "/media/gom05/vertical-stirling-P0005-sheet-2.png",
        pdfUrl: "/media/gom05/vertical-stirling-P0005-full.pdf",
        pdfName: "vertical-stirling-P0005-full.pdf",
        tag: "A3",
      },
      {
        id: "vertical-stirling-P0005-s3",
        title: "Sheet 3 · Double Glass Heater Dome",
        sub: "Chụp thủy tinh đôi (Inner & Outer Heater Dome) chịu nhiệt",
        imgUrl: "/media/gom05/vertical-stirling-P0005-sheet-3.png",
        pdfUrl: "/media/gom05/vertical-stirling-P0005-full.pdf",
        pdfName: "vertical-stirling-P0005-full.pdf",
        tag: "A3",
      },
      {
        id: "vertical-stirling-P0005-s4",
        title: "Sheet 4 · Power Cylinder & Brass Fittings",
        sub: "Xi-lanh công tác & chi tiết dẫn hướng đồng thau vàng",
        imgUrl: "/media/gom05/vertical-stirling-P0005-sheet-4.png",
        pdfUrl: "/media/gom05/vertical-stirling-P0005-full.pdf",
        pdfName: "vertical-stirling-P0005-full.pdf",
        tag: "A3",
      },
      {
        id: "vertical-stirling-P0005-s5",
        title: "Sheet 5 · Crankshaft & Flywheel",
        sub: "Trục khuỷu & bánh đà quán tính cân bằng chuyển động",
        imgUrl: "/media/gom05/vertical-stirling-P0005-sheet-5.png",
        pdfUrl: "/media/gom05/vertical-stirling-P0005-full.pdf",
        pdfName: "vertical-stirling-P0005-full.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-gom05-1",
        videoId: "RscWC8jt_Nc",
        title: "【1】VO2製 バーチカル スターリングエンジン NEW Version 7（検：Stirling engine・Stirlingmotor・Vertical・ミニチュア・エンジン）",
        titleEn: "【1】VO2製 バーチカル スターリングエンジン NEW Version 7（検：Stirling engine・Stirlingmotor・Vertical・ミニチュア・エンジン）",
        author: "ABC science japan",
        role: "Stirling đứng chạy thật",
        roleEn: "Vertical Stirling Run",
        url: "https://www.youtube.com/watch?v=RscWC8jt_Nc",
      },
      {
        id: "yt-gom05-2",
        videoId: "JEmSfXkDF7M",
        title: "Fully Working Stirling Engine",
        titleEn: "Fully Working Stirling Engine",
        author: "VisioRacer",
        role: "Động cơ nhiệt Stirling",
        roleEn: "Working Stirling",
        url: "https://www.youtube.com/watch?v=JEmSfXkDF7M",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 32p InventorWizard PDF · 39 BOM",
    enTitle: "Vertical Stirling Engine with Glass Dome (GOM P0005)",
    enSummary: "Authentic 39-row BOM InventorWizard P0005 blueprint (Galba, J., 2009): vertical hot-air Stirling engine with double glass heater dome, oak stand, stainless base & brass fittings — 32-page PDF.",
    origin: "InventorWizard · GOM P0005",
    searchAliases: ["vertical stirling", "stirling glass dome", "động cơ stirling đứng", "chụp thủy tinh", "hot air engine", "P0005", "GOM", "GOM P0005", "InventorWizard", "Galba", "glass dome", "oak", "ME2090", "ME Lab", "バーチカルスターリングエンジン", "vertikaler Stirlingmotor"],
  },
  "radial-pneumatic-p0007": {
    thumb3d: "/media/gom07/radial-pneumatic-P0007-sheet-1.png",
    thumb2d: "/media/gom07/radial-pneumatic-P0007-sheet-1.png",
    proceduralWebgl: "gom07-radial-pneumatic",
    fullPdf: {
      url: "/media/gom07/radial-pneumatic-P0007-full.pdf",
      filename: "radial-pneumatic-P0007-full.pdf",
      pages: 24,
      label: "Trọn bộ bản vẽ A2 + 23 tờ chi tiết A3 (24 trang · InventorWizard GOM P0007)",
      labelEn: "Complete A2 Assembly + 23× A3 Detail Sheets (24 pages · InventorWizard GOM P0007)",
    },
    drawingSheets: [
      {
        id: "radial-pneumatic-P0007-s1",
        title: "A2 Top Assembly · 27 BOM Items",
        sub: "Bản vẽ lắp tổng thể A2 (tỉ lệ 1:2) — 6 Cylinder Radial Engine (Pneumatic)",
        imgUrl: "/media/gom07/radial-pneumatic-P0007-sheet-1.png",
        pdfUrl: "/media/gom07/radial-pneumatic-P0007-full.pdf",
        pdfName: "radial-pneumatic-P0007-full.pdf",
        tag: "A2 PDF",
      },
      {
        id: "radial-pneumatic-P0007-s2",
        title: "Sheet 2 · Aluminum-6061 Crankcase",
        sub: "Các-te nhôm 6061 gia công CNC & gối 3× ổ bi SKF 6001",
        imgUrl: "/media/gom07/radial-pneumatic-P0007-sheet-2.png",
        pdfUrl: "/media/gom07/radial-pneumatic-P0007-full.pdf",
        pdfName: "radial-pneumatic-P0007-full.pdf",
        tag: "A3",
      },
      {
        id: "radial-pneumatic-P0007-s3",
        title: "Sheet 3 · Radial Cylinders (×6)",
        sub: "6 xi-lanh nhôm 6061 bố trí hình sao 60° & gioăng đầu xi-lanh",
        imgUrl: "/media/gom07/radial-pneumatic-P0007-sheet-3.png",
        pdfUrl: "/media/gom07/radial-pneumatic-P0007-full.pdf",
        pdfName: "radial-pneumatic-P0007-full.pdf",
        tag: "A3",
      },
      {
        id: "radial-pneumatic-P0007-s4",
        title: "Sheet 4 · Master & Articulated Rods",
        sub: "Cơ cấu thanh truyền chính & thanh truyền phụ đồng bộ",
        imgUrl: "/media/gom07/radial-pneumatic-P0007-sheet-4.png",
        pdfUrl: "/media/gom07/radial-pneumatic-P0007-full.pdf",
        pdfName: "radial-pneumatic-P0007-full.pdf",
        tag: "A3",
      },
      {
        id: "radial-pneumatic-P0007-s5",
        title: "Sheet 5 · Rotary Air Distributor",
        sub: "Van phân phối khí nén quay đồng trục với trục khuỷu",
        imgUrl: "/media/gom07/radial-pneumatic-P0007-sheet-5.png",
        pdfUrl: "/media/gom07/radial-pneumatic-P0007-full.pdf",
        pdfName: "radial-pneumatic-P0007-full.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-gom07-1",
        videoId: "jNK1hpcUcLI",
        title: "6-Cylinder Radial Air Engine with 4 to 1 P.T.O.",
        titleEn: "6-Cylinder Radial Air Engine with 4 to 1 P.T.O.",
        author: "Rick Taylor",
        role: "Chạy thật 6 xi-lanh hình sao",
        roleEn: "Live 6-Cyl Radial",
        url: "https://www.youtube.com/watch?v=jNK1hpcUcLI",
      },
      {
        id: "yt-gom07-2",
        videoId: "Q0LgMebOkmk",
        title: "6 cylinder radial engine using air",
        titleEn: "6 cylinder radial engine using air",
        author: "Kevin Veverka",
        role: "Động cơ khí nén Radial",
        roleEn: "Air Radial Run",
        url: "https://www.youtube.com/watch?v=Q0LgMebOkmk",
      },
      {
        id: "yt-gom07-3",
        videoId: "SpKGQpE9x7E",
        title: "Pneumatic 6 Cylinder Radial Engine",
        titleEn: "Pneumatic 6 Cylinder Radial Engine",
        author: "Officina Virtuale",
        role: "Hoạt ảnh 3D Radial 6 xi-lanh",
        roleEn: "3D Radial Animation",
        url: "https://www.youtube.com/watch?v=SpKGQpE9x7E",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 24p InventorWizard PDF · 27 BOM",
    enTitle: "6-Cylinder Radial Pneumatic Engine (GOM P0007)",
    enSummary: "Authentic 27-row BOM InventorWizard P0007 blueprint (Galba, J., 2011 · 11.85 kg): 6-cylinder Aluminum-6061 radial air engine with 3× SKF 6001 bearings & rotary air valve — 24-page PDF.",
    origin: "InventorWizard · GOM P0007",
    searchAliases: ["radial engine", "pneumatic radial", "6 cylinder radial", "động cơ hình sao", "động cơ khí nén", "SKF 6001", "Aluminum-6061", "P0007", "GOM", "GOM P0007", "InventorWizard", "Galba", "ME2090", "ME Lab", "星型エンジン", "Sternmotor", "Druckluftmotor"],
  },
  "toggle-clamp-p0008": {
    thumb3d: "/media/gom08/toggle-clamp-P0008-sheet-1.png",
    thumb2d: "/media/gom08/toggle-clamp-P0008-sheet-1.png",
    proceduralWebgl: "gom08-toggle-clamp",
    fullPdf: {
      url: "/media/gom08/toggle-clamp-P0008-full.pdf",
      filename: "toggle-clamp-P0008-full.pdf",
      pages: 11,
      label: "Trọn bộ bản vẽ A3 + 10 tờ chi tiết (11 trang · InventorWizard GOM P0008)",
      labelEn: "Complete A3 Assembly + 10 Detail Sheets (11 pages · InventorWizard GOM P0008)",
    },
    drawingSheets: [
      {
        id: "toggle-clamp-P0008-s1",
        title: "A3 Top Assembly · 14 BOM Items",
        sub: "Bản vẽ lắp tổng thể A3 (tỉ lệ 1:1) — Manual Toggle Clamp 0–75 mm",
        imgUrl: "/media/gom08/toggle-clamp-P0008-sheet-1.png",
        pdfUrl: "/media/gom08/toggle-clamp-P0008-full.pdf",
        pdfName: "toggle-clamp-P0008-full.pdf",
        tag: "A3 PDF",
      },
      {
        id: "toggle-clamp-P0008-s2",
        title: "Sheet 2 · Clamp Base (000.001)",
        sub: "Tấm đế kẹp thép cắt laser & đệm cách khoảng 000.002",
        imgUrl: "/media/gom08/toggle-clamp-P0008-sheet-2.png",
        pdfUrl: "/media/gom08/toggle-clamp-P0008-full.pdf",
        pdfName: "toggle-clamp-P0008-full.pdf",
        tag: "A3",
      },
      {
        id: "toggle-clamp-P0008-s3",
        title: "Sheet 3 · Toggle Links & Pivot Pins",
        sub: "Cơ cấu đòn bẩy 4 khâu qua điểm chết tự hãm",
        imgUrl: "/media/gom08/toggle-clamp-P0008-sheet-3.png",
        pdfUrl: "/media/gom08/toggle-clamp-P0008-full.pdf",
        pdfName: "toggle-clamp-P0008-full.pdf",
        tag: "A3",
      },
      {
        id: "toggle-clamp-P0008-s4",
        title: "Sheet 4 · Handle & Grip",
        sub: "Tay cầm thao tác nhanh & lực kẹp giữ phôi",
        imgUrl: "/media/gom08/toggle-clamp-P0008-sheet-4.png",
        pdfUrl: "/media/gom08/toggle-clamp-P0008-full.pdf",
        pdfName: "toggle-clamp-P0008-full.pdf",
        tag: "A3",
      },
      {
        id: "toggle-clamp-P0008-s5",
        title: "Sheet 5 · Fasteners & Hardware",
        sub: "Bu-lông, đai ốc, chốt bản lề tiêu chuẩn ISO/DIN",
        imgUrl: "/media/gom08/toggle-clamp-P0008-sheet-5.png",
        pdfUrl: "/media/gom08/toggle-clamp-P0008-full.pdf",
        pdfName: "toggle-clamp-P0008-full.pdf",
        tag: "A3",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-gom08-1",
        videoId: "2YtJTnU0wd4",
        title: "how does a toggle clamp work",
        titleEn: "how does a toggle clamp work",
        author: "Unlocked Engineering",
        role: "Nguyên lý tự hãm kẹp nhanh",
        roleEn: "Toggle Clamp Principle",
        url: "https://www.youtube.com/watch?v=2YtJTnU0wd4",
      },
      {
        id: "yt-gom08-2",
        videoId: "uLFfE_TMxOY",
        title: "⚡ Toggle Clamp Mechanism in SolidWorks | How It Works Step by Step",
        titleEn: "⚡ Toggle Clamp Mechanism in SolidWorks | How It Works Step by Step",
        author: "3D Mechanical Design",
        role: "Hoạt ảnh SolidWorks Toggle Clamp",
        roleEn: "SolidWorks Animation",
        url: "https://www.youtube.com/watch?v=uLFfE_TMxOY",
      },
    ],
    assetBadge: "WebGL2 3D PBR · 11p InventorWizard PDF · 14 BOM",
    enTitle: "Manual Toggle Clamp 0–75 mm (GOM P0008)",
    enSummary: "Authentic 14-row BOM InventorWizard P0008 blueprint (Galba, J., 2012 · 0.528 kg): over-center self-locking manual clamp with 0–75 mm jaw range — 11-page PDF.",
    origin: "InventorWizard · GOM P0008",
    searchAliases: ["toggle clamp", "manual clamp", "đồ gá kẹp", "kẹp nhanh", "tự hãm", "over-center", "0-75mm", "P0008", "GOM", "GOM P0008", "InventorWizard", "Galba", "fixture", "jig", "ME2090", "ME Lab", "トグルクランプ", "Schnellspanner"],
  },
  "de2-hk241-gearbox": {
    thumb3d: "/media/de2-gearbox/de2-hk241-A3.png",
    thumb2d: "/media/de2-gearbox/de2-hk241-A3.png",
    winch2d: {
      assemblyPng: "/media/de2-gearbox/de2-hk241-A3.png",
      assemblyPdf: "/media/de2-gearbox/de2-hk241-A3.pdf",
      assemblyDwg: "/media/de2-gearbox/de2-hk241-A3.dwg",
    },
    fullPdf: {
      url: "/media/de2-gearbox/de2-hk241-A3.pdf",
      filename: "de2-hk241-A3.pdf",
      pages: 1,
      label: "Bản vẽ lắp A3 đáp án + DWG gốc (Đề thi cuối kỳ ME2089 HK241)",
      labelEn: "A3 Solution Sheet + Native DWG (ME2089 HK241 Final Exam)",
    },
    drawingSheets: [
      {
        id: "de2-a3",
        title: "A3 Assembly Solution · 15 BOM Items",
        sub: "Bản vẽ lắp hộp giảm tốc 1 cấp tỉ lệ 1:1 — Khoảng cách trục A = 80 +0.1/0, u = 3.0",
        imgUrl: "/media/de2-gearbox/de2-hk241-A3.png",
        pdfUrl: "/media/de2-gearbox/de2-hk241-A3.pdf",
        pdfName: "de2-hk241-A3.pdf",
        tag: "A3 PDF/DWG",
      },
      {
        id: "de2-exam",
        title: "Official Exam Sheet · 17/12/2024",
        sub: "Đề thi cuối kỳ ME2089 HK241 (Đề 2) — ĐH Bách Khoa TP.HCM",
        imgUrl: "/media/de2-gearbox/de2-hk241-de-thi.png",
        pdfUrl: "/media/de2-gearbox/de2-hk241-de-thi.pdf",
        pdfName: "de2-hk241-de-thi.pdf",
        tag: "Đề thi",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-de2-1",
        videoId: "N0AEdBFkB98",
        title: "SolidWorks tutorial Spur Gear Assembly & Animation",
        titleEn: "SolidWorks tutorial Spur Gear Assembly & Animation",
        author: "CAD CAM TUTORIAL BY MAHTABALAM",
        role: "Lắp ráp bánh răng trụ",
        roleEn: "Spur Gear Assembly",
        url: "https://www.youtube.com/watch?v=N0AEdBFkB98",
      },
      {
        id: "yt-de2-2",
        videoId: "uzyYt8b9njc",
        title: "Spur Gear Assembly in SolidWorks (Gear Mate Animation Tutorial)",
        titleEn: "Spur Gear Assembly in SolidWorks (Gear Mate Animation Tutorial)",
        author: "CAD CAM 23",
        role: "Hoạt ảnh Gear Mate 3D",
        roleEn: "Gear Mate Animation",
        url: "https://www.youtube.com/watch?v=uzyYt8b9njc",
      },
      {
        id: "yt-de2-3",
        videoId: "3WellEZ1VvE",
        title: "Designing a Reduction Spur Gear Box Made Easy: Step-by-Step Tutorial  | design with ajay |",
        titleEn: "Designing a Reduction Spur Gear Box Made Easy: Step-by-Step Tutorial  | design with ajay |",
        author: "DesignWithAjay",
        role: "Thiết kế hộp giảm tốc 1 cấp",
        roleEn: "Reducer Design",
        url: "https://www.youtube.com/watch?v=3WellEZ1VvE",
      },
    ],
    assetBadge: "2D-Only · Single Projection · A3 PDF/DWG thật · Đề thi HK241",
    enTitle: "Single-Stage Spur Gearbox — ME2089 HK241 Final Exam (Đề 2)",
    enSummary: "Authentic ME Lab ME2089 HK241 exam solution (17/12/2024): 15-part single-stage spur gearbox (m=2, Z1=20, Z2=60, A=80+0.1/0), A3 PDF/DWG + official exam sheet. Intentionally 2D-only (single section view, no guessed 3D).",
    origin: "ME Lab · LMS ME2089 HK241",
    searchAliases: ["de2", "đề 2", "hk241", "hộp giảm tốc 1 cấp", "single-stage gearbox", "spur gearbox", "đề thi", "LMS", "ME2089", "ME Lab", "Bách Khoa", "TCVN", "Ø47H7", "Ø62H7", "Ø32H7/k6", "m=2", "Z20", "Z60", "A=80", "DWG", "一段減速機", "einstufiges Stirnradgetriebe"],
  },
  "me2089-no01-bearing": {
    thumb3d: "/media/no01-bearing/me2089-no01-A3.png",
    thumb2d: "/media/no01-bearing/me2089-no01-A3.png",
    winch2d: {
      assemblyPng: "/media/no01-bearing/me2089-no01-A3.png",
      assemblyPdf: "/media/no01-bearing/me2089-no01-A3.pdf",
      assemblyDwg: "/media/no01-bearing/me2089-no01-A3.dwg",
    },
    fullPdf: {
      url: "/media/no01-bearing/me2089-no01-A3.pdf",
      filename: "me2089-no01-A3.pdf",
      pages: 1,
      label: "Bản vẽ lắp A3 đáp án + DWG gốc (Đề No.01 ME2089 HK242)",
      labelEn: "A3 Solution Sheet + Native DWG (ME2089 HK242 Exam No.01)",
    },
    drawingSheets: [
      {
        id: "no01-a3",
        title: "A3 Assembly Solution · 12 BOM Items",
        sub: "Cụm trục – ổ bi 206 – bánh răng (m=4, Z=25) & mặt cắt A-A tỉ lệ 2:1",
        imgUrl: "/media/no01-bearing/me2089-no01-A3.png",
        pdfUrl: "/media/no01-bearing/me2089-no01-A3.pdf",
        pdfName: "me2089-no01-A3.pdf",
        tag: "A3 PDF/DWG",
      },
      {
        id: "no01-exam",
        title: "Official Exam Sheet · 17/05/2025",
        sub: "Đề thi ME2089 HK242 No.01 — ĐH Bách Khoa TP.HCM",
        imgUrl: "/media/no01-bearing/me2089-no01-de-thi.png",
        pdfUrl: "/media/no01-bearing/me2089-no01-de-thi.pdf",
        pdfName: "me2089-no01-de-thi.pdf",
        tag: "Đề thi",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-no01-1",
        videoId: "ba_GHCmExjU",
        title: "Oil seal replacement on gear reducers with solid output shaft - video 3",
        titleEn: "Oil seal replacement on gear reducers with solid output shaft - video 3",
        author: "Motovario Group",
        role: "Thay phớt chắn dầu trục ra",
        roleEn: "Oil Seal Replacement",
        url: "https://www.youtube.com/watch?v=ba_GHCmExjU",
      },
      {
        id: "yt-no01-2",
        videoId: "Rb3uIZdzVio",
        title: "ASSEMBLY PROCESS with Bearings and Oil seals Details of Premium make Bevel Helical gear box VB3 250",
        titleEn: "ASSEMBLY PROCESS with Bearings and Oil seals Details of Premium make Bevel Helical gear box VB3 250",
        author: "Rb Gtech.(RB Gear Tech)",
        role: "Lắp ổ bi & phớt hộp số",
        roleEn: "Bearing & Seal Assembly",
        url: "https://www.youtube.com/watch?v=Rb3uIZdzVio",
      },
    ],
    assetBadge: "2D-Only · Single Projection · A3 PDF/DWG thật · Đề thi HK242",
    enTitle: "Shaft–Bearing–Gear Assembly — ME2089 HK242 Exam No.01",
    enSummary: "Authentic ME Lab ME2089 HK242 exam solution (17/05/2025): 12-part bearing 206 + oil seal 28×45×8 + spur gear (m=4, Z=25) assembly with Section A-A (2:1), A3 PDF/DWG + exam sheet. Intentionally 2D-only (single section view, no guessed 3D).",
    origin: "ME Lab · LMS ME2089 HK242",
    searchAliases: ["no01", "no.01", "hk242", "cụm trục ổ bi", "shaft bearing gear", "ổ bi 206", "phớt 28x45x8", "đề thi", "LMS", "ME2089", "ME Lab", "Bách Khoa", "TCVN 2261", "GX 15-32", "Ø62H7", "Ø30k6", "Ø20H7/k6", "DWG", "軸受組立", "Wellenlagerung"],
  },
  "hk251-worm-shaft": {
    thumb3d: "/media/hk251/hk251-vn-146.png",
    thumb2d: "/media/hk251/hk251-vn-146.png",
    fullPdf: {
      url: "/media/hk251/hk251-vn-146.pdf",
      filename: "hk251-vn-146.pdf",
      pages: 1,
      label: "Đáp án chính thức VN (146 mm) — Thầy Thân Trọng Khánh Đạt (HK.251)",
      labelEn: "Official Solution Sheet VN (146 mm) — Dr. Khanh Dat (HK.251)",
    },
    drawingSheets: [
      {
        id: "hk251-vn",
        title: "Official Answer · VN (146 mm)",
        sub: "Đáp án HK.251 bản tiếng Việt — Cụm trục vít m=4, Z=25, ổ 208 & 7208",
        imgUrl: "/media/hk251/hk251-vn-146.png",
        pdfUrl: "/media/hk251/hk251-vn-146.pdf",
        pdfName: "hk251-vn-146.pdf",
        tag: "Đáp án VN",
      },
      {
        id: "hk251-en",
        title: "Official Answer · EN (146 mm)",
        sub: "Đáp án HK.251 bản tiếng Anh — Worm Gear Shaft Assembly (Dr. Khanh Dat)",
        imgUrl: "/media/hk251/hk251-en-146.png",
        pdfUrl: "/media/hk251/hk251-en-146.pdf",
        pdfName: "hk251-en-146.pdf",
        tag: "Đáp án EN",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-hk251-1",
        videoId: "pslL4xoIC_I",
        title: "Worm Wheel Shaft Bearing कैसे निकालें और लगाएं? | Complete Gearbox Practical Guide.",
        titleEn: "Worm Wheel Shaft Bearing कैसे निकालें और लगाएं? | Complete Gearbox Practical Guide.",
        author: "MECHANICAL ENGINEERING SKILLS",
        role: "Tháo lắp ổ bi trục vít",
        roleEn: "Worm Shaft Bearing",
        url: "https://www.youtube.com/watch?v=pslL4xoIC_I",
      },
      {
        id: "yt-hk251-2",
        videoId: "9pl4V5BXtuU",
        title: "WORM GEARBOX WPA DISMANTLING & REASSEMBLE | BDG 10703 SESSION 2024/2025 | S1 G2",
        titleEn: "WORM GEARBOX WPA DISMANTLING & REASSEMBLE | BDG 10703 SESSION 2024/2025 | S1 G2",
        author: "KidWho",
        role: "Bảo dưỡng hộp giảm tốc trục vít",
        roleEn: "Worm Gearbox Assembly",
        url: "https://www.youtube.com/watch?v=9pl4V5BXtuU",
      },
    ],
    assetBadge: "2D-Only · Single Projection · Đáp án VN/EN · Thang chấm 11 mục",
    enTitle: "Worm Gear Shaft Assembly — ME2089 HK251 (Dr. Khanh Dat)",
    enSummary: "Official ME Lab ME2089 HK251 solution by Thầy Thân Trọng Khánh Đạt: 10-part worm shaft (m=4, Z=25, span 146 mm, 2×7208 DB/O left + 1×208 right, M35 locknut, M14 thread) with full 11-item grading rubric (10.0 pts). Intentionally 2D-only (single section view, no guessed 3D).",
    origin: "ME Lab · Thầy Khánh Đạt (ME2089 HK251)",
    searchAliases: ["hk251", "khánh đạt", "thầy khánh đạt", "thầy đạt", "thân trọng khánh đạt", "đáp án", "rubric", "trục vít", "worm shaft", "7208", "208", "M35", "M14", "146 mm", "LMS", "ME2089", "đề thi", "ME Lab", "Bách Khoa", "Ø40k6", "Ø80H7", "ウォーム軸", "Schneckenwelle"],
  },
  "me2090-tuan44-coupling": {
    thumb3d: "/media/tuan44/tuan44-lap.png",
    thumb2d: "/media/tuan44/tuan44-lap.png",
    proceduralWebgl: "lms-tuan44-coupling",
    fullPdf: {
      url: "/media/tuan44/tuan44-ban-ve-lap.pdf",
      filename: "tuan44-ban-ve-lap.pdf",
      pages: 1,
      label: "Bản vẽ lắp Tuần 44 — Khớp nối đĩa Ø140 & Bộ truyền (Thầy Nguyễn Vũ Thịnh)",
      labelEn: "Week 44 Assembly Drawing — Flanged Coupling Ø140 & Gear Drives (Dr. Nguyen Vu Thinh)",
    },
    drawingSheets: [
      {
        id: "tuan44-lap",
        title: "Assembly Sheet · Tuần 44 (Bản vẽ lắp)",
        sub: "Bài 3 Khớp nối đĩa Ø140 + Bài 4 Bánh răng nón/trục vít & Bánh răng trụ",
        imgUrl: "/media/tuan44/tuan44-lap.png",
        pdfUrl: "/media/tuan44/tuan44-ban-ve-lap.pdf",
        pdfName: "tuan44-ban-ve-lap.pdf",
        tag: "Bản vẽ lắp",
      },
      {
        id: "tuan44-ct",
        title: "Detail Sheet · Tuần 44 (Bản vẽ chi tiết)",
        sub: "Tờ bài tập chi tiết ME2090 Tuần 44 — Thầy Nguyễn Vũ Thịnh",
        imgUrl: "/media/tuan44/tuan44-ct.png",
        pdfUrl: "/media/tuan44/tuan44-ban-ve-chi-tiet.pdf",
        pdfName: "tuan44-ban-ve-chi-tiet.pdf",
        tag: "Chi tiết",
      },
    ],
    youtubeVideos: [
      {
        id: "yt-tuan44-1",
        videoId: "1UljG93IhGk",
        title: "Flange Rigid coupling (English version) | Mech ALI EP4 #coupling #handtool #education",
        titleEn: "Flange Rigid coupling (English version) | Mech ALI EP4 #coupling #handtool #education",
        author: "PnK ConneXt",
        role: "Khớp nối đĩa cứng (Flange)",
        roleEn: "Flange Coupling",
        url: "https://www.youtube.com/watch?v=1UljG93IhGk",
      },
      {
        id: "yt-tuan44-2",
        videoId: "g5wcylxDcHw",
        title: "Flange Coupling",
        titleEn: "Flange Coupling",
        author: "BEST MECHANICAL ENGINEERING",
        role: "Nguyên lý khớp nối mặt bích",
        roleEn: "Coupling Overview",
        url: "https://www.youtube.com/watch?v=g5wcylxDcHw",
      },
      {
        id: "yt-tuan44-3",
        videoId: "9iokFWME1n4",
        title: "Mechanism for Bevel Gear Coupling - Mechanical Mechanisms -Mechanical Principles - ميكانيزمات #Gears",
        titleEn: "Mechanism for Bevel Gear Coupling - Mechanical Mechanisms -Mechanical Principles - ميكانيزمات #Gears",
        author: "Mechanical Design Masters",
        role: "Cơ cấu bánh răng nón",
        roleEn: "Bevel Gear Mechanism",
        url: "https://www.youtube.com/watch?v=9iokFWME1n4",
      },
    ],
    assetBadge: "WebGL2 3D PBR (Pure Bài 3 Ø140) · Tuần 44 PDF · Thầy Thịnh ME2090",
    enTitle: "Flanged Coupling Ø140 & Gear/Worm Drives — ME2090 Week 44 (Dr. Thinh)",
    enSummary: "Authentic ME Lab ME2090 Week 44 assignment by Thầy Nguyễn Vũ Thịnh: 16-item BOM. 3D renders ONLY Pure Bài 3 Ø140 Flanged Rigid Coupling (full multi-view + isometric reference, no invented stands or stitched Bài 4b gear); Bài 4 bevel/worm/helical/spur notes stay strictly on the 2D sheets.",
    origin: "ME Lab · Thầy Nguyễn Vũ Thịnh (ME2090)",
    searchAliases: ["tuan44", "tuần 44", "thầy thịnh", "thịnh", "nguyễn vũ thịnh", "khớp nối đĩa", "flanged coupling", "Ø140", "bánh răng nón", "trục vít", "bài 3", "bài 4", "LMS", "ME2090", "đề thi", "ME Lab", "Bách Khoa", "フランジ継手", "Scheibenkupplung"],
  },
};

export function getRealMachineMedia(slug: string): RealMachineMedia | undefined {
  const raw = REAL_MACHINE_MEDIA[slug];
  if (!raw) return undefined;
  const thumb3d = resolveMediaUrl(raw.thumb3d);
  const thumb2d = resolveMediaUrl(raw.thumb2d);
  const videoUrl = resolveMediaUrl(raw.videoUrl);
  const alt2dA = resolveMediaUrl(raw.alt2d?.urlA);
  const alt2dB = resolveMediaUrl(raw.alt2d?.urlB);
  const alt2d =
    raw.alt2d && alt2dA && alt2dB
      ? { labelA: raw.alt2d.labelA, urlA: alt2dA, labelB: raw.alt2d.labelB, urlB: alt2dB }
      : undefined;
  const webglJson = resolveMediaUrl(raw.webgl?.jsonUrl);
  const webglBin = resolveMediaUrl(raw.webgl?.binUrl);
  const webgl =
    raw.webgl && webglJson && webglBin
      ? { jsonUrl: webglJson, binUrl: webglBin, partsCount: raw.webgl.partsCount }
      : undefined;
  const winchPng = resolveMediaUrl(raw.winch2d?.assemblyPng);
  const winchPdf = resolveMediaUrl(raw.winch2d?.assemblyPdf);
  const winchDwg = resolveMediaUrl(raw.winch2d?.assemblyDwg);
  const winch2d =
    raw.winch2d && winchPng && winchPdf && winchDwg
      ? { assemblyPng: winchPng, assemblyPdf: winchPdf, assemblyDwg: winchDwg }
      : undefined;
  const drawingSheets = raw.drawingSheets
    ?.map((sheet) => {
      const imgUrl = resolveMediaUrl(sheet.imgUrl);
      const pdfUrl = resolveMediaUrl(sheet.pdfUrl);
      if (!imgUrl || !pdfUrl) return null;
      return { ...sheet, imgUrl, pdfUrl };
    })
    .filter((s): s is RealDrawingSheet => s !== null);
  const fullPdfUrl = resolveMediaUrl(raw.fullPdf?.url);
  const fullPdf = raw.fullPdf && fullPdfUrl ? { ...raw.fullPdf, url: fullPdfUrl } : undefined;
  const realVideos = raw.realVideos
    ?.map((v) => {
      const url = resolveMediaUrl(v.url);
      return url ? { ...v, url } : null;
    })
    .filter((v): v is RealBuildVideo => v !== null);

  return {
    ...raw,
    thumb3d,
    thumb2d,
    alt2d,
    videoUrl,
    realVideos: realVideos && realVideos.length > 0 ? realVideos : undefined,
    webgl,
    winch2d,
    drawingSheets: drawingSheets && drawingSheets.length > 0 ? drawingSheets : undefined,
    fullPdf,
  };
}

export type UiLang = "vi" | "en";

export function readUiLang(): UiLang {
  try {
    if (typeof window === "undefined" || !window.localStorage) return "vi";
    return window.localStorage.getItem("archee-lang") === "vi" ? "vi" : "en";
  } catch {
    return "vi";
  }
}

export function formatCostM(raw: string, lang: "vi" | "en"): string {
  if (lang === "en") {
    return raw.replace(/triệu\s*[₫đ]/gi, "M VND");
  }
  return raw;
}

const DRAWING_TAG_EN: Readonly<Record<string, string>> = {
  "Đề thi": "Exam Sheet",
  "Đáp án VN": "Solution VN",
  "Đáp án EN": "Solution EN",
  "Bản vẽ lắp": "Assembly",
  "Chi tiết": "Detail Sheet",
};

export function formatDrawingTag(tag: string, lang: UiLang): string {
  if (lang === "en") {
    return DRAWING_TAG_EN[tag] ?? tag;
  }
  return tag;
}

export function setUiLang(lang: UiLang): void {
  try {
    window.localStorage.setItem("archee-lang", lang);
  } catch {
    // ignore
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
  }
}
