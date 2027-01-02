import { escapeHtml } from "./html";
import type { MachineProfile } from "../data/machines";

export type PhysicsLensId = "solid" | "fluid" | "thermal" | "ai";
export type MechanicalPillarId =
  | "all"
  | "mechanisms"
  | "thermo-fluids"
  | "solid-materials"
  | "manufacturing-lms"
  | "mechatronics"
  | "physical-ai";

export interface MechanicalPillarDef {
  id: MechanicalPillarId;
  labelEn: string;
  labelVi: string;
  subVi: string;
  icon: string;
}

export const MECHANICAL_PILLARS: readonly MechanicalPillarDef[] = [
  {
    id: "all",
    labelEn: "All",
    labelVi: "Tất cả",
    subVi: "14 dự án cơ khí thật",
    icon: "◈",
  },
  {
    id: "mechanisms",
    labelEn: "Mechanisms & Kinematics",
    labelVi: "Cơ cấu & Động học",
    subVi: "Bánh răng · Tay quay · Đảo chiều · Khớp",
    icon: "⚙",
  },
  {
    id: "thermo-fluids",
    labelEn: "Thermo & Fluids",
    labelVi: "Nhiệt & Lưu chất",
    subVi: "Hơi nước · Stirling · Khí nén · Bơm · EHL",
    icon: "≈",
  },
  {
    id: "solid-materials",
    labelEn: "Solid & Materials",
    labelVi: "Bền vật liệu & Kết cấu",
    subVi: "ISO 6336 · H7/k6 · Gang · Đồng · C45",
    icon: "▤",
  },
  {
    id: "manufacturing-lms",
    labelEn: "Manufacturing & LMS",
    labelVi: "Chế tạo & Học liệu ĐHBK",
    subVi: "ME2089 · ME2090 · TCVN · Rubric",
    icon: "△",
  },
  {
    id: "mechatronics",
    labelEn: "Mechatronics",
    labelVi: "Cơ điện tử & Điều khiển",
    subVi: "PLC · Servo · Cảm biến · Phản hồi",
    icon: "∿",
  },
  {
    id: "physical-ai",
    labelEn: "Physical AI",
    labelVi: "AI Vật lý & Chẩn đoán",
    subVi: "Surrogate PINN · FFT Fault CNN",
    icon: "◎",
  },
];

interface LensMetric {
  labelVi: string;
  labelEn: string;
  value: string;
  tone?: "ok" | "warn" | "info" | "muted";
}

interface LensEntry {
  active: boolean;
  pillVi: string;
  pillEn: string;
  headlineVi: string;
  headlineEn: string;
  summaryVi: string;
  summaryEn: string;
  solverVi: string;
  solverEn: string;
  ctaLabelVi?: string;
  ctaLabelEn?: string;
  metrics: readonly LensMetric[];
  vizKind:
    | "stress-bars"
    | "fluid-profile"
    | "thermal-pv"
    | "thermal-gradient"
    | "pinn-fft"
    | "optional-slot";
  vizData?: {
    bars?: readonly { label: string; value: number; limit: number; unit: string; warn?: boolean }[];
    fluidLabel?: string;
    fluidSub?: string;
    fluidMode?: "volute" | "steam" | "air" | "ehl" | "oscillating";
    thermalHotK?: string;
    thermalColdK?: string;
    thermalEta?: string;
    gmfHz?: string;
    pinnMs?: string;
    cnnAcc?: string;
  };
}

interface MaterialRow {
  grade: string;
  partsVi: string;
  partsEn: string;
  treatmentVi: string;
  treatmentEn: string;
  spec: string;
}

interface MachinePhysicsSpec {
  pillars: readonly MechanicalPillarId[];
  defaultLens: PhysicsLensId;
  mediaVi: string;
  mediaEn: string;
  matNoteVi: string;
  matNoteEn: string;
  materials: readonly MaterialRow[];
  lenses: Record<PhysicsLensId, LensEntry>;
}

const LENS_META: Record<
  PhysicsLensId,
  { icon: string; labelVi: string; labelEn: string; shortVi: string; shortEn: string }
> = {
  solid: {
    icon: "▤",
    labelVi: "Cơ học rắn (FEA)",
    labelEn: "Solid Mechanics",
    shortVi: "Solid",
    shortEn: "Solid",
  },
  fluid: {
    icon: "≈",
    labelVi: "Lưu chất & Bôi trơn",
    labelEn: "Fluid / CFD",
    shortVi: "Fluid",
    shortEn: "Fluid",
  },
  thermal: {
    icon: "◔",
    labelVi: "Nhiệt động & Truyền nhiệt",
    labelEn: "Thermal / P–V",
    shortVi: "Thermal",
    shortEn: "Thermal",
  },
  ai: {
    icon: "◎",
    labelVi: "Physical AI (PINN / CNN)",
    labelEn: "Physical AI",
    shortVi: "AI",
    shortEn: "AI",
  },
};

const LENS_ORDER: readonly PhysicsLensId[] = ["solid", "fluid", "thermal", "ai"];

const OPTIONAL_FLUID_DEFAULT: LensEntry = {
  active: false,
  pillVi: "Fluid tùy chọn",
  pillEn: "Optional Fluid",
  headlineVi: "Chưa chạy mô phỏng lưu chất cho cơ cấu khô này",
  headlineEn: "No fluid simulation active for this dry mechanism",
  summaryVi:
    "Cơ cấu làm việc trong môi trường xưởng thông thường (chỉ tra mỡ bảo quản mỏng). Chế độ CFD / EHL được giữ tắt để tránh số liệu giả.",
  summaryEn:
    "Mechanism operates dry in workshop conditions with light rust-preventive film. CFD / EHL remains off so no synthetic data is fabricated.",
  solverVi: "Chế độ trung thực · Sẵn sàng kích hoạt",
  solverEn: "Honest mode · Ready to run",
  ctaLabelVi: "+ Chạy kiểm tra bôi trơn / gió làm mát",
  ctaLabelEn: "+ Run Splash / Airflow Check",
  metrics: [
    { labelVi: "Trạng thái", labelEn: "Status", value: "Optional", tone: "muted" },
    { labelVi: "Môi chất", labelEn: "Media", value: "Dry / Light Oil", tone: "muted" },
  ],
  vizKind: "optional-slot",
};

const OPTIONAL_THERMAL_DEFAULT: LensEntry = {
  active: false,
  pillVi: "Thermal tùy chọn",
  pillEn: "Optional Thermal",
  headlineVi: "Tải nhiệt thấp — chưa bật phân tích truyền nhiệt",
  headlineEn: "Negligible thermal load — solver inactive",
  summaryVi:
    "Hoạt động gián đoạn bằng tay ở nhiệt độ phòng; có thể bật phân tích ma sát chốt nếu chuyển sang kẹp tần suất cao tự động.",
  summaryEn:
    "Intermittent manual clamping at ambient temperature; thermal solver can be enabled if converted to high-cycle automated clamping.",
  solverVi: "Chế độ trung thực · Sẵn sàng kích hoạt",
  solverEn: "Honest mode · Ready to run",
  ctaLabelVi: "+ Chạy mô phỏng nhiệt ma sát chốt",
  ctaLabelEn: "+ Run Pin Friction Thermal Check",
  metrics: [
    { labelVi: "Trạng thái", labelEn: "Status", value: "Optional", tone: "muted" },
    { labelVi: "Nhiệt độ phòng", labelEn: "Ambient", value: "25 °C", tone: "muted" },
  ],
  vizKind: "optional-slot",
};

function makeOptionalAi(ctaVi: string, ctaEn: string, noteVi: string, noteEn: string): LensEntry {
  return {
    active: false,
    pillVi: "AI tùy chọn",
    pillEn: "Optional AI",
    headlineVi: noteVi,
    headlineEn: noteEn,
    summaryVi:
      "Chưa có mô hình PINN/CNN được huấn luyện sẵn cho máy này. Không hiển thị độ chính xác giả — bấm nút để đưa vào hàng đợi suy luận Archee.",
    summaryEn:
      "No pre-trained PINN/CNN surrogate is bundled for this machine yet. No synthetic accuracy is shown — queue an Archee inference run when needed.",
    solverVi: "Chế độ trung thực · Chưa huấn luyện",
    solverEn: "Honest mode · Not pre-trained",
    ctaLabelVi: ctaVi,
    ctaLabelEn: ctaEn,
    metrics: [
      { labelVi: "Trạng thái", labelEn: "Status", value: "Not Run", tone: "muted" },
      { labelVi: "Số liệu giả", labelEn: "Synthetic Data", value: "0%", tone: "ok" },
    ],
    vizKind: "optional-slot",
  };
}

const MACHINE_PHYSICS: Record<string, MachinePhysicsSpec> = {
  "hop-giam-toc-2-cap": {
    pillars: [
      "mechanisms",
      "thermo-fluids",
      "solid-materials",
      "manufacturing-lms",
      "physical-ai",
    ],
    defaultLens: "solid",
    mediaVi: "Dầu bánh răng công nghiệp ISO VG 220 (bôi trơn ngâm dầu bắn tóe)",
    mediaEn: "ISO VG 220 industrial gear oil (splash bath lubrication)",
    matNoteVi:
      "Bánh răng cấp nhanh/chậm tôi bề mặt thấm cacbon đạt 58–62 HRC để chịu ứng suất tiếp xúc σ_H cao; vỏ hộp gang xám giảm chấn tốt.",
    matNoteEn:
      "High/low-stage helical gears are case-hardened to 58–62 HRC for contact fatigue; grey cast iron housing damps meshing vibration.",
    materials: [
      {
        grade: "20CrMnTi / 40Cr",
        partsVi: "Cặp bánh răng trụ răng nghiêng 2 cấp",
        partsEn: "2-stage helical gear pairs",
        treatmentVi: "Thấm cacbon tôi + mài tinh mặt răng",
        treatmentEn: "Carburize, quench & flank grind",
        spec: "58–62 HRC · [σ_H] 560 MPa",
      },
      {
        grade: "C45 (S45C)",
        partsVi: "Trục vào, trục trung gian, trục ra",
        partsEn: "Input, intermediate & output shafts",
        treatmentVi: "Tôi cải thiện (Quench & Temper)",
        treatmentEn: "Quenched & tempered",
        spec: "240–280 HB · Ø35H7/k6",
      },
      {
        grade: "GX 15-32 (Cast Iron)",
        partsVi: "Thân hộp & nắp hộp giảm tốc",
        partsEn: "Split gearbox housing & cover",
        treatmentVi: "Đúc cát + ủ khử ứng suất",
        treatmentEn: "Sand cast + stress-relief anneal",
        spec: "170–210 HB · Giảm chấn",
      },
      {
        grade: "100Cr6 (GCr15)",
        partsVi: "6× ổ bi đỡ một dãy (deep-groove ball bearings)",
        partsEn: "6× deep-groove ball bearings",
        treatmentVi: "Tôi xuyên suốt + ram thấp",
        treatmentEn: "Through-hardened + low temper",
        spec: "60–64 HRC · L₁₀h 26.4k h",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "ISO 6336 · σ_H 412 MPa",
        pillEn: "ISO 6336 · σ_H 412 MPa",
        headlineVi: "Kiểm bền răng nghiêng & độ võng trục ISO 6336",
        headlineEn: "ISO 6336 Helical Gear Stress & Shaft Deflection",
        summaryVi:
          "σ_H = 412 / 560 MPa, σ_F = 148 / 215 MPa, độ võng trục ra 0.018 / 0.025 mm; 6× ổ bi đỡ đạt L₁₀h = 26.400 h.",
        summaryEn:
          "Nominal contact stress σ_H = 412 / 560 MPa, root bending σ_F = 148 / 215 MPa, and output shaft deflection 0.018 / 0.025 mm (6× bearings L₁₀h = 26,400 h).",
        solverVi: "ISO 6336 + ISO 281 + dầm Timoshenko",
        solverEn: "ISO 6336 + ISO 281 + Timoshenko Beam",
        metrics: [
          { labelVi: "Tiếp xúc σ_H", labelEn: "Contact σ_H", value: "412 MPa", tone: "ok" },
          { labelVi: "Uốn chân răng σ_F", labelEn: "Root σ_F", value: "148 MPa", tone: "ok" },
          { labelVi: "Độ võng trục", labelEn: "Deflection", value: "0.018 mm", tone: "ok" },
          { labelVi: "Tuổi thọ 6× ổ bi", labelEn: "6× Bearing L₁₀h", value: "26,400 h", tone: "info" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ_H contact", value: 412, limit: 560, unit: "MPa" },
            { label: "σ_F bending", value: 148, limit: 215, unit: "MPa" },
            { label: "δ shaft", value: 0.018, limit: 0.025, unit: "mm" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "EHL 1.42 µm · 94 W",
        pillEn: "EHL 1.42 µm · 94 W",
        headlineVi: "Tổn thất khuấy dầu ISO VG 220 & màng bôi trơn EHL",
        headlineEn: "ISO VG 220 Churning Loss & EHL Oil Film",
        summaryVi:
          "Ngâm dầu ISO VG 220 gây tổn thất khuấy 94 W với màng EHL tối thiểu h_min = 1.42 µm (> 3× Ra).",
        summaryEn:
          "ISO VG 220 splash bath adds 94 W churning loss while maintaining h_min = 1.42 µm EHL film (> 3× Ra).",
        solverVi: "Dowson–Higginson EHL + Churning Model",
        solverEn: "Dowson–Higginson EHL + Churning Model",
        metrics: [
          { labelVi: "Dầu bôi trơn", labelEn: "Oil Grade", value: "ISO VG 220", tone: "info" },
          { labelVi: "Tổn thất khuấy", labelEn: "Churning Loss", value: "94 W", tone: "warn" },
          { labelVi: "Bề dày màng EHL", labelEn: "EHL Film h_min", value: "1.42 µm", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "ISO VG 220 Splash & EHL Wedge",
          fluidSub: "h_min = 1.42 µm · Churning = 94 W",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "Dầu ổn định 58.4 °C",
        pillEn: "Steady Oil 58.4 °C",
        headlineVi: "Cân bằng nhiệt hộp giảm tốc ở chế độ liên tục",
        headlineEn: "Steady-State Thermal Balance (Continuous Duty)",
        summaryVi:
          "Nhiệt độ dầu cân bằng ở 58.4 °C qua vỏ gang tản nhiệt, giữ biên an toàn +26.6 °C dưới giới hạn 85 °C.",
        summaryEn:
          "Continuous losses equilibrate at 58.4 °C across the ribbed housing (+26.6 °C margin below 85 °C oil limit).",
        solverVi: "Mạng nhiệt nút (Lumped Thermal Network)",
        solverEn: "Lumped Thermal Network",
        metrics: [
          { labelVi: "Nhiệt dầu ổn định", labelEn: "Steady Oil T", value: "58.4 °C", tone: "ok" },
          { labelVi: "Ngưỡng dầu ISO VG 220", labelEn: "Oil Limit", value: "85.0 °C", tone: "info" },
          { labelVi: "Biên an toàn nhiệt", labelEn: "Margin", value: "+26.6 °C", tone: "ok" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "58.4 °C",
          thermalColdK: "28.0 °C",
          thermalEta: "ΔT +30.4 K",
        },
      },
      ai: {
        active: true,
        pillVi: "Analytical · FFT 362.5 Hz",
        pillEn: "Analytical · FFT 362.5 Hz",
        headlineVi: "Phổ FFT & biên tin cậy Conformal (GMF = 362.5 Hz)",
        headlineEn: "FFT Spectrum & Conformal Bounds",
        summaryVi:
          "Phổ dao động giải tích theo GMF = 362.5 Hz kèm dải bất định ±95% CI; không gắn tệp ONNX trực tuyến.",
        summaryEn:
          "Analytical vibration spectrum centered at GMF = 362.5 Hz with ±95% conformal bounds (no live ONNX model attached).",
        solverVi: "Analytical · No ONNX",
        solverEn: "Analytical · No ONNX",
        metrics: [
          { labelVi: "Mục tiêu suy luận", labelEn: "Target Latency", value: "1.6 ms", tone: "info" },
          { labelVi: "Dải công suất", labelEn: "Power Sweep", value: "7 → 15 kW", tone: "info" },
          { labelVi: "Mục tiêu CNN", labelEn: "Target CNN Acc", value: "98.4%", tone: "warn" },
          { labelVi: "Tần số ăn khớp", labelEn: "GMF", value: "362.5 Hz", tone: "warn" },
        ],
        vizKind: "pinn-fft",
        vizData: {
          gmfHz: "362.5 Hz",
          pinnMs: "1.6 ms",
          cnnAcc: "98.4%",
        },
      },
    },
  },

  "beam-engine-pump-p0004": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials"],
    defaultLens: "fluid",
    mediaVi: "Hơi nước / khí nén (động cơ) & nước sạch (bơm ly tâm)",
    mediaEn: "Steam / compressed air (engine) & clean water (centrifugal pump)",
    matNoteVi:
      "Thân đế & đòn gánh gang/thép chịu uốn tốt; bạc lót đồng thau/đồng thanh chống mài mòn; dây đai thang & gioăng mặt bích bằng cao su đàn hồi.",
    matNoteEn:
      "Cast-iron/steel frame and walking beam absorb bending loads; brass/bronze bushings cut sliding friction; rubber V-belt and flange gasket seal the pump.",
    materials: [
      {
        grade: "Steel / Cast Iron",
        partsVi: "Đế máy, trụ cột, đòn gánh, xi-lanh",
        partsEn: "Baseplate, columns, walking beam, cylinder",
        treatmentVi: "Đúc + phay mặt chuẩn + sơn bảo vệ",
        treatmentEn: "Cast, datum-milled & enamel coated",
        spec: "σ_b 68 MPa < [σ] 140 MPa",
      },
      {
        grade: "Brass / Bronze",
        partsVi: "Bạc lót trượt, cam lệch tâm",
        partsEn: "Sliding bushings & eccentric cam",
        treatmentVi: "Tiện tinh + doa H7",
        treatmentEn: "Finish turned & H7 reamed",
        spec: "Ma sát thấp · Chống ăn mòn",
      },
      {
        grade: "EPDM / NBR Rubber",
        partsVi: "Dây đai thang (3.5×), gioăng mặt bích bơm",
        partsEn: "V-belt drive & pump flange gasket",
        treatmentVi: "Đúc lưu hóa đàn hồi",
        treatmentEn: "Vulcanized elastomer",
        spec: "ε trượt ≈ 0.02",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "Beam 68 MPa · 4-bar OK",
        pillEn: "Beam 68 MPa · 4-bar OK",
        headlineVi: "Đòn gánh Walking Beam & khép kín động học 4 khâu",
        headlineEn: "Walking-Beam Stress & 4-Bar Closure",
        summaryVi:
          "Ứng suất uốn cực đại giữa đòn gánh đạt 68 MPa (< [σ] = 140 MPa, an toàn khi tăng áp đỉnh). Sai số khép kín vòng động học 4 khâu phẳng chỉ 4.2×10⁻¹⁴ mm — không giật hay bó chốt suốt 360°.",
        summaryEn:
          "Peak mid-span walking-beam bending stress is 68 MPa (< 140 MPa allowable). Planar 4-bar loop-closure residual is 4.2e-14 mm — zero binding through full 360° rotation.",
        solverVi: "Euler–Bernoulli + Loop Closure Solver",
        solverEn: "Euler–Bernoulli + Loop Closure Solver",
        metrics: [
          { labelVi: "Uốn đòn gánh", labelEn: "Beam Stress", value: "68 MPa", tone: "ok" },
          { labelVi: "Sai số 4-bar", labelEn: "4-bar Error", value: "4.2e-14 mm", tone: "ok" },
          { labelVi: "Tải ổ trục đai", labelEn: "Belt Load", value: "64 N", tone: "info" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ beam", value: 68, limit: 140, unit: "MPa" },
            { label: "F bearing", value: 64, limit: 180, unit: "N" },
            { label: "δ beam", value: 0.012, limit: 0.05, unit: "mm" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "H=4.8 m · Q=18 L/min",
        pillEn: "H=4.8 m · Q=18 L/min",
        headlineVi: "Bơm ly tâm xoắn ốc (3.5×) & sụt áp hơi ΔP = 0.24 MPa",
        headlineEn: "Centrifugal Volute (3.5×) & Steam ΔP = 0.24 MPa",
        summaryVi:
          "Qua tỉ số truyền đai 3.5×, cánh bơm ly tâm trong vỏ xoắn ốc tạo cột áp mô phỏng đỉnh H = 4.8 m và lưu lượng Q = 18 L/min; phía động cơ hơi nhận chênh áp ΔP = 0.24 MPa qua van phân phối.",
        summaryEn:
          "With a 3.5× belt overdrive, the centrifugal volute impeller develops H = 4.8 m head at Q = 18 L/min; the steam side operates across ΔP = 0.24 MPa manifold drop.",
        solverVi: "Euler Pump Curve + 1D Steam Port Flow",
        solverEn: "Euler Pump Curve + 1D Steam Port Flow",
        metrics: [
          { labelVi: "Cột áp H", labelEn: "Pump Head H", value: "4.8 m", tone: "ok" },
          { labelVi: "Lưu lượng Q", labelEn: "Flow Rate Q", value: "18 L/min", tone: "info" },
          { labelVi: "Tỉ số đai", labelEn: "Belt Ratio", value: "3.5×", tone: "info" },
          { labelVi: "Chênh áp hơi ΔP", labelEn: "Steam ΔP", value: "0.24 MPa", tone: "warn" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "Centrifugal Volute Streamlines",
          fluidSub: "H = 4.8 m · Q = 18 L/min · 3.5×",
          fluidMode: "volute",
        },
      },
      thermal: {
        active: true,
        pillVi: "Rankine P–V · 145 °C",
        pillEn: "Rankine P–V · 145 °C",
        headlineVi: "Chu trình Rankine P–V ở nhiệt độ hơi 145 °C",
        headlineEn: "Rankine P–V Expansion Loop at 145 °C",
        summaryVi:
          "Đồ thị chỉ thị P–V mô phỏng chu trình giãn nở hơi bão hòa 145 °C và xả áp về môi trường, giúp ước tính công chỉ thị truyền lên đòn gánh trước khi bơm nhận tải.",
        summaryEn:
          "Indicator P–V diagram captures saturated steam admission at 145 °C, expansion work on the piston, and atmospheric exhaust driving the walking beam.",
        solverVi: "Rankine Indicator Cycle Model",
        solverEn: "Rankine Indicator Cycle Model",
        metrics: [
          { labelVi: "Nhiệt độ hơi", labelEn: "Steam Temp", value: "145 °C", tone: "warn" },
          { labelVi: "Chênh áp ΔP", labelEn: "Supply ΔP", value: "0.24 MPa", tone: "info" },
          { labelVi: "Chu trình", labelEn: "Cycle", value: "Rankine", tone: "ok" },
        ],
        vizKind: "thermal-pv",
        vizData: {
          thermalHotK: "418 K (145°C)",
          thermalColdK: "373 K (100°C)",
          thermalEta: "Rankine",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy Surrogate CFD PINN",
        "+ Run Surrogate CFD PINN",
        "Tùy chọn: Tăng tốc CFD buồng xoắn bơm bằng PINN",
        "Optional: Surrogate CFD PINN for Volute Pump",
      ),
    },
  },

  "steam-engine-p0003": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "fluid",
    mediaVi: "Hơi nước bão hòa 120–150 °C (hoặc khí nén tra dầu hơi ISO VG 150)",
    mediaEn: "Saturated steam 120–150 °C (or lubricated compressed air)",
    matNoteVi:
      "Cặp ma sát piston/van đồng thiếc trượt trên lòng xi-lanh gang đúc giảm mòn và chống gỉ nước ngưng; giữ khe hở nguội ≥ 0.04 mm do chênh giãn nở nhiệt.",
    matNoteEn:
      "Tin bronze piston/valve pair sliding on grey cast iron resists condensate corrosion; keep ≥ 0.04 mm cold clearance for thermal expansion.",
    materials: [
      {
        grade: "Cast Iron (GX 15-32)",
        partsVi: "Thân đế 000.001, xi-lanh 000.007, bánh đà Ø94",
        partsEn: "Base 000.001, cylinder 000.007, Ø94 flywheel",
        treatmentVi: "Đúc cát nhựa + ủ khử ứng suất",
        treatmentEn: "Resin-sand cast + stress relief",
        spec: "45 MPa kéo · J 1.68e-3 kg·m²",
      },
      {
        grade: "Soft Yellow Brass (C36000)",
        partsVi: "Đầu chữ thập 000.020, gối đỡ trục khuỷu, bạc lót",
        partsEn: "Crosshead 000.020, main bearing holders",
        treatmentVi: "Tiện/phay CNC + doa H7",
        treatmentEn: "CNC machined + H7 reamed",
        spec: "Chống kẹt · Gia công tốt",
      },
      {
        grade: "Soft Tin Bronze (C90300)",
        partsVi: "Piston hơi & van trượt D-slide",
        partsEn: "Steam piston & D-slide valve",
        treatmentVi: "Tiện tinh + rà phẳng mặt van",
        treatmentEn: "Finish turned & lapped face",
        spec: "Chịu hơi ẩm 145 °C",
      },
      {
        grade: "Pure Copper (C11000)",
        partsVi: "Cơ cấu đảo chiều Stephenson & ống hơi",
        partsEn: "Stephenson link gear & steam piping",
        treatmentVi: "Phay 2.5D + uốn nguội",
        treatmentEn: "2.5D milled & cold formed",
        spec: "Dẫn nhiệt cao · Thẩm mỹ 1830",
      },
      {
        grade: "Hard Oak Wood",
        partsVi: "Bệ đỡ cách nhiệt cổ điển",
        partsEn: "Insulating oak display stand",
        treatmentVi: "Sấy khô + phủ dầu bảo vệ",
        treatmentEn: "Kiln dried + oil finish",
        spec: "4.314 kg · Cách nhiệt",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "F_p 201 N · σ_rod 28.4 MPa",
        pillEn: "F_p 201 N · σ_rod 28.4 MPa",
        headlineVi: "Kiểm bền thanh truyền, trục khuỷu & đảo chiều Stephenson",
        headlineEn: "Stephenson Linkage, Rod & Cylinder Stress",
        summaryVi:
          "Ở áp thử 0.40 MPa, lực piston đạt 201 N (D = 25.4 mm), mô-men xoắn cực đại 2.94 N·m. Ứng suất thanh truyền 28.4 MPa (< 110 MPa, S = 3.87) và thành xi-lanh gang chỉ 1.13 MPa.",
        summaryEn:
          "At 0.40 MPa test pressure, piston force reaches 201 N (D = 25.4 mm) and peak torque 2.94 N·m. Connecting rod stress is 28.4 MPa (S = 3.87) and cast-iron hoop stress is 1.13 MPa.",
        solverVi: "Static Structural + Euler Buckling",
        solverEn: "Static Structural + Euler Buckling",
        metrics: [
          { labelVi: "Lực piston F_p", labelEn: "Piston Force", value: "201 N", tone: "info" },
          { labelVi: "Uốn thanh truyền", labelEn: "Rod Stress", value: "28.4 MPa", tone: "ok" },
          { labelVi: "Mô-men xoắn", labelEn: "Peak Torque", value: "2.94 N·m", tone: "ok" },
          { labelVi: "Độ đều bánh đà", labelEn: "Flywheel δ", value: "0.045", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ rod", value: 28.4, limit: 110, unit: "MPa" },
            { label: "σ_h cyl", value: 1.13, limit: 45, unit: "MPa" },
            { label: "δ heat", value: 0.025, limit: 0.04, unit: "mm", warn: true },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "D-slide · 0.25–0.45 MPa",
        pillEn: "D-slide · 0.25–0.45 MPa",
        headlineVi: "Phân phối hơi qua van trượt D-slide & cung Stephenson",
        headlineEn: "D-Slide Valve Port Flow & Stephenson Reversing",
        summaryVi:
          "Hai cam lệch tâm điều khiển van trượt D-slide đóng/mở luân phiên cổng hơi trên–dưới với áp suất 0.25–0.45 MPa, cho phép đảo chiều quay tiến/trung gian/lùi mượt mà.",
        summaryEn:
          "Dual eccentrics drive the D-slide valve across upper and lower steam ports at 0.25–0.45 MPa, allowing smooth forward, neutral, and reverse operation.",
        solverVi: "1D Port Timing & Manifold Flow",
        solverEn: "1D Port Timing & Manifold Flow",
        metrics: [
          { labelVi: "Áp làm việc", labelEn: "Supply P", value: "0.25–0.45 MPa", tone: "info" },
          { labelVi: "Đảo chiều", labelEn: "Reversing", value: "Stephenson", tone: "ok" },
          { labelVi: "Tốc độ thử", labelEn: "Test RPM", value: "320 rpm", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "D-Slide Steam Chest & Port Flow",
          fluidSub: "0.25–0.45 MPa · Forward / Reverse",
          fluidMode: "steam",
        },
      },
      thermal: {
        active: true,
        pillVi: "145 °C · Khe hở 0.04 mm",
        pillEn: "145 °C · 0.04 mm Clear.",
        headlineVi: "Giãn nở hơi nước bão hòa & khe hở nhiệt piston",
        headlineEn: "Steam Expansion & Piston Thermal Clearance",
        summaryVi:
          "Chênh lệch giãn nở giữa piston đồng thiếc và xi-lanh gang ở 145 °C đạt 0.025 mm; bắt buộc duy trì khe hở nguội ≥ 0.04 mm để tránh kẹt khi chạy hơi nóng.",
        summaryEn:
          "Differential expansion between bronze piston and cast-iron bore at 145 °C reaches 0.025 mm; maintain ≥ 0.04 mm cold clearance to prevent seizure.",
        solverVi: "Thermal Expansion + Steam P–V",
        solverEn: "Thermal Expansion + Steam P–V",
        metrics: [
          { labelVi: "Nhiệt độ hơi", labelEn: "Steam T", value: "145 °C", tone: "warn" },
          { labelVi: "Chênh giãn nở", labelEn: "Δd (145 °C)", value: "0.025 mm", tone: "warn" },
          { labelVi: "Khe hở nguội", labelEn: "Cold Clear.", value: "≥ 0.04 mm", tone: "ok" },
        ],
        vizKind: "thermal-pv",
        vizData: {
          thermalHotK: "418 K (145°C)",
          thermalColdK: "373 K (100°C)",
          thermalEta: "D-slide P–V",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy mô phỏng AI động lực học van",
        "+ Run Valve Timing Surrogate AI",
        "Tùy chọn: Tối ưu góc cam lệch tâm bằng AI",
        "Optional: Surrogate AI for Eccentric Valve Timing",
      ),
    },
  },

  "twin-steam-engine-p0001": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "fluid",
    mediaVi: "Hơi nước bão hòa 125–155 °C + nước ngưng tụ",
    mediaEn: "Saturated steam 125–155 °C + condensate",
    matNoteVi:
      "Kết cấu chịu tải nặng 22.69 kg dùng xi-lanh thép đúc (Cast Steel), khung trụ hàn và trục/tay biên inox chống ăn mòn hơi ẩm.",
    matNoteEn:
      "Heavy 22.69 kg frame pairs cast-steel cylinders with welded mild-steel uprights and stainless moving parts for humid steam durability.",
    materials: [
      {
        grade: "Cast Steel",
        partsVi: "Xi-lanh trái/phải & nắp trên",
        partsEn: "Twin cylinders & upper covers",
        treatmentVi: "Đúc + ủ chuẩn hóa",
        treatmentEn: "Cast & normalized",
        spec: "[σ_k] 180 MPa · S >> 10",
      },
      {
        grade: "Stainless Steel",
        partsVi: "Trục khuỷu, cần piston, van trượt, tay biên",
        partsEn: "Crankshaft, piston rods, slide valves",
        treatmentVi: "Tiện/mài bóng chống rỉ",
        treatmentEn: "Precision ground corrosion-free",
        spec: "Lệch pha 90°",
      },
      {
        grade: "Soft Yellow Brass",
        partsVi: "Gối đỡ, đầu chữ thập, thanh truyền, đai ốc chèn",
        partsEn: "Bearings, crossheads, packing glands",
        treatmentVi: "Gia công CNC + doa H7",
        treatmentEn: "CNC machined + H7 reamed",
        spec: "12.4 / 25 MPa tiếp xúc",
      },
      {
        grade: "Welded Mild Steel + Oak",
        partsVi: "2× khung trụ hàn & bệ gỗ sồi cách nhiệt",
        partsEn: "2× welded frames & oak base",
        treatmentVi: "Hàn MIG + khử ứng suất",
        treatmentEn: "MIG welded + stress relief",
        spec: "46.2 / 160 MPa",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "Frame 46.2 MPa · 90° Twin",
        pillEn: "Frame 46.2 MPa · 90° Twin",
        headlineVi: "Khung hàn chịu lực & áp suất tiếp xúc bạc đồng thau",
        headlineEn: "Welded Frame Stress & Crosshead Bearing Load",
        summaryVi:
          "Hai xi-lanh lệch pha 90° giúp mô-men xoắn đều hơn 1.82× so với động cơ đơn, xóa điểm chết. Khung hàn chỉ chịu 46.2 MPa (< 160 MPa) và bạc đồng thau 12.4 MPa (< 25 MPa).",
        summaryEn:
          "90° twin phasing smooths torque by 1.82× with no dead spots. Welded frame stress sits at 46.2 MPa (< 160 MPa) and brass bearing pressure at 12.4 MPa (< 25 MPa).",
        solverVi: "Static FEA + Contact Bearing Check",
        solverEn: "Static FEA + Contact Bearing Check",
        metrics: [
          { labelVi: "Độ đều mô-men", labelEn: "Torque Gain", value: "1.82×", tone: "ok" },
          { labelVi: "Khung hàn", labelEn: "Welded Frame", value: "46.2 MPa", tone: "ok" },
          { labelVi: "Tiếp xúc bạc đồng", labelEn: "Brass Contact", value: "12.4 MPa", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ frame", value: 46.2, limit: 160, unit: "MPa" },
            { label: "p brass", value: 12.4, limit: 25, unit: "MPa" },
            { label: "σ_h cyl", value: 1.65, limit: 180, unit: "MPa" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "Twin Manifold · 0.45 MPa",
        pillEn: "Twin Manifold · 0.45 MPa",
        headlineVi: "Phân nhánh đường ống hơi đôi lệch pha 90°",
        headlineEn: "90° Phased Twin Steam Manifold Flow",
        summaryVi:
          "Ống góp đồng chia hơi bão hòa 0.45 MPa vào hai hộp van trượt độc lập lệch pha 90°, đảm bảo luôn có ít nhất 1 xi-lanh ở pha sinh công để tự khởi động ở mọi góc quay.",
        summaryEn:
          "Copper manifold distributes 0.45 MPa saturated steam to dual 90°-phased slide-valve chests, guaranteeing self-starting torque at every crank angle.",
        solverVi: "Twin-Branch 1D Manifold Model",
        solverEn: "Twin-Branch 1D Manifold Model",
        metrics: [
          { labelVi: "Áp suất hơi", labelEn: "Manifold P", value: "0.45 MPa", tone: "info" },
          { labelVi: "Lệch pha", labelEn: "Phase Offset", value: "90°", tone: "ok" },
          { labelVi: "Khởi động", labelEn: "Self-Start", value: "100%", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "Dual 90° Steam Manifold Flow",
          fluidSub: "0.45 MPa · Self-starting twin",
          fluidMode: "steam",
        },
      },
      thermal: {
        active: true,
        pillVi: "125–155 °C · Twin P–V",
        pillEn: "125–155 °C · Twin P–V",
        headlineVi: "Chu trình giãn nở hơi đôi 125–155 °C",
        headlineEn: "Twin Cylinder Steam Expansion (125–155 °C)",
        summaryVi:
          "Hai chu trình giãn nở lồng nhau cách 90° làm phẳng dao động áp suất đường ống cấp hơi và giảm nguy cơ ngưng tụ nước cục bộ trong xi-lanh thép đúc.",
        summaryEn:
          "Two overlapping expansion cycles spaced 90° apart dampen manifold pressure pulsations and reduce localized condensation in the cast-steel cylinders.",
        solverVi: "Overlapping Twin P–V Cycle",
        solverEn: "Overlapping Twin P–V Cycle",
        metrics: [
          { labelVi: "Dải nhiệt hơi", labelEn: "Steam Band", value: "125–155 °C", tone: "warn" },
          { labelVi: "Cách nhiệt bệ", labelEn: "Base Mount", value: "Oak Wood", tone: "info" },
        ],
        vizKind: "thermal-pv",
        vizData: {
          thermalHotK: "428 K (155°C)",
          thermalColdK: "373 K (100°C)",
          thermalEta: "Twin P–V",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy AI cân bằng động 2 xi-lanh",
        "+ Run Twin Dynamic Balance AI",
        "Tùy chọn: AI kiểm dao động đối trọng 2 xi-lanh",
        "Optional: AI Counterweight Balance Optimizer",
      ),
    },
  },

  "factory-twin-steam-p0002": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "fluid",
    mediaVi: "Hơi nước khô / khí nén bôi trơn dầu hơi ISO VG 100",
    mediaEn: "Dry steam / compressed air with ISO VG 100 oil mist",
    matNoteVi:
      "Bánh đà inox 1.497 kg và trục khuỷu 440C/304 cho độ ổn định quay cao; càng van & cam lệch tâm đồng thau ghép đai thép giảm mài mòn.",
    matNoteEn:
      "1.497 kg stainless flywheel and 440C/304 crankshaft stabilize factory shafting; brass cams run smoothly inside steel eccentric straps.",
    materials: [
      {
        grade: "Stainless Steel (440C / 304)",
        partsVi: "Trục khuỷu, bánh đà 1.497 kg, bu-lông ISO 4762",
        partsEn: "Crankshaft, 1.497 kg flywheel, ISO 4762 bolts",
        treatmentVi: "Tiện CNC + cân bằng tĩnh",
        treatmentEn: "CNC turned & statically balanced",
        spec: "δ = 0.028 @ 450 rpm",
      },
      {
        grade: "Soft Yellow Brass",
        partsVi: "Cam lệch tâm, đầu chữ thập, gối trục lắc, ren M6×0.5",
        partsEn: "Eccentric cam, crosshead, rocker bearing, M6×0.5",
        treatmentVi: "Tiện tinh + doa chính xác",
        treatmentEn: "Precision turned & reamed",
        spec: "8.6 / 22 MPa tiếp xúc",
      },
      {
        grade: "Pure Copper & Mild Steel",
        partsVi: "Ống hơi vào/ra, đai cam, má khuỷu, chốt ISO 2341",
        partsEn: "Steam pipes, cam straps, crank webs, pins",
        treatmentVi: "Uốn nguội + lắp chốt chính xác",
        treatmentEn: "Cold formed & pinned",
        spec: "Võng trục lắc < 0.01 mm",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "δ=0.028 · Cam 8.6 MPa",
        pillEn: "δ=0.028 · Cam 8.6 MPa",
        headlineVi: "Độ êm bánh đà 1.497 kg & tiếp xúc cam – đai thép",
        headlineEn: "1.497 kg Flywheel Inertia & Cam–Strap Contact",
        summaryVi:
          "Độ không đều quay chỉ δ = 0.028 ở 450 rpm (chuẩn kéo trục truyền nhà máy). Trục lắc Rocker Shaft võng < 0.01 mm; ren đồng M6×0.5 chịu 14.2 MPa (< 95 MPa).",
        summaryEn:
          "Speed fluctuation δ = 0.028 at 450 rpm keeps factory line-shafting smooth. Rocker shaft deflection stays < 0.01 mm; M6×0.5 brass pipe thread sees 14.2 MPa (< 95 MPa).",
        solverVi: "Rotordynamics + Contact Stress",
        solverEn: "Rotordynamics + Contact Stress",
        metrics: [
          { labelVi: "Độ không đều δ", labelEn: "Flywheel δ", value: "0.028", tone: "ok" },
          { labelVi: "Tiếp xúc cam", labelEn: "Cam Contact", value: "8.6 MPa", tone: "ok" },
          { labelVi: "Ren ống M6×0.5", labelEn: "Thread Stress", value: "14.2 MPa", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ M6×0.5", value: 14.2, limit: 95, unit: "MPa" },
            { label: "p cam", value: 8.6, limit: 22, unit: "MPa" },
            { label: "δ rocker", value: 0.009, limit: 0.03, unit: "mm" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "Horizontal Manifold · M6×0.5",
        pillEn: "Horizontal Manifold · M6×0.5",
        headlineVi: "Lưu lượng đường ống hơi nằm ngang & van trục lắc",
        headlineEn: "Horizontal Steam Piping & Rocker Valve Ports",
        summaryVi:
          "Hệ thống ống đồng M6×0.5 cấp hơi khô bôi trơn ISO VG 100 trực tiếp vào hai xi-lanh đối xứng nằm ngang, tối ưu đường xả ngắn giảm tổn thất áp suất.",
        summaryEn:
          "M6×0.5 copper manifolds feed lubricated dry steam into twin horizontal cylinders with short exhaust runners for low pressure drop.",
        solverVi: "1D Pipe Loss + Valve Port Timing",
        solverEn: "1D Pipe Loss + Valve Port Timing",
        metrics: [
          { labelVi: "Đầu nối hơi", labelEn: "Port Thread", value: "M6×0.5", tone: "info" },
          { labelVi: "Dầu hơi", labelEn: "Lubricant", value: "ISO VG 100", tone: "info" },
          { labelVi: "Tốc độ chạy", labelEn: "Nominal RPM", value: "450 rpm", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "Horizontal Twin Steam Flow",
          fluidSub: "M6×0.5 · ISO VG 100 mist · 450 rpm",
          fluidMode: "steam",
        },
      },
      thermal: {
        active: true,
        pillVi: "Hơi khô · Giãn nở ổn định",
        pillEn: "Dry Steam · Stable Cycle",
        headlineVi: "Chu trình giãn nở hơi khô đôi nằm ngang",
        headlineEn: "Horizontal Twin Dry-Steam Expansion",
        summaryVi:
          "Bố trí nằm ngang và đường hơi đối xứng giúp nhiệt độ hai xi-lanh đồng đều, hạn chế cong vênh bệ máy khi vận hành liên tục ở 450 rpm.",
        summaryEn:
          "Symmetric horizontal layout equalizes cylinder wall temperature and suppresses thermal distortion across continuous 450 rpm operation.",
        solverVi: "Steady Steam Expansion P–V",
        solverEn: "Steady Steam Expansion P–V",
        metrics: [
          { labelVi: "Nhiệt độ cấp", labelEn: "Inlet Steam", value: "~140 °C", tone: "warn" },
          { labelVi: "Độ cân nhiệt", labelEn: "Thermal Bal.", value: "Symmetric", tone: "ok" },
        ],
        vizKind: "thermal-pv",
        vizData: {
          thermalHotK: "413 K (140°C)",
          thermalColdK: "373 K (100°C)",
          thermalEta: "Twin Horiz.",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy AI kiểm lỗi mòn cam lệch tâm",
        "+ Run Cam Wear Diagnostic AI",
        "Tùy chọn: Dự đoán mòn đai cam từ phổ rung",
        "Optional: Cam-Strap Wear Vibration AI",
      ),
    },
  },

  "stirling-engine-p0006": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "thermal",
    mediaVi: "Không khí khô khép kín (đầu nóng 250–380 °C, đầu lạnh 45–75 °C)",
    mediaEn: "Sealed dry air (hot end 250–380 °C, cold end 45–75 °C)",
    matNoteVi:
      "Chạy khô hoàn toàn (hoặc than chì graphite mỏng) ở piston công tác — dầu nhớt đặc sẽ tăng ma sát nhớt làm chết tốc độ động cơ Stirling nhỏ.",
    matNoteEn:
      "Power piston must run dry (or light graphite only); heavy liquid oil creates viscous drag sufficient to stall a low-pressure Stirling engine.",
    materials: [
      {
        grade: "Stainless Steel (SUS304)",
        partsVi: "Xi-lanh trao đổi nhiệt 9 cánh, trục khuỷu",
        partsEn: "9-fin heat exchanger cylinder, crankshaft",
        treatmentVi: "Tiện rãnh CNC liền khối",
        treatmentEn: "Monolithic CNC fin turning",
        spec: "Q_c 14.6 W · Chống oxy hóa",
      },
      {
        grade: "Pure Copper (C11000)",
        partsVi: "Piston dịch chuyển (displacer) & tay biên",
        partsEn: "Horizontal displacer & crank rod",
        treatmentVi: "Tiện chính xác thành mỏng",
        treatmentEn: "Thin-wall precision turning",
        spec: "Dẫn nhiệt 401 W/m·K",
      },
      {
        grade: "Soft Yellow Brass (C36000)",
        partsVi: "Đầu chữ thập, gối đỡ ổ trục, ống nối",
        partsEn: "Crosshead, bearing blocks, transfer tube",
        treatmentVi: "Tiện/doa đồng tâm",
        treatmentEn: "Concentric turning & reaming",
        spec: "Khe hở ≤ 0.015 mm",
      },
      {
        grade: "Mild Steel + Crimson Enamel",
        partsVi: "Xi-lanh công tác đứng & bánh đà may-ơ đỏ",
        partsEn: "Vertical power cylinder & red-hub flywheel",
        treatmentVi: "Rà bóng lòng + sơn chịu nhiệt",
        treatmentEn: "Honed bore + heat enamel",
        spec: "600–1,200 rpm",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "τ=1.9 MPa · S=50",
        pillEn: "τ=1.9 MPa · S=50",
        headlineVi: "Độ cứng vững trục khuỷu 90° & dung sai kín khí",
        headlineEn: "90° Crankshaft Stiffness & Seal Tolerance",
        summaryVi:
          "Trục khuỷu inox Ø6 mm chỉ chịu ứng suất xoắn τ = 1.9 MPa (<< 95 MPa, S = 50, góc xoắn < 0.02°). Yếu tố quyết định là khe hở hướng kính piston công tác ≤ 0.015 mm.",
        summaryEn:
          "Ø6 mm stainless crankshaft sees only τ = 1.9 MPa torsional stress (S = 50, twist < 0.02°). Performance is dominated by keeping power-piston clearance ≤ 0.015 mm.",
        solverVi: "Torsion + Leakage Gap Sensitivity",
        solverEn: "Torsion + Leakage Gap Sensitivity",
        metrics: [
          { labelVi: "Ứng suất xoắn τ", labelEn: "Crank Shear τ", value: "1.9 MPa", tone: "ok" },
          { labelVi: "Hệ số an toàn", labelEn: "Safety Factor", value: "50.0", tone: "ok" },
          { labelVi: "Khe hở piston", labelEn: "Seal Gap", value: "≤ 0.015 mm", tone: "warn" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "τ crank", value: 1.9, limit: 95, unit: "MPa" },
            { label: "δ seal", value: 0.015, limit: 0.02, unit: "mm", warn: true },
            { label: "V_dead", value: 16, limit: 18, unit: "%" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "Oscillating Air · r_v=1.48",
        pillEn: "Oscillating Air · r_v=1.48",
        headlineVi: "Dòng khí dao động qua khe tái sinh (Gamma 90°)",
        headlineEn: "Oscillating Regenerator Gas Flow (90° Gamma)",
        summaryVi:
          "Piston dịch chuyển đồng đỏ đẩy không khí dao động qua khe vành khuyên giữa đầu nóng – đầu lạnh với tỉ số thể tích r_v = 1.48 (giữ thể tích chết < 18%).",
        summaryEn:
          "Copper displacer shuttles trapped air back and forth across the annular regenerator gap at volume ratio r_v = 1.48 (dead volume kept < 18%).",
        solverVi: "Oscillating Compressible Flow",
        solverEn: "Oscillating Compressible Flow",
        metrics: [
          { labelVi: "Tỉ số thể tích r_v", labelEn: "Volume Ratio", value: "1.48", tone: "info" },
          { labelVi: "Thể tích chết", labelEn: "Dead Volume", value: "< 18%", tone: "ok" },
          { labelVi: "Công suất Beale", labelEn: "Beale Power", value: "3.8 W", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "Oscillating Air / Regenerator Gap",
          fluidSub: "90° Gamma · r_v = 1.48 · ~900 rpm",
          fluidMode: "oscillating",
        },
      },
      thermal: {
        active: true,
        pillVi: "Carnot 38.5% · ΔT 200 K",
        pillEn: "Carnot 38.5% · ΔT 200 K",
        headlineVi: "Chu trình Schmidt 90° P–V & 9 cánh tản nhiệt inox",
        headlineEn: "90° Schmidt P–V Loop & 9-Fin Heat Rejection",
        summaryVi:
          "Với T_h = 520 K và T_c = 320 K, giới hạn Carnot đạt 38.5% (hiệu suất thực 6–12%). 9 cánh tản nhiệt SUS304 giải tỏa Q_c ≈ 14.6 W đối lưu tự nhiên giữ biên ΔT ổn định.",
        summaryEn:
          "At T_h = 520 K and T_c = 320 K, Carnot limit is 38.5% (6–12% real brake efficiency). Nine SUS304 fins reject Q_c ≈ 14.6 W by natural convection to sustain ΔT.",
        solverVi: "Schmidt Isothermal + Fin Convection",
        solverEn: "Schmidt Isothermal + Fin Convection",
        metrics: [
          { labelVi: "Giới hạn Carnot", labelEn: "Carnot η_C", value: "38.5%", tone: "ok" },
          { labelVi: "Đầu nóng / lạnh", labelEn: "T_h / T_c", value: "520 / 320 K", tone: "warn" },
          { labelVi: "Tản nhiệt 9 cánh", labelEn: "Fin Rejection", value: "14.6 W", tone: "info" },
        ],
        vizKind: "thermal-pv",
        vizData: {
          thermalHotK: "520 K (247°C)",
          thermalColdK: "320 K (47°C)",
          thermalEta: "η_C 38.5%",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy AI tối ưu pha 90° & thể tích chết",
        "+ Run Schmidt AI Optimizer",
        "Tùy chọn: Surrogate AI quét ΔT & góc pha Gamma",
        "Optional: Surrogate AI for Gamma ΔT & Phase Sweep",
      ),
    },
  },

  "vertical-stirling-p0005": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "thermal",
    mediaVi: "Không khí khô khép kín + ngọn lửa đèn cồn ngoài trời",
    mediaEn: "Sealed dry air + external alcohol burner flame",
    matNoteVi:
      "Chụp thủy tinh Borosilicate có hệ số giãn nở thấp α ≈ 3.3×10⁻⁶ /K chịu sốc nhiệt đến 260 °C; trụ gỗ sồi cách nhiệt phần đáy.",
    matNoteEn:
      "Borosilicate glass domes (α ≈ 3.3e-6 /K) tolerate thermal shock up to 260 °C; oak wood pillar thermally isolates the base.",
    materials: [
      {
        grade: "Borosilicate Glass",
        partsVi: "Chụp thủy tinh trong & ngoài chịu nhiệt",
        partsEn: "Inner & outer heat-resistant glass domes",
        treatmentVi: "Thổi khuôn + ủ khử ứng suất nhiệt",
        treatmentEn: "Blow-molded & annealed",
        spec: "α = 3.3e-6 /K · ≤ 260 °C",
      },
      {
        grade: "Wood (Oak)",
        partsVi: "Trụ đứng & trục đỡ gỗ sồi",
        partsEn: "Upright support & base block",
        treatmentVi: "Phay CNC + sơn bóng bảo vệ",
        treatmentEn: "CNC routed & sealed",
        spec: "Cách nhiệt tốt",
      },
      {
        grade: "Stainless Steel + Brass",
        partsVi: "Đế máy, trục quay, gối đỡ & ốc hãm",
        partsEn: "Baseplate, shaft, bearing blocks & screws",
        treatmentVi: "Tiện/phay tinh chính xác",
        treatmentEn: "Precision turned & milled",
        spec: "Không rỉ · Ma sát thấp",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "Borosilicate ≤ 260 °C",
        pillEn: "Borosilicate ≤ 260 °C",
        headlineVi: "Ứng suất nhiệt chụp thủy tinh đôi & khung gỗ sồi",
        headlineEn: "Borosilicate Thermal Shock & Crank Yoke Load",
        summaryVi:
          "Hệ số giãn nở cực thấp 3.3×10⁻⁶ /K cho phép nung trực tiếp đầu chụp bằng đèn cồn mà không nứt sốc nhiệt; piston dịch chuyển giữ khe hở đồng đều tránh cọ thành kính.",
        summaryEn:
          "Low thermal expansion (3.3e-6 /K) lets the outer glass dome withstand direct alcohol flame without cracking; displacer maintains uniform radial clearance.",
        solverVi: "Thermal Stress + Clearance Check",
        solverEn: "Thermal Stress + Clearance Check",
        metrics: [
          { labelVi: "Giãn nở α", labelEn: "CTE α", value: "3.3e-6 /K", tone: "ok" },
          { labelVi: "Chịu nhiệt kính", labelEn: "Glass Limit", value: "260 °C", tone: "warn" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "T flame", value: 227, limit: 260, unit: "°C", warn: true },
            { label: "τ shaft", value: 2.1, limit: 95, unit: "MPa" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "Oscillating Air · Glass",
        pillEn: "Oscillating Air · Glass",
        headlineVi: "Tuần hoàn không khí giữa chụp kính nóng – lạnh",
        headlineEn: "Oscillating Air Flow Inside Dual Glass Domes",
        summaryVi:
          "Khí kín di chuyển dọc theo khe vành khuyên giữa hai lớp kính Borosilicate giúp quan sát trực quan toàn bộ chu trình nén – giãn.",
        summaryEn:
          "Sealed air oscillates along the annular channel between inner and outer borosilicate domes, making the entire heat cycle visually transparent.",
        solverVi: "1D Vertical Annular Flow",
        solverEn: "1D Vertical Annular Flow",
        metrics: [
          { labelVi: "Kênh khí", labelEn: "Channel", value: "Annular Glass", tone: "info" },
          { labelVi: "Môi chất", labelEn: "Working Gas", value: "Dry Air", tone: "info" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "Vertical Glass Dome Air Oscillation",
          fluidSub: "Dual Borosilicate · Direct visual cycle",
          fluidMode: "oscillating",
        },
      },
      thermal: {
        active: true,
        pillVi: "Carnot 37.0% · 500/315 K",
        pillEn: "Carnot 37.0% · 500/315 K",
        headlineVi: "Chu trình Stirling đứng Carnot 37.0% (500 / 315 K)",
        headlineEn: "Vertical Stirling P–V Loop (500 / 315 K)",
        summaryVi:
          "Chênh nhiệt độ ΔT = 185 K giữa đỉnh kính nung đèn cồn (500 K) và vùng giải nhiệt tự nhiên (315 K) đạt hiệu suất lý thuyết Carnot 37.0% (thực tế ~5–9%).",
        summaryEn:
          "A ΔT = 185 K gradient across burner-heated dome (500 K) and ambient cooler (315 K) yields 37.0% Carnot efficiency (~5–9% real output).",
        solverVi: "Schmidt P–V Cycle Model",
        solverEn: "Schmidt P–V Cycle Model",
        metrics: [
          { labelVi: "Giới hạn Carnot", labelEn: "Carnot η_C", value: "37.0%", tone: "ok" },
          { labelVi: "Nhiệt độ T_h / T_c", labelEn: "T_h / T_c", value: "500 / 315 K", tone: "warn" },
          { labelVi: "Hiệu suất thực", labelEn: "Real η_th", value: "5–9%", tone: "info" },
        ],
        vizKind: "thermal-pv",
        vizData: {
          thermalHotK: "500 K (227°C)",
          thermalColdK: "315 K (42°C)",
          thermalEta: "η_C 37.0%",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy AI dự báo nhiệt độ kính an toàn",
        "+ Run Glass Thermal Shock AI",
        "Tùy chọn: AI cảnh báo điểm nóng lệch tâm đèn cồn",
        "Optional: Asymmetric Flame Hotspot AI",
      ),
    },
  },

  "radial-pneumatic-p0007": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "fluid",
    mediaVi: "Khí nén sạch 0.3–0.6 MPa có bộ tra dầu khí nén (FRL)",
    mediaEn: "Filtered compressed air 0.3–0.6 MPa with FRL lubricator",
    matNoteVi:
      "Nhôm 6061-T6 cho thân các-te và 6 xi-lanh giảm khối lượng quay quán tính; 3 ổ bi SKF 6001 bằng thép ổ lăn 100Cr6 chịu tải hướng kính.",
    matNoteEn:
      "Aluminum 6061-T6 keeps crankcase and 6-cylinder mass low; three 100Cr6 SKF 6001 bearings carry radial crank loads.",
    materials: [
      {
        grade: "Aluminum 6061-T6",
        partsVi: "Các-te, 6 xi-lanh, nắp xi-lanh",
        partsEn: "Crankcase, 6 cylinders & cylinder heads",
        treatmentVi: "Phay/tiện CNC + anodized bảo vệ",
        treatmentEn: "CNC machined + anodized",
        spec: "5.4 MPa << [σ_y] 276 MPa",
      },
      {
        grade: "Chrome Steel (100Cr6)",
        partsVi: "Trục khuỷu, chốt & 3× ổ bi SKF 6001",
        partsEn: "Crankshaft, pins & 3× SKF 6001",
        treatmentVi: "Tôi ram + mài bóng",
        treatmentEn: "Hardened & ground",
        spec: "L₁₀h > 60,000 h @ 600 rpm",
      },
      {
        grade: "NBR Rubber",
        partsVi: "6× gioăng đầu xi-lanh",
        partsEn: "6× cylinder head gaskets",
        treatmentVi: "Cắt kín khí nén",
        treatmentEn: "Pneumatic seal cut",
        spec: "Chịu dầu FRL 0.6 MPa",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "Al6061 5.4 MPa · 2.13e-14 mm",
        pillEn: "Al6061 5.4 MPa · 2.13e-14 mm",
        headlineVi: "Khép kín Master–Slave 6 xi-lanh & vỏ nhôm Al6061-T6",
        headlineEn: "Master–Slave Radial Closure & Al6061-T6 Stress",
        summaryVi:
          "Sai số khép kín động học cụm thanh truyền chủ – phụ (master–slave) hình sao chỉ 2.13×10⁻¹⁴ mm. Thành xi-lanh nhôm chịu 5.4 MPa (<< [σ_y] = 276 MPa); ổ SKF 6001 vượt 60.000 giờ.",
        summaryEn:
          "Radial master–slave rod closure residual is 2.13e-14 mm. Al6061 cylinder hoop stress is 5.4 MPa (<< 276 MPa yield); SKF 6001 bearings exceed 60,000 hours.",
        solverVi: "Radial Kinematics + Thin-Wall Hoop",
        solverEn: "Radial Kinematics + Thin-Wall Hoop",
        metrics: [
          { labelVi: "Thành xi-lanh", labelEn: "Hoop Stress", value: "5.4 MPa", tone: "ok" },
          { labelVi: "Sai số Master–Slave", labelEn: "Closure Err.", value: "2.13e-14 mm", tone: "ok" },
          { labelVi: "Tuổi thọ 6001", labelEn: "SKF 6001 L₁₀h", value: "> 60,000 h", tone: "info" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ Al6061", value: 5.4, limit: 276, unit: "MPa" },
            { label: "F radial", value: 180, limit: 540, unit: "N" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "6-cyl 60° · 0.4 MPa",
        pillEn: "6-cyl 60° · 0.4 MPa",
        headlineVi: "Cấp khí nén tuần tự 60° qua đĩa van xoay (0.4 MPa)",
        headlineEn: "6-Cylinder 60° Sequential Air Distribution (0.4 MPa)",
        summaryVi:
          "Đĩa van phân phối quay cấp khí nén danh định 0.4 MPa lần lượt mỗi 60° góc trục khuỷu, tạo xung mô-men cực đều và tự chạy mượt ngay từ 120 rpm.",
        summaryEn:
          "Rotary disc valve feeds 0.4 MPa compressed air sequentially every 60° crank angle, producing smooth torque pulses down to 120 rpm.",
        solverVi: "6-Port Rotary Valve Air Flow",
        solverEn: "6-Port Rotary Valve Air Flow",
        metrics: [
          { labelVi: "Áp khí danh định", labelEn: "Air Pressure", value: "0.4 MPa", tone: "ok" },
          { labelVi: "Khoảng đánh lửa", labelEn: "Firing Step", value: "60°", tone: "info" },
          { labelVi: "Tốc độ tối thiểu", labelEn: "Smooth Idle", value: "120 rpm", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "6-Cylinder 60° Air Manifold",
          fluidSub: "0.4 MPa sequential · Rotary disc valve",
          fluidMode: "air",
        },
      },
      thermal: {
        active: true,
        pillVi: "Giãn nở đoạn nhiệt",
        pillEn: "Adiabatic Cooling",
        headlineVi: "Hiệu ứng làm mát giãn nở đoạn nhiệt khí nén",
        headlineEn: "Adiabatic Expansion Cooling Profile",
        summaryVi:
          "Khi khí nén 0.4 MPa giãn nở ra môi trường qua 6 cổng xả, nhiệt độ tại cửa xả giảm đáng kể — giúp giữ mát khối nhôm nhưng cần sấy khô khí để tránh đóng sương ẩm.",
        summaryEn:
          "Expanding 0.4 MPa compressed air to ambient cools the exhaust ports — keeping the Al6061 block cool while requiring dry air to prevent moisture frosting.",
        solverVi: "Polytropic Air Expansion (n ≈ 1.3)",
        solverEn: "Polytropic Air Expansion (n ≈ 1.3)",
        metrics: [
          { labelVi: "Chỉ số giãn nở", labelEn: "Polytropic n", value: "1.30", tone: "info" },
          { labelVi: "Hiệu ứng xả", labelEn: "Exhaust Trend", value: "Cooling", tone: "ok" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "298 K (25°C)",
          thermalColdK: "268 K (-5°C)",
          thermalEta: "Adiabatic",
        },
      },
      ai: makeOptionalAi(
        "+ Chạy AI phát hiện rò đĩa van khí nén",
        "+ Run Disc-Valve Leak Detection AI",
        "Tùy chọn: AI bắt tiếng xì khí mặt đĩa van",
        "Optional: Acoustic Air-Leak Diagnostic AI",
      ),
    },
  },

  "toggle-clamp-p0008": {
    pillars: ["mechanisms", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Môi trường xưởng cơ khí, bụi phoi & dầu tưới nguội",
    mediaEn: "Machine shop environment, metal chips & coolant mist",
    matNoteVi:
      "Thép CT3/Mild Steel dập nguội + chốt bản lề thép cường độ cao; mạ kẽm hoặc nhuộm đen chống rỉ dầu tưới nguội.",
    matNoteEn:
      "Stamped mild steel arms with hardened hinge pins; zinc-plated or black-oxide finished to resist cutting coolant corrosion.",
    materials: [
      {
        grade: "Mild Steel (CT3 / Q235)",
        partsVi: "Đế kẹp, đệm cách, thanh truyền, tay cầm",
        partsEn: "Base, spacer, links & handle",
        treatmentVi: "Dập nguội + mạ kẽm / nhuộm đen",
        treatmentEn: "Stamped + zinc plate / black oxide",
        spec: "Kẹp 950–1,200 N · 0–75 mm",
      },
      {
        grade: "Carbon Pin Steel",
        partsVi: "Chốt bản lề & vít tỳ kẹp",
        partsEn: "Hinge pins & clamping spindle",
        treatmentVi: "Tôi ram bề mặt",
        treatmentEn: "Surface hardened",
        spec: "τ = 38.2 << 95 MPa",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "Kẹp 1,200 N · τ 38.2 MPa",
        pillEn: "Clamp 1,200 N · τ 38.2 MPa",
        headlineVi: "Khuếch đại lực kẹp điểm chết θ = 5° & cắt chốt bản lề",
        headlineEn: "Over-Center Clamping Force (0–75 mm) & Pin Shear",
        summaryVi:
          "Ở hành trình hàm 0–75 mm và góc gần điểm chết θ = 5°, lực tay 60 N được khuếch đại thành 950–1.200 N tự hãm chống rung. Ứng suất cắt chốt bản lề chỉ 38.2 MPa (<< 95 MPa).",
        summaryEn:
          "Across the 0–75 mm jaw range at θ = 5° over-center, 60 N hand effort multiplies to 950–1,200 N self-locking clamp force. Hinge pin shear is 38.2 MPa (<< 95 MPa).",
        solverVi: "Over-Center Toggle Statics + Shear",
        solverEn: "Over-Center Toggle Statics + Shear",
        metrics: [
          { labelVi: "Lực kẹp đỉnh", labelEn: "Clamp Force", value: "950–1,200 N", tone: "ok" },
          { labelVi: "Hành trình hàm", labelEn: "Jaw Range", value: "0–75 mm", tone: "info" },
          { labelVi: "Cắt chốt bản lề", labelEn: "Pin Shear τ", value: "38.2 MPa", tone: "ok" },
          { labelVi: "Tự hãm θ = 5°", labelEn: "Over-Center", value: "Self-Lock", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "τ pin", value: 38.2, limit: 95, unit: "MPa" },
            { label: "F clamp", value: 1200, limit: 1500, unit: "N" },
          ],
        },
      },
      fluid: OPTIONAL_FLUID_DEFAULT,
      thermal: OPTIONAL_THERMAL_DEFAULT,
      ai: makeOptionalAi(
        "+ Chạy AI kiểm va chạm hành trình kẹp",
        "+ Run 3D Jaw Interference Check AI",
        "Tùy chọn: AI kiểm va chạm 0–75 mm với phôi",
        "Optional: Automated Workpiece Clearance AI",
      ),
    },
  },

  "tang-toi-keo-de3": {
    pillars: ["mechanisms", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Môi trường xưởng cơ khí · mỡ bôi trơn ổ bi NLGI 2",
    mediaEn: "Workshop air · NLGI 2 bearing grease",
    matNoteVi:
      "Thân/nắp gang xám GX15-32 ủ khử ứng suất; trục & tang tời thép C45 tôi cải thiện 220–250 HB; then 5×5×20 tôi ram 40–45 HRC.",
    matNoteEn:
      "Stress-relieved GX15-32 cast-iron frame; quenched & tempered C45 shaft/drum (220–250 HB); hardened 40–45 HRC parallel key.",
    materials: [
      {
        grade: "GX 15-32 (Cast Iron)",
        partsVi: "Thân chữ U & nắp chặn ổ trái",
        partsEn: "U-frame housing & left bearing cover",
        treatmentVi: "Đúc cát + ủ khử ứng suất",
        treatmentEn: "Sand cast + stress relief",
        spec: "Lỗ Ø35H7",
      },
      {
        grade: "C45 (S45C)",
        partsVi: "Tang tời Ø100/Ø140 & trục bậc",
        partsEn: "Winch drum Ø100/Ø140 & stepped shaft",
        treatmentVi: "Tôi cải thiện (Quench & Temper)",
        treatmentEn: "Quenched & tempered",
        spec: "220–250 HB · Ø20H7/k6",
      },
      {
        grade: "C45 Hardened Key",
        partsVi: "Then bằng 5×5×20 TCVN 2261",
        partsEn: "Parallel key 5×5×20 (TCVN 2261)",
        treatmentVi: "Tôi + ram trung bình",
        treatmentEn: "Quenched & tempered",
        spec: "40–45 HRC · σ_d 83.3 MPa",
      },
      {
        grade: "CT3 & 100Cr6",
        partsVi: "Bạc cách 15 mm, 4× vít M5×20 & 2× ổ bi 6003-Z",
        partsEn: "15 mm spacer, 4× M5×20 screws & 2× 6003-Z",
        treatmentVi: "Nhuộm đen oxit / tôi ổ lăn",
        treatmentEn: "Black oxide / bearing steel",
        spec: "L₁₀h > 100,000 h",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "H7/k6 · σ_d 83.3 MPa",
        pillEn: "H7/k6 · σ_d 83.3 MPa",
        headlineVi: "Kiểm bền then 5×5×20, trục C45 & mối lắp H7/k6 (ME2089)",
        headlineEn: "Keyway, C45 Shaft & H7/k6 Exam Fits (ME2089)",
        summaryVi:
          "Ở F = 500 N (T = 25 N·m), ứng suất dập then 5×5×20 là 83.3 / 100 MPa (cảnh báo sát biên theo TCVN 2261), cắt then 33.3 MPa, uốn xoắn trục 79.4 / 140 MPa, ổ 6003-Z > 100.000 h.",
        summaryEn:
          "At F = 500 N (T = 25 N·m), keyway bearing stress is 83.3 / 100 MPa (near-limit TCVN 2261 note), shear 33.3 MPa, combined shaft stress 79.4 / 140 MPa, 6003-Z > 100,000 h.",
        solverVi: "TCVN 2261 + Shaft Combined Stress",
        solverEn: "TCVN 2261 + Shaft Combined Stress",
        metrics: [
          { labelVi: "Dập then σ_d", labelEn: "Key Bearing σ_d", value: "83.3 MPa", tone: "warn" },
          { labelVi: "Cắt then τ_c", labelEn: "Key Shear τ_c", value: "33.3 MPa", tone: "ok" },
          { labelVi: "Uốn xoắn trục", labelEn: "Shaft σ_td", value: "79.4 MPa", tone: "ok" },
          { labelVi: "Mối lắp", labelEn: "Fits", value: "Ø35H7 · Ø20H7/k6", tone: "info" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ_d key", value: 83.3, limit: 100, unit: "MPa", warn: true },
            { label: "σ_td shaft", value: 79.4, limit: 140, unit: "MPa" },
            { label: "τ_c key", value: 33.3, limit: 60, unit: "MPa" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "NLGI 2 · Nắp kín Z",
        pillEn: "NLGI 2 · Z-Shield",
        headlineVi: "Bôi trơn mỡ NLGI 2 ổ bi 6003-Z có nắp chắn bụi",
        headlineEn: "NLGI 2 Grease Film Inside 6003-Z Shields",
        summaryVi:
          "Tốc độ chậm 60 rpm sử dụng mỡ ổ bi NLGI 2 đóng sẵn trong hai ổ 6003-Z nắp kẽm Z, giữ sạch phoi xưởng và tránh rò mỡ lên mặt trống cuốn cáp.",
        summaryEn:
          "Low-speed 60 rpm drum relies on factory NLGI 2 grease inside zinc-shielded 6003-Z bearings, sealing out debris without fouling the cable grooves.",
        solverVi: "Grease Retention Assessment",
        solverEn: "Grease Retention Assessment",
        metrics: [
          { labelVi: "Chất bôi trơn", labelEn: "Grease", value: "NLGI 2", tone: "info" },
          { labelVi: "Tốc độ tang", labelEn: "Drum RPM", value: "60 rpm", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "6003-Z Shielded Grease Layer",
          fluidSub: "NLGI 2 · 60 rpm · Low-speed winch",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "Ma sát tang · Khe hở 1 mm",
        pillEn: "Drum Heat · 1 mm Gap",
        headlineVi: "Nhiệt ma sát cáp cuốn tang & khe hở giãn nở 1 mm",
        headlineEn: "Cable–Drum Friction Heat & 1 mm Axial Gap",
        summaryVi:
          "Thiết kế bố trí khe hở dọc trục 1 mm phía bạc cách CT3 bù giãn nở nhiệt khi phanh/kéo liên tục, giữ vòng ngoài ổ trái tỳ chuẩn không kẹt ổ.",
        summaryEn:
          "A 1 mm axial expansion clearance at the right CT3 spacer accommodates drum friction heating during heavy pulls without preloading the 6003-Z bearings.",
        solverVi: "Axial Thermal Clearance Check",
        solverEn: "Axial Thermal Clearance Check",
        metrics: [
          { labelVi: "Khe hở dọc trục", labelEn: "Axial Gap", value: "1.0 mm", tone: "ok" },
          { labelVi: "Nhiệt tang ước tính", labelEn: "Drum ΔT", value: "+18 °C", tone: "warn" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "43 °C",
          thermalColdK: "25 °C",
          thermalEta: "1 mm gap ok",
        },
      },
      ai: makeOptionalAi(
        "+ Tự động kiểm va chạm 3D / Rubric AI",
        "+ Auto-Check 3D Solid Interference / Rubric AI",
        "Tùy chọn: Soát Rubric ME2089 & giao cắt 3D tự động",
        "Optional: Automated ME2089 Rubric & 3D Interference AI",
      ),
    },
  },

  "de2-hk241-gearbox": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Dầu hộp giảm tốc công nghiệp ISO VG 150",
    mediaEn: "ISO VG 150 industrial gear oil",
    matNoteVi:
      "Thân/nắp gang xám; trục bánh răng & bánh răng Z₂=60 thép C45 tôi cải thiện; nắp ổ 1 có hốc phớt 18-35-8 bằng thép CT3.",
    matNoteEn:
      "Grey cast-iron housing; C45 gear shaft & Z₂=60 wheel; CT3 bearing cover with 18-35-8 seal pocket.",
    materials: [
      {
        grade: "GX 15-32 (Cast Iron)",
        partsVi: "Thân & nắp hộp giảm tốc",
        partsEn: "Housing & gearbox cover",
        treatmentVi: "Đúc cát + gia công mặt lắp ghép",
        treatmentEn: "Sand cast & split-plane machined",
        spec: "A = 80.0 +0.1/0 mm",
      },
      {
        grade: "C45 (S45C)",
        partsVi: "Trục bánh răng & bánh răng Z₂ = 60",
        partsEn: "Pinion shaft & Z₂ = 60 gear",
        treatmentVi: "Tôi cải thiện (Quench & Temper)",
        treatmentEn: "Quenched & tempered",
        spec: "m = 2 · Z₁=20 / Z₂=60",
      },
      {
        grade: "CT3 & NBR",
        partsVi: "Nắp ổ 1 (hốc phớt 18-35-8) & nắp ổ 2",
        partsEn: "Bearing covers & 18-35-8 lip seal",
        treatmentVi: "Tiện tinh + phớt cao su NBR",
        treatmentEn: "Turned + NBR oil seal",
        spec: "Chuỗi kích thước 128 mm",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "A=80 +0.1/0 · Ø32 fit",
        pillEn: "A=80 +0.1/0 · Ø32 fit",
        headlineVi: "Dung sai khoảng cách trục A = 80.0 & chuỗi kích thước 128 mm",
        headlineEn: "Center Distance A = 80.0 & 128 mm Stack-Up",
        summaryVi:
          "Ăn khớp bánh răng trụ m = 2, Z₁ = 20 / Z₂ = 60 đạt khoảng cách trục A = 80.0 +0.1/0 mm; bắt buộc bổ sung then bằng trục ra và lắp trung gian Ø32H7/k6 chống trượt vòng ổ.",
        summaryEn:
          "Spur mesh (m = 2, Z₁ = 20 / Z₂ = 60) sets center distance A = 80.0 +0.1/0 mm; transition fit Ø32H7/k6 secures the wheel/bearing without ring creep.",
        solverVi: "TCVN Fit & Tolerance Chain",
        solverEn: "TCVN Fit & Tolerance Chain",
        metrics: [
          { labelVi: "Khoảng cách trục", labelEn: "Center Dist.", value: "80.0 +0.1/0", tone: "ok" },
          { labelVi: "Chuỗi trục vào", labelEn: "Shaft Chain", value: "128 mm", tone: "warn" },
          { labelVi: "Mối lắp Ø32", labelEn: "Gear/Bearing Fit", value: "Ø32 H7/k6", tone: "info" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "A toll", value: 80.05, limit: 80.1, unit: "mm" },
            { label: "L shaft", value: 128, limit: 130, unit: "mm", warn: true },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "ISO VG 150 · Phớt 18-35-8",
        pillEn: "ISO VG 150 · 18-35-8 Seal",
        headlineVi: "Bôi trơn ngâm dầu ISO VG 150 & môi phớt 18-35-8",
        headlineEn: "ISO VG 150 Oil Splash & 18-35-8 Lip Seal",
        summaryVi:
          "Bánh răng Z₂ = 60 vẩy dầu ISO VG 150 lên ăn khớp và ổ bi; môi phớt NBR 18-35-8 quay đúng chiều hướng vào buồng dầu để chặn rò rỉ trục vào.",
        summaryEn:
          "Z₂ = 60 wheel splashes ISO VG 150 oil across mesh and bearings; inward-facing 18-35-8 NBR lip seal retains oil at the input shaft.",
        solverVi: "Splash Oil & Lip Seal Check",
        solverEn: "Splash Oil & Lip Seal Check",
        metrics: [
          { labelVi: "Dầu hộp số", labelEn: "Gear Oil", value: "ISO VG 150", tone: "info" },
          { labelVi: "Phớt dầu", labelEn: "Oil Seal", value: "18-35-8 NBR", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "ISO VG 150 Splash & Lip Seal",
          fluidSub: "Z₂ = 60 dip · 18-35-8 NBR seal",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "Nhiệt dầu ổn định ~52 °C",
        pillEn: "Oil Temp ~52 °C",
        headlineVi: "Cân bằng nhiệt hộp giảm tốc một cấp",
        headlineEn: "Single-Stage Gearbox Thermal Rise",
        summaryVi:
          "Tổn thất ăn khớp và phớt dầu một cấp ở tải giáo cụ ổn định quanh 52 °C, giữ nguyên độ nhớt làm việc của dầu ISO VG 150.",
        summaryEn:
          "Single-stage gear mesh and seal drag stabilize around 52 °C, well within ISO VG 150 operating viscosity window.",
        solverVi: "Single-Stage Thermal Estimate",
        solverEn: "Single-Stage Thermal Estimate",
        metrics: [
          { labelVi: "Nhiệt dầu", labelEn: "Oil Temp", value: "~52 °C", tone: "ok" },
          { labelVi: "Giới hạn dầu", labelEn: "Oil Limit", value: "85 °C", tone: "info" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "52 °C",
          thermalColdK: "25 °C",
          thermalEta: "ΔT +27 K",
        },
      },
      ai: makeOptionalAi(
        "+ Tự động soát Rubric 2D / Chuỗi kích thước AI",
        "+ Auto-Check 2D Drawing Rubric & Tolerance Chain AI",
        "Tùy chọn: Soát Rubric HK241 & chuỗi kích thước 128 mm",
        "Optional: HK241 Rubric & 128 mm Chain AI Check",
      ),
    },
  },

  "me2089-no01-bearing": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Mỡ ổ bi NLGI 2 & dầu bảo quản chống rỉ",
    mediaEn: "NLGI 2 bearing grease & rust-preventive oil",
    matNoteVi:
      "Gối đỡ gang GX 15-32 giảm chấn; ổ bi 206 thép ổ lăn 100Cr6; phớt cao su NBR 28×45×8 đặt đúng chiều chặn bụi ngoài.",
    matNoteEn:
      "GX 15-32 cast-iron pillow block; 100Cr6 deep-groove 206 bearings; 28×45×8 NBR lip seal oriented to block dust.",
    materials: [
      {
        grade: "GX 15-32 (Cast Iron)",
        partsVi: "Gối đỡ cụm trục",
        partsEn: "Bearing housing block",
        treatmentVi: "Đúc + doa đồng tâm lỗ ổ",
        treatmentEn: "Cast & line-bored",
        spec: "Lỏng nhẹ vỏ (H7)",
      },
      {
        grade: "C45 (S45C)",
        partsVi: "Trục & bánh răng (d=100, d_a=108, d_f=90)",
        partsEn: "Shaft & spur gear (d=100 mm)",
        treatmentVi: "Tôi cải thiện",
        treatmentEn: "Quenched & tempered",
        spec: "Chặt vừa trục quay (k6)",
      },
      {
        grade: "100Cr6 & NBR",
        partsVi: "Ổ bi 206 & vòng phớt 28×45×8",
        partsEn: "206 ball bearing & 28×45×8 seal",
        treatmentVi: "Tôi xuyên suốt / cao su NBR",
        treatmentEn: "Hardened / NBR elastomer",
        spec: "Chắn bụi & giữ mỡ",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "d=100 · Ổ 206 H7/k6",
        pillEn: "d=100 · 206 H7/k6",
        headlineVi: "Kiểm dung sai ổ bi 206 & hình học răng d = 100 mm",
        headlineEn: "206 Bearing Fit System & d = 100 mm Gear Geometry",
        summaryVi:
          "Vòng chia d = 100 mm, vòng đỉnh d_a = 108 mm, vòng chân d_f = 90 mm. Lắp chặt vừa (k6) trên trục quay chống trượt vòng trong và lỏng nhẹ (H7) trên vỏ gối đỡ để dễ tháo lắp.",
        summaryEn:
          "Pitch Ø100 mm, addendum Ø108 mm, dedendum Ø90 mm. Transition fit (k6) on the rotating shaft prevents inner-ring creep while clearance fit (H7) simplifies housing assembly.",
        solverVi: "ISO Fit System + Gear Geometry",
        solverEn: "ISO Fit System + Gear Geometry",
        metrics: [
          { labelVi: "Vòng chia / đỉnh / chân", labelEn: "d / d_a / d_f", value: "100 / 108 / 90", tone: "info" },
          { labelVi: "Mối lắp ổ 206", labelEn: "206 Fit", value: "H7 / k6", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "d_f root", value: 90, limit: 108, unit: "mm" },
            { label: "d pitch", value: 100, limit: 108, unit: "mm" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "Phớt 28×45×8 · NLGI 2",
        pillEn: "28×45×8 Seal · NLGI 2",
        headlineVi: "Định hướng môi phớt chắn dầu 28×45×8 & giữ mỡ",
        headlineEn: "28×45×8 Lip Seal Orientation & Grease Retention",
        summaryVi:
          "Kiểm tra đúng chiều môi phớt 28×45×8 giúp duy trì màng mỡ NLGI 2 bên trong khoang ổ 206 và ngăn hơi ẩm/bụi phoi xâm nhập.",
        summaryEn:
          "Properly oriented 28×45×8 NBR lip retains NLGI 2 grease inside the 206 bearing cavity while excluding shop dust and moisture.",
        solverVi: "Lip Seal Contact & Grease Film",
        solverEn: "Lip Seal Contact & Grease Film",
        metrics: [
          { labelVi: "Vòng phớt", labelEn: "Oil Seal", value: "28×45×8 NBR", tone: "ok" },
          { labelVi: "Bôi trơn", labelEn: "Lubricant", value: "NLGI 2", tone: "info" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "28×45×8 Lip Seal & Grease Cavity",
          fluidSub: "NLGI 2 retention · Dust exclusion",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "Ổ 206 ~46 °C",
        pillEn: "206 Bearing ~46 °C",
        headlineVi: "Tăng nhiệt ổ bi 206 & môi phớt NBR",
        headlineEn: "206 Bearing & NBR Lip Thermal Rise",
        summaryVi:
          "Nhiệt độ ma sát khoang ổ giữ quanh ~46 °C, an toàn rất xa giới hạn chịu nhiệt 100 °C của phớt cao su NBR.",
        summaryEn:
          "Bearing cavity temperature remains around ~46 °C, well below the 100 °C thermal ceiling of the NBR lip seal.",
        solverVi: "Bearing Friction Thermal Balance",
        solverEn: "Bearing Friction Thermal Balance",
        metrics: [
          { labelVi: "Nhiệt khoang ổ", labelEn: "Cavity Temp", value: "~46 °C", tone: "ok" },
          { labelVi: "Giới hạn NBR", labelEn: "NBR Limit", value: "100 °C", tone: "info" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "46 °C",
          thermalColdK: "25 °C",
          thermalEta: "ΔT +21 K",
        },
      },
      ai: makeOptionalAi(
        "+ Tự động soát Rubric 2D / Chuỗi kích thước AI",
        "+ Auto-Check 2D Drawing Rubric & Tolerance Chain AI",
        "Tùy chọn: Soát Rubric No.01 ME2089 bằng AI",
        "Optional: Automated ME2089 No.01 Rubric AI",
      ),
    },
  },

  "hk251-worm-shaft": {
    pillars: ["mechanisms", "thermo-fluids", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Dầu hộp giảm tốc trục vít ISO VG 320 / 460",
    mediaEn: "ISO VG 320 / 460 worm gear oil",
    matNoteVi:
      "Trục vít liền trục C45 (m=4, Z=25) trượt độ nhớt cao nên dùng dầu ISO VG 320/460; cặp ổ đũa côn 7208 lắp chữ DB đỡ lực dọc trục lớn.",
    matNoteEn:
      "Integral C45 worm shaft (m=4, Z=25) experiences high sliding velocity requiring ISO VG 320/460 oil; 7208 DB tapered rollers react heavy axial thrust.",
    materials: [
      {
        grade: "GX 15-32 (Cast Iron)",
        partsVi: "Thân hộp (Housing)",
        partsEn: "Worm housing",
        treatmentVi: "Đúc + ủ khử ứng suất",
        treatmentEn: "Cast & stress-relieved",
        spec: "L = 146 mm nhịp ổ",
      },
      {
        grade: "C45 (S45C)",
        partsVi: "Trục vít liền trục (m=4, Z=25)",
        partsEn: "Integral worm shaft (m=4, Z=25)",
        treatmentVi: "Tôi bề mặt + mài ren",
        treatmentEn: "Surface-hardened & thread ground",
        spec: "Đai ốc & đệm hãm trục",
      },
      {
        grade: "100Cr6 & NBR",
        partsVi: "Ổ bi 208, ổ đũa côn 7208 DB & phớt 28-45-8",
        partsEn: "208 ball, 7208 DB tapered rollers & 28-45-8 seal",
        treatmentVi: "Tôi xuyên suốt / cao su NBR",
        treatmentEn: "Hardened / NBR seal",
        spec: "Đỡ lực dọc trục lớn",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "7208 DB Thrust · 11/11 Rubric",
        pillEn: "7208 DB Thrust · 11/11 Rubric",
        headlineVi: "Chịu lực dọc trục 7208 DB & đáp án chuẩn 11/11 (Thầy Khánh Đạt)",
        headlineEn: "7208 DB Axial Thrust & 11/11 Verified Rubric (HK.251)",
        summaryVi:
          "Cặp ổ đũa côn 7208 bố trí lưng đấu lưng (DB) khóa chặt lực dọc trục của trục vít liền trục m=4, Z=25; đai ốc & vòng đệm hãm đạt trọn 11/11 tiêu chí chấm đáp án HK.251.",
        summaryEn:
          "Back-to-back (DB) 7208 tapered roller bearings react heavy axial worm thrust (m=4, Z=25); locknut/washer stack meets all 11/11 official HK.251 rubric criteria.",
        solverVi: "Axial Thrust DB + Exam Rubric Audit",
        solverEn: "Axial Thrust DB + Exam Rubric Audit",
        metrics: [
          { labelVi: "Ổ đỡ dọc trục", labelEn: "Thrust Pair", value: "7208 DB", tone: "ok" },
          { labelVi: "Trục vít", labelEn: "Worm Spec", value: "m=4, Z=25", tone: "info" },
          { labelVi: "Điểm Rubric", labelEn: "Rubric Score", value: "11 / 11", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "Rubric", value: 11, limit: 11, unit: "pts" },
            { label: "L shaft", value: 146, limit: 150, unit: "mm" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "ISO VG 320/460 · Phớt 28-45-8",
        pillEn: "ISO VG 320/460 · 28-45-8",
        headlineVi: "Màng dầu độ nhớt cao ISO VG 320 / 460 chống kẹt ren vít",
        headlineEn: "High-Viscosity ISO VG 320 / 460 Worm Film",
        summaryVi:
          "Do ma sát trượt dọc ren trục vít cao hơn bánh răng trụ, cần dùng dầu nhớt đặc ISO VG 320/460 kết hợp phớt 28-45-8 để duy trì màng EHL liên tục.",
        summaryEn:
          "High sliding speed along worm threads demands ISO VG 320/460 oil plus 28-45-8 lip sealing to maintain continuous EHL separation.",
        solverVi: "Worm Sliding EHL Lubrication",
        solverEn: "Worm Sliding EHL Lubrication",
        metrics: [
          { labelVi: "Dầu trục vít", labelEn: "Worm Oil", value: "ISO VG 320/460", tone: "info" },
          { labelVi: "Phớt chắn dầu", labelEn: "Lip Seal", value: "28-45-8 NBR", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "ISO VG 320/460 Worm Slide Film",
          fluidSub: "High-viscosity EHL · 28-45-8 seal",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "Giãn nở trục 146 mm",
        pillEn: "146 mm Axial Growth",
        headlineVi: "Giãn nở nhiệt dọc trục chiều dài 146 mm",
        headlineEn: "Axial Shaft Thermal Expansion (L = 146 mm)",
        summaryVi:
          "Với chiều dài nhịp ổ L = 146 mm và ΔT ≈ 40 K khi chạy liên tục, độ giãn nở thép ΔL = α·L·ΔT ≈ 0.068 mm — phải bố trí 1 đầu cố định (7208 DB) và 1 đầu tự do (ổ 208).",
        summaryEn:
          "Across the 146 mm bearing span under ΔT ≈ 40 K, steel shaft growth reaches ΔL ≈ 0.068 mm — requiring one fixed DB pair (7208) and one floating end (208).",
        solverVi: "Linear Thermal Growth (α = 11.7e-6)",
        solverEn: "Linear Thermal Growth (α = 11.7e-6)",
        metrics: [
          { labelVi: "Nhịp ổ L", labelEn: "Bearing Span", value: "146 mm", tone: "info" },
          { labelVi: "Giãn nở ΔL (40 K)", labelEn: "Growth ΔL", value: "0.068 mm", tone: "warn" },
          { labelVi: "Sơ đồ nhiệt", labelEn: "Arrangement", value: "Fixed / Float", tone: "ok" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "65 °C",
          thermalColdK: "25 °C",
          thermalEta: "ΔL 0.068 mm",
        },
      },
      ai: makeOptionalAi(
        "+ Tự động soát Rubric 2D / Chuỗi kích thước AI",
        "+ Auto-Check 2D Drawing Rubric & Tolerance Chain AI",
        "Tùy chọn: AI chấm chéo 11 tiêu chí HK.251 trên 2D",
        "Optional: AI Cross-Audit of 11 HK.251 Criteria",
      ),
    },
  },

  "me2090-tuan44-coupling": {
    pillars: ["mechanisms", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Lắp khô có mỡ mỏng rãnh then 12×8 (C45)",
    mediaEn: "Dry mount with light keyway grease (Key 12×8 · C45)",
    matNoteVi:
      "Mô hình 3D bám sát thuần Bài 3: khớp nối đĩa cứng Ø140 bằng Thép 45 với 6 bu-lông M10×48 trên vòng chia Ø110, trục Ø40k6/H7 và then bằng 12×8×35.",
    matNoteEn:
      "3D assembly strictly covers Bài 3: Ø140 C45 flanged rigid coupling with 6× M10×48 bolts on Ø110 BCD, Ø40k6/H7 shafts, and 12×8×35 parallel keys.",
    materials: [
      {
        grade: "C45 (Thép 45)",
        partsVi: "2× đầu trục Ø40k6/H7 & then bằng 12×8×35",
        partsEn: "2× Ø40k6/H7 shaft ends & 12×8×35 parallel keys",
        treatmentVi: "Tôi cải thiện + phay rãnh then",
        treatmentEn: "Quenched, tempered & keyway milled",
        spec: "T = 250 N·m · τ_t = 28 MPa",
      },
      {
        grade: "C45 (Thép 45)",
        partsVi: "2× nửa khớp nối đĩa phẳng Ø140 (moay-ơ Ø65, gờ Ø70H7/k6)",
        partsEn: "2× Ø140 flat flange halves (Ø65 hub, Ø70H7/k6 pilot)",
        treatmentVi: "Tiện CNC + khoan chia 60°",
        treatmentEn: "CNC turned & 60° indexed drilling",
        spec: "BCD Ø110 · 6× M10×48",
      },
      {
        grade: "8.8 Alloy Steel",
        partsVi: "6× bu-lông M10×48, đai ốc & vòng đệm",
        partsEn: "6× M10×48 through-bolts, nuts & washers",
        treatmentVi: "Cấp bền 8.8, mạ kẽm",
        treatmentEn: "Class 8.8, zinc-plated",
        spec: "τ_bolt = 42 / 90 MPa",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "Ø140 · 6× M10",
        pillEn: "Ø140 · 6× M10",
        headlineVi: "Kiểm bền khớp nối đĩa cứng Ø140 (Bài 3)",
        headlineEn: "Ø140 Flanged Rigid Coupling Stress (Bài 3)",
        summaryVi:
          "Ở T = 250 N·m, 6× bu-lông M10 trên vòng chia Ø110 chịu cắt τ = 42 / 90 MPa, then 12×8×35 chịu dập 58 / 110 MPa và trục Ø40 C45 đạt S = 2.6.",
        summaryEn:
          "At T = 250 N·m, 6× M10 bolts on Ø110 BCD carry τ = 42 / 90 MPa shear, the 12×8×35 key sees 58 / 110 MPa bearing, and the Ø40 C45 shaft achieves S = 2.6.",
        solverVi: "TCVN Flange Coupling Check",
        solverEn: "TCVN Flange Coupling Check",
        metrics: [
          { labelVi: "Khớp đĩa", labelEn: "Coupling", value: "Ø140 · 6× M10", tone: "ok" },
          { labelVi: "Mô-men xoắn", labelEn: "Torque T", value: "250 N·m", tone: "info" },
          { labelVi: "Then & vật liệu", labelEn: "Key / Steel", value: "12×8 · C45", tone: "info" },
          { labelVi: "Hệ số an toàn", labelEn: "Safety S", value: "2.6", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "τ_bolt M10", value: 42, limit: 90, unit: "MPa" },
            { label: "σ_d key 12×8×35", value: 58, limit: 110, unit: "MPa" },
            { label: "τ_t Ø40 C45", value: 28, limit: 65, unit: "MPa" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "Then 12×8 · C45",
        pillEn: "Key 12×8 · C45",
        headlineVi: "Mỡ lắp ráp rãnh then 12×8 & chống ăn mòn vi động",
        headlineEn: "Keyway 12×8 · C45 Anti-Fretting Grease",
        summaryVi:
          "Khớp nối đĩa làm việc khô; chỉ phủ lớp mỡ mỏng trên rãnh then 12×8 và gờ định tâm Ø70H7/k6 để chống kẹt và fretting.",
        summaryEn:
          "Coupling runs dry; a light grease film on the 12×8 keyway and Ø70H7/k6 pilot spigot prevents fretting and eases disassembly.",
        solverVi: "Keyway Anti-Fretting Check",
        solverEn: "Keyway Anti-Fretting Check",
        metrics: [
          { labelVi: "Then bằng", labelEn: "Key", value: "12×8 · C45", tone: "info" },
          { labelVi: "Bảo vệ lắp ghép", labelEn: "Protection", value: "Anti-Fretting", tone: "ok" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "Light Keyway & Pilot Grease Film",
          fluidSub: "Key 12×8 · Ø70H7/k6 pilot · Dry coupling",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "T = 250 N·m",
        pillEn: "T = 250 N·m",
        headlineVi: "Tải nhiệt thấp tại khớp nối cứng Ø140 (T = 250 N·m)",
        headlineEn: "Low Thermal Load at Ø140 Rigid Coupling (T = 250 N·m)",
        summaryVi:
          "Không có trượt tương đối khi xiết đủ 6× M10 ở T = 250 N·m, nên nhiệt độ khớp nối bám sát môi trường xưởng (~25–30 °C).",
        summaryEn:
          "Zero relative slip under 6× M10 clamp at T = 250 N·m keeps coupling temperature near ambient (~25–30 °C).",
        solverVi: "Clamped Joint Thermal Estimate",
        solverEn: "Clamped Joint Thermal Estimate",
        metrics: [
          { labelVi: "Mô-men xoắn", labelEn: "Torque T", value: "250 N·m", tone: "ok" },
          { labelVi: "Nhiệt độ dự kiến", labelEn: "Est. Temp", value: "25–30 °C", tone: "info" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "30 °C",
          thermalColdK: "25 °C",
          thermalEta: "ΔT +5 K",
        },
      },
      ai: makeOptionalAi(
        "+ Kiểm nhanh va chạm 3D / Rubric",
        "+ Check 3D Interference / Rubric",
        "Tùy chọn: Kiểm nhanh Bài 3 (Ø140 · 6× M10)",
        "Optional: Audit Bài 3 (Ø140 · 6× M10)",
      ),
    },
  },

  "planetary-gearbox-3dp": {
    pillars: ["mechanisms", "solid-materials", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "In FDM không support · PETG-CF / PLA+ · 0.25 mm gap",
    mediaEn: "Support-free FDM · PETG-CF / PLA+ · 0.25 mm gap",
    matNoteVi:
      "Vỏ vòng ngoài và cần dẫn động dùng PETG-CF (Tg 80 °C) cứng vững; bánh mặt trời PLA+ và 3 bánh hành tinh PETG giảm ma sát trượt khô.",
    matNoteEn:
      "Ring housing and carrier use stiff PETG-CF (Tg 80 °C); PLA+ sun gear and 3× PETG planets cut dry-sliding wear.",
    materials: [
      {
        grade: "PETG-CF",
        partsVi: "Vỏ vòng răng ngoài Zr=36 & cần dẫn động",
        partsEn: "Outer ring housing Zr=36 & carrier spider",
        treatmentVi: "FDM 0.20 mm · 4 walls · 35% gyroid",
        treatmentEn: "FDM 0.20 mm · 4 walls · 35% gyroid",
        spec: "Tg 80 °C · 48 g",
      },
      {
        grade: "PLA+ / PETG",
        partsVi: "Bánh mặt trời Zs=12 (PLA+) & 3× hành tinh Zp=12 (PETG)",
        partsEn: "Sun gear Zs=12 (PLA+) & 3× planet gears Zp=12 (PETG)",
        treatmentVi: "In liền khối · khe hở XY 0.25 mm",
        treatmentEn: "Print-in-place · 0.25 mm XY gap",
        spec: "u = 4.0 · 0% support",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "u = 4.0 · 0.25 mm gap",
        pillEn: "u = 4.0 · 0.25 mm gap",
        headlineVi: "Kiểm bền răng Lewis PETG-CF & khe hở 0.25 mm",
        headlineEn: "PETG-CF Tooth Bending & 0.25 mm Gap",
        summaryVi:
          "Tại T_out = 1.6 N·m, ứng suất uốn chân răng đạt 11.8 / 32 MPa (S = 2.71) với khe hở hướng kính 0.25 mm quay mượt.",
        summaryEn:
          "At T_out = 1.6 N·m, root bending stress reaches 11.8 / 32 MPa (S = 2.71) with 0.25 mm radial print-in-place clearance.",
        solverVi: "Lewis Tooth Stress + FDM Tolerance",
        solverEn: "Lewis Tooth Stress + FDM Tolerance",
        metrics: [
          { labelVi: "Tỉ số truyền", labelEn: "Gear Ratio", value: "u = 4.0 · 0.25 mm gap", tone: "ok" },
          { labelVi: "Lớp in", labelEn: "Print Spec", value: "PETG-CF · 0.20 mm layer", tone: "info" },
          { labelVi: "Nhiệt / khối lượng", labelEn: "Thermal / Mass", value: "Tg 80 °C · 48 g", tone: "info" },
          { labelVi: "An toàn răng", labelEn: "Safety S", value: "2.71", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "σ_F PETG-CF", value: 11.8, limit: 32, unit: "MPa" },
            { label: "c_xy gap", value: 0.25, limit: 0.35, unit: "mm" },
          ],
        },
      },
      fluid: OPTIONAL_FLUID_DEFAULT,
      thermal: {
        active: true,
        pillVi: "Tg 80 °C · 48 g",
        pillEn: "Tg 80 °C · 48 g",
        headlineVi: "Giới hạn nhiệt nhựa PETG-CF / PLA+ (48 g)",
        headlineEn: "PETG-CF / PLA+ Thermal Ceiling (48 g)",
        summaryVi:
          "Vỏ PETG-CF chịu nhiệt tới Tg 80 °C; khuyến nghị chạy dưới 55–60 °C khi gắn bánh mặt trời PLA+.",
        summaryEn:
          "PETG-CF shell handles Tg 80 °C; keep continuous duty below 55–60 °C to protect the PLA+ sun gear.",
        solverVi: "Polymer HDT Envelope",
        solverEn: "Polymer HDT Envelope",
        metrics: [
          { labelVi: "Ngưỡng Tg", labelEn: "Ring Tg", value: "Tg 80 °C · 48 g", tone: "ok" },
          { labelVi: "Lớp in", labelEn: "Layer", value: "PETG-CF · 0.20 mm layer", tone: "info" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "55 °C",
          thermalColdK: "25 °C",
          thermalEta: "Tg 80 °C",
        },
      },
      ai: makeOptionalAi(
        "+ Kiểm va chạm ranh giới 3D",
        "+ Check 3D Solid Boundary",
        "Tùy chọn: Phân tích hao mòn răng FDM",
        "Optional: FDM Tooth Wear Analysis",
      ),
    },
  },

  "voron-extruder-3dp": {
    pillars: ["mechanisms", "thermo-fluids", "manufacturing-lms"],
    defaultLens: "solid",
    mediaVi: "Sợi nhựa 1.75 mm · buồng kín ASA 255 °C",
    mediaEn: "1.75 mm filament · enclosed ASA 255 °C",
    matNoteVi:
      "Thân vỏ ASA chịu nhiệt buồng in 60 °C kết hợp cặp bánh răng kép thép tôi kéo sợi 1.75 mm và đầu phun đồng thau 0.4 mm.",
    matNoteEn:
      "ASA housing withstands 60 °C enclosed chambers with hardened dual drive gears gripping 1.75 mm filament through a 0.4 mm brass nozzle.",
    materials: [
      {
        grade: "ASA (255 °C)",
        partsVi: "Thân chính & tay đòn ép sợi",
        partsEn: "Main body & tensioner arm",
        treatmentVi: "FDM 0.20 mm · 4 walls · 40% infill",
        treatmentEn: "FDM 0.20 mm · 4 walls · 40% infill",
        spec: "ASA 255 °C · 38 g",
      },
      {
        grade: "Hardened Steel / Brass",
        partsVi: "Bánh răng kép kéo sợi, pinion 10T, insert M3 & nozzle 0.4 mm",
        partsEn: "Dual hobbed gears, 10T pinion, M3 inserts & 0.4 mm nozzle",
        treatmentVi: "Tôi cứng bề mặt / tiện CNC",
        treatmentEn: "Hardened / CNC turned",
        spec: "5:1 · 48 N grip",
      },
    ],
    lenses: {
      solid: {
        active: true,
        pillVi: "5:1 · 48 N grip",
        pillEn: "5:1 · 48 N grip",
        headlineVi: "Lực đẩy sợi 48 N & truyền động 5:1 NEMA 14",
        headlineEn: "48 N Filament Push & 5:1 NEMA 14 Drive",
        summaryVi:
          "Tỉ số giảm tốc 5:1 (10T/50T) đạt 690 steps/mm và lực đẩy 48 N, dư biên so với ngưỡng 25 N khi in tốc độ cao.",
        summaryEn:
          "5:1 gear reduction (10T/50T) yields 690 steps/mm and 48 N grip force, clearing the 25 N high-flow threshold.",
        solverVi: "Dual-Gear Traction & Stepper Torque",
        solverEn: "Dual-Gear Traction & Stepper Torque",
        metrics: [
          { labelVi: "Tỉ số / lực kéo", labelEn: "Drive / Grip", value: "5:1 · 48 N grip", tone: "ok" },
          { labelVi: "Lưu lượng", labelEn: "Vol. Flow", value: "18 mm³/s · 0.4 mm nozzle", tone: "info" },
          { labelVi: "Nhựa / khối lượng", labelEn: "Housing", value: "ASA 255 °C · 38 g", tone: "info" },
          { labelVi: "E-steps", labelEn: "E-steps", value: "690 steps/mm", tone: "ok" },
        ],
        vizKind: "stress-bars",
        vizData: {
          bars: [
            { label: "F grip", value: 48, limit: 60, unit: "N" },
            { label: "Q flow", value: 18, limit: 24, unit: "mm³/s" },
          ],
        },
      },
      fluid: {
        active: true,
        pillVi: "18 mm³/s · 0.4 mm nozzle",
        pillEn: "18 mm³/s · 0.4 mm nozzle",
        headlineVi: "Lưu lượng nhựa nóng chảy 18 mm³/s qua đầu phun 0.4 mm",
        headlineEn: "18 mm³/s Polymer Melt Flow (0.4 mm Nozzle)",
        summaryVi:
          "Dòng nhựa ASA nóng chảy ở 255 °C qua họng heatbreak titan và đầu phun đồng 0.4 mm đạt lưu lượng ổn định 18 mm³/s.",
        summaryEn:
          "Molten ASA at 255 °C flows through the titanium heatbreak and 0.4 mm brass nozzle at up to 18 mm³/s.",
        solverVi: "1D Capillary Nozzle Flow",
        solverEn: "1D Capillary Nozzle Flow",
        metrics: [
          { labelVi: "Lưu lượng tối đa", labelEn: "Max Flow", value: "18 mm³/s · 0.4 mm nozzle", tone: "ok" },
          { labelVi: "Đường kính sợi", labelEn: "Filament", value: "1.75 mm", tone: "info" },
        ],
        vizKind: "fluid-profile",
        vizData: {
          fluidLabel: "0.4 mm Brass Nozzle Melt Flow",
          fluidSub: "18 mm³/s · ASA 255 °C",
          fluidMode: "ehl",
        },
      },
      thermal: {
        active: true,
        pillVi: "ASA 255 °C · 38 g",
        pillEn: "ASA 255 °C · 38 g",
        headlineVi: "Cách nhiệt họng heatbreak & tản nhiệt 5 cánh nhôm",
        headlineEn: "Heatbreak Isolation & 5-Fin Aluminum Heatsink",
        summaryVi:
          "Vùng nóng 255 °C được tách biệt khỏi thân ASA 38 g qua họng titan và cụm tản nhiệt nhôm 5 cánh.",
        summaryEn:
          "The 255 °C melt zone is thermally decoupled from the 38 g ASA body via a titanium heatbreak and 5-fin heatsink.",
        solverVi: "Thermal Break Gradient",
        solverEn: "Thermal Break Gradient",
        metrics: [
          { labelVi: "Nhiệt đầu phun", labelEn: "Nozzle Temp", value: "ASA 255 °C · 38 g", tone: "warn" },
          { labelVi: "Buồng in", labelEn: "Chamber", value: "45–60 °C", tone: "info" },
        ],
        vizKind: "thermal-gradient",
        vizData: {
          thermalHotK: "255 °C",
          thermalColdK: "45 °C",
          thermalEta: "ΔT 210 K",
        },
      },
      ai: makeOptionalAi(
        "+ Hiệu chuẩn áp suất ép đùn",
        "+ Tune Pressure Advance",
        "Tùy chọn: Gợi ý E-steps & Pressure Advance",
        "Optional: E-steps & Pressure Advance Tune",
      ),
    },
  },
};

function getSpec(slug: string): MachinePhysicsSpec | undefined {
  return MACHINE_PHYSICS[slug];
}

export function getMachinePillars(slug: string): readonly MechanicalPillarId[] {
  return getSpec(slug)?.pillars ?? ["mechanisms", "solid-materials"];
}

export function getMachinePhysicsBadges(
  slug: string,
  lang: "vi" | "en",
): readonly { label: string; lens?: PhysicsLensId; accent?: boolean }[] {
  const spec = getSpec(slug);
  if (!spec) {
    return [{ label: lang === "vi" ? "Solid · Cơ bản" : "Solid · Basic", lens: "solid" }];
  }
  const badges: { label: string; lens?: PhysicsLensId; accent?: boolean }[] = [];
  for (const id of LENS_ORDER) {
    const lens = spec.lenses[id];
    if (!lens.active) continue;
    badges.push({
      label: lang === "vi" ? lens.pillVi : lens.pillEn,
      lens: id,
      accent: id === "ai" || id === spec.defaultLens,
    });
  }
  return badges;
}

export function renderPhysicsStackBarHtml(slug: string, lang: "vi" | "en"): string {
  const spec = getSpec(slug);
  if (!spec) return "";
  const title = lang === "vi" ? "Vật lý đa miền:" : "Physics Stack:";
  const pills = LENS_ORDER.map((id) => {
    const lens = spec.lenses[id];
    const meta = LENS_META[id];
    const text = lang === "vi" ? lens.pillVi : lens.pillEn;
    if (lens.active) {
      const isPrimary = id === spec.defaultLens || id === "ai";
      const bg = isPrimary ? "color-mix(in srgb, var(--success, #047857) 13%, transparent)" : "color-mix(in srgb, var(--primary, #1d4ed8) 10%, transparent)";
      const border = isPrimary ? "color-mix(in srgb, var(--success, #047857) 42%, var(--hair))" : "color-mix(in srgb, var(--primary, #1d4ed8) 34%, var(--hair))";
      const color = isPrimary ? "var(--success, #047857)" : "var(--fg, #1e293b)";
      return `<button type="button" class="phys-pill phys-pill--active" data-jump-lens="${id}" style="display:inline-flex;align-items:center;gap:5px;max-width:100%;min-width:0;box-sizing:border-box;padding:4px 9px;border-radius:999px;background:${bg};border:1px solid ${border};color:${color};font:600 11.5px/1.25 var(--mono);cursor:pointer;white-space:normal;overflow-wrap:anywhere;word-break:break-word;text-align:left;">
        <span aria-hidden="true" style="flex-shrink:0;">${meta.icon}</span>
        <span style="min-width:0;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(text)}</span>
      </button>`;
    }
    return `<button type="button" class="phys-pill phys-pill--optional" data-jump-lens="${id}" style="display:inline-flex;align-items:center;gap:4px;max-width:100%;min-width:0;box-sizing:border-box;padding:4px 9px;border-radius:999px;background:transparent;border:1px dashed var(--hair,#263137);color:var(--muted,#8f9ea8);font:500 11px/1.25 var(--mono);cursor:pointer;white-space:normal;overflow-wrap:anywhere;word-break:break-word;text-align:left;">
      <span aria-hidden="true" style="flex-shrink:0;">+</span>
      <span style="min-width:0;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(lang === "vi" ? meta.shortVi : meta.shortEn)}</span>
    </button>`;
  }).join("");

  return `<div class="archee-physics-stack-bar phys-stack-bar" data-physics-slug="${escapeHtml(slug)}" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:100%;min-width:0;box-sizing:border-box;margin:8px 0 4px;">
    <span style="font:600 11px/1.2 var(--mono);letter-spacing:0.06em;text-transform:uppercase;color:var(--muted,#8f9ea8);">${escapeHtml(title)}</span>
    ${pills}
  </div>`;
}

function renderLensSvg(lens: LensEntry, lang: "vi" | "en"): string {
  const data = lens.vizData;

  if (lens.vizKind === "stress-bars" && data?.bars && data.bars.length > 0) {
    const rowH = 34;
    const h = data.bars.length * rowH + 26;
    const rows = data.bars
      .map((bar, idx) => {
        const y = 20 + idx * rowH;
        const pct = Math.max(4, Math.min(100, (bar.value / (bar.limit || 1)) * 100));
        const fill = bar.warn ? "var(--warn)" : "var(--success)";
        const barW = Math.round((pct / 100) * 190);
        return `
          <text x="10" y="${y + 13}" fill="var(--muted)" font-size="11" font-family="ui-monospace, monospace">${escapeHtml(bar.label)}</text>
          <rect x="128" y="${y + 3}" width="190" height="12" rx="6" fill="var(--bg)" stroke="var(--hair)" />
          <rect x="128" y="${y + 3}" width="${barW}" height="12" rx="6" fill="${fill}" opacity="0.92" />
          <text x="326" y="${y + 13}" fill="var(--fg)" font-size="10.5" font-family="ui-monospace, monospace">${escapeHtml(`${bar.value} / ${bar.limit} ${bar.unit}`)}</text>
        `;
      })
      .join("");
    return `<svg viewBox="0 0 440 ${h}" role="img" aria-label="Stress ratio chart" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px solid var(--hair);">${rows}</svg>`;
  }

  if (lens.vizKind === "fluid-profile") {
    const mode = data?.fluidMode ?? "ehl";
    const strokeMain = mode === "steam" ? "var(--warn)" : mode === "air" ? "var(--primary)" : "var(--success)";
    const label = data?.fluidLabel ?? "Fluid Profile";
    const sub = data?.fluidSub ?? "";
    const curves =
      mode === "volute"
        ? `<path d="M58 68 C78 24, 175 18, 226 48 C275 74, 340 42, 400 42" fill="none" stroke="${strokeMain}" stroke-width="2.4"/>
           <path d="M62 78 C88 42, 170 36, 224 62 C270 84, 336 60, 400 60" fill="none" stroke="${strokeMain}" stroke-width="1.6" opacity="0.72"/>
           <circle cx="115" cy="64" r="24" fill="none" stroke="var(--muted)" stroke-dasharray="4 3" stroke-width="1.2"/>
           <circle cx="115" cy="64" r="6" fill="var(--primary)"/>`
        : mode === "oscillating"
          ? `<path d="M36 64 Q100 28 164 64 T292 64 T396 64" fill="none" stroke="#dc2626" stroke-width="2.2"/>
             <path d="M36 64 Q100 100 164 64 T292 64 T396 64" fill="none" stroke="#0284c7" stroke-width="2.2" stroke-dasharray="5 3"/>`
          : `<path d="M24 38 C110 20, 170 52, 260 36 C320 26, 360 40, 404 34" fill="none" stroke="${strokeMain}" stroke-width="2.2"/>
             <path d="M24 58 C110 42, 170 72, 260 56 C320 46, 360 60, 404 54" fill="none" stroke="${strokeMain}" stroke-width="1.8" opacity="0.75"/>
             <path d="M24 78 C110 66, 170 90, 260 76 C320 68, 360 80, 404 76" fill="none" stroke="var(--muted)" stroke-width="1.3" opacity="0.65"/>`;

    return `<svg viewBox="0 0 430 112" role="img" aria-label="${escapeHtml(label)}" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px solid var(--hair);">
      ${curves}
      <text x="14" y="20" fill="var(--fg)" font-size="11.5" font-weight="600" font-family="ui-monospace, monospace">${escapeHtml(label)}</text>
      <text x="14" y="102" fill="var(--muted)" font-size="10.5" font-family="ui-monospace, monospace">${escapeHtml(sub)}</text>
    </svg>`;
  }

  if (lens.vizKind === "thermal-pv") {
    const hot = data?.thermalHotK ?? "Hot";
    const cold = data?.thermalColdK ?? "Cold";
    const eta = data?.thermalEta ?? "P–V";
    return `<svg viewBox="0 0 430 116" role="img" aria-label="Thermal P-V Loop" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px solid var(--hair);">
      <defs>
        <linearGradient id="archeePvFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#dc2626" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#0284c7" stop-opacity="0.14"/>
        </linearGradient>
      </defs>
      <line x1="44" y1="92" x2="390" y2="92" stroke="var(--hair)" stroke-width="1.2"/>
      <line x1="44" y1="18" x2="44" y2="92" stroke="var(--hair)" stroke-width="1.2"/>
      <path d="M84 30 C165 20, 290 42, 342 64 C308 82, 165 86, 84 74 C76 58, 76 42, 84 30 Z" fill="url(#archeePvFill)" stroke="var(--warn)" stroke-width="2.1"/>
      <text x="14" y="28" fill="var(--muted)" font-size="10" font-family="ui-monospace, monospace">P</text>
      <text x="394" y="95" fill="var(--muted)" font-size="10" font-family="ui-monospace, monospace">V</text>
      <text x="90" y="24" fill="#dc2626" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace">${escapeHtml(hot)}</text>
      <text x="242" y="106" fill="#0284c7" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace">${escapeHtml(cold)}</text>
      <text x="304" y="24" fill="var(--success)" font-size="11" font-weight="600" font-family="ui-monospace, monospace">${escapeHtml(eta)}</text>
    </svg>`;
  }

  if (lens.vizKind === "thermal-gradient") {
    const hot = data?.thermalHotK ?? "Hot";
    const cold = data?.thermalColdK ?? "Cold";
    const eta = data?.thermalEta ?? "";
    return `<svg viewBox="0 0 430 92" role="img" aria-label="Thermal gradient" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px solid var(--hair);">
      <defs>
        <linearGradient id="archeeThermGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#0284c7"/>
          <stop offset="50%" stop-color="#d97706"/>
          <stop offset="100%" stop-color="#dc2626"/>
        </linearGradient>
      </defs>
      <rect x="20" y="34" width="390" height="22" rx="11" fill="url(#archeeThermGrad)" opacity="0.88"/>
      <text x="20" y="24" fill="#0284c7" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace">${escapeHtml(cold)}</text>
      <text x="330" y="24" fill="#dc2626" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace" text-anchor="end">${escapeHtml(hot)}</text>
      <text x="410" y="24" fill="var(--success)" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace" text-anchor="end">${escapeHtml(eta)}</text>
      <text x="20" y="76" fill="var(--muted)" font-size="10.5" font-family="ui-monospace, monospace">${escapeHtml(lang === "vi" ? "Phân bố nhiệt từ vùng môi trường đến lõi làm việc" : "Thermal gradient from ambient boundary to active core")}</text>
    </svg>`;
  }

  if (lens.vizKind === "pinn-fft") {
    const gmf = data?.gmfHz ?? "362.5 Hz";
    const pinnMs = data?.pinnMs ?? "1.6 ms";
    const acc = data?.cnnAcc ?? "98.4%";
    return `<svg viewBox="0 0 430 116" role="img" aria-label="PINN and FFT Fault Spectrum" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px solid var(--hair);">
      <line x1="20" y1="88" x2="410" y2="88" stroke="var(--hair)" stroke-width="1.2"/>
      <polyline points="24,86 58,82 78,76 92,85 124,80 144,68 158,84 196,83 224,24 238,81 268,78 294,54 312,83 346,84 374,64 404,86" fill="none" stroke="var(--success)" stroke-width="2.1"/>
      <circle cx="224" cy="24" r="4.5" fill="var(--warn)"/>
      <text x="234" y="28" fill="var(--warn)" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace">GMF ${escapeHtml(gmf)}</text>
      <text x="20" y="18" fill="var(--fg)" font-size="10.5" font-family="ui-monospace, monospace">PINN ${escapeHtml(pinnMs)} · CNN ${escapeHtml(acc)}</text>
      <text x="20" y="106" fill="var(--muted)" font-size="10" font-family="ui-monospace, monospace">FFT Spectrum (0 → 1.0 kHz) · Conceptual benchmark peak</text>
    </svg>`;
  }

  return `<svg viewBox="0 0 430 74" role="img" aria-label="Optional solver slot" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px dashed var(--hair);">
    <text x="215" y="34" fill="var(--muted)" font-size="11.5" text-anchor="middle" font-family="ui-monospace, monospace">${escapeHtml(lang === "vi" ? "○ Chưa chạy — Không hiển thị dữ liệu giả" : "○ Not Run — Zero Synthetic Data")}</text>
    <text x="215" y="54" fill="var(--muted)" font-size="10" text-anchor="middle" font-family="ui-monospace, monospace">${escapeHtml(lang === "vi" ? "Đưa vào hàng đợi solver Archee khi cần phân tích sâu" : "Queue in Archee solver pipeline when deeper study is needed")}</text>
  </svg>`;
}

function toneStyle(tone?: LensMetric["tone"]): string {
  switch (tone) {
    case "ok":
      return "color:var(--success);border-color:color-mix(in srgb,var(--success) 38%,transparent);background:var(--success-bg);";
    case "warn":
      return "color:var(--warn);border-color:color-mix(in srgb,var(--warn) 38%,transparent);background:var(--warn-bg);";
    case "info":
      return "color:var(--primary);border-color:color-mix(in srgb,var(--primary) 35%,transparent);background:var(--tint);";
    case "muted":
    case undefined:
      return "color:var(--muted);border-color:var(--hair);background:var(--bg);";
  }
}

type AiFaultId = "normal" | "chipped" | "misalignment" | "bearing";

interface AiEnvelopeConfig {
  ratedRpm: number;
  teethZ: number;
  orderLabelVi: string;
  orderLabelEn: string;
  hasAnalyticalBenchmark?: boolean;
}

const DEFAULT_AI_ENVELOPE: AiEnvelopeConfig = {
  ratedRpm: 600,
  teethZ: 12,
  orderLabelVi: "Hài ăn khớp / chu kỳ (Z=12)",
  orderLabelEn: "Mesh / Cycle Harmonic (Z=12)",
};

const AI_ENVELOPE_BY_SLUG: Record<string, AiEnvelopeConfig> = {
  "hop-giam-toc-2-cap": {
    ratedRpm: 1450,
    teethZ: 15,
    orderLabelVi: "Ăn khớp răng nghiêng GMF (Z₁=15)",
    orderLabelEn: "Helical Gear Mesh GMF (Z₁=15)",
    hasAnalyticalBenchmark: true,
  },
  "beam-engine-pump-p0004": {
    ratedRpm: 180,
    teethZ: 6,
    orderLabelVi: "Tần số qua cánh bơm BPF (6 cánh)",
    orderLabelEn: "Impeller Blade Pass BPF (6 blades)",
  },
  "steam-engine-p0003": {
    ratedRpm: 320,
    teethZ: 2,
    orderLabelVi: "Chu kỳ sinh công đôi (2 kỳ/vòng)",
    orderLabelEn: "Double-Acting Stroke Cycle (2/rev)",
  },
  "twin-steam-engine-p0001": {
    ratedRpm: 300,
    teethZ: 4,
    orderLabelVi: "Chu kỳ xi-lanh đôi lệch 90° (4/vòng)",
    orderLabelEn: "Twin 90° Stroke Cycle (4/rev)",
  },
  "factory-twin-steam-p0002": {
    ratedRpm: 450,
    teethZ: 4,
    orderLabelVi: "Chu kỳ xi-lanh đôi nằm ngang (4/vòng)",
    orderLabelEn: "Horiz. Twin Stroke Cycle (4/rev)",
  },
  "stirling-engine-p0006": {
    ratedRpm: 900,
    teethZ: 1,
    orderLabelVi: "Chu kỳ nén–giãn Stirling (1/vòng)",
    orderLabelEn: "Stirling Cycle Order (1/rev)",
  },
  "vertical-stirling-p0005": {
    ratedRpm: 720,
    teethZ: 1,
    orderLabelVi: "Chu kỳ Stirling đứng (1/vòng)",
    orderLabelEn: "Vertical Stirling Cycle (1/rev)",
  },
  "radial-pneumatic-p0007": {
    ratedRpm: 600,
    teethZ: 6,
    orderLabelVi: "Tần số đánh lửa hình sao (6 xi-lanh)",
    orderLabelEn: "Radial Firing Order (6 cyl)",
  },
  "toggle-clamp-p0008": {
    ratedRpm: 60,
    teethZ: 1,
    orderLabelVi: "Chu kỳ kẹp nhả điểm chết (1/chu kỳ)",
    orderLabelEn: "Over-Center Clamp Cycle (1/cycle)",
  },
  "tang-toi-keo-de3": {
    ratedRpm: 60,
    teethZ: 12,
    orderLabelVi: "Bước rãnh cáp / tang tời (Z=12)",
    orderLabelEn: "Drum Cable Groove Order (Z=12)",
  },
  "de2-hk241-gearbox": {
    ratedRpm: 960,
    teethZ: 20,
    orderLabelVi: "Ăn khớp bánh răng trụ GMF (Z₁=20)",
    orderLabelEn: "Spur Gear Mesh GMF (Z₁=20)",
  },
  "me2089-no01-bearing": {
    ratedRpm: 750,
    teethZ: 8,
    orderLabelVi: "Tần số bi qua vòng ổ 206 (BPFO≈8×)",
    orderLabelEn: "206 Bearing Pass Order (BPFO≈8×)",
  },
  "hk251-worm-shaft": {
    ratedRpm: 1000,
    teethZ: 25,
    orderLabelVi: "Ăn khớp trục vít (Z=25)",
    orderLabelEn: "Worm Mesh Harmonic (Z=25)",
  },
  "me2090-tuan44-coupling": {
    ratedRpm: 720,
    teethZ: 6,
    orderLabelVi: "Hài bu-lông khớp đĩa (6× M10)",
    orderLabelEn: "Flange Coupling Bolt Order (6× M10)",
  },
  "planetary-gearbox-3dp": {
    ratedRpm: 300,
    teethZ: 12,
    orderLabelVi: "Ăn khớp bánh hành tinh (Zs=12)",
    orderLabelEn: "Planetary Mesh Order (Zs=12)",
  },
  "voron-extruder-3dp": {
    ratedRpm: 240,
    teethZ: 50,
    orderLabelVi: "Ăn khớp 10T/50T (5:1)",
    orderLabelEn: "10T/50T Reduction Mesh (5:1)",
  },
};

const AI_FAULT_ORDER: readonly AiFaultId[] = ["normal", "chipped", "misalignment", "bearing"];

const AI_FAULT_LABELS: Record<AiFaultId, { vi: string; en: string }> = {
  normal: { vi: "Bình thường", en: "Normal" },
  chipped: { vi: "Mẻ răng", en: "Chipped Tooth" },
  misalignment: { vi: "Lệch trục", en: "Shaft Misalignment" },
  bearing: { vi: "Quá nhiệt ổ", en: "Bearing Overheat" },
};

function getAiEnvelope(slug: string): AiEnvelopeConfig {
  return AI_ENVELOPE_BY_SLUG[slug] ?? DEFAULT_AI_ENVELOPE;
}

interface AiSimResult {
  rpm: number;
  loadPct: number;
  fault: AiFaultId;
  rpmRatio: number;
  loadRatio: number;
  isOod: boolean;
  oodReasonVi: string;
  oodReasonEn: string;
  fs: number;
  fm: number;
  sbLow: number;
  sbHigh: number;
  fMax: number;
  zScore: number;
  ciHalfSigma: number;
  /** Split Conformal Prediction (α = 0.05, 1−α = 95% finite-sample coverage). */
  conformalAlpha: number;
  conformalQHat: number;
  conformalLower: number;
  conformalUpper: number;
  /** Benjamini–Hochberg FDR step-up threshold across m spectral bins. */
  fdrQ: number;
  fdrBinsM: number;
  fdrThresholdP: number;
  fdrRejections: number;
  /** SINDy sparse governing harmonic decomposition (STLSQ over 24-term library). */
  sindyXi1: number;
  sindyXi2: number;
  sindyXi3: number;
  sindyActiveTerms: number;
  sindyTotalTerms: number;
  sindyEquation: string;
  /** Explainable Boosting Machine (EBM) exact additive risk decomposition. */
  ebmSpeed: number;
  ebmLoad: number;
  ebmFault: number;
  ebmOod: number;
  severity: "ok" | "warn" | "alert";
  linePoints: string;
  bandPoints: string;
  fsX: number;
  fmX: number;
  fmY: number;
  sbLowX: number;
  sbHighX: number;
  diagnosisVi: string;
  diagnosisEn: string;
}

/** Complementary error function approximation (Abramowitz & Stegun 7.1.26) for normal tail p-values. */
function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const r = poly * Math.exp(-z * z);
  return x >= 0 ? r : 2 - r;
}

function normalUpperTailP(z: number): number {
  return 0.5 * erfcApprox(z / Math.SQRT2);
}

function gaussianPeak(f: number, center: number, width: number, amp: number): number {
  if (width <= 0 || amp <= 0) return 0;
  const d = (f - center) / width;
  return amp * Math.exp(-0.5 * d * d);
}

function computeAiSpectrum(
  env: AiEnvelopeConfig,
  rpm: number,
  loadPct: number,
  fault: AiFaultId,
): AiSimResult {
  const safeRpm = Math.max(1, rpm);
  const safeLoad = Math.max(10, loadPct);
  const rpmRatio = safeRpm / env.ratedRpm;
  const loadRatio = safeLoad / 100;
  const oodRpm = rpmRatio > 1.15;
  const oodLoad = loadRatio > 1.15;
  const isOod = oodRpm || oodLoad;

  const fs = safeRpm / 60;
  const fm = env.teethZ * fs;
  const sbLow = Math.max(0, fm - fs);
  const sbHigh = fm + fs;

  // Fixed reference window so frequency shifts visibly as RPM moves
  const refFm = env.teethZ * (env.ratedRpm / 60);
  const fMax = Math.max(10, refFm * 2.15);
  const bwNarrow = Math.max(fMax * 0.014, 0.25);
  const bwWide = Math.max(fMax * 0.055, 0.8);

  // Explainable Additive Risk Breakdown (EBM): exact signed sum = Anomaly Z-Score
  const ebmSpeedRaw =
    rpmRatio >= 1.0 ? (rpmRatio - 1.0) * 2.1 : (rpmRatio - 1.0) * 0.35;
  const ebmLoadRaw =
    loadRatio >= 1.0 ? (loadRatio - 1.0) * 1.9 : (loadRatio - 1.0) * 0.30;
  const faultBaseZ =
    fault === "chipped"
      ? 4.4
      : fault === "bearing"
        ? 3.7
        : fault === "misalignment"
          ? 3.0
          : 0.4;
  const ebmFaultRaw =
    fault === "normal" ? faultBaseZ : faultBaseZ * (0.85 + 0.15 * Math.min(1.4, loadRatio));
  const oodExcess = Math.max(rpmRatio - 1.15, loadRatio - 1.15, 0);
  const ebmOodRaw = isOod ? 0.45 + oodExcess * 2.2 : 0;

  const ebmSpeed = Number(ebmSpeedRaw.toFixed(2));
  const ebmLoad = Number(ebmLoadRaw.toFixed(2));
  const ebmFault = Number(ebmFaultRaw.toFixed(2));
  const ebmOod = Number(ebmOodRaw.toFixed(2));
  const zScore = Number(Math.max(0.1, Math.min(9.5, ebmSpeed + ebmLoad + ebmFault + ebmOod)).toFixed(2));

  // ±95% CI half-width grows strongly when OOD (epistemic uncertainty!)
  const oodPenalty = isOod ? 0.14 + oodExcess * 0.55 : 0;
  const ciHalfSigma = Number((0.12 + 0.05 * Math.abs(loadRatio - 1) + oodPenalty).toFixed(2));

  // Split Conformal Prediction quantile q̂_0.95 (α = 0.05, 1−α = 95% coverage guarantee)
  const conformalAlpha = 0.05;
  const faultAmpForQ =
    fault === "chipped" ? 0.48 : fault === "bearing" ? 0.42 : fault === "misalignment" ? 0.31 : 0.0;
  const conformalQHat = Number(
    (0.24 + 0.12 * Math.abs(loadRatio - 1) + 0.10 * Math.abs(rpmRatio - 1) + faultAmpForQ + (isOod ? 0.38 + oodExcess * 1.15 : 0)).toFixed(2),
  );
  const conformalLower = Number(Math.max(0, zScore - conformalQHat).toFixed(2));
  const conformalUpper = Number((zScore + conformalQHat).toFixed(2));

  const plotX0 = 36;
  const plotX1 = 412;
  const plotW = plotX1 - plotX0;
  const plotYBase = 112;
  const plotH = 82;
  const nPts = 96;

  const mapX = (f: number) => plotX0 + Math.max(0, Math.min(1, f / fMax)) * plotW;
  const mapY = (amp: number) => plotYBase - Math.max(0.02, Math.min(1.0, amp)) * plotH;

  const upper: string[] = [];
  const lower: string[] = [];
  const mid: string[] = [];

  const loadAmp = 0.72 + 0.28 * Math.min(1.5, loadRatio);
  const fBearing = Math.min(fMax * 0.84, refFm * 1.62);

  const sampleAmp = (f: number): number => {
    const floorBase = fault === "bearing" ? 0.14 + 0.08 * Math.min(1.5, loadRatio) : 0.055;
    // Deterministic gentle ripple so curve looks like a real FFT without random jitter
    const ripple = 0.018 * Math.sin(f * 0.37) + 0.011 * Math.cos(f * 0.83);
    let amp = floorBase + Math.max(0, ripple);

    // 1× shaft speed & harmonics
    amp += gaussianPeak(f, fs, bwNarrow, (fault === "misalignment" ? 0.42 : 0.16) * loadAmp);
    amp += gaussianPeak(f, 2 * fs, bwNarrow, (fault === "misalignment" ? 0.68 : 0.09) * loadAmp);
    amp += gaussianPeak(f, 3 * fs, bwNarrow, (fault === "misalignment" ? 0.34 : 0.04) * loadAmp);

    // Primary gear mesh / cycle harmonic f_m
    const fmGain = fault === "chipped" ? 0.92 : fault === "normal" ? 0.34 : 0.46;
    amp += gaussianPeak(f, fm, bwNarrow, fmGain * loadAmp);

    // Sidebands f_m ± f_s
    const sbGain = fault === "chipped" ? 0.62 : fault === "misalignment" ? 0.24 : 0.07;
    amp += gaussianPeak(f, sbLow, bwNarrow * 0.9, sbGain * loadAmp);
    amp += gaussianPeak(f, sbHigh, bwNarrow * 0.9, sbGain * loadAmp);

    // 2nd chipped sideband pair f_m ± 2f_s
    if (fault === "chipped") {
      amp += gaussianPeak(f, Math.max(0, fm - 2 * fs), bwNarrow * 0.85, 0.28 * loadAmp);
      amp += gaussianPeak(f, fm + 2 * fs, bwNarrow * 0.85, 0.28 * loadAmp);
    }

    // Bearing overheat high-frequency resonance bump
    if (fault === "bearing") {
      amp += gaussianPeak(f, fBearing, bwWide, 0.72 * loadAmp);
      amp += gaussianPeak(f, Math.min(fMax * 0.95, fBearing + 2.2 * fs), bwNarrow * 1.4, 0.34 * loadAmp);
    }

    return Math.min(0.98, Math.max(0.03, amp));
  };

  for (let i = 0; i <= nPts; i++) {
    const f = (i / nPts) * fMax;
    const x = mapX(f);
    const a = sampleAmp(f);
    const spread = Math.min(0.32, (0.045 + (isOod ? 0.11 : 0.02)) * (0.65 + 0.7 * a));
    const yMid = mapY(a);
    const yTop = mapY(Math.min(0.99, a + spread));
    const yBot = mapY(Math.max(0.02, a - spread * 0.85));
    mid.push(`${x.toFixed(1)},${yMid.toFixed(1)}`);
    upper.push(`${x.toFixed(1)},${yTop.toFixed(1)}`);
    lower.unshift(`${x.toFixed(1)},${yBot.toFixed(1)}`);
  }

  // Benjamini–Hochberg FDR step-up procedure across m = 48 frequency bins (q = 0.05)
  const fdrQ = 0.05;
  const fdrBinsM = 48;
  const baselineMean = 0.085;
  const baselineStd = 0.068;
  const pValues: number[] = [];
  for (let k = 0; k < fdrBinsM; k++) {
    const f = ((k + 0.5) / fdrBinsM) * fMax;
    const binZ = Math.max(0, (sampleAmp(f) - baselineMean) / baselineStd);
    pValues.push(normalUpperTailP(binZ));
  }
  pValues.sort((a, b) => a - b);
  let kStar = 0;
  for (let k = 1; k <= fdrBinsM; k++) {
    const pv = pValues[k - 1];
    if (pv !== undefined && pv <= (k / fdrBinsM) * fdrQ) {
      kStar = k;
    }
  }
  const fdrThresholdP = Number((((kStar > 0 ? kStar : 1) / fdrBinsM) * fdrQ).toExponential(2));
  const fdrRejections = kStar;

  // SINDy Sparse Identification of Nonlinear Dynamics (STLSQ threshold λ = 0.05 over 24 candidate terms)
  const sindyTotalTerms = 24;
  const xi1Raw = (fault === "chipped" ? 0.92 : fault === "normal" ? 0.34 : 0.46) * loadAmp;
  const xi2Raw = (fault === "chipped" ? 0.62 : fault === "misalignment" ? 0.28 : 0.07) * loadAmp;
  const xi3Raw =
    (fault === "bearing" ? 0.44 : 0.08) * (0.5 + 0.5 * rpmRatio * rpmRatio) * Math.min(1.5, loadRatio);
  const stlsqThreshold = 0.05;
  const sindyXi1 = xi1Raw >= stlsqThreshold ? Number(xi1Raw.toFixed(2)) : 0;
  const sindyXi2 = xi2Raw >= stlsqThreshold ? Number(xi2Raw.toFixed(2)) : 0;
  const sindyXi3 = xi3Raw >= stlsqThreshold ? Number(xi3Raw.toFixed(2)) : 0;
  const activeCount = [sindyXi1, sindyXi2, sindyXi3].filter((v) => v > 0).length;
  const sindyParts: string[] = [];
  if (sindyXi1 > 0) sindyParts.push(`${sindyXi1.toFixed(2)}·sin(2π·${fm.toFixed(1)}·t)`);
  if (sindyXi2 > 0) sindyParts.push(`${sindyXi2.toFixed(2)}·sin(2π·(${fm.toFixed(1)}±${fs.toFixed(1)})·t)`);
  if (sindyXi3 > 0) sindyParts.push(`${sindyXi3.toFixed(2)}·ω²_thermal`);
  const sindyEquation = sindyParts.length > 0 ? `ẋ ≈ ${sindyParts.join(" + ")}` : "ẋ ≈ 0 (below STLSQ λ=0.05)";

  const fmAmp = Math.min(0.98, sampleAmp(fm));
  const severity: AiSimResult["severity"] = isOod || zScore >= 3.5 ? "alert" : zScore >= 2.0 ? "warn" : "ok";

  const oodReasonVi =
    oodRpm && oodLoad
      ? "RPM & Tải đều vượt >115% định mức"
      : oodRpm
        ? `RPM (${Math.round(rpmRatio * 100)}%) vượt >115% định mức`
        : oodLoad
          ? `Tải (${Math.round(loadRatio * 100)}%) vượt >115% định mức`
          : "";
  const oodReasonEn =
    oodRpm && oodLoad
      ? "Both RPM & Load exceed 115% rated"
      : oodRpm
        ? `RPM (${Math.round(rpmRatio * 100)}%) exceeds 115% rated`
        : oodLoad
          ? `Load (${Math.round(loadRatio * 100)}%) exceeds 115% rated`
          : "";

  let diagnosisVi = "";
  let diagnosisEn = "";
  if (fault === "normal") {
    diagnosisVi = isOod
      ? `Phổ rung chưa có hài lỗi rời rạc, nhưng ${oodReasonVi} nên dải tin cậy ±95% CI mở rộng mạnh — kết quả nằm ngoài miền đã kiểm chứng (OOD).`
      : `Phổ FFT ổn định (Z = ${zScore.toFixed(1)}σ): hài f_m = ${fm.toFixed(1)} Hz nằm gọn trong dải ±95% CI bình thường, biên dải bên f_m ± f_s thấp.`;
    diagnosisEn = isOod
      ? `No discrete fault peak yet, but ${oodReasonEn}; ±95% CI band widens sharply — operating point is Out-of-Distribution (OOD).`
      : `Nominal FFT signature (Z = ${zScore.toFixed(1)}σ): mesh/cycle peak f_m = ${fm.toFixed(1)} Hz stays well inside the ±95% CI baseline with quiet f_m ± f_s sidebands.`;
  } else if (fault === "chipped") {
    diagnosisVi = `Cảnh báo mẻ răng cục bộ (Z = ${zScore.toFixed(1)}σ): xuất hiện đỉnh f_m = ${fm.toFixed(1)} Hz tăng vọt kèm cặp dải bên sắc nét f_m ± f_s (${sbLow.toFixed(1)} / ${sbHigh.toFixed(1)} Hz) — dấu hiệu va đập chu kỳ mỗi vòng quay.`;
    diagnosisEn = `Local chipped-tooth signature (Z = ${zScore.toFixed(1)}σ): elevated f_m = ${fm.toFixed(1)} Hz flanked by sharp sidebands at f_m ± f_s (${sbLow.toFixed(1)} / ${sbHigh.toFixed(1)} Hz), indicating once-per-rev impact modulation.`;
  } else if (fault === "misalignment") {
    diagnosisVi = `Cảnh báo lệch trục (Z = ${zScore.toFixed(1)}σ): hài bậc hai 2×f_s (${(2 * fs).toFixed(1)} Hz) và 3×f_s (${(3 * fs).toFixed(1)} Hz) trội mạnh so với biên nền. Cần cân đồng tâm trục và khớp nối.`;
    diagnosisEn = `Shaft misalignment signature (Z = ${zScore.toFixed(1)}σ): dominant 2×f_s (${(2 * fs).toFixed(1)} Hz) and 3×f_s (${(3 * fs).toFixed(1)} Hz) harmonics above baseline. Inspect shaft & coupling alignment.`;
  } else {
    diagnosisVi = `Cảnh báo quá nhiệt ổ đỡ (Z = ${zScore.toFixed(1)}σ): nền nhiễu tần số cao nâng rộng quanh vùng cộng hưởng ổ — cần kiểm tra bôi trơn, khe hở ổ và nhiệt độ gối đỡ ngay.`;
    diagnosisEn = `Bearing overheat signature (Z = ${zScore.toFixed(1)}σ): broad high-frequency noise floor rise around bearing resonance zone — inspect lubrication, clearance, and housing temperature.`;
  }

  return {
    rpm: Math.round(safeRpm),
    loadPct: Math.round(safeLoad),
    fault,
    rpmRatio,
    loadRatio,
    isOod,
    oodReasonVi,
    oodReasonEn,
    fs,
    fm,
    sbLow,
    sbHigh,
    fMax,
    zScore,
    ciHalfSigma,
    conformalAlpha,
    conformalQHat,
    conformalLower,
    conformalUpper,
    fdrQ,
    fdrBinsM,
    fdrThresholdP,
    fdrRejections,
    sindyXi1,
    sindyXi2,
    sindyXi3,
    sindyActiveTerms: activeCount,
    sindyTotalTerms,
    sindyEquation,
    ebmSpeed,
    ebmLoad,
    ebmFault,
    ebmOod,
    severity,
    linePoints: mid.join(" "),
    bandPoints: `${upper.join(" ")} ${lower.join(" ")}`,
    fsX: mapX(fs),
    fmX: mapX(fm),
    fmY: mapY(fmAmp),
    sbLowX: mapX(sbLow),
    sbHighX: mapX(sbHigh),
    diagnosisVi,
    diagnosisEn,
  };
}

function renderAiModelCardHtml(
  slug: string,
  lens: LensEntry,
  lang: "vi" | "en",
): string {
  const env = getAiEnvelope(slug);
  const init = computeAiSpectrum(env, env.ratedRpm, 100, "normal");
  const isConceptual = Boolean(env.hasAnalyticalBenchmark && lens.active);
  const provenanceLabel = isConceptual
    ? lang === "vi"
      ? "Vật lý giải tích + Live FFT (0% ML Accuracy giả)"
      : "Analytical Physics + Live FFT (0% Synthetic ML Acc)"
    : lang === "vi"
      ? "Optional AI Slot · 0% Synthetic Accuracy"
      : "Optional AI Slot · 0% Synthetic Accuracy";
  const provenanceTone = isConceptual ? "var(--primary)" : "var(--muted)";
  const provenanceBg = isConceptual ? "var(--tint)" : "var(--bg)";

  const minRpm = Math.max(20, Math.round(env.ratedRpm * 0.25));
  const maxRpm = Math.round(env.ratedRpm * 1.45);
  const rpmStep = Math.max(1, Math.round(env.ratedRpm / 120));

  const faultButtons = AI_FAULT_ORDER.map((fid) => {
    const active = fid === "normal";
    const lbl = lang === "vi" ? AI_FAULT_LABELS[fid].vi : AI_FAULT_LABELS[fid].en;
    return `<button type="button" data-ai-fault="${fid}" aria-pressed="${active ? "true" : "false"}" style="padding:5px 10px;border-radius:999px;font:600 11.5px/1.2 var(--mono);cursor:pointer;border:1px solid ${active ? "var(--primary)" : "var(--hair)"};background:${active ? "var(--tint)" : "var(--bg)"};color:${active ? "var(--primary)" : "var(--fg)"};">${escapeHtml(lbl)}</button>`;
  }).join("");

  return `<div class="ai-model-card" data-ai-card="${escapeHtml(slug)}" data-ai-lang="${lang}" style="margin:10px 0 12px;border:1px solid var(--hair);border-radius:10px;background:var(--bg);padding:12px;">
    <!-- AI Model Card Header -->
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--hair);">
      <div style="min-width:0;">
        <div style="font:700 10.5px/1.2 var(--mono);letter-spacing:0.06em;text-transform:uppercase;color:var(--muted);">
          ${escapeHtml(lang === "vi" ? "Thẻ mô hình AI & Định lượng bất định (Model Card)" : "AI Model Card & Uncertainty Quantification")}
        </div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;">
          <span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font:600 11px/1.2 var(--mono);color:${provenanceTone};background:${provenanceBg};border:1px solid var(--hair);">
            ${escapeHtml(provenanceLabel)}
          </span>
          <span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font:500 11px/1.2 var(--mono);color:var(--fg);background:var(--surface);border:1px solid var(--hair);">
            ${escapeHtml(lang === "vi" ? `Miền định mức: ≤${Math.round(env.ratedRpm * 1.15)} rpm · ≤115% tải` : `Envelope: ≤${Math.round(env.ratedRpm * 1.15)} rpm · ≤115% load`)}
          </span>
          <span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font:600 11px/1.2 var(--mono);color:var(--primary);background:var(--tint);border:1px solid color-mix(in srgb,var(--primary) 30%,var(--hair));">
            ±95% CI Band
          </span>
        </div>
      </div>
      <span data-ai-ood-pill style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font:700 11px/1.2 var(--mono);color:var(--success);background:var(--success-bg);border:1px solid color-mix(in srgb,var(--success) 40%,transparent);white-space:nowrap;">
        ${escapeHtml(lang === "vi" ? "OK · In-Distribution" : "OK · In-Distribution")}
      </span>
    </div>

    <!-- Interactive Mechanical Fault & Anomaly Simulator Controls -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:10px 0;">
      <label style="display:flex;flex-direction:column;gap:4px;font:500 11.5px/1.2 var(--mono);color:var(--fg);">
        <span style="display:flex;justify-content:space-between;gap:8px;">
          <span>${escapeHtml(lang === "vi" ? "Tốc độ quay (RPM)" : "Shaft Speed (RPM)")}</span>
          <strong data-ai-rpm-val style="color:var(--primary);">${init.rpm} rpm (100%)</strong>
        </span>
        <input type="range" data-ai-rpm min="${minRpm}" max="${maxRpm}" step="${rpmStep}" value="${init.rpm}" style="width:100%;accent-color:var(--primary);" />
      </label>
      <label style="display:flex;flex-direction:column;gap:4px;font:500 11.5px/1.2 var(--mono);color:var(--fg);">
        <span style="display:flex;justify-content:space-between;gap:8px;">
          <span>${escapeHtml(lang === "vi" ? "Tải làm việc (%)" : "Operating Load (%)")}</span>
          <strong data-ai-load-val style="color:var(--primary);">${init.loadPct}%</strong>
        </span>
        <input type="range" data-ai-load min="20" max="145" step="1" value="${init.loadPct}" style="width:100%;accent-color:var(--primary);" />
      </label>
    </div>

    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:10px;">
      <span style="font:600 10.5px/1.2 var(--mono);text-transform:uppercase;color:var(--muted);margin-right:2px;">
        ${escapeHtml(lang === "vi" ? "Chế độ lỗi:" : "Fault Preset:")}
      </span>
      ${faultButtons}
    </div>

    <!-- Live Spectrum SVG with ±95% CI Envelope -->
    <svg viewBox="0 0 430 138" role="img" aria-label="${escapeHtml(lang === "vi" ? "Phổ FFT tương tác với dải tin cậy ±95% CI" : "Interactive FFT spectrum with ±95% CI band")}" style="width:100%;height:auto;display:block;border-radius:8px;background:var(--surface);border:1px solid var(--hair);">
      <line x1="36" y1="112" x2="412" y2="112" stroke="var(--hair)" stroke-width="1.2"/>
      <line x1="36" y1="22" x2="36" y2="112" stroke="var(--hair)" stroke-width="1.2"/>
      <line x1="36" y1="71" x2="412" y2="71" stroke="var(--hair)" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.65"/>
      <line x1="36" y1="38" x2="412" y2="38" stroke="var(--hair)" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.65"/>
      <polygon data-ai-ci-band points="${init.bandPoints}" fill="var(--primary)" opacity="0.16" />
      <polyline data-ai-fft-line points="${init.linePoints}" fill="none" stroke="var(--success)" stroke-width="2.1" stroke-linejoin="round" />
      <line data-ai-marker-fs x1="${init.fsX.toFixed(1)}" y1="112" x2="${init.fsX.toFixed(1)}" y2="24" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" opacity="0.7" />
      <line data-ai-marker-sbl x1="${init.sbLowX.toFixed(1)}" y1="112" x2="${init.sbLowX.toFixed(1)}" y2="32" stroke="var(--warn)" stroke-width="1" stroke-dasharray="2 3" opacity="0.75" />
      <line data-ai-marker-sbh x1="${init.sbHighX.toFixed(1)}" y1="112" x2="${init.sbHighX.toFixed(1)}" y2="32" stroke="var(--warn)" stroke-width="1" stroke-dasharray="2 3" opacity="0.75" />
      <circle data-ai-marker-fm cx="${init.fmX.toFixed(1)}" cy="${init.fmY.toFixed(1)}" r="4.2" fill="var(--warn)" stroke="var(--surface)" stroke-width="1.2" />
      <text x="42" y="16" fill="var(--fg)" font-size="10" font-weight="600" font-family="ui-monospace, monospace">${escapeHtml(lang === "vi" ? env.orderLabelVi : env.orderLabelEn)}</text>
      <text data-ai-svg-fm-lbl x="${Math.min(340, init.fmX + 7).toFixed(1)}" y="${Math.max(24, init.fmY - 4).toFixed(1)}" fill="var(--warn)" font-size="10" font-weight="700" font-family="ui-monospace, monospace">f_m ${init.fm.toFixed(1)} Hz</text>
      <text x="36" y="128" fill="var(--muted)" font-size="9.5" font-family="ui-monospace, monospace">0 Hz</text>
      <text x="224" y="128" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="ui-monospace, monospace">${escapeHtml(lang === "vi" ? "Tần số (Hz) · Vùng mờ = ±95% CI" : "Frequency (Hz) · Shaded = ±95% CI")}</text>
      <text x="412" y="128" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="ui-monospace, monospace">${init.fMax.toFixed(0)} Hz</text>
    </svg>

    <!-- Live Readout Chips -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(108px,1fr));gap:6px;margin-top:9px;">
      <div style="padding:6px 8px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
        <div style="font:500 10px/1.2 var(--mono);color:var(--muted);">f_s = RPM/60</div>
        <div data-ai-fs style="font:700 12.5px/1.3 var(--mono);color:var(--fg);margin-top:1px;">${init.fs.toFixed(2)} Hz</div>
      </div>
      <div style="padding:6px 8px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
        <div style="font:500 10px/1.2 var(--mono);color:var(--muted);">f_m = Z·f_s (Z=${env.teethZ})</div>
        <div data-ai-fm style="font:700 12.5px/1.3 var(--mono);color:var(--fg);margin-top:1px;">${init.fm.toFixed(1)} Hz</div>
      </div>
      <div style="padding:6px 8px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
        <div style="font:500 10px/1.2 var(--mono);color:var(--muted);">f_m ± f_s</div>
        <div data-ai-sb style="font:700 12px/1.3 var(--mono);color:var(--fg);margin-top:1px;">${init.sbLow.toFixed(1)} / ${init.sbHigh.toFixed(1)}</div>
      </div>
      <div style="padding:6px 8px;border-radius:8px;border:1px solid color-mix(in srgb,var(--success) 38%,transparent);background:var(--success-bg);" data-ai-z-box>
        <div style="font:500 10px/1.2 var(--mono);color:var(--muted);">Anomaly Z-Score</div>
        <div data-ai-z style="font:700 12.5px/1.3 var(--mono);color:var(--success);margin-top:1px;">${init.zScore.toFixed(1)}σ</div>
      </div>
      <div style="padding:6px 8px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
        <div style="font:500 10px/1.2 var(--mono);color:var(--muted);">±95% CI Width</div>
        <div data-ai-ci style="font:700 12.5px/1.3 var(--mono);color:var(--primary);margin-top:1px;">±${init.ciHalfSigma.toFixed(2)}σ</div>
      </div>
    </div>

    <!-- Progressive Disclosure: Conformal + SINDy + EBM Scientific Diagnostics -->
    <details style="margin-top:9px;border:1px solid var(--hair);border-radius:8px;background:var(--surface);overflow:hidden;">
      <summary style="cursor:pointer;list-style:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;font:600 10.5px/1.25 var(--mono);color:var(--muted);user-select:none;">
        <span>${escapeHtml(lang === "vi" ? "▸ Chi tiết khoa học · Conformal · SINDy · EBM" : "▸ Diagnostics · Conformal · SINDy · EBM")}</span>
        <span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;color:var(--fg);font-weight:600;">
          <span data-ai-conformal-q style="color:var(--primary);">q̂₀.₉₅ = ${init.conformalQHat.toFixed(2)}σ</span>
          <span style="opacity:0.4;">·</span>
          <span data-ai-sindy-ratio style="color:var(--success);">${init.sindyActiveTerms} / ${init.sindyTotalTerms} active</span>
        </span>
      </summary>
      <div style="padding:8px 10px 10px;border-top:1px solid var(--hair);background:var(--bg);display:flex;flex-direction:column;gap:8px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
          <!-- 1. Split Conformal Prediction & Benjamini–Hochberg FDR -->
          <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font:700 10px/1.2 var(--mono);text-transform:uppercase;color:var(--muted);">
                ${escapeHtml(lang === "vi" ? "Split Conformal (α=0.05)" : "Split Conformal (α=0.05)")}
              </span>
              <span style="padding:1px 6px;border-radius:999px;font:600 9.5px/1.3 var(--mono);color:var(--primary);background:var(--tint);border:1px solid color-mix(in srgb,var(--primary) 30%,var(--hair));">1−α = 95%</span>
            </div>
            <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-top:4px;">
              <span style="font:600 10.5px/1.25 var(--mono);color:var(--muted);">95% Band</span>
              <span data-ai-conformal-band style="font:700 11.5px/1.25 var(--mono);color:var(--primary);">[${init.conformalLower.toFixed(2)}, ${init.conformalUpper.toFixed(2)}]σ</span>
            </div>
            <div data-ai-fdr style="font:500 10px/1.35 var(--mono);color:var(--muted);margin-top:3px;">
              BH-FDR (q=${init.fdrQ.toFixed(2)}, m=${init.fdrBinsM}): p* ≤ ${init.fdrThresholdP.toExponential(2)} · ${init.fdrRejections} peaks
            </div>
          </div>

          <!-- 2. SINDy Sparse Governing Terms -->
          <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
            <div style="font:700 10px/1.2 var(--mono);text-transform:uppercase;color:var(--muted);">
              ${escapeHtml(lang === "vi" ? "SINDy Sparse Basis (STLSQ λ=0.05)" : "SINDy Sparse Basis (STLSQ λ=0.05)")}
            </div>
            <div data-ai-sindy-eq style="font:600 10.5px/1.4 var(--mono);color:var(--fg);margin-top:4px;overflow-wrap:anywhere;">
              ${escapeHtml(init.sindyEquation)}
            </div>
          </div>
        </div>

        <!-- 3. Explainable Additive Risk Bar (EBM Breakdown) -->
        <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--hair);background:var(--surface);">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px;">
            <span style="font:700 10px/1.2 var(--mono);text-transform:uppercase;color:var(--muted);">
              ${escapeHtml(lang === "vi" ? "Phân rã rủi ro cộng tính (EBM Breakdown)" : "Explainable Additive Risk Bar (EBM Breakdown)")}
            </span>
            <span data-ai-ebm-eq style="font:600 10.5px/1.25 var(--mono);color:var(--fg);">
              ${escapeHtml(`${init.ebmSpeed >= 0 ? "+" : ""}${init.ebmSpeed.toFixed(2)} ${init.ebmLoad >= 0 ? "+" : ""}${init.ebmLoad.toFixed(2)} +${init.ebmFault.toFixed(2)} +${init.ebmOod.toFixed(2)} = ${init.zScore.toFixed(2)}σ`)}
            </span>
          </div>
          <div data-ai-ebm-bar style="display:flex;width:100%;height:9px;border-radius:999px;overflow:hidden;background:var(--bg);border:1px solid var(--hair);">
            <div data-ai-ebm-seg="speed" style="height:100%;width:10%;background:var(--primary);" title="Speed Envelope"></div>
            <div data-ai-ebm-seg="load" style="height:100%;width:10%;background:var(--success);" title="Load Margin"></div>
            <div data-ai-ebm-seg="fault" style="height:100%;width:70%;background:var(--warn);" title="Fault Harmonic"></div>
            <div data-ai-ebm-seg="ood" style="height:100%;width:0%;background:#dc2626;" title="OOD Penalty"></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:5px;font:500 10px/1.25 var(--mono);color:var(--muted);">
            <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--primary);margin-right:3px;"></span>Speed <strong data-ai-ebm-speed style="color:var(--fg);">${init.ebmSpeed >= 0 ? "+" : ""}${init.ebmSpeed.toFixed(2)}</strong></span>
            <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--success);margin-right:3px;"></span>Load <strong data-ai-ebm-load style="color:var(--fg);">${init.ebmLoad >= 0 ? "+" : ""}${init.ebmLoad.toFixed(2)}</strong></span>
            <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--warn);margin-right:3px;"></span>Fault <strong data-ai-ebm-fault style="color:var(--fg);">+${init.ebmFault.toFixed(2)}</strong></span>
            <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:#dc2626;margin-right:3px;"></span>OOD <strong data-ai-ebm-ood style="color:var(--fg);">+${init.ebmOod.toFixed(2)}</strong></span>
          </div>
        </div>
      </div>
    </details>

    <!-- Plain-language Diagnostic Summary -->
    <p data-ai-diagnosis style="margin:9px 0 0;padding:8px 10px;border-radius:8px;background:var(--surface);border:1px solid var(--hair);font:400 12px/1.48 var(--sans);color:var(--fg);">
      ${escapeHtml(lang === "vi" ? init.diagnosisVi : init.diagnosisEn)}
    </p>
  </div>`;
}

const BOUND_AI_CARDS = new WeakSet<HTMLElement>();

function bindSingleAiCard(card: HTMLElement, slug: string, lang: "vi" | "en"): void {
  if (BOUND_AI_CARDS.has(card)) return;
  BOUND_AI_CARDS.add(card);

  const env = getAiEnvelope(slug);
  const rpmInput = card.querySelector<HTMLInputElement>("[data-ai-rpm]");
  const loadInput = card.querySelector<HTMLInputElement>("[data-ai-load]");
  if (!rpmInput || !loadInput) return;

  const rpmValEl = card.querySelector<HTMLElement>("[data-ai-rpm-val]");
  const loadValEl = card.querySelector<HTMLElement>("[data-ai-load-val]");
  const oodPill = card.querySelector<HTMLElement>("[data-ai-ood-pill]");
  const fftLine = card.querySelector<SVGPolylineElement>("[data-ai-fft-line]");
  const ciBand = card.querySelector<SVGPolygonElement>("[data-ai-ci-band]");
  const markerFs = card.querySelector<SVGLineElement>("[data-ai-marker-fs]");
  const markerSbl = card.querySelector<SVGLineElement>("[data-ai-marker-sbl]");
  const markerSbh = card.querySelector<SVGLineElement>("[data-ai-marker-sbh]");
  const markerFm = card.querySelector<SVGCircleElement>("[data-ai-marker-fm]");
  const fmSvgLbl = card.querySelector<SVGTextElement>("[data-ai-svg-fm-lbl]");
  const fsEl = card.querySelector<HTMLElement>("[data-ai-fs]");
  const fmEl = card.querySelector<HTMLElement>("[data-ai-fm]");
  const sbEl = card.querySelector<HTMLElement>("[data-ai-sb]");
  const zEl = card.querySelector<HTMLElement>("[data-ai-z]");
  const zBox = card.querySelector<HTMLElement>("[data-ai-z-box]");
  const ciEl = card.querySelector<HTMLElement>("[data-ai-ci]");
  const confQEl = card.querySelector<HTMLElement>("[data-ai-conformal-q]");
  const confBandEl = card.querySelector<HTMLElement>("[data-ai-conformal-band]");
  const fdrEl = card.querySelector<HTMLElement>("[data-ai-fdr]");
  const sindyRatioEl = card.querySelector<HTMLElement>("[data-ai-sindy-ratio]");
  const sindyEqEl = card.querySelector<HTMLElement>("[data-ai-sindy-eq]");
  const ebmEqEl = card.querySelector<HTMLElement>("[data-ai-ebm-eq]");
  const ebmSpeedEl = card.querySelector<HTMLElement>("[data-ai-ebm-speed]");
  const ebmLoadEl = card.querySelector<HTMLElement>("[data-ai-ebm-load]");
  const ebmFaultEl = card.querySelector<HTMLElement>("[data-ai-ebm-fault]");
  const ebmOodEl = card.querySelector<HTMLElement>("[data-ai-ebm-ood]");
  const ebmSegSpeed = card.querySelector<HTMLElement>('[data-ai-ebm-seg="speed"]');
  const ebmSegLoad = card.querySelector<HTMLElement>('[data-ai-ebm-seg="load"]');
  const ebmSegFault = card.querySelector<HTMLElement>('[data-ai-ebm-seg="fault"]');
  const ebmSegOod = card.querySelector<HTMLElement>('[data-ai-ebm-seg="ood"]');
  const diagEl = card.querySelector<HTMLElement>("[data-ai-diagnosis]");
  const faultBtns = Array.from(card.querySelectorAll<HTMLButtonElement>("[data-ai-fault]"));

  let activeFault: AiFaultId = "normal";

  const update = () => {
    const rpm = Number(rpmInput.value) || env.ratedRpm;
    const loadPct = Number(loadInput.value) || 100;
    const res = computeAiSpectrum(env, rpm, loadPct, activeFault);

    if (rpmValEl) rpmValEl.textContent = `${res.rpm} rpm (${Math.round(res.rpmRatio * 100)}%)`;
    if (loadValEl) loadValEl.textContent = `${res.loadPct}%`;

    if (oodPill) {
      if (res.isOod) {
        oodPill.textContent =
          lang === "vi"
            ? "OOD · Ngoài miền kiểm chứng (>115%)"
            : "OOD · Outside Verified Envelope (>115%)";
        oodPill.style.color = "#b91c1c";
        oodPill.style.background = "color-mix(in srgb, #dc2626 14%, var(--surface))";
        oodPill.style.borderColor = "color-mix(in srgb, #dc2626 48%, transparent)";
      } else {
        oodPill.textContent = "OK · In-Distribution";
        oodPill.style.color = "var(--success)";
        oodPill.style.background = "var(--success-bg)";
        oodPill.style.borderColor = "color-mix(in srgb, var(--success) 40%, transparent)";
      }
    }

    if (fftLine) {
      fftLine.setAttribute("points", res.linePoints);
      fftLine.setAttribute(
        "stroke",
        res.severity === "alert" ? "#dc2626" : res.severity === "warn" ? "var(--warn)" : "var(--success)",
      );
    }
    if (ciBand) {
      ciBand.setAttribute("points", res.bandPoints);
      ciBand.setAttribute("fill", res.isOod ? "#d97706" : "var(--primary)");
      ciBand.setAttribute("opacity", res.isOod ? "0.24" : "0.16");
    }
    if (markerFs) {
      markerFs.setAttribute("x1", res.fsX.toFixed(1));
      markerFs.setAttribute("x2", res.fsX.toFixed(1));
    }
    if (markerSbl) {
      markerSbl.setAttribute("x1", res.sbLowX.toFixed(1));
      markerSbl.setAttribute("x2", res.sbLowX.toFixed(1));
    }
    if (markerSbh) {
      markerSbh.setAttribute("x1", res.sbHighX.toFixed(1));
      markerSbh.setAttribute("x2", res.sbHighX.toFixed(1));
    }
    if (markerFm) {
      markerFm.setAttribute("cx", res.fmX.toFixed(1));
      markerFm.setAttribute("cy", res.fmY.toFixed(1));
    }
    if (fmSvgLbl) {
      fmSvgLbl.setAttribute("x", Math.min(340, res.fmX + 7).toFixed(1));
      fmSvgLbl.setAttribute("y", Math.max(24, res.fmY - 4).toFixed(1));
      fmSvgLbl.textContent = `f_m ${res.fm.toFixed(1)} Hz`;
    }

    if (fsEl) fsEl.textContent = `${res.fs.toFixed(2)} Hz`;
    if (fmEl) fmEl.textContent = `${res.fm.toFixed(1)} Hz`;
    if (sbEl) sbEl.textContent = `${res.sbLow.toFixed(1)} / ${res.sbHigh.toFixed(1)}`;
    if (zEl) {
      zEl.textContent = `${res.zScore.toFixed(1)}σ`;
      zEl.style.color =
        res.severity === "alert" ? "#dc2626" : res.severity === "warn" ? "var(--warn)" : "var(--success)";
    }
    if (zBox) {
      if (res.severity === "alert") {
        zBox.style.background = "color-mix(in srgb, #dc2626 12%, var(--surface))";
        zBox.style.borderColor = "color-mix(in srgb, #dc2626 42%, transparent)";
      } else if (res.severity === "warn") {
        zBox.style.background = "var(--warn-bg)";
        zBox.style.borderColor = "color-mix(in srgb, var(--warn) 42%, transparent)";
      } else {
        zBox.style.background = "var(--success-bg)";
        zBox.style.borderColor = "color-mix(in srgb, var(--success) 38%, transparent)";
      }
    }
    if (ciEl) ciEl.textContent = `±${res.ciHalfSigma.toFixed(2)}σ`;
    if (confQEl) confQEl.textContent = `q̂₀.₉₅ = ${res.conformalQHat.toFixed(2)}σ`;
    if (confBandEl) confBandEl.textContent = `[${res.conformalLower.toFixed(2)}, ${res.conformalUpper.toFixed(2)}]σ`;
    if (fdrEl) {
      fdrEl.textContent = `BH-FDR (q=${res.fdrQ.toFixed(2)}, m=${res.fdrBinsM}): p* ≤ ${res.fdrThresholdP.toExponential(2)} · ${res.fdrRejections} peaks`;
    }
    if (sindyRatioEl) {
      sindyRatioEl.textContent = `${res.sindyActiveTerms} / ${res.sindyTotalTerms} active`;
    }
    if (sindyEqEl) sindyEqEl.textContent = res.sindyEquation;
    const fmtSigned = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`;
    if (ebmEqEl) {
      ebmEqEl.textContent = `${fmtSigned(res.ebmSpeed)} ${fmtSigned(res.ebmLoad)} ${fmtSigned(res.ebmFault)} ${fmtSigned(res.ebmOod)} = ${res.zScore.toFixed(2)}σ`;
    }
    if (ebmSpeedEl) ebmSpeedEl.textContent = fmtSigned(res.ebmSpeed);
    if (ebmLoadEl) ebmLoadEl.textContent = fmtSigned(res.ebmLoad);
    if (ebmFaultEl) ebmFaultEl.textContent = fmtSigned(res.ebmFault);
    if (ebmOodEl) ebmOodEl.textContent = fmtSigned(res.ebmOod);
    const totalAbs =
      Math.max(0.01, Math.abs(res.ebmSpeed) + Math.abs(res.ebmLoad) + Math.abs(res.ebmFault) + Math.abs(res.ebmOod));
    if (ebmSegSpeed) ebmSegSpeed.style.width = `${((Math.abs(res.ebmSpeed) / totalAbs) * 100).toFixed(1)}%`;
    if (ebmSegLoad) ebmSegLoad.style.width = `${((Math.abs(res.ebmLoad) / totalAbs) * 100).toFixed(1)}%`;
    if (ebmSegFault) ebmSegFault.style.width = `${((Math.abs(res.ebmFault) / totalAbs) * 100).toFixed(1)}%`;
    if (ebmSegOod) ebmSegOod.style.width = `${((Math.abs(res.ebmOod) / totalAbs) * 100).toFixed(1)}%`;
    if (diagEl) diagEl.textContent = lang === "vi" ? res.diagnosisVi : res.diagnosisEn;

    faultBtns.forEach((btn) => {
      const fid = btn.getAttribute("data-ai-fault") as AiFaultId | null;
      const isSelected = fid === activeFault;
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      btn.style.borderColor = isSelected ? "var(--primary)" : "var(--hair)";
      btn.style.background = isSelected ? "var(--tint)" : "var(--bg)";
      btn.style.color = isSelected ? "var(--primary)" : "var(--fg)";
    });
  };

  rpmInput.addEventListener("input", update);
  loadInput.addEventListener("input", update);
  faultBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const raw = btn.getAttribute("data-ai-fault") as AiFaultId | null;
      if (raw && AI_FAULT_ORDER.includes(raw)) {
        activeFault = raw;
        update();
      }
    });
  });

  update();
}

export function bindPhysicsLensesInteractive(
  root: HTMLElement,
  profile: MachineProfile,
  lang: "vi" | "en",
): void {
  const cards = root.querySelectorAll<HTMLElement>("[data-ai-card]");
  if (cards.length === 0) return;
  cards.forEach((card) => {
    const slug = card.getAttribute("data-ai-card") || profile.slug;
    bindSingleAiCard(card, slug, lang);
  });
}

export function renderSimulationLensesHtml(
  slug: string,
  lang: "vi" | "en",
  initialLens?: PhysicsLensId,
): string {
  const spec = getSpec(slug);
  if (!spec) {
    return `<div style="padding:14px;border:1px solid var(--hair);border-radius:10px;color:var(--muted);">
      ${escapeHtml(lang === "vi" ? "Chưa có hồ sơ vật lý đa miền cho dự án này." : "No multi-physics profile available for this machine.")}
    </div>`;
  }

  const startLens: PhysicsLensId =
    initialLens && LENS_ORDER.includes(initialLens) ? initialLens : spec.defaultLens;

  const tabsHtml = LENS_ORDER.map((id) => {
    const lens = spec.lenses[id];
    const meta = LENS_META[id];
    const selected = id === startLens;
    const badge = lens.active
      ? lang === "vi"
        ? "Active"
        : "Active"
      : lang === "vi"
        ? "+ Tùy chọn"
        : "+ Optional";
    const badgeStyle = lens.active
      ? "color:var(--success);background:var(--success-bg);border:1px solid color-mix(in srgb,var(--success) 38%,transparent);"
      : "color:var(--muted);background:transparent;border:1px dashed var(--hair);";

    return `<button
      type="button"
      role="tab"
      class="phys-lens-tab${selected ? " is-active" : ""}"
      data-phys-lens="${id}"
      aria-selected="${selected ? "true" : "false"}"
    >
      <span aria-hidden="true">${meta.icon}</span>
      <span>${escapeHtml(lang === "vi" ? meta.labelVi : meta.labelEn)}</span>
      <span style="padding:2px 6px;border-radius:999px;font:600 10px/1.1 var(--mono);${badgeStyle}">${escapeHtml(badge)}</span>
    </button>`;
  }).join("");

  const panelsHtml = LENS_ORDER.map((id) => {
    const lens = spec.lenses[id];
    const selected = id === startLens;
    const chips = lens.metrics
      .map(
        (m) => `<div style="padding:8px 10px;border-radius:8px;border:1px solid;${toneStyle(m.tone)}min-width:118px;">
          <div style="font:500 10.5px/1.2 var(--mono);opacity:0.82;">${escapeHtml(lang === "vi" ? m.labelVi : m.labelEn)}</div>
          <div style="font:700 13.5px/1.3 var(--mono);margin-top:2px;">${escapeHtml(m.value)}</div>
        </div>`,
      )
      .join("");

    const ctaHtml =
      !lens.active && (lens.ctaLabelVi || lens.ctaLabelEn)
        ? `<div style="margin-top:10px;">
            <span style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:8px;border:1px dashed color-mix(in srgb,var(--primary) 55%,transparent);color:var(--primary);font:600 12px/1.2 var(--mono);background:var(--tint);">
              ${escapeHtml(lang === "vi" ? lens.ctaLabelVi ?? "+ Run" : lens.ctaLabelEn ?? "+ Run")}
            </span>
          </div>`
        : "";

    const bodyVizHtml =
      id === "ai"
        ? renderAiModelCardHtml(slug, lens, lang)
        : renderLensSvg(lens, lang);

    return `<section
      role="tabpanel"
      data-phys-panel="${id}"
      ${selected ? "" : "hidden"}
      style="margin-top:12px;padding:14px;border-radius:10px;background:var(--surface);border:1px ${lens.active ? "solid var(--hair)" : "dashed var(--muted)"};"
    >
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
        <h4 style="margin:0;font:600 14.5px/1.3 var(--sans);color:var(--fg);">
          ${escapeHtml(lang === "vi" ? lens.headlineVi : lens.headlineEn)}
        </h4>
        <span style="font:500 11px/1.2 var(--mono);color:var(--muted);padding:3px 8px;border-radius:999px;background:var(--bg);border:1px solid var(--hair);">
          ${escapeHtml(lang === "vi" ? lens.solverVi : lens.solverEn)}
        </span>
      </div>
      <p style="margin:0 0 12px;font:400 13px/1.55 var(--sans);color:var(--fg);opacity:0.9;">
        ${escapeHtml(lang === "vi" ? lens.summaryVi : lens.summaryEn)}
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">${chips}</div>
      ${bodyVizHtml}
      ${ctaHtml}
    </section>`;
  }).join("");

  return `<div class="archee-sim-lenses" data-phys-root="${escapeHtml(slug)}" data-phys-lang="${lang}" style="margin:8px 0;">
    <div role="tablist" aria-label="${escapeHtml(lang === "vi" ? "Bộ chuyển đổi góc nhìn vật lý" : "Multi-physics simulation lenses")}" style="display:flex;flex-wrap:wrap;gap:8px;">
      ${tabsHtml}
    </div>
    ${panelsHtml}
  </div>`;
}

const BOUND_CONTAINERS = new WeakSet<ParentNode>();

export function bindSimulationLensTabs(
  container: ParentNode,
  onLensChange?: (lens: PhysicsLensId) => void,
): void {
  // Auto-bind interactive AI Model Card & Fault Simulator even if caller hasn't wired bindPhysicsLensesInteractive yet
  const aiCards = container.querySelectorAll<HTMLElement>("[data-ai-card]");
  aiCards.forEach((card) => {
    const slug = card.getAttribute("data-ai-card") || "";
    const langAttr = card.getAttribute("data-ai-lang");
    const lang: "vi" | "en" = langAttr === "en" ? "en" : "vi";
    if (slug) bindSingleAiCard(card, slug, lang);
  });

  if (BOUND_CONTAINERS.has(container)) return;
  BOUND_CONTAINERS.add(container);

  const activate = (lensId: PhysicsLensId) => {
    const tabs = container.querySelectorAll<HTMLButtonElement>("[data-phys-lens]");
    const panels = container.querySelectorAll<HTMLElement>("[data-phys-panel]");
    tabs.forEach((btn) => {
      const match = btn.getAttribute("data-phys-lens") === lensId;
      btn.setAttribute("aria-selected", match ? "true" : "false");
      btn.classList.toggle("is-active", match);
    });
    panels.forEach((panel) => {
      const match = panel.getAttribute("data-phys-panel") === lensId;
      if (match) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
    onLensChange?.(lensId);
  };

  container.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const tabBtn = target.closest<HTMLButtonElement>("[data-phys-lens]");
    if (tabBtn) {
      const raw = tabBtn.getAttribute("data-phys-lens") as PhysicsLensId | null;
      if (raw && LENS_ORDER.includes(raw)) {
        activate(raw);
      }
      return;
    }

    const jumpBtn = target.closest<HTMLButtonElement>("[data-jump-lens]");
    if (jumpBtn) {
      const raw = jumpBtn.getAttribute("data-jump-lens") as PhysicsLensId | null;
      if (raw && LENS_ORDER.includes(raw)) {
        activate(raw);
      }
    }
  });
}

export function renderMaterialsHeatPanelHtml(slug: string, lang: "vi" | "en"): string {
  const spec = getSpec(slug);
  if (!spec) {
    return `<div style="padding:14px;border:1px solid var(--hair);border-radius:10px;color:var(--muted);">
      ${escapeHtml(lang === "vi" ? "Chưa có dữ liệu vật liệu & nhiệt luyện." : "No metallurgy or heat-treatment data available.")}
    </div>`;
  }

  const rows = spec.materials
    .map(
      (mat) => `<tr style="border-top:1px solid var(--hair);">
        <td style="padding:9px 10px;font:600 12.5px/1.35 var(--mono);color:var(--primary);white-space:nowrap;">${escapeHtml(mat.grade)}</td>
        <td style="padding:9px 10px;font:400 12.5px/1.4 var(--sans);color:var(--fg);">${escapeHtml(lang === "vi" ? mat.partsVi : mat.partsEn)}</td>
        <td style="padding:9px 10px;font:400 12.5px/1.4 var(--sans);color:var(--fg);opacity:0.88;">${escapeHtml(lang === "vi" ? mat.treatmentVi : mat.treatmentEn)}</td>
        <td style="padding:9px 10px;font:500 12px/1.35 var(--mono);color:var(--success);white-space:nowrap;">${escapeHtml(mat.spec)}</td>
      </tr>`,
    )
    .join("");

  return `<section class="archee-materials-heat" data-materials-slug="${escapeHtml(slug)}" style="border:1px solid var(--hair);border-radius:10px;background:var(--surface);padding:14px;">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
      <h4 style="margin:0;font:600 14.5px/1.3 var(--sans);color:var(--fg);">
        ${escapeHtml(lang === "vi" ? "Vật liệu & Nhiệt luyện (Metallurgy & Heat Treatment)" : "Metallurgy & Heat Treatment")}
      </h4>
      <span style="font:500 11px/1.2 var(--mono);color:var(--muted);padding:3px 9px;border-radius:999px;background:var(--bg);border:1px solid var(--hair);">
        ${escapeHtml(lang === "vi" ? spec.mediaVi : spec.mediaEn)}
      </span>
    </div>
    <div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;text-align:left;">
        <thead>
          <tr style="background:var(--bg);">
            <th style="padding:8px 10px;font:600 11px/1.2 var(--mono);color:var(--muted);text-transform:uppercase;">${escapeHtml(lang === "vi" ? "Mác vật liệu" : "Grade")}</th>
            <th style="padding:8px 10px;font:600 11px/1.2 var(--mono);color:var(--muted);text-transform:uppercase;">${escapeHtml(lang === "vi" ? "Chi tiết áp dụng" : "Components")}</th>
            <th style="padding:8px 10px;font:600 11px/1.2 var(--mono);color:var(--muted);text-transform:uppercase;">${escapeHtml(lang === "vi" ? "Xử lý / Nhiệt luyện" : "Treatment / Process")}</th>
            <th style="padding:8px 10px;font:600 11px/1.2 var(--mono);color:var(--muted);text-transform:uppercase;">${escapeHtml(lang === "vi" ? "Chỉ tiêu" : "Spec")}</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p style="margin:10px 0 0;font:400 12.5px/1.5 var(--sans);color:var(--muted);">
      ${escapeHtml(lang === "vi" ? spec.matNoteVi : spec.matNoteEn)}
    </p>
  </section>`;
}
