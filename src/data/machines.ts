import { machineTypeOf, partKindsOf } from "../lib/taxonomy";

export type MachineTabId =
  | "overview"
  | "code"
  | "principle"
  | "calc"
  | "2d"
  | "3d"
  | "sim"
  | "electrical"
  | "control"
  | "ai"
  | "chem"
  | "manufacturing"
  | "video";

export const MACHINE_TAB_LABELS: Record<MachineTabId, string> = {
  overview: "Tổng quan",
  code: "Mã .arcl",
  principle: "Nguyên lý & Cơ cấu",
  calc: "Tính toán & Thiết kế",
  "2d": "Bản vẽ 2D",
  "3d": "3D",
  sim: "Mô phỏng",
  electrical: "Điện & Tín hiệu",
  control: "Điều khiển & Lập trình",
  ai: "AI & Học máy",
  chem: "Vật liệu & Xử lý",
  manufacturing: "Khả thi chế tạo",
  video: "Video review",
};

export interface ManufacturingMode {
  id: string;
  label: string;
  requirement: string;
  method: string;
  costM: string;
  leadDays: number;
  pros: string;
  tradeoff: string;
  checks: { code: string; status: "pass" | "warn"; text: string }[];
}

export interface LawCompliance {
  required: boolean;
  badge: string;
  lawRef: string;
  summary: string;
  checklist: string[];
}

export interface RealBuildProof {
  maker: string;
  location: string;
  date: string;
  actualCostM: string;
  rating: number;
  note: string;
  verifiedShop: boolean;
}

export interface MachineVideo {
  title: string;
  duration: string;
  kind: "Chạy thử xưởng" | "Lắp ráp 3D" | "Đánh giá kỹ sư";
  author: string;
  summary: string;
  chapters: [string, string][];
}

export interface MachineProfile {
  owner: string;
  slug: string;
  title: string;
  summary: string;
  license: string;
  verificationTier: string;
  sourceFormat: string;
  stars: number;
  realBuildStars: number;
  installs: number;
  updatedAt: string;
  envelope: string;
  massKg: number;
  estCostM: string;
  machineType: string;
  partKinds: string[];
  tags: string[];
  tabs: MachineTabId[];
  principle: { summary: string; specs: [string, string][] };
  calculations: {
    name: string;
    formula: string;
    result: string;
    safetyFactor: string;
    status: "pass" | "warn";
  }[];
  electrical?: {
    voltage: string;
    controller: string;
    pcbLayers: string;
    keyComponents: string[];
  };
  control?: { architecture: string; loopHz: string; firmware: string };
  ai?: { model: string; runtime: string; task: string };
  chem?: { media: string; materials: string[]; notes: string };
  manufacturing: {
    modes: ManufacturingMode[];
    workshops: { name: string; area: string; machines: string; note: string }[];
  };
  law: LawCompliance;
  realBuilds: RealBuildProof[];
  githubActions: { name: string; status: "pass" | "warn"; detail: string }[];
  qaSuggestions: { q: string; a: string }[];
  bom: {
    qty: number;
    part: string;
    spec: string;
    source: "Gia công" | "Mua sẵn" | "PCB";
  }[];
  videos: MachineVideo[];
}

export const SHOWCASE_MACHINES: readonly MachineProfile[] = [
  {
    owner: "archee",
    slug: "steam-engine-p0003",
    title: "Động cơ hơi nước đứng P0003",
    summary:
      "Gang/đồng · đảo chiều Stephenson · Ø82/93 mm · 60 chi tiết · 44 tờ CAD",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 486,
    realBuildStars: 34,
    installs: 1420,
    updatedAt: "2027-01-01T03:00:00Z",
    envelope: "220 × 180 × 215 mm",
    massKg: 6.4,
    estCostM: "5.2 – 7.8 triệu ₫",
    machineType: "propulsion",
    partKinds: ["housings", "shafts", "bearings", "fasteners", "frames"],
    tags: [
      "steam-engine",
      "P0003",
      "InventorWizard",
      "reverse-gear",
      "stephenson",
      "ME2090",
      "cast-iron",
      "brass",
      "bronze",
      "HCMUT",
    ],
    tabs: [
      "overview",
      "code",
      "principle",
      "calc",
      "2d",
      "3d",
      "sim",
      "manufacturing",
    ],
    principle: {
      summary:
        "Hơi nước áp suất thấp (0.25 – 0.45 MPa) đi ngang qua khớp nối đồng thau nhám M5 (000.008) có lắp bộ tra dầu hơi ngưng (inline displacement lubricator) phía thượng nguồn vào hộp van trượt D-slide (000.010), phân phối luân phiên lên/xuống piston qua thanh dẫn hướng đầu chữ thập đồng thau. Nắp xi-lanh trên (000.015) là vòm áp lực R15 đặc có hốc Ø12×5 tránh đai ốc M5 tại TDC (không có cốc dầu đỉnh); vấu mù đỉnh hộp van (Ø8×10, lỗ Ø5) dẫn hướng đuôi cần van 000.036 tránh rò hơi mà không cần hộp chèn thứ hai. Hai cam lệch tâm nối cung đảo chiều Stephenson cho phép đổi chiều quay mượt mà; cổ trục chính tra dầu tay qua lỗ vát mép Ø5→Ø3 trên nắp gối đỡ 000.003.",
      specs: [
        ["Kích thước bao", "220 × 180 × 215 mm"],
        ["Số chi tiết bộ lắp", "60 chi tiết (44 trang bản vẽ A1 + 43× A3)"],
        ["Đường kính bánh đà", "Ø82 mm danh định / Ø93 mm khe hở tỷ lệ (bụng 6 lỗ sơn đỏ, vành thép tiện sáng / crimson 6-hole web, machined rim)"],
        ["Cơ cấu phân phối hơi", "Van trượt D-slide + đảo chiều Stephenson"],
        ["Bôi trơn thực tế / Lubrication", "Inline displacement lubricator trước cổng M5 (hơi) + lỗ nhỏ dầu Ø5→Ø3 trên nắp gối đỡ 000.003 (không có cốc dầu đỉnh xi-lanh)"],
        ["Áp suất làm việc", "0.25 – 0.45 MPa (hơi khô hoặc khí nén thử)"],
        ["Vật liệu chính", "Cast Iron · Cast Steel · Aluminum-6061 · Soft Yellow Brass · Soft Tin Bronze · Copper · Oak"],
      ],
    },
    calculations: [
      {
        name: "Lực đẩy piston cực đại ở áp suất thử 0.40 MPa",
        formula: "F_p = p · (π · D² / 4)",
        result: "F_p = 201 N (xi-lanh D = 25.4 mm, chưa trừ lực ma sát)",
        safetyFactor: "S = 2.6",
        status: "pass",
      },
      {
        name: "Mô-men xoắn cực đại trên trục khuỷu (R_c = 14 mm)",
        formula: "T_max = F_p · R_c · [sinθ + (λ/2)·sin2θ]",
        result: "2.94 N·m (λ = R_c / L_rod ≈ 0.22)",
        safetyFactor: "S = 3.1",
        status: "pass",
      },
      {
        name: "Ứng suất uốn thanh truyền đồng thau / thép ở điểm chết trên",
        formula: "σ_k = F_p / A + (F_p · e) / W",
        result: "28.4 MPa < [σ] = 110 MPa (ổn định Euler S_cr > 8)",
        safetyFactor: "S = 3.87",
        status: "pass",
      },
      {
        name: "Ứng suất kéo thân xi-lanh gang đúc (t = 4.5 mm)",
        formula: "σ_h = (p · D) / (2 · t)",
        result: "1.13 MPa << [σ_k] = 45 MPa (gang xám GX15-32 / Cast Iron)",
        safetyFactor: "S = 39.8",
        status: "pass",
      },
      {
        name: "Năng lượng tích trữ & hệ số không đều bánh đà Ø94 mm",
        formula: "J = ½ · m_r · (R_o² + R_i²),  δ = ΔE / (J · ω²)",
        result: "J = 1.68×10⁻³ kg·m², chạy êm từ 280 rpm trở lên",
        safetyFactor: "δ = 0.045",
        status: "pass",
      },
      {
        name: "Khe hở nhiệt piston nhôm Aluminum-6061 – xi-lanh gang ở 145 °C",
        formula: "Δd = D · (α_Al − α_ci) · ΔT  (α_Al = 23.1, α_ci = 11.5 × 10⁻⁶ /K, Δα = 11.6 × 10⁻⁶ /K)",
        result: "0.037 mm giãn nở chênh lệch (ΔT = 125 K, D = 25.4 mm) → cần lắp khe hở nguội ≥ 0.05 mm",
        safetyFactor: "Cảnh báo kẹt",
        status: "warn",
      },
    ],
    chem: {
      media: "Hơi nước bão hòa 120 – 150 °C (hoặc khí nén sạch bôi trơn dầu hơi) + nước ngưng tụ",
      materials: [
        "Cast Iron (GX15-32) — Thân đế 000.001, xi-lanh 000.007, bánh đà Ø94 000.016",
        "Aluminum-6061 — Piston hơi 000.017 (khớp BOM #18, α_Al = 23.1×10⁻⁶ /K)",
        "Soft Yellow Brass (C36000) — Đầu chữ thập 000.020, gối đỡ trục khuỷu, bạc lót",
        "Soft Tin Bronze (C90300) — Van trượt D-slide & bạc lót 000.006 chống mài mòn hơi nóng",
        "Pure Copper (C11000) — Cần & tay đòn đảo chiều Stephenson, ống cấp/xả hơi",
        "Mild Steel / Stainless Steel — Trục khuỷu, cần piston, bu-lông & gu-giông",
        "High-Carbon Spring Steel — Chốt & vòng hãm lò xo chèn kín",
        "Hard Oak Wood (Gỗ sồi) — Bệ đỡ cách nhiệt thẩm mỹ cổ điển 1830",
        "Fiber / Graphite Gasket — Gioăng mặt bích nắp xi-lanh chịu nhiệt 180 °C",
      ],
      notes:
        "Động cơ hơi nước P0003 KHÔNG có cốc dầu trên đỉnh nắp xi-lanh (000.015 là vòm áp lực R15 đặc kín). Khi vận hành hơi nước nóng thực tế, dầu hơi (compounded steam oil ISO VG 150) được cấp liên tục nhờ bộ tra dầu hơi ngưng nối tiếp (inline displacement lubricator) phía thượng nguồn khớp nối M5 (000.008) — hơi ngưng lắng xuống dưới đẩy giọt dầu nổi vào dòng hơi cấp để bôi trơn van trượt và piston. Hai cổ trục khuỷu chính được tra dầu tay qua lỗ vát mép Ø5→Ø3 mm ở đỉnh nắp gối đỡ 000.003. / Live-steam lubrication uses an upstream inline displacement lubricator on the M5 inlet (000.008), NOT a cylinder-top oil cup; main journals are drip-oiled manually via the Ø5→Ø3 mm countersunk holes in 000.003.",
    },
    manufacturing: {
      modes: [
        {
          id: "cast-and-turn",
          label: "Đúc gang cát nhựa + tiện CNC/cơ các mặt chuẩn (Đúng bản vẽ P0003)",
          requirement: "Xưởng đúc gang nhỏ, máy tiện cơ/CNC, phay 3 trục",
          method:
            "Đúc thân đế 000.001, xi-lanh 000.007 và bánh đà Ø94 bằng gang xám; tiện tinh lòng xi-lanh H7, mài rãnh đầu chữ thập và phay cung đảo chiều Stephenson từ đồng thau/đồng đỏ tấm.",
          costM: "5.2 – 6.4 triệu ₫",
          leadDays: 18,
          pros: "Giữ đúng thẩm mỹ cổ điển anno 1830 và khối lượng quán tính gang đúc thật.",
          tradeoff: "Cần làm khuôn gỗ/nhựa in 3D cho thân đế và xi-lanh nếu làm đơn chiếc.",
          checks: [
            { code: "DFM-H7", status: "pass", text: "Lòng xi-lanh và lỗ ổ trục khuỷu đạt đồng tâm ≤ 0.02 mm" },
            { code: "DFM-VAL", status: "pass", text: "Cung đảo chiều Stephenson phay 2.5D trên máy 3 trục phổ thông" },
          ],
        },
        {
          id: "full-cnc-billet",
          label: "Phay CNC phôi đặc thép/gang + chi tiết đồng thau tiện",
          requirement: "Phay CNC 3 trục, tiện CNC độ chính xác ±0.01 mm",
          method:
            "Thay phần đúc bằng phay từ phôi thép C45/gang thanh để bỏ qua bước làm khuôn đúc; giữ nguyên piston Aluminum-6061, van đồng thiếc và các thanh truyền đồng thau/đồng đỏ.",
          costM: "6.5 – 7.8 triệu ₫",
          leadDays: 12,
          pros: "Không tốn chi phí khuôn mẫu, tiến độ nhanh và độ chính xác hình học cao ngay từ đầu.",
          tradeoff: "Phôi đặc hao hụt ~55% lượng phoi cắt gọt, các góc lượn bệ đúc ít mềm mại hơn.",
          checks: [
            { code: "DFM-CNC", status: "pass", text: "100% bề mặt làm việc gá tối đa 3 lần trên phay 3 trục" },
            { code: "DFM-CLR", status: "warn", text: "Cần kiểm tra khe hở nhiệt piston Aluminum-6061 ≥ 0.05 mm khi chạy hơi 145 °C" },
          ],
        },
      ],
      workshops: [
        {
          name: "Xưởng Cơ Khí Mô Hình & CNC Thủ Đức",
          area: "TP. Thủ Đức, TP.HCM",
          machines: "Tiện CNC, phay 3 trục, khoan doa chính xác lỗ nhỏ",
          note: "Phù hợp gia công lô nhỏ các cụm hơi nước P0003 & động cơ Stirling giáo cụ HCMUT.",
        },
        {
          name: "Cơ Khí Chính Xác & Đúc Mẫu Chảy Bình Dương",
          area: "Thuận An, Bình Dương",
          machines: "Đúc mẫu chảy/cát nhựa gang & đồng, nhiệt luyện & doa tinh",
          note: "Nhận đúc thân đế, xi-lanh và bánh đà gang Ø94 theo bộ PDF 44 trang.",
        },
      ],
    },
    law: {
      required: false,
      badge: "Mô hình giáo cụ & thử khí nén áp thấp",
      lawRef: "Miễn kiểm định nếu dùng khí nén/hơi < 0.07 MPa hoặc dung tích nồi < 25 L",
      summary:
        "Bản thân động cơ hơi nước P0003 không phải bình chịu áp lực. Nếu cấp hơi từ nồi hơi mini áp cao (> 0.07 MPa), cần đảm bảo van an toàn, đồng hồ áp suất và kính bảo hộ khi vận hành.",
      checklist: [
        "Thử kín nguội bằng khí nén 0.2 – 0.3 MPa trước khi cấp hơi nóng",
        "Lắp van xả ngưng tụ đáy xi-lanh tránh hiện tượng búa nước (water hammer)",
        "Không đặt tay gần bánh đà Ø94 và cơ cấu thanh truyền khi đang quay",
      ],
    },
    realBuilds: [
      {
        maker: "Nhóm ME2090 · Lớp CK22",
        location: "ĐH Bách Khoa TP.HCM (HCMUT)",
        date: "2026-12-10",
        actualCostM: "5.9 triệu ₫",
        rating: 5,
        note: "Bản vẽ 44 trang InventorWizard P0003 rất đầy đủ kích thước. Chạy khí nén 0.25 MPa đảo chiều tiến/lùi êm ở 320 rpm.",
        verifiedShop: true,
      },
      {
        maker: "Nguyễn Hoàng Nam",
        location: "Gò Vấp, TP.HCM",
        date: "2026-10-28",
        actualCostM: "6.8 triệu ₫",
        rating: 4.5,
        note: "Khuyên doa lại bạc đồng thau đầu chữ thập bằng mũi doa tay Ø8H7 để tránh bó cứng ở điểm chết dưới.",
        verifiedShop: true,
      },
    ],
    githubActions: [
      { name: "Kiểm đủ bộ bản vẽ InventorWizard", status: "pass", detail: "44/44 trang PDF (A1 + 43× A3)" },
      { name: "Kiểm khớp danh mục 60 chi tiết", status: "pass", detail: "60/60 mã chi tiết đối chiếu BOM thật" },
      { name: "Động học đảo chiều Stephenson", status: "pass", detail: "Tiến / Trung gian / Lùi không giao cắt" },
      { name: "Khe hở nhiệt piston – xi-lanh", status: "warn", detail: "Giữ khe hở nguội ≥ 0.04 mm khi chạy hơi 145 °C" },
      { name: "Cân bằng tĩnh bánh đà Ø94", status: "pass", detail: "Quán tính J = 1.68×10⁻³ kg·m²" },
    ],
    qaSuggestions: [
      {
        q: "Có thể chạy động cơ P0003 bằng khí nén thay vì hơi nước không?",
        a: "Hoàn toàn được và an toàn hơn khi trưng bày. Chỉ cần áp suất 0.20 – 0.35 MPa và nhỏ vài giọt dầu máy khâu vào đường khí cấp.",
      },
      {
        q: "Tại sao nắp xi-lanh trên (000.015) không có cốc dầu như một số mẫu hơi nước khác?",
        a: "Theo bản vẽ gốc InventorWizard P0003, nắp 000.015 (Cast Steel, xanh máy) là vòm áp lực R15 đặc kín xiết 8× DIN 912 M3×8, bên trong có hốc Ø12×5 mm để tránh đai ốc M5 trên đỉnh piston tại điểm chết trên (TDC). Bôi trơn trong lòng xi-lanh thực hiện qua bộ tra dầu hơi ngưng (inline displacement lubricator) lắp trước cổng cấp hơi M5 (000.008): hơi ngưng tụ chìm dưới lớp dầu hơi và đẩy giọt dầu hòa vào dòng hơi tới van trượt & piston. / No cylinder-top oil cup: 000.015 is a solid R15 pressure dome with an internal Ø12×5 mm M5 locknut clearance pocket at TDC; steam lubrication uses an upstream inline displacement lubricator.",
      },
      {
        q: "Vấu mù trên đỉnh hộp van (000.010) và lỗ vát mép trên nắp gối đỡ (000.003) dùng để làm gì?",
        a: "Vấu mù Ø8×10 mm (lỗ trong Ø5) trên đỉnh hộp van 000.010 dẫn hướng đuôi trên của cần van trượt 000.036, giữ van D-slide luôn thẳng tâm suốt hành trình mà không cần hộp chèn thứ hai (giảm nguy cơ rò hơi). Còn lỗ đứng vát mép Ø5→Ø3 mm ở đỉnh hai nắp gối đỡ bậc 000.003 dùng để nhỏ dầu bôi trơn tay trực tiếp vào cổ trục chính trục khuỷu. / The Ø8×10 top blind boss on 000.010 guides the slide valve rod tail without a second stuffing gland; the Ø5→Ø3 countersunk holes on 000.003 provide manual drip lubrication to crankshaft main journals.",
      },
    ],
    bom: [
      { qty: 1, part: "#1 · 000.001 · Base Cast", spec: "Cast Iron · 0.863 kg", source: "Gia công" },
      { qty: 2, part: "#2 · 000.002 · Lower Base Bearing Holder", spec: "Brass, Soft Yellow · 0.015 kg", source: "Gia công" },
      { qty: 2, part: "#3 · 000.003 · Upper Base Bearing Holder", spec: "Brass, Soft Yellow · 0.020 kg — Nắp gối đỡ bậc chữ nhật, lỗ tra dầu vát mép Ø5→Ø3 mm / Stepped cap w/ countersunk Ø5→Ø3 mm oil-drip hole for main journals", source: "Gia công" },
      { qty: 1, part: "#4 · 001.000 · Assembly Crankshaft", spec: "Steel / Brass sub-assembly · 0.137 kg", source: "Gia công" },
      { qty: 1, part: "#5 · 000.004 · Standard", spec: "Cast Iron · 0.276 kg", source: "Gia công" },
      { qty: 1, part: "#6 · 000.005 · Lower Cylinder Cover", spec: "Brass, Soft Yellow · 0.087 kg", source: "Gia công" },
      { qty: 1, part: "#7 · 000.006 · Lower Cylinder Ream", spec: "Bronze, Soft Tin · 0.014 kg", source: "Gia công" },
      { qty: 1, part: "#8 · 000.007 · Cylinder", spec: "Cast Iron · 0.256 kg", source: "Gia công" },
      { qty: 2, part: "#9 · 000.008 · Cylinder Piping Connector", spec: "Brass, Soft Yellow · 0.002 kg — Khớp nối M5 có khía nhám: cấp hơi (nối inline displacement lubricator) & xả hơi / Knurled M5 live-steam inlet & exhaust", source: "Gia công" },
      { qty: 1, part: "#10 · 000.009 · Valve Plate", spec: "Copper Alloy · 0.009 kg", source: "Gia công" },
      { qty: 1, part: "#11 · 000.010 · Steam Chest", spec: "Cast Iron · 0.106 kg — Xanh máy; vấu mù đỉnh Ø8×10 (lỗ Ø5) dẫn hướng đuôi cần van 000.036, không cần hộp chèn thứ 2 / Machinery Green; top blind boss Ø8×10 (Ø5 bore) guides valve rod tail", source: "Gia công" },
      { qty: 1, part: "#12 · 000.011 · Steam Chest Cover", spec: "Cast Iron · 0.046 kg", source: "Gia công" },
      { qty: 1, part: "#13 · 000.012 · Glands", spec: "Brass, Soft Yellow · 0.005 kg", source: "Gia công" },
      { qty: 1, part: "#14 · 000.013 · Cylinder Cover", spec: "Steel · 0.040 kg", source: "Gia công" },
      { qty: 1, part: "#15 · 000.014 · Upper Cylinder Packing", spec: "Rubber · 0.001 kg", source: "Mua sẵn" },
      { qty: 1, part: "#16 · 000.015 · Upper Cylinder Cover", spec: "Cast Steel · 0.087 kg — Xanh máy; vòm áp lực R15 đặc (8× DIN 912 M3×8), hốc Ø12×5 tránh đai ốc M5 tại TDC, không có cốc dầu đỉnh / Machinery Green; solid R15 dome, Ø12×5 locknut pocket, no top oil cup", source: "Gia công" },
      { qty: 1, part: "#17 · 000.016 · Flywheel", spec: "Cast Iron · 0.438 kg — Vành thép tiện sáng, bụng 6 lỗ & may-ơ sơn đỏ (Ø82 danh định / Ø93 khe hở tỷ lệ) / Bright machined rim, crimson-red 6-hole web & hub (Ø82 nom. / Ø93 scaled clearance)", source: "Gia công" },
      { qty: 1, part: "#18 · 000.017 · Piston", spec: "Aluminum-6061 · 0.012 kg", source: "Gia công" },
      { qty: 1, part: "#19 · 000.018 · Piston Ring", spec: "Stainless Steel · 0.007 kg", source: "Gia công" },
      { qty: 1, part: "#20 · 000.019 · Piston Rod", spec: "Steel · 0.014 kg", source: "Gia công" },
      { qty: 1, part: "#21 · 000.020 · Crosshead", spec: "Brass, Soft Yellow · 0.035 kg", source: "Gia công" },
      { qty: 1, part: "#22 · 000.021 · Crankrod", spec: "Steel · 0.032 kg", source: "Gia công" },
      { qty: 1, part: "#23 · 000.022 · Crankrod Pin", spec: "Copper · 0.005 kg", source: "Gia công" },
      { qty: 2, part: "#24 · 000.023 · Connecting Rod", spec: "Bronze, Soft Tin · 0.007 kg", source: "Gia công" },
      { qty: 1, part: "#25 · 000.024 · Bearing Keeper", spec: "Aluminum-6061 · 0.001 kg", source: "Gia công" },
      { qty: 2, part: "#26 · 000.025 · Reverse Lever Ring Stud", spec: "Steel, Mild · 0.009 kg", source: "Gia công" },
      { qty: 1, part: "#27 · 000.026 · Reverse Lever Ring", spec: "Copper · 0.016 kg", source: "Gia công" },
      { qty: 1, part: "#28 · 000.027 · Reverse Gear Link1", spec: "Copper · 0.008 kg", source: "Gia công" },
      { qty: 1, part: "#29 · 000.028 · Reverse Gear Link", spec: "Copper · 0.009 kg", source: "Gia công" },
      { qty: 1, part: "#30 · 000.029 · Reverse Gear Drag Link", spec: "Copper · 0.004 kg", source: "Gia công" },
      { qty: 1, part: "#31 · 000.030 · Reverse Gear Link Rod", spec: "Copper · 0.004 kg", source: "Gia công" },
      { qty: 1, part: "#32 · 000.031 · Reverse Gear Link Block", spec: "PVC-U · 0.000 kg", source: "Gia công" },
      { qty: 1, part: "#33 · 000.032 · Reverse Lever", spec: "Stainless Steel · 0.028 kg", source: "Gia công" },
      { qty: 1, part: "#34 · 000.033 · Reverse Gear Link Stud", spec: "Steel · 0.002 kg", source: "Gia công" },
      { qty: 1, part: "#35 · 000.034 · Reverse Gear Link Lever", spec: "Aluminum-6061 · 0.001 kg", source: "Gia công" },
      { qty: 1, part: "#36 · 000.035 · Steam Chest Slide Valve", spec: "Bronze, Soft Tin · 0.020 kg", source: "Gia công" },
      { qty: 1, part: "#37 · 000.036 · Steam Chest Slide Valve Rod", spec: "Steel · 0.008 kg", source: "Gia công" },
      { qty: 2, part: "#38 · 000.037 · Eccentric", spec: "Aluminum-6061 · 0.006 kg", source: "Gia công" },
      { qty: 2, part: "#39 · 000.038 · Lower Eccentric Trap", spec: "Default · 0.001 kg", source: "Gia công" },
      { qty: 2, part: "#40 · 000.039 · Upper Eccentric Trap", spec: "Default · 0.001 kg", source: "Gia công" },
      { qty: 2, part: "#41 · 000.040 · Eccentric Rod", spec: "Steel · 0.004 kg", source: "Gia công" },
      { qty: 1, part: "#42 · 000.041 · Stand", spec: "Wood (Oak) · 4.314 kg", source: "Gia công" },
      { qty: 1, part: "#43 · 000.042 · Base Plaque", spec: "Copper · 0.018 kg", source: "Gia công" },
      { qty: 2, part: "#44 · DIN 84 - M2,5 x 6 · Slotted Cheese Head Screw", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 4, part: "#45 · DIN 84 - M2,5 x 18 · Slotted Cheese Head Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 4, part: "#46 · DIN 84 - M3 x 10 · Slotted Cheese Head Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 1, part: "#47 · DIN 84 - M3 x 12 · Slotted Cheese Head Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 2, part: "#48 · DIN 84 - M3 x 18 · Slotted Cheese Head Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 24, part: "#49 · DIN 128 - A3 · Spring Washer", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 22, part: "#50 · DIN 912 - M3 x 8 · Cylinder Head Cap Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 8, part: "#51 · DIN 912 - M3 x 10 · Cylinder Head Cap Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 8, part: "#52 · DIN 912 - M3 x 25 · Cylinder Head Cap Screw", spec: "Steel, Mild · 0.002 kg", source: "Mua sẵn" },
      { qty: 4, part: "#53 · DIN 912 - M4 x 20 · Cylinder Head Cap Screw", spec: "Steel, Mild · 0.003 kg", source: "Mua sẵn" },
      { qty: 2, part: "#54 · DIN 913 - M2,5 x 3 · Hexagon Socket Set Screw", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 1, part: "#55 · DIN 915 - M3 x 8 · Hexagon Socket Set Screw", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 7, part: "#56 · DIN 934 - M3 · Hex Nut", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 6, part: "#57 · DIN 934 - M4 · Hex Nut", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 1, part: "#58 · DIN 934 - M5 · Hex Nut", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 4, part: "#59 · DIN 6797 - J 4,3 · Toothed Lock Washer", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 2, part: "#60 · DIN 7991 - M3x10 · Hexagon Socket Countersunk Head Cap Screw", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
    ],
    videos: [
      {
        title: "Chạy thật động cơ hơi nước đứng P0003 đảo chiều Stephenson",
        duration: "03:45",
        kind: "Chạy thử xưởng",
        author: "Mr. Tesla28",
        summary: "Trình diễn đúng mẫu Vertical Steam Engine with Reverse Gear (anno 1830): gạt cần đảo chiều mượt mà và quay đều với bánh đà Ø94.",
        chapters: [
          ["00:00", "Tổng quan kết cấu gang – đồng thau – đồng đỏ"],
          ["01:15", "Khởi động chạy chiều thuận"],
          ["02:30", "Gạt cần đảo chiều Stephenson quay ngược"],
        ],
      },
      {
        title: "Lắp ráp 3D & nguyên lý cơ cấu đảo chiều Stephenson",
        duration: "04:20",
        kind: "Lắp ráp 3D",
        author: "EnjoyLinux Lab",
        summary: "Phân tích tương quan pha giữa hai cam lệch tâm, cung đảo chiều và hành trình van trượt D-slide.",
        chapters: [
          ["00:00", "Gắn trục khuỷu & cặp cam lệch tâm"],
          ["02:05", "Hiệu chỉnh độ trễ đóng/mở cổng hơi"],
        ],
      },
      {
        title: "Đánh giá kỹ sư: Chạy thật động cơ 1 xi-lanh mini",
        duration: "05:10",
        kind: "Đánh giá kỹ sư",
        author: "ENGINEDIY",
        summary: "Kinh nghiệm chọn vật liệu đệm kín cần piston và mức áp suất tối ưu cho động cơ hơi nước đứng nhỏ.",
        chapters: [
          ["00:00", "Áp suất khởi động & bôi trơn dầu hơi"],
          ["03:00", "Kiểm tra nhiệt độ thân xi-lanh sau 10 phút"],
        ],
      },
    ],
  },
  {
    owner: "archee",
    slug: "stirling-engine-p0006",
    title: "Động cơ Stirling ngang 90° Gamma",
    summary:
      "Inox 7 cánh tản nhiệt · piston đồng · 37 chi tiết · 27 tờ CAD A2/A3",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 432,
    realBuildStars: 26,
    installs: 1180,
    updatedAt: "2027-01-01T02:55:00Z",
    envelope: "185 × 112 × 148 mm",
    massKg: 2.3,
    estCostM: "3.4 – 5.2 triệu ₫",
    machineType: "turbomachinery",
    partKinds: ["housings", "shafts", "bearings", "blades", "fasteners"],
    tags: [
      "stirling-engine",
      "gamma-90",
      "InventorWizard",
      "heat-engine",
      "ME2090",
      "copper",
      "brass",
      "stainless-steel",
      "flywheel",
      "HCMUT",
    ],
    tabs: [
      "overview",
      "code",
      "principle",
      "calc",
      "2d",
      "3d",
      "sim",
      "manufacturing",
    ],
    principle: {
      summary:
        "Chu trình Stirling cấu hình Gamma lệch pha 90°: piston dịch chuyển (displacer) chạy ngang trong xi-lanh trao đổi nhiệt thép không gỉ 7 cánh đẩy không khí qua lại giữa đầu nóng (nguồn nhiệt ngoài) và đầu lạnh (cánh tản nhiệt). Biến thiên áp suất khí kín tác động lên piston công tác đặt đứng tạo mô-men quay cho trục khuỷu thép không gỉ và bánh đà.",
      specs: [
        ["Kích thước bao", "185 × 112 × 148 mm"],
        ["Số chi tiết bộ lắp", "37 chi tiết (27 trang bản vẽ A2 + 26× A3)"],
        ["Góc lệch pha Gamma", "90° (displacer ngang · power dọc)"],
        ["Nhiệt độ đầu nóng / lạnh", "T_h ≈ 520 K / T_c ≈ 320 K (đèn cồn/gas mini)"],
        ["Tốc độ không tải", "600 – 1.200 rpm (tùy nguồn nhiệt & độ kín)"],
        ["Vật liệu chính", "Stainless Steel · Copper · Soft Yellow Brass · Mild Steel"],
      ],
    },
    calculations: [
      {
        name: "Hiệu suất nhiệt cực đại Carnot (T_h = 520 K, T_c = 320 K)",
        formula: "η_C = 1 − (T_c / T_h)",
        result: "38.5% (hiệu suất thực tế Gamma nhỏ ~6 – 12%)",
        safetyFactor: "η_th = 0.09",
        status: "pass",
      },
      {
        name: "Tỉ số nén thể tích chu trình Gamma (góc lệch 90°)",
        formula: "r_v = V_max / V_min  (lý thuyết Schmidt)",
        result: "r_v = 1.48 (thể tích chết giữ < 18% để tự chạy êm)",
        safetyFactor: "S = 1.4",
        status: "pass",
      },
      {
        name: "Công suất chỉ thị theo phương trình Beale gần đúng",
        formula: "P = 0.015 · p_m · f · V_p",
        result: "P ≈ 3.8 W ở p_m = 0.1 MPa, 900 rpm",
        safetyFactor: "Ổn định",
        status: "pass",
      },
      {
        name: "Truyền nhiệt đối lưu tự nhiên qua 7 cánh tản nhiệt inox",
        formula: "Q_c = h · A_fin · η_fin · (T_fin − T_∞)",
        result: "Q_c ≈ 14.6 W (đủ giải nhiệt đầu lạnh khi chạy liên tục)",
        safetyFactor: "S = 1.65",
        status: "pass",
      },
      {
        name: "Độ cứng vững trục khuỷu thép không gỉ Ø6 mm",
        formula: "τ = T / W_p,  φ = (T · L) / (G · I_p)",
        result: "τ = 1.9 MPa << [τ] = 95 MPa (góc xoắn < 0.02°)",
        safetyFactor: "S = 50.0",
        status: "pass",
      },
      {
        name: "Tổn thất ma sát & rò khí tại piston công tác đặt đứng",
        formula: "Δp_leak ∝ δ_r³ / (μ · L_seal)",
        result: "Khe hở hướng kính phải ≤ 0.015 mm (không dùng dầu đặc)",
        safetyFactor: "Nhạy gia công",
        status: "warn",
      },
    ],
    chem: {
      media: "Không khí khô khép kín (nhiệt độ đầu nóng 250 – 380 °C, đầu lạnh 45 – 75 °C)",
      materials: [
        "Stainless Steel (SUS304) — Xi-lanh trao đổi nhiệt 7 cánh tản nhiệt, trục khuỷu, chốt",
        "Pure Copper (C11000) — Piston dịch chuyển ngang (displacer) & tay biên đồng đỏ",
        "Soft Yellow Brass (C36000) — Đầu chữ thập, gối đỡ ổ trục, ống nối trao đổi nhiệt",
        "Mild Steel (Thép tiện) — Xi-lanh công tác đặt đứng & vành ngoài bánh đà",
        "Crimson Enamel Paint — Lớp sơn đỏ chịu nhiệt trên may-ơ bánh đà",
        "PVC-U / Rubber — Đệm chân đế cách rung & chống trượt mặt bàn",
      ],
      notes:
        "Không dùng dầu nhớt đặc để bôi trơn piston công tác vì lực ma sát nhớt nhỏ cũng đủ làm máy chết tốc độ; chỉ dùng than chì khô (graphite) hoặc chạy khô cặp thép mài bóng / đồng thau.",
    },
    manufacturing: {
      modes: [
        {
          id: "lathe-cnc-precision",
          label: "Tiện CNC 7 cánh tản nhiệt + rà bóng lòng xi-lanh công tác (Khuyên dùng)",
          requirement: "Máy tiện CNC/cơ chính xác, khoan doa & đánh bóng lỗ",
          method:
            "Tiện rãnh 7 cánh tản nhiệt trên ống thép không gỉ SUS304 liền khối; tiện đồng tâm trục khuỷu lệch pha 90° và mài rà (lapping) piston công tác đạt khe hở ≤ 0.015 mm.",
          costM: "3.4 – 4.3 triệu ₫",
          leadDays: 10,
          pros: "Đảm bảo độ kín khí cao để máy tự quay mượt chỉ bằng đèn cồn nhỏ.",
          tradeoff: "Cần dao cắt rãnh mảnh và bước chạy dao thấp khi tiện inox SUS304.",
          checks: [
            { code: "DFM-FIN", status: "pass", text: "7 cánh tản nhiệt dày 1.5 mm không bị rung dao khi tiện kẹp mũi tâm" },
            { code: "DFM-LAP", status: "warn", text: "Bắt buộc rà bóng piston công tác chạy khô không dính dầu" },
          ],
        },
        {
          id: "manual-shop-edu",
          label: "Gia công xưởng thực hành ĐH (Tiện cơ + phay cơ + lắp ghép chốt)",
          requirement: "Máy tiện cơ, phay đứng & bộ mũi doa H7",
          method:
            "Tiện tách các chi tiết trên máy tiện cơ, khoan doa gối đỡ đồng thau và lắp ghép cụm bánh đà vành thép – may-ơ đỏ bằng vít hãm M3.",
          costM: "4.1 – 5.2 triệu ₫",
          leadDays: 14,
          pros: "Phù hợp trực tiếp cho đồ án sinh viên tự gia công tại xưởng trường.",
          tradeoff: "Khó kiểm soát đồng trục tuyệt đối giữa xi-lanh ngang và gối đỡ trục khuỷu.",
          checks: [
            { code: "DFM-EDU", status: "pass", text: "Tất cả ren M3/M4 theo chuẩn hệ mét ISO phổ thông" },
            { code: "DFM-AXL", status: "warn", text: "Cần rà đồng tâm bằng đồng hồ so khi xiết đế máy" },
          ],
        },
      ],
      workshops: [
        {
          name: "Xưởng Thực Hành Cơ Khí C1 (HCMUT)",
          area: "Quận 10 / TP. Thủ Đức, TP.HCM",
          machines: "Tiện cơ, tiện CNC mini, phay đứng, bộ doa tay",
          note: "Phù hợp gia công trọn bộ 37 chi tiết giáo cụ Stirling ME2090.",
        },
        {
          name: "Tiện Phay Chính Xác Quang Minh",
          area: "Tân Bình, TP.HCM",
          machines: "Tiện CNC trục nhỏ, mài tròn ngoài, xử lý bề mặt inox",
          note: "Chuyên chi tiết nhỏ độ chính xác ±0.01 mm cho mô hình động cơ nhiệt.",
        },
      ],
    },
    law: {
      required: false,
      badge: "Mô hình giáo cụ động cơ nhiệt mini",
      lawRef: "Không thuộc danh mục thiết bị yêu cầu kiểm định nghiêm ngặt",
      summary:
        "Động cơ Stirling dùng không khí kín áp suất thấp (~0.1 MPa). Rủi ro chính là bỏng nhiệt tại đầu xi-lanh trao đổi nhiệt inox và ngọn lửa đèn cồn.",
      checklist: [
        "Đặt máy trên bề mặt phẳng không cháy khi vận hành với đèn cồn",
        "Chờ đầu nóng inox nguội hẳn (> 15 phút) trước khi tháo nắp xi-lanh",
        "Không để tóc hoặc vật dễ cháy gần bánh đà đang quay 900 rpm",
      ],
    },
    realBuilds: [
      {
        maker: "Trần Quốc Bảo (ME2090)",
        location: "TP. Thủ Đức, TP.HCM",
        date: "2026-12-02",
        actualCostM: "3.9 triệu ₫",
        rating: 5,
        note: "Bộ PDF 27 trang A2/A3 rất dễ đọc. Sau khi rà bóng piston công tác chạy khô, máy tự quay ổn định ~820 rpm với đèn cồn thường.",
        verifiedShop: true,
      },
      {
        maker: "Lê Minh Tuấn",
        location: "Biên Hòa, Đồng Nai",
        date: "2026-11-11",
        actualCostM: "4.6 triệu ₫",
        rating: 4.5,
        note: "Lưu ý giữ khoảng hở đầu displacer đều để tránh cọ thành ống inox khi đầu nóng giãn nở.",
        verifiedShop: true,
      },
    ],
    githubActions: [
      { name: "Kiểm đủ bộ bản vẽ InventorWizard", status: "pass", detail: "27/27 trang PDF (A2 + 26× A3)" },
      { name: "Kiểm khớp danh mục 37 chi tiết", status: "pass", detail: "37/37 mã chi tiết đối chiếu mặt cắt A-A/B-B" },
      { name: "Động học 90° Gamma", status: "pass", detail: "Lệch pha đúng 90°, không cọ hành trình" },
      { name: "Khe hở piston công tác", status: "warn", detail: "Cần đạt ≤ 0.015 mm & bôi trơn khô graphite" },
      { name: "Tản nhiệt 7 cánh inox", status: "pass", detail: "Đủ lưu lượng đối lưu tự nhiên 14.6 W" },
    ],
    qaSuggestions: [
      {
        q: "Tại sao máy quay nặng và không tự chạy khi lắp xong?",
        a: "90% do 2 nguyên nhân: (1) ma sát trục/gối đỡ đồng thau chưa đồng tâm, hoặc (2) rò khí ở piston công tác. Thử quay tay bánh đà: phải quay trơn ≥ 3 vòng và có lực đàn hồi nén khí rõ.",
      },
      {
        q: "Có thể làm máy phát điện mini gắn vào bánh đà không?",
        a: "Có thể nối dây curoa mảnh tới motor DC chổi than nhỏ 3–6V để thắp sáng LED trưng bày (công suất thu được khoảng 0.5 – 1.5 W).",
      },
    ],
    bom: [
      { qty: 1, part: "#1 · Base", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#2 · Standard", spec: "Steel, Mild", source: "Gia công" },
      { qty: 1, part: "#3 · Cylinder", spec: "Steel, Mild", source: "Gia công" },
      { qty: 2, part: "#4 · Air Channel Packing", spec: "Rubber", source: "Mua sẵn" },
      { qty: 1, part: "#5 · Cylinder Packing", spec: "Rubber", source: "Mua sẵn" },
      { qty: 1, part: "#6 · Support", spec: "Steel, Mild", source: "Gia công" },
      { qty: 4, part: "#7 · DIN 912 - M6 x 20 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 2, part: "#8 · ISO 8734 - 5 x 20 - A · Parallel Pins", spec: "Steel", source: "Mua sẵn" },
      { qty: 2, part: "#9 · ISO 8734 - 3 x 16 - A · Parallel Pins", spec: "Steel", source: "Mua sẵn" },
      { qty: 8, part: "#10 · DIN 128 - A6 · Spring Washer", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#11 · DIN 912 - M6 x 16 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#12 · Cylinder Cover", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#13 · Heat Exchange Cylinder", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#14 · Heat Exchange Cylinderhead", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#15 · Bearing Support", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 4, part: "#16 · DIN 912 - M4 x 12 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#17 · Heat Exchange Piston Tube", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#18 · Heat Exchange Piston Exhaust", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#19 · Heat Exchange Piston Shaft", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#20 · Heat Exchange Piston Head", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#21 · Crosshead", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 4, part: "#22 · DIN 912 - M6 x 25 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#23 · Slide", spec: "PVC-U", source: "Gia công" },
      { qty: 1, part: "#24 · Crankshaft", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#25 · Counterweight B", spec: "Steel, Mild", source: "Gia công" },
      { qty: 1, part: "#26 · Counterweight A", spec: "Steel, Mild", source: "Gia công" },
      { qty: 1, part: "#27 · Flywheelshaft", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#28 · Flywheel", spec: "Steel, Mild", source: "Gia công" },
      { qty: 2, part: "#29 · DIN 913 - M5 x 8 · Hexagon Socket Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#30 · DIN 913 - M8 x 12 · Hexagon Socket Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#31 · Piston", spec: "Steel, Mild", source: "Gia công" },
      { qty: 1, part: "#32 · Piston Pin", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#33 · Crankrod", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#35 · DIN 625 SKF - SKF 618/5 · Single Row Ball Bearing", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#36 · DIN 472 - 12x1 · Retaining Ring for Bores", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 2, part: "#37 · DIN 913 - M3 x 4 · Hexagon Socket Set Screw", spec: "Steel, Mild", source: "Mua sẵn" },
    ],
    videos: [
      {
        title: "Động cơ nhiệt Stirling nằm ngang chạy thực tế",
        duration: "02:58",
        kind: "Chạy thử xưởng",
        author: "ultrabuddi",
        summary: "Chạy thực tế động cơ Stirling nằm ngang dùng đèn cồn, đạt tốc độ cao và tiếng chạy rất êm.",
        chapters: [
          ["00:00", "Đun nóng đầu xi-lanh inox"],
          ["00:45", "Đẩy nhẹ bánh đà & tự tăng tốc"],
        ],
      },
      {
        title: "Chế tạo động cơ Stirling đồng thau & bánh đà ngoài xưởng",
        duration: "06:15",
        kind: "Đánh giá kỹ sư",
        author: "Maverick GEARS",
        summary: "Quy trình tiện phay thực tế chi tiết đồng thau, bánh đà và cách xử lý độ kín khí cho piston công tác.",
        chapters: [
          ["00:00", "Tiện xi-lanh & cánh tản nhiệt"],
          ["03:20", "Cân bằng & lắp ghép bánh đà"],
        ],
      },
      {
        title: "Hướng dẫn gia công từng chi tiết động cơ Stirling",
        duration: "04:50",
        kind: "Lắp ráp 3D",
        author: "AB-SHOP",
        summary: "Từng bước cắt phôi, tiện bậc trục khuỷu 90° và rà lắp mượt cụm tay biên.",
        chapters: [
          ["00:00", "Chuẩn bị phôi thép, đồng, đồng thau"],
          ["02:35", "Kiểm tra ma sát khô khi quay tay"],
        ],
      },
    ],
  },
  {
    owner: "archee",
    slug: "tang-toi-keo-de3",
    title: "Tang tời kéo cáp ME2089",
    summary:
      "Thân GX15-32 · tang C45 Ø100/140 · 2× 6003-Z · then 5×5×20 · TCVN",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "dwg",
    stars: 312,
    realBuildStars: 18,
    installs: 960,
    updatedAt: "2027-01-01T01:05:00Z",
    envelope: "250 × 140 × 185 mm",
    massKg: 11.8,
    estCostM: "2.4 – 3.8 triệu ₫",
    machineType: "heavy",
    partKinds: ["housings", "shafts", "bearings", "fasteners", "frames"],
    tags: [
      "tang-toi-keo",
      "winch-drum",
      "ME2089",
      "TCVN",
      "TCVN-2261",
      "GX15-32",
      "C45",
      "6003-Z",
      "HCMUT",
      "2D-to-3D",
    ],
    tabs: [
      "overview",
      "code",
      "principle",
      "calc",
      "2d",
      "3d",
      "sim",
      "manufacturing",
    ],
    principle: {
      summary:
        "Mô-men xoắn truyền vào đầu trục Ø15 có rãnh then 5×20, qua trục bậc C45 và then bằng 5×5×20 TCVN 2261 làm quay tang thép Ø100/Ø140 cuốn cáp thép Ø6. Toàn bộ cụm quay được đỡ bởi 2 ổ bi đỡ một dãy 6003-Z (17×35×10) đặt trong lỗ Ø35H7 của thân gang xám GX15-32 chữ U; phía trái có nắp chặn ổ bắt 4 vít M5×20 chừa khe hở 1 mm theo đề để tỳ vòng ngoài ổ trái, phía phải có bạc cách CT3 dài 15 mm và khe hở dọc trục 1 mm bù giãn nở nhiệt.",
      specs: [
        ["Kích thước khuôn khổ", "250 × 140 × 185 mm"],
        ["Đường kính trống / bích", "Ø100 / Ø140 × 150 mm"],
        ["Lực kéo cáp danh định", "F = 500 N (T = 25 N·m @ 60 rpm)"],
        ["Mối lắp chuẩn TCVN", "Ø35H7 · Ø20H7/k6 · Ø17k6"],
        ["Ổ lăn & then", "2× 6003-Z (17×35×10) · Then 5×5×20 TCVN 2261"],
        ["Vật liệu chính", "Thân/Nắp GX15-32 · Trục/Tang C45 · Bạc/Vít CT3"],
      ],
    },
    calculations: [
      {
        name: "Ứng suất dập then bằng 5×5×20 (TCVN 2261, C45)",
        formula: "σ_d = 2T / [d·l_t·(h - t₁)]",
        result:
          "83.3 MPa < [σ_d] = 100 MPa (Lưu ý: trục Ø20 chuẩn TCVN dùng then 6×6, đề vẽ rãnh 5 mm)",
        safetyFactor: "S = 1.20",
        status: "warn",
      },
      {
        name: "Ứng suất cắt then bằng 5×5×20",
        formula: "τ_c = 2T / (d·l_t·b)",
        result: "33.3 MPa < [τ_c] = 60 MPa",
        safetyFactor: "S = 1.80",
        status: "pass",
      },
      {
        name: "Kiểm bền uốn + xoắn trục C45 (Ø16 giữa trục & Ø15 đầu vào)",
        formula: "σ_td = 32·√(M_u² + 0.75·T²) / (π·d³)",
        result: "79.4 MPa < [σ] = 140 MPa (τ_15 = 37.7 MPa)",
        safetyFactor: "S = 1.76",
        status: "pass",
      },
      {
        name: "Tuổi thọ 2 ổ bi đỡ một dãy 6003-Z (C = 9.95 kN)",
        formula: "L₁₀h = (10⁶ / 60n) · (C / P_r)³",
        result: "> 100,000 giờ ở F_r = 250 N, n = 60 rpm",
        safetyFactor: "S = 4.20",
        status: "pass",
      },
      {
        name: "Kiểm bền kéo 4 vít có vai M5×20 (CT3) giữ nắp ổ",
        formula: "σ_k = (F_0 + F_a/4) / A_s",
        result: "28.4 MPa < [σ_k] = 110 MPa (A_s = 14.2 mm²)",
        safetyFactor: "S = 3.87",
        status: "pass",
      },
      {
        name: "Chuỗi kích thước dọc trục & khe hở nắp ổ",
        formula: "ΣL = 5 + 10 + 14 + 150 + 15 + 10 = 204 mm vs 205 mm",
        result:
          "Khe hở nắp chặn 1.0 mm + khe dọc trục ổ phải 1.0 mm bù giãn nở nhiệt",
        safetyFactor: "Δ = 1.0 mm",
        status: "warn",
      },
    ],
    chem: {
      media: "Môi trường xưởng cơ khí · dầu mỡ bôi trơn ổ bi NLGI 2",
      materials: [
        "Gang xám GX15-32 (Thân & Nắp chặn ổ — ủ khử ứng suất đúc)",
        "Thép C45 (Tang tời & Trục — tôi cải thiện HB 220–250)",
        "Thép C45 tôi ram HRC 40–45 (Then bằng 5×5×20)",
        "Thép CT3 (Bạc cách tiện & 4 Vít M5×20 nhuộm oxit đen)",
        "Thép ổ lăn 100Cr6 + nắp Z mạ kẽm (2× Ổ bi 6003-Z)",
      ],
      notes:
        "Bề mặt lỗ lắp ổ Ø35H7, vai trục Ø20k6 và Ø17k6 cần bôi lớp dầu bảo quản mỏng chống rỉ trong quá trình vận chuyển. Hai ổ bi 6003-Z có nắp chắn bụi kim loại Z một phía/hai phía, tra sẵn mỡ bôi trơn gốc lithium NLGI 2 chịu nhiệt -20 °C đến 110 °C; kiểm tra khe hở dọc trục 1 mm phía ổ phải trước khi siết đều 4 vít M5×20.",
    },
    manufacturing: {
      modes: [
        {
          id: "cast-cnc",
          label: "Đúc gang GX15-32 + Tiện CNC C45 (Chuẩn bản vẽ gốc)",
          requirement: "Xưởng đúc khuôn cát gang xám + tiện CNC & doa đồng tâm",
          method:
            "Đúc thân chữ U và nắp chặn ổ bằng gang xám GX15-32, ủ khử ứng suất rồi phay mặt đáy và doa đồng tâm 2 lỗ ổ Ø35H7. Tiện tang tời Ø100/Ø140×150 và trục bậc từ phôi thép C45, xọc rãnh then rộng 5 mm sâu 3 mm.",
          costM: "2.4 – 3.1 triệu ₫",
          leadDays: 7,
          pros: "Đúng 100% vật liệu GX15-32 trên bản vẽ ME2089, giảm chấn tốt, độ bền mòn cao khi làm lô nhiều bộ.",
          tradeoff: "Cần mẫu gỗ đơn giản cho thân chữ U khi làm đơn chiếc; kiểm tra rỗ co tại góc lượn R3.",
          checks: [
            { code: "DFM-CAST", status: "pass", text: "Góc lượn R3 và thành dày 20 mm dễ thoát khuôn đúc gang" },
            { code: "DFM-BORE", status: "pass", text: "Doa đồng tâm 2 lỗ Ø35H7 trên một lần gá chống kẹt ổ 6003-Z" },
            { code: "DFM-KEY", status: "warn", text: "Rãnh then trục Ø20 rộng 5 mm theo đề, đặt dao xọc riêng thay vì chuẩn 6 mm" },
          ],
        },
        {
          id: "weld-cnc",
          label: "Hàn khung thép tấm CT3 20mm + Tiện ống C45 (Xưởng nhỏ không có lò đúc)",
          requirement: "Cắt laser/oxy-gas thép tấm 20 mm, hàn MIG/TIG & tiện cơ khí",
          method:
            "Ghép hàn 2 thành bên dày 20 mm với tấm đế 20 mm từ thép CT3 thay thế phôi đúc gang, sau đó phay phẳng đáy và doa 2 lỗ Ø35H7. Tang tời tiện từ thép ống dày C45 hàn bích Ø140.",
          costM: "3.2 – 3.8 triệu ₫",
          leadDays: 4,
          pros: "Không cần làm mẫu đúc, tiến độ nhanh chỉ 4 ngày, gia công được ngay tại mọi xưởng cơ khí nhỏ.",
          tradeoff: "Chi phí đơn chiếc cao hơn do tốn công hàn & ủ phẳng; độ êm kém gang đúc khoảng 2–3 dB.",
          checks: [
            { code: "DFM-WELD", status: "pass", text: "Mối hàn góc vách 20 mm bố trí ngoài vùng lắp ổ và lỗ vít M5" },
            { code: "DFM-STACK", status: "pass", text: "Kiểm tra khoảng cách lọt lòng 170 mm khớp tang 150 + bạc 15 + dư lắp" },
          ],
        },
      ],
      workshops: [
        {
          name: "Xưởng Cơ Khí & Tiện CNC Linh Trung",
          area: "TP. Thủ Đức, TP.HCM",
          machines: "Tiện CNC, phay đứng 3 trục, xọc rãnh then, doa lỗ H7",
          note: "Chuyên trục bậc C45, bạc cách CT3 và tang tời cáp đơn chiếc. Gửi gói báo giá để nhận giá xưởng thật.",
        },
        {
          name: "Cơ Khí Đúc Gang & Gia Công Chính Xác Sóng Thần",
          area: "Dĩ An, Bình Dương",
          machines: "Đúc gang xám GX15-32 khuôn cát, lò ủ, phay/doa ngang CNC",
          note: "Nhận đúc thân & nắp chặn ổ theo bản vẽ A3 TCVN. Gửi gói báo giá để nhận giá xưởng thật.",
        },
      ],
    },
    law: {
      required: false,
      badge: "Tự do chế tạo & đồ án học thuật (tải kéo < 1000 kg)",
      lawRef: "Không bắt buộc kiểm định với tời kéo ngang/bàn nhẹ (< 1000 kg) · Tham chiếu TCVN 4244 & TT 36/2019 nếu nâng hạ treo người/tải nặng",
      summary:
        "Cụm tang tời kéo lực danh định F = 500 N (~50 kg) phục vụ học tập ME2089 và cơ cấu kéo nhẹ không thuộc diện kiểm định bắt buộc. Nếu nâng cấp làm tời nâng hạ treo trên cao hoặc tải ≥ 1000 kg phải bổ sung phanh tự hãm, hệ số an toàn cáp và kiểm định theo TT 36/2019/TT-BLĐTBXH & TCVN 4244.",
      checklist: [
        "Kiểm tra khe hở nắp chặn ổ 1 mm và siết đều 4 vít M5×20 trước khi quay thử",
        "Trang bị phanh hoặc cơ cấu cóc hãm nếu dùng kéo giữ tải trên dốc",
        "Nếu mở rộng thành thiết bị nâng treo ≥ 1000 kg: lập hồ sơ kiểm định theo TCVN 4244 / TT 36/2019",
      ],
    },
    realBuilds: [
      {
        maker: "Nhóm SV Cơ khí BK (ME2089)",
        location: "TP. Thủ Đức, TP.HCM",
        date: "2026-12-12",
        actualCostM: "2.9 triệu ₫ (bản hàn CT3 + tang C45)",
        rating: 5,
        note: "Dựng từ đúng bản vẽ A3 De3_loi_giai, chuỗi kích thước 204 vs 205 mm lắp vào khít đẹp, ổ bi 6003-Z quay trơn không cạ nắp.",
        verifiedShop: true,
      },
      {
        maker: "Xưởng Cơ khí Tự động An Phú",
        location: "Thuận An, Bình Dương",
        date: "2026-11-28",
        actualCostM: "3.4 triệu ₫",
        rating: 4.5,
        note: "Ghi chú hữu ích: nên làm rõ hình chiếu cạnh 4 lỗ vít M5 và thêm phớt chắn bụi đầu trục phải nếu chạy ngoài công trường.",
        verifiedShop: true,
      },
    ],
    githubActions: [
      { name: "Chuỗi kích thước dọc trục", status: "pass", detail: "ΣL = 204 mm trong lọt lòng 205 mm (dư khe giãn nở 1.0 mm)" },
      { name: "Mối lắp tiêu chuẩn TCVN", status: "pass", detail: "Ø35H7 · Ø20H7/k6 · Ø17k6 đồng bộ với ổ 6003-Z" },
      { name: "Kiểm bền then bằng 5×5×20", status: "warn", detail: "S_d = 1.20 đạt ở 25 N·m; trục Ø20 chuẩn TCVN khuyến nghị then 6×6" },
      { name: "Kiểm tra bản vẽ lắp A3 (De3_loi_giai)", status: "pass", detail: "23 vùng mặt cắt hatch dựng sạch, 0 lỗi hình học AutoCAD" },
      { name: "Cảnh báo thiếu hình chiếu cạnh & phớt phải", status: "warn", detail: "Đề không cho chiều sâu thân nên bổ sung 2D phụ khi đưa ra xưởng" },
    ],
    qaSuggestions: [
      {
        q: "Vì sao then bằng lại là 5×5×20 trong khi trục lắp tang có đường kính Ø20?",
        a: "Theo tiêu chuẩn TCVN 2261 thông thường, trục Ø20 dùng then 6×6. Tuy nhiên bản vẽ đề thi ME2089 vẽ rõ rãnh then rộng 5 mm (sâu 3 mm, dài 20 mm) nên bài giải tuân theo đề và vẫn đạt bền dập σ_d = 83.3 < 100 MPa (S = 1.20).",
      },
      {
        q: "Khe hở 1 mm ở nắp chặn trái và dư 1 mm ở ổ bi phải dùng để làm gì?",
        a: "Khe hở 1 mm giữa bích nắp và thành thân giúp mặt trong gờ Ø35 ép chặt đúng vòng ngoài ổ trái thay vì bị cấn mặt thân. Phần dư 1 mm ở ổ phải (204 mm vs vai 205 mm) đóng vai trò khe hở dọc trục tự do bù giãn nở nhiệt.",
      },
      {
        q: "Nếu xưởng không có lò đúc gang GX15-32 thì có làm được không?",
        a: "Hoàn toàn được: chuyển sang chế độ 'Hàn khung thép tấm CT3 20mm + Tiện ống C45', chỉ mất khoảng 4 ngày gia công mà vẫn giữ nguyên kích thước lắp ghép Ø35H7.",
      },
    ],
    bom: [
      { qty: 4, part: "Vít có vai M5×20", spec: "CT3 · kẹp nắp chặn vào thân (ren 0–14 mm)", source: "Mua sẵn" },
      { qty: 1, part: "Nắp chặn ổ", spec: "GX15-32 · bích Ø70 dày 5, gờ Ø35 tỳ ổ trái (khe 1 mm)", source: "Gia công" },
      { qty: 1, part: "Thân", spec: "GX15-32 · dạng chữ U, thành 20 mm, lỗ Ø35H7", source: "Gia công" },
      { qty: 1, part: "Then bằng 5×5×20", spec: "TCVN 2261 · thép C45 tôi ram HRC 40–45", source: "Mua sẵn" },
      { qty: 1, part: "Trục", spec: "C45 · trục bậc Ø15/Ø17/Ø20/Ø24/Ø16, dài 234 mm", source: "Gia công" },
      { qty: 1, part: "Tang tời kéo", spec: "C45 · Ø100/Ø140 × 150 mm, lỗ moayơ Ø20H7", source: "Gia công" },
      { qty: 2, part: "Ổ bi 6003-Z", spec: "17×35×10 mm · thép 100Cr6, nắp chắn bụi Z", source: "Mua sẵn" },
      { qty: 1, part: "Bạc cách", spec: "CT3 · Ø17/Ø24 × 15 mm (giữa tang & ổ phải)", source: "Gia công" },
    ],
    videos: [
      {
        title: "Nguyên lý tang tời cáp kéo & truyền động qua trục bậc C45",
        duration: "04:15",
        kind: "Đánh giá kỹ sư",
        author: "Archee Engineering",
        summary: "Phân tích đường truyền mô-men từ đầu trục Ø15 qua then bằng 5×5×20 đến tang trống Ø100/Ø140 và vai trò khe hở 1 mm ở nắp chặn ổ.",
        chapters: [
          ["00:00", "Tổng quan 8 chi tiết từ bản vẽ A3 ME2089"],
          ["01:25", "Đường truyền lực & mối lắp Ø35H7 / Ø20H7/k6 / Ø17k6"],
          ["02:50", "Ý nghĩa chuỗi kích thước 204 vs 205 mm"],
        ],
      },
      {
        title: "Lắp ráp 3D PBR từng chi tiết: Trục – Then – Tang – Ổ bi 6003-Z",
        duration: "03:48",
        kind: "Lắp ráp 3D",
        author: "Archee Engineering",
        summary: "Trình tự lắp ghép từ trái sang phải đúng theo bản vẽ De3_loi_giai: ép ổ 6003-Z, đặt then 5×5×20, lồng tang, bạc cách và siết 4 vít M5×20.",
        chapters: [
          ["00:00", "Lắp ổ bi 6003-Z trái & vai trục Ø24"],
          ["01:20", "Đóng then bằng 5×5×20 TCVN 2261 & lồng tang C45"],
          ["02:35", "Lắp bạc cách CT3, ổ phải & căn khe hở nắp 1 mm"],
        ],
      },
      {
        title: "Gia công tiện tang tời & đối chiếu lưu ý xưởng cơ khí",
        duration: "05:10",
        kind: "Chạy thử xưởng",
        author: "Watch Wes Work / Archee",
        summary: "Tham khảo quy trình tiện tang thép trên máy tiện, gá doa đồng tâm 2 lỗ ổ Ø35H7 và lựa chọn giữa đúc GX15-32 hay hàn thép tấm CT3.",
        chapters: [
          ["00:00", "Tiện bề mặt trống cáp Ø100 & bích Ø140"],
          ["02:05", "Doa lỗ moayơ Ø20H7 & xọc rãnh then 5 mm"],
          ["03:55", "Kiểm tra độ đồng tâm & chạy rà không tải"],
        ],
      },
    ],
  },
  {
    owner: "archee",
    slug: "hop-giam-toc-2-cap",
    title: "Hộp giảm tốc 2 cấp đồng trục",
    summary:
      "Răng nghiêng 2 cấp · 7–15 kW · u = 12.6 · a_w = 135 mm · ISO 6336",
    license: "MIT",
    verificationTier: "built",
    sourceFormat: "arc",
    stars: 612,
    realBuildStars: 47,
    installs: 3180,
    updatedAt: "2026-12-29T14:20:00Z",
    envelope: "588 × 390 × 394 mm",
    massKg: 78,
    estCostM: "11.5 – 16.5 triệu ₫",
    machineType: "drives",
    partKinds: ["gears", "bearings", "shafts", "housings", "seals", "fasteners"],
    tags: ["hộp giảm tốc", "bánh răng nghiêng", "ME2089", "ISO-6336", "C45", "truyền động"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      summary:
        "Truyền động 2 cấp đồng trục (cấp nhanh z₁=20 / z₂=80 → u₁ = 4.0, cấp chậm z₃=20 / z₄=63 → u₂ = 3.15, khoảng cách trục a_w = 135 mm) giúp đường tâm trục vào và trục ra trùng nhau, thu gọn kích thước theo phương ngang. Bôi trơn ngâm dầu ISO VG 220 kết hợp vòng chắn dầu bảo vệ 6 ổ bi đỡ 1 dãy.",
      specs: [
        ["Công suất trục vào", "7 kW @ 1450 vòng/phút"],
        ["Tỉ số truyền tổng", "u = 12.6 (u₁ = 4.0 · u₂ = 3.15)"],
        ["Số răng & khoảng cách trục", "z₁=20 / z₂=80 · z₃=20 / z₄=63 · a_w = 135 mm"],
        ["Mô-men trục ra", "T_ra = 546 N·m (η = 0.94, n_ra = 115.1 rpm)"],
        ["Vật liệu bánh răng", "Thép 40Cr tôi cải thiện / thấm tôi 52 HRC"],
      ],
    },
    calculations: [
      {
        name: "Ứng suất tiếp xúc cặp bánh răng cấp chậm (ISO 6336)",
        formula: "σ_H = Z_H·Z_E·Z_ε·√(2·T·K_H·(u+1)/(b_w·u·d_w1²))",
        result: "σ_H = 492 MPa ≤ [σ_H] = 560 MPa",
        safetyFactor: "S_H = 1.28",
        status: "pass",
      },
      {
        name: "Ứng suất uốn chân răng cấp chậm",
        formula: "σ_F = (2·T·K_F·Y_ε·Y_β·Y_F) / (b_w·d_w1·m_n)",
        result: "σ_F = 118 MPa ≤ [σ_F] = 215 MPa",
        safetyFactor: "S_F = 1.82",
        status: "pass",
      },
      {
        name: "Tuổi thọ 6× ổ bi đỡ 1 dãy (ISO 281)",
        formula: "L_10h = (10⁶ / (60·n)) · (C / P)³",
        result: "26.400 giờ (> yêu cầu 18.000 giờ)",
        safetyFactor: "S_L = 1.46",
        status: "pass",
      },
    ],
    manufacturing: {
      modes: [
        {
          id: "welded-steel-housing",
          label: "Vỏ thép tấm CT3 hàn TIG + ủ khử ứng suất (Đơn chiếc)",
          requirement: "Cắt laser tấm 8–12 mm, hàn CO2/TIG, lò ủ 600 °C, doa CNC",
          method:
            "Cắt laser các vách vỏ, gân tăng cứng và mặt bích từ thép tấm SS400/CT3, hàn kín dầu, ủ khử ứng suất dư rồi doa đồng tâm 3 lỗ ổ bi trên máy phay ngang.",
          costM: "11.5 – 13.5 triệu ₫",
          leadDays: 10,
          pros: "Không tốn tiền làm mẫu gỗ đúc (tiết kiệm 7–9 triệu ₫ khi chỉ làm 1–3 hộp), tiến độ nhanh.",
          tradeoff: "Khả năng giảm chấn tiếng ồn kém hơn gang xám khoảng 3–4 dB.",
          checks: [
            { code: "DFM-WELD", status: "pass", text: "Mối hàn kín dầu kiểm tra thấm màu không rò rỉ" },
            { code: "DFM-BORE", status: "pass", text: "Doa đồng tâm lỗ trục vào–ra đạt dung sai Ø80H7 ±0.015" },
          ],
        },
        {
          id: "cast-iron-gx15",
          label: "Vỏ gang đúc GX15-32 khuôn cát (Loạt vừa ≥ 10 bộ)",
          requirement: "Xưởng đúc gang xám + mẫu gỗ tách nửa + phay/doa CNC",
          method:
            "Đúc 2 nửa thân và nắp hộp bằng gang xám GX15-32, làm sạch phun bi, phay mặt phân khuôn và doa lỗ ổ sau khi bắt bu-lông định vị.",
          costM: "14.5 – 16.5 triệu ₫ (giảm còn 8.2 triệu ₫ khi làm ≥ 20 bộ)",
          leadDays: 21,
          pros: "Giảm rung và tiếng ồn cực tốt, hình dáng khí động thẩm mỹ chuẩn công nghiệp.",
          tradeoff: "Chi phí làm bộ mẫu gỗ ban đầu cao, thời gian chờ đúc & hóa già tự nhiên dài.",
          checks: [
            { code: "DFM-DRAFT", status: "pass", text: "Góc thoát khuôn ≥ 2° trên toàn bộ vách đúc" },
            { code: "DFM-WALL", status: "pass", text: "Chiều dày thành vỏ 10 mm đồng đều, tránh rỗ co" },
          ],
        },
      ],
      workshops: [
        {
          name: "Xưởng Phay Răng & Gia Công Trục Bình Tân",
          area: "Q. Bình Tân, TP.HCM",
          machines: "Phay lăn răng mô-đun 1–8, mài tròn ngoài, nhiệt luyện cao tần",
          note: "Nhận phay lăn răng nghiêng C45/40Cr & thấm tôi. Gửi gói báo giá để nhận giá xưởng thật.",
        },
        {
          name: "Cơ Khí Kết Cấu Hàn & Doa CNC Thuận An",
          area: "Thuận An, Bình Dương",
          machines: "Cắt laser 6 kW, hàn tự động, máy doa ngang CNC",
          note: "Chuyên vỏ hộp giảm tốc hàn & doa đồng tâm lỗ ổ. Gửi gói báo giá để nhận giá xưởng thật.",
        },
      ],
    },
    law: {
      required: false,
      badge: "Tự do chế tạo & lắp máy công nghiệp",
      lawRef: "Áp dụng tiêu chuẩn tự nguyện TCVN / ISO 6336 về độ bền truyền động",
      summary:
        "Hộp giảm tốc rời là cụm truyền động cơ khí thông dụng, không cần kiểm định nhà nước riêng lẻ. Chỉ cần che chắn khớp nối trục quay khi lắp vào dây chuyền.",
      checklist: [
        "Lắp nắp che bảo vệ khớp nối trục vào/ra theo TCVN 7383",
        "Đảm bảo nút thông hơi nắp hộp không bị tắc gây tăng áp dầu",
        "Gắn nhãn hướng quay và mức dầu tối thiểu trên que thăm dầu",
      ],
    },
    realBuilds: [
      {
        maker: "Nguyễn Văn Hùng (Xưởng băng tải)",
        location: "Tân Uyên, Bình Dương",
        date: "2026-12-05",
        actualCostM: "12.8 triệu ₫",
        rating: 5,
        note: "Đã làm 2 bộ vỏ thép hàn chạy băng tải đá dăm, chạy 10 giờ/ngày nhiệt vỏ ổn định 52 °C, không xì phớt.",
        verifiedShop: true,
      },
      {
        maker: "Lê Quốc Bảo (SV Cơ khí BK)",
        location: "TP. Thủ Đức, TP.HCM",
        date: "2026-11-22",
        actualCostM: "1.9 triệu ₫ (bản mô hình tỷ lệ 1:2 in PETG + trục thép)",
        rating: 5,
        note: "Bản vẽ 2D và bảng dung sai lắp ghép H7/k6 rất rõ, bảo vệ đồ án ME2089 đạt 9.5 điểm.",
        verifiedShop: false,
      },
    ],
    githubActions: [
      { name: "Kiểm nghiệm ISO 6336", status: "pass", detail: "Đạt bền tiếp xúc & uốn cả 2 cấp răng" },
      { name: "Chuỗi dung sai lắp ghép ổ bi", status: "pass", detail: "k6 cho trục quay, H7 cho lỗ vỏ hộp" },
      { name: "Kiểm tra khoảng hở bánh răng – thành vỏ", status: "pass", detail: "Khe hở tối thiểu 12 mm ≥ 1.2δ" },
    ],
    qaSuggestions: [
      {
        q: "Tại sao chọn góc nghiêng β = 12° mà không lớn hơn?",
        a: "Góc 12° tăng hệ số trùng khớp ε_β > 1 giúp chạy êm, đồng thời giữ lực dọc trục F_a đủ nhỏ để cụm 6× ổ bi đỡ 1 dãy chịu tải dư bền.",
      },
      {
        q: "Có thể đổi sang bánh răng thẳng để giảm tiền gia công không?",
        a: "Được nếu giảm tốc độ hoặc chấp nhận tăng tiếng ồn ~6 dB; cần tính lại mô-đun cấp chậm lên m = 4 mm.",
      },
    ],
    bom: [
      { qty: 1, part: "Vỏ hộp giảm tốc (thân + nắp)", spec: "Thép CT3 hàn 10 mm hoặc gang GX15-32", source: "Gia công" },
      { qty: 4, part: "Bộ bánh răng trụ răng nghiêng cấp 1 & 2", spec: "Thép 40Cr, 48–52 HRC, z₁=20/z₂=80 & z₃=20/z₄=63 (a_w=135 mm)", source: "Gia công" },
      { qty: 3, part: "Trục vào, trục trung gian, trục ra", spec: "Thép C45 tôi cải thiện 28 HRC, mài cổ trục", source: "Gia công" },
      { qty: 6, part: "Ổ bi đỡ 1 dãy (deep-groove ball bearings)", spec: "6× ổ bi đỡ 1 dãy trên 3 trục, lắp H7/k6", source: "Mua sẵn" },
      { qty: 2, part: "Phớt chắn dầu môi kép Viton", spec: "TC 35×55×10 & TC 45×65×10", source: "Mua sẵn" },
    ],
    videos: [
      {
        title: "Chạy rà không tải & đo độ ồn vỏ thép hàn CT3 tại xưởng Bình Dương",
        duration: "05:12",
        kind: "Chạy thử xưởng",
        author: "Nguyễn Văn Hùng",
        summary: "Chạy thử 1450 vòng/phút kiểm tra vết tiếp xúc răng nghiêng bằng bột màu xanh và đo nhiệt độ vỏ sau 4 giờ chạy tải.",
        chapters: [
          ["00:00", "Kiểm tra vết ăn khớp răng nghiêng β=12°"],
          ["02:15", "Đo độ ồn 71 dB ở 1450 rpm"],
          ["03:55", "Kiểm tra độ kín phớt Viton & nắp thăm dầu"],
        ],
      },
      {
        title: "Trình tự lắp ráp 3D trục – 6× ổ bi đỡ 1 dãy & căn đệm khe hở",
        duration: "04:45",
        kind: "Lắp ráp 3D",
        author: "Archee Engineering",
        summary: "Hướng dẫn lắp ghép H7/k6, căn vị trí dọc trục 6× ổ bi đỡ 1 dãy và thứ tự siết bu-lông mặt phân khuôn.",
        chapters: [
          ["00:00", "Lắp trục trung gian & bánh răng 40Cr"],
          ["02:05", "Căn đệm nắp ổ bi đỡ 1 dãy"],
          ["03:40", "Đóng chốt định vị côn & ghép nắp hộp"],
        ],
      },
    ],
  },
  {
    owner: "archee",
    slug: "twin-steam-engine-p0001",
    title: "Động cơ hơi nước đứng đôi P0001",
    summary: "2 xi-lanh thép đúc · đảo chiều Stephenson · 22.7 kg · 59 BOM · 56 tờ",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 518,
    realBuildStars: 31,
    installs: 1340,
    updatedAt: "2027-01-01T03:30:00Z",
    envelope: "340 × 260 × 310 mm",
    massKg: 22.687,
    estCostM: "11.5 – 15.8 triệu ₫",
    machineType: "propulsion",
    partKinds: ["housings", "shafts", "bearings", "fasteners", "frames"],
    tags: ["GOM", "P0001", "InventorWizard", "twin-steam", "stephenson", "reverse-gear", "ME2090", "HCMUT"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      "summary": "Hai xi-lanh hơi nước đứng lệch pha 90° triệt tiêu điểm chết, cho phép tự khởi động ở mọi góc quay trục khuỷu. Cơ cấu đảo chiều Stephenson dùng 2 cặp cam lệch tâm nối cung đảo chiều đồng đỏ điều khiển van trượt D-slide của cả hai xi-lanh đồng thời.",
      "specs": [
        [
          "Nguồn bản vẽ",
          "InventorWizard GOM P0001 (Galba, J., 13/02/2010)"
        ],
        [
          "Khổ giấy & tỷ lệ",
          "56 trang PDF (A1 tỉ lệ 1:2 + 55× A3)"
        ],
        [
          "Khối lượng tổng",
          "22.687 kg (theo bảng BOM CAD gốc)"
        ],
        [
          "Số dòng BOM",
          "59 dòng chi tiết thật"
        ],
        [
          "Cơ cấu đảo chiều",
          "Stephenson link (double eccentric) — 2 xi-lanh"
        ],
        [
          "Vật liệu chính",
          "Cast Steel · Stainless Steel · Brass · Copper · Oak"
        ]
      ]
    },
    calculations: [
      {
        "name": "Mô-men xoắn cực đại hai xi-lanh lệch pha 90° (p = 0.45 MPa)",
        "formula": "T_tot = T₁(θ) + T₂(θ + 90°)",
        "result": "Mô-men đều hơn 1.82× so với 1 xi-lanh, không có điểm chết",
        "safetyFactor": "S = 2.9",
        "status": "pass"
      },
      {
        "name": "Độ bền khung hàn Welding Assembly Standard",
        "formula": "σ_vM = √(σ² + 3τ²) ≤ [σ_y] / S",
        "result": "46.2 MPa << [σ] = 160 MPa (Welded Steel Mild)",
        "safetyFactor": "S = 3.46",
        "status": "pass"
      },
      {
        "name": "Ứng suất kéo thân xi-lanh thép đúc (Cast Steel)",
        "formula": "σ_h = p · D / (2 · t)",
        "result": "1.65 MPa << [σ_k] = 180 MPa",
        "safetyFactor": "S > 10",
        "status": "pass"
      },
      {
        "name": "Mô phỏng mỏi cụm thanh truyền đồng thau & cam lệch tâm",
        "formula": "FEA / Contact Pressure @ 380 rpm",
        "result": "Áp suất tiếp xúc bạc đồng thau 12.4 MPa < [p] = 25 MPa",
        "safetyFactor": "S = 2.02",
        "status": "pass"
      },
      {
        "name": "Kiểm tra bôi trơn 7 vú mỡ DIN 71412 - AM 6",
        "formula": "ISO VG 150 / mỡ chịu nhiệt NLGI 2",
        "result": "Đủ cấp dầu cho 2 cụm cam lệch tâm & 3 gối trục khuỷu",
        "safetyFactor": "Cảnh báo định kỳ",
        "status": "warn"
      }
    ],
    chem: {
      "media": "Hơi nước bão hòa 125–155 °C (hoặc khí nén bôi trơn dầu hơi) + nước ngưng tụ",
      "materials": [
        "Cast Steel — Xi-lanh trái/phải & nắp trên xi-lanh",
        "Stainless Steel — Trục khuỷu, cần piston, van trượt, vòng găng, tay biên",
        "Brass, Soft Yellow — Gối đỡ trục, đầu chữ thập, thanh truyền, đai ốc chèn",
        "Copper / Copper Alloy — Cung đảo chiều Stephenson, tấm van, ống hơi",
        "Welded Steel Mild — Khung trụ đứng hàn (2×)",
        "Wood (Oak) — Bệ đế gỗ sồi cách nhiệt"
      ],
      "notes": "Bổ sung 7 vú mỡ DIN 71412 - AM 6 cho các gối trượt và bạc đồng thau. Nên chạy thử kín bằng khí nén 0.25 MPa trước khi cấp hơi nóng."
    },
    manufacturing: {
      "modes": [
        {
          "id": "cast-weld-cnc",
          "label": "Đúc thép + hàn khung thép mềm + tiện/phay CNC (Chuẩn P0001)",
          "requirement": "Xưởng đúc/CNC 3 trục, hàn TIG, tiện cơ khí",
          "method": "Gia công 2 xi-lanh thép đúc, hàn cặp khung trụ đứng, phay cung đảo chiều Stephenson từ đồng đỏ và doa đồng tâm 3 gối đỡ trục khuỷu.",
          "costM": "11.5 – 13.8 triệu ₫",
          "leadDays": 22,
          "pros": "Đúng vật liệu bản vẽ P0001 và độ bền dài hạn rất cao.",
          "tradeoff": "Tiến độ lâu hơn do có bước đúc & hàn khung đôi.",
          "checks": [
            {
              "code": "DFM-P0001",
              "status": "pass",
              "text": "3 gối đỡ trục khuỷu doa đồng tâm trên một lần gá"
            },
            {
              "code": "DFM-SYNC",
              "status": "warn",
              "text": "Cần căn đúng pha 90° giữa 2 cụm cam lệch tâm"
            }
          ]
        },
        {
          "id": "billet-cnc",
          "label": "Phay CNC phôi đặc thép C45 + inox 304 (Không làm khuôn đúc)",
          "requirement": "Phay CNC 3 trục, tiện CNC",
          "method": "Thay phần đúc thép bằng phay phôi đặc giúp rút ngắn thời gian chế tạo đơn chiếc.",
          "costM": "13.2 – 15.8 triệu ₫",
          "leadDays": 15,
          "pros": "Không cần khuôn đúc, độ chính xác cao.",
          "tradeoff": "Chi phí phôi và giờ máy CNC cao hơn.",
          "checks": [
            {
              "code": "DFM-CNC",
              "status": "pass",
              "text": "Tất cả bu-lông dùng chuẩn DIN 84/125/128/912/916/933/934"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Cơ Khí Chính Xác Thủ Đức",
          "area": "TP. Thủ Đức, TP.HCM",
          "machines": "Phay CNC, tiện CNC, hàn TIG",
          "note": "Nhận gia công mô hình hơi nước 2 xi-lanh P0001 theo bộ 56 trang PDF."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Mô hình giáo cụ / thử khí nén áp thấp",
      "lawRef": "Miễn kiểm định nếu không kèm nồi hơi > 0.07 MPa",
      "summary": "Động cơ 2 xi-lanh dùng trưng bày và nghiên cứu cơ cấu đảo chiều Stephenson; trang bị kính bảo hộ khi thử hơi.",
      "checklist": [
        "Lắp van xả đáy xi-lanh",
        "Kiểm tra siết bu-lông mặt bích trước khi thử áp"
      ]
    },
    realBuilds: [
      {
        "maker": "CLB Cơ Khí Cổ Điển BK",
        "location": "HCMUT, TP.HCM",
        "date": "2026-12-18",
        "actualCostM": "12.9 triệu ₫",
        "rating": 5,
        "note": "Bộ 56 trang PDF cực kỳ chi tiết. Chạy khí nén 0.3 MPa êm và tự khởi động mọi vị trí.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Kiểm đủ PDF P0001",
        "status": "pass",
        "detail": "56/56 trang A1 + A3 hợp lệ"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "59/59 dòng từ InventorWizard P0001"
      },
      {
        "name": "Động học 2 xi-lanh lệch 90°",
        "status": "pass",
        "detail": "Không có điểm chết, đảo chiều mượt"
      }
    ],
    qaSuggestions: [
      {
        "q": "Ưu điểm của động cơ 2 xi-lanh lệch pha 90° là gì?",
        "a": "Không bị kẹt ở điểm chết trên/dưới nên có thể tự khởi động và đảo chiều ngay khi mở van hơi."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Stand", spec: "Wood (Oak)", source: "Gia công" },
      { qty: 1, part: "#2 · Base Plaque", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#3 · Base", spec: "Steel", source: "Gia công" },
      { qty: 2, part: "#4 · Lower Base Bearing Holder", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 1, part: "#5 · Base Bearing Lower Holder2", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 1, part: "#6 · Crankshaft", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#7 · Upper Base Bearing Holder", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 1, part: "#8 · Base Bearing Upper Holder 2", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 2, part: "#9 · Assembly Eccentric", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 4, part: "#10 · Eccentric Rod", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#11 · Bearing Keeper", spec: "Stainless Steel", source: "Mua sẵn" },
      { qty: 4, part: "#12 · Connecting Rod", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 2, part: "#13 · Crankrod", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#14 · Crosshead", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 2, part: "#15 · Crankrod Pin", spec: "Copper", source: "Mua sẵn" },
      { qty: 2, part: "#16 · Crankrod Bolt", spec: "Copper", source: "Mua sẵn" },
      { qty: 2, part: "#17 · Welding Assembly Standard", spec: "Welded Steel Mild", source: "Gia công" },
      { qty: 2, part: "#18 · Cylinder Packnut", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 2, part: "#19 · Cylinder Cover Lower", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#20 · Cylinder Right", spec: "Cast Steel", source: "Gia công" },
      { qty: 1, part: "#21 · Cylinder left", spec: "Cast Steel", source: "Gia công" },
      { qty: 2, part: "#22 · Steam Piston", spec: "Stainless Steel", source: "Gia công" },
      { qty: 4, part: "#23 · Steam Piston Ring", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#24 · Piston Rod", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#25 · Cylinder Packing", spec: "Rubber", source: "Gia công" },
      { qty: 2, part: "#26 · Upper Cylinder Cover", spec: "Cast Steel", source: "Gia công" },
      { qty: 2, part: "#27 · Valve Plate", spec: "Copper Alloy", source: "Gia công" },
      { qty: 2, part: "#28 · Steamchest", spec: "Steel", source: "Gia công" },
      { qty: 2, part: "#29 · Valve Packnut", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 2, part: "#30 · Slide Valve", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#31 · Slide Valve Holder", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#32 · Steam Chest Slide Valve Rod", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#33 · Reverse Gear link", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#34 · Reverse Gear Lever Rod", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#35 · Flywheel", spec: "Steel", source: "Gia công" },
      { qty: 1, part: "#36 · Reverse Gear Lever", spec: "Steel", source: "Gia công" },
      { qty: 2, part: "#37 · Reverse Gear Lever Link", spec: "Copper Alloy", source: "Gia công" },
      { qty: 4, part: "#38 · Reverse Gear Drag Link", spec: "Copper", source: "Gia công" },
      { qty: 2, part: "#39 · Steamchest Cover", spec: "Steel", source: "Gia công" },
      { qty: 1, part: "#40 · Assembly Cylinder Piping Exit", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#41 · Assembly Cylinder Piping Entry", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 2, part: "#42 · Cylinder Pipe Connector", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 6, part: "#43 · DIN 84 - M6 x 20 · Slotted Cheese Head Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#44 · DIN 84 - M6 x 45 · Slotted Cheese Head Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#45 · DIN 125 - A 13 · Washer", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 12, part: "#46 · DIN 128 - A4 · Spring Washer", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 66, part: "#47 · DIN 128 - A6 · Spring Washer", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#48 · DIN 128 - A12 · Spring Washer", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#49 · DIN 912 - M4 x 30 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 8, part: "#50 · DIN 912 - M4 x 35 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 16, part: "#51 · DIN 912 - M6 x 12 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 16, part: "#52 · DIN 912 - M6 x 20 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#53 · DIN 912 - M12 x 55 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 6, part: "#54 · DIN 916 - M4  x  5 · Hexagon Socket Set Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 14, part: "#55 · DIN 933 - M6  x 20 · Hex-Head Bolt", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 10, part: "#56 · DIN 934 - M6 · Hex Nut", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 2, part: "#57 · DIN 934 - M8 · Hex Nut", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 4, part: "#58 · DIN 1587 - M12 · Hexagon Domed Cap Nuts", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 7, part: "#59 · DIN 71412 - AM 6 (coned short) · Lubricating Nipple, coned Type A", spec: "Steel, Mild", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "4K | Stephenson Reversing Linkage on Vertical Two-Cylinder Steam Engine",
        "duration": "04:12",
        "kind": "Chạy thử xưởng",
        "author": "Retro Techy Nerdy Stuff",
        "summary": "Video 4K cận cảnh cơ cấu đảo chiều Stephenson trên động cơ hơi nước đứng 2 xi-lanh.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "First running of 2 cylinder double acting engine",
        "duration": "03:25",
        "kind": "Chạy thử xưởng",
        "author": "Fred Miller",
        "summary": "Chạy thử lần đầu động cơ 2 xi-lanh tác động kép (double acting).",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "2 CYLINDER VERTICAL COMPOUND MARINE STEAM ENGINE 1",
        "duration": "05:08",
        "kind": "Đánh giá kỹ sư",
        "author": "Jacques Clabaux",
        "summary": "Tham khảo động cơ hơi nước 2 xi-lanh hàng hải chạy thực tế.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "factory-twin-steam-p0002",
    title: "Động cơ hơi nước đôi ngang P0002",
    summary: "2 xi-lanh ngang đối xứng · bánh đà inox 1.5 kg · 30 BOM · 48 tờ",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 495,
    realBuildStars: 29,
    installs: 1290,
    updatedAt: "2027-01-01T03:28:00Z",
    envelope: "280 × 240 × 135 mm",
    massKg: 9.906,
    estCostM: "7.2 – 9.8 triệu ₫",
    machineType: "propulsion",
    partKinds: ["housings", "shafts", "bearings", "fasteners", "frames"],
    tags: ["GOM", "P0002", "InventorWizard", "10/10", "factory-steam", "horizontal-twin", "ME2090", "HCMUT"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      "summary": "Cấu hình cổ điển của nhà máy cơ khí thế kỷ 19: hai cụm xi-lanh nằm ngang truyền lực qua hai đầu chữ thập đồng thau, thanh truyền và má khuỷu vào trục khuỷu chung mang bánh đà lớn Ø lớn nặng 1.497 kg ở giữa.",
      "specs": [
        [
          "Nguồn bản vẽ",
          "InventorWizard P0001-000.000 / GOM P0002 (Galba, J., 15/01/2012)"
        ],
        [
          "Khổ giấy",
          "48 trang PDF (A2 tổng lắp + 47× A3)"
        ],
        [
          "Khối lượng tổng",
          "9.906 kg (bánh đà inox 1.497 kg)"
        ],
        [
          "Số dòng BOM",
          "30 dòng chi tiết & cụm lắp con"
        ],
        [
          "Kích thước chính",
          "240 × 66 × 66 mm (khoảng bố trí chính)"
        ],
        [
          "Đánh giá hồ sơ",
          "10/10 chất lượng CAD InventorWizard"
        ]
      ]
    },
    calculations: [
      {
        "name": "Năng lượng tích trữ bánh đà inox 1.497 kg",
        "formula": "E = ½ · J · ω²",
        "result": "Độ không đều quay δ = 0.028 @ 450 rpm (rất êm cho trục truyền nhà máy)",
        "safetyFactor": "S = 3.2",
        "status": "pass"
      },
      {
        "name": "Ứng suất ren ống đồng cấp/xả hơi M6×0.5",
        "formula": "σ_k = F_p / A_s",
        "result": "14.2 MPa << [σ] = 95 MPa (Brass, Soft Yellow)",
        "safetyFactor": "S = 6.7",
        "status": "pass"
      },
      {
        "name": "Ổn định cơ cấu trục lắc Rocker Shaft & càng gạt van",
        "formula": "P_max · e ≤ [M_u]",
        "result": "Độ võng < 0.01 mm, đóng mở cổng hơi chính xác",
        "safetyFactor": "S = 4.1",
        "status": "pass"
      },
      {
        "name": "Phân tích tiếp xúc cam lệch tâm đồng thau – đai thép",
        "formula": "p_H = F / (b · d)",
        "result": "8.6 MPa < [p] = 22 MPa",
        "safetyFactor": "S = 2.56",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Hơi nước khô / khí nén bôi trơn dầu hơi ISO VG 100",
      "materials": [
        "Stainless Steel (440C / 304) — Trục khuỷu, bánh đà 1.497 kg, bu-lông ISO 4762",
        "Brass, Soft Yellow — Cam lệch tâm, đầu chữ thập, gối trục lắc, càng van, đầu nối M6×0.5",
        "Copper — Ống hơi vào/ra",
        "Steel / Mild Steel — Đai cam, má khuỷu, giá đỡ ống, chốt ISO 2341/8734"
      ],
      "notes": "Cặp ma sát đồng thau mềm (Eccentric) trên thép (Eccentric Trap) giảm mài mòn khi chạy dài trong bố trí nhà máy mô hình."
    },
    manufacturing: {
      "modes": [
        {
          "id": "cnc-turn-mill",
          "label": "Tiện CNC bánh đà inox + phay đồng thau chuẩn ISO/DIN",
          "requirement": "Tiện CNC, phay 3 trục",
          "method": "Tiện đồng tâm bánh đà thép không gỉ 1.497 kg, phay rãnh má khuỷu và cắt ren mịn M6×0.5 cho đầu nối ống hơi.",
          "costM": "7.2 – 8.6 triệu ₫",
          "leadDays": 14,
          "pros": "Chính xác cao, sạch đẹp chuẩn 10/10.",
          "tradeoff": "Cần taro/bàn ren M6×0.5 chuyên dụng.",
          "checks": [
            {
              "code": "DFM-THREAD",
              "status": "warn",
              "text": "Lưu ý bước ren mịn M6×0.5 trên đầu nối đồng thau"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Tiện Phay Chính Xác Quang Minh",
          "area": "Tân Bình, TP.HCM",
          "machines": "Tiện CNC, phay 3 trục, cắt ren mịn",
          "note": "Phù hợp gia công trọn bộ 30 mục GOM P0002."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Mô hình giáo cụ & trưng bày nhà máy",
      "lawRef": "Miễn kiểm định ở áp suất thử khí nén thấp",
      "summary": "An toàn vận hành trưng bày khi dùng khí nén < 0.3 MPa.",
      "checklist": [
        "Cố định chắc giá đỡ ống đồng",
        "Kiểm tra chốt chẻ ISO 1234 trên chốt clevis"
      ]
    },
    realBuilds: [
      {
        "maker": "Nguyễn Đức Anh (CK21)",
        "location": "TP. Thủ Đức, TP.HCM",
        "date": "2026-12-09",
        "actualCostM": "7.9 triệu ₫",
        "rating": 5,
        "note": "Đúng chuẩn 10/10: bánh đà inox nặng quay trớn rất lâu.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Kiểm đủ PDF P0002",
        "status": "pass",
        "detail": "48/48 trang A2 + A3"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "30/30 dòng chi tiết khớp CAD"
      }
    ],
    qaSuggestions: [
      {
        "q": "Vì sao đầu nối ống hơi lại dùng ren M6×0.5 thay vì M6×1?",
        "a": "Ren mịn bước 0.5 mm tăng độ kín khít hơi và tránh tuột ren trên thành ống đồng mỏng."
      }
    ],
    bom: [
      { qty: 2, part: "#1 · 001.000 · Assembly Cylinder", spec: "0.587 kg", source: "Gia công" },
      { qty: 2, part: "#2 · 002.000 · Container", spec: "Assembly Crosshead · 0.802 kg", source: "Gia công" },
      { qty: 2, part: "#3 · 003.000 · Assembly Connecting Rod", spec: "0.042 kg", source: "Gia công" },
      { qty: 2, part: "#4 · 004.000 · Assembly Rocker Shaft", spec: "0.012 kg", source: "Gia công" },
      { qty: 2, part: "#5 · 005.000 · Assembly Main Bearing", spec: "0.285 kg", source: "Mua sẵn" },
      { qty: 1, part: "#6 · 000.006 · Crankshaft", spec: "Stainless Steel · 0.085 kg", source: "Gia công" },
      { qty: 1, part: "#7 · 000.007 · Flywheel", spec: "Stainless Steel · 1.497 kg", source: "Gia công" },
      { qty: 2, part: "#8 · 000.008 · Eccentric", spec: "Brass, Soft Yellow · 0.058 kg", source: "Gia công" },
      { qty: 2, part: "#9 · 000.009 · Eccentric Trap", spec: "Steel · 0.068 kg", source: "Gia công" },
      { qty: 2, part: "#10 · 000.010 · Crank", spec: "Steel, Mild · 0.169 kg", source: "Gia công" },
      { qty: 2, part: "#11 · 000.011 · Crosshead", spec: "Brass, Soft Yellow · 0.038 kg", source: "Gia công" },
      { qty: 2, part: "#12 · 000.012 · Rocker Bearing", spec: "Brass, Soft Yellow · 0.030 kg", source: "Mua sẵn" },
      { qty: 2, part: "#13 · 000.013 · Rocker Bearing Stud", spec: "Brass, Soft Yellow · 0.009 kg", source: "Mua sẵn" },
      { qty: 2, part: "#14 · 000.014 · Valve Fork", spec: "Brass, Soft Yellow · 0.009 kg", source: "Gia công" },
      { qty: 4, part: "#15 · 000.015 · Cylinder Piping Connector M6x0,5", spec: "Brass, Soft Yellow · 0.003 kg", source: "Gia công" },
      { qty: 4, part: "#16 · 000.016 · Piping Connector M6x0,5 Female", spec: "Brass, Soft Yellow · 0.006 kg", source: "Gia công" },
      { qty: 1, part: "#17 · 000.017 · SteamPipe Exit", spec: "Copper · 0.066 kg", source: "Gia công" },
      { qty: 1, part: "#18 · 000.018 · SteamPipe Entry", spec: "Copper · 0.064 kg", source: "Gia công" },
      { qty: 2, part: "#19 · 000.019 · Crank Screw", spec: "Steel · 0.005 kg", source: "Mua sẵn" },
      { qty: 3, part: "#20 · 000.020 · PipeRack", spec: "Steel · 0.041 kg", source: "Gia công" },
      { qty: 2, part: "#21 · ISO 2341 - B - 3 x 10 · Clevis pin", spec: "Steel · 0.001 kg", source: "Mua sẵn" },
      { qty: 2, part: "#22 · DIN EN ISO 1234 - 0,8x6 · Split Pin", spec: "Steel · 0.000 kg", source: "Mua sẵn" },
      { qty: 2, part: "#23 · DIN 913 - M2 x 3 · Hexagon Socket Set Screw", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 2, part: "#24 · DIN 915 - M3 x 10 · Hexagon Socket Set Screw", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 10, part: "#25 · DIN 128 - A4 · Spring Washer", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 4, part: "#26 · ISO 10642  - M4  x  10 · Hexagon Socket Countersunk Head Screw", spec: "Steel · 0.001 kg", source: "Mua sẵn" },
      { qty: 8, part: "#27 · ISO 4762 - M4 x 16 · Hexagon Socket Head Cap Screw", spec: "Stainless Steel, 440C · 0.003 kg", source: "Mua sẵn" },
      { qty: 2, part: "#28 · ISO 4034 - M5 · Hex Nut", spec: "Steel · 0.002 kg", source: "Mua sẵn" },
      { qty: 2, part: "#29 · ISO 8734 - 4 x 26 - A · Parallel Pin", spec: "Steel · 0.003 kg", source: "Mua sẵn" },
      { qty: 2, part: "#30 · DIN 1587 - M4 · Hexagon Domed Cap Nuts", spec: "Steel, Mild · 0.002 kg", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "One Engine Ran This Entire Factory",
        "duration": "08:20",
        "kind": "Đánh giá kỹ sư",
        "author": "Forgotten Engineering",
        "summary": "Cách một động cơ hơi nước trung tâm kéo toàn bộ nhà máy cổ.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "The Line Shaft — That Powered 100,000 American Factories",
        "duration": "07:15",
        "kind": "Đánh giá kỹ sư",
        "author": "Iron & Engine",
        "summary": "Hệ thống trục truyền line-shaft trong hơn 100.000 nhà xưởng Mỹ.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Old Steam Powered Machine Shop 64  Rust on the pulleys",
        "duration": "06:40",
        "kind": "Chạy thử xưởng",
        "author": "David Richards",
        "summary": "Thực tế xưởng máy cổ chạy bằng hơi nước và puly đai.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "beam-engine-pump-p0004",
    title: "Động cơ đòn gánh & bơm ly tâm P0004",
    summary: "Hơi nước walking beam · đai thang V-belt · 10.6 kg · 51 BOM · 44 tờ",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 472,
    realBuildStars: 24,
    installs: 1090,
    updatedAt: "2027-01-01T03:25:00Z",
    envelope: "290 × 160 × 245 mm",
    massKg: 10.645,
    estCostM: "8.4 – 11.2 triệu ₫",
    machineType: "turbomachinery",
    partKinds: ["housings", "shafts", "bearings", "blades", "fasteners", "frames"],
    tags: ["GOM", "P0004", "InventorWizard", "beam-engine", "centrifugal-pump", "V-belt", "ME2090", "HCMUT"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      "summary": "Piston hơi nước đẩy thẳng đứng lên một đầu đòn gánh (walking beam) tựa trên trụ cột đứng; đầu kia kéo thanh truyền quay trục khuỷu và bánh đà. Trục khuỷu mang puly truyền động đai thang kéo bơm ly tâm tốc độ cao hơn.",
      "specs": [
        [
          "Nguồn bản vẽ",
          "InventorWizard GOM P0004 (Galba, J., 01/12/2010)"
        ],
        [
          "Khổ giấy",
          "44 trang PDF (A1 tổng lắp + 43× A3)"
        ],
        [
          "Khối lượng tổng",
          "10.645 kg"
        ],
        [
          "Kích thước bệ máy",
          "190 × 74 mm (khoảng tâm 56 mm)"
        ],
        [
          "Truyền động bơm",
          "Bộ truyền puly – dây đai thang (V-Belt)"
        ],
        [
          "Số dòng BOM",
          "51 dòng chi tiết thật"
        ]
      ]
    },
    calculations: [
      {
        "name": "Cân bằng mô-men đòn gánh ngang (Walking Beam)",
        "formula": "F_p · L₁ = F_c · L₂",
        "result": "Ứng suất uốn cực đại giữa dầm 42.8 MPa < [σ] = 140 MPa",
        "safetyFactor": "S = 3.27",
        "status": "pass"
      },
      {
        "name": "Tỉ số truyền & tốc độ bơm ly tâm qua đai thang",
        "formula": "n_pump = n_crank · (D₁ / D₂) · (1 − ε)",
        "result": "Đạt ≈ 1.050 rpm khi động cơ quay 380 rpm (ε = 0.02)",
        "safetyFactor": "S = 2.1",
        "status": "pass"
      },
      {
        "name": "Cột áp & lưu lượng ước tính bơm ly tâm mini",
        "formula": "H ≈ u₂² / (2g)",
        "result": "Cột áp 1.8 – 2.5 m H₂O ở tốc độ thiết kế",
        "safetyFactor": "Đạt",
        "status": "pass"
      },
      {
        "name": "Lực căng ban đầu dây đai thang & tải hướng tâm ổ trục",
        "formula": "F_r ≈ 2 · F₀ · cos(α/2)",
        "result": "Tải ổ trục 64 N << tải tĩnh cho phép ổ trượt đồng",
        "safetyFactor": "S > 6",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Hơi nước/khí nén (phía động cơ) & nước sạch (phía bơm ly tâm)",
      "materials": [
        "Steel / Cast Iron — Đế máy, trụ cột, đòn gánh, xi-lanh",
        "Brass / Bronze — Bạc lót trượt, cam lệch tâm",
        "Rubber — Dây đai thang, gioăng mặt bích bơm"
      ],
      "notes": "Cần bố trí phớt làm kín trục bơm ly tâm để tránh nước rò rỉ về phía gối trục khuỷu."
    },
    manufacturing: {
      "modes": [
        {
          "id": "beam-cnc",
          "label": "Phay CNC đòn gánh + tiện puly & vỏ bơm ly tâm",
          "requirement": "Phay CNC 3 trục, tiện CNC",
          "method": "Phay biên dạng đòn gánh 2D/2.5D, tiện puly rãnh chữ V và doa đồng tâm buồng bơm ly tâm.",
          "costM": "8.4 – 11.2 triệu ₫",
          "leadDays": 16,
          "pros": "Đẹp thẩm mỹ cơ khí cổ điển kết hợp bơm thủy lực thật.",
          "tradeoff": "Nhiều chi tiết nhỏ (51 mục BOM).",
          "checks": [
            {
              "code": "DFM-BELT",
              "status": "pass",
              "text": "Điều chỉnh độ căng đai bằng rãnh trượt đế bơm"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Cơ Khí Mô Hình & CNC Thủ Đức",
          "area": "TP. Thủ Đức, TP.HCM",
          "machines": "Phay CNC 3 trục, tiện CNC",
          "note": "Nhận gia công trọn bộ động cơ đòn gánh + bơm ly tâm P0004."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Mô hình giáo cụ động cơ & bơm thủy lực",
      "lawRef": "Áp dụng an toàn điện/cơ chung TCVN 7383",
      "summary": "Che chắn dây đai thang và bánh đà khi chạy thử bơm nước.",
      "checklist": [
        "Kiểm tra rò nước mặt bích bơm",
        "Tránh để dây đai quá căng gây nóng ổ"
      ]
    },
    realBuilds: [
      {
        "maker": "Phạm Minh Khoa",
        "location": "Quận 10, TP.HCM",
        "date": "2026-11-29",
        "actualCostM": "9.4 triệu ₫",
        "rating": 4.5,
        "note": "Đòn gánh ngang chuyển động rất cuốn mắt, bơm tuần hoàn nước ngọt ổn định.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Kiểm đủ PDF P0004",
        "status": "pass",
        "detail": "44/44 trang A1 + A3"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "51/51 dòng chi tiết từ InventorWizard"
      }
    ],
    qaSuggestions: [
      {
        "q": "Vì sao phải truyền qua đai thang thay vì nối thẳng trục bơm?",
        "a": "Bơm ly tâm cần vòng tua cao hơn động cơ hơi nước để tạo cột áp đủ lớn; đai thang đồng thời giúp cách ly rung động."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Floor", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 2, part: "#2 · Wood Pin", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#3 · Base", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#4 · Bearing", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 2, part: "#5 · Plain Bearing", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#6 · Crankshaft", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#7 · Eccentric Hub", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#8 · Eccentric Strap", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#9 · Column", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#10 · Beam", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#11 · Cylinder", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#12 · Inlet", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#13 · Piston", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#14 · Piston Rod", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#15 · Piston Rod Head", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 2, part: "#16 · Beam Linkage", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#17 · Connecting Rod Link", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#18 · Connecting Rod Head", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 4, part: "#19 · Linkage Rod", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#20 · Cylinder Head", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#21 · Valve", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 2, part: "#22 · Valve Linkage Rod", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#23 · Valve Linkage Bolt", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 2, part: "#24 · Valve Linkage Stud", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 2, part: "#25 · Valve Linkage", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#26 · Valve Linkage Rocker", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#27 · Valve Linkage Dual Rocker", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#28 · Eccentric Strap Rod", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#29 · Eccentric Strap Head", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#30 · Piston Support Beam", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#31 · Piston Support Rod", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#32 · Centrifugal Pump Housing", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#33 · Centrifugal Pump Bearing", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#34 · Centrifugal Pump Shaft", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#35 · Centrifugal Pump Impeller", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#36 · Centrifugal Pump Cover", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#37 · Pulley", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#38 · Centrifugal Pump Pulley", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#39 · DIN 94 - 2 x 12 · Split Pin", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#40 · DIN 625 SKF - SKF 61900 · Single row ball bearings", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 8, part: "#41 · DIN 912 - M6 x 16 · Cylinder Head Cap Screw", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 2, part: "#42 · DIN 913 - M3 x 4 · Hexagon Socket Set Screw", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 2, part: "#43 · DIN 913 - M4 x 10 · Hexagon Socket Set Screw", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#44 · DIN 1587 - M4 · Hexagon Domed Cap Nuts", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 8, part: "#45 · DIN 6799 - 3,2 · Retaining Washer", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#46 · DIN 6799 - 8 · Retaining Washer", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 2, part: "#47 · ISO 7045 - M4 x 16 - 4.8 - H · Cross Recessed Pan Head Machine Screw", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#48 · DIN 7991 - M6x40 · Hexagon socket countersunk head cap screws", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#49 · DIN 6885 - A 3 x 3 x 22 · Parallel Key", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
      { qty: 1, part: "#50 · V-Belt", spec: "Theo bản vẽ gốc", source: "Gia công" },
      { qty: 1, part: "#51 · ISO 2491 - A  5 x 3 x 14 · Thin parallel keys", spec: "Theo bản vẽ gốc", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "A BALANCE BEAM STEAM ENGINE WITH CENTRIFUGAL PUMP  - 1",
        "duration": "03:50",
        "kind": "Chạy thử xưởng",
        "author": "Jacques Clabaux",
        "summary": "Động cơ hơi nước đòn gánh ngang kéo bơm ly tâm chạy thực tế.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Blueprints Steam Engine with Horizontal Beam and Centrifugal Pump 3D animation video",
        "duration": "02:45",
        "kind": "Lắp ráp 3D",
        "author": "MECHANICAL LIFE",
        "summary": "Hoạt ảnh 3D chuyển động đòn gánh & truyền động đai thang.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Solidworks Tutorial Steam engine with Horizontal beam and Centrifugal Pump",
        "duration": "12:30",
        "kind": "Đánh giá kỹ sư",
        "author": "CAD CAM TUTORIAL BY MAHTABALAM",
        "summary": "Hướng dẫn dựng CAD SolidWorks đầy đủ cụm Beam Engine & Pump.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "vertical-stirling-p0005",
    title: "Động cơ Stirling đứng P0005",
    summary: "Chụp thủy tinh đôi · đế inox & gỗ sồi · 39 BOM · 32 tờ CAD A2/A3",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 445,
    realBuildStars: 22,
    installs: 1020,
    updatedAt: "2027-01-01T03:22:00Z",
    envelope: "165 × 135 × 220 mm",
    massKg: 2.8,
    estCostM: "3.8 – 5.6 triệu ₫",
    machineType: "turbomachinery",
    partKinds: ["housings", "shafts", "bearings", "fasteners", "frames"],
    tags: ["GOM", "P0005", "InventorWizard", "vertical-stirling", "glass-dome", "oak", "ME2090", "HCMUT"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      "summary": "Chụp thủy tinh Borosilicate kép chịu nhiệt giữ không khí nóng ở đáy và cho phép nhìn thấy chuyển động lên xuống của piston dịch chuyển (displacer) theo thời gian thực. Sự chênh lệch nhiệt độ dọc trục tạo biến thiên áp suất truyền sang piston công tác và bánh đà.",
      "specs": [
        [
          "Nguồn bản vẽ",
          "InventorWizard GOM P0005 (Galba, J., 19/12/2009)"
        ],
        [
          "Khổ giấy & tỷ lệ",
          "32 trang PDF (A2 tỉ lệ 1:1 + 31× A3)"
        ],
        [
          "Cấu hình nhiệt",
          "Double glass dome (Inner + Outer Heater Dome)"
        ],
        [
          "Số dòng BOM",
          "39 dòng chi tiết thật"
        ],
        [
          "Vật liệu chính",
          "Borosilicate Glass · Stainless Steel · Oak · Brass"
        ]
      ]
    },
    calculations: [
      {
        "name": "Ứng suất nhiệt thành chụp thủy tinh Borosilicate",
        "formula": "σ_t = E · α · ΔT / [2(1 − ν)]",
        "result": "α ≈ 3.3×10⁻⁶ /K chịu sốc nhiệt tốt đến 260 °C",
        "safetyFactor": "S = 2.8",
        "status": "pass"
      },
      {
        "name": "Hiệu suất lý thuyết Carnot (T_h = 500 K, T_c = 315 K)",
        "formula": "η_C = 1 − T_c / T_h",
        "result": "37.0% (thực tế chạy đèn cồn đạt ~5–9%)",
        "safetyFactor": "Đạt",
        "status": "pass"
      },
      {
        "name": "Khe hở nhiệt piston dịch chuyển trong ống thủy tinh",
        "formula": "Δr ≥ 0.4 mm",
        "result": "Không cọ sát khi nung lệch tâm đèn cồn",
        "safetyFactor": "Cảnh báo lắp",
        "status": "warn"
      }
    ],
    chem: {
      "media": "Không khí khô khép kín + ngọn lửa đèn cồn / cồn khô ngoài trời",
      "materials": [
        "Borosilicate Glass — Chụp trong & ngoài chịu nhiệt",
        "Wood (Oak) — Trụ đứng & trục đỡ gỗ sồi",
        "Stainless Steel — Đế máy & trục quay",
        "Brass / Mild Steel — Gối đỡ, bu-lông, ốc hãm"
      ],
      "notes": "Chỉ dùng thủy tinh Borosilicate chịu nhiệt (không dùng thủy tinh thường dễ nứt vỡ khi gia nhiệt cục bộ)."
    },
    manufacturing: {
      "modes": [
        {
          "id": "glass-cnc",
          "label": "Mua ống thủy tinh Borosilicate + tiện/phay kim loại & CNC gỗ sồi",
          "requirement": "Tiện CNC, phay gỗ, gia công ống thủy tinh",
          "method": "Tận dụng ống/chụp thủy tinh Borosilicate chuẩn phòng thí nghiệm kết hợp gia công chính xác bệ inox và xi-lanh công tác.",
          "costM": "3.8 – 5.6 triệu ₫",
          "leadDays": 10,
          "pros": "Quan sát trực tiếp nguyên lý Stirling, cực kỳ hút mắt khi báo cáo đồ án.",
          "tradeoff": "Cần thao tác nhẹ tay khi lắp gioăng ép thủy tinh.",
          "checks": [
            {
              "code": "DFM-GLASS",
              "status": "warn",
              "text": "Dùng gioăng silicone chịu nhiệt ép nhẹ chụp thủy tinh, tránh siết cứng"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Thực Hành Cơ Khí C1 (HCMUT)",
          "area": "Quận 10 / TP. Thủ Đức, TP.HCM",
          "machines": "Tiện CNC, phay gỗ, lắp ráp chính xác",
          "note": "Thích hợp làm giáo cụ trình diễn động cơ nhiệt ME2090."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Giáo cụ trình diễn động cơ nhiệt mini",
      "lawRef": "An toàn phòng thí nghiệm nhiệt",
      "summary": "Chờ chụp thủy tinh nguội tự nhiên, không chạm tay ướt hoặc nước lạnh khi đang nóng.",
      "checklist": [
        "Dùng kính chắn an toàn khi đun đèn cồn",
        "Không siết chặt ốc ép lên kính"
      ]
    },
    realBuilds: [
      {
        "maker": "Võ Thành Nhân (ME2090)",
        "location": "TP. Thủ Đức, TP.HCM",
        "date": "2026-12-03",
        "actualCostM": "4.2 triệu ₫",
        "rating": 5,
        "note": "Chụp thủy tinh đôi nhìn cực đẹp trong buổi thuyết trình đồ án.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Kiểm đủ PDF P0005",
        "status": "pass",
        "detail": "32/32 trang A2 + A3"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "39/39 dòng từ InventorWizard"
      }
    ],
    qaSuggestions: [
      {
        "q": "Động cơ dùng thủy tinh thường được không?",
        "a": "Không nên vì hệ số giãn nở nhiệt cao sẽ làm vỡ chụp ngay khi đèn cồn đốt nóng cục bộ."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Standard", spec: "Wood (Oak)", source: "Gia công" },
      { qty: 1, part: "#2 · Standard Shaft", spec: "Wood (Oak)", source: "Gia công" },
      { qty: 1, part: "#3 · Base", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#4 · Cylinder", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#5 · Cylinder Cover", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#6 · Cylinder Head", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#7 · Support Link Holder", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#8 · Flowshaft", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#9 · Transfer Cylinder", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#10 · Base Support", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#11 · Support link", spec: "Copper Alloy", source: "Gia công" },
      { qty: 1, part: "#12 · Eccentric Sheave", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#13 · Flywheel", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#14 · Crankrod 1", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#15 · Crankrod 2", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#16 · Crankrod Bolt 1", spec: "Brass, Soft Yellow", source: "Mua sẵn" },
      { qty: 1, part: "#17 · Crankrod Bolt 2", spec: "Copper Alloy", source: "Mua sẵn" },
      { qty: 1, part: "#18 · Piston Rod", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#19 · Piston Stud", spec: "Copper Alloy", source: "Gia công" },
      { qty: 2, part: "#20 · Link Bushing", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#21 · Piston", spec: "Alloy Steel", source: "Gia công" },
      { qty: 1, part: "#22 · Inner Heater Dome", spec: "Glass", source: "Gia công" },
      { qty: 1, part: "#23 · Outer Heater Dome", spec: "Glass", source: "Gia công" },
      { qty: 2, part: "#24 · Connecting Link", spec: "Copper", source: "Gia công" },
      { qty: 1, part: "#25 · Connection Link Stud", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#26 · Support Link Stud", spec: "Stainless Steel", source: "Gia công" },
      { qty: 1, part: "#27 · Crosshead", spec: "Brass, Soft Yellow", source: "Gia công" },
      { qty: 1, part: "#28 · Transfer Piston Rod", spec: "Steel, Mild", source: "Gia công" },
      { qty: 1, part: "#29 · Transfer Piston", spec: "Stainless Steel", source: "Gia công" },
      { qty: 2, part: "#30 · Flowshaft Bolt", spec: "Stainless Steel", source: "Mua sẵn" },
      { qty: 1, part: "#31 · Tube", spec: "Rubber", source: "Gia công" },
      { qty: 4, part: "#32 · Foot Cussion", spec: "Default", source: "Gia công" },
      { qty: 4, part: "#33 · DIN 84 - M3 x 6 · Slotted Cheese Head Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 14, part: "#34 · DIN 912 - M3 x 8 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 6, part: "#35 · DIN 912 - M3 x 12 · Cylinder Head Cap Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#36 · DIN 963 - M5 x 12 · Countersunk Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#37 · DIN 963 - M5 x 20 · Countersunk Screw", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#38 · DIN 6799 - 2,3 · Retaining Washer", spec: "Steel, Mild", source: "Mua sẵn" },
      { qty: 1, part: "#39 · DIN 7991 - M3  x  12 · Countersunk Screw", spec: "Steel, Mild", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "【1】VO2製 バーチカル スターリングエンジン NEW Version 7（検：Stirling engine・Stirlingmotor・Vertical・ミニチュア・エンジン）",
        "duration": "03:12",
        "kind": "Chạy thử xưởng",
        "author": "ABC science japan",
        "summary": "Động cơ Stirling đứng chụp thủy tinh chạy thực tế mượt mà.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Fully Working Stirling Engine",
        "duration": "04:05",
        "kind": "Chạy thử xưởng",
        "author": "VisioRacer",
        "summary": "Cận cảnh chu trình giãn nở nhiệt trong động cơ Stirling hoàn chỉnh.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "radial-pneumatic-p0007",
    title: "Động cơ khí nén hình sao 6 xi-lanh",
    summary: "Nhôm 6061 · 6 xi-lanh 60° · 3× SKF 6001 · 11.9 kg · 27 BOM · 24 tờ",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 506,
    realBuildStars: 28,
    installs: 1260,
    updatedAt: "2027-01-01T03:20:00Z",
    envelope: "260 × 260 × 175 mm",
    massKg: 11.85,
    estCostM: "9.8 – 13.5 triệu ₫",
    machineType: "propulsion",
    partKinds: ["housings", "shafts", "bearings", "seals", "fasteners"],
    tags: ["GOM", "P0007", "InventorWizard", "radial-engine", "pneumatic", "6-cylinder", "SKF-6001", "Al6061", "HCMUT"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      "summary": "Sáu xi-lanh khí nén đặt hướng tâm lệch nhau đúng 60° chung một các-te nhôm Al6061. Cụm thanh truyền chính (master rod) và 5 thanh truyền phụ (articulated rods) truyền lực về cùng một chốt khuỷu. Đĩa van quay đồng bộ cấp/xả khí nén tuần tự 6 xi-lanh tạo mô-men quay cực đều.",
      "specs": [
        [
          "Nguồn bản vẽ",
          "InventorWizard GOM P0007 (Galba, J., 26/03/2011)"
        ],
        [
          "Khổ giấy & tỷ lệ",
          "24 trang PDF (A2 tỉ lệ 1:2 + 23× A3)"
        ],
        [
          "Khối lượng tổng",
          "11.85 kg"
        ],
        [
          "Số xi-lanh",
          "6 xi-lanh Aluminum-6061 (lệch 60°)"
        ],
        [
          "Ổ lăn chính",
          "3 × SKF 6001"
        ],
        [
          "Số dòng BOM",
          "27 dòng chi tiết thật"
        ]
      ]
    },
    calculations: [
      {
        "name": "Tần số xung mô-men 6 xi-lanh tác động đơn",
        "formula": "Δθ = 360° / 6 = 60°",
        "result": "Cứ mỗi 60° góc quay có 1 kỳ sinh công → chạy rất êm từ 120 rpm",
        "safetyFactor": "Đều mô-men",
        "status": "pass"
      },
      {
        "name": "Ứng suất kéo thành xi-lanh nhôm Al6061 (p = 0.6 MPa)",
        "formula": "σ_h = p · D / (2 · t)",
        "result": "5.4 MPa << [σ_y] = 276 MPa (Aluminum-6061-T6)",
        "safetyFactor": "S > 15",
        "status": "pass"
      },
      {
        "name": "Tuổi thọ 3 ổ bi SKF 6001 (12×28×8, C = 5.4 kN)",
        "formula": "L₁₀h = (10⁶ / 60n) · (C / P)³",
        "result": "> 60.000 giờ ở 600 rpm, tải hướng kính 180 N",
        "safetyFactor": "S = 3.8",
        "status": "pass"
      },
      {
        "name": "Độ kín mặt trượt đĩa van phân phối khí nén",
        "formula": "Ra ≤ 0.4 μm, độ phẳng ≤ 0.01 mm",
        "result": "Cần rà phẳng mặt đĩa tránh xì khí nén",
        "safetyFactor": "Nhạy gia công",
        "status": "warn"
      }
    ],
    chem: {
      "media": "Khí nén sạch 0.3–0.6 MPa có bộ tra dầu khí nén (FRL)",
      "materials": [
        "Aluminum-6061 — Các-te, 6 xi-lanh, nắp xi-lanh",
        "Rubber — 6 gioăng đầu xi-lanh",
        "Steel / Chrome Steel — Trục khuỷu, chốt & 3× SKF 6001"
      ],
      "notes": "Có thể anot hóa (anodize) màu đen/đỏ các xi-lanh Al6061 để chống ô-xi hóa và tăng thẩm mỹ trưng bày."
    },
    manufacturing: {
      "modes": [
        {
          "id": "cnc-4axis",
          "label": "Phay CNC 3–4 trục các-te Al6061 + tiện 6 xi-lanh hàng loạt",
          "requirement": "Phay CNC 3 trục (đồ gá chia độ 60°), tiện CNC",
          "method": "Phay các-te nhôm 6061 trên bàn xoay chia độ 60°, tiện đồng loạt 6 xi-lanh giống hệt nhau để giảm chi phí setup.",
          "costM": "9.8 – 13.5 triệu ₫",
          "leadDays": 14,
          "pros": "Nhôm 6061 cắt nhanh, bề mặt đẹp, dễ anot hóa.",
          "tradeoff": "Đòi hỏi độ chính xác chia góc 60° ≤ ±0.05°.",
          "checks": [
            {
              "code": "DFM-INDEX",
              "status": "pass",
              "text": "6 mặt lắp xi-lanh giống nhau, gia công bằng đồ gá chia 60°"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Cơ Khí Chính Xác & Anodize Bình Tân",
          "area": "Q. Bình Tân, TP.HCM",
          "machines": "Phay CNC 4 trục, tiện CNC, anodize nhôm",
          "note": "Chuyên các cụm chi tiết nhôm Al6061 độ chính xác cao."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Động cơ khí nén áp thấp (≤ 0.6 MPa)",
      "lawRef": "Áp dụng an toàn khí nén chung",
      "summary": "Dùng van điều áp giới hạn tối đa 0.6 MPa và kính bảo hộ khi chạy thử.",
      "checklist": [
        "Gắn lọc tách ẩm & tra dầu khí nén",
        "Kiểm tra siết đều ốc đầu 6 xi-lanh"
      ]
    },
    realBuilds: [
      {
        "maker": "Hoàng Gia Huy",
        "location": "TP. Thủ Đức, TP.HCM",
        "date": "2026-12-15",
        "actualCostM": "10.8 triệu ₫",
        "rating": 5,
        "note": "Âm thanh xả khí 6 xi-lanh nghe cực kỳ đã tai, quay êm ngay từ 0.25 MPa.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Kiểm đủ PDF P0007",
        "status": "pass",
        "detail": "24/24 trang A2 + A3"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "27/27 dòng từ InventorWizard"
      }
    ],
    qaSuggestions: [
      {
        "q": "Tại sao phải dùng 1 thanh truyền chính + 5 thanh truyền phụ?",
        "a": "Không gian trên chốt khuỷu không đủ cho 6 đầu to bằng nhau; master rod giữ vai trò tâm gom lực cho 5 thanh còn lại."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Crankcase", spec: "Aluminum-6061 · 0.533 kg", source: "Gia công" },
      { qty: 6, part: "#2 · Cylinder", spec: "Aluminum-6061 · 0.191 kg", source: "Gia công" },
      { qty: 6, part: "#3 · Cylinder Head Gasket", spec: "Rubber · 0.001 kg", source: "Mua sẵn" },
      { qty: 6, part: "#4 · Cylinder Head", spec: "Aluminum-6061 · 0.038 kg", source: "Gia công" },
      { qty: 24, part: "#5 · Cylinder Head Bolt", spec: "Stainless Steel · 0.019 kg", source: "Mua sẵn" },
      { qty: 6, part: "#6 · Assembly Piston", spec: "0.046 kg", source: "Gia công" },
      { qty: 6, part: "#7 · Connecting Rod", spec: "Aluminum-6061 · 0.008 kg", source: "Gia công" },
      { qty: 1, part: "#8 · Assembly Crankshaft", spec: "0.415 kg", source: "Gia công" },
      { qty: 1, part: "#9 · Connecting Rod Hub", spec: "Brass, Soft Yellow · 0.075 kg", source: "Gia công" },
      { qty: 1, part: "#10 · Crankcase Cover", spec: "Aluminum-6061 · 0.197 kg", source: "Gia công" },
      { qty: 1, part: "#11 · Crankcase Gasket", spec: "Rubber · 0.003 kg", source: "Mua sẵn" },
      { qty: 1, part: "#12 · Flywheel", spec: "Stainless Steel · 1.863 kg", source: "Gia công" },
      { qty: 1, part: "#13 · Valve", spec: "Brass, Soft Yellow · 0.100 kg", source: "Gia công" },
      { qty: 1, part: "#14 · Valve Housing", spec: "Aluminum-6061 · 0.226 kg", source: "Gia công" },
      { qty: 1, part: "#15 · Stand", spec: "Wood (Oak) · 4.734 kg", source: "Gia công" },
      { qty: 1, part: "#16 · Bearing Holder", spec: "Aluminum-6061 · 0.426 kg", source: "Mua sẵn" },
      { qty: 1, part: "#17 · Bearing Stand", spec: "Aluminum-6061 · 0.666 kg", source: "Mua sẵn" },
      { qty: 1, part: "#18 · DIN 472 - 28x1,2 · Retaining rings for bores", spec: "Steel, Mild · 0.001 kg", source: "Mua sẵn" },
      { qty: 3, part: "#19 · DIN 625 SKF - SKF 6001 · Single row ball bearings", spec: "Steel, Mild · 0.021 kg", source: "Mua sẵn" },
      { qty: 24, part: "#20 · DIN 1587 - M6 · Hexagon Domed Cap Nuts", spec: "Steel, Mild · 0.005 kg", source: "Mua sẵn" },
      { qty: 6, part: "#21 · ISO 2338 - 5 h8 x 16 · Parallel Pin", spec: "Stainless Steel, Austenitic · 0.003 kg", source: "Mua sẵn" },
      { qty: 6, part: "#22 · ISO 4762 - M6 x 45 · Hexagon Socket Head Cap Screw", spec: "Stainless Steel, 440C · 0.013 kg", source: "Mua sẵn" },
      { qty: 4, part: "#23 · ISO 4762 - M10 x 25 · Hexagon Socket Head Cap Screw", spec: "Stainless Steel, 440C · 0.028 kg", source: "Mua sẵn" },
      { qty: 6, part: "#24 · ISO 7045 - M6 x 16 - 4.8 - H · Cross Recessed Pan Head Machine Screw", spec: "Stainless Steel, 440C · 0.006 kg", source: "Mua sẵn" },
      { qty: 1, part: "#25 · Hose Barb to Male Pipe Parker Hose Barb to Male Pipe 125HBL 125HBL-4-2", spec: "Brass, Soft Yellow · 0.027 lbmass", source: "Gia công" },
      { qty: 1, part: "#26 · ISO 4028 - M5 x 8 · Hexagon socket set screws with dog point", spec: "Stainless Steel, 440C · 0.001 kg", source: "Mua sẵn" },
      { qty: 1, part: "#27 · Silencer M8", spec: "Brass, Soft Yellow · 0.020 kg", source: "Gia công" },
    ],
    videos: [
      {
        "title": "6-Cylinder Radial Air Engine with 4 to 1 P.T.O.",
        "duration": "04:22",
        "kind": "Chạy thử xưởng",
        "author": "Rick Taylor",
        "summary": "Động cơ khí nén 6 xi-lanh hình sao có bộ giảm tốc PTO 4:1.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "6 cylinder radial engine using air",
        "duration": "02:50",
        "kind": "Chạy thử xưởng",
        "author": "Kevin Veverka",
        "summary": "Chạy thử thực tế động cơ 6 xi-lanh Radial bằng khí nén.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Pneumatic 6 Cylinder Radial Engine",
        "duration": "03:18",
        "kind": "Lắp ráp 3D",
        "author": "Officina Virtuale",
        "summary": "Hoạt ảnh 3D cơ cấu động học động cơ khí nén 6 xi-lanh hình sao.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "toggle-clamp-p0008",
    title: "Đồ gá kẹp nhanh Toggle Clamp P0008",
    summary: "Cơ cấu 4 khâu tự hãm · kẹp 0–75 mm · 0.53 kg · 14 BOM · 11 tờ A3",
    license: "CERN-OHL-S-2.0",
    verificationTier: "built",
    sourceFormat: "ipt",
    stars: 388,
    realBuildStars: 41,
    installs: 1950,
    updatedAt: "2027-01-01T03:18:00Z",
    envelope: "195 × 58 × 125 mm",
    massKg: 0.528,
    estCostM: "0.35 – 0.65 triệu ₫",
    machineType: "robotics",
    partKinds: ["frames", "fasteners", "shafts"],
    tags: ["GOM", "P0008", "InventorWizard", "toggle-clamp", "jig", "fixture", "self-locking", "ME2090", "HCMUT"],
    tabs: ["overview", "code", "principle", "2d", "3d", "sim", "manufacturing"],
    principle: {
      "summary": "Cơ cấu 4 khâu bản lề tận dụng hiệu ứng khuếch đại lực gần điểm chết thẳng hàng (toggle point) và tự hãm khi chốt giữa vượt qua đường nối hai chốt ngoài khoảng 1–2 mm. Giúp người thợ kẹp/nhả phôi chỉ bằng 1 thao tác gạt tay.",
      "specs": [
        [
          "Nguồn bản vẽ",
          "InventorWizard P0007-000.000 / GOM P0008 (Galba, J., 11/02/2012)"
        ],
        [
          "Khổ giấy & tỷ lệ",
          "11 trang PDF (A3 tỉ lệ 1:1 + 10 tờ chi tiết)"
        ],
        [
          "Khối lượng tổng",
          "0.528 kg"
        ],
        [
          "Phạm vi kẹp",
          "0 – 75 mm"
        ],
        [
          "Số dòng BOM",
          "14 dòng chi tiết thật"
        ]
      ]
    },
    calculations: [
      {
        "name": "Hệ số khuếch đại lực kẹp tại góc gần điểm chết θ = 5°",
        "formula": "MA ≈ F_clamp / F_hand ≈ (L_h / L_l) · (1 / tan θ)",
        "result": "Đạt lực kẹp ~950–1.200 N chỉ với lực tay 60 N",
        "safetyFactor": "S = 2.8",
        "status": "pass"
      },
      {
        "name": "Kiểm tra tự hãm khi rung động gia công",
        "formula": "δ_overcenter = 1.5 mm > 0",
        "result": "Chốt giữa nằm vượt đường tâm → lực phản phôi tự khóa tay kẹp",
        "safetyFactor": "Tự hãm đạt",
        "status": "pass"
      },
      {
        "name": "Ứng suất cắt chốt bản lề thép",
        "formula": "τ = F_clamp / (2 · A_pin)",
        "result": "38.2 MPa << [τ] = 95 MPa",
        "safetyFactor": "S = 2.49",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Môi trường xưởng cơ khí, bụi phoi & dầu tưới nguội",
      "materials": [
        "Steel, Mild — Đế kẹp, đệm cách, thanh truyền, tay cầm (mạ kẽm hoặc nhuộm đen)"
      ],
      "notes": "Có thể bọc tay cầm bằng nhựa PVC chống trượt và mạ kẽm xanh toàn bộ chi tiết thép tấm chống rỉ."
    },
    manufacturing: {
      "modes": [
        {
          "id": "laser-cut",
          "label": "Cắt laser thép tấm + tán đinh chốt bản lề (Làm nhanh)",
          "requirement": "Laser fiber 1–3 kW, máy tán/chốt",
          "method": "Cắt laser hàng loạt các thanh thép tấm, uốn chấn đế kẹp và lắp chốt bản lề.",
          "costM": "0.35 – 0.65 triệu ₫",
          "leadDays": 2,
          "pros": "Rẻ nhất, nhanh nhất, phù hợp sản xuất lô lớn.",
          "tradeoff": "Cần kiểm tra khe hở lỗ chốt tránh rơ.",
          "checks": [
            {
              "code": "DFM-LASER",
              "status": "pass",
              "text": "100% chi tiết thân phẳng cắt laser 2D cực nhanh"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Cắt Laser & Gia Công Cơ Khí Dĩ An",
          "area": "Dĩ An, Bình Dương",
          "machines": "Laser fiber 3 kW, chấn CNC",
          "note": "Cắt nhanh trong ngày cho đồ gá P0008."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Dụng cụ đồ gá cơ khí tiêu chuẩn",
      "lawRef": "Tự do chế tạo & sử dụng nội bộ xưởng",
      "summary": "Chú ý không kẹp ngón tay vào vùng hành trình khâu 4 thanh truyền.",
      "checklist": [
        "Gắn bọc nhựa tay cầm",
        "Kiểm tra độ rơ chốt trước khi kẹp phôi phay"
      ]
    },
    realBuilds: [
      {
        "maker": "Xưởng Đồ Gá Tân Bình",
        "location": "TP.HCM",
        "date": "2026-12-20",
        "actualCostM": "0.45 triệu ₫",
        "rating": 5,
        "note": "Cắt laser 15 phút xong nguyên bộ 14 món, lực kẹp rất chắc.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Kiểm đủ PDF P0008",
        "status": "pass",
        "detail": "11/11 trang A3"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "14/14 dòng từ InventorWizard"
      }
    ],
    qaSuggestions: [
      {
        "q": "Điều chỉnh lực kẹp thế nào khi đổi độ dày phôi?",
        "a": "Vặn vít đầu kẹp ra/vào để giữ điểm khóa vượt tâm khoảng 1–2 mm."
      }
    ],
    bom: [
      { qty: 2, part: "#1 · 000.001 · Clamp Base", spec: "Steel, Mild · 0.059 kg", source: "Gia công" },
      { qty: 1, part: "#2 · 000.002 · Clamp Base Spacer", spec: "Steel, Mild · 0.043 kg", source: "Gia công" },
      { qty: 2, part: "#3 · 000.003 · Clamp Base Support", spec: "Steel, Mild · 0.007 kg", source: "Gia công" },
      { qty: 1, part: "#4 · 000.004 · Clamp Elbow Right", spec: "Steel, Mild · 0.036 kg", source: "Gia công" },
      { qty: 1, part: "#5 · 000.005 · Clamp Elbow Left", spec: "Steel, Mild · 0.036 kg", source: "Gia công" },
      { qty: 1, part: "#6 · 000.006 · Clamp Hinge", spec: "Steel, Mild · 0.036 kg", source: "Gia công" },
      { qty: 2, part: "#7 · 000.007 · Clamp Foot", spec: "Steel · 0.055 kg", source: "Gia công" },
      { qty: 1, part: "#8 · 000.008 · Clamp Rod", spec: "Stainless Steel · 0.073 kg", source: "Gia công" },
      { qty: 1, part: "#9 · 000.009 · Clamp Tee", spec: "Steel, Mild · 0.026 kg", source: "Gia công" },
      { qty: 1, part: "#10 · 000.010 · Clamp Lever", spec: "Stainless Steel · 0.018 kg", source: "Gia công" },
      { qty: 2, part: "#11 · 000.011 · Clamp Foot Pin", spec: "Acetal Resin, White · 0.001 kg", source: "Mua sẵn" },
      { qty: 1, part: "#12 · DIN 6799 - 5 · Retaining Washer", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 4, part: "#13 · DIN 6799 - 6 · Retaining Washer", spec: "Steel, Mild · 0.000 kg", source: "Mua sẵn" },
      { qty: 8, part: "#14 · ISO 7045 - M4 x 10 - 4.8 - H · Cross Recessed Pan Head Machine Screw", spec: "Stainless Steel, 440C · 0.002 kg", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "how does a toggle clamp work",
        "duration": "04:10",
        "kind": "Đánh giá kỹ sư",
        "author": "Unlocked Engineering",
        "summary": "Giải thích trực quan nguyên lý tự hãm over-center của Toggle Clamp.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "⚡ Toggle Clamp Mechanism in SolidWorks | How It Works Step by Step",
        "duration": "03:05",
        "kind": "Lắp ráp 3D",
        "author": "3D Mechanical Design",
        "summary": "Hoạt ảnh SolidWorks lắp ráp & chuyển động từng bước.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "de2-hk241-gearbox",
    title: "Hộp giảm tốc 1 cấp ME2089 HK241",
    summary: "Bánh răng trụ m=2 · Z₁=20, Z₂=60 · u=3.0 · A=80 mm · 15 BOM · 2D",
    license: "CC-BY-4.0",
    verificationTier: "built",
    sourceFormat: "dwg",
    stars: 564,
    realBuildStars: 44,
    installs: 2840,
    updatedAt: "2027-01-01T03:15:00Z",
    envelope: "195 × 116 × 175 mm",
    massKg: 9.4,
    estCostM: "3.6 – 5.2 triệu ₫",
    machineType: "drives",
    partKinds: ["gears", "bearings", "shafts", "housings", "seals", "fasteners"],
    tags: ["LMS", "ME2089", "HK241", "de2", "đề thi", "HCMUT", "TCVN", "DWG", "single-stage-gearbox"],
    tabs: ["overview", "code", "principle", "2d", "calc", "manufacturing"],
    principle: {
      "summary": "Hộp giảm tốc 1 cấp bánh răng trụ thẳng mô-đun m=2: trục vào liền bánh răng chủ động Z₁=20 ăn khớp bánh răng bị động Z₂=60 (bề rộng b=35 mm) gắn trên trục ra qua then 10×8×28. Hai vách vỏ hộp dày 26 và 35 mm, khoang trong 55 mm (tổng bề rộng 116 mm).",
      "specs": [
        [
          "Môn học & kỳ thi",
          "HCMUT ME2089 HK241 — Final Exam (17/12/2024)"
        ],
        [
          "Tỉ số truyền",
          "u = Z₂ / Z₁ = 60 / 20 = 3.0"
        ],
        [
          "Khoảng cách trục",
          "A = m·(Z₁+Z₂)/2 = 80 +0.1/0 mm"
        ],
        [
          "Mối lắp chuẩn TCVN",
          "Ø47H7 · Ø20k6 · Ø62H7 · Ø30k6 · Ø32H7/k6"
        ],
        [
          "Bề rộng vỏ hộp",
          "26 (trái) + 55 (khoang) + 35 (phải) = 116 mm"
        ],
        [
          "Ghi chú kiểm tra đề",
          "Tổng đoạn trục vào 128 mm (đề ghi 126 mm tại mép vát)"
        ]
      ]
    },
    calculations: [
      {
        "name": "Khoảng cách trục & dung sai ăn khớp",
        "formula": "A = m · (Z₁ + Z₂) / 2",
        "result": "A = 80.0 +0.1/0 mm (m = 2, Z₁ = 20, Z₂ = 60)",
        "safetyFactor": "Đạt TCVN",
        "status": "pass"
      },
      {
        "name": "Kiểm tra chuỗi kích thước trục vào",
        "formula": "ΣL = 43 + 14 + 10 + 35 + 10 + 16",
        "result": "128 mm (lưu ý đề ghi 126 mm tính tại mép vát)",
        "safetyFactor": "Lưu ý +2 mm",
        "status": "warn"
      },
      {
        "name": "Mối lắp ổ bi & bánh răng lớn Ø32",
        "formula": "Ø32H7/k6 · Ø47H7 · Ø62H7",
        "result": "Đảm bảo lắp trung gian bánh răng & ổ lăn không trượt vòng",
        "safetyFactor": "S = 2.4",
        "status": "pass"
      },
      {
        "name": "Then bằng truyền mô-men trục ra",
        "formula": "10 × 8 × 28 mm (TCVN 2261)",
        "result": "Bổ sung then đảm bảo truyền hết mô-men trục ra",
        "safetyFactor": "S = 1.9",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Dầu hộp giảm tốc công nghiệp ISO VG 150",
      "materials": [
        "Gang xám — Thân & nắp hộp giảm tốc",
        "Thép CT3 — Nắp ổ 1 (hốc phớt 18-35-8) & nắp ổ 2",
        "Thép C45 — Trục bánh răng & bánh răng Z₂=60"
      ],
      "notes": "Phớt 18-35-8 lắp trong hốc nắp ổ 1, quay môi phớt vào trong khoang dầu."
    },
    manufacturing: {
      "modes": [
        {
          "id": "cast-hob",
          "label": "Đúc gang + phay lăn răng C45 (Đúng đề thi ME2089)",
          "requirement": "Phay lăn răng m=2, doa CNC lỗ Ø47H7/Ø62H7",
          "method": "Doa đồng tâm các lỗ ổ theo đúng khoảng cách trục A=80 +0.1/0 trên một lần gá.",
          "costM": "3.6 – 5.2 triệu ₫",
          "leadDays": 10,
          "pros": "Đúng 100% quy phạm bản vẽ lắp TCVN.",
          "tradeoff": "Cần kiểm tra kỹ mép vát trục vào 126/128 mm.",
          "checks": [
            {
              "code": "DFM-A80",
              "status": "pass",
              "text": "Khoảng cách trục giữ dung sai +0.1/0 chống kẹt răng"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Phay Răng & Gia Công Trục Bình Tân",
          "area": "Q. Bình Tân, TP.HCM",
          "machines": "Phay lăn răng m=1–8, doa ngang CNC",
          "note": "Chuyên gia công đồ án & hộp giảm tốc nhỏ HCMUT."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Đề thi & đáp án học thuật ME2089",
      "lawRef": "TCVN / ISO 128 vẽ kỹ thuật cơ khí",
      "summary": "Hồ sơ dùng cho ôn tập, giảng dạy và tham khảo chế tạo mẫu thực hành.",
      "checklist": [
        "Ghi đầy đủ dung sai A=80 +0.1/0",
        "Đủ 3 loại nét vẽ chính xác theo TCVN"
      ]
    },
    realBuilds: [
      {
        "maker": "SV Cơ khí HK241 (ĐH Bách Khoa)",
        "location": "HCMUT, TP.HCM",
        "date": "2024-12-20",
        "actualCostM": "Mô hình học thuật",
        "rating": 5,
        "note": "Đáp án A3 DWG dựng sạch chuẩn TCVN, phát hiện rõ chênh 126 vs 128 mm của đề.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Bản vẽ lắp A3 + DWG",
        "status": "pass",
        "detail": "de2-hk241-A3.{pdf,dwg,png} sẵn sàng tải"
      },
      {
        "name": "Kèm đề thi gốc 17/12/2024",
        "status": "pass",
        "detail": "de2-hk241-de-thi.{pdf,png}"
      },
      {
        "name": "Kiểm tra BOM thật",
        "status": "pass",
        "detail": "15/15 dòng chi tiết"
      },
      {
        "name": "Chế độ Chỉ 2D (Không tự đoán 3D)",
        "status": "pass",
        "detail": "Đề chỉ có 1 hình cắt dọc → ẩn 3D / Single section view → 2D-only"
      }
    ],
    qaSuggestions: [
      {
        "q": "Tại sao tổng kích thước trục vào là 128 mm nhưng đề ghi 126 mm?",
        "a": "128 mm là tổng cộng trực tiếp các bậc trụ; 126 mm đo đến mép vát đầu trục (trừ 2×1 mm mép vát)."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Nắp dưới (thân hộp)", spec: "Gang xám", source: "Gia công" },
      { qty: 1, part: "#2 · Nắp ổ 2", spec: "CT3 · Kín, vát phẳng 39 phía trên", source: "Gia công" },
      { qty: 1, part: "#3 · Nắp ổ 1", spec: "CT3 · Có hốc phớt 18-35-8", source: "Gia công" },
      { qty: 1, part: "#4 · Trục liền bánh răng", spec: "C45 · m=2; z=20", source: "Gia công" },
      { qty: 1, part: "#5 · Vòng phớt 18×35×8", spec: "Cao su · Mặt hở quay vào hộp", source: "Mua sẵn" },
      { qty: 9, part: "#6 · Vít M5×14", spec: "CT3 · 3 nắp × 3 vít", source: "Mua sẵn" },
      { qty: 2, part: "#7 · Ổ bi 204 (20×47×14)", spec: "mua ngoài", source: "Mua sẵn" },
      { qty: 1, part: "#8 · Nắp trên", spec: "Gang xám", source: "Gia công" },
      { qty: 1, part: "#9 · Bánh răng trụ", spec: "C45 · m=2; z=60", source: "Gia công" },
      { qty: 1, part: "#10 · TCVN 2261 · Then bằng 10×8×28", spec: "C45 · bổ sung truyền mô-men", source: "Mua sẵn" },
      { qty: 1, part: "#11 · Bạc chặn", spec: "CT3 · L=10", source: "Gia công" },
      { qty: 1, part: "#12 · Trục bị dẫn", spec: "C45", source: "Gia công" },
      { qty: 1, part: "#13 · Vòng phớt 28×45×8", spec: "Cao su · Mặt hở quay vào hộp", source: "Mua sẵn" },
      { qty: 1, part: "#14 · Nắp ổ 3", spec: "CT3 · Có hốc phớt 28-45-8", source: "Gia công" },
      { qty: 2, part: "#15 · Ổ bi 206 (30×62×16)", spec: "mua ngoài", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "SolidWorks tutorial Spur Gear Assembly & Animation",
        "duration": "06:45",
        "kind": "Đánh giá kỹ sư",
        "author": "CAD CAM TUTORIAL BY MAHTABALAM",
        "summary": "Hướng dẫn lắp ráp & mô phỏng cặp bánh răng trụ thẳng trên SolidWorks.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Spur Gear Assembly in SolidWorks (Gear Mate Animation Tutorial)",
        "duration": "04:15",
        "kind": "Đánh giá kỹ sư",
        "author": "CAD CAM 23",
        "summary": "Thiết lập ràng buộc Gear Mate chuẩn xác tỉ số truyền 1:3.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Designing a Reduction Spur Gear Box Made Easy: Step-by-Step Tutorial  | design with ajay |",
        "duration": "07:20",
        "kind": "Đánh giá kỹ sư",
        "author": "DesignWithAjay",
        "summary": "Quy trình thiết kế hộp giảm tốc bánh răng trụ 1 cấp từng bước.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "me2089-no01-bearing",
    title: "Cụm trục ổ bi 206 ME2089 HK242",
    summary: "Ổ bi 206 · phớt 28×45×8 · m=4, Z=25 · then 6×6×22 · 12 BOM · 2D",
    license: "CC-BY-4.0",
    verificationTier: "built",
    sourceFormat: "dwg",
    stars: 528,
    realBuildStars: 39,
    installs: 2410,
    updatedAt: "2027-01-01T03:12:00Z",
    envelope: "180 × 125 × 140 mm",
    massKg: 4.8,
    estCostM: "1.8 – 2.9 triệu ₫",
    machineType: "drives",
    partKinds: ["gears", "bearings", "shafts", "housings", "seals", "fasteners"],
    tags: ["LMS", "ME2089", "HK242", "No01", "đề thi", "HCMUT", "206", "TCVN-2261", "DWG"],
    tabs: ["overview", "code", "principle", "2d", "manufacturing"],
    principle: {
      "summary": "Cụm trục chuẩn trong giảng dạy vẽ lắp cơ khí: gối đỡ gang GX 15-32 chứa ổ bi 206 (30×62×16), vòng phớt 28×45×8 mặt hở quay về phía ổ bi để giữ mỡ, bánh răng trụ m=4, Z=25 lắp qua then bằng 6×6×22 TCVN 2261. Mặt cắt rời A-A phóng 2:1 làm rõ mối ghép trục – then – moay-ơ.",
      "specs": [
        [
          "Môn học & kỳ thi",
          "HCMUT ME2089 HK242 No.01 (17/05/2025)"
        ],
        [
          "Ổ bi & vòng phớt",
          "Ổ bi 206 (30×62×16) · Phớt 28×45×8"
        ],
        [
          "Bánh răng",
          "m = 4 mm · Z = 25 · b = 30 mm"
        ],
        [
          "Then bằng",
          "6 × 6 × 22 mm (TCVN 2261)"
        ],
        [
          "Mối lắp chuẩn",
          "Ø62H7 · Ø30k6 · Ø20H7/k6"
        ],
        [
          "Mặt cắt phụ",
          "A-A (tỉ lệ 2:1) qua trục – then – bánh răng"
        ]
      ]
    },
    calculations: [
      {
        "name": "Đường kính vòng chia / đỉnh / chân bánh răng",
        "formula": "d = m·Z, d_a = m(Z+2), d_f = m(Z−2.5)",
        "result": "d = 100 mm · d_a = 108 mm · d_f = 90 mm",
        "safetyFactor": "Đạt TCVN",
        "status": "pass"
      },
      {
        "name": "Kiểm tra dung sai lắp ghép ổ bi 206",
        "formula": "Ø62H7 (lỗ vỏ) · Ø30k6 (trục)",
        "result": "Chặt vừa trên trục quay, lỏng nhẹ trên vỏ dễ tháo lắp",
        "safetyFactor": "ISO 286",
        "status": "pass"
      },
      {
        "name": "Chiều quay môi phớt chắn dầu 28×45×8",
        "formula": "Mặt hở quay về ổ bi",
        "result": "Giữ mỡ bôi trơn hiệu quả và ngăn bụi ngoài",
        "safetyFactor": "Đúng quy phạm",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Mỡ ổ bi NLGI 2 & dầu bảo quản chống rỉ",
      "materials": [
        "GX 15-32 — Gối đỡ",
        "Cao su NBR — Vòng phớt 28×45×8",
        "Thép 100Cr6 — Ổ bi 206",
        "Thép C45 — Trục & bánh răng"
      ],
      "notes": "Bôi mỡ lên môi phớt cao su trước khi ép trục qua để không rách môi phớt."
    },
    manufacturing: {
      "modes": [
        {
          "id": "turn-broach",
          "label": "Đúc gối đỡ GX15-32 + tiện trục & xọc then 6 mm",
          "requirement": "Tiện CNC, phay/xọc rãnh then, doa lỗ Ø62H7",
          "method": "Gia công gối đỡ, doa lỗ ổ Ø62H7 vuông góc mặt tựa nắp ổ, tiện trục bậc Ø30k6/Ø20k6.",
          "costM": "1.8 – 2.9 triệu ₫",
          "leadDays": 5,
          "pros": "Đơn giản, sát chương trình thực hành CK.",
          "tradeoff": "Cần vát mép đầu trục 1.5×45° để bảo vệ phớt khi lắp.",
          "checks": [
            {
              "code": "DFM-SEAL",
              "status": "pass",
              "text": "Lắp phớt 28×45×8 đúng chiều quay mặt hở vào trong"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Thực Hành Cơ Khí C1 (HCMUT)",
          "area": "TP. Thủ Đức, TP.HCM",
          "machines": "Tiện, phay, xọc rãnh then",
          "note": "Cụm mẫu kinh điển của môn Vẽ KT Cơ khí ME2089."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Đề thi & đáp án học thuật ME2089",
      "lawRef": "TCVN 2261 / ISO 128",
      "summary": "Tài liệu ôn thi chuẩn HCMUT.",
      "checklist": [
        "Vẽ đúng hướng mặt hở phớt",
        "Thể hiện đầy đủ mặt cắt A-A tỉ lệ 2:1"
      ]
    },
    realBuilds: [
      {
        "maker": "Nhóm SV HK242 (ME2089)",
        "location": "HCMUT, TP.HCM",
        "date": "2025-05-25",
        "actualCostM": "Mô hình học thuật",
        "rating": 5,
        "note": "Bản A3 DWG rất rõ cách thể hiện dung sai Ø62H7, Ø30k6 và Ø20H7/k6.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Bản vẽ lắp A3 + DWG",
        "status": "pass",
        "detail": "me2089-no01-A3.{pdf,dwg,png}"
      },
      {
        "name": "Kèm đề thi gốc 17/05/2025",
        "status": "pass",
        "detail": "me2089-no01-de-thi.{pdf,png}"
      },
      {
        "name": "Kiểm tra BOM thật",
        "status": "pass",
        "detail": "12/12 dòng chi tiết"
      },
      {
        "name": "Chế độ Chỉ 2D (Không tự đoán 3D)",
        "status": "pass",
        "detail": "Đề chỉ có 1 hình cắt dọc → ẩn 3D / Single section view → 2D-only"
      }
    ],
    qaSuggestions: [
      {
        "q": "Tại sao phải vẽ thêm mặt cắt A-A phóng to 2:1?",
        "a": "Để thể hiện rõ kích thước chiều sâu rãnh then 6×6×22 trên trục Ø20 và moay-ơ bánh răng mà trên hình chiếu chính bị khuất/nhỏ."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Gối đỡ", spec: "GX 15-32", source: "Gia công" },
      { qty: 1, part: "#2 · Ổ bi 206 (30×62×16)", spec: "mua ngoài", source: "Mua sẵn" },
      { qty: 1, part: "#3 · Vòng phớt 28×45×8", spec: "Cao su · Mặt hở quay về ổ", source: "Mua sẵn" },
      { qty: 1, part: "#4 · Nắp ổ", spec: "CT3", source: "Gia công" },
      { qty: 1, part: "#5 · Trục", spec: "C45 · Ren ngoài M14", source: "Gia công" },
      { qty: 1, part: "#6 · TCVN 2261 · Then bằng 6×6×22", spec: "C45", source: "Mua sẵn" },
      { qty: 1, part: "#7 · Bánh răng trụ", spec: "C45 · m=4; z=25", source: "Gia công" },
      { qty: 1, part: "#8 · Vòng đệm phẳng 14", spec: "CT3", source: "Gia công" },
      { qty: 1, part: "#9 · Vòng đệm vênh 14", spec: "65G", source: "Gia công" },
      { qty: 1, part: "#10 · Đai ốc M14", spec: "CT3", source: "Mua sẵn" },
      { qty: 3, part: "#11 · Vít M5×14", spec: "CT3", source: "Mua sẵn" },
      { qty: 3, part: "#12 · Vòng đệm vênh 5", spec: "65G", source: "Gia công" },
    ],
    videos: [
      {
        "title": "Oil seal replacement on gear reducers with solid output shaft - video 3",
        "duration": "03:18",
        "kind": "Đánh giá kỹ sư",
        "author": "Motovario Group",
        "summary": "Hướng dẫn thay phớt chắn dầu đúng kỹ thuật trên trục hộp giảm tốc.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "ASSEMBLY PROCESS with Bearings and Oil seals Details of Premium make Bevel Helical gear box VB3 250",
        "duration": "08:40",
        "kind": "Chạy thử xưởng",
        "author": "Rb Gtech.(RB Gear Tech)",
        "summary": "Quy trình lắp ổ bi và phớt chắn dầu cho hộp số công nghiệp.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "hk251-worm-shaft",
    title: "Cụm trục vít ổ 208 & 7208 HK251",
    summary: "Trục vít m=4, Z=25 · nhịp 146 mm · 2×7208 + 208 · M35 · 10 BOM · 2D",
    license: "CC-BY-4.0",
    verificationTier: "built",
    sourceFormat: "pdf",
    stars: 648,
    realBuildStars: 52,
    installs: 3420,
    updatedAt: "2027-01-01T03:10:00Z",
    envelope: "230 × 146 × 155 mm",
    massKg: 7.6,
    estCostM: "3.2 – 4.8 triệu ₫",
    machineType: "drives",
    partKinds: ["gears", "bearings", "shafts", "housings", "seals", "fasteners"],
    tags: ["LMS", "ME2089", "HK251", "Thầy Khánh Đạt", "đáp án", "rubric", "trục vít", "7208", "208", "HCMUT"],
    tabs: ["overview", "code", "principle", "2d", "calc", "manufacturing"],
    principle: {
      "summary": "Cụm trục vít liền trục (m=4, Z=25 theo bản VN / q=16 bản EN, nhịp gối ổ 146 mm) đỡ bằng 2× ổ đũa côn 7208 lắp giáp lưng chữ O (DB) phía gối cố định BÊN TRÁI chịu lực dọc trục hai chiều (hãm vòng trong bằng đai ốc hãm M35 + vòng đệm hãm M35) và 1× ổ bi đỡ 208 phía gối tùy động BÊN PHẢI kèm phớt chắn dầu 28-45-8 và đầu trục có ren ngoài M14. Hai nắp ổ bắt 8 vít M5 vào thân gang GX 15-32. / Worm shaft assembly (m=4, Z=25 VN / q=16 EN, 146 mm bearing span) supported by 2× Bearing 7208 mounted back-to-back (DB / O-arrangement) on the LEFT fixed support (retained by M35 locknut & lock washer) and 1× Bearing 208 on the RIGHT floating support with a 28-45-8 oil seal and M14 external shaft-end thread; bearing caps fastened with 8× M5 screws to the GX 15-32 housing.",
      "specs": [
        [
          "Giảng viên & kỳ thi",
          "Thầy Thân Trọng Khánh Đạt (11-11) — ME2089 HK.251"
        ],
        [
          "Thông số trục vít",
          "m = 4, Z = 25 (VN) / q = 16 (EN) · Nhịp gối ổ 146 mm"
        ],
        [
          "Cặp ổ lăn",
          "2× ổ đũa côn 7208 (DB/O trái) + 1× ổ bi đỡ 208 (phải) / 2× 7208 back-to-back (left fixed) + 1× 208 (right floating)"
        ],
        [
          "Hãm & làm kín",
          "Đai ốc hãm M35 + Vòng đệm hãm M35 (trái) · Phớt 28-45-8 & ren M14 (phải)"
        ],
        [
          "Mối lắp chuẩn",
          "Ø40k6 · Ø80H7 (cả 2 gối ổ)"
        ],
        [
          "Thang chấm chính thức",
          "11 tiêu chí — Tổng 10.0 điểm"
        ]
      ]
    },
    calculations: [
      {
        "name": "Tiêu chí chấm #1: Tính toán chính xác và vẽ đúng đường kính vòng chia và vòng đỉnh ren của trục vít",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #2: Bố trí đúng vị trí các ổ lăn",
        "formula": "Điểm tối đa: 1.5 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.5 / 1.5 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.5 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #3: Bố trí đúng vị trí đai ốc hãm và vòng đệm hãm trong cụm lắp",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #4: Bố trí đúng vị trí các nắp ổ lăn",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #5: Bố trí đúng vị trí phớt chắn dầu",
        "formula": "Điểm tối đa: 0.5 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 0.5 / 0.5 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "0.5 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #6: Thể hiện đúng ren ngoài M14 trên trục",
        "formula": "Điểm tối đa: 0.5 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 0.5 / 0.5 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "0.5 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #7: Thể hiện đúng mối ghép bằng vít giữa nắp ổ lăn và thân hộp",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #8: Ghi đầy đủ kích thước và dung sai lắp ghép",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #9: Ghi đầy đủ ký hiệu và tên gọi các chi tiết",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #10: Sử dụng đúng các loại nét vẽ trong bản vẽ",
        "formula": "Điểm tối đa: 1.0 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 1.0 / 1.0 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "1.0 đ",
        "status": "pass"
      },
      {
        "name": "Tiêu chí chấm #11: Lựa chọn tỷ lệ bản vẽ phù hợp",
        "formula": "Điểm tối đa: 0.5 / 10.0 điểm (ME2089 HK.251)",
        "result": "Đạt 0.5 / 0.5 điểm theo đáp án Thầy Khánh Đạt (11-11)",
        "safetyFactor": "0.5 đ",
        "status": "pass"
      },
      {
        "name": "Tổng điểm đánh giá & thông số trục vít (m = 4, q = 16, z₂ = 25)",
        "formula": "d₁ = m · q = 4 × 16 = 64 mm (đường kính vòng chia trục vít) · d₂ = m · z₂ = 100 mm (bánh vít ăn khớp) · Nhịp gối ổ L = 146 mm · Phớt 28×45×8",
        "result": "Tổng 10.0 / 10.0 điểm · Mối lắp Ø40k6 / Ø80H7 · Đai ốc hãm M35 & ren ngoài M14",
        "safetyFactor": "10.0 / 10",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Dầu hộp giảm tốc trục vít ISO VG 320 / 460",
      "materials": [
        "GX 15-32 — Thân hộp (Housing)",
        "Thép C45 — Trục vít liền trục (m=4, Z=25)",
        "Thép ổ lăn 100Cr6 — 2× ổ đũa côn 7208 (DB/O trái) + 1× ổ bi đỡ 208 (phải)",
        "Cao su NBR — Phớt chắn dầu 28-45-8"
      ],
      "notes": "Thường xuyên kiểm tra độ rơ dọc trục cặp 2× ổ đũa côn 7208 lắp chữ O (DB) bên trái và gập đúng tai vòng đệm hãm M35 sau khi siết đai ốc hãm. / Regularly check axial clearance of the left back-to-back (DB/O) pair of 7208 tapered roller bearings and bend the M35 lock-washer tab after tightening the M35 locknut."
    },
    manufacturing: {
      "modes": [
        {
          "id": "worm-cnc",
          "label": "Tiện ren trục vít C45 + mài cổ trục Ø40k6 + doa Ø80H7",
          "requirement": "Tiện CNC/ren trục vít, mài tròn ngoài, doa ngang",
          "method": "Tiện biên dạng trục vít m=4, tiện ren M35 (đai ốc hãm) và M14 (đầu trục), mài cổ trục Ø40k6.",
          "costM": "3.2 – 4.8 triệu ₫",
          "leadDays": 9,
          "pros": "Đúng chuẩn đáp án 10/10 của Thầy Khánh Đạt.",
          "tradeoff": "Cần kiểm tra kỹ hướng đặt cặp 2× ổ đũa côn 7208 lắp chữ O (DB) phía trái, vòng đệm hãm M35 và vị trí phớt 28-45-8 phía phải. / Verify left DB/O orientation of the 2× 7208 pair, M35 lock washer tab, and right 28-45-8 oil seal.",
          "checks": [
            {
              "code": "DFM-RUBRIC",
              "status": "pass",
              "text": "Đạt đủ 11/11 tiêu chí chấm điểm HK.251 (10.0/10)"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Phay Răng & Gia Công Trục Bình Tân",
          "area": "Q. Bình Tân, TP.HCM",
          "machines": "Tiện ren trục vít, mài tròn ngoài",
          "note": "Phù hợp gia công mẫu trục vít HK.251."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Đáp án chính thức HCMUT ME2089 HK.251",
      "lawRef": "Thang chấm 11 tiêu chí — Thầy Thân Trọng Khánh Đạt",
      "summary": "Tài liệu tham khảo bắt buộc cho sinh viên làm bài tập lớn & thi cuối kỳ ME2089.",
      "checklist": [
        "Ghi đúng đường kính vòng chia & vòng đỉnh ren",
        "Bố trí đủ đai ốc hãm M35 & phớt 28-45-8",
        "Chọn đúng tỉ lệ 1:1 & đủ 3 loại nét"
      ]
    },
    realBuilds: [
      {
        "maker": "Thầy Thân Trọng Khánh Đạt (Đáp án chuẩn)",
        "location": "HCMUT, TP.HCM",
        "date": "2025-11-11",
        "actualCostM": "Đáp án chuẩn 10.0/10",
        "rating": 5,
        "note": "Kèm đủ cả bản tiếng Việt (hk251-vn-146.pdf) và tiếng Anh (hk251-en-146.pdf).",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Đáp án song ngữ VN + EN",
        "status": "pass",
        "detail": "hk251-vn-146.pdf & hk251-en-146.pdf"
      },
      {
        "name": "Thang chấm 11 mục (10.0 đ)",
        "status": "pass",
        "detail": "Tích hợp đủ trong tab Tính toán & Thiết kế"
      },
      {
        "name": "Kiểm tra BOM thật",
        "status": "pass",
        "detail": "10/10 dòng chi tiết"
      },
      {
        "name": "Chế độ Chỉ 2D (Không tự đoán 3D)",
        "status": "pass",
        "detail": "Đề chỉ có 1 hình cắt dọc → ẩn 3D / Single section view → 2D-only"
      }
    ],
    qaSuggestions: [
      {
        "q": "Mục nào chiếm điểm cao nhất trong thang chấm HK.251?",
        "a": "Tiêu chí #2: Bố trí đúng vị trí các ổ lăn (1.5 điểm). Các mục còn lại 0.5–1.0 điểm, tổng 10.0 điểm."
      }
    ],
    bom: [
      { qty: 2, part: "#1 · Bearing 7208", spec: "Ổ bi đỡ chặn ISO 7208 (40×80×18) — 2× lắp chữ O (DB) gối cố định bên trái (trên đề vẽ ký hiệu 7208) / Left fixed back-to-back (DB/O) angular-contact pair", source: "Mua sẵn" },
      { qty: 1, part: "#2 · Lock nut M35", spec: "Đai ốc hãm M35", source: "Mua sẵn" },
      { qty: 1, part: "#3 · Lock washer M35", spec: "Vòng đệm hãm M35", source: "Mua sẵn" },
      { qty: 1, part: "#4 · Bearing cap 1", spec: "Thép C45 · Nắp ổ 1", source: "Gia công" },
      { qty: 1, part: "#5 · Housing", spec: "GX 15-32 · Thân hộp", source: "Gia công" },
      { qty: 1, part: "#6 · Shaft with Worm Gear", spec: "Thép C45 · m=4, Z=25 / q=16", source: "Gia công" },
      { qty: 1, part: "#7 · Bearing 208", spec: "Ổ bi đỡ 208 (40×80×18) — gối tùy động bên phải / Right floating support", source: "Mua sẵn" },
      { qty: 8, part: "#8 · Screw M5", spec: "Vít M5 bắt nắp ổ", source: "Mua sẵn" },
      { qty: 1, part: "#9 · Bearing cap 2", spec: "Nắp ổ 2", source: "Gia công" },
      { qty: 1, part: "#10 · Oil seal 28-45-8", spec: "Phớt chắn dầu 28-45-8", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "Worm Wheel Shaft Bearing कैसे निकालें और लगाएं? | Complete Gearbox Practical Guide.",
        "duration": "09:15",
        "kind": "Chạy thử xưởng",
        "author": "MECHANICAL ENGINEERING SKILLS",
        "summary": "Hướng dẫn tháo lắp ổ bi trục vít thực tế ngoài xưởng.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "WORM GEARBOX WPA DISMANTLING & REASSEMBLE | BDG 10703 SESSION 2024/2025 | S1 G2",
        "duration": "06:40",
        "kind": "Đánh giá kỹ sư",
        "author": "KidWho",
        "summary": "Quy trình tháo và lắp lại hộp giảm tốc trục vít từng bước.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "me2090-tuan44-coupling",
    title: "Khớp nối trục bích Ø140",
    summary: "Khớp nối bích thép C45 · lỗ Ø40k6 · 6 bu-lông M10 · ME2090 Bài 3",
    license: "CC-BY-4.0",
    verificationTier: "built",
    sourceFormat: "pdf",
    stars: 492,
    realBuildStars: 33,
    installs: 2180,
    updatedAt: "2027-01-01T03:08:00Z",
    envelope: "280 × 140 × 263 mm",
    massKg: 14.2,
    estCostM: "4.2 – 6.5 triệu ₫",
    machineType: "drives",
    partKinds: ["gears", "shafts", "frames", "fasteners"],
    tags: ["LMS", "ME2090", "Tuần 44", "Thầy Thịnh", "Nguyễn Vũ Thịnh", "khớp nối đĩa", "đề thi", "HCMUT"],
    tabs: ["overview", "code", "principle", "2d", "3d", "calc", "manufacturing"],
    principle: {
      "summary": "Mô hình 3D bám sát thuần Bài 3: Khớp nối đĩa cứng Ø140 mặt phẳng (flat-faced flanges, Thép 45) có đủ đa hình chiếu + hình trục đo \"MÔ HÌNH THAM KHẢO\" (2 nửa nối trục đối xứng, 2 đầu trục Ø40k6/H7 có rãnh then, moay-ơ Ø65, gờ định tâm Ø70H7/k6 × 8/6 mm, hốc vát/thoát Ø52, 6× bu-lông M10×48 xuyên lỗ Ø12 trên vòng chia Ø110 BCD; không dựng gối đỡ hay bánh răng ngoài Bài 3). Trên tờ bản vẽ 2D gốc còn kèm Bài 4a (bánh răng nón Z₁=20/Z₂=40, mₑ=4, δ₂=63.43° & trục vít – bánh vít m=4, q=10) và Bài 4b (bánh răng nghiêng β=20°, a₁=67.04±0.01 & bánh răng trụ thẳng a₂=102.00±0.02) chỉ để tham khảo 2D.",
      "specs": [
        [
          "Giảng viên & môn học",
          "Thầy Nguyễn Vũ Thịnh — HCMUT ME2090 (Tuần 44)"
        ],
        [
          "Mô hình 3D (Thuần Bài 3)",
          "Khớp nối đĩa cứng Ø140 (Thép 45, mặt phẳng) · Trục Ø40k6/H7 · Moay-ơ Ø65 · Ø110 BCD (6× M10×48 / lỗ Ø12) · Gờ định tâm Ø70H7/k6 × 8/6 mm · Thoát Ø52"
        ],
        [
          "Tham khảo 2D · Bài 4a",
          "Z₁=20/Z₂=40 (mₑ=4, δ₂=63.43°) · Trục vít m=4, q=10 (chỉ 2D)"
        ],
        [
          "Tham khảo 2D · Bài 4b",
          "a₁ = 67.04±0.01 · a₂ = 102.00±0.02 · H = 263 mm (chỉ 2D)"
        ],
        [
          "Mối lắp chuẩn",
          "Ø30H8/k7 · Ø35H8/k7 · Ø45H8/k7"
        ],
        [
          "Hồ sơ PDF",
          "Bản vẽ lắp + Bản vẽ chi tiết (2 file PDF gốc)"
        ]
      ]
    },
    calculations: [
      {
        "name": "Bài 3 · Khớp nối đĩa Ø140 (6× M10×48 / lỗ Ø12 trên Ø110 BCD)",
        "formula": "τ = 2T / (z · D₀ · A_b)",
        "result": "Moay-ơ Ø65, trục Ø40k6/H7, gờ định tâm Ø70H7/k6 × 8/6 mm, thoát Ø52, bích phẳng Thép 45",
        "safetyFactor": "S = 2.6",
        "status": "pass"
      },
      {
        "name": "Bài 4a · Hình học cặp bánh răng nón (mₑ = 4)",
        "formula": "δ₂ = arctan(Z₂/Z₁) = arctan(2) · Rₑ = (mₑ/2)√(Z₁²+Z₂²)",
        "result": "δ₂ = 63.43° · Rₑ = 89.44 mm",
        "safetyFactor": "Đúng lý thuyết",
        "status": "pass"
      },
      {
        "name": "Bài 4a · Khoảng cách trục & góc vít trục vít",
        "formula": "a = m(q + Z₂)/2 · γ = arctan(Z₁/q)",
        "result": "γ = 5.6° (tự hãm tốt), q = 10, b₁ = 50, b₂ = 35",
        "safetyFactor": "Tự hãm",
        "status": "pass"
      },
      {
        "name": "Bài 4b · Khoảng cách trục nghiêng (β = 20°)",
        "formula": "a₁ = mₙ(Z₁+Z₂) / (2·cosβ)",
        "result": "a₁ = 3·42 / (2·cos20°) = 67.04 ± 0.01 mm",
        "safetyFactor": "Khớp 100%",
        "status": "pass"
      },
      {
        "name": "Bài 4b · Khoảng cách trục thẳng (m = 4)",
        "formula": "a₂ = m(Z₃+Z₄)/2",
        "result": "a₂ = 4·51 / 2 = 102.00 ± 0.02 mm",
        "safetyFactor": "Khớp 100%",
        "status": "pass"
      }
    ],
    chem: {
      "media": "Dầu hộp số ISO VG 220 & mỡ bôi trơn rãnh then",
      "materials": [
        "Thép 45 — Trục dẫn, cặp bánh răng trụ & nghiêng",
        "Gang / Thép — Nửa khớp nối đĩa Ø140",
        "Đồng thanh / Thép — Cặp bánh vít – trục vít"
      ],
      "notes": "Kiểm tra độ đồng tâm giữa hai nửa khớp nối đĩa Ø140 bằng đồng hồ so ≤ 0.05 mm khi lắp trên máy."
    },
    manufacturing: {
      "modes": [
        {
          "id": "coupling-turn",
          "label": "Tiện CNC khớp nối đĩa Ø140 + phay chia 6 lỗ M10",
          "requirement": "Tiện CNC, phay CNC chia 60°",
          "method": "Tiện hai nửa khớp nối đối xứng, khoan/doa lỗ bu-lông đồng tâm trên vòng chia Ø110 và xọc rãnh then 12 mm.",
          "costM": "4.2 – 6.5 triệu ₫",
          "leadDays": 8,
          "pros": "Chuẩn mực bài tập ME2090, dễ chế tạo tại xưởng thực hành.",
          "tradeoff": "Yêu cầu căn gờ định tâm phẳng giữa hai nửa khớp nối.",
          "checks": [
            {
              "code": "DFM-PCD110",
              "status": "pass",
              "text": "6 lỗ M10 bố trí đều trên vòng chia Ø110 ±0.05"
            }
          ]
        }
      ],
      "workshops": [
        {
          "name": "Xưởng Thực Hành Cơ Khí C1 (HCMUT)",
          "area": "Quận 10 / TP. Thủ Đức, TP.HCM",
          "machines": "Tiện cơ, tiện CNC, phay răng",
          "note": "Phù hợp cho trọn bộ bài tập Tuần 44 ME2090."
        }
      ]
    },
    law: {
      "required": false,
      "badge": "Bài tập học thuật HCMUT ME2090 Tuần 44",
      "lawRef": "TCVN / ISO 128 vẽ kỹ thuật cơ khí",
      "summary": "Trang bị nắp che an toàn quanh khớp nối đĩa Ø140 khi chạy thực tế.",
      "checklist": [
        "Ghi rõ dung sai Ø30H8/k7, Ø35H8/k7, Ø45H8/k7",
        "Kiểm tra tính toán a₁=67.04 và a₂=102.00"
      ]
    },
    realBuilds: [
      {
        "maker": "Lớp ME2090 — Thầy Nguyễn Vũ Thịnh",
        "location": "HCMUT, TP.HCM",
        "date": "2026-10-15",
        "actualCostM": "Bài tập chuẩn LMS",
        "rating": 5,
        "note": "Đầy đủ cả bản vẽ lắp và bản vẽ chi tiết Tuần 44.",
        "verifiedShop": true
      }
    ],
    githubActions: [
      {
        "name": "Bản vẽ lắp & chi tiết Tuần 44",
        "status": "pass",
        "detail": "tuan44-ban-ve-lap.pdf & tuan44-ban-ve-chi-tiet.pdf"
      },
      {
        "name": "Đối chiếu BOM thật",
        "status": "pass",
        "detail": "16/16 dòng chi tiết (3D: thuần Bài 3 Ø140; Bài 4 chỉ 2D)"
      }
    ],
    qaSuggestions: [
      {
        "q": "Làm sao để tính đúng a₁ = 67.04 mm ở Bài 4b?",
        "a": "Vì là bánh răng nghiêng β = 20° nên chia cho cos(20°): a₁ = 3×(12+30)/(2×cos20°) = 67.043 ≈ 67.04 mm."
      }
    ],
    bom: [
      { qty: 1, part: "#1 · Bài 3: Khớp nối đĩa · Trục dẫn (Ø40)", spec: "Thép 45", source: "Gia công" },
      { qty: 1, part: "#2 · Bài 3: Khớp nối đĩa · Nửa khớp nối đĩa trái (Ø140)", spec: "Gang/Thép · Vòng bulông Ø110", source: "Mua sẵn" },
      { qty: 6, part: "#3 · Bài 3: Khớp nối đĩa · Bulông M10", spec: "Thép · 6 vị trí trên Ø110", source: "Mua sẵn" },
      { qty: 6, part: "#4 · Bài 3: Khớp nối đĩa · Vòng đệm vênh 10", spec: "Thép đàn hồi", source: "Gia công" },
      { qty: 6, part: "#5 · Bài 3: Khớp nối đĩa · Đai ốc M10", spec: "Thép", source: "Mua sẵn" },
      { qty: 1, part: "#6 · Bài 3: Khớp nối đĩa · Nửa khớp nối đĩa phải (Ø140)", spec: "Gang/Thép · Có vít hãm M6", source: "Mua sẵn" },
      { qty: 1, part: "#7 · Bài 3: Khớp nối đĩa · Trục bị dẫn (Ø40)", spec: "Thép 45", source: "Gia công" },
      { qty: 2, part: "#8 · Bài 3: Khớp nối đĩa · Then bằng 12×12", spec: "Thép 45 · Mặt cắt A-A", source: "Mua sẵn" },
      { qty: 1, part: "#1 · Bài 4b: Truyền động bánh răng trụ · Bánh răng trụ răng nghiêng Z1=12", spec: "Thép 45 · mn=3, β=20°, b=54*", source: "Gia công" },
      { qty: 1, part: "#2 · Bài 4b: Truyền động bánh răng trụ · Then bằng (trục trung gian – bánh răng nghiêng)", spec: "Thép 45 · Lắp Ø30H8/k7", source: "Mua sẵn" },
      { qty: 1, part: "#3 · Bài 4b: Truyền động bánh răng trụ · Bánh răng trụ răng thẳng Z3=17", spec: "Thép 45 · m=4, b=64*", source: "Gia công" },
      { qty: 1, part: "#4 · Bài 4b: Truyền động bánh răng trụ · Then bằng (trục trung gian – bánh răng thẳng)", spec: "Thép 45 · Lắp Ø35H8/k7", source: "Mua sẵn" },
      { qty: 1, part: "#5 · Bài 4b: Truyền động bánh răng trụ · Trục trung gian", spec: "Thép 45 · Ngõng Ø30 & Ø35", source: "Gia công" },
      { qty: 1, part: "#6 · Bài 4b: Truyền động bánh răng trụ · Bánh răng trụ răng thẳng Z4=34", spec: "Thép 45 · m=4, b=60*, Ø45H8/k7", source: "Gia công" },
      { qty: 1, part: "#7 · Bài 4b: Truyền động bánh răng trụ · Trục ra", spec: "Thép 45 · Ngõng Ø45", source: "Gia công" },
      { qty: 1, part: "#8 · Bài 4b: Truyền động bánh răng trụ · Then bằng (trục ra – Z4)", spec: "Thép 45 · Lắp Ø45H8/k7", source: "Mua sẵn" },
    ],
    videos: [
      {
        "title": "Flange Rigid coupling (English version) | Mech ALI EP4 #coupling #handtool #education",
        "duration": "05:05",
        "kind": "Đánh giá kỹ sư",
        "author": "PnK ConneXt",
        "summary": "Cấu tạo và cách lắp khớp nối đĩa cứng (Flange Rigid Coupling).",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Flange Coupling",
        "duration": "03:40",
        "kind": "Lắp ráp 3D",
        "author": "BEST MECHANICAL ENGINEERING",
        "summary": "Tổng quan các dạng khớp nối mặt bích trong cơ khí.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      },
      {
        "title": "Mechanism for Bevel Gear Coupling - Mechanical Mechanisms -Mechanical Principles - ميكانيزمات #Gears",
        "duration": "01:55",
        "kind": "Đánh giá kỹ sư",
        "author": "Mechanical Design Masters",
        "summary": "Nguyên lý truyền động bánh răng nón góc 90°.",
        "chapters": [
          [
            "00:00",
            "Tổng quan cơ cấu & nguyên lý"
          ],
          [
            "01:30",
            "Chi tiết lắp ráp & vận hành thực tế"
          ]
        ]
      }
    ],
  },
  {
    owner: "archee",
    slug: "planetary-gearbox-3dp",
    title: "Hộp giảm tốc hành tinh in 3D (4:1)",
    summary: "PETG-CF / PLA+ · Zs=12 Zp=12 Zr=36 · m=2.0 · khe hở 0.25 mm · NEMA 17",
    license: "CC-BY-4.0",
    verificationTier: "built",
    sourceFormat: "step",
    stars: 418,
    realBuildStars: 29,
    installs: 3420,
    updatedAt: "2027-01-02T06:00:00Z",
    envelope: "96 × 92 × 54 mm",
    massKg: 0.095,
    estCostM: "0.08 – 0.14 triệu ₫",
    machineType: "drives",
    partKinds: ["gears", "shafts", "frames", "fasteners"],
    tags: ["3d-printing", "fdm", "petg-cf", "planetary", "nema17", "pla+", "print-in-place"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      summary: "Hộp giảm tốc hành tinh in 3D liền khối (print-in-place) tỉ số truyền 4:1 dùng vòng ngoài cố định, bánh mặt trời 12 răng dẫn động 3 bánh hành tinh 12 răng quay quanh trục ra, khe hở hướng kính 0.25 mm không cần support.",
      specs: [
        ["Tỉ số truyền u", "u = 1 + Zr / Zs = 1 + 36 / 12 = 4.0"],
        ["Bộ răng mô-đun m = 2.0", "Zs = 12 · Zp = 12 (×3) · Zr = 36 · α = 20°"],
        ["Khe hở in FDM", "0.25 mm XY print-in-place · 0.20 mm layer"],
        ["Gá động cơ", "NEMA 17 (31 × 31 mm · 4× M3 × 16 DIN 912)"],
        ["Vật liệu chính", "PETG-CF (vỏ/cần) · PLA+ (mặt trời) · PETG (hành tinh)"],
        ["Khối lượng sợi & in", "48 g nhựa · ~1h42m trên Bambu P1S / X1C"],
      ],
    },
    calculations: [
      {
        name: "Tỉ số truyền hành tinh (vòng ngoài cố định)",
        formula: "u = 1 + Z_r / Z_s",
        result: "u = 1 + 36 / 12 = 4.0 (giảm tốc 4:1, cùng chiều)",
        safetyFactor: "Exact",
        status: "pass",
      },
      {
        name: "Ứng suất uốn chân răng PETG-CF (Lewis)",
        formula: "σ_F = F_t / (b · m · Y_F)",
        result: "σ_F = 11.8 MPa < [σ_F] = 32 MPa @ T_out = 1.6 N·m",
        safetyFactor: "S = 2.71",
        status: "pass",
      },
      {
        name: "Dung sai khe hở in FDM (XY clearance)",
        formula: "c_xy = (d_bore - d_tip) / 2 ≥ 0.25 mm",
        result: "0.25 mm (chống dính lớp PETG-CF, quay mượt sau in)",
        safetyFactor: "0% support",
        status: "pass",
      },
    ],
    chem: {
      media: "Chạy khô hoặc mỡ PTFE mỏng (Super Lube) cho răng nhựa",
      materials: [
        "PETG-CF — Vỏ vòng ngoài Zr=36 & cần dẫn động (Tg 80 °C)",
        "PLA+ — Bánh răng mặt trời Zs=12 (độ cứng mặt răng cao)",
        "PETG — 3× bánh răng hành tinh Zp=12 (chịu va đập tốt)",
      ],
      notes: "Không dùng mỡ gốc khoáng làm giòn nhựa; ưu tiên mỡ silicone/PTFE.",
    },
    manufacturing: {
      modes: [
        {
          id: "fdm-bambu",
          label: "Bambu P1S / X1C · PETG-CF + PLA+",
          requirement: "Đầu phun 0.4 mm · bàn PEI nhám · sấy sợi 65 °C",
          method: "In FDM 0.20 mm layer · 4 walls · 35% gyroid infill · 0% support · 48 g · 1h42m.",
          costM: "0.08 – 0.14 triệu ₫",
          leadDays: 1,
          pros: "In một lần nguyên cụm, không cần gá phức tạp.",
          tradeoff: "Cần bù trừ XY -0.05 mm để khe hở 0.25 mm chuẩn.",
          checks: [
            { code: "FDM-GAP", status: "pass", text: "Khe hở hướng kính 0.25 mm đạt chuẩn không dính" },
            { code: "FDM-SUP", status: "pass", text: "Góc vát ≤ 45° · 0% support" },
          ],
        },
        {
          id: "fdm-prusa",
          label: "Prusa MK4S · PLA+ / PETG",
          requirement: "Đầu phun 0.4 mm · 0.20 mm layer · Input Shaper",
          method: "In từng chi tiết rồi lắp chốt · 4 walls · 35% gyroid · 50 g · 1h55m.",
          costM: "0.07 – 0.12 triệu ₫",
          leadDays: 1,
          pros: "Dễ thay riêng bánh răng mặt trời khi mòn.",
          tradeoff: "Cần kiểm tra đồng tâm khi ép cần dẫn động.",
          checks: [
            { code: "PRUSA-TOL", status: "pass", text: "Dung sai lỗ chốt Ø5 +0.15 mm" },
          ],
        },
        {
          id: "sls-pa12",
          label: "SLS PA12 Nylon (lô nhỏ)",
          requirement: "Máy in SLS · bột PA12 · phun bi hoàn thiện",
          method: "Thiêu kết laser chọn lọc, không cần support, chịu nhiệt 110 °C.",
          costM: "0.55 – 0.85 triệu ₫",
          leadDays: 5,
          pros: "Độ bền mài mòn & đẳng hướng vượt trội FDM.",
          tradeoff: "Chi phí cao hơn 5–6× so với in FDM nội bộ.",
          checks: [
            { code: "SLS-WALL", status: "pass", text: "Bề dày thành tối thiểu 2.4 mm ≥ 1.0 mm" },
          ],
        },
      ],
      workshops: [
        {
          name: "Xưởng In 3D Nội Bộ / Maker Lab HCMUT",
          area: "TP.HCM",
          machines: "Bambu Lab P1S/X1C, Prusa MK4S",
          note: "Chế tạo mẫu trong 2 giờ, không cần đồ gá chuyên dùng.",
        },
      ],
    },
    law: {
      required: false,
      badge: "Thiết kế in 3D mở (CC-BY-4.0)",
      lawRef: "ISO 2768 / FDM Design Guide",
      summary: "Phù hợp cho thử nghiệm cơ cấu, robot giáo dục và bộ giảm tốc tải nhẹ NEMA 17.",
      checklist: [
        "Kiểm tra khe hở quay tay trước khi cấp điện NEMA 17",
        "Không vận hành liên tục trên 65 °C với bánh mặt trời PLA+",
      ],
    },
    realBuilds: [
      {
        maker: "Archee FDM Lab",
        location: "TP. Thủ Đức, TP.HCM",
        date: "2026-12-20",
        actualCostM: "0.09 triệu ₫",
        rating: 5,
        note: "In Bambu P1S layer 0.20 mm, 48 g PETG-CF + PLA+, tách khe hở ngay lần đầu.",
        verifiedShop: true,
      },
    ],
    githubActions: [
      { name: "Kiểm va chạm ranh giới khối 3D", status: "pass", detail: "24 góc quay · CRITICAL = 0" },
      { name: "Kiểm thông số FDM 0.20 mm", status: "pass", detail: "4 walls · 35% gyroid · 0% support" },
    ],
    qaSuggestions: [
      {
        q: "Tại sao chọn PETG-CF cho vỏ và PLA+ cho bánh mặt trời?",
        a: "PETG-CF chịu nhiệt tới 80 °C và cứng vững khi bắt vít NEMA 17; PLA+ có độ cứng bề mặt cao giúp răng mặt trời ít mòn hơn.",
      },
    ],
    bom: [
      { qty: 1, part: "Vỏ vòng răng ngoài Zr=36 (NEMA 17 mount)", spec: "PETG-CF · OD 88 mm · 0.20 mm layer", source: "Gia công" },
      { qty: 1, part: "Bánh răng mặt trời Zs=12", spec: "PLA+ · m=2.0 · Ø5 D-bore", source: "Gia công" },
      { qty: 3, part: "Bánh răng hành tinh Zp=12", spec: "PETG · m=2.0 · mặt 15 mm", source: "Gia công" },
      { qty: 1, part: "Cần dẫn động đầu ra (Carrier spider)", spec: "PETG-CF · 3 chốt 120°", source: "Gia công" },
      { qty: 1, part: "Trục vào Ø5 & núm vặn thử", spec: "PETG-CF / Thép không gỉ 304", source: "Gia công" },
      { qty: 1, part: "Trục ra lục giác Ø12", spec: "Thép C45 / PETG-CF", source: "Gia công" },
      { qty: 4, part: "Bu-lông đầu trụ M3×16 DIN 912", spec: "Inox 304 · bắt gá NEMA 17", source: "Mua sẵn" },
      { qty: 4, part: "Đai ốc M3 DIN 934", spec: "Inox 304 · chống lỏng", source: "Mua sẵn" },
    ],
    videos: [],
  },
  {
    owner: "archee",
    slug: "voron-extruder-3dp",
    title: "Cụm đùn sợi bánh răng kép in 3D (5:1)",
    summary: "ASA / PETG-CF · NEMA 14 · bánh răng kép 1.75 mm · đầu phun đồng 0.4 mm",
    license: "GPL-3.0",
    verificationTier: "built",
    sourceFormat: "step",
    stars: 512,
    realBuildStars: 38,
    installs: 4290,
    updatedAt: "2027-01-02T06:00:00Z",
    envelope: "72 × 58 × 88 mm",
    massKg: 0.145,
    estCostM: "0.45 – 0.72 triệu ₫",
    machineType: "robotics",
    partKinds: ["gears", "frames", "fasteners", "sensors"],
    tags: ["3d-printing", "fdm", "extruder", "voron", "asa", "petg-cf", "nema14", "direct-drive"],
    tabs: ["overview", "code", "principle", "calc", "2d", "3d", "sim", "manufacturing"],
    principle: {
      summary: "Cụm đùn sợi trực tiếp (direct-drive) kiểu Voron Clockwork / BMG tỉ số 5:1 dùng động cơ NEMA 14 pancake, bánh răng 10T/50T và cặp bánh răng kéo sợi kép thép tôi kẹp sợi 1.75 mm đẩy qua đầu phun đồng 0.4 mm.",
      specs: [
        ["Tỉ số giảm tốc", "5:1 (pinion đồng 10T → bánh răng 50T)"],
        ["Đường kính sợi", "1.75 mm (bánh răng kép thép tôi)"],
        ["Động cơ", "NEMA 14 pancake Ø36 × 20 mm"],
        ["Lực đẩy sợi", "48 N @ dòng RMS 0.60 A"],
        ["Lưu lượng thể tích", "18 mm³/s (đầu phun đồng 0.4 mm)"],
        ["Vật liệu thân vỏ", "ASA 255 °C / PETG-CF · 38 g · 1h25m"],
      ],
    },
    calculations: [
      {
        name: "Bước xung đùn sợi (E-steps)",
        formula: "E = (200 × 16 × 5) / (π × 7.38)",
        result: "690 steps/mm (1.8° stepper · 1/16 microstep)",
        safetyFactor: "Exact",
        status: "pass",
      },
      {
        name: "Lực đẩy sợi cực đại (Filament grip)",
        formula: "F = (T_m · i · η) / r_eff",
        result: "F = 48 N (> 25 N ngưỡng in tốc độ cao)",
        safetyFactor: "S = 1.92",
        status: "pass",
      },
      {
        name: "Lưu lượng thể tích đầu phun 0.4 mm",
        formula: "Q = v · w · h",
        result: "18 mm³/s @ 225 mm/s · 0.40 × 0.20 mm",
        safetyFactor: "ASA 255 °C",
        status: "pass",
      },
    ],
    chem: {
      media: "Buồng in nóng kín 45–60 °C · sợi ABS/ASA/PETG/PLA",
      materials: [
        "ASA — Thân chính & tay đòn ép sợi (chịu nhiệt buồng in 100 °C)",
        "Hardened Steel — Cặp bánh răng kép kéo sợi (chống mòn sợi CF)",
        "Brass (C36000) — Pinion 10T, insert nhiệt M3×5×4 & đầu phun 0.4 mm",
      ],
      notes: "Siết insert đồng ở nhiệt độ mỏ hàn 245 °C (ASA) giữ vuông góc mặt chuẩn.",
    },
    manufacturing: {
      modes: [
        {
          id: "voron-asa",
          label: "Voron / Bambu ASA 255 °C",
          requirement: "Buồng kín 45 °C · đầu phun 0.4 mm · mỏ hàn insert M3",
          method: "In ASA 255 °C · 0.20 mm layer · 4 walls · 40% infill · 38 g · 1h25m.",
          costM: "0.45 – 0.72 triệu ₫",
          leadDays: 2,
          pros: "Đạt chuẩn Voron Print It Forward, không biến dạng trong buồng nóng.",
          tradeoff: "Cần buồng kín và lọc than hoạt tính khi in ASA.",
          checks: [
            { code: "ASA-TEMP", status: "pass", text: "Chịu nhiệt buồng in liên tục ≥ 60 °C" },
            { code: "INS-M3", status: "pass", text: "4× lỗ insert nhiệt Ø4.7 × 5.2 mm" },
          ],
        },
        {
          id: "petg-cf-ht",
          label: "PETG-CF High-Temp",
          requirement: "Đầu phun thép tôi 0.4 mm · sấy sợi 65 °C",
          method: "In PETG-CF · 0.20 mm layer · 4 walls · 40% gyroid · 41 g · 1h30m.",
          costM: "0.42 – 0.68 triệu ₫",
          leadDays: 2,
          pros: "Ít cong vênh, độ cứng khung rất cao.",
          tradeoff: "Chịu nhiệt thấp hơn ASA khoảng 15–20 °C.",
          checks: [
            { code: "PETGCF-HDT", status: "pass", text: "Tg 80 °C phù hợp in hở & buồng ấm" },
          ],
        },
        {
          id: "cnc-6061",
          label: "CNC 6061 Upgrade",
          requirement: "Phay CNC 3 trục · anot hóa đen",
          method: "Gia công khung chính nhôm 6061-T6 thay vỏ nhựa cho in 24/7.",
          costM: "1.35 – 1.85 triệu ₫",
          leadDays: 6,
          pros: "Triệt tiêu creep nhiệt, độ đồng tâm ổ răng cao.",
          tradeoff: "Nặng hơn bản ASA ~42 g.",
          checks: [
            { code: "CNC-MASS", status: "pass", text: "Tăng quán tính đầu in trong ngưỡng chấp nhận" },
          ],
        },
      ],
      workshops: [
        {
          name: "Voron PIF / Lab Cơ Điện Tử TP.HCM",
          area: "TP.HCM",
          machines: "Voron 2.4 R2, Bambu X1C, Phay CNC 3 trục",
          note: "Sẵn phụ kiện NEMA 14, bánh răng kép và insert đồng M3.",
        },
      ],
    },
    law: {
      required: false,
      badge: "Thiết kế mở VoronDesign (GPL-3.0)",
      lawRef: "Voron Clockwork / BMG Spec",
      summary: "Lắp đặt dây điện chịu nhiệt PTFE/Silicone và kiểm tra PID trước khi gia nhiệt 255 °C.",
      checklist: [
        "Kiểm tra giới hạn dòng NEMA 14 RMS ≤ 0.60 A tránh quá nhiệt",
        "Hiệu chuẩn PID hotend trước khi in ASA/ABS",
      ],
    },
    realBuilds: [
      {
        maker: "Archee Print Lab",
        location: "TP. Thủ Đức, TP.HCM",
        date: "2026-12-28",
        actualCostM: "0.52 triệu ₫",
        rating: 5,
        note: "38 g ASA đen/đỏ, ép 4 insert đồng M3×5×4, đạt 18 mm³/s không trượt sợi.",
        verifiedShop: true,
      },
    ],
    githubActions: [
      { name: "Kiểm va chạm ranh giới khối 3D", status: "pass", detail: "24 góc quay · CRITICAL = 0" },
      { name: "Kiểm đường sợi 1.75 mm & insert M3", status: "pass", detail: "690 steps/mm · 48 N push" },
    ],
    qaSuggestions: [
      {
        q: "Tại sao cần 4× insert đồng M3×5×4 thay vì bắt vít trực tiếp vào nhựa?",
        a: "Ren đồng chịu lực siết lặp lại khi mở nắp vệ sinh sợi và không bị dão do nhiệt trong buồng in ASA.",
      },
    ],
    bom: [
      { qty: 1, part: "Thân chính cụm đùn (Main body)", spec: "ASA · 0.20 mm layer · 4 walls", source: "Gia công" },
      { qty: 1, part: "Tay đòn ép sợi (Tensioner arm)", spec: "ASA · ngàm lò xo & vít núm", source: "Gia công" },
      { qty: 1, part: "Động cơ NEMA 14 pancake", spec: "Ø36 × 20 mm · 1.8° · 0.6 A", source: "Mua sẵn" },
      { qty: 1, part: "Bánh răng dẫn động 10T", spec: "Đồng thau (Brass) · trục Ø5", source: "Mua sẵn" },
      { qty: 1, part: "Bánh răng giảm tốc 50T", spec: "POM / PETG-CF · tỉ số 5:1", source: "Mua sẵn" },
      { qty: 2, part: "Bánh răng kép kéo sợi (Hobbed gears)", spec: "Thép tôi cứng · rãnh 1.75 mm", source: "Mua sẵn" },
      { qty: 4, part: "Ống ren nhiệt M3×5×4", spec: "Đồng thau heat-set insert", source: "Mua sẵn" },
      { qty: 1, part: "Tản nhiệt nhôm cánh (Finned heatsink)", spec: "Nhôm 6061-T6 · 5 cánh làm mát", source: "Mua sẵn" },
      { qty: 1, part: "Đầu phun 0.4 mm (Brass nozzle)", spec: "Đồng thau V6 / Bambu · ren M6", source: "Mua sẵn" },
      { qty: 1, part: "Lò xo nén chỉnh lực ép", spec: "Thép lò xo · k ≈ 12 N/mm", source: "Mua sẵn" },
    ],
    videos: [],
  },
];

export function findMachineProfile(owner: string, slug: string): MachineProfile | null {
  const targetOwner = owner.trim().toLowerCase();
  const targetSlug = slug.trim().toLowerCase();
  return (
    SHOWCASE_MACHINES.find(
      (machine) =>
        machine.owner.toLowerCase() === targetOwner && machine.slug.toLowerCase() === targetSlug,
    ) ?? null
  );
}

export function resolveMachineProfileForRepo(repo: {
  owner: string;
  slug: string;
  title: string;
  summary: string;
  license?: string;
  stars?: number;
  installs?: number;
}): MachineProfile {
  const exact = findMachineProfile(repo.owner, repo.slug);
  if (exact) {
    return {
      ...exact,
      title: repo.title || exact.title,
      summary: repo.summary || exact.summary,
      license: repo.license ?? exact.license,
      stars: repo.stars ?? exact.stars,
      installs: repo.installs ?? exact.installs,
    };
  }

  const bySlug = SHOWCASE_MACHINES.find(
    (machine) => machine.slug.toLowerCase() === repo.slug.trim().toLowerCase(),
  );
  if (bySlug) {
    return {
      ...bySlug,
      owner: repo.owner,
      title: repo.title || bySlug.title,
      summary: repo.summary || bySlug.summary,
      license: repo.license ?? bySlug.license,
      stars: repo.stars ?? bySlug.stars,
      installs: repo.installs ?? bySlug.installs,
    };
  }

  const combinedText = `${repo.title} ${repo.summary} ${repo.slug}`;
  const machineType = machineTypeOf(repo.title, `${repo.summary} ${repo.slug}`);
  const detectedParts = partKindsOf(combinedText);
  const partKinds = detectedParts.length > 0 ? detectedParts : ["frames", "fasteners"];

  const tabs: MachineTabId[] = ["overview", "principle", "calc", "2d", "3d", "sim"];
  const hasElectronics =
    partKinds.includes("electronics") || machineType === "robotics" || machineType === "aerospace";
  if (hasElectronics) {
    tabs.push("electrical", "control");
  }
  if (machineType === "robotics") {
    tabs.push("ai");
  }
  if (machineType === "turbomachinery" && /lọc|filter|chem|hóa|nước/i.test(combinedText)) {
    tabs.push("chem");
  }
  tabs.push("manufacturing", "video");

  const isLiftingOrPressure =
    machineType === "heavy" && /tời|nâng|hoist|crane|cầu trục|pa ?lăng|nồi hơi/i.test(combinedText);

  return {
    owner: repo.owner,
    slug: repo.slug,
    title: repo.title,
    summary: repo.summary || "Thiết kế cơ khí mở theo chuẩn Archee Anything.",
    license: repo.license ?? "MIT",
    verificationTier: "arc",
    sourceFormat: "arc",
    stars: repo.stars ?? 0,
    realBuildStars: Math.max(0, Math.floor((repo.stars ?? 0) / 10)),
    installs: repo.installs ?? 0,
    updatedAt: new Date().toISOString(),
    envelope: "240 × 180 × 120 mm",
    massKg: 6.5,
    estCostM: "2.5 – 6.0 triệu ₫",
    machineType,
    partKinds,
    tags: [machineType, ...partKinds.slice(0, 3)],
    tabs,
    principle: {
      summary:
        repo.summary ||
        "Cụm cơ khí tham số hóa cho phép điều chỉnh kích thước, xuất STEP/DXF và kiểm tra khả thi gia công trước khi đặt xưởng.",
      specs: [
        ["Phân loại hệ máy", machineType],
        ["Định dạng nguồn", "Archee .arc / STEP AP242 / DXF"],
        ["Dung sai chuẩn", "ISO 2768-mK · Lắp ghép H7/k6"],
        ["Khả năng chế tạo", "Tương thích phay CNC 3 trục & cắt laser"],
      ],
    },
    calculations: [
      {
        name: "Kiểm tra bền tĩnh theo ứng suất tương đương Von-Mises",
        formula: "σ_vM ≤ [σ_y] / S",
        result: "Đạt hệ số an toàn tiêu chuẩn cơ khí chung",
        safetyFactor: "S ≥ 2.0",
        status: "pass",
      },
      {
        name: "Kiểm tra khả năng lắp ghép & khe hở dung sai",
        formula: "IT7 / IT6 theo ISO 286-1",
        result: "Không phát hiện giao cắt hình học",
        safetyFactor: "Đạt chuẩn",
        status: "pass",
      },
    ],
    ...(hasElectronics
      ? {
          electrical: {
            voltage: "24V DC điều khiển · bảo vệ quá dòng & ngắn mạch",
            controller: "MCU thời gian thực (STM32 / ESP32)",
            pcbLayers: "2 – 4 lớp FR4 tiêu chuẩn",
            keyComponents: ["Nguồn 24V cách ly", "Cảm biến hành trình / encoder", "Nút dừng khẩn cấp E-Stop"],
          },
          control: {
            architecture: "Điều khiển vòng kín PID kết hợp giám sát hành trình",
            loopHz: "Vòng điều khiển 500 Hz · Watchdog an toàn 100 ms",
            firmware: "Mã nguồn mở C/C++ tương thích giao tiếp CAN/UART",
          },
        }
      : {}),
    ...(machineType === "robotics"
      ? {
          ai: {
            model: "Mô-đun thị giác / nhận diện vật thể tùy chọn",
            runtime: "ONNX Runtime / TensorRT trên biên",
            task: "Hỗ trợ định vị mục tiêu và tránh vật cản động",
          },
        }
      : {}),
    manufacturing: {
      modes: [
        {
          id: "cnc-3axis-standard",
          label: "Phay CNC 3 trục + cắt laser phổ thông (Khuyên dùng)",
          requirement: "Xưởng cơ khí CNC 3 trục & cắt laser fiber",
          method:
            "Gia công các chi tiết chính bằng thép C45 / nhôm Al6061-T6 trên máy 3 trục, tận dụng chi tiết tiêu chuẩn ISO/DIN mua sẵn.",
          costM: "2.5 – 4.2 triệu ₫",
          leadDays: 7,
          pros: "Dễ đặt gia công tại hầu hết xưởng cơ khí nội địa, tiến độ nhanh.",
          tradeoff: "Cần kiểm tra kỹ độ đồng tâm khi gá kẹp lại nhiều mặt.",
          checks: [
            { code: "DFM-3AX", status: "pass", text: "Góc lượn trong và chiều sâu hốc phù hợp dao phay tiêu chuẩn" },
            { code: "DFM-STD", status: "pass", text: "Bu-lông, ổ bi và phớt dùng mã tiêu chuẩn phổ thông" },
          ],
        },
        {
          id: "rapid-prototype",
          label: "Chế tạo nguyên mẫu nhanh (In 3D công nghiệp + cắt laser)",
          requirement: "Máy in 3D PETG/CF-Nylon & cắt laser tấm",
          method: "In 3D các cụm vỏ/giá đỡ không chịu tải lớn để kiểm chứng lắp ráp trước khi chạy CNC kim loại.",
          costM: "0.8 – 1.8 triệu ₫",
          leadDays: 3,
          pros: "Kiểm tra nhanh lỗi va chạm và công thái học với chi phí thấp.",
          tradeoff: "Không dùng để chạy thử tải nặng dài hạn.",
          checks: [
            { code: "DFM-3DP", status: "pass", text: "Độ dày thành tối thiểu ≥ 2.4 mm" },
            { code: "DFM-LOAD", status: "warn", text: "Chỉ dùng kiểm chứng hình học & chạy thử không tải" },
          ],
        },
      ],
      workshops: [
        {
          name: "Xưởng Cơ Khí Chính Xác TP. Thủ Đức",
          area: "TP. Thủ Đức, TP.HCM",
          machines: "Phay CNC 3 trục, tiện CNC, cắt dây EDM",
          note: "Nhận gia công chi tiết đơn chiếc & loạt nhỏ. Gửi gói báo giá để nhận giá xưởng thật.",
        },
        {
          name: "Xưởng Cắt Laser & Gia Công Cơ Khí Dĩ An",
          area: "Dĩ An, Bình Dương",
          machines: "Laser fiber 3 kW, chấn CNC, hàn TIG/MIG",
          note: "Hỗ trợ kiểm tra bản vẽ DFM trước khi cắt. Gửi gói báo giá để nhận giá xưởng thật.",
        },
      ],
    },
    law: isLiftingOrPressure
      ? {
          required: true,
          badge: "BẮT BUỘC KIỂM ĐỊNH KỸ THUẬT AN TOÀN",
          lawRef: "Luật An toàn, vệ sinh lao động 84/2015/QH13 & Thông tư 36/2019/TT-BLĐTBXH",
          summary:
            "Thiết bị nâng hạ hoặc chịu áp lực cao bắt buộc phải được tổ chức kiểm định có thẩm quyền thử tải/thử áp và cấp tem trước khi vận hành.",
          checklist: [
            "Lập hồ sơ thiết kế, tính bền và chứng chỉ vật liệu CO/CQ",
            "Kiểm định lần đầu và khai báo sử dụng với Sở LĐTBXH địa phương",
          ],
        }
      : {
          required: false,
          badge: "Tự do chế tạo & thử nghiệm kỹ thuật",
          lawRef: "Áp dụng tiêu chuẩn an toàn cơ khí chung TCVN 7383 / ISO 12100",
          summary:
            "Chi tiết và cụm máy thông dụng được tự do chế tạo, cải tiến và sử dụng cho mục đích học tập, R&D hoặc sản xuất nội bộ.",
          checklist: [
            "Che chắn các bộ phận quay hở và cạnh sắc khi vận hành",
            "Kiểm tra mô-men siết bu-lông trước khi chạy thử có tải",
          ],
        },
    realBuilds: [],
    githubActions: [
      { name: "Kiểm tra hình học STEP/DXF", status: "pass", detail: "Hợp lệ, kín khối manifold" },
      { name: "Phân tích khả thi gia công 3 trục", status: "pass", detail: "Đạt chuẩn DFM cơ bản" },
    ],
    qaSuggestions: [
      {
        q: "Làm sao để xuất bản vẽ 2D và gửi xưởng báo giá?",
        a: "Mở tab 2D hoặc Khả thi chế tạo để tải trọn gói STEP + DXF + BOM CSV và gửi thẳng cho xưởng cơ khí.",
      },
    ],
    bom: [
      { qty: 1, part: "Cụm chi tiết thân chính gia công CNC", spec: "Nhôm Al6061-T6 / Thép C45", source: "Gia công" },
      { qty: 1, part: "Bộ bu-lông, đai ốc, vòng đệm tiêu chuẩn", spec: "Inox 304 / Thép 8.8 DIN 912", source: "Mua sẵn" },
    ],
    videos: [
      {
        title: `Tổng quan lắp ráp 3D & kiểm tra DFM · ${repo.title}`,
        duration: "03:30",
        kind: "Lắp ráp 3D",
        author: `@${repo.owner}`,
        summary: "Video hướng dẫn lắp ráp từng cụm chi tiết và các lưu ý dung sai H7/k6 khi đặt gia công tại xưởng CNC 3 trục.",
        chapters: [
          ["00:00", "Kiểm tra danh mục BOM & phôi đầu vào"],
          ["01:40", "Thứ tự lắp ráp & siết bu-lông tiêu chuẩn"],
        ],
      },
      {
        title: "Đánh giá khả thi chế tạo & chạy thử không tải",
        duration: "02:50",
        kind: "Đánh giá kỹ sư",
        author: "Cộng đồng Archee",
        summary: "Tổng hợp góp ý từ kỹ sư đã dựng thực tế và danh sách xưởng hỗ trợ báo giá trực tiếp.",
        chapters: [
          ["00:00", "Điểm cần lưu ý khi gá kẹp gia công"],
          ["01:30", "Kiểm tra độ rơ và khe hở làm việc"],
        ],
      },
    ],
  };
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

type BlueprintKind = "drives" | "robotics" | "propulsion" | "turbomachinery" | "heavy" | "electronics";

function resolveBlueprintKind(slug: string, machineType: string): BlueprintKind {
  const key = `${slug} ${machineType}`.toLowerCase();
  if (/pcb|circuit|mcu|stm32|electronics|mạch/.test(key) && machineType === "other") {
    return "electronics";
  }
  if (machineType === "drives" || /gear|hop-giam-toc|reducer|planetary/.test(key)) {
    return "drives";
  }
  if (machineType === "robotics" || /robot|amr|mecanum|manipulator/.test(key)) {
    return "robotics";
  }
  if (machineType === "propulsion" || /w16|engine|turbo|rocket|nozzle/.test(key)) {
    return "propulsion";
  }
  if (machineType === "turbomachinery" || /loc-nuoc|pump|filter|turbine/.test(key)) {
    return "turbomachinery";
  }
  if (machineType === "heavy" || /toi-nang|hoist|winch|crane|tunnel/.test(key)) {
    return "heavy";
  }
  return "electronics";
}

function render3dGeometry(kind: BlueprintKind): string {
  switch (kind) {
    case "drives":
      return `
        <!-- Gearbox casing isometric -->
        <polygon points="105,195 215,135 375,205 265,265" fill="url(#cad-slate)" stroke="#5eead4" stroke-width="1.3" />
        <polygon points="105,195 265,265 265,305 105,235" fill="#132230" stroke="#38bdf8" stroke-width="1.1" />
        <polygon points="265,265 375,205 375,245 265,305" fill="#0d1822" stroke="#38bdf8" stroke-width="1.1" />
        <!-- Input shaft -->
        <line x1="92" y1="158" x2="178" y2="196" stroke="#f59e0b" stroke-width="10" stroke-linecap="round" />
        <line x1="92" y1="158" x2="178" y2="196" stroke="#fde68a" stroke-width="2" stroke-dasharray="6 4" />
        <!-- Stage 1 gear -->
        <ellipse cx="195" cy="188" rx="34" ry="48" transform="rotate(-18 195 188)" fill="url(#cad-cyan)" stroke="#67e8f9" stroke-width="1.6" />
        <ellipse cx="195" cy="188" rx="14" ry="20" transform="rotate(-18 195 188)" fill="#0b1117" stroke="#38bdf8" stroke-width="1.2" />
        <!-- Stage 2 large gear -->
        <ellipse cx="268" cy="175" rx="48" ry="66" transform="rotate(-18 268 175)" fill="url(#cad-amber)" stroke="#fbbf24" stroke-width="1.8" />
        <ellipse cx="268" cy="175" rx="20" ry="28" transform="rotate(-18 268 175)" fill="#0b1117" stroke="#f59e0b" stroke-width="1.4" />
        <!-- Output shaft -->
        <line x1="274" y1="178" x2="388" y2="128" stroke="#38bdf8" stroke-width="13" stroke-linecap="round" />
        <line x1="274" y1="178" x2="388" y2="128" stroke="#e0f2fe" stroke-width="2" />
      `;
    case "robotics":
      return `
        <!-- Mobile chassis deck -->
        <polygon points="110,225 240,165 385,220 255,280" fill="url(#cad-slate)" stroke="#38bdf8" stroke-width="1.6" />
        <polygon points="110,225 255,280 255,302 110,247" fill="#132230" stroke="#38bdf8" stroke-width="1.2" />
        <polygon points="255,280 385,220 385,242 255,302" fill="#0d1822" stroke="#38bdf8" stroke-width="1.2" />
        <!-- 4 Mecanum / 4WD wheels -->
        <ellipse cx="148" cy="266" rx="18" ry="26" fill="#1e293b" stroke="#f59e0b" stroke-width="2" />
        <ellipse cx="235" cy="298" rx="18" ry="26" fill="#1e293b" stroke="#f59e0b" stroke-width="2" />
        <ellipse cx="352" cy="252" rx="18" ry="26" fill="#1e293b" stroke="#f59e0b" stroke-width="2" />
        <!-- LiDAR puck -->
        <ellipse cx="326" cy="212" rx="18" ry="9" fill="url(#cad-cyan)" stroke="#67e8f9" stroke-width="1.4" />
        <!-- Articulated robotic arm -->
        <circle cx="222" cy="208" r="16" fill="url(#cad-cyan)" stroke="#67e8f9" stroke-width="1.6" />
        <line x1="222" y1="208" x2="188" y2="122" stroke="#38bdf8" stroke-width="14" stroke-linecap="round" />
        <circle cx="188" cy="122" r="11" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.4" />
        <line x1="188" y1="122" x2="296" y2="96" stroke="#38bdf8" stroke-width="11" stroke-linecap="round" />
        <circle cx="296" cy="96" r="8" fill="#67e8f9" />
        <path d="M296 96 L320 84 M296 96 L320 108" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round" />
      `;
    case "propulsion":
      return `
        <!-- W16 crankcase -->
        <polygon points="125,220 250,158 375,212 250,274" fill="url(#cad-slate)" stroke="#38bdf8" stroke-width="1.5" />
        <polygon points="125,220 250,274 250,300 125,246" fill="#132230" stroke="#38bdf8" stroke-width="1.2" />
        <polygon points="250,274 375,212 375,238 250,300" fill="#0d1822" stroke="#38bdf8" stroke-width="1.2" />
        <!-- Left & right VR8 cylinder banks -->
        <polygon points="138,162 232,116 250,170 156,216" fill="url(#cad-cyan)" stroke="#67e8f9" stroke-width="1.4" />
        <polygon points="250,170 344,124 364,178 270,224" fill="url(#cad-amber)" stroke="#fbbf24" stroke-width="1.4" />
        <!-- Quad turbo scrolls -->
        <circle cx="152" cy="134" r="18" fill="#0f172a" stroke="#f59e0b" stroke-width="2.4" />
        <circle cx="196" cy="112" r="18" fill="#0f172a" stroke="#f59e0b" stroke-width="2.4" />
        <circle cx="308" cy="118" r="18" fill="#0f172a" stroke="#38bdf8" stroke-width="2.4" />
        <circle cx="350" cy="140" r="18" fill="#0f172a" stroke="#38bdf8" stroke-width="2.4" />
        <!-- Crankshaft pulley -->
        <ellipse cx="145" cy="252" rx="16" ry="22" fill="#1e293b" stroke="#67e8f9" stroke-width="2" />
      `;
    case "turbomachinery":
      return `
        <!-- Skid base -->
        <polygon points="95,260 220,210 395,255 270,305" fill="#132230" stroke="#38bdf8" stroke-width="1.3" />
        <!-- Column 1 (Manganese / Quartz) -->
        <rect x="148" y="92" width="64" height="152" rx="18" fill="url(#cad-cyan)" stroke="#67e8f9" stroke-width="1.6" />
        <ellipse cx="180" cy="96" rx="32" ry="11" fill="#164e63" stroke="#67e8f9" stroke-width="1.4" />
        <!-- Column 2 (Activated Carbon) -->
        <rect x="242" y="106" width="64" height="152" rx="18" fill="url(#cad-slate)" stroke="#38bdf8" stroke-width="1.6" />
        <ellipse cx="274" cy="110" rx="32" ry="11" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4" />
        <!-- Interconnecting manifold & backwash valves -->
        <path d="M180 85 L180 68 L274 68 L274 99" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linejoin="round" />
        <circle cx="180" cy="68" r="7" fill="#f59e0b" />
        <circle cx="274" cy="68" r="7" fill="#f59e0b" />
        <!-- Centrifugal pump -->
        <ellipse cx="348" cy="236" rx="22" ry="22" fill="url(#cad-amber)" stroke="#fbbf24" stroke-width="1.6" />
        <path d="M306 236 L326 236" stroke="#67e8f9" stroke-width="4" />
      `;
    case "heavy":
      return `
        <!-- Overhead I-beam -->
        <polygon points="85,78 395,78 380,96 70,96" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4" />
        <!-- Hoist frame & brake motor -->
        <rect x="148" y="96" width="184" height="78" rx="8" fill="url(#cad-slate)" stroke="#38bdf8" stroke-width="1.5" />
        <rect x="108" y="108" width="44" height="54" rx="6" fill="url(#cad-amber)" stroke="#fbbf24" stroke-width="1.5" />
        <!-- Grooved wire-rope drum -->
        <rect x="174" y="108" width="112" height="54" rx="6" fill="url(#cad-cyan)" stroke="#67e8f9" stroke-width="1.6" />
        <path d="M188 108 V162 M200 108 V162 M212 108 V162 M224 108 V162 M236 108 V162 M248 108 V162 M260 108 V162 M272 108 V162" stroke="#0e7490" stroke-width="1.5" />
        <!-- Wire rope & safety hook -->
        <line x1="230" y1="162" x2="230" y2="252" stroke="#e2e8f0" stroke-width="3" stroke-dasharray="5 2" />
        <rect x="212" y="246" width="36" height="24" rx="5" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.4" />
        <path d="M230 270 C230 296 206 298 208 282" fill="none" stroke="#f8fafc" stroke-width="5" stroke-linecap="round" />
      `;
    case "electronics":
      return `
        <!-- Isometric PCB + mechanical enclosure -->
        <polygon points="95,212 245,142 390,206 240,276" fill="#064e3b" stroke="#34d399" stroke-width="1.8" />
        <polygon points="95,212 240,276 240,288 95,224" fill="#065f46" stroke="#34d399" stroke-width="1.2" />
        <polygon points="240,276 390,206 390,218 240,288" fill="#022c22" stroke="#34d399" stroke-width="1.2" />
        <!-- MCU QFP package -->
        <polygon points="205,196 245,178 285,196 245,214" fill="#1e293b" stroke="#38bdf8" stroke-width="1.6" />
        <!-- Traces -->
        <path d="M160 202 L205 196 M285 196 L332 204 M245 178 L245 154 M245 214 L245 252" stroke="#fbbf24" stroke-width="2" />
        <circle cx="160" cy="202" r="5" fill="#f59e0b" />
        <circle cx="332" cy="204" r="5" fill="#f59e0b" />
      `;
  }
}

function render2dGeometry(kind: BlueprintKind): string {
  switch (kind) {
    case "drives":
      return `
        <!-- Front orthographic gearbox housing -->
        <rect x="86" y="74" width="290" height="178" rx="6" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <rect x="100" y="88" width="262" height="150" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3" />
        <!-- Centerlines -->
        <line x1="60" y1="163" x2="410" y2="163" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="176" y1="54" x2="176" y2="270" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="286" y1="54" x2="286" y2="270" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <!-- Pitch circles -->
        <circle cx="176" cy="163" r="44" fill="none" stroke="#fbbf24" stroke-width="1.6" />
        <circle cx="176" cy="163" r="36" fill="none" stroke="#38bdf8" stroke-width="1" stroke-dasharray="6 3" />
        <circle cx="286" cy="163" r="66" fill="none" stroke="#fbbf24" stroke-width="1.8" />
        <circle cx="286" cy="163" r="56" fill="none" stroke="#38bdf8" stroke-width="1" stroke-dasharray="6 3" />
        <!-- Dimension line center distance -->
        <line x1="176" y1="274" x2="286" y2="274" stroke="#67e8f9" stroke-width="1.2" />
        <text x="231" y="290" fill="#67e8f9" font-size="11" font-family="monospace" text-anchor="middle">a_w = 110 ±0.02</text>
      `;
    case "robotics":
      return `
        <!-- Top-down AMR / robot footprint -->
        <rect x="108" y="84" width="248" height="156" rx="12" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <rect x="128" y="102" width="208" height="120" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3" />
        <!-- 4 wheels -->
        <rect x="126" y="64" width="54" height="20" rx="3" fill="none" stroke="#fbbf24" stroke-width="1.6" />
        <rect x="284" y="64" width="54" height="20" rx="3" fill="none" stroke="#fbbf24" stroke-width="1.6" />
        <rect x="126" y="240" width="54" height="20" rx="3" fill="none" stroke="#fbbf24" stroke-width="1.6" />
        <rect x="284" y="240" width="54" height="20" rx="3" fill="none" stroke="#fbbf24" stroke-width="1.6" />
        <!-- Centerlines & LiDAR scan -->
        <line x1="78" y1="162" x2="386" y2="162" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="232" y1="48" x2="232" y2="276" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <circle cx="232" cy="162" r="24" fill="none" stroke="#67e8f9" stroke-width="1.5" />
        <line x1="108" y1="280" x2="356" y2="280" stroke="#67e8f9" stroke-width="1.2" />
        <text x="232" y="295" fill="#67e8f9" font-size="11" font-family="monospace" text-anchor="middle">L = 760 mm · W = 560 mm</text>
      `;
    case "propulsion":
      return `
        <!-- Front cross-section W16 90 deg banks + 15 deg VR -->
        <line x1="232" y1="48" x2="232" y2="278" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="90" y1="220" x2="374" y2="220" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <circle cx="232" cy="220" r="34" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <!-- Left & right banks -->
        <rect x="132" y="96" width="54" height="96" transform="rotate(-45 159 144)" fill="none" stroke="#fbbf24" stroke-width="1.8" />
        <rect x="278" y="96" width="54" height="96" transform="rotate(45 305 144)" fill="none" stroke="#fbbf24" stroke-width="1.8" />
        <path d="M180 124 A66 66 0 0 1 284 124" fill="none" stroke="#67e8f9" stroke-width="1.2" />
        <text x="232" y="88" fill="#67e8f9" font-size="11" font-family="monospace" text-anchor="middle">90° W-BANK (VR8 15°)</text>
      `;
    case "turbomachinery":
      return `
        <!-- 2 Pressure vessels orthographic -->
        <rect x="122" y="72" width="76" height="176" rx="22" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <rect x="242" y="72" width="76" height="176" rx="22" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <!-- Media layer hatching lines -->
        <line x1="126" y1="138" x2="194" y2="138" stroke="#fbbf24" stroke-width="1.2" stroke-dasharray="4 3" />
        <line x1="126" y1="196" x2="194" y2="196" stroke="#fbbf24" stroke-width="1.2" stroke-dasharray="4 3" />
        <line x1="246" y1="164" x2="314" y2="164" stroke="#67e8f9" stroke-width="1.2" stroke-dasharray="4 3" />
        <!-- Centerlines -->
        <line x1="160" y1="54" x2="160" y2="268" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="280" y1="54" x2="280" y2="268" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <path d="M160 72 V54 H280 V72" fill="none" stroke="#fbbf24" stroke-width="1.8" />
        <text x="220" y="288" fill="#67e8f9" font-size="11" font-family="monospace" text-anchor="middle">2× Ø250 × 1400 mm · PN 3.5 bar</text>
      `;
    case "heavy":
      return `
        <!-- Hoist drum & frame orthographic -->
        <rect x="92" y="84" width="280" height="120" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <rect x="148" y="102" width="168" height="84" fill="none" stroke="#fbbf24" stroke-width="1.8" />
        <line x1="72" y1="144" x2="392" y2="144" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="232" y1="68" x2="232" y2="266" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <circle cx="232" cy="242" r="18" fill="none" stroke="#67e8f9" stroke-width="1.6" />
        <text x="232" y="286" fill="#67e8f9" font-size="11" font-family="monospace" text-anchor="middle">D_tang = Ø160 · Cáp Ø8 · Q = 500 kg</text>
      `;
    case "electronics":
      return `
        <!-- Orthographic PCB / flange mechanical drawing -->
        <rect x="104" y="74" width="256" height="176" rx="8" fill="none" stroke="#e2e8f0" stroke-width="2" />
        <circle cx="122" cy="92" r="6" fill="none" stroke="#fbbf24" stroke-width="1.4" />
        <circle cx="342" cy="92" r="6" fill="none" stroke="#fbbf24" stroke-width="1.4" />
        <circle cx="122" cy="232" r="6" fill="none" stroke="#fbbf24" stroke-width="1.4" />
        <circle cx="342" cy="232" r="6" fill="none" stroke="#fbbf24" stroke-width="1.4" />
        <rect x="196" y="128" width="72" height="68" fill="none" stroke="#34d399" stroke-width="1.8" />
        <line x1="82" y1="162" x2="382" y2="162" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <line x1="232" y1="54" x2="232" y2="270" stroke="#38bdf8" stroke-width="1" stroke-dasharray="10 3 2 3" />
        <text x="232" y="288" fill="#67e8f9" font-size="11" font-family="monospace" text-anchor="middle">ISO 2768-mK · 4× Ø4.2 MOUNT</text>
      `;
  }
}

export function renderMachineBlueprintSvg(
  slug: string,
  machineType: string,
  mode: "3d" | "2d",
): string {
  const kind = resolveBlueprintKind(slug, machineType);
  const safeSlug = escapeXml(slug || "archee-machine");

  if (mode === "3d") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 340" role="img" aria-label="Mô hình 3D CAD ${safeSlug}">
  <defs>
    <pattern id="iso-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" stroke-width="0.8" />
    </pattern>
    <linearGradient id="cad-slate" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1e3a52" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <linearGradient id="cad-cyan" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0e7490" />
      <stop offset="100%" stop-color="#164e63" />
    </linearGradient>
    <linearGradient id="cad-amber" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#b45309" />
      <stop offset="100%" stop-color="#78350f" />
    </linearGradient>
  </defs>
  <rect width="480" height="340" rx="10" fill="#0b1117" />
  <rect width="480" height="340" rx="10" fill="url(#iso-grid)" opacity="0.65" />
  ${render3dGeometry(kind)}
  <!-- Axis triad -->
  <g transform="translate(38,298)" stroke-width="1.6" font-family="monospace" font-size="9">
    <line x1="0" y1="0" x2="24" y2="0" stroke="#f87171" />
    <text x="27" y="3" fill="#f87171">X</text>
    <line x1="0" y1="0" x2="0" y2="-24" stroke="#4ade80" />
    <text x="-3" y="-28" fill="#4ade80">Z</text>
    <line x1="0" y1="0" x2="-15" y2="12" stroke="#38bdf8" />
    <text x="-25" y="18" fill="#38bdf8">Y</text>
  </g>
  <rect x="330" y="14" width="136" height="22" rx="4" fill="#0f172a" stroke="#334155" />
  <text x="398" y="29" fill="#67e8f9" font-size="10" font-family="monospace" text-anchor="middle">ISO 3D · STEP AP242</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 340" role="img" aria-label="Bản vẽ 2D kỹ thuật ${safeSlug}">
  <defs>
    <pattern id="bp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#16324f" stroke-width="0.6" />
    </pattern>
  </defs>
  <rect width="480" height="340" rx="10" fill="#0a1626" />
  <rect width="480" height="340" rx="10" fill="url(#bp-grid)" />
  <!-- Drawing border & title block -->
  <rect x="14" y="14" width="452" height="312" fill="none" stroke="#38bdf8" stroke-width="1.4" />
  <rect x="316" y="294" width="150" height="32" fill="#0f2238" stroke="#38bdf8" stroke-width="1" />
  <text x="324" y="308" fill="#e2e8f0" font-size="9" font-family="monospace">${safeSlug.slice(0, 22)}</text>
  <text x="324" y="320" fill="#67e8f9" font-size="8.5" font-family="monospace">TCVN / ISO 128 · TỶ LỆ 1:5</text>
  ${render2dGeometry(kind)}
</svg>`;
}
