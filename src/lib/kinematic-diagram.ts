// Crisp Monochrome Technical Paper Kinematic Diagram (TCVN 15 / ISO 3952)
// Default mode: 100% pure, static textbook 2D TCVN 15 schematic (straight from drafting paper).
// Toggle "3D Motion": interactive, orbiting monochrome 3D space with real-time counter-rotating gears.

import { readUiLang } from "./real-media";

export interface KinematicHandle {
  dispose: () => void;
}

type ViewMode = "2d" | "3d";
type CameraPreset = "iso" | "top" | "side";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Projected {
  x: number;
  y: number;
  zCam: number;
  scale: number;
}

interface RenderPrimitive {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

interface CameraState {
  yaw: number;
  pitch: number;
  dist: number;
  targetYaw: number;
  targetPitch: number;
  targetDist: number;
}

const CAMERA_PRESETS: Record<CameraPreset, { yaw: number; pitch: number; dist: number }> = {
  iso: { yaw: 0.62, pitch: 0.36, dist: 580 },
  top: { yaw: 0, pitch: 1.35, dist: 580 },
  side: { yaw: 1.57, pitch: 0.05, dist: 500 },
};

const PALETTE = {
  paper: "#ffffff",
  border: "#d0d7de",
  gridMinor: "#f1f5f9",
  gridMajor: "#e2e8f0",
  ink: "#1d2430",
  inkMuted: "#475569",
  inkFaint: "#94a3b8",
  fillLight: "#f8fafc",
  fillMid: "#e2e8f0",
  fillDark: "#cbd5e1",
  accent: "#0369a1", // Restrained steel blue: ONLY for ω rotation arrows & key indicators
  centerline: "rgba(185, 28, 28, 0.58)", // Hairline red: ONLY for TCVN dash-dot centerlines
} as const;

const GEARBOX_PARAMS = {
  z1: 20,
  z2: 80,
  z3: 20,
  z4: 63,
  u1: 80 / 20, // 4.0
  u2: 63 / 20, // 3.15
  awMm: 135,
  motorCode: "4A132S4Y3",
  // 3D world params
  aw: 100,
  r1: 20,
  r2: 80,
  r3: (20 * 100) / 83,
  r4: (63 * 100) / 83,
  faceW: 26,
  xStage1: -56,
  xStage2: 60,
  xB1: -112,
  xB2: -12,
  xB3a: 14,
  xB3b: 112,
  xCoupling: -162,
  xMotorStart: -236,
  xMotorEnd: -182,
  xOutEnd: 174,
} as const;

const WINCH_PARAMS = {
  drumD: 0.1, // m (Ø100 barrel)
  drumFlangeD: 0.14, // m (Ø140 flange)
  drumL: 150,
  shaftL: 234,
  defaultLoadN: 500,
  defaultRpm: 60,
  // 3D world coords (scaled ~1.2 px/mm, centered on drum)
  rDrum: 46,
  rFlange: 65,
  xDrumL: -88,
  xDrumR: 88,
  xBL: -116,
  xBR: 118,
  xCap: -130,
  xSpacerL: 92,
  xSpacerR: 110,
  xShaftL: -120,
  xShaftR: 162,
  xCoupling: 178,
  xMotorL: 196,
  xMotorR: 244,
} as const;

const STEAM_PARAMS = {
  boreM: 0.022, // Ø22 mm cylinder bore
  strokeM: 0.025, // 25 mm stroke (r = 12.5 mm)
  flywheelMm: 94, // Ø94 mm flywheel
  defaultPressureBar: 3.5,
  defaultNotch: 100, // +100% FWD .. 0% NEUTRAL .. -100% REV
  // 3D world coords (centered nicely around mechanism)
  yCrank: -68,
  crankR: 22,
  rodL: 92,
  eccR: 12,
  valveBaseY: 42,
  valveTravel: 12,
  chestX: 54,
  flywheelR: 58,
  flywheelZ: -44,
} as const;

const STIRLING_PARAMS = {
  defaultHotK: 620,
  defaultColdK: 320,
  deadRatio: 0.55,
  sweptRatio: 0.45, // κ = V_p / V_d
  // 3D world coords (90° Gamma layout: horizontal displacer left + vertical power cylinder down/right)
  crankX: 48,
  crankY: 16,
  crankR: 18,
  dispRodL: 96,
  powRodL: 68,
  dispCylX0: -148,
  dispCylX1: -34,
  dispCylR: 27,
  powCylY0: -96,
  powCylY1: -26,
  powCylR: 17,
  flywheelR: 48,
  flywheelZ: -38,
} as const;

const COPPER_INK = "#b45309";
const HOT_INK = "#b91c1c";

function isEnLang(): boolean {
  return readUiLang() === "en";
}

export const NEW_KINEMATIC_SLUGS = new Set<string>([
  "twin-steam-engine-p0001",
  "factory-twin-steam-p0002",
  "beam-engine-pump-p0004",
  "vertical-stirling-p0005",
  "radial-pneumatic-p0007",
  "toggle-clamp-p0008",
  "de2-hk241-gearbox",
  "me2089-no01-bearing",
  "hk251-worm-shaft",
  "me2090-tuan44-coupling",
]);

const SINGLE_VIEW_2D_ONLY_SLUGS = new Set<string>([
  "de2-hk241-gearbox",
  "me2089-no01-bearing",
  "hk251-worm-shaft",
]);

const NEW_KINEMATIC_BADGES: Readonly<Record<string, { vi: string; en: string }>> = {
  "twin-steam-engine-p0001": {
    vi: "2D TCVN 15 / ISO 3952 · Động cơ hơi nước 2 xi-lanh lệch pha 90°",
    en: "2D TCVN 15 / ISO 3952 · Twin-Cylinder Steam Engine (90° crank phase)",
  },
  "factory-twin-steam-p0002": {
    vi: "2D TCVN 15 / ISO 3952 · Động cơ hơi nước nhà xưởng nằm ngang 2 xi-lanh",
    en: "2D TCVN 15 / ISO 3952 · Horizontal Factory Twin Steam Engine (90° phase)",
  },
  "beam-engine-pump-p0004": {
    vi: "2D TCVN 15 / ISO 3952 · Động cơ cần lắc (Walking Beam) + Bơm ly tâm",
    en: "2D TCVN 15 / ISO 3952 · Walking Beam Engine + Centrifugal Pump",
  },
  "vertical-stirling-p0005": {
    vi: "2D TCVN 15 / ISO 3952 · Động cơ Stirling đứng · Lệch pha 90° + Giản đồ P–V",
    en: "2D TCVN 15 / ISO 3952 · Vertical Stirling Engine · 90° Phase + P–V Loop",
  },
  "radial-pneumatic-p0007": {
    vi: "2D TCVN 15 / ISO 3952 · Động cơ khí nén hướng kính 6 xi-lanh (60°)",
    en: "2D TCVN 15 / ISO 3952 · 6-Cylinder Radial Star Pneumatic Motor (60°)",
  },
  "toggle-clamp-p0008": {
    vi: "2D TCVN 15 / ISO 3952 · Kẹp khuỷu 4 khâu bản lề (Toggle Clamp Over-Center)",
    en: "2D TCVN 15 / ISO 3952 · Toggle Clamp 4-Bar Linkage (Over-Center Lock)",
  },
  "de2-hk241-gearbox": {
    vi: "2D TCVN 15 / ISO 3952 · Hộp giảm tốc 1 cấp bánh răng trụ · z₁=20 / z₂=60 (u=3.0)",
    en: "2D TCVN 15 / ISO 3952 · Single-Stage Spur Gearbox · z₁=20 / z₂=60 (u=3.0)",
  },
  "me2089-no01-bearing": {
    vi: "2D TCVN 15 / ISO 3952 · Cụm gối trục–ổ lăn–bánh răng (ME2089 No.01)",
    en: "2D TCVN 15 / ISO 3952 · Bearing–Shaft–Gear Assembly Unit (ME2089 No.01)",
  },
  "hk251-worm-shaft": {
    vi: "2D TCVN 15 / ISO 3952 · Trục vít & Ổ bi 7208/208 (HK251)",
    en: "2D TCVN 15 / ISO 3952 · Worm Shaft & 7208/208 Bearings (HK251)",
  },
  "me2090-tuan44-coupling": {
    vi: "2D TCVN 15 / ISO 3952 · Khớp nối mặt bích Ø140 (ME2090 Tuần 44)",
    en: "2D TCVN 15 / ISO 3952 · Rigid Flanged Coupling Ø140 (ME2090 Week 44)",
  },
};

export function renderKinematicContainerHtml(slug: string): string {
  const en = isEnLang();
  const isGearbox = slug === "hop-giam-toc-2-cap";
  const isWinch = slug === "tang-toi-keo-de3";
  const isSteam = slug === "steam-engine-p0003";
  const isStirling = slug === "stirling-engine-p0006";
  const isSingleView2dOnly = SINGLE_VIEW_2D_ONLY_SLUGS.has(slug);
  const customBadge = NEW_KINEMATIC_BADGES[slug];
  return `<div class="rv-kin" data-rv-kin-slug="${slug}">
    <div class="rv-cad-tools" style="flex-wrap:wrap;gap:6px;align-items:center">
      <div style="display:inline-flex;gap:3px;align-items:center;padding:2px;border:1px solid #d0d7de;border-radius:7px;background:#f8fafc" role="group" aria-label="${en ? "Diagram view mode" : "Chế độ sơ đồ"}" data-rv-kin-mode-group>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-kin-mode="2d" aria-pressed="true" style="font-weight:600">2D TCVN 15</button>
        ${
          isSingleView2dOnly
            ? ""
            : `<button type="button" class="rv-pill" data-rv-kin-mode="3d" aria-pressed="false" style="font-weight:600">${en ? "3D Motion" : "Chuyển động 3D"}</button>`
        }
      </div>
      <div style="display:none;gap:4px;align-items:center" data-rv-kin-cam-group>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-kin-cam="iso" aria-pressed="true">ISO 3D</button>
        <button type="button" class="rv-pill" data-rv-kin-cam="top" aria-pressed="false">${en ? "Top" : "Từ trên"}</button>
        <button type="button" class="rv-pill" data-rv-kin-cam="side" aria-pressed="false">${en ? "Side" : "Mặt bên"}</button>
      </div>
      <button type="button" class="rv-pill" data-rv-kin-play style="display:none">${en ? "❚❚ Pause" : "❚❚ Dừng"}</button>
      ${
        isGearbox
          ? `<button type="button" class="rv-pill rv-pill--accent" data-rv-kin-preset="7:1450" aria-pressed="true">7 kW / 1450 rpm</button>
            <button type="button" class="rv-pill" data-rv-kin-preset="15:1450" aria-pressed="false">15 kW / 1450 rpm</button>
            <label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
              <span>${en ? "Power P" : "P vào"}</span>
              <input type="range" min="3" max="22" step="1" value="7" data-rv-kin-kw style="width:72px;accent-color:#0369a1" />
              <strong data-rv-kin-kw-val style="font-variant-numeric:tabular-nums">7 kW</strong>
            </label>
            <label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
              <span>${en ? "Speed n₁" : "n₁"}</span>
              <input type="range" min="720" max="2900" step="20" value="1450" data-rv-kin-rpm style="width:78px;accent-color:#0369a1" />
              <strong data-rv-kin-rpm-val style="font-variant-numeric:tabular-nums">1450 rpm</strong>
            </label>`
          : isWinch
            ? `<label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
                <span>${en ? "Pull Load F" : "Lực kéo F"}</span>
                <input type="range" min="100" max="900" step="10" value="500" data-rv-kin-load style="width:82px;accent-color:#0369a1" />
                <strong data-rv-kin-load-val style="font-variant-numeric:tabular-nums">500 N</strong>
              </label>
              <label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
                <span>${en ? "Drum Speed n" : "Tốc độ n"}</span>
                <input type="range" min="20" max="120" step="2" value="60" data-rv-kin-winch-rpm style="width:82px;accent-color:#0369a1" />
                <strong data-rv-kin-winch-rpm-val style="font-variant-numeric:tabular-nums">60 rpm</strong>
              </label>`
            : isSteam
              ? `<label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
                  <span>${en ? "Steam p" : "Áp suất hơi p"}</span>
                  <input type="range" min="1.5" max="5.0" step="0.1" value="3.5" data-rv-kin-steam-p style="width:78px;accent-color:#0369a1" />
                  <strong data-rv-kin-steam-p-val style="font-variant-numeric:tabular-nums">3.5 bar</strong>
                </label>
                <label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
                  <span>${en ? "Reverse Gear" : "Cần đảo chiều"}</span>
                  <input type="range" min="-100" max="100" step="10" value="100" data-rv-kin-steam-notch style="width:88px;accent-color:#b45309" />
                  <strong data-rv-kin-steam-notch-val style="font-variant-numeric:tabular-nums;min-width:68px;text-align:right">FWD +100%</strong>
                </label>`
              : isStirling
                ? `<label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
                    <span>${en ? "Hot End T_H" : "Đầu nóng T_H"}</span>
                    <input type="range" min="480" max="750" step="10" value="620" data-rv-kin-stirling-th style="width:78px;accent-color:#b91c1c" />
                    <strong data-rv-kin-stirling-th-val style="font-variant-numeric:tabular-nums">620 K</strong>
                  </label>
                  <label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
                    <span>${en ? "Cold End T_C" : "Đầu lạnh T_C"}</span>
                    <input type="range" min="290" max="360" step="5" value="320" data-rv-kin-stirling-tc style="width:78px;accent-color:#0369a1" />
                    <strong data-rv-kin-stirling-tc-val style="font-variant-numeric:tabular-nums">320 K</strong>
                  </label>`
                : `<span class="rv-pill">${en ? "TCVN 15 / ISO 3952 · Kinematic Diagram" : "TCVN 15 / ISO 3952 · Sơ đồ động"}</span>`
      }
    </div>
    <div class="rv-cad-canvas" style="min-height:340px;background:#ffffff;position:relative;overflow:hidden;border-radius:8px;border:1px solid #d0d7de">
      <canvas data-rv-kin-canvas style="width:100%;height:340px;display:block;cursor:default;touch-action:none"></canvas>
      <div data-rv-kin-hint style="position:absolute;right:10px;bottom:8px;pointer-events:none;font:500 10px ui-monospace,Consolas,monospace;color:#475569;background:rgba(255,255,255,0.94);border:1px solid #d0d7de;padding:2px 7px;border-radius:4px">${
        isSingleView2dOnly
          ? en
            ? "Static 2D TCVN 15 schematic · 2D-Only single-view exam"
            : "Sơ đồ tĩnh 2D TCVN 15 · Đề thi 1 hình chiếu (Chỉ 2D)"
          : en
            ? 'Static 2D TCVN 15 schematic · Switch to "3D Motion" to orbit'
            : 'Sơ đồ tĩnh 2D TCVN 15 · Chọn "Chuyển động 3D" để xoay'
      }</div>
    </div>
    ${
      isGearbox
        ? `<div data-rv-kin-telemetry style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;font:500 11px ui-monospace,Consolas,monospace;color:#1d2430">
            <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
              <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Shaft I · Input (+ω₁)" : "Trục I · Đầu vào (+ω₁)"}</div>
              <div data-rv-kin-tele-1 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">1450 rpm · T₁ = 46 N·m</div>
            </div>
            <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
              <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Shaft II · Intermediate (−ω₂, u₁=4.0)" : "Trục II · Trung gian (−ω₂, u₁=4.0)"}</div>
              <div data-rv-kin-tele-2 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">363 rpm · T₂ = 177 N·m</div>
            </div>
            <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
              <div style="font-size:10px;color:#0369a1;text-transform:uppercase;letter-spacing:0.04em">${en ? "Shaft III · Output coaxial (+ω₃, u=12.6)" : "Trục III · Đồng trục ra (+ω₃, u=12.6)"}</div>
              <div data-rv-kin-tele-3 style="font-weight:700;margin-top:2px;color:#0369a1;font-variant-numeric:tabular-nums">115.1 rpm · T₃ = 534 N·m</div>
            </div>
          </div>`
        : isWinch
          ? `<div data-rv-kin-telemetry style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;font:500 11px ui-monospace,Consolas,monospace;color:#1d2430">
              <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Drum Torque T = F·D/2" : "Mô-men tang T = F·D/2"}</div>
                <div data-rv-kin-tele-1 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">T = 25.0 N·m</div>
              </div>
              <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Rope Speed v = πDn/60" : "Vận tốc cáp v = πDn/60"}</div>
                <div data-rv-kin-tele-2 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">v = 0.314 m/s</div>
              </div>
              <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                <div style="font-size:10px;color:#0369a1;text-transform:uppercase;letter-spacing:0.04em">${en ? "Drum Power P = T·ω" : "Công suất P = T·ω"}</div>
                <div data-rv-kin-tele-3 style="font-weight:700;margin-top:2px;color:#0369a1;font-variant-numeric:tabular-nums">P = 157.1 W</div>
              </div>
            </div>`
          : isSteam
            ? `<div data-rv-kin-telemetry style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;font:500 11px ui-monospace,Consolas,monospace;color:#1d2430">
                <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                  <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Crankshaft Speed n" : "Tốc độ trục khuỷu n"}</div>
                  <div data-rv-kin-tele-1 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">n = +271 rpm (FWD)</div>
                </div>
                <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                  <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Indicated Power P_i" : "Công suất chỉ thị P_i"}</div>
                  <div data-rv-kin-tele-2 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">P_i = 18.6 W</div>
                </div>
                <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                  <div style="font-size:10px;color:#0369a1;text-transform:uppercase;letter-spacing:0.04em">${en ? "Shaft Torque T" : "Mô-men trục T"}</div>
                  <div data-rv-kin-tele-3 style="font-weight:700;margin-top:2px;color:#0369a1;font-variant-numeric:tabular-nums">T = 0.66 N·m</div>
                </div>
              </div>`
            : isStirling
              ? `<div data-rv-kin-telemetry style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;font:500 11px ui-monospace,Consolas,monospace;color:#1d2430">
                  <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                    <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Carnot Efficiency η_C" : "Hiệu suất Carnot η_C"}</div>
                    <div data-rv-kin-tele-1 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">η_C = 48.4%</div>
                  </div>
                  <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                    <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:0.04em">${en ? "Schmidt Pressure Ratio" : "Tỷ số áp suất Schmidt"}</div>
                    <div data-rv-kin-tele-2 style="font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">p_max/p_min = 1.41</div>
                  </div>
                  <div style="background:#f8fafc;border:1px solid #d0d7de;border-radius:6px;padding:6px 10px">
                    <div style="font-size:10px;color:#0369a1;text-transform:uppercase;letter-spacing:0.04em">${en ? "Flywheel Speed n (90° lag)" : "Tốc độ bánh đà n (trễ 90°)"}</div>
                    <div data-rv-kin-tele-3 style="font-weight:700;margin-top:2px;color:#0369a1;font-variant-numeric:tabular-nums">n = 640 rpm</div>
                  </div>
                </div>`
              : ""
    }
    <span class="rv-cad-badge" data-rv-kin-readout style="margin-top:6px;display:inline-block">${
      isWinch
        ? en
          ? "2D TCVN 15 / ISO 3952 · Pure static schematic · Winch Drum Ø100/Ø140 × 150"
          : "2D TCVN 15 / ISO 3952 · Sơ đồ tĩnh chuẩn giấy · Tang tời kéo Ø100/Ø140 × 150"
        : isSteam
          ? en
            ? "2D TCVN 15 / ISO 3952 · Vertical Steam Engine (1830) · Stephenson Reverse Gear · Flywheel Ø94"
            : "2D TCVN 15 / ISO 3952 · Động cơ hơi nước đứng (1830) · Cơ cấu đảo chiều Stephenson · Bánh đà Ø94"
          : isStirling
            ? en
              ? "2D TCVN 15 / ISO 3952 · Horizontal Gamma Stirling · 90° Phase Lag + P–V Diagram"
              : "2D TCVN 15 / ISO 3952 · Động cơ Stirling nằm ngang (Gamma) · Lệch pha 90° + Giản đồ P–V"
            : customBadge
              ? en
                ? customBadge.en
                : customBadge.vi
              : en
                ? "2D TCVN 15 / ISO 3952 · Pure static schematic · Coaxial 2-stage"
                : "2D TCVN 15 / ISO 3952 · Sơ đồ tĩnh chuẩn giấy · Đồng trục 2 cấp"
    }</span>
  </div>`;
}

// ============================================================
// Shared Paper Drawing Helpers
// ============================================================

function drawPaperBackground(ctx: CanvasRenderingContext2D, w: number, h: number, gridAlpha = 0.55): void {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, w, h);

  if (gridAlpha <= 0.02) return;
  const minor = 20;
  const major = 100;

  ctx.save();
  ctx.lineWidth = 1;

  ctx.strokeStyle = PALETTE.gridMinor;
  ctx.globalAlpha = gridAlpha;
  ctx.beginPath();
  for (let x = minor; x < w; x += minor) {
    if (x % major === 0) continue;
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = minor; y < h; y += minor) {
    if (y % major === 0) continue;
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = PALETTE.gridMajor;
  ctx.globalAlpha = gridAlpha * 0.7;
  ctx.beginPath();
  for (let x = major; x < w; x += major) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = major; y < h; y += major) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCalloutLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string = PALETTE.ink,
  align: CanvasTextAlign = "center",
  bold = true,
  fontSize = 11,
): void {
  ctx.save();
  ctx.font = `${bold ? 700 : 500} ${fontSize}px ui-monospace, Consolas, monospace`;
  const metrics = ctx.measureText(text);
  const padX = 4;
  const bw = metrics.width + padX * 2;
  const bh = fontSize + 5;
  let bx = x - bw * 0.5;
  if (align === "left") bx = x;
  else if (align === "right") bx = x - bw;
  const by = y - bh * 0.5;

  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fillRect(bx, by, bw, bh);

  ctx.fillStyle = color;
  ctx.textAlign = align === "center" ? "center" : "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, align === "center" ? x : bx + padX, y + 0.5);
  ctx.restore();
}

// ============================================================
// Pure Static 2D TCVN 15 / ISO 3952 Drafting Primitives
// ============================================================

function drawCenterline2D(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.save();
  ctx.strokeStyle = PALETTE.centerline;
  ctx.lineWidth = 0.95;
  ctx.setLineDash([14, 4, 2, 4]);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

function drawBearingTCVN2D(ctx: CanvasRenderingContext2D, x: number, yCenter: number): void {
  const hw = 7.5;
  const gap = 3;
  const bh = 13;

  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.25;

  // Upper & lower rolling bearing boxes with crisp TCVN 15 "X" diagonals
  for (const dir of [-1, 1]) {
    const y0 = yCenter + dir * gap;
    const y1 = yCenter + dir * (gap + bh);
    const yTop = Math.min(y0, y1);
    const boxH = Math.abs(y1 - y0);

    ctx.fillRect(x - hw, yTop, hw * 2, boxH);
    ctx.strokeRect(x - hw, yTop, hw * 2, boxH);

    ctx.beginPath();
    ctx.moveTo(x - hw, yTop);
    ctx.lineTo(x + hw, yTop + boxH);
    ctx.moveTo(x + hw, yTop);
    ctx.lineTo(x - hw, yTop + boxH);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGearTCVN2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  yCenter: number,
  rPitch: number,
  helixSlash: "/" | "\\" | "none",
  label: string,
  labelAbove: boolean,
): void {
  const yTop = yCenter - rPitch;
  const yBot = yCenter + rPitch;
  const serifW = 10; // I-shaped top & bottom tooth-profile flange width
  const hubW = 6;
  const hubH = 9;

  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillStyle = PALETTE.paper;

  // Small white knockout band for crisp drafting clarity over centerline
  ctx.fillRect(x - 3.5, yTop + 1, 7, rPitch * 2 - 2);

  // Heavy I-shaped vertical gear web (standard TCVN 15 side-profile symbol)
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(x, yTop);
  ctx.lineTo(x, yBot);
  // Top horizontal flange (pitch/addendum bar)
  ctx.moveTo(x - serifW, yTop);
  ctx.lineTo(x + serifW, yTop);
  // Bottom horizontal flange
  ctx.moveTo(x - serifW, yBot);
  ctx.lineTo(x + serifW, yBot);
  ctx.stroke();

  // Double thin inner face lines suggesting helical cylindrical rim
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(x - 4.5, yTop + 3);
  ctx.lineTo(x - 4.5, yBot - 3);
  ctx.moveTo(x + 4.5, yTop + 3);
  ctx.lineTo(x + 4.5, yBot - 3);
  ctx.stroke();

  // Helical gear slash marks across the gear face (TCVN 15 convention)
  if (helixSlash !== "none") {
    const slashDir = helixSlash === "/" ? -1 : 1;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const sy = yCenter + i * Math.min(22, rPitch * 0.42);
      if (Math.abs(sy - yCenter) < 10 && i === 0) continue; // Keep shaft hub area crisp
      ctx.moveTo(x - 7, sy - slashDir * 3.8);
      ctx.lineTo(x + 7, sy + slashDir * 3.8);
    }
    // Small pair of helical slashes right near the top and bottom flanges
    for (const fy of [yTop + 8, yBot - 8]) {
      ctx.moveTo(x - 7, fy - slashDir * 3.4);
      ctx.lineTo(x + 7, fy + slashDir * 3.4);
    }
    ctx.stroke();
  }

  // Small shaft hub collar on centerline
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.3;
  ctx.fillRect(x - hubW, yCenter - hubH * 0.5, hubW * 2, hubH);
  ctx.strokeRect(x - hubW, yCenter - hubH * 0.5, hubW * 2, hubH);

  // Subtle horizontal tick marks at pitch-circle ends (top & bottom tangency reference)
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 0.85;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x - serifW - 5, yTop);
  ctx.lineTo(x + serifW + 5, yTop);
  ctx.moveTo(x - serifW - 5, yBot);
  ctx.lineTo(x + serifW + 5, yBot);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();

  // Crisp drafting callout label (z₁=20, z₂=80, z₃=20, z₄=63)
  const labelY = labelAbove ? yTop - 16 : yBot + 16;
  drawCalloutLabel(ctx, x, labelY, label, PALETTE.ink, "center", true, 11);
}

function drawElasticCouplingTCVN2D(ctx: CanvasRenderingContext2D, x: number, yCenter: number): void {
  const halfGap = 6.5;
  const h = 16;
  const pinY = 10;

  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.85;

  // Clear background inside coupling
  ctx.fillRect(x - halfGap - 1, yCenter - h, (halfGap + 1) * 2, h * 2);

  // Two vertical flange brackets
  ctx.beginPath();
  ctx.moveTo(x - halfGap, yCenter - h);
  ctx.lineTo(x - halfGap, yCenter + h);
  ctx.moveTo(x + halfGap, yCenter - h);
  ctx.lineTo(x + halfGap, yCenter + h);
  ctx.stroke();

  // Elastic pins (top & bottom) + small bushing circles
  ctx.lineWidth = 1.3;
  for (const sy of [yCenter - pinY, yCenter + pinY]) {
    ctx.beginPath();
    ctx.moveTo(x - halfGap - 4, sy);
    ctx.lineTo(x + halfGap + 4, sy);
    ctx.stroke();

    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(x, sy, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawOutputSprocketCouplingTCVN2D(ctx: CanvasRenderingContext2D, x: number, yCenter: number): void {
  const r = 18;
  const w = 11;

  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;

  // Chain/sprocket or output coupling TCVN 15 drafting symbol
  ctx.fillRect(x - 4, yCenter - r, 8, r * 2);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  // Flange plates
  ctx.moveTo(x - w * 0.5, yCenter - r);
  ctx.lineTo(x + w * 0.5, yCenter - r);
  ctx.moveTo(x - w * 0.5, yCenter + r);
  ctx.lineTo(x + w * 0.5, yCenter + r);
  ctx.moveTo(x, yCenter - r);
  ctx.lineTo(x, yCenter + r);
  ctx.stroke();

  // Small pitch teeth ticks indicating chain drive output
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(x - 5, yCenter - r - 4);
  ctx.lineTo(x + 5, yCenter - r - 4);
  ctx.moveTo(x - 5, yCenter + r + 4);
  ctx.lineTo(x + 5, yCenter + r + 4);
  ctx.stroke();

  // Downward dashed chain run indicating power takeoff
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.05;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x - 5, yCenter + r + 4);
  ctx.lineTo(x - 5, yCenter + r + 26);
  ctx.moveTo(x + 5, yCenter + r + 4);
  ctx.lineTo(x + 5, yCenter + r + 26);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawMotorTCVN2D(ctx: CanvasRenderingContext2D, x: number, yCenter: number, r: number, motorCode: string): void {
  ctx.save();
  // Motor base mounting triangle/foot hatching below circle
  const baseY = yCenter + r + 10;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - 16, yCenter + r - 3);
  ctx.lineTo(x - 22, baseY);
  ctx.moveTo(x + 16, yCenter + r - 3);
  ctx.lineTo(x + 22, baseY);
  ctx.moveTo(x - 28, baseY);
  ctx.lineTo(x + 28, baseY);
  ctx.stroke();

  // Crisp drafting ground hatch strokes under motor base
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  for (let hx = -24; hx <= 24; hx += 8) {
    ctx.moveTo(x + hx, baseY);
    ctx.lineTo(x + hx - 5, baseY + 6);
  }
  ctx.stroke();

  // Main TCVN 15 / ISO 3952 motor circle
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(x, yCenter, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner "M" symbol
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "700 18px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("M", x, yCenter + 1);
  ctx.restore();

  drawCalloutLabel(ctx, x, baseY + 18, motorCode, PALETTE.ink, "center", true, 10.5);
}

function drawStaticSpinArrow2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  yCenter: number,
  rx: number,
  ry: number,
  arrowDownFront: boolean,
  label: string,
): void {
  ctx.save();
  ctx.strokeStyle = PALETTE.accent;
  ctx.fillStyle = PALETTE.accent;
  ctx.lineWidth = 1.5;

  // Crisp static elliptical TCVN rotation arrow around horizontal shaft
  ctx.beginPath();
  ctx.ellipse(x, yCenter, rx, ry, 0, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();

  const tipAngle = arrowDownFront ? Math.PI * 0.42 : -Math.PI * 0.42;
  const tx = x + Math.cos(tipAngle) * rx;
  const ty = yCenter + Math.sin(tipAngle) * ry;
  const dir = arrowDownFront ? 1 : -1;

  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx - dir * 2.5 - 4.2, ty - dir * 6.5);
  ctx.lineTo(tx - dir * 2.5 + 3.8, ty - dir * 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawCalloutLabel(ctx, x, yCenter - ry - 11, label, PALETTE.accent, "center", true, 10.5);
}

function drawDimensionVertical2D(
  ctx: CanvasRenderingContext2D,
  xDim: number,
  xExt1Start: number,
  xExt2Start: number,
  yTop: number,
  yBot: number,
  label: string,
): void {
  ctx.save();
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.0;

  // Horizontal extension lines from Shaft I & Shaft II centerlines
  ctx.beginPath();
  ctx.moveTo(xExt1Start, yTop);
  ctx.lineTo(xDim + 10, yTop);
  ctx.moveTo(xExt2Start, yBot);
  ctx.lineTo(xDim + 10, yBot);
  // Vertical dimension line
  ctx.moveTo(xDim, yTop);
  ctx.lineTo(xDim, yBot);
  ctx.stroke();

  // Sharp closed drafting arrowheads
  const drawArrow = (ay: number, dir: 1 | -1): void => {
    ctx.beginPath();
    ctx.moveTo(xDim, ay);
    ctx.lineTo(xDim - 3.2, ay + dir * 8.5);
    ctx.lineTo(xDim + 3.2, ay + dir * 8.5);
    ctx.closePath();
    ctx.fill();
  };
  drawArrow(yTop, 1);
  drawArrow(yBot, -1);
  ctx.restore();

  drawCalloutLabel(ctx, xDim, (yTop + yBot) * 0.5, label, PALETTE.ink, "center", true, 10.5);
}

function drawPitchTangency2D(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGearbox2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  powerKw: number,
  rpm1: number,
  rpm2: number,
  rpm3: number,
): void {
  const G = GEARBOX_PARAMS;
  const en = isEnLang();

  // Clean drafting paper background (minimal hairline paper grid)
  drawPaperBackground(ctx, w, h, 0.25);

  // Subtle textbook technical border inside canvas
  ctx.save();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
  ctx.restore();

  // Virtual textbook sheet layout (uniformly scaled & centered inside canvas)
  const vw = 780;
  const vh = 370;
  const scale = Math.min((w - 28) / vw, (h - 24) / vh);
  const ox = (w - vw * scale) * 0.5;
  const oy = (h - vh * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Exact geometry stations keeping coaxial Shaft I / III and exact tangency r1+r2 = r3+r4 = awPx
  const y1 = 128; // Shaft I & III coaxial centerline
  const y2 = 238; // Shaft II centerline
  const awPx = y2 - y1; // 110
  const r1 = 22; // z1 = 20
  const r2 = awPx - r1; // 88 (z2 = 80)
  const r3 = (G.z3 / (G.z3 + G.z4)) * awPx; // 26.51 (z3 = 20)
  const r4 = awPx - r3; // 83.49 (z4 = 63)

  const xMotor = 74;
  const rMotor = 30;
  const xCoup = 152;
  const xB1 = 212;
  const xS1 = 290;
  const xB2 = 368;
  const xB3a = 420;
  const xS2 = 502;
  const xB3b = 582;
  const xOutCoup = 634;
  const xOutEnd = 668;
  const xDim = 708;

  // Title block micro-stamp in top-left corner of the schematic sheet
  ctx.save();
  ctx.font = "600 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    en
      ? `TCVN 15 / ISO 3952 · P = ${powerKw} kW · u = ${(G.u1 * G.u2).toFixed(2)}`
      : `TCVN 15 / ISO 3952 · P = ${powerKw} kW · u = ${(G.u1 * G.u2).toFixed(2)}`,
    22,
    12,
  );
  ctx.restore();

  // 1. Hairline red dash-dot centerlines (drawn behind ink elements)
  drawCenterline2D(ctx, xMotor - rMotor - 14, y1, xOutEnd + 18, y1);
  drawCenterline2D(ctx, xB1 - 24, y2, xB3b + 24, y2);

  // Subtle vertical gearbox housing dashed boundary (optional clean TCVN frame around gears & bearings)
  ctx.save();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.0;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(xB1 - 16, y1 - r4 - 6, xB3b - xB1 + 32, y2 + r2 - (y1 - r4) + 12);
  ctx.setLineDash([]);
  ctx.restore();

  // 2. Solid shaft lines (thick crisp black drafting ink)
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  // Shaft I: from motor right edge through bearings B1 & B2
  ctx.moveTo(xMotor + rMotor, y1);
  ctx.lineTo(xB2 + 16, y1);
  // Shaft II: intermediate shaft across B1 .. B3b
  ctx.moveTo(xB1 - 14, y2);
  ctx.lineTo(xB3b + 14, y2);
  // Shaft III: coaxial output shaft from B3a to output end
  ctx.moveTo(xB3a - 16, y1);
  ctx.lineTo(xOutEnd, y1);
  ctx.stroke();

  // Tiny center break lines between coaxial Shaft I and Shaft III
  const xGap = (xB2 + 16 + xB3a - 16) * 0.5;
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(xGap - 5, y1 - 4, 10, 8);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(xGap - 5, y1 - 6);
  ctx.lineTo(xGap - 5, y1 + 6);
  ctx.moveTo(xGap + 5, y1 - 6);
  ctx.lineTo(xGap + 5, y1 + 6);
  ctx.stroke();
  ctx.restore();

  // 3. Standard TCVN 15 Electric Motor circle "M" + designation
  drawMotorTCVN2D(ctx, xMotor, y1, rMotor, G.motorCode);

  // 4. Standard TCVN 15 Elastic Pin Coupling
  drawElasticCouplingTCVN2D(ctx, xCoup, y1);

  // 5. Six TCVN 15 "X"-in-box rolling bearing symbols
  drawBearingTCVN2D(ctx, xB1, y1);
  drawBearingTCVN2D(ctx, xB2, y1);
  drawBearingTCVN2D(ctx, xB1, y2);
  drawBearingTCVN2D(ctx, xB3b, y2);
  drawBearingTCVN2D(ctx, xB3a, y1);
  drawBearingTCVN2D(ctx, xB3b, y1);

  // 6. Four I-shaped side-profile helical gear symbols with exact pitch tangency
  drawGearTCVN2D(ctx, xS1, y1, r1, "/", `z₁ = ${G.z1}`, true);
  drawGearTCVN2D(ctx, xS1, y2, r2, "\\", `z₂ = ${G.z2}`, false);
  drawGearTCVN2D(ctx, xS2, y2, r3, "/", `z₃ = ${G.z3}`, false);
  drawGearTCVN2D(ctx, xS2, y1, r4, "\\", `z₄ = ${G.z4}`, true);

  // Exact pitch-point tangency dots
  drawPitchTangency2D(ctx, xS1, y1 + r1);
  drawPitchTangency2D(ctx, xS2, y2 - r3);

  // 7. Output chain / coupling symbol on Shaft III
  drawOutputSprocketCouplingTCVN2D(ctx, xOutCoup, y1);

  // 8. Clean Roman numeral shaft designations (I, II, III)
  drawCalloutLabel(ctx, 182, y1 - 24, "I", PALETTE.ink, "center", true, 12);
  drawCalloutLabel(ctx, 396, y2 + 24, "II", PALETTE.ink, "center", true, 12);
  drawCalloutLabel(ctx, 608, y1 - 24, "III", PALETTE.ink, "center", true, 12);

  // 9. Static restrained steel-blue ω rotation direction arrows
  drawStaticSpinArrow2D(ctx, 126, y1, 5.5, 19, true, "ω₁");
  drawStaticSpinArrow2D(ctx, 396, y2, 5.5, 19, false, "ω₂");
  drawStaticSpinArrow2D(ctx, 661, y1, 5.5, 19, true, "ω₃");

  // 10. Live numeric RPM callouts updating instantaneously from sliders
  drawCalloutLabel(ctx, xCoup, y1 + 36, `n₁ = ${rpm1.toFixed(0)} rpm`, PALETTE.inkMuted, "center", true, 10.5);
  drawCalloutLabel(ctx, 396, y2 - 34, `n₂ = ${rpm2.toFixed(0)} rpm`, PALETTE.inkMuted, "center", true, 10.5);
  drawCalloutLabel(ctx, xOutCoup + 4, y1 - 38, `n₃ = ${rpm3.toFixed(1)} rpm`, PALETTE.accent, "center", true, 10.5);

  // 11. Vertical center distance dimension bracket a_w = 135 mm
  drawDimensionVertical2D(ctx, xDim, xOutEnd + 6, xB3b + 20, y1, y2, `a_w = ${G.awMm} mm`);

  ctx.restore();
}

function drawWinch2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  loadN: number,
  rpm: number,
  ropeSpeed: number,
): void {
  const en = isEnLang();
  drawPaperBackground(ctx, w, h, 0.25);

  ctx.save();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
  ctx.restore();

  const vw = 780;
  const vh = 370;
  const scale = Math.min((w - 28) / vw, (h - 24) / vh);
  const ox = (w - vw * scale) * 0.5;
  const oy = (h - vh * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const yAxis = 152;
  const xCap = 98;
  const xBL = 128;
  const xShoulder = 156;
  const xDrumL = 178;
  const xDrumR = 408;
  const xSpacerL = 414;
  const xSpacerR = 440;
  const xBR = 460;
  const xShaftEnd = 528;
  const xCoupling = 576;
  const xMotor = 672;
  const rMotor = 32;

  const rBarrel = 56; // represents Ø100
  const rFlange = 78; // represents Ø140
  const flangeW = 11;

  // Title micro-stamp
  ctx.save();
  ctx.font = "600 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    en
      ? `TCVN 15 / ISO 3952 · Winch Drum · D = Ø100 / Ø140 × 150 · F = ${loadN} N`
      : `TCVN 15 / ISO 3952 · Tang tời kéo · D = Ø100 / Ø140 × 150 · F = ${loadN} N`,
    22,
    12,
  );
  ctx.restore();

  // Dashed housing boundary U-frame hint
  ctx.save();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.1;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(xBL - 18, yAxis - rFlange - 18);
  ctx.lineTo(xBL - 18, yAxis + 126);
  ctx.lineTo(xBR + 20, yAxis + 126);
  ctx.lineTo(xBR + 20, yAxis - rFlange - 18);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Red dash-dot centerline
  drawCenterline2D(ctx, xCap - 32, yAxis, xMotor + rMotor + 20, yAxis);

  // Solid shaft line (from left bearing through drum & right bearing to motor)
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(xBL - 10, yAxis);
  ctx.lineTo(xMotor - rMotor, yAxis);
  ctx.stroke();
  ctx.restore();

  // Shaft shoulder Ø24 indicator
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(xShoulder - 6, yAxis - 10, 12, 20);
  ctx.strokeRect(xShoulder - 6, yAxis - 10, 12, 20);
  ctx.restore();

  // Left Retaining Cap with 1 mm axial gap callout
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.fillRect(xCap - 10, yAxis - 24, 10, 48);
  ctx.strokeRect(xCap - 10, yAxis - 24, 10, 48);
  // Spigot
  ctx.fillRect(xCap, yAxis - 14, 10, 28);
  ctx.strokeRect(xCap, yAxis - 14, 10, 28);
  ctx.restore();

  // Twin 6003-Z Rolling Bearings (left & right)
  drawBearingTCVN2D(ctx, xBL, yAxis);
  drawBearingTCVN2D(ctx, xBR, yAxis);

  // Spacer sleeve 15 mm
  ctx.save();
  ctx.fillStyle = "#f1f5f9";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.fillRect(xSpacerL, yAxis - 9, xSpacerR - xSpacerL, 18);
  ctx.strokeRect(xSpacerL, yAxis - 9, xSpacerR - xSpacerL, 18);
  ctx.restore();

  // Winch Drum body (Ø100 barrel + Ø140 flanges)
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  // Barrel
  ctx.fillRect(xDrumL + flangeW, yAxis - rBarrel, xDrumR - xDrumL - flangeW * 2, rBarrel * 2);
  ctx.strokeRect(xDrumL + flangeW, yAxis - rBarrel, xDrumR - xDrumL - flangeW * 2, rBarrel * 2);
  // Left & Right flanges
  ctx.fillRect(xDrumL, yAxis - rFlange, flangeW, rFlange * 2);
  ctx.strokeRect(xDrumL, yAxis - rFlange, flangeW, rFlange * 2);
  ctx.fillRect(xDrumR - flangeW, yAxis - rFlange, flangeW, rFlange * 2);
  ctx.strokeRect(xDrumR - flangeW, yAxis - rFlange, flangeW, rFlange * 2);
  // Subtle wire-rope diagonal hatch lines on barrel
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 0.9;
  for (let rx = xDrumL + flangeW + 10; rx < xDrumR - flangeW - 6; rx += 12) {
    ctx.beginPath();
    ctx.moveTo(rx, yAxis - rBarrel + 2);
    ctx.lineTo(rx + 6, yAxis + rBarrel - 2);
    ctx.stroke();
  }
  ctx.restore();

  // Key symbols (5×5×20 on drum left hub & drive shaft Ø15)
  ctx.save();
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(xDrumL + 22, yAxis - 10, 22, 5); // drum key
  ctx.fillRect(xShaftEnd - 22, yAxis - 9, 22, 5); // output drive key
  ctx.restore();

  // Elastic coupling + Motor M
  drawElasticCouplingTCVN2D(ctx, xCoupling, yAxis);
  drawMotorTCVN2D(ctx, xMotor, yAxis, rMotor, en ? "Drive Motor" : "Động cơ dẫn");

  // Hanging wire rope tangent off drum bottom pulling load Q downward
  const xRope = (xDrumL + xDrumR) * 0.5;
  const yRopeStart = yAxis + rBarrel;
  const yLoadTop = yAxis + 124;
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(xRope, yRopeStart);
  ctx.lineTo(xRope, yLoadTop);
  ctx.stroke();

  // Load block Q
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.9;
  ctx.fillRect(xRope - 28, yLoadTop, 56, 36);
  ctx.strokeRect(xRope - 28, yLoadTop, 56, 36);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`Q=${loadN}N`, xRope, yLoadTop + 18);

  // Downward velocity arrow v beside rope
  ctx.strokeStyle = PALETTE.accent;
  ctx.fillStyle = PALETTE.accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(xRope + 20, yRopeStart + 14);
  ctx.lineTo(xRope + 20, yLoadTop - 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(xRope + 20, yLoadTop - 4);
  ctx.lineTo(xRope + 16.5, yLoadTop - 13);
  ctx.lineTo(xRope + 23.5, yLoadTop - 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Rotation arrow ω on drive shaft
  drawStaticSpinArrow2D(ctx, xCoupling - 30, yAxis, 5.5, 20, true, "ω");

  // Clean dimension callouts
  ctx.save();
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 0.95;
  // L = 234 across shaft
  ctx.beginPath();
  ctx.moveTo(xBL - 10, yAxis - 106);
  ctx.lineTo(xShaftEnd + 10, yAxis - 106);
  ctx.moveTo(xBL - 10, yAxis - 18);
  ctx.lineTo(xBL - 10, yAxis - 112);
  ctx.moveTo(xShaftEnd + 10, yAxis - 14);
  ctx.lineTo(xShaftEnd + 10, yAxis - 112);
  ctx.stroke();
  // Drum diameter Ø140 / Ø100
  ctx.restore();

  drawCalloutLabel(ctx, (xBL + xShaftEnd) * 0.5, yAxis - 114, "L = 234 mm", PALETTE.ink, "center", true, 10.5);
  drawCalloutLabel(ctx, xRope, yAxis - rFlange - 12, "D = Ø100 · Ø140 × 150", PALETTE.ink, "center", true, 10.5);
  drawCalloutLabel(ctx, xDrumL + 33, yAxis + 22, "5×5×20", PALETTE.accent, "center", true, 9.5);
  drawCalloutLabel(ctx, xSpacerL + 13, yAxis - 22, "15", PALETTE.inkMuted, "center", true, 9.5);
  drawCalloutLabel(ctx, xCap - 5, yAxis + 42, en ? "Cap (1 mm gap)" : "Nắp (hở 1 mm)", PALETTE.inkMuted, "center", true, 9.5);
  drawCalloutLabel(ctx, xBL, yAxis + 32, "6003-Z", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(ctx, xBR, yAxis + 32, "6003-Z", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(ctx, xShaftEnd, yAxis + 24, "Ø15 (5×5×20)", PALETTE.accent, "center", true, 9.5);
  drawCalloutLabel(ctx, xShoulder, yAxis - 22, "Ø24", PALETTE.inkMuted, "center", true, 9.5);
  drawCalloutLabel(ctx, xRope + 64, (yRopeStart + yLoadTop) * 0.5, `v = ${ropeSpeed.toFixed(3)} m/s`, PALETTE.accent, "center", true, 10);
  drawCalloutLabel(ctx, xCoupling - 30, yAxis + 38, `n = ${rpm.toFixed(0)} rpm`, PALETTE.inkMuted, "center", true, 10);
  drawCalloutLabel(ctx, xBR - 60, yAxis + 138, "2× 6003-Z · C45 / GX15-32", PALETTE.inkMuted, "center", false, 9.5);

  ctx.restore();
}

// ============================================================
// Steam Engine (P0003) & Stirling Engine (P0006) Helpers
// ============================================================

interface SteamKinematics {
  rpmSigned: number;
  rpmAbs: number;
  pmBar: number;
  powerW: number;
  torqueNm: number;
  notchNorm: number;
  modeLabel: string;
}

function computeSteamPhysics(pressureBar: number, notch: number): SteamKinematics {
  const notchNorm = Math.max(-1, Math.min(1, notch / 100));
  const absNotch = Math.abs(notchNorm);
  const vs = (Math.PI / 4) * STEAM_PARAMS.boreM * STEAM_PARAMS.boreM * STEAM_PARAMS.strokeM;
  const dir = notchNorm > 0.01 ? 1 : notchNorm < -0.01 ? -1 : 0;
  const pmBar = dir === 0 ? 0 : pressureBar * (0.32 + 0.3 * absNotch);
  const rpmAbs = dir === 0 ? 0 : Math.pow(absNotch, 0.72) * 145 * Math.sqrt(Math.max(0.1, pressureBar));
  const rpmSigned = dir * rpmAbs;
  const powerW = dir === 0 ? 0 : pmBar * 1e5 * vs * 2 * (rpmAbs / 60);
  const torqueNm = dir === 0 || rpmAbs < 1 ? 0 : powerW / ((2 * Math.PI * rpmAbs) / 60);
  const modeLabel = dir > 0 ? "FWD" : dir < 0 ? "REV" : "NEUTRAL";
  return { rpmSigned, rpmAbs, pmBar, powerW, torqueNm, notchNorm, modeLabel };
}

interface StirlingKinematics {
  etaCarnot: number;
  pressureRatio: number;
  rpm: number;
  pMin: number;
  pMax: number;
  vMin: number;
  vMax: number;
  pvPoint: (theta: number) => { v: number; p: number };
}

function computeStirlingPhysics(tHot: number, tCold: number): StirlingKinematics {
  const th = Math.max(tHot, tCold + 20);
  const tc = Math.min(tCold, th - 20);
  const etaCarnot = 1 - tc / th;
  const kappa = STIRLING_PARAMS.sweptRatio;
  const dead = STIRLING_PARAMS.deadRatio;
  const tm = (th + tc) * 0.5;

  const denomAt = (theta: number): number => {
    const ve = 0.5 * (1 - Math.cos(theta));
    const vc = 0.5 * (1 + Math.cos(theta)) + 0.5 * kappa * (1 - Math.sin(theta));
    return ve / th + dead / tm + vc / tc;
  };
  const volAt = (theta: number): number => 1 + dead + 0.5 * kappa * (1 - Math.sin(theta));

  let dMin = Infinity;
  let dMax = -Infinity;
  let dSum = 0;
  const samples = 72;
  for (let i = 0; i < samples; i++) {
    const d = denomAt((i * Math.PI * 2) / samples);
    if (d < dMin) dMin = d;
    if (d > dMax) dMax = d;
    dSum += d;
  }
  const dMean = dSum / samples;
  const pMin = dMean / dMax;
  const pMax = dMean / dMin;
  const pressureRatio = pMax / pMin;
  const vMin = 1 + dead;
  const vMax = 1 + dead + kappa;
  const rpm = Math.max(0, Math.round(640 * Math.sqrt(Math.max(0, (th - tc - 40) / 260))));

  return {
    etaCarnot,
    pressureRatio,
    rpm,
    pMin,
    pMax,
    vMin,
    vMax,
    pvPoint: (theta: number) => ({
      v: volAt(theta),
      p: dMean / denomAt(theta),
    }),
  };
}

function drawStirlingPVInset(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pw: number,
  ph: number,
  phys: StirlingKinematics,
  theta: number | null,
  en: boolean,
): void {
  ctx.save();
  // Clean inset white card
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.1;
  ctx.fillRect(x, y, pw, ph);
  ctx.strokeRect(x, y, pw, ph);

  // Header
  ctx.font = "700 9px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(en ? "P–V Diagram (Schmidt 90°)" : "Giản đồ P–V (Schmidt 90°)", x + 7, y + 5);

  const axL = x + 22;
  const axR = x + pw - 10;
  const axT = y + 20;
  const axB = y + ph - 18;
  const plotW = axR - axL;
  const plotH = axB - axT;

  // Axes
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(axL, axT - 3);
  ctx.lineTo(axL, axB);
  ctx.lineTo(axR + 3, axB);
  ctx.stroke();

  // Axis labels
  ctx.font = "700 8.5px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("P", axL - 5, axT + 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("V", axR - 2, axB + 4);

  const vSpan = Math.max(0.01, phys.vMax - phys.vMin);
  const pPad = (phys.pMax - phys.pMin) * 0.16;
  const pLo = phys.pMin - pPad;
  const pHi = phys.pMax + pPad;
  const pSpan = Math.max(0.01, pHi - pLo);

  const mapX = (v: number) => axL + ((v - phys.vMin) / vSpan) * (plotW - 10) + 5;
  const mapY = (p: number) => axB - ((p - pLo) / pSpan) * (plotH - 4) - 2;

  // Loop path + subtle tinted interior
  ctx.beginPath();
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const pt = phys.pvPoint((i * Math.PI * 2) / n);
    const sx = mapX(pt.v);
    const sy = mapY(pt.p);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(3, 105, 161, 0.09)";
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Small clockwise direction arrow on top edge (θ ≈ 0.85π)
  const a0 = Math.PI * 0.95;
  const a1 = Math.PI * 1.05;
  const pA0 = phys.pvPoint(a0);
  const pA1 = phys.pvPoint(a1);
  const tx0 = mapX(pA0.v);
  const ty0 = mapY(pA0.p);
  const tx1 = mapX(pA1.v);
  const ty1 = mapY(pA1.p);
  const ang = Math.atan2(ty1 - ty0, tx1 - tx0);
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(tx1, ty1);
  ctx.lineTo(tx1 - Math.cos(ang - 0.5) * 5.5, ty1 - Math.sin(ang - 0.5) * 5.5);
  ctx.lineTo(tx1 - Math.cos(ang + 0.5) * 5.5, ty1 - Math.sin(ang + 0.5) * 5.5);
  ctx.closePath();
  ctx.fill();

  // Hot / Cold label hints
  ctx.font = "600 8px ui-monospace, Consolas, monospace";
  ctx.fillStyle = HOT_INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("T_H", axL + 4, axT + 7);
  ctx.fillStyle = PALETTE.accent;
  ctx.textAlign = "right";
  ctx.fillText("T_C", axR - 2, axB - 7);

  // Pressure ratio footnote
  ctx.font = "600 8px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`r_p = ${phys.pressureRatio.toFixed(2)}`, axL + 4, y + ph - 4);

  // Live operating dot in 3D Motion mode
  if (theta !== null) {
    const cur = phys.pvPoint(theta);
    const dx = mapX(cur.v);
    const dy = mapY(cur.p);
    ctx.fillStyle = HOT_INK;
    ctx.strokeStyle = PALETTE.paper;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(dx, dy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSteam2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pressureBar: number,
  notch: number,
  phys: SteamKinematics,
): void {
  const en = isEnLang();
  drawPaperBackground(ctx, w, h, 0.25);

  ctx.save();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
  ctx.restore();

  const vw = 780;
  const vh = 370;
  const scale = Math.min((w - 28) / vw, (h - 24) / vh);
  const ox = (w - vw * scale) * 0.5;
  const oy = (h - vh * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Sheet header stamp
  ctx.save();
  ctx.font = "600 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    en
      ? `TCVN 15 / ISO 3952 · Vertical Steam Engine (1830) · p = ${pressureBar.toFixed(1)} bar · ${phys.modeLabel} ${notch >= 0 ? "+" : ""}${notch}%`
      : `TCVN 15 / ISO 3952 · Động cơ hơi nước đứng (1830) · p = ${pressureBar.toFixed(1)} bar · ${phys.modeLabel} ${notch >= 0 ? "+" : ""}${notch}%`,
    22,
    12,
  );
  ctx.restore();

  // Geometry coordinates (static textbook pose at θ = 0.65 rad)
  const cx = 295;
  const yCrank = 278;
  const crankR = 32;
  const rodL = 104;
  const theta = 0.62;
  const crankPinX = cx + Math.sin(theta) * crankR;
  const crankPinY = yCrank - Math.cos(theta) * crankR;
  const crossY = yCrank - (Math.cos(theta) * crankR + Math.sqrt(rodL * rodL - Math.pow(Math.sin(theta) * crankR, 2)));
  const cylTop = 44;
  const cylBot = 122;
  const cylHW = 32;
  const pistonY = crossY - 94;

  const chestX = 368;
  const chestW = 34;
  const chestTop = 52;
  const chestBot = 114;

  // Ground oak stand + cast A-frame plinth
  ctx.save();
  ctx.fillStyle = "#f1f5f9";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(145, 326, 360, 14);
  ctx.strokeRect(145, 326, 360, 14);
  // Subtle hatch strokes under base
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let hx = 152; hx <= 496; hx += 12) {
    ctx.moveTo(hx, 340);
    ctx.lineTo(hx - 6, 348);
  }
  ctx.stroke();
  ctx.restore();

  // Red dash-dot centerlines
  drawCenterline2D(ctx, cx, 26, cx, 324);
  drawCenterline2D(ctx, 130, yCrank, 520, yCrank);
  drawCenterline2D(ctx, chestX + chestW * 0.5, 42, chestX + chestW * 0.5, 210);

  // Dashed cast A-frame outline
  ctx.save();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.1;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(cx - 56, 326);
  ctx.lineTo(cx - 32, cylBot + 6);
  ctx.lineTo(cx + 32, cylBot + 6);
  ctx.lineTo(cx + 56, 326);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Flywheel Ø94 (shown on left in schematic + dashed edge rim behind shaft)
  const fwX = 186;
  const fwR = 62;
  ctx.save();
  ctx.fillStyle = "rgba(248, 250, 252, 0.92)";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(fwX, yCrank, fwR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(fwX, yCrank, fwR - 9, 0, Math.PI * 2);
  ctx.stroke();
  // 6 spokes
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.2;
    ctx.beginPath();
    ctx.moveTo(fwX + Math.cos(a) * 11, yCrank + Math.sin(a) * 11);
    ctx.lineTo(fwX + Math.cos(a) * (fwR - 9), yCrank + Math.sin(a) * (fwR - 9));
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(fwX, yCrank, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Crankshaft line linking flywheel, main bearing, crank & twin eccentrics
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(fwX - 18, yCrank);
  ctx.lineTo(486, yCrank);
  ctx.stroke();
  ctx.restore();

  // Twin bearing symbols on shaft
  drawBearingTCVN2D(ctx, 240, yCrank);
  drawBearingTCVN2D(ctx, 412, yCrank);

  // Cylinder walls (cutaway section showing piston + ports)
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.fillRect(cx - cylHW, cylTop, cylHW * 2, cylBot - cylTop);
  ctx.strokeRect(cx - cylHW, cylTop, cylHW * 2, cylBot - cylTop);
  // Top & bottom brass covers (flanged caps)
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(cx - cylHW - 6, cylTop - 9, (cylHW + 6) * 2, 9);
  ctx.strokeRect(cx - cylHW - 6, cylTop - 9, (cylHW + 6) * 2, 9);
  ctx.fillRect(cx - cylHW - 6, cylBot, (cylHW + 6) * 2, 9);
  ctx.strokeRect(cx - cylHW - 6, cylBot, (cylHW + 6) * 2, 9);
  // Steam port passages connecting cylinder to steam chest
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(cx + cylHW - 1, cylTop + 14, chestX - (cx + cylHW) + 2, 10);
  ctx.strokeRect(cx + cylHW - 1, cylTop + 14, chestX - (cx + cylHW) + 2, 10);
  ctx.fillRect(cx + cylHW - 1, cylBot - 24, chestX - (cx + cylHW) + 2, 10);
  ctx.strokeRect(cx + cylHW - 1, cylBot - 24, chestX - (cx + cylHW) + 2, 10);
  ctx.restore();

  // Piston inside cylinder
  ctx.save();
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.7;
  ctx.fillRect(cx - cylHW + 3, pistonY - 10, cylHW * 2 - 6, 20);
  ctx.strokeRect(cx - cylHW + 3, pistonY - 10, cylHW * 2 - 6, 20);
  // Piston ring groove
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - cylHW + 3, pistonY - 4);
  ctx.lineTo(cx + cylHW - 3, pistonY - 4);
  ctx.moveTo(cx - cylHW + 3, pistonY + 4);
  ctx.lineTo(cx + cylHW - 3, pistonY + 4);
  ctx.stroke();
  ctx.restore();

  // Side Steam Chest + Slide Valve (000.036)
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.9;
  ctx.fillRect(chestX, chestTop, chestW, chestBot - chestTop);
  ctx.strokeRect(chestX, chestTop, chestW, chestBot - chestTop);
  // D-slide valve body
  const valveY = (chestTop + chestBot) * 0.5 - 5;
  ctx.fillStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.fillRect(chestX + 4, valveY - 15, 16, 30);
  ctx.strokeRect(chestX + 4, valveY - 15, 16, 30);
  // D-cavity
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(chestX + 4, valveY - 7, 9, 14);
  ctx.strokeRect(chestX + 4, valveY - 7, 9, 14);
  // Valve rod downward
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(chestX + 12, valveY + 15);
  ctx.lineTo(chestX + 12, 186);
  ctx.stroke();
  ctx.restore();

  // Live steam inlet & exhaust arrows on steam chest
  ctx.save();
  ctx.strokeStyle = PALETTE.accent;
  ctx.fillStyle = PALETTE.accent;
  ctx.lineWidth = 1.7;
  // Inlet arrow (top right into steam chest)
  ctx.beginPath();
  ctx.moveTo(chestX + chestW + 44, chestTop + 18);
  ctx.lineTo(chestX + chestW + 2, chestTop + 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(chestX + chestW + 2, chestTop + 18);
  ctx.lineTo(chestX + chestW + 10, chestTop + 14);
  ctx.lineTo(chestX + chestW + 10, chestTop + 22);
  ctx.closePath();
  ctx.fill();
  // Exhaust arrow (bottom right out of steam chest)
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.beginPath();
  ctx.moveTo(chestX + chestW + 2, chestBot - 16);
  ctx.lineTo(chestX + chestW + 44, chestBot - 16);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(chestX + chestW + 46, chestBot - 16);
  ctx.lineTo(chestX + chestW + 38, chestBot - 20);
  ctx.lineTo(chestX + chestW + 38, chestBot - 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crosshead Guideway + Piston Rod + Crosshead
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 18, 140);
  ctx.lineTo(cx - 18, 206);
  ctx.moveTo(cx + 18, 140);
  ctx.lineTo(cx + 18, 206);
  ctx.stroke();
  // Guide hatch ticks
  ctx.lineWidth = 0.85;
  for (let gy = 146; gy <= 202; gy += 10) {
    ctx.beginPath();
    ctx.moveTo(cx - 18, gy);
    ctx.lineTo(cx - 24, gy + 5);
    ctx.moveTo(cx + 18, gy);
    ctx.lineTo(cx + 24, gy + 5);
    ctx.stroke();
  }
  // Piston rod
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, pistonY + 10);
  ctx.lineTo(cx, crossY);
  ctx.stroke();
  // Crosshead block
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.8;
  ctx.fillRect(cx - 15, crossY - 10, 30, 20);
  ctx.strokeRect(cx - 15, crossY - 10, 30, 20);
  ctx.restore();

  // Crank arm & Connecting rod
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx, yCrank);
  ctx.lineTo(crankPinX, crankPinY);
  ctx.stroke();
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(crankPinX, crankPinY);
  ctx.lineTo(cx, crossY);
  ctx.stroke();
  for (const [px, py] of [
    [cx, yCrank],
    [crankPinX, crankPinY],
    [cx, crossY],
  ] as const) {
    ctx.fillStyle = PALETTE.paper;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Twin Eccentrics on crankshaft (+90° & -90°)
  const ecc1X = 448;
  const ecc2X = 472;
  const eccR = 13;
  ctx.save();
  ctx.fillStyle = "#f1f5f9";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ecc1X, yCrank - 6, eccR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ecc2X, yCrank + 6, eccR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Copper Stephenson Curved Reverse Link (accent #b45309)
  const linkShift = (notch / 100) * 18;
  const linkCx = chestX + 12 + linkShift * 0.6;
  const linkCy = 186;
  ctx.save();
  // Eccentric rods from twin eccentrics up to link ends
  ctx.strokeStyle = COPPER_INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(ecc1X, yCrank - 12);
  ctx.lineTo(linkCx - 28, linkCy + 4);
  ctx.moveTo(ecc2X, yCrank + 12);
  ctx.lineTo(linkCx + 28, linkCy - 4);
  ctx.stroke();

  // Curved slotted Stephenson link
  ctx.strokeStyle = COPPER_INK;
  ctx.lineWidth = 7.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(linkCx, linkCy - 70, 74, Math.PI * 0.36, Math.PI * 0.64);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(linkCx, linkCy - 70, 74, Math.PI * 0.38, Math.PI * 0.62);
  ctx.stroke();
  ctx.lineCap = "butt";

  // Dark PVC-U Reverse Gear Link Block on valve rod axis
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(chestX + 7, linkCy - 4, 10, 8);

  // Reverse Lever + Quadrant Arc on right
  const levPivotX = 568;
  const levPivotY = 278;
  const levAngle = -Math.PI * 0.5 + (notch / 100) * 0.42;
  const levTipX = levPivotX + Math.cos(levAngle) * 108;
  const levTipY = levPivotY + Math.sin(levAngle) * 108;

  // Quadrant arc
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(levPivotX, levPivotY, 74, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.stroke();

  // Drag link connecting reverse lever to Stephenson link
  ctx.strokeStyle = COPPER_INK;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(linkCx + 26, linkCy - 3);
  ctx.lineTo(levPivotX + Math.cos(levAngle) * 62, levPivotY + Math.sin(levAngle) * 62);
  ctx.stroke();
  ctx.setLineDash([]);

  // Lever bar
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(levPivotX, levPivotY);
  ctx.lineTo(levTipX, levTipY);
  ctx.stroke();
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(levPivotX, levPivotY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Static rotation arrow ω on flywheel
  drawStaticSpinArrow2D(ctx, fwX, yCrank, 20, 20, phys.rpmSigned >= 0, phys.rpmSigned < 0 ? "−ω" : "+ω");

  // Crisp drafting callouts
  drawCalloutLabel(ctx, cx, cylTop - 20, en ? "Vertical Cylinder Ø22×25" : "Xi lanh đứng Ø22×25", PALETTE.ink, "center", true, 10);
  drawCalloutLabel(ctx, fwX, yCrank + fwR + 16, `Flywheel Ø94`, PALETTE.ink, "center", true, 10);
  drawCalloutLabel(ctx, cx - 54, crossY, en ? "Crosshead" : "Đầu chữ thập", PALETTE.inkMuted, "right", true, 9.5);
  drawCalloutLabel(ctx, cx + 28, (crankPinY + crossY) * 0.5, "L=56", PALETTE.inkMuted, "left", true, 9.5);
  drawCalloutLabel(ctx, chestX + chestW + 56, chestTop + 18, `Steam p=${pressureBar.toFixed(1)} bar`, PALETTE.accent, "left", true, 10);
  drawCalloutLabel(ctx, chestX + chestW + 56, chestBot - 16, en ? "Exhaust" : "Thoát hơi", PALETTE.inkMuted, "left", true, 9.5);
  drawCalloutLabel(ctx, chestX + 12, chestTop - 16, en ? "Steam Chest" : "Hộp trượt", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(ctx, linkCx - 2, linkCy + 28, en ? "Copper Stephenson Link" : "Thanh cung Stephenson (đồng)", COPPER_INK, "center", true, 9.5);
  drawCalloutLabel(ctx, 460, yCrank + 32, en ? "Twin Eccentrics ±90°" : "Cặp lệch tâm ±90°", PALETTE.inkMuted, "center", true, 9.5);
  drawCalloutLabel(ctx, levPivotX + 6, 152, `${phys.modeLabel} ${notch >= 0 ? "+" : ""}${notch}%`, COPPER_INK, "center", true, 10);
  drawCalloutLabel(ctx, levPivotX, levPivotY + 22, en ? "Reverse Lever" : "Cần đảo chiều", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(
    ctx,
    330,
    356,
    `n = ${phys.rpmSigned >= 0 ? "+" : ""}${phys.rpmSigned.toFixed(0)} rpm · P_i = ${phys.powerW.toFixed(1)} W · T = ${phys.torqueNm.toFixed(2)} N·m`,
    PALETTE.accent,
    "center",
    true,
    10,
  );

  ctx.restore();
}

function drawStirling2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tHot: number,
  tCold: number,
  phys: StirlingKinematics,
): void {
  const en = isEnLang();
  drawPaperBackground(ctx, w, h, 0.25);

  ctx.save();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
  ctx.restore();

  const vw = 780;
  const vh = 370;
  const scale = Math.min((w - 28) / vw, (h - 24) / vh);
  const ox = (w - vw * scale) * 0.5;
  const oy = (h - vh * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Header micro-stamp
  ctx.save();
  ctx.font = "600 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    en
      ? `TCVN 15 / ISO 3952 · 90° Gamma Stirling · T_H = ${tHot} K / T_C = ${tCold} K · η_C = ${(phys.etaCarnot * 100).toFixed(1)}%`
      : `TCVN 15 / ISO 3952 · Stirling Gamma 90° · T_H = ${tHot} K / T_C = ${tCold} K · η_C = ${(phys.etaCarnot * 100).toFixed(1)}%`,
    22,
    12,
  );
  ctx.restore();

  // 90° Gamma layout coordinates
  const dispY = 126;
  const dispX0 = 86;
  const dispX1 = 310;
  const dispR = 40;
  const crankX = 434;
  const crankY = 126;
  const powCylTop = 212;
  const powCylBot = 308;
  const powR = 26;

  // Red dash-dot centerlines (orthogonal 90°!)
  drawCenterline2D(ctx, 56, dispY, 514, dispY);
  drawCenterline2D(ctx, crankX, 46, crankX, 326);

  // Base plate under engine
  ctx.save();
  ctx.fillStyle = "#f1f5f9";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(236, 316, 250, 12);
  ctx.strokeRect(236, 316, 250, 12);
  ctx.restore();

  // Subtle heat source burner icon under Hot Left end (T_H)
  ctx.save();
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.fillRect(108, 224, 52, 24);
  ctx.strokeRect(108, 224, 52, 24);
  // Stylized flame arrow (hot!)
  ctx.strokeStyle = HOT_INK;
  ctx.fillStyle = "rgba(185, 28, 28, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(134, 174);
  ctx.quadraticCurveTo(148, 200, 134, 220);
  ctx.quadraticCurveTo(120, 200, 134, 174);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Air Transfer Channel linking cold end of horizontal cylinder to vertical power cylinder
  ctx.save();
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(278, dispY + dispR);
  ctx.lineTo(278, 254);
  ctx.lineTo(crankX - powR, 254);
  ctx.lineTo(crankX - powR, 268);
  ctx.lineTo(264, 268);
  ctx.lineTo(264, dispY + dispR);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Horizontal Finned Heat Exchange Cylinder (Hot Left / Cold Right)
  ctx.save();
  // Hot left tint band
  ctx.fillStyle = "rgba(185, 28, 28, 0.08)";
  ctx.fillRect(dispX0, dispY - dispR, 96, dispR * 2);
  // Cold right tint band
  ctx.fillStyle = "rgba(3, 105, 161, 0.07)";
  ctx.fillRect(dispX0 + 96, dispY - dispR, dispX1 - dispX0 - 96, dispR * 2);

  // Cylinder walls
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(dispX0, dispY - dispR, dispX1 - dispX0, dispR * 2);

  // 8 radial cooling fins on cold right half
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const fx = dispX0 + 114 + i * 13;
    ctx.beginPath();
    ctx.moveTo(fx, dispY - dispR - 14);
    ctx.lineTo(fx, dispY - dispR);
    ctx.moveTo(fx, dispY + dispR);
    ctx.lineTo(fx, dispY + dispR + 14);
    ctx.stroke();
  }

  // Horizontal Displacer Piston (copper outline inside barrel)
  ctx.fillStyle = "rgba(180, 83, 9, 0.14)";
  ctx.strokeStyle = COPPER_INK;
  ctx.lineWidth = 1.8;
  ctx.fillRect(156, dispY - dispR + 7, 94, (dispR - 7) * 2);
  ctx.strokeRect(156, dispY - dispR + 7, 94, (dispR - 7) * 2);
  // Displacer rod to crank crosshead
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(250, dispY);
  ctx.lineTo(crankX - 24, dispY);
  ctx.stroke();
  ctx.restore();

  // Vertical Power Cylinder
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.fillRect(crankX - powR, powCylTop, powR * 2, powCylBot - powCylTop);
  ctx.strokeRect(crankX - powR, powCylTop, powR * 2, powCylBot - powCylTop);
  // Power piston moving vertically
  const ppY = 264;
  ctx.fillStyle = "#e2e8f0";
  ctx.lineWidth = 1.7;
  ctx.fillRect(crankX - powR + 3, ppY - 12, (powR - 3) * 2, 24);
  ctx.strokeRect(crankX - powR + 3, ppY - 12, (powR - 3) * 2, 24);
  // Power connecting rod up to crank pin
  const cPinX = crankX + 18;
  const cPinY = crankY - 18;
  ctx.strokeStyle = COPPER_INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(crankX, ppY - 12);
  ctx.lineTo(cPinX, cPinY);
  ctx.stroke();
  ctx.restore();

  // Crankshaft & Spoked Flywheel (shared 90° phase lag)
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(crankX, crankY, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(crankX, crankY, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Crank arm
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(crankX, crankY);
  ctx.lineTo(cPinX, cPinY);
  ctx.stroke();
  // Displacer scotch-yoke/rod connection
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(crankX - 24, dispY);
  ctx.lineTo(cPinX, cPinY);
  ctx.stroke();
  // Pins
  for (const [px, py] of [
    [crankX, crankY],
    [cPinX, cPinY],
    [crankX - 24, dispY],
    [crankX, ppY - 12],
  ] as const) {
    ctx.fillStyle = PALETTE.paper;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(px, py, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 90° right-angle marker near crank
  ctx.save();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(crankX - 18, crankY + 2);
  ctx.lineTo(crankX - 18, crankY + 18);
  ctx.lineTo(crankX - 2, crankY + 18);
  ctx.stroke();
  ctx.restore();

  // Embedded Schematic P–V Diagram Inset (right side)
  drawStirlingPVInset(ctx, 526, 78, 224, 188, phys, null, en);

  // Crisp drafting callouts
  drawCalloutLabel(ctx, 134, 62, `HOT T_H = ${tHot} K`, HOT_INK, "center", true, 10);
  drawCalloutLabel(ctx, 250, 62, `COLD T_C = ${tCold} K`, PALETTE.accent, "center", true, 10);
  drawCalloutLabel(ctx, 203, dispY, en ? "Displacer" : "Piston đẩy", COPPER_INK, "center", true, 9.5);
  drawCalloutLabel(ctx, 134, 260, en ? "Spirit Burner" : "Đèn cồn", HOT_INK, "center", true, 9.5);
  drawCalloutLabel(ctx, 326, 282, en ? "Air Transfer Channel" : "Ống dẫn khí", PALETTE.inkMuted, "center", true, 9.5);
  drawCalloutLabel(ctx, crankX, powCylBot + 16, en ? "Power Piston" : "Piston công tác", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(ctx, crankX - 38, crankY + 34, "90°", PALETTE.accent, "center", true, 10);
  drawCalloutLabel(ctx, crankX + 46, crankY - 52, en ? "Flywheel" : "Bánh đà", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(
    ctx,
    638,
    290,
    `η_C = ${(phys.etaCarnot * 100).toFixed(1)}% · r_p = ${phys.pressureRatio.toFixed(2)} · n = ${phys.rpm} rpm`,
    PALETTE.accent,
    "center",
    true,
    9.5,
  );

  ctx.restore();
}

function beginSheet2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vw: number,
  vh: number,
  header: string,
): void {
  drawPaperBackground(ctx, w, h, 0.25);
  ctx.save();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
  ctx.restore();

  const scale = Math.min((w - 28) / vw, (h - 24) / vh);
  const ox = (w - vw * scale) * 0.5;
  const oy = (h - vh * scale) * 0.5;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  ctx.font = "600 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(header, 12, 8);
}

function drawPin2D(ctx: CanvasRenderingContext2D, x: number, y: number, r = 4.2, color: string = PALETTE.ink): void {
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGroundPivot2D(ctx: CanvasRenderingContext2D, x: number, y: number, s = 12): void {
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - s, y + s * 1.15);
  ctx.lineTo(x + s, y + s * 1.15);
  ctx.closePath();
  ctx.stroke();
  ctx.lineWidth = 0.9;
  for (let hx = -s; hx <= s; hx += 6) {
    ctx.beginPath();
    ctx.moveTo(x + hx, y + s * 1.15);
    ctx.lineTo(x + hx - 4, y + s * 1.55);
    ctx.stroke();
  }
  ctx.restore();
  drawPin2D(ctx, x, y, 4.2);
}

function drawTwinSteam2D(ctx: CanvasRenderingContext2D, w: number, h: number, theta: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    680,
    330,
    en
      ? "TCVN 15 / ISO 3952 · Twin-Cylinder Steam Engine P0001 · 90° Crank Phase"
      : "TCVN 15 / ISO 3952 · Động cơ hơi nước 2 xi-lanh P0001 · Lệch pha 90°",
  );
  const cy = 236;
  const r = 34;
  const L = 104;
  const xs = [210, 400];
  drawCenterline2D(ctx, 70, cy, 590, cy);

  // Common crankshaft & bearings
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, cy);
  ctx.lineTo(548, cy);
  ctx.stroke();
  drawBearingTCVN2D(ctx, 145, cy);
  drawBearingTCVN2D(ctx, 305, cy);
  drawBearingTCVN2D(ctx, 470, cy);

  // Flywheel
  ctx.save();
  ctx.fillStyle = PALETTE.fillLight;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(524, cy - 72, 16, 144);
  ctx.strokeRect(524, cy - 72, 16, 144);
  ctx.restore();
  drawCalloutLabel(ctx, 532, cy - 88, en ? "Flywheel" : "Bánh đà", PALETTE.ink, "center", true, 10);

  // Two vertical cylinders 90° out of phase
  xs.forEach((cx, i) => {
    const a = theta + (i * Math.PI) / 2;
    const px = cx + Math.cos(a) * r * 0.45;
    const py = cy - Math.sin(a) * r;
    const pistonY = py - Math.sqrt(Math.max(400, L * L - (px - cx) * (px - cx)));

    drawCenterline2D(ctx, cx, 42, cx, 290);
    // Cylinder walls
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cx - 28, 56, 56, 86);
    // Piston head
    ctx.fillStyle = PALETTE.fillMid;
    ctx.fillRect(cx - 24, pistonY - 10, 48, 20);
    ctx.strokeRect(cx - 24, pistonY - 10, 48, 20);
    // Crank arm + connecting rod
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(cx, pistonY);
    ctx.stroke();
    drawPin2D(ctx, cx, cy, 4);
    drawPin2D(ctx, px, py, 3.8, PALETTE.accent);
    drawPin2D(ctx, cx, pistonY, 3.8);
    drawCalloutLabel(ctx, cx, 40, i === 0 ? "Cyl 1 (0°)" : "Cyl 2 (90°)", PALETTE.ink, "center", true, 10.5);
  });

  drawStaticSpinArrow2D(ctx, 566, cy, 12, 34, true, "ω");
  ctx.restore();
}

function drawFactoryTwinSteam2D(ctx: CanvasRenderingContext2D, w: number, h: number, theta: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    700,
    330,
    en
      ? "TCVN 15 / ISO 3952 · Horizontal Factory Twin Steam P0002 · Governor + Flywheel"
      : "TCVN 15 / ISO 3952 · Động cơ hơi nước nhà xưởng P0002 · Bộ điều tốc + Bánh đà",
  );
  const cx = 485;
  const ys = [118, 224];
  const r = 34;
  const L = 172;
  drawCenterline2D(ctx, cx, 40, cx, 294);

  // Twin horizontal cylinders
  ys.forEach((cy, i) => {
    const a = theta + (i * Math.PI) / 2;
    const crankX = cx + Math.cos(a) * r;
    const crankY = cy - Math.sin(a) * r;
    const pistonX = crankX - Math.sqrt(Math.max(400, L * L - (crankY - cy) * (crankY - cy)));

    drawCenterline2D(ctx, 55, cy, 560, cy);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(86, cy - 26, 126, 52);
    // Piston
    ctx.fillStyle = PALETTE.fillMid;
    ctx.fillRect(pistonX - 10, cy - 22, 20, 44);
    ctx.strokeRect(pistonX - 10, cy - 22, 20, 44);
    // Valve chest
    ctx.fillStyle = PALETTE.fillLight;
    ctx.fillRect(108, cy - 38, 80, 12);
    ctx.strokeRect(108, cy - 38, 80, 12);
    // Rod + crank
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pistonX, cy);
    ctx.lineTo(crankX, crankY);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(crankX, crankY);
    ctx.stroke();
    drawPin2D(ctx, cx, cy, 4);
    drawPin2D(ctx, crankX, crankY, 3.8, PALETTE.accent);
    drawPin2D(ctx, pistonX, cy, 3.8);
    drawCalloutLabel(ctx, 148, cy + 40, i === 0 ? "LP Cyl (0°)" : "HP Cyl (90°)", PALETTE.ink, "center", true, 10);
  });

  // Central flywheel circle
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, 171, 66, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = theta + (i * Math.PI) / 3;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, 171);
    ctx.lineTo(cx + Math.cos(a) * 66, 171 + Math.sin(a) * 66);
    ctx.stroke();
  }
  ctx.restore();
  drawCalloutLabel(ctx, cx, 92, en ? "Flywheel" : "Bánh đà", PALETTE.ink, "center", true, 10);

  // Watt Governor
  const gx = 618;
  const gy = 171;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gx, gy + 45);
  ctx.lineTo(gx, gy - 58);
  const spread = 16 + Math.abs(Math.sin(theta * 0.5)) * 12;
  ctx.moveTo(gx, gy - 52);
  ctx.lineTo(gx - spread, gy - 14);
  ctx.moveTo(gx, gy - 52);
  ctx.lineTo(gx + spread, gy - 14);
  ctx.stroke();
  drawPin2D(ctx, gx - spread, gy - 14, 5.5, PALETTE.accent);
  drawPin2D(ctx, gx + spread, gy - 14, 5.5, PALETTE.accent);
  drawCalloutLabel(ctx, gx, gy + 62, en ? "Governor" : "Điều tốc", PALETTE.inkMuted, "center", true, 9.5);
  ctx.restore();
}

function drawBeamEnginePump2D(ctx: CanvasRenderingContext2D, w: number, h: number, theta: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    680,
    340,
    en
      ? "TCVN 15 / ISO 3952 · Walking Beam Engine + Centrifugal Pump P0004"
      : "TCVN 15 / ISO 3952 · Động cơ cần lắc (Walking Beam) + Bơm ly tâm P0004",
  );
  const px = 310;
  const py = 104;
  const beamHalf = 148;
  const rock = Math.sin(theta) * 0.22;
  const leftX = px - Math.cos(rock) * beamHalf;
  const leftY = py - Math.sin(rock) * beamHalf;
  const rightX = px + Math.cos(rock) * beamHalf;
  const rightY = py + Math.sin(rock) * beamHalf;

  // Center column
  drawCenterline2D(ctx, px, 48, px, 300);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px - 22, 286);
  ctx.lineTo(px, py);
  ctx.lineTo(px + 22, 286);
  ctx.stroke();
  drawGroundPivot2D(ctx, px, 286, 18);

  // Walking beam
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(leftX, leftY);
  ctx.lineTo(rightX, rightY);
  ctx.stroke();
  drawPin2D(ctx, px, py, 6);

  // Left: Steam cylinder & vertical piston rod
  const cylX = px - beamHalf;
  drawCenterline2D(ctx, cylX, 46, cylX, 294);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(cylX - 30, 184, 60, 96);
  const pistonY = leftY + 118;
  ctx.fillStyle = PALETTE.fillMid;
  ctx.fillRect(cylX - 26, pistonY - 10, 52, 20);
  ctx.strokeRect(cylX - 26, pistonY - 10, 52, 20);
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(leftX, leftY);
  ctx.lineTo(cylX, pistonY);
  ctx.stroke();
  drawPin2D(ctx, leftX, leftY, 4.5, PALETTE.accent);
  drawCalloutLabel(ctx, cylX, 296, en ? "Steam Cylinder" : "Xi-lanh hơi", PALETTE.ink, "center", true, 10);

  // Right: Crank + Flywheel + Belted Centrifugal Pump
  const crankCx = px + beamHalf;
  const crankCy = 232;
  const crankR = 32;
  const cxPin = crankCx + Math.cos(theta) * crankR;
  const cyPin = crankCy + Math.sin(theta) * crankR;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(crankCx, crankCy, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(crankCx, crankCy);
  ctx.lineTo(cxPin, cyPin);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(rightX, rightY);
  ctx.lineTo(cxPin, cyPin);
  ctx.stroke();
  drawPin2D(ctx, rightX, rightY, 4.5, PALETTE.accent);
  drawPin2D(ctx, cxPin, cyPin, 4, PALETTE.accent);
  drawPin2D(ctx, crankCx, crankCy, 4);

  // Belt to centrifugal pump
  const pumpX = 598;
  const pumpY = 232;
  ctx.save();
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(crankCx, crankCy - 22);
  ctx.lineTo(pumpX, pumpY - 18);
  ctx.moveTo(crankCx, crankCy + 22);
  ctx.lineTo(pumpX, pumpY + 18);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(pumpX, pumpY, 26, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = -theta * 1.8 + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(pumpX, pumpY);
    ctx.lineTo(pumpX + Math.cos(a) * 20, pumpY + Math.sin(a) * 20);
    ctx.stroke();
  }
  drawCalloutLabel(ctx, pumpX, pumpY + 42, en ? "Pump" : "Bơm ly tâm", PALETTE.ink, "center", true, 10);
  drawCalloutLabel(ctx, px, py - 24, en ? "Walking Beam" : "Cần lắc", PALETTE.ink, "center", true, 10);
  ctx.restore();
}

function drawVerticalStirling2D(ctx: CanvasRenderingContext2D, w: number, h: number, theta: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    680,
    330,
    en
      ? "TCVN 15 / ISO 3952 · Vertical Stirling Engine P0005 · 90° Phase + P–V Loop"
      : "TCVN 15 / ISO 3952 · Động cơ Stirling đứng P0005 · Lệch pha 90° + Giản đồ P–V",
  );
  const cx = 210;
  const cy = 248;
  const r = 28;
  const dPinX = cx + Math.cos(theta) * r;
  const dPinY = cy - Math.sin(theta) * r;
  const pPinX = cx + Math.cos(theta - Math.PI / 2) * r;
  const pPinY = cy - Math.sin(theta - Math.PI / 2) * r;

  drawCenterline2D(ctx, cx, 36, cx, 294);
  drawCenterline2D(ctx, 118, cy, 326, cy);

  // Outer cylinder + cooling fins
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(cx - 42, 48, 84, 134);
  for (let i = 0; i < 6; i++) {
    const fy = 60 + i * 11;
    ctx.beginPath();
    ctx.moveTo(cx - 56, fy);
    ctx.lineTo(cx - 42, fy);
    ctx.moveTo(cx + 42, fy);
    ctx.lineTo(cx + 56, fy);
    ctx.stroke();
  }
  // Displacer piston (top)
  const dispY = 92 + Math.sin(theta) * 20;
  ctx.fillStyle = "rgba(180, 83, 9, 0.25)";
  ctx.strokeStyle = COPPER_INK;
  ctx.fillRect(cx - 34, dispY - 14, 68, 28);
  ctx.strokeRect(cx - 34, dispY - 14, 68, 28);
  // Power piston (lower)
  const powY = 160 + Math.sin(theta - Math.PI / 2) * 16;
  ctx.fillStyle = PALETTE.fillDark;
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillRect(cx - 36, powY - 10, 72, 20);
  ctx.strokeRect(cx - 36, powY - 10, 72, 20);

  // Rods to 90° crankpins
  ctx.strokeStyle = COPPER_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, dispY);
  ctx.lineTo(dPinX, dPinY);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(cx, powY);
  ctx.lineTo(pPinX, pPinY);
  ctx.stroke();

  // Flywheel circle
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.stroke();
  drawPin2D(ctx, cx, cy, 4);
  drawPin2D(ctx, dPinX, dPinY, 3.8, COPPER_INK);
  drawPin2D(ctx, pPinX, pPinY, 3.8, PALETTE.accent);

  drawCalloutLabel(ctx, cx + 82, 54, "T_H = 640 K", HOT_INK, "left", true, 10);
  drawCalloutLabel(ctx, cx + 82, 114, "T_C = 320 K", PALETTE.accent, "left", true, 10);

  // P–V inset diagram
  const px = 420;
  const py = 74;
  const pw = 210;
  const ph = 180;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const vx = px + pw * (0.5 + 0.34 * Math.cos(a));
    const vy = py + ph * (0.52 - 0.30 * Math.sin(a) + 0.06 * Math.sin(2 * a));
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  const dotX = px + pw * (0.5 + 0.34 * Math.cos(theta));
  const dotY = py + ph * (0.52 - 0.30 * Math.sin(theta) + 0.06 * Math.sin(2 * theta));
  drawPin2D(ctx, dotX, dotY, 4.5, HOT_INK);
  drawCalloutLabel(ctx, px + pw * 0.5, py - 12, en ? "P–V Cycle (90°)" : "Giản đồ P–V (90°)", PALETTE.ink, "center", true, 10);
  ctx.restore();
}

function drawRadialPneumatic2D(ctx: CanvasRenderingContext2D, w: number, h: number, theta: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    640,
    340,
    en
      ? "TCVN 15 / ISO 3952 · 6-Cylinder Radial Star Pneumatic Motor P0007 (60°)"
      : "TCVN 15 / ISO 3952 · Động cơ khí nén hướng kính 6 xi-lanh P0007 (60°)",
  );
  const cx = 320;
  const cy = 178;
  const rCrank = 24;
  const L = 88;
  const pinX = cx + Math.cos(theta) * rCrank;
  const pinY = cy + Math.sin(theta) * rCrank;

  // Outer casing circle
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const px = -uy;
    const py = ux;

    // Centerline
    drawCenterline2D(ctx, cx, cy, cx + ux * 136, cy + uy * 136);

    // Cylinder barrel
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(58, -16, 62, 32);
    ctx.restore();

    // Piston position along radial ray
    const proj = (pinX - cx) * ux + (pinY - cy) * uy;
    const perp = (pinX - cx) * px + (pinY - cy) * py;
    const s = proj + Math.sqrt(Math.max(200, L * L - perp * perp));
    const pistonX = cx + ux * s;
    const pistonY = cy + uy * s;

    ctx.strokeStyle = i === 0 ? HOT_INK : PALETTE.accent;
    ctx.lineWidth = i === 0 ? 2.6 : 1.7;
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(pistonX, pistonY);
    ctx.stroke();

    ctx.save();
    ctx.translate(pistonX, pistonY);
    ctx.rotate(a);
    ctx.fillStyle = PALETTE.fillMid;
    ctx.strokeStyle = PALETTE.ink;
    ctx.fillRect(-7, -13, 14, 26);
    ctx.strokeRect(-7, -13, 14, 26);
    ctx.restore();

    drawCalloutLabel(ctx, cx + ux * 144, cy + uy * 144, `#${i + 1}`, PALETTE.ink, "center", true, 9.5);
  }

  // Master crank arm
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(pinX, pinY);
  ctx.stroke();
  drawPin2D(ctx, cx, cy, 5);
  drawPin2D(ctx, pinX, pinY, 4.5, HOT_INK);
  ctx.restore();
}

function drawToggleClamp2D(ctx: CanvasRenderingContext2D, w: number, h: number, theta: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    660,
    330,
    en
      ? "TCVN 15 / ISO 3952 · Toggle Clamp 4-Bar Linkage P0008 (Over-Center Lock)"
      : "TCVN 15 / ISO 3952 · Kẹp khuỷu 4 khâu bản lề P0008 (Tự khóa qua điểm chết)",
  );
  // Ground pivots
  const o2x = 180;
  const o2y = 240;
  const o4x = 390;
  const o4y = 240;
  const swing = Math.sin(theta) * 0.45;
  const a2 = -1.1 + swing;
  const l2 = 104;
  const ax = o2x + Math.cos(a2) * l2;
  const ay = o2y + Math.sin(a2) * l2;

  const l3 = 165;
  const bx = o4x - 24 + Math.cos(swing * 0.6) * 18;
  const by = o4y - 102 + Math.sin(swing * 0.6) * 16;

  // Base frame line
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(96, 264);
  ctx.lineTo(540, 264);
  ctx.stroke();

  // Workpiece block on right
  ctx.fillStyle = PALETTE.fillLight;
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.4;
  ctx.fillRect(468, 198, 92, 66);
  ctx.strokeRect(468, 198, 92, 66);
  drawCalloutLabel(ctx, 514, 232, en ? "Workpiece" : "Phôi kẹp", PALETTE.inkMuted, "center", true, 9.5);

  // Links
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(o2x, o2y);
  ctx.lineTo(ax, ay);
  // Handle extension
  ctx.lineTo(ax - Math.cos(a2) * 58, ay - Math.sin(a2) * 58);
  ctx.stroke();

  // Coupler (toggle bar)
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Rocker clamp arm
  const clampTipX = bx + (bx - o4x) * -0.95 + 115;
  const clampTipY = by + 18 + Math.sin(swing * 0.8) * 18;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(o4x, o4y);
  ctx.lineTo(bx, by);
  ctx.lineTo(clampTipX, clampTipY);
  ctx.stroke();

  // Clamping force arrow
  ctx.strokeStyle = HOT_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(clampTipX, clampTipY + 6);
  ctx.lineTo(clampTipX, clampTipY + 42);
  ctx.stroke();
  drawCalloutLabel(ctx, clampTipX, clampTipY + 56, "F_clamp", HOT_INK, "center", true, 10);

  drawGroundPivot2D(ctx, o2x, o2y, 12);
  drawGroundPivot2D(ctx, o4x, o4y, 12);
  drawPin2D(ctx, ax, ay, 4.5, PALETTE.accent);
  drawPin2D(ctx, bx, by, 4.5, PALETTE.accent);
  drawCalloutLabel(ctx, o2x, o2y + 34, "O₂", PALETTE.ink, "center", true, 10);
  drawCalloutLabel(ctx, o4x, o4y + 34, "O₄", PALETTE.ink, "center", true, 10);
  drawCalloutLabel(ctx, (ax + bx) * 0.5, (ay + by) * 0.5 - 16, `L₃=${Math.round(l3)}`, PALETTE.accent, "center", true, 10);
  ctx.restore();
}

function drawSingleStageGearbox2D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    680,
    330,
    en
      ? "TCVN 15 / ISO 3952 · Single-Stage Spur Gearbox (DE2 HK241) · z₁=20 / z₂=60 · u=3.0"
      : "TCVN 15 / ISO 3952 · Hộp giảm tốc 1 cấp bánh răng trụ (Đề 2 HK241) · z₁=20 / z₂=60 · u=3.0",
  );
  const y1 = 122;
  const y2 = 226;
  const aw = y2 - y1;
  const r1 = aw * (20 / 80);
  const r2 = aw - r1;

  drawCenterline2D(ctx, 130, y1, 560, y1);
  drawCenterline2D(ctx, 210, y2, 600, y2);

  // Motor + coupling + Shaft I
  drawMotorTCVN2D(ctx, 96, y1, 28, "M");
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(124, y1);
  ctx.lineTo(448, y1);
  ctx.moveTo(232, y2);
  ctx.lineTo(568, y2);
  ctx.stroke();

  drawElasticCouplingTCVN2D(ctx, 178, y1);
  drawBearingTCVN2D(ctx, 250, y1);
  drawBearingTCVN2D(ctx, 412, y1);
  drawBearingTCVN2D(ctx, 250, y2);
  drawBearingTCVN2D(ctx, 412, y2);
  drawGearTCVN2D(ctx, 330, y1, r1, "none", "z₁=20", true);
  drawGearTCVN2D(ctx, 330, y2, r2, "none", "z₂=60", false);
  drawPitchTangency2D(ctx, 330, y1 + r1);
  drawOutputSprocketCouplingTCVN2D(ctx, 512, y2);

  drawStaticSpinArrow2D(ctx, 290, y1, 10, 22, true, "ω₁");
  drawStaticSpinArrow2D(ctx, 466, y2, 10, 22, false, "ω₂");
  drawDimensionVertical2D(ctx, 608, 560, 600, y1, y2, "A = 80 mm");
  ctx.restore();
}

function drawBearingShaftUnit2D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    680,
    330,
    en
      ? "TCVN 15 / ISO 3952 · Cantilevered Bearing–Shaft–Gear Unit (ME2089 No.01)"
      : "TCVN 15 / ISO 3952 · Cụm gối trục–ổ bi 206–bánh răng trụ công-xôn (ME2089 No.01)",
  );
  const cy = 162;
  drawCenterline2D(ctx, 72, cy, 606, cy);

  // 1. Housing GX 15-32 (LEFT only — partial single-view casting around Ø62H7 bore)
  ctx.save();
  ctx.fillStyle = PALETTE.fillLight;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(118, cy - 58);
  ctx.lineTo(246, cy - 58);
  ctx.lineTo(246, cy + 58);
  ctx.lineTo(206, cy + 58);
  ctx.quadraticCurveTo(188, cy + 72, 184, cy + 92);
  ctx.lineTo(132, cy + 92);
  ctx.quadraticCurveTo(120, cy + 72, 118, cy + 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner Ø62H7 bore pocket for single bearing 206
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(160, cy - 31, 86, 62);
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(160, cy - 31, 86, 62);
  ctx.restore();

  // 4. Bearing cap (CT3) bolted to right face of housing (11: 3× M5×14, 12: 3× spring washer 5)
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.fillRect(246, cy - 52, 20, 104);
  ctx.strokeRect(246, cy - 52, 20, 104);
  // Collar boss extending right around oil seal
  ctx.fillRect(266, cy - 30, 34, 60);
  ctx.strokeRect(266, cy - 30, 34, 60);
  // Cap bolts M5×14 + spring washer 5 (top & bottom schematic)
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.1;
  for (const sy of [cy - 41, cy + 41]) {
    ctx.beginPath();
    ctx.moveTo(228, sy);
    ctx.lineTo(274, sy);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(266, sy - 4, 6, 8);
    ctx.fillRect(263, sy - 5, 2, 10);
  }
  ctx.restore();

  // 5. Stepped shaft (C45): Ø30k6 (left bearing + seal journal) -> Ø20k6 (overhung gear) -> M14 thread
  ctx.save();
  ctx.fillStyle = PALETTE.fillLight;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  // Bearing & seal journal Ø30k6
  ctx.fillRect(156, cy - 16, 174, 32);
  ctx.strokeRect(156, cy - 16, 174, 32);
  // Overhung gear journal Ø20k6
  ctx.fillRect(330, cy - 11, 134, 22);
  ctx.strokeRect(330, cy - 11, 134, 22);
  // M14 threaded tail end
  ctx.fillRect(464, cy - 7, 46, 14);
  ctx.strokeRect(464, cy - 7, 46, 14);
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(466, cy - 5);
  ctx.lineTo(508, cy - 5);
  ctx.moveTo(466, cy + 5);
  ctx.lineTo(508, cy + 5);
  ctx.stroke();
  ctx.restore();

  // 2. Single deep-groove ball bearing 206 (30×62×16)
  drawBearingTCVN2D(ctx, 210, cy);

  // 3. Oil seal 28×45×8 (rubber lip seal inside cap groove around Ø30k6 shaft)
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(272, cy - 26, 12, 10);
  ctx.fillRect(272, cy + 16, 12, 10);
  ctx.restore();

  // 6. Parallel key 6×6×22 (TCVN 2261) inside gear hub Ø20H7/k6
  ctx.save();
  ctx.fillStyle = PALETTE.fillDark;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.fillRect(386, cy - 16, 54, 7);
  ctx.strokeRect(386, cy - 16, 54, 7);
  ctx.restore();

  // 7. Overhung straight SPUR gear (m=4, z=25, C45) — NO helical slash
  drawGearTCVN2D(ctx, 412, cy, 68, "none", "z=25 · m=4", true);

  // 8, 9, 10. Right flat washer 14 + spring washer 14 + M14 hex nut
  ctx.save();
  ctx.fillStyle = PALETTE.fillMid;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  // Flat washer 14
  ctx.fillRect(464, cy - 16, 5, 32);
  ctx.strokeRect(464, cy - 16, 5, 32);
  // Spring washer 14
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillRect(469, cy - 14, 4, 28);
  ctx.strokeRect(469, cy - 14, 4, 28);
  // Hex nut M14
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(473, cy - 13, 18, 26);
  ctx.strokeRect(473, cy - 13, 18, 26);
  ctx.beginPath();
  ctx.moveTo(473, cy - 7);
  ctx.lineTo(491, cy - 7);
  ctx.moveTo(473, cy + 7);
  ctx.lineTo(491, cy + 7);
  ctx.stroke();
  ctx.restore();

  // Rotation arrow ω on shaft end
  drawStaticSpinArrow2D(ctx, 548, cy, 10, 26, true, "ω");

  // Crisp non-overlapping callouts matching ME2089 No.01 BOM
  drawCalloutLabel(ctx, 166, cy + 110, en ? "Housing GX 15-32" : "Gối đỡ GX 15-32", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(ctx, 210, cy - 72, "206 (30×62×16)", PALETTE.ink, "center", true, 9.5);
  drawCalloutLabel(ctx, 280, cy + 68, en ? "Seal 28×45×8" : "Phớt 28×45×8", PALETTE.inkMuted, "center", true, 9);
  drawCalloutLabel(ctx, 324, cy - 42, "Ø30k6 → Ø20k6", PALETTE.inkMuted, "center", false, 9);
  drawCalloutLabel(ctx, 412, cy + 86, en ? "Key 6×6×22" : "Then 6×6×22", PALETTE.inkMuted, "center", true, 9);
  drawCalloutLabel(ctx, 488, cy - 34, "M14", PALETTE.accent, "center", true, 9.5);
  ctx.restore();
}

function drawWormShaft2D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    720,
    340,
    en
      ? "TCVN 15 / ISO 3952 · Worm Shaft & 2×7208 (DB/O) + 208 (HK251)"
      : "TCVN 15 / ISO 3952 · Trục vít & 2×7208 (DB/O) + 208 (HK251)",
  );

  const cy = 122;
  const xSpanL = 220;
  const xSpanR = 488;
  const cx = 354;
  const rWorm = 22;
  const wr = 80;
  const wy = cy + rWorm + wr; // exact tangency at cy + rWorm

  // Centerlines
  drawCenterline2D(ctx, 90, cy, 678, cy);
  drawCenterline2D(ctx, cx, 62, cx, wy + wr + 10);

  // Housing outline (left fixed bore & right floating bore)
  ctx.save();
  ctx.fillStyle = PALETTE.fillLight;
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.25;
  // Left housing pocket around 2x7208
  ctx.fillRect(142, cy - 42, 78, 84);
  ctx.strokeRect(142, cy - 42, 78, 84);
  // Right housing pocket around 1x208
  ctx.fillRect(488, cy - 42, 46, 84);
  ctx.strokeRect(488, cy - 42, 46, 84);
  ctx.restore();

  // Bearing cap 1 (blind cap on left) + M5 screws
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.fillRect(118, cy - 46, 24, 92);
  ctx.strokeRect(118, cy - 46, 24, 92);
  ctx.fillRect(128, cy - 22, 14, 44);
  ctx.strokeRect(128, cy - 22, 14, 44);
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.1;
  for (const sy of [cy - 36, cy + 36]) {
    ctx.beginPath();
    ctx.moveTo(114, sy);
    ctx.lineTo(148, sy);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(113, sy - 3, 5, 6);
  }
  ctx.restore();

  // Bearing cap 2 (through cap on right) + M5 screws
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.fillRect(524, cy - 46, 20, 92);
  ctx.strokeRect(524, cy - 46, 20, 92);
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.1;
  for (const sy of [cy - 36, cy + 36]) {
    ctx.beginPath();
    ctx.moveTo(520, sy);
    ctx.lineTo(548, sy);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(544, sy - 3, 5, 6);
  }
  ctx.restore();

  // Stepped Worm Shaft (C45 · m = 4)
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.85;
  // Lock nut seat + bearing journals Ø40 k6
  ctx.fillRect(146, cy - 11, 378, 22);
  ctx.strokeRect(146, cy - 11, 378, 22);
  // Step shoulders flanking central worm
  ctx.fillStyle = PALETTE.fillLight;
  ctx.fillRect(220, cy - 14, 62, 28);
  ctx.strokeRect(220, cy - 14, 62, 28);
  ctx.fillRect(426, cy - 14, 62, 28);
  ctx.strokeRect(426, cy - 14, 62, 28);
  // Output shaft end (right) Ø28 with keyway
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(524, cy - 10, 104, 20);
  ctx.strokeRect(524, cy - 10, 104, 20);
  // Keyway slot
  ctx.fillStyle = PALETTE.fillMid;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.fillRect(566, cy - 10, 44, 5.5);
  ctx.strokeRect(566, cy - 10, 44, 5.5);
  // External M14 threaded shaft tip
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.65;
  ctx.fillRect(628, cy - 7, 30, 14);
  ctx.strokeRect(628, cy - 7, 30, 14);
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(628, cy - 5);
  ctx.lineTo(658, cy - 5);
  ctx.moveTo(628, cy + 5);
  ctx.lineTo(658, cy + 5);
  ctx.stroke();
  ctx.restore();

  // Central worm section (helical thread hatching)
  ctx.save();
  ctx.fillStyle = PALETTE.fillMid;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.9;
  ctx.fillRect(282, cy - rWorm, 144, rWorm * 2);
  ctx.strokeRect(282, cy - rWorm, 144, rWorm * 2);
  ctx.lineWidth = 1.2;
  for (let x = 290; x < 420; x += 13) {
    ctx.beginPath();
    ctx.moveTo(x, cy - rWorm);
    ctx.lineTo(x + 8, cy + rWorm);
    ctx.stroke();
  }
  ctx.restore();

  // Lock nut & lock washer M35 (outer left of 2×7208)
  ctx.save();
  ctx.fillStyle = PALETTE.fillDark;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  // Lock nut
  ctx.fillRect(148, cy - 18, 10, 36);
  ctx.strokeRect(148, cy - 18, 10, 36);
  // Lock washer
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(159, cy - 17, 4, 34);
  ctx.strokeRect(159, cy - 17, 4, 34);
  ctx.restore();

  // Helper for TCVN 15 / ISO 3952 Tapered Roller Bearing (facing left or right for DB/O)
  const drawTaperedBearingDB = (bx: number, side: "left" | "right"): void => {
    const hw = 8.5;
    const innerR = 11;
    const outerR = 29;
    const s = side === "left" ? -1 : 1; // DB/O: contact normals diverge outward
    ctx.save();
    for (const dir of [-1, 1]) {
      const yA = cy + dir * innerR;
      const yB = cy + dir * outerR;
      const yTop = Math.min(yA, yB);
      const bh = Math.abs(yB - yA);
      ctx.fillStyle = PALETTE.paper;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.35;
      ctx.fillRect(bx - hw, yTop, hw * 2, bh);
      ctx.strokeRect(bx - hw, yTop, hw * 2, bh);

      // Angled raceway / roller line representing DB (back-to-back / O) arrangement
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bx - s * 4.5, yA + dir * 2.5);
      ctx.lineTo(bx + s * 4.5, yB - dir * 2.5);
      ctx.stroke();

      // Contact-angle normal dashed cue diverging outward
      ctx.strokeStyle = PALETTE.inkMuted;
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(bx, (yA + yB) * 0.5);
      ctx.lineTo(bx + s * 14, cy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  };

  // LEFT SUPPORT: Paired 2×7208 Back-to-Back (DB / O) Tapered Roller Bearings
  drawTaperedBearingDB(176, "left");
  drawTaperedBearingDB(197, "right");

  // RIGHT SUPPORT: Single 208 Deep-Groove Ball Bearing (TCVN 15 radial symbol)
  const drawBallBearing208 = (bx: number): void => {
    const hw = 8.5;
    const innerR = 11;
    const outerR = 29;
    ctx.save();
    for (const dir of [-1, 1]) {
      const yA = cy + dir * innerR;
      const yB = cy + dir * outerR;
      const yTop = Math.min(yA, yB);
      const bh = Math.abs(yB - yA);
      ctx.fillStyle = PALETTE.paper;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.35;
      ctx.fillRect(bx - hw, yTop, hw * 2, bh);
      ctx.strokeRect(bx - hw, yTop, hw * 2, bh);

      // Ball circle + raceway diagonal lines
      ctx.beginPath();
      ctx.arc(bx, (yA + yB) * 0.5, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.fillLight;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };
  drawBallBearing208(506);

  // Oil seal 28-45-8 seated in Bearing Cap 2 (right side)
  ctx.save();
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.fillRect(530, cy - 19, 8, 9);
  ctx.strokeRect(530, cy - 19, 8, 9);
  ctx.fillRect(530, cy + 10, 8, 9);
  ctx.strokeRect(530, cy + 10, 8, 9);
  ctx.restore();

  // Horizontal housing span dimension: 146 mm (cleanly ABOVE shaft)
  const yDim = 48;
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(xSpanL, cy - 42);
  ctx.lineTo(xSpanL, yDim - 5);
  ctx.moveTo(xSpanR, cy - 42);
  ctx.lineTo(xSpanR, yDim - 5);
  ctx.moveTo(xSpanL, yDim);
  ctx.lineTo(xSpanR, yDim);
  ctx.stroke();
  // Arrowheads
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(xSpanL, yDim);
  ctx.lineTo(xSpanL + 7, yDim - 3);
  ctx.lineTo(xSpanL + 7, yDim + 3);
  ctx.closePath();
  ctx.moveTo(xSpanR, yDim);
  ctx.lineTo(xSpanR - 7, yDim - 3);
  ctx.lineTo(xSpanR - 7, yDim + 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawCalloutLabel(ctx, cx, yDim, "146 mm", PALETTE.ink, "center", true, 12);

  // Worm wheel circle below (100% mathematically round)
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(cx, wy, wr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 1.0;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(cx, wy, wr - 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(cx, wy, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawPitchTangency2D(ctx, cx, cy + rWorm);

  // Crisp 11–12px bilingual callout labels with zero overlaps
  // Leader to 2×7208 (DB/O)
  ctx.save();
  ctx.strokeStyle = PALETTE.inkMuted;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(168, 60);
  ctx.lineTo(186, cy - 30);
  ctx.moveTo(526, 60);
  ctx.lineTo(506, cy - 30);
  ctx.moveTo(155, cy + 18);
  ctx.lineTo(155, 186);
  ctx.moveTo(534, cy + 19);
  ctx.lineTo(548, 178);
  ctx.stroke();
  ctx.restore();

  drawCalloutLabel(ctx, 162, 48, "2×7208 (DB/O)", PALETTE.ink, "center", true, 11.5);
  drawCalloutLabel(ctx, 540, 48, "1×208", PALETTE.ink, "center", true, 11.5);
  drawCalloutLabel(ctx, 90, cy - 34, en ? "Cap 1" : "Nắp 1", PALETTE.inkMuted, "center", false, 10.5);
  drawCalloutLabel(ctx, 155, 198, "M35", PALETTE.accent, "center", true, 11);
  drawCalloutLabel(
    ctx,
    182,
    224,
    en ? "Fixed Support" : "Gối cố định",
    PALETTE.inkMuted,
    "center",
    false,
    10.5,
  );
  drawCalloutLabel(
    ctx,
    508,
    218,
    en ? "Floating Support" : "Gối tự do",
    PALETTE.inkMuted,
    "center",
    false,
    10.5,
  );
  drawCalloutLabel(
    ctx,
    562,
    190,
    en ? "Seal 28-45-8" : "Phớt 28-45-8",
    PALETTE.ink,
    "center",
    true,
    11,
  );
  drawCalloutLabel(ctx, 643, cy - 22, "M14", PALETTE.accent, "center", true, 11.5);
  drawCalloutLabel(
    ctx,
    cx,
    cy - rWorm - 16,
    en ? "Worm C45 · m = 4" : "Trục vít C45 · m = 4",
    PALETTE.ink,
    "center",
    true,
    10.5,
  );
  drawCalloutLabel(ctx, cx, wy - 9, en ? "Worm Wheel z₂" : "Bánh vít z₂", PALETTE.ink, "center", true, 11.5);
  drawCalloutLabel(ctx, cx, wy + 10, "m = 4 (CuSn / Cast Iron)", PALETTE.inkMuted, "center", false, 10);

  // Rotation arrow ω₁ on the right output shaft end
  drawStaticSpinArrow2D(ctx, 588, cy, 10, 26, true, "ω₁");

  ctx.restore();
}

function drawFlangedCoupling2D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const en = isEnLang();
  beginSheet2D(
    ctx,
    w,
    h,
    680,
    310,
    en
      ? "TCVN 15 / ISO 3952 · Rigid Flanged Coupling Ø140 (ME2090 Week 44)"
      : "TCVN 15 / ISO 3952 · Khớp nối mặt bích Ø140 (ME2090 Tuần 44)",
  );
  const cy = 160;
  const cx = 330;
  drawCenterline2D(ctx, 64, cy, 616, cy);

  // Left & Right shafts with keys
  ctx.fillStyle = PALETTE.fillLight;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.9;
  ctx.fillRect(104, cy - 18, 222, 36);
  ctx.strokeRect(104, cy - 18, 222, 36);
  ctx.fillRect(334, cy - 18, 222, 36);
  ctx.strokeRect(334, cy - 18, 222, 36);

  // Left & Right flanges Ø140
  ctx.fillStyle = PALETTE.fillMid;
  ctx.fillRect(286, cy - 78, 40, 156);
  ctx.strokeRect(286, cy - 78, 40, 156);
  ctx.fillRect(334, cy - 78, 40, 156);
  ctx.strokeRect(334, cy - 78, 40, 156);

  // Reamed bolts top & bottom
  for (const by of [cy - 54, cy + 54]) {
    drawCenterline2D(ctx, 260, by, 400, by);
    ctx.fillStyle = PALETTE.paper;
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.8;
    ctx.fillRect(274, by - 7, 112, 14);
    ctx.strokeRect(274, by - 7, 112, 14);
  }

  // Parallel keys
  ctx.fillStyle = PALETTE.fillDark;
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillRect(220, cy - 23, 52, 8);
  ctx.strokeRect(220, cy - 23, 52, 8);
  ctx.fillRect(388, cy - 23, 52, 8);
  ctx.strokeRect(388, cy - 23, 52, 8);

  drawDimensionVertical2D(ctx, 594, 374, 374, cy - 78, cy + 78, "Ø140");
  drawStaticSpinArrow2D(ctx, 168, cy, 11, 34, true, "ω / T");
  drawCalloutLabel(ctx, cx, cy - 98, "6× M10×48 (Ø110 PCD)", PALETTE.accent, "center", true, 10);
  ctx.restore();
}

function drawNewMachine2D(ctx: CanvasRenderingContext2D, slug: string, w: number, h: number, theta: number): boolean {
  switch (slug) {
    case "twin-steam-engine-p0001":
      drawTwinSteam2D(ctx, w, h, theta);
      return true;
    case "factory-twin-steam-p0002":
      drawFactoryTwinSteam2D(ctx, w, h, theta);
      return true;
    case "beam-engine-pump-p0004":
      drawBeamEnginePump2D(ctx, w, h, theta);
      return true;
    case "vertical-stirling-p0005":
      drawVerticalStirling2D(ctx, w, h, theta);
      return true;
    case "radial-pneumatic-p0007":
      drawRadialPneumatic2D(ctx, w, h, theta);
      return true;
    case "toggle-clamp-p0008":
      drawToggleClamp2D(ctx, w, h, theta);
      return true;
    case "de2-hk241-gearbox":
      drawSingleStageGearbox2D(ctx, w, h);
      return true;
    case "me2089-no01-bearing":
      drawBearingShaftUnit2D(ctx, w, h);
      return true;
    case "hk251-worm-shaft":
      drawWormShaft2D(ctx, w, h);
      return true;
    case "me2090-tuan44-coupling":
      drawFlangedCoupling2D(ctx, w, h);
      return true;
    default:
      return false;
  }
}

function drawGeneric2D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  drawPaperBackground(ctx, w, h, 0.25);
  ctx.save();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
  ctx.restore();

  const vw = 560;
  const vh = 260;
  const scale = Math.min((w - 28) / vw, (h - 24) / vh);
  const ox = (w - vw * scale) * 0.5;
  const oy = (h - vh * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const cx = 130;
  const cy = 150;
  const r = 56;
  const l = 210;
  const theta = 0.65; // Clean static textbook crank angle
  const ax = cx + Math.cos(theta) * r;
  const ay = cy - Math.sin(theta) * r;
  const bx = ax + Math.sqrt(Math.max(100, l * l - (ay - cy) * (ay - cy)));
  const by = cy;

  // Dash-dot centerline
  drawCenterline2D(ctx, 40, cy, 510, cy);

  // Fixed pivot hatching under O
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 14, cy + 20);
  ctx.lineTo(cx + 14, cy + 20);
  ctx.closePath();
  ctx.moveTo(cx - 22, cy + 20);
  ctx.lineTo(cx + 22, cy + 20);
  ctx.stroke();
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  for (let hx = -18; hx <= 18; hx += 7) {
    ctx.moveTo(cx + hx, cy + 20);
    ctx.lineTo(cx + hx - 5, cy + 26);
  }
  ctx.stroke();

  // Guideway rails for slider B
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(bx - 75, cy - 22);
  ctx.lineTo(bx + 75, cy - 22);
  ctx.moveTo(bx - 75, cy + 22);
  ctx.lineTo(bx + 75, cy + 22);
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let hx = bx - 68; hx <= bx + 68; hx += 12) {
    ctx.moveTo(hx, cy + 22);
    ctx.lineTo(hx - 5, cy + 28);
    ctx.moveTo(hx, cy - 22);
    ctx.lineTo(hx + 5, cy - 28);
  }
  ctx.stroke();

  // Crank O-A & Connecting rod A-B
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(ax, ay);
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Slider block B
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 1.8;
  ctx.fillRect(bx - 22, by - 16, 44, 32);
  ctx.strokeRect(bx - 22, by - 16, 44, 32);

  // Pin circles O, A, B
  for (const [px, py, lbl, dy] of [
    [cx, cy, "O", -18],
    [ax, ay, "A", -16],
    [bx, by, "B", -30],
  ] as const) {
    ctx.fillStyle = PALETTE.paper;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCalloutLabel(ctx, px, py + dy, lbl, PALETTE.ink, "center", true, 11);
  }

  drawCalloutLabel(ctx, (cx + ax) * 0.5 - 12, (cy + ay) * 0.5, "r", PALETTE.inkMuted, "center", true, 11);
  drawCalloutLabel(ctx, (ax + bx) * 0.5 + 8, (ay + by) * 0.5 - 12, "l", PALETTE.inkMuted, "center", true, 11);
  drawCalloutLabel(ctx, bx, cy + 44, `S = ${(r * 2).toFixed(0)} mm`, PALETTE.ink, "center", true, 11);

  ctx.restore();
}

// ============================================================
// 3D Math & Monochrome Orbiting Space Helpers (3D Motion Mode)
// ============================================================

function normalizeVec(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function dotVec(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

const LIGHT_DIR: Vec3 = normalizeVec({ x: -0.35, y: 0.78, z: 0.52 });

function grayShade(lit: number, minGray = 203, maxGray = 250): string {
  const t = clamp01(lit);
  const r = Math.round(minGray + (maxGray - minGray) * t);
  const g = Math.round(minGray + 6 + (maxGray + 2 - (minGray + 6)) * t);
  const b = Math.round(minGray + 15 + (maxGray + 4 - (minGray + 15)) * t);
  const c = (n: number): number => Math.max(0, Math.min(255, n));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

function createProjector(
  cam: CameraState,
  w: number,
  h: number,
  center: Vec3,
): {
  project: (p: Vec3) => Projected;
} {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);

  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const baseFit = Math.min(w / 500, h / 275);
  const zoom = 560 / Math.max(220, cam.dist);
  const baseScale = baseFit * zoom;
  const perspDist = 660;

  const project = (p: Vec3): Projected => {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const dz = p.z - center.z;

    const x1 = dx * cy - dz * sy;
    const z1 = dx * sy + dz * cy;
    const y2 = dy * cp - z1 * sp;
    const z2 = dy * sp + z1 * cp;

    const zCam = cam.dist - z2;
    const safeZ = Math.max(60, zCam);
    const perspScale = perspDist / Math.max(180, perspDist - z2);
    const scale = baseScale * perspScale;

    return {
      x: halfW + x1 * scale,
      y: halfH - y2 * scale,
      zCam: safeZ,
      scale,
    };
  };

  return { project };
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Projected[]): void {
  const first = pts[0];
  if (!first) return;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pts.length; i++) {
    const pt = pts[i];
    if (pt) ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();
}

function pushFloorGrid3D(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  yLevel: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  step: number,
): void {
  const stroke = "rgba(148, 163, 184, 0.28)";
  for (let x = minX; x <= maxX; x += step) {
    const a = project({ x, y: yLevel, z: minZ });
    const b = project({ x, y: yLevel, z: maxZ });
    prims.push({
      depth: (a.zCam + b.zCam) * 0.5 + 900,
      draw: (ctx) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      },
    });
  }
  for (let z = minZ; z <= maxZ; z += step) {
    const a = project({ x: minX, y: yLevel, z });
    const b = project({ x: maxX, y: yLevel, z });
    prims.push({
      depth: (a.zCam + b.zCam) * 0.5 + 900,
      draw: (ctx) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      },
    });
  }
}

function pushLine3D(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  a: Vec3,
  b: Vec3,
  color: string,
  width = 1.2,
  dashed?: number[],
  depthBias = 0,
): void {
  const p0 = project(a);
  const p1 = project(b);
  prims.push({
    depth: (p0.zCam + p1.zCam) * 0.5 + depthBias,
    draw: (ctx) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (dashed) ctx.setLineDash(dashed);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.restore();
    },
  });
}

function pushCylinderX(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  x0: number,
  x1: number,
  cy: number,
  cz: number,
  r: number,
  segments = 16,
  angleOffset = 0,
  strokeWidth = 1.35,
  minGray = 204,
  maxGray = 250,
  showKeyTick = false,
): void {
  const step = (Math.PI * 2) / segments;
  const leftPts: Projected[] = [];
  const rightPts: Projected[] = [];

  for (let i = 0; i < segments; i++) {
    const a = angleOffset + i * step;
    const py = cy + Math.cos(a) * r;
    const pz = cz + Math.sin(a) * r;
    leftPts.push(project({ x: x0, y: py, z: pz }));
    rightPts.push(project({ x: x1, y: py, z: pz }));
  }

  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    const p0 = leftPts[i];
    const p1 = leftPts[j];
    const p2 = rightPts[j];
    const p3 = rightPts[i];
    if (!p0 || !p1 || !p2 || !p3) continue;
    const aMid = angleOffset + (i + 0.5) * step;
    const normal: Vec3 = { x: 0, y: Math.cos(aMid), z: Math.sin(aMid) };
    const lit = 0.5 + 0.5 * dotVec(normal, LIGHT_DIR);
    const fill = grayShade(lit, minGray, maxGray);
    const depth = (p0.zCam + p1.zCam + p2.zCam + p3.zCam) * 0.25;

    prims.push({
      depth,
      draw: (ctx) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      },
    });
  }

  if (showKeyTick) {
    const ky = cy + Math.cos(angleOffset) * (r + 0.3);
    const kz = cz + Math.sin(angleOffset) * (r + 0.3);
    pushLine3D(
      prims,
      project,
      { x: x0 + 2, y: ky, z: kz },
      { x: x1 - 2, y: ky, z: kz },
      PALETTE.ink,
      1.1,
      undefined,
      -0.8,
    );
  }

  let topI = 0;
  let botI = 0;
  for (let i = 1; i < segments; i++) {
    const lp = leftPts[i];
    if (!lp) continue;
    if (lp.y < (leftPts[topI]?.y ?? Infinity)) topI = i;
    if (lp.y > (leftPts[botI]?.y ?? -Infinity)) botI = i;
  }
  const lTop = leftPts[topI];
  const rTop = rightPts[topI];
  const lBot = leftPts[botI];
  const rBot = rightPts[botI];
  if (lTop && rTop && lBot && rBot) {
    const silDepth = (lTop.zCam + rTop.zCam + lBot.zCam + rBot.zCam) * 0.25 - 1.2;
    prims.push({
      depth: silDepth,
      draw: (ctx) => {
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = strokeWidth;
        ctx.beginPath();
        ctx.moveTo(lTop.x, lTop.y);
        ctx.lineTo(rTop.x, rTop.y);
        ctx.moveTo(lBot.x, lBot.y);
        ctx.lineTo(rBot.x, rBot.y);
        ctx.stroke();
      },
    });
  }

  for (const [pts, nx] of [
    [leftPts, -1],
    [rightPts, 1],
  ] as const) {
    let avgZ = 0;
    for (const p of pts) avgZ += p.zCam;
    avgZ /= pts.length;
    const lit = 0.55 + 0.4 * dotVec({ x: nx, y: 0, z: 0 }, LIGHT_DIR);
    const fill = grayShade(lit, minGray + 4, maxGray);
    prims.push({
      depth: avgZ - 0.1,
      draw: (ctx) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = strokeWidth;
        tracePoly(ctx, pts);
        ctx.fill();
        ctx.stroke();
      },
    });
  }
}

function pushGearX(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  xCenter: number,
  cy: number,
  cz: number,
  width: number,
  rPitch: number,
  teeth: number,
  theta: number,
  helicalSign: 1 | -1,
  label: string,
  labelAbove: boolean,
): void {
  const x0 = xCenter - width * 0.5;
  const x1 = xCenter + width * 0.5;
  const segs = teeth >= 50 ? 40 : 28;
  const step = (Math.PI * 2) / segs;
  const helixTwist = helicalSign * (width / Math.max(24, rPitch * 3.1));
  const hubR = Math.max(10, rPitch * 0.28);

  const leftRing: Projected[] = [];
  const rightRing: Projected[] = [];
  const leftHub: Projected[] = [];
  const rightHub: Projected[] = [];

  for (let i = 0; i < segs; i++) {
    const aL = theta + i * step - helixTwist * 0.5;
    const aR = theta + i * step + helixTwist * 0.5;
    leftRing.push(project({ x: x0, y: cy + Math.cos(aL) * rPitch, z: cz + Math.sin(aL) * rPitch }));
    rightRing.push(project({ x: x1, y: cy + Math.cos(aR) * rPitch, z: cz + Math.sin(aR) * rPitch }));
    leftHub.push(project({ x: x0, y: cy + Math.cos(aL) * hubR, z: cz + Math.sin(aL) * hubR }));
    rightHub.push(project({ x: x1, y: cy + Math.cos(aR) * hubR, z: cz + Math.sin(aR) * hubR }));
  }

  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const p0 = leftRing[i];
    const p1 = leftRing[j];
    const p2 = rightRing[j];
    const p3 = rightRing[i];
    if (!p0 || !p1 || !p2 || !p3) continue;

    const aMid = theta + (i + 0.5) * step;
    const normal: Vec3 = { x: 0, y: Math.cos(aMid), z: Math.sin(aMid) };
    const lit = 0.48 + 0.52 * dotVec(normal, LIGHT_DIR);
    const fill = grayShade(lit, 208, 250);
    const depth = (p0.zCam + p1.zCam + p2.zCam + p3.zCam) * 0.25;

    prims.push({
      depth,
      draw: (ctx) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      },
    });
  }

  const tickCount = Math.min(28, Math.max(12, Math.round(teeth * 0.42)));
  const faceCenter = project({ x: xCenter, y: cy, z: cz });
  for (let i = 0; i < tickCount; i++) {
    const baseA = theta + (i * Math.PI * 2) / tickCount;
    const aL = baseA - helixTwist * 0.5;
    const aR = baseA + helixTwist * 0.5;
    const p0 = project({ x: x0, y: cy + Math.cos(aL) * (rPitch + 0.4), z: cz + Math.sin(aL) * (rPitch + 0.4) });
    const p1 = project({ x: x1, y: cy + Math.cos(aR) * (rPitch + 0.4), z: cz + Math.sin(aR) * (rPitch + 0.4) });
    const midDepth = (p0.zCam + p1.zCam) * 0.5;
    if (midDepth > faceCenter.zCam + 1.5) continue;

    const isKey = i === 0;
    prims.push({
      depth: midDepth - 1.4,
      draw: (ctx) => {
        ctx.strokeStyle = isKey ? PALETTE.accent : "rgba(29, 36, 48, 0.55)";
        ctx.lineWidth = isKey ? 1.85 : 0.9;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      },
    });
  }

  let topI = 0;
  let botI = 0;
  for (let i = 1; i < segs; i++) {
    const lp = leftRing[i];
    if (!lp) continue;
    if (lp.y < (leftRing[topI]?.y ?? Infinity)) topI = i;
    if (lp.y > (leftRing[botI]?.y ?? -Infinity)) botI = i;
  }
  const lt = leftRing[topI];
  const rt = rightRing[topI];
  const lb = leftRing[botI];
  const rb = rightRing[botI];
  if (lt && rt && lb && rb) {
    prims.push({
      depth: (lt.zCam + rt.zCam + lb.zCam + rb.zCam) * 0.25 - 1.8,
      draw: (ctx) => {
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lt.x, lt.y);
        ctx.lineTo(rt.x, rt.y);
        ctx.moveTo(lb.x, lb.y);
        ctx.lineTo(rb.x, rb.y);
        ctx.stroke();
      },
    });
  }

  for (const [ring, hub, xFace, nx, twistOffset] of [
    [leftRing, leftHub, x0, -1, -helixTwist * 0.5],
    [rightRing, rightHub, x1, 1, helixTwist * 0.5],
  ] as const) {
    let avgZ = 0;
    for (const p of ring) avgZ += p.zCam;
    avgZ /= ring.length;
    const lit = 0.62 + 0.34 * dotVec({ x: nx, y: 0, z: 0 }, LIGHT_DIR);
    const webFill = grayShade(lit, 218, 252);
    const hubFill = grayShade(lit - 0.14, 198, 236);

    prims.push({
      depth: avgZ - 0.2,
      draw: (ctx) => {
        ctx.fillStyle = webFill;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.5;
        tracePoly(ctx, ring);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hubFill;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.05;
        tracePoly(ctx, hub);
        ctx.fill();
        ctx.stroke();
      },
    });

    const spokeCount = rPitch > 50 ? 6 : 4;
    for (let s = 0; s < spokeCount; s++) {
      const a = theta + twistOffset + (s * Math.PI * 2) / spokeCount;
      const pIn = project({ x: xFace, y: cy + Math.cos(a) * hubR, z: cz + Math.sin(a) * hubR });
      const pOut = project({ x: xFace, y: cy + Math.cos(a) * (rPitch - 1.5), z: cz + Math.sin(a) * (rPitch - 1.5) });
      const isRef = s === 0;
      prims.push({
        depth: avgZ - 0.6,
        draw: (ctx) => {
          ctx.strokeStyle = isRef ? PALETTE.accent : "rgba(29, 36, 48, 0.42)";
          ctx.lineWidth = isRef ? 1.8 : 1.05;
          ctx.beginPath();
          ctx.moveTo(pIn.x, pIn.y);
          ctx.lineTo(pOut.x, pOut.y);
          ctx.stroke();
        },
      });
    }
  }

  const labelY = labelAbove ? cy + rPitch + 17 : cy - rPitch - 17;
  const labelPt = project({ x: xCenter, y: labelY, z: cz });
  prims.push({
    depth: labelPt.zCam - 120,
    draw: (ctx) => {
      drawCalloutLabel(ctx, labelPt.x, labelPt.y, label, PALETTE.ink);
    },
  });
}

function pushBearingBox3D(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  x: number,
  cy: number,
  cz: number,
  rShaft: number,
): void {
  const rOuter = rShaft + 8;
  const segs = 16;
  const ringPts: Projected[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i * Math.PI * 2) / segs;
    ringPts.push(project({ x, y: cy + Math.cos(a) * rOuter, z: cz + Math.sin(a) * rOuter }));
  }
  const s = rOuter * 1.18;
  const q0 = project({ x, y: cy - s, z: cz - s });
  const q1 = project({ x, y: cy + s, z: cz - s });
  const q2 = project({ x, y: cy + s, z: cz + s });
  const q3 = project({ x, y: cy - s, z: cz + s });
  let avgZ = 0;
  for (const p of ringPts) avgZ += p.zCam;
  avgZ /= segs;

  prims.push({
    depth: avgZ - 1.5,
    draw: (ctx) => {
      ctx.save();
      ctx.strokeStyle = PALETTE.inkMuted;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(q0.x, q0.y);
      ctx.lineTo(q1.x, q1.y);
      ctx.lineTo(q2.x, q2.y);
      ctx.lineTo(q3.x, q3.y);
      ctx.closePath();
      ctx.moveTo(q0.x, q0.y);
      ctx.lineTo(q2.x, q2.y);
      ctx.moveTo(q1.x, q1.y);
      ctx.lineTo(q3.x, q3.y);
      ctx.stroke();

      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.65;
      tracePoly(ctx, ringPts);
      ctx.stroke();
      ctx.restore();
    },
  });
}

function pushRotationArrow3D(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  x: number,
  cy: number,
  cz: number,
  r: number,
  phase: number,
  cw: boolean,
  label: string,
): void {
  const dir = cw ? 1 : -1;
  const start = phase * dir;
  const arcLen = Math.PI * 1.15;
  const steps = 16;

  const pts: Projected[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + (dir * arcLen * i) / steps;
    pts.push(project({ x, y: cy + Math.cos(a) * r, z: cz + Math.sin(a) * r }));
  }

  let avgZ = 0;
  for (const p of pts) avgZ += p.zCam;
  avgZ /= pts.length;

  prims.push({
    depth: avgZ - 14,
    draw: (ctx) => {
      const first = pts[0];
      if (!first) return;
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < pts.length; i++) {
        const pt = pts[i];
        if (pt) ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      const tip = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      if (!tip || !prev) return;
      const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - Math.cos(ang - 0.5) * 6.5, tip.y - Math.sin(ang - 0.5) * 6.5);
      ctx.lineTo(tip.x - Math.cos(ang + 0.5) * 6.5, tip.y - Math.sin(ang + 0.5) * 6.5);
      ctx.closePath();
      ctx.fill();
    },
  });

  const labelPt = project({ x, y: cy + r + 13, z: cz });
  prims.push({
    depth: labelPt.zCam - 125,
    draw: (ctx) => {
      drawCalloutLabel(ctx, labelPt.x, labelPt.y, label, PALETTE.accent);
    },
  });
}

function pushDimensionAw3D(
  prims: RenderPrimitive[],
  project: (p: Vec3) => Projected,
  x: number,
  yTop: number,
  yBot: number,
): void {
  const pTop = project({ x, y: yTop, z: 0 });
  const pBot = project({ x, y: yBot, z: 0 });
  const pMid = project({ x, y: (yTop + yBot) * 0.5, z: 0 });

  prims.push({
    depth: Math.min(pTop.zCam, pBot.zCam) - 20,
    draw: (ctx) => {
      ctx.strokeStyle = PALETTE.inkMuted;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();

      const ang = Math.atan2(pBot.y - pTop.y, pBot.x - pTop.x);
      ctx.fillStyle = PALETTE.inkMuted;
      for (const [tip, sign] of [
        [pTop, 1],
        [pBot, -1],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(tip.x + sign * Math.cos(ang - 0.35) * 6.5, tip.y + sign * Math.sin(ang - 0.35) * 6.5);
        ctx.lineTo(tip.x + sign * Math.cos(ang + 0.35) * 6.5, tip.y + sign * Math.sin(ang + 0.35) * 6.5);
        ctx.closePath();
        ctx.fill();
      }

      drawCalloutLabel(ctx, pMid.x, pMid.y, "a_w", PALETTE.ink, "center", true);
    },
  });
}

function drawAxisTriad(ctx: CanvasRenderingContext2D, cam: CameraState, h: number): void {
  const ox = 34;
  const oy = h - 30;
  const len = 20;
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);

  ctx.save();
  for (const [label, v, color] of [
    ["X", { x: 1, y: 0, z: 0 }, PALETTE.ink],
    ["Y", { x: 0, y: 1, z: 0 }, PALETTE.ink],
    ["Z", { x: 0, y: 0, z: 1 }, PALETTE.accent],
  ] as const) {
    const rx = v.x * cy - v.z * sy;
    const rz = v.x * sy + v.z * cy;
    const ry = v.y * cp - rz * sp;
    const ex = ox + rx * len;
    const ey = oy - ry * len;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, ox + rx * (len + 8), oy - ry * (len + 8));
  }
  ctx.restore();
}

// ============================================================
// Main Mount Controller
// ============================================================

export function mountKinematicDiagram(root: HTMLElement, slug: string): KinematicHandle {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-rv-kin-canvas]");
  if (!canvas) return { dispose: () => {} };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dispose: () => {} };

  const modeBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rv-kin-mode]"));
  const camGroup = root.querySelector<HTMLElement>("[data-rv-kin-cam-group]");
  const camBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rv-kin-cam]"));
  const playBtn = root.querySelector<HTMLButtonElement>("[data-rv-kin-play]");
  const hintEl = root.querySelector<HTMLElement>("[data-rv-kin-hint]");
  const kwInput = root.querySelector<HTMLInputElement>("[data-rv-kin-kw]");
  const rpmInput = root.querySelector<HTMLInputElement>("[data-rv-kin-rpm]");
  const kwVal = root.querySelector<HTMLElement>("[data-rv-kin-kw-val]");
  const rpmVal = root.querySelector<HTMLElement>("[data-rv-kin-rpm-val]");
  const loadInput = root.querySelector<HTMLInputElement>("[data-rv-kin-load]");
  const winchRpmInput = root.querySelector<HTMLInputElement>("[data-rv-kin-winch-rpm]");
  const loadVal = root.querySelector<HTMLElement>("[data-rv-kin-load-val]");
  const winchRpmVal = root.querySelector<HTMLElement>("[data-rv-kin-winch-rpm-val]");
  const steamPInput = root.querySelector<HTMLInputElement>("[data-rv-kin-steam-p]");
  const steamNotchInput = root.querySelector<HTMLInputElement>("[data-rv-kin-steam-notch]");
  const steamPVal = root.querySelector<HTMLElement>("[data-rv-kin-steam-p-val]");
  const steamNotchVal = root.querySelector<HTMLElement>("[data-rv-kin-steam-notch-val]");
  const stirlingThInput = root.querySelector<HTMLInputElement>("[data-rv-kin-stirling-th]");
  const stirlingTcInput = root.querySelector<HTMLInputElement>("[data-rv-kin-stirling-tc]");
  const stirlingThVal = root.querySelector<HTMLElement>("[data-rv-kin-stirling-th-val]");
  const stirlingTcVal = root.querySelector<HTMLElement>("[data-rv-kin-stirling-tc-val]");
  const readout = root.querySelector<HTMLElement>("[data-rv-kin-readout]");
  const tele1 = root.querySelector<HTMLElement>("[data-rv-kin-tele-1]");
  const tele2 = root.querySelector<HTMLElement>("[data-rv-kin-tele-2]");
  const tele3 = root.querySelector<HTMLElement>("[data-rv-kin-tele-3]");
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rv-kin-preset]"));

  const en = isEnLang();
  let mode: ViewMode = "2d"; // Default: pure static 2D TCVN 15 schematic!
  let running = true;
  let disposed = false;
  let rafId = 0;
  let lastT = performance.now();
  let theta1 = 0;
  let powerKw = 7;
  let rpm1 = 1450;
  let winchLoadN: number = WINCH_PARAMS.defaultLoadN;
  let winchRpm: number = WINCH_PARAMS.defaultRpm;
  let steamPBar: number = STEAM_PARAMS.defaultPressureBar;
  let steamNotch: number = STEAM_PARAMS.defaultNotch;
  let stirlingTh: number = STIRLING_PARAMS.defaultHotK;
  let stirlingTc: number = STIRLING_PARAMS.defaultColdK;

  const cam: CameraState = {
    ...CAMERA_PRESETS.iso,
    targetYaw: CAMERA_PRESETS.iso.yaw,
    targetPitch: CAMERA_PRESETS.iso.pitch,
    targetDist: CAMERA_PRESETS.iso.dist,
  };

  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartYaw = cam.yaw;
  let dragStartPitch = cam.pitch;

  const { u1, u2 } = GEARBOX_PARAMS;
  const uTotal = u1 * u2; // 12.6

  const computeKinematics = () => {
    const rpm2 = rpm1 / u1;
    const rpm3 = rpm1 / uTotal;
    const t1 = (9.55e6 * powerKw) / rpm1 / 1000; // N·m
    const t2 = (9.55e6 * (powerKw * 0.96)) / rpm2 / 1000;
    const t3 = (9.55e6 * (powerKw * 0.92)) / rpm3 / 1000;
    return { rpm2, rpm3, t1, t2, t3 };
  };

  const computeWinch = () => {
    const omega = (Math.PI * 2 * winchRpm) / 60;
    const torque = (winchLoadN * WINCH_PARAMS.drumD) / 2;
    const ropeSpeed = (Math.PI * WINCH_PARAMS.drumD * winchRpm) / 60;
    const powerW = torque * omega;
    return { omega, torque, ropeSpeed, powerW };
  };

  const updateTelemetryAndReadout = (): void => {
    if (slug === "hop-giam-toc-2-cap") {
      const { rpm2, rpm3, t1, t2, t3 } = computeKinematics();
      if (tele1) tele1.textContent = `${rpm1.toFixed(0)} rpm · T₁ = ${t1.toFixed(0)} N·m`;
      if (tele2) tele2.textContent = `${rpm2.toFixed(0)} rpm · T₂ = ${t2.toFixed(0)} N·m`;
      if (tele3) tele3.textContent = `${rpm3.toFixed(1)} rpm · T₃ = ${t3.toFixed(0)} N·m`;

      if (readout) {
        if (mode === "2d") {
          readout.textContent = en
            ? `2D TCVN 15 / ISO 3952 · Static schematic · u = ${uTotal.toFixed(2)} · n_out = ${rpm3.toFixed(1)} rpm · T_out = ${t3.toFixed(0)} N·m`
            : `2D TCVN 15 / ISO 3952 · Sơ đồ tĩnh chuẩn giấy · u = ${uTotal.toFixed(2)} · n_ra = ${rpm3.toFixed(1)} rpm · T_ra = ${t3.toFixed(0)} N·m`;
        } else {
          readout.textContent = en
            ? `3D Motion (Monochrome) · Coaxial 2-stage · u = ${uTotal.toFixed(2)} · n_out = ${rpm3.toFixed(1)} rpm · T_out = ${t3.toFixed(0)} N·m`
            : `Chuyển động 3D (Đơn sắc) · Đồng trục 2 cấp · u = ${uTotal.toFixed(2)} · n_ra = ${rpm3.toFixed(1)} rpm · T_ra = ${t3.toFixed(0)} N·m`;
        }
      }
    } else if (slug === "tang-toi-keo-de3") {
      const { torque, ropeSpeed, powerW } = computeWinch();
      if (tele1) tele1.textContent = `T = ${torque.toFixed(1)} N·m`;
      if (tele2) tele2.textContent = `v = ${ropeSpeed.toFixed(3)} m/s`;
      if (tele3) tele3.textContent = `P = ${powerW.toFixed(1)} W`;

      if (readout) {
        readout.textContent =
          mode === "2d"
            ? en
              ? `2D TCVN 15 / ISO 3952 · Static schematic · F = ${winchLoadN} N · T = ${torque.toFixed(1)} N·m · v = ${ropeSpeed.toFixed(3)} m/s`
              : `2D TCVN 15 / ISO 3952 · Sơ đồ tĩnh · F = ${winchLoadN} N · T = ${torque.toFixed(1)} N·m · v = ${ropeSpeed.toFixed(3)} m/s`
            : en
              ? `3D Motion (Monochrome) · Winch Drum Ø100/Ø140 · n = ${winchRpm} rpm · P = ${powerW.toFixed(1)} W`
              : `Chuyển động 3D (Đơn sắc) · Tang tời Ø100/Ø140 · n = ${winchRpm} rpm · P = ${powerW.toFixed(1)} W`;
      }
    } else if (slug === "steam-engine-p0003") {
      const sp = computeSteamPhysics(steamPBar, steamNotch);
      if (tele1) tele1.textContent = `n = ${sp.rpmSigned >= 0 ? "+" : ""}${sp.rpmSigned.toFixed(0)} rpm (${sp.modeLabel})`;
      if (tele2) tele2.textContent = `P_i = ${sp.powerW.toFixed(1)} W`;
      if (tele3) tele3.textContent = `T = ${sp.torqueNm.toFixed(2)} N·m`;
      if (readout) {
        readout.textContent =
          mode === "2d"
            ? en
              ? `2D TCVN 15 · Vertical Steam Engine (1830) · p = ${steamPBar.toFixed(1)} bar · ${sp.modeLabel} ${steamNotch >= 0 ? "+" : ""}${steamNotch}%`
              : `2D TCVN 15 · Động cơ hơi nước đứng (1830) · p = ${steamPBar.toFixed(1)} bar · ${sp.modeLabel} ${steamNotch >= 0 ? "+" : ""}${steamNotch}%`
            : en
              ? `3D Motion · Slider-Crank + Stephenson Link · n = ${sp.rpmSigned >= 0 ? "+" : ""}${sp.rpmSigned.toFixed(0)} rpm · P_i = ${sp.powerW.toFixed(1)} W`
              : `Chuyển động 3D · Tay quay–con trượt + Thanh Stephenson · n = ${sp.rpmSigned >= 0 ? "+" : ""}${sp.rpmSigned.toFixed(0)} rpm · P_i = ${sp.powerW.toFixed(1)} W`;
      }
    } else if (slug === "stirling-engine-p0006") {
      const st = computeStirlingPhysics(stirlingTh, stirlingTc);
      if (tele1) tele1.textContent = `η_C = ${(st.etaCarnot * 100).toFixed(1)}%`;
      if (tele2) tele2.textContent = `p_max/p_min = ${st.pressureRatio.toFixed(2)}`;
      if (tele3) tele3.textContent = `n = ${st.rpm} rpm`;
      if (readout) {
        readout.textContent =
          mode === "2d"
            ? en
              ? `2D TCVN 15 · 90° Gamma Stirling · T_H = ${stirlingTh} K / T_C = ${stirlingTc} K · η_C = ${(st.etaCarnot * 100).toFixed(1)}%`
              : `2D TCVN 15 · Stirling Gamma 90° · T_H = ${stirlingTh} K / T_C = ${stirlingTc} K · η_C = ${(st.etaCarnot * 100).toFixed(1)}%`
            : en
              ? `3D Motion · 90° Phase Lag + Live P–V Loop · r_p = ${st.pressureRatio.toFixed(2)} · n = ${st.rpm} rpm`
              : `Chuyển động 3D · Lệch pha 90° + Vòng P–V trực tiếp · r_p = ${st.pressureRatio.toFixed(2)} · n = ${st.rpm} rpm`;
      }
    } else if (NEW_KINEMATIC_BADGES[slug] && readout) {
      const b = NEW_KINEMATIC_BADGES[slug]!;
      readout.textContent = en ? b.en : b.vi;
    } else if (readout) {
      readout.textContent =
        mode === "2d"
          ? en
            ? "2D TCVN 15 / ISO 3952 · Static kinematic schematic · Stroke S = 112 mm"
            : "2D TCVN 15 / ISO 3952 · Sơ đồ động tĩnh chuẩn · Hành trình S = 112 mm"
          : en
            ? "3D Motion (Monochrome) · Input ω = 2.4 rad/s · Stroke S = 92 mm"
            : "Chuyển động 3D (Đơn sắc) · Khâu dẫn ω = 2.4 rad/s · Hành trình S = 92 mm";
    }
  };

  const prepareCanvas = (): { w: number; h: number } | null => {
    const cw = Math.round(canvas.clientWidth);
    const ch = Math.round(canvas.clientHeight);
    if (cw < 10 || ch < 10) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(cw * dpr);
    const th = Math.round(ch * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: cw, h: ch };
  };

  const renderStatic2D = (): void => {
    const size = prepareCanvas();
    if (!size) return;
    const { w, h } = size;
    if (slug === "hop-giam-toc-2-cap") {
      const { rpm2, rpm3 } = computeKinematics();
      drawGearbox2D(ctx, w, h, powerKw, rpm1, rpm2, rpm3);
    } else if (slug === "tang-toi-keo-de3") {
      const { ropeSpeed } = computeWinch();
      drawWinch2D(ctx, w, h, winchLoadN, winchRpm, ropeSpeed);
    } else if (slug === "steam-engine-p0003") {
      const sp = computeSteamPhysics(steamPBar, steamNotch);
      drawSteam2D(ctx, w, h, steamPBar, steamNotch, sp);
    } else if (slug === "stirling-engine-p0006") {
      const st = computeStirlingPhysics(stirlingTh, stirlingTc);
      drawStirling2D(ctx, w, h, stirlingTh, stirlingTc, st);
    } else if (!drawNewMachine2D(ctx, slug, w, h, theta1)) {
      drawGeneric2D(ctx, w, h);
    }
    updateTelemetryAndReadout();
  };

  const drawSteam3D = (w: number, h: number): void => {
    const S = STEAM_PARAMS;
    const sp = computeSteamPhysics(steamPBar, steamNotch);
    const center: Vec3 = { x: 8, y: 12, z: 0 };
    const { project } = createProjector(cam, w, h, center);
    const prims: RenderPrimitive[] = [];

    drawPaperBackground(ctx, w, h, 0.25);
    pushFloorGrid3D(prims, project, -126, -180, 210, -130, 130, 44);

    // Axis centerlines
    pushLine3D(prims, project, { x: -110, y: S.yCrank, z: 0 }, { x: 110, y: S.yCrank, z: 0 }, PALETTE.centerline, 1.0, [10, 4, 2, 4], 160);
    pushLine3D(prims, project, { x: 0, y: S.yCrank - 20, z: 0 }, { x: 0, y: 118, z: 0 }, PALETTE.centerline, 1.0, [10, 4, 2, 4], 160);
    pushLine3D(prims, project, { x: S.chestX, y: -20, z: 0 }, { x: S.chestX, y: 112, z: 0 }, PALETTE.centerline, 0.9, [8, 4, 2, 4], 160);

    // Crankshaft along Z axis
    pushLine3D(prims, project, { x: 0, y: S.yCrank, z: -76 }, { x: 0, y: S.yCrank, z: 54 }, PALETTE.ink, 4.2, undefined, -1);

    // 6-spoke Flywheel Ø94 rotating at θ
    const fwSegs = 28;
    const fwPts: Projected[] = [];
    for (let i = 0; i < fwSegs; i++) {
      const a = (i * Math.PI * 2) / fwSegs;
      fwPts.push(project({ x: Math.cos(a) * S.flywheelR, y: S.yCrank + Math.sin(a) * S.flywheelR, z: S.flywheelZ }));
    }
    let fwDepth = 0;
    for (const p of fwPts) fwDepth += p.zCam;
    fwDepth /= fwSegs;
    prims.push({
      depth: fwDepth - 1,
      draw: (c) => {
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 4.2;
        tracePoly(c, fwPts);
        c.stroke();
        c.strokeStyle = PALETTE.fillMid;
        c.lineWidth = 1.6;
        tracePoly(c, fwPts);
        c.stroke();
      },
    });
    for (let i = 0; i < 6; i++) {
      const a = theta1 + (i * Math.PI) / 3;
      pushLine3D(
        prims,
        project,
        { x: 0, y: S.yCrank, z: S.flywheelZ },
        { x: Math.cos(a) * S.flywheelR, y: S.yCrank + Math.sin(a) * S.flywheelR, z: S.flywheelZ },
        PALETTE.inkMuted,
        2.0,
        undefined,
        -0.5,
      );
    }

    // Exact slider-crank kinematics
    const crankPin: Vec3 = {
      x: Math.sin(theta1) * S.crankR,
      y: S.yCrank + Math.cos(theta1) * S.crankR,
      z: 0,
    };
    const crossY = S.yCrank + Math.cos(theta1) * S.crankR + Math.sqrt(Math.max(10, S.rodL * S.rodL - crankPin.x * crankPin.x));
    const crossPos: Vec3 = { x: 0, y: crossY, z: 0 };
    const pistonY = crossY + 62;

    // Crank arm & Connecting rod
    pushLine3D(prims, project, { x: 0, y: S.yCrank, z: 0 }, crankPin, PALETTE.ink, 3.6, undefined, -2);
    pushLine3D(prims, project, crankPin, crossPos, PALETTE.ink, 3.0, undefined, -2);

    // Piston rod + Crosshead + Vertical Piston
    pushLine3D(prims, project, crossPos, { x: 0, y: pistonY, z: 0 }, PALETTE.ink, 2.5, undefined, -2);

    // Crosshead guide rails
    pushLine3D(prims, project, { x: -16, y: 8, z: 0 }, { x: -16, y: 56, z: 0 }, PALETTE.inkMuted, 1.3);
    pushLine3D(prims, project, { x: 16, y: 8, z: 0 }, { x: 16, y: 56, z: 0 }, PALETTE.inkMuted, 1.3);

    // Cylinder outline wireframe
    for (const [cx0, cx1] of [
      [-26, -26],
      [26, 26],
    ] as const) {
      pushLine3D(prims, project, { x: cx0, y: 56, z: -18 }, { x: cx1, y: 112, z: -18 }, PALETTE.inkMuted, 1.1);
      pushLine3D(prims, project, { x: cx0, y: 56, z: 18 }, { x: cx1, y: 112, z: 18 }, PALETTE.inkMuted, 1.1);
    }
    pushLine3D(prims, project, { x: -26, y: 112, z: 18 }, { x: 26, y: 112, z: 18 }, PALETTE.ink, 1.3);
    pushLine3D(prims, project, { x: -26, y: 112, z: -18 }, { x: 26, y: 112, z: -18 }, PALETTE.ink, 1.3);
    pushLine3D(prims, project, { x: -26, y: 56, z: 18 }, { x: 26, y: 56, z: 18 }, PALETTE.ink, 1.3);

    // Moving Piston disc
    const pTop = project({ x: 0, y: pistonY + 8, z: 0 });
    prims.push({
      depth: pTop.zCam - 6,
      draw: (c) => {
        c.fillStyle = PALETTE.fillDark;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(pTop.x, pTop.y, 18 * pTop.scale, 10 * pTop.scale, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      },
    });

    // Twin 90° Eccentrics on crankshaft (+90° & -90°)
    const e1: Vec3 = { x: Math.sin(theta1 + Math.PI * 0.5) * S.eccR, y: S.yCrank + Math.cos(theta1 + Math.PI * 0.5) * S.eccR, z: 22 };
    const e2: Vec3 = { x: Math.sin(theta1 - Math.PI * 0.5) * S.eccR, y: S.yCrank + Math.cos(theta1 - Math.PI * 0.5) * S.eccR, z: 36 };
    pushLine3D(prims, project, { x: 0, y: S.yCrank, z: 22 }, e1, PALETTE.accent, 2.2, undefined, -1.5);
    pushLine3D(prims, project, { x: 0, y: S.yCrank, z: 36 }, e2, PALETTE.inkMuted, 2.2, undefined, -1.5);

    // Stephenson curved copper link shifting smoothly with steamNotch
    const shift = sp.notchNorm * 20;
    const linkY = 20 + Math.sin(theta1) * sp.notchNorm * 10;
    const linkL: Vec3 = { x: S.chestX - 24 + shift * 0.55, y: linkY - 3, z: 24 };
    const linkR: Vec3 = { x: S.chestX + 24 + shift * 0.55, y: linkY + 3, z: 24 };
    pushLine3D(prims, project, e1, linkL, COPPER_INK, 1.8, undefined, -1.8);
    pushLine3D(prims, project, e2, linkR, COPPER_INK, 1.8, undefined, -1.8);

    // Curved Stephenson link arc
    let prevLink: Vec3 | null = null;
    for (let i = -4; i <= 4; i++) {
      const t = i / 4;
      const cur: Vec3 = {
        x: S.chestX + t * 24 + shift * 0.55,
        y: linkY + t * 3 + (t * t - 1) * 5,
        z: 24,
      };
      if (prevLink) pushLine3D(prims, project, prevLink, cur, COPPER_INK, 3.6, undefined, -2.5);
      prevLink = cur;
    }

    // Slide valve & valve rod inside Steam Chest
    const valveY = 76 + sp.notchNorm * S.valveTravel * Math.sin(theta1);
    pushLine3D(prims, project, { x: S.chestX, y: linkY, z: 16 }, { x: S.chestX, y: valveY, z: 16 }, PALETTE.ink, 2.1, undefined, -2);
    // Steam chest box wireframe
    pushLine3D(prims, project, { x: S.chestX - 12, y: 58, z: 0 }, { x: S.chestX - 12, y: 102, z: 0 }, PALETTE.inkMuted, 1.2);
    pushLine3D(prims, project, { x: S.chestX + 12, y: 58, z: 0 }, { x: S.chestX + 12, y: 102, z: 0 }, PALETTE.inkMuted, 1.2);
    const vPt = project({ x: S.chestX, y: valveY, z: 16 });
    prims.push({
      depth: vPt.zCam - 8,
      draw: (c) => {
        c.fillStyle = COPPER_INK;
        c.fillRect(vPt.x - 7, vPt.y - 9, 14, 18);
      },
    });

    // Pin joints
    for (const pt of [{ x: 0, y: S.yCrank, z: 0 }, crankPin, crossPos, e1, e2]) {
      const jp = project(pt);
      prims.push({
        depth: jp.zCam - 18,
        draw: (c) => {
          c.fillStyle = PALETTE.paper;
          c.strokeStyle = PALETTE.ink;
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(jp.x, jp.y, 4, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        },
      });
    }

    // Labels
    const lblFw = project({ x: -S.flywheelR - 14, y: S.yCrank + 32, z: S.flywheelZ });
    const lblSt = project({ x: S.chestX, y: 112, z: 16 });
    const lblLk = project({ x: S.chestX + 34, y: linkY - 12, z: 24 });
    prims.push(
      { depth: lblFw.zCam - 120, draw: (c) => drawCalloutLabel(c, lblFw.x, lblFw.y, "Flywheel Ø94", PALETTE.ink, "center", true, 9.5) },
      { depth: lblSt.zCam - 120, draw: (c) => drawCalloutLabel(c, lblSt.x, lblSt.y, `p=${steamPBar.toFixed(1)} bar`, PALETTE.accent, "center", true, 9.5) },
      { depth: lblLk.zCam - 120, draw: (c) => drawCalloutLabel(c, lblLk.x, lblLk.y, `${sp.modeLabel} ${steamNotch >= 0 ? "+" : ""}${steamNotch}%`, COPPER_INK, "center", true, 9.5) },
    );

    prims.sort((a, b) => b.depth - a.depth);
    for (const p of prims) p.draw(ctx);

    drawAxisTriad(ctx, cam, h);
    updateTelemetryAndReadout();
  };

  const drawStirling3D = (w: number, h: number): void => {
    const St = STIRLING_PARAMS;
    const phys = computeStirlingPhysics(stirlingTh, stirlingTc);
    const center: Vec3 = { x: -16, y: -14, z: 0 };
    const { project } = createProjector(cam, w, h, center);
    const prims: RenderPrimitive[] = [];

    drawPaperBackground(ctx, w, h, 0.25);
    pushFloorGrid3D(prims, project, -110, -200, 170, -130, 130, 44);

    // Centerlines (orthogonal 90° Gamma layout)
    pushLine3D(prims, project, { x: St.dispCylX0 - 20, y: St.crankY, z: 0 }, { x: St.crankX + 40, y: St.crankY, z: 0 }, PALETTE.centerline, 1.0, [10, 4, 2, 4], 160);
    pushLine3D(prims, project, { x: St.crankX, y: St.powCylY0 - 16, z: 0 }, { x: St.crankX, y: St.crankY + 46, z: 0 }, PALETTE.centerline, 1.0, [10, 4, 2, 4], 160);

    // Crankshaft along Z axis
    pushLine3D(prims, project, { x: St.crankX, y: St.crankY, z: -56 }, { x: St.crankX, y: St.crankY, z: 32 }, PALETTE.ink, 3.8, undefined, -1);

    // Spoked Flywheel
    const fwSegs = 26;
    const fwPts: Projected[] = [];
    for (let i = 0; i < fwSegs; i++) {
      const a = (i * Math.PI * 2) / fwSegs;
      fwPts.push(project({ x: St.crankX + Math.cos(a) * St.flywheelR, y: St.crankY + Math.sin(a) * St.flywheelR, z: St.flywheelZ }));
    }
    let fwDepth = 0;
    for (const p of fwPts) fwDepth += p.zCam;
    fwDepth /= fwSegs;
    prims.push({
      depth: fwDepth - 1,
      draw: (c) => {
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 3.8;
        tracePoly(c, fwPts);
        c.stroke();
        c.strokeStyle = PALETTE.fillMid;
        c.lineWidth = 1.4;
        tracePoly(c, fwPts);
        c.stroke();
      },
    });
    for (let i = 0; i < 6; i++) {
      const a = theta1 + (i * Math.PI) / 3;
      pushLine3D(
        prims,
        project,
        { x: St.crankX, y: St.crankY, z: St.flywheelZ },
        { x: St.crankX + Math.cos(a) * St.flywheelR, y: St.crankY + Math.sin(a) * St.flywheelR, z: St.flywheelZ },
        PALETTE.inkMuted,
        1.8,
        undefined,
        -0.5,
      );
    }

    // Horizontal finned Heat Exchange Cylinder (X-axis barrel)
    pushCylinderX(prims, project, St.dispCylX0, St.dispCylX0 + 48, St.crankY, 0, St.dispCylR, 18, 0, 1.3, 198, 224);
    for (let i = 0; i < 7; i++) {
      const fx = St.dispCylX0 + 54 + i * 9;
      pushCylinderX(prims, project, fx, fx + 2.4, St.crankY, 0, St.dispCylR + 8, 16, 0, 0.95, 214, 246);
    }

    // True 90° out-of-phase kinematics!
    const crankPin: Vec3 = {
      x: St.crankX + Math.cos(theta1) * St.crankR,
      y: St.crankY + Math.sin(theta1) * St.crankR,
      z: 0,
    };
    // Displacer moves purely horizontally along X (phase 0°)
    const dispX = -90 + Math.cos(theta1) * St.crankR;
    // Power piston moves purely vertically along Y (phase 90° lag!)
    const powY = St.crankY + Math.sin(theta1) * St.crankR - Math.sqrt(Math.max(10, St.powRodL * St.powRodL - Math.pow(Math.cos(theta1) * St.crankR, 2)));

    // Crank arm + Displacer rod + Power connecting rod
    pushLine3D(prims, project, { x: St.crankX, y: St.crankY, z: 0 }, crankPin, PALETTE.ink, 3.2, undefined, -2);
    pushLine3D(prims, project, crankPin, { x: dispX, y: St.crankY, z: 0 }, PALETTE.ink, 2.2, undefined, -2);
    pushLine3D(prims, project, crankPin, { x: St.crankX, y: powY, z: 0 }, COPPER_INK, 2.6, undefined, -2);

    // Moving Copper Displacer marker inside finned barrel
    const dispPt = project({ x: dispX, y: St.crankY, z: 0 });
    prims.push({
      depth: dispPt.zCam - 10,
      draw: (c) => {
        c.fillStyle = "rgba(180, 83, 9, 0.35)";
        c.strokeStyle = COPPER_INK;
        c.lineWidth = 1.8;
        c.fillRect(dispPt.x - 18 * dispPt.scale, dispPt.y - 16 * dispPt.scale, 36 * dispPt.scale, 32 * dispPt.scale);
        c.strokeRect(dispPt.x - 18 * dispPt.scale, dispPt.y - 16 * dispPt.scale, 36 * dispPt.scale, 32 * dispPt.scale);
      },
    });

    // Vertical Power Cylinder wireframe & Moving Power Piston
    pushLine3D(prims, project, { x: St.crankX - St.powCylR, y: St.powCylY0, z: 14 }, { x: St.crankX - St.powCylR, y: St.powCylY1, z: 14 }, PALETTE.inkMuted, 1.2);
    pushLine3D(prims, project, { x: St.crankX + St.powCylR, y: St.powCylY0, z: 14 }, { x: St.crankX + St.powCylR, y: St.powCylY1, z: 14 }, PALETTE.inkMuted, 1.2);
    pushLine3D(prims, project, { x: St.crankX - St.powCylR, y: St.powCylY0, z: -14 }, { x: St.crankX - St.powCylR, y: St.powCylY1, z: -14 }, PALETTE.inkMuted, 1.1);
    pushLine3D(prims, project, { x: St.crankX + St.powCylR, y: St.powCylY0, z: -14 }, { x: St.crankX + St.powCylR, y: St.powCylY1, z: -14 }, PALETTE.inkMuted, 1.1);

    const powPt = project({ x: St.crankX, y: powY, z: 0 });
    prims.push({
      depth: powPt.zCam - 8,
      draw: (c) => {
        c.fillStyle = PALETTE.fillDark;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.6;
        c.fillRect(powPt.x - 15 * powPt.scale, powPt.y - 8 * powPt.scale, 30 * powPt.scale, 16 * powPt.scale);
        c.strokeRect(powPt.x - 15 * powPt.scale, powPt.y - 8 * powPt.scale, 30 * powPt.scale, 16 * powPt.scale);
      },
    });

    // Air transfer duct linking cold end of barrel to vertical power cylinder
    pushLine3D(prims, project, { x: St.dispCylX1, y: St.crankY - 12, z: 0 }, { x: St.dispCylX1, y: St.powCylY0 + 18, z: 0 }, PALETTE.inkMuted, 2.0, [5, 3]);
    pushLine3D(prims, project, { x: St.dispCylX1, y: St.powCylY0 + 18, z: 0 }, { x: St.crankX - St.powCylR, y: St.powCylY0 + 18, z: 0 }, PALETTE.inkMuted, 2.0, [5, 3]);

    // Joint dots
    for (const pt of [{ x: St.crankX, y: St.crankY, z: 0 }, crankPin, { x: St.crankX, y: powY, z: 0 }]) {
      const jp = project(pt);
      prims.push({
        depth: jp.zCam - 18,
        draw: (c) => {
          c.fillStyle = PALETTE.paper;
          c.strokeStyle = PALETTE.ink;
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(jp.x, jp.y, 4, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        },
      });
    }

    // Labels
    const lHot = project({ x: St.dispCylX0 + 14, y: St.crankY + St.dispCylR + 18, z: 0 });
    const lCold = project({ x: St.dispCylX1 - 24, y: St.crankY + St.dispCylR + 18, z: 0 });
    prims.push(
      { depth: lHot.zCam - 120, draw: (c) => drawCalloutLabel(c, lHot.x, lHot.y, `T_H=${stirlingTh}K`, HOT_INK, "center", true, 9.5) },
      { depth: lCold.zCam - 120, draw: (c) => drawCalloutLabel(c, lCold.x, lCold.y, `T_C=${stirlingTc}K`, PALETTE.accent, "center", true, 9.5) },
    );

    prims.sort((a, b) => b.depth - a.depth);
    for (const p of prims) p.draw(ctx);

    drawAxisTriad(ctx, cam, h);

    // Live inset P–V Loop with moving operating dot (top-right corner)
    const pvW = Math.min(188, w * 0.3);
    const pvH = 128;
    drawStirlingPVInset(ctx, w - pvW - 12, 12, pvW, pvH, phys, theta1, en);

    updateTelemetryAndReadout();
  };

  const drawWinch3D = (w: number, h: number): void => {
    const W = WINCH_PARAMS;
    const center: Vec3 = { x: 40, y: -12, z: 0 };
    const { project } = createProjector(cam, w, h, center);
    const prims: RenderPrimitive[] = [];

    drawPaperBackground(ctx, w, h, 0.25);
    pushFloorGrid3D(prims, project, -118, -190, 270, -120, 120, 44);

    // Centerline
    pushLine3D(
      prims,
      project,
      { x: W.xCap - 24, y: 0, z: 0 },
      { x: W.xMotorR + 24, y: 0, z: 0 },
      PALETTE.centerline,
      1.05,
      [12, 4, 2, 4],
      180,
    );

    // Coaxial rotating shaft + shoulder + spacer + retaining cap
    pushCylinderX(prims, project, W.xShaftL, W.xMotorL, 0, 0, 6.2, 12, theta1, 1.4, 212, 246, true);
    pushCylinderX(prims, project, W.xDrumL - 14, W.xDrumL, 0, 0, 10.5, 12, theta1, 1.35, 200, 240);
    pushCylinderX(prims, project, W.xSpacerL, W.xSpacerR, 0, 0, 10.0, 12, theta1, 1.25, 198, 238);
    pushCylinderX(prims, project, W.xCap - 6, W.xCap + 2, 0, 0, 22, 16, 0, 1.35, 210, 246);

    // Twin 6003-Z bearings
    pushBearingBox3D(prims, project, W.xBL, 0, 0, 8.5);
    pushBearingBox3D(prims, project, W.xBR, 0, 0, 8.5);

    // Flanged Winch Drum (Ø100 barrel + Ø140 flanges)
    pushCylinderX(prims, project, W.xDrumL, W.xDrumL + 9, 0, 0, W.rFlange, 24, theta1, 1.5, 208, 248);
    pushCylinderX(prims, project, W.xDrumL + 9, W.xDrumR - 9, 0, 0, W.rDrum, 24, theta1, 1.5, 220, 250, true);
    pushCylinderX(prims, project, W.xDrumR - 9, W.xDrumR, 0, 0, W.rFlange, 24, theta1, 1.5, 208, 248);

    // Coupling & Motor cylinder
    pushCylinderX(prims, project, W.xCoupling - 8, W.xCoupling - 2, 0, 0, 15, 16, theta1, 1.35, 200, 240);
    pushCylinderX(prims, project, W.xCoupling + 2, W.xCoupling + 8, 0, 0, 15, 16, theta1, 1.35, 200, 240);
    pushCylinderX(prims, project, W.xMotorL, W.xMotorR, 0, 0, 24, 20, 0, 1.45, 224, 250);
    const mPt = project({ x: (W.xMotorL + W.xMotorR) * 0.5, y: 0, z: 0 });
    prims.push({
      depth: mPt.zCam - 110,
      draw: (c) => {
        c.save();
        c.font = "700 14px ui-monospace, Consolas, monospace";
        c.fillStyle = PALETTE.ink;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("M", mPt.x, mPt.y + 0.5);
        c.restore();
      },
    });

    // Helical wire rope coils rotating around the drum barrel
    const turns = 7;
    const xStart = W.xDrumL + 16;
    const xEnd = W.xDrumR - 16;
    const coilSegs = turns * 16;
    let prevPt: Vec3 | null = null;
    for (let i = 0; i <= coilSegs; i++) {
      const t = i / coilSegs;
      const a = theta1 + t * turns * Math.PI * 2;
      const cur: Vec3 = {
        x: xStart + t * (xEnd - xStart),
        y: Math.cos(a) * (W.rDrum + 2.2),
        z: Math.sin(a) * (W.rDrum + 2.2),
      };
      if (prevPt) {
        pushLine3D(prims, project, prevPt, cur, PALETTE.accent, 1.45, undefined, -1.6);
      }
      prevPt = cur;
    }

    // Hanging wire rope tangent off drum front + reciprocating load block Q
    const bob = Math.sin(theta1 * 0.65) * 18;
    const xRope = 0;
    const zRope = W.rDrum + 2.2;
    const yBlockTop = -72 - bob;
    pushLine3D(prims, project, { x: xRope, y: 0, z: zRope }, { x: xRope, y: yBlockTop, z: zRope }, PALETTE.ink, 2.0, undefined, -2);

    // 3D Load Block Q
    const hw = 18;
    const hh = 14;
    const hd = 14;
    const yc = yBlockTop - hh;
    const b0 = project({ x: xRope - hw, y: yc - hh, z: zRope - hd });
    const b1 = project({ x: xRope + hw, y: yc - hh, z: zRope - hd });
    const b2 = project({ x: xRope + hw, y: yc + hh, z: zRope - hd });
    const b3 = project({ x: xRope - hw, y: yc + hh, z: zRope - hd });
    const f0 = project({ x: xRope - hw, y: yc - hh, z: zRope + hd });
    const f1 = project({ x: xRope + hw, y: yc - hh, z: zRope + hd });
    const f2 = project({ x: xRope + hw, y: yc + hh, z: zRope + hd });
    const f3 = project({ x: xRope - hw, y: yc + hh, z: zRope + hd });
    prims.push({
      depth: (b0.zCam + b1.zCam + b2.zCam + b3.zCam) * 0.25 - 2,
      draw: (c) => {
        c.fillStyle = PALETTE.fillLight;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.5;
        tracePoly(c, [b0, b1, b2, b3]);
        c.fill();
        c.stroke();
      },
    });
    prims.push({
      depth: (f0.zCam + f1.zCam + f2.zCam + f3.zCam) * 0.25 - 4,
      draw: (c) => {
        c.fillStyle = PALETTE.fillMid;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.6;
        tracePoly(c, [f0, f1, f2, f3]);
        c.fill();
        c.stroke();
      },
    });
    for (const [a, b] of [
      [b0, f0],
      [b1, f1],
      [b2, f2],
      [b3, f3],
    ] as const) {
      prims.push({
        depth: (a.zCam + b.zCam) * 0.5 - 3,
        draw: (c) => {
          c.strokeStyle = PALETTE.ink;
          c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        },
      });
    }
    const qPt = project({ x: xRope, y: yc, z: zRope + hd + 2 });
    prims.push({
      depth: qPt.zCam - 125,
      draw: (c) => drawCalloutLabel(c, qPt.x, qPt.y, `Q = ${winchLoadN} N`, PALETTE.accent, "center", true, 10),
    });

    pushRotationArrow3D(prims, project, W.xCoupling - 24, 0, 0, 20, theta1, true, "ω");

    prims.sort((a, b) => b.depth - a.depth);
    for (const p of prims) p.draw(ctx);

    drawAxisTriad(ctx, cam, h);
    updateTelemetryAndReadout();
  };

  const drawGearbox3D = (w: number, h: number): void => {
    const G = GEARBOX_PARAMS;
    const center: Vec3 = { x: -24, y: -G.aw * 0.56, z: 0 };
    const { project } = createProjector(cam, w, h, center);
    const prims: RenderPrimitive[] = [];

    drawPaperBackground(ctx, w, h, 0.25);
    pushFloorGrid3D(prims, project, -G.aw - 102, -250, 200, -140, 140, 45);

    const theta2 = -theta1 / u1;
    const theta3 = -theta2 / u2;

    pushLine3D(
      prims,
      project,
      { x: G.xMotorStart - 16, y: 0, z: 0 },
      { x: G.xOutEnd + 22, y: 0, z: 0 },
      PALETTE.centerline,
      1.05,
      [12, 4, 2, 4],
      180,
    );
    pushLine3D(
      prims,
      project,
      { x: G.xB1 - 24, y: -G.aw, z: 0 },
      { x: G.xB3b + 24, y: -G.aw, z: 0 },
      PALETTE.centerline,
      1.05,
      [12, 4, 2, 4],
      180,
    );

    // 3D Motor cylinder
    pushCylinderX(prims, project, G.xMotorStart, G.xMotorEnd, 0, 0, 24.5, 20, 0, 1.45, 224, 250);
    for (let i = 0; i < 6; i++) {
      const rx = G.xMotorStart + 6 + (i * (G.xMotorEnd - G.xMotorStart - 12)) / 5;
      pushLine3D(prims, project, { x: rx, y: 24.5, z: 0 }, { x: rx, y: 27, z: 0 }, PALETTE.ink, 1);
    }
    const mPt = project({ x: (G.xMotorStart + G.xMotorEnd) * 0.5, y: 0, z: 0 });
    prims.push({
      depth: mPt.zCam - 110,
      draw: (c) => {
        c.save();
        c.font = "700 15px ui-monospace, Consolas, monospace";
        c.fillStyle = PALETTE.ink;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("M", mPt.x, mPt.y + 0.5);
        c.restore();
      },
    });

    // Coupling flanges
    pushCylinderX(prims, project, G.xCoupling - 9, G.xCoupling - 2, 0, 0, 16, 16, theta1, 1.35, 200, 240);
    pushCylinderX(prims, project, G.xCoupling + 2, G.xCoupling + 9, 0, 0, 16, 16, theta1, 1.35, 200, 240);

    // 3 Rotating coaxial shafts
    pushCylinderX(prims, project, G.xMotorEnd, G.xB2 + 8, 0, 0, 5.2, 12, theta1, 1.45, 214, 248, true);
    pushCylinderX(prims, project, G.xB1 - 10, G.xB3b + 10, -G.aw, 0, 5.8, 12, theta2, 1.45, 208, 244, true);
    pushCylinderX(prims, project, G.xB3a - 8, G.xOutEnd, 0, 0, 6.8, 12, theta3, 1.55, 216, 250, true);

    // 6 3D Bearing races
    pushBearingBox3D(prims, project, G.xB1, 0, 0, 5.2);
    pushBearingBox3D(prims, project, G.xB2, 0, 0, 5.2);
    pushBearingBox3D(prims, project, G.xB1, -G.aw, 0, 5.8);
    pushBearingBox3D(prims, project, G.xB3b, -G.aw, 0, 5.8);
    pushBearingBox3D(prims, project, G.xB3a, 0, 0, 6.8);
    pushBearingBox3D(prims, project, G.xB3b, 0, 0, 6.8);

    // 4 Counter-rotating helical pitch-cylinder gears
    pushGearX(prims, project, G.xStage1, 0, 0, G.faceW, G.r1, G.z1, theta1, 1, `z₁=${G.z1}`, true);
    pushGearX(prims, project, G.xStage1, -G.aw, 0, G.faceW, G.r2, G.z2, theta2, -1, `z₂=${G.z2}`, false);
    pushGearX(prims, project, G.xStage2, -G.aw, 0, G.faceW, G.r3, G.z3, theta2, 1, `z₃=${G.z3}`, false);
    pushGearX(prims, project, G.xStage2, 0, 0, G.faceW, G.r4, G.z4, theta3, -1, `z₄=${G.z4}`, true);

    // Mesh pitch dots
    for (const pt of [
      { x: G.xStage1, y: -G.r1, z: 0 },
      { x: G.xStage2, y: -G.aw + G.r3, z: 0 },
    ]) {
      const p = project(pt);
      prims.push({
        depth: p.zCam - 30,
        draw: (c) => {
          c.save();
          c.fillStyle = PALETTE.paper;
          c.strokeStyle = PALETTE.accent;
          c.lineWidth = 1.8;
          c.beginPath();
          c.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.restore();
        },
      });
    }

    const lblI = project({ x: G.xCoupling + 24, y: -26, z: 0 });
    const lblII = project({ x: (G.xStage1 + G.xStage2) * 0.5, y: -G.aw - 34, z: 0 });
    const lblIII = project({ x: G.xOutEnd - 22, y: -26, z: 0 });
    prims.push(
      { depth: lblI.zCam - 130, draw: (c) => drawCalloutLabel(c, lblI.x, lblI.y, "I", PALETTE.ink) },
      { depth: lblII.zCam - 130, draw: (c) => drawCalloutLabel(c, lblII.x, lblII.y, "II", PALETTE.ink) },
      { depth: lblIII.zCam - 130, draw: (c) => drawCalloutLabel(c, lblIII.x, lblIII.y, "III", PALETTE.ink) },
    );

    pushRotationArrow3D(prims, project, G.xCoupling + 28, 0, 0, 20, theta1, true, "ω₁");
    pushRotationArrow3D(prims, project, 2, -G.aw, 0, 20, -theta2, false, "ω₂");
    pushRotationArrow3D(prims, project, G.xOutEnd - 24, 0, 0, 22, theta3, true, "ω₃");

    pushDimensionAw3D(prims, project, G.xB3b + 30, 0, -G.aw);

    prims.sort((a, b) => b.depth - a.depth);
    for (const p of prims) p.draw(ctx);

    drawAxisTriad(ctx, cam, h);
    updateTelemetryAndReadout();
  };

  const drawGeneric3D = (w: number, h: number): void => {
    const { project } = createProjector(cam, w, h, { x: 40, y: 0, z: 0 });
    const prims: RenderPrimitive[] = [];
    drawPaperBackground(ctx, w, h, 0.25);
    pushFloorGrid3D(prims, project, -80, -140, 260, -120, 120, 40);

    const r = 46;
    const l = 152;
    const crankPin: Vec3 = { x: Math.cos(theta1) * r, y: Math.sin(theta1) * r, z: 0 };
    const sliderX = crankPin.x + Math.sqrt(Math.max(100, l * l - crankPin.y * crankPin.y));
    const sliderPos: Vec3 = { x: sliderX, y: 0, z: 0 };

    pushLine3D(prims, project, { x: -70, y: 0, z: 0 }, { x: 245, y: 0, z: 0 }, PALETTE.centerline, 1.05, [12, 4, 2, 4], 150);
    pushLine3D(prims, project, { x: 80, y: -19, z: 0 }, { x: 235, y: -19, z: 0 }, PALETTE.inkMuted, 1.4);
    pushLine3D(prims, project, { x: 80, y: 19, z: 0 }, { x: 235, y: 19, z: 0 }, PALETTE.inkMuted, 1.4);
    pushLine3D(prims, project, { x: 0, y: 0, z: 0 }, crankPin, PALETTE.ink, 3.4);
    pushLine3D(prims, project, crankPin, sliderPos, PALETTE.ink, 3.0);

    const sx = sliderPos.x;
    const hw = 18;
    const hh = 13;
    const hd = 12;
    const c0 = project({ x: sx - hw, y: -hh, z: -hd });
    const c1 = project({ x: sx + hw, y: -hh, z: -hd });
    const c2 = project({ x: sx + hw, y: hh, z: -hd });
    const c3 = project({ x: sx - hw, y: hh, z: -hd });
    const f0 = project({ x: sx - hw, y: -hh, z: hd });
    const f1 = project({ x: sx + hw, y: -hh, z: hd });
    const f2 = project({ x: sx + hw, y: hh, z: hd });
    const f3 = project({ x: sx - hw, y: hh, z: hd });
    prims.push({
      depth: (c0.zCam + c1.zCam + c2.zCam + c3.zCam) * 0.25 - 2,
      draw: (c) => {
        c.fillStyle = PALETTE.fillLight;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.6;
        tracePoly(c, [c0, c1, c2, c3]);
        c.fill();
        c.stroke();
      },
    });
    prims.push({
      depth: (f0.zCam + f1.zCam + f2.zCam + f3.zCam) * 0.25 - 4,
      draw: (c) => {
        c.fillStyle = PALETTE.fillMid;
        c.strokeStyle = PALETTE.ink;
        c.lineWidth = 1.6;
        tracePoly(c, [f0, f1, f2, f3]);
        c.fill();
        c.stroke();
      },
    });
    for (const [a, b] of [
      [c0, f0],
      [c1, f1],
      [c2, f2],
      [c3, f3],
    ] as const) {
      prims.push({
        depth: (a.zCam + b.zCam) * 0.5 - 3,
        draw: (c) => {
          c.strokeStyle = PALETTE.ink;
          c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        },
      });
    }

    for (const pt of [{ x: 0, y: 0, z: 0 }, crankPin, sliderPos]) {
      const jp = project(pt);
      prims.push({
        depth: jp.zCam - 18,
        draw: (c) => {
          c.fillStyle = PALETTE.paper;
          c.strokeStyle = PALETTE.ink;
          c.lineWidth = 1.8;
          c.beginPath();
          c.arc(jp.x, jp.y, 4.8, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        },
      });
    }

    prims.sort((a, b) => b.depth - a.depth);
    for (const p of prims) p.draw(ctx);

    drawAxisTriad(ctx, cam, h);
    updateTelemetryAndReadout();
  };

  const stopLoop = (): void => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const frame3D = (now: number): void => {
    if (disposed || mode !== "3d") {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    const ease = 1 - Math.exp(-9 * dt);
    cam.yaw += (cam.targetYaw - cam.yaw) * ease;
    cam.pitch += (cam.targetPitch - cam.pitch) * ease;
    cam.dist += (cam.targetDist - cam.dist) * ease;

    if (running) {
      if (slug === "steam-engine-p0003") {
        const sp = computeSteamPhysics(steamPBar, steamNotch);
        theta1 += dt * 3.2 * (sp.rpmSigned / 271);
      } else if (slug === "stirling-engine-p0006") {
        const st = computeStirlingPhysics(stirlingTh, stirlingTc);
        theta1 += dt * 3.0 * Math.max(0.25, st.rpm / 640);
      } else {
        const speedScale =
          slug === "hop-giam-toc-2-cap"
            ? Math.max(0.4, rpm1 / 1450)
            : slug === "tang-toi-keo-de3"
              ? Math.max(0.35, winchRpm / 60)
              : 1;
        theta1 += dt * 2.4 * speedScale;
      }
    }

    const size = prepareCanvas();
    if (size) {
      const { w, h } = size;
      if (slug === "hop-giam-toc-2-cap") drawGearbox3D(w, h);
      else if (slug === "tang-toi-keo-de3") drawWinch3D(w, h);
      else if (slug === "steam-engine-p0003") drawSteam3D(w, h);
      else if (slug === "stirling-engine-p0006") drawStirling3D(w, h);
      else if (drawNewMachine2D(ctx, slug, w, h, theta1)) updateTelemetryAndReadout();
      else drawGeneric3D(w, h);
    }

    rafId = requestAnimationFrame(frame3D);
  };

  const startLoop3D = (): void => {
    if (rafId || disposed) return;
    lastT = performance.now();
    rafId = requestAnimationFrame(frame3D);
  };

  const syncCamButtons = (activePreset: CameraPreset | null): void => {
    for (const btn of camBtns) {
      const active = activePreset !== null && btn.dataset.rvKinCam === activePreset;
      btn.classList.toggle("rv-pill--accent", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  };

  const syncPresetButtons = (): void => {
    const key = `${powerKw}:${rpm1}`;
    for (const btn of presetBtns) {
      const active = btn.dataset.rvKinPreset === key;
      btn.classList.toggle("rv-pill--accent", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  };

  const isSingleView2dOnly = SINGLE_VIEW_2D_ONLY_SLUGS.has(slug);
  const syncModeUI = (): void => {
    for (const btn of modeBtns) {
      const active = btn.dataset.rvKinMode === mode;
      btn.classList.toggle("rv-pill--accent", active);
      btn.setAttribute("aria-pressed", String(active));
    }
    if (camGroup) camGroup.style.display = !isSingleView2dOnly && mode === "3d" ? "inline-flex" : "none";
    if (playBtn) playBtn.style.display = !isSingleView2dOnly && mode === "3d" ? "inline-flex" : "none";
    canvas.style.cursor = !isSingleView2dOnly && mode === "3d" ? "grab" : "default";
    if (hintEl) {
      hintEl.textContent = isSingleView2dOnly
        ? en
          ? "Static 2D TCVN 15 schematic · 2D-Only single-view exam"
          : "Sơ đồ tĩnh 2D TCVN 15 · Đề thi 1 hình chiếu (Chỉ 2D)"
        : mode === "2d"
          ? en
            ? 'Static 2D TCVN 15 schematic · Switch to "3D Motion" to orbit'
            : 'Sơ đồ tĩnh 2D TCVN 15 · Chọn "Chuyển động 3D" để xoay'
          : en
            ? "Drag to orbit 3D · Scroll to zoom"
            : "Kéo để xoay 3D · Cuộn để thu phóng";
    }
  };

  const setMode = (next: ViewMode): void => {
    if (isSingleView2dOnly && next === "3d") return;
    if (mode === next) return;
    mode = next;
    syncModeUI();
    if (mode === "2d") {
      stopLoop();
      renderStatic2D();
    } else {
      startLoop3D();
    }
  };

  const applyCameraPreset = (key: CameraPreset): void => {
    if (isSingleView2dOnly) return;
    const p = CAMERA_PRESETS[key];
    cam.targetYaw = p.yaw;
    cam.targetPitch = p.pitch;
    cam.targetDist = p.dist;
    syncCamButtons(key);
    if (mode !== "3d") {
      cam.yaw = p.yaw;
      cam.pitch = p.pitch;
      cam.dist = p.dist;
      setMode("3d");
    }
  };

  const syncInputs = (): void => {
    powerKw = Number(kwInput?.value ?? 7) || 7;
    rpm1 = Number(rpmInput?.value ?? 1450) || 1450;
    winchLoadN = Number(loadInput?.value ?? WINCH_PARAMS.defaultLoadN) || WINCH_PARAMS.defaultLoadN;
    winchRpm = Number(winchRpmInput?.value ?? WINCH_PARAMS.defaultRpm) || WINCH_PARAMS.defaultRpm;
    steamPBar = Number(steamPInput?.value ?? STEAM_PARAMS.defaultPressureBar) || STEAM_PARAMS.defaultPressureBar;
    steamNotch = Number(steamNotchInput?.value ?? STEAM_PARAMS.defaultNotch);
    if (!Number.isFinite(steamNotch)) steamNotch = STEAM_PARAMS.defaultNotch;
    stirlingTh = Number(stirlingThInput?.value ?? STIRLING_PARAMS.defaultHotK) || STIRLING_PARAMS.defaultHotK;
    stirlingTc = Number(stirlingTcInput?.value ?? STIRLING_PARAMS.defaultColdK) || STIRLING_PARAMS.defaultColdK;
    if (kwVal) kwVal.textContent = `${powerKw} kW`;
    if (rpmVal) rpmVal.textContent = `${rpm1} rpm`;
    if (loadVal) loadVal.textContent = `${winchLoadN} N`;
    if (winchRpmVal) winchRpmVal.textContent = `${winchRpm} rpm`;
    if (steamPVal) steamPVal.textContent = `${steamPBar.toFixed(1)} bar`;
    if (steamNotchVal) {
      steamNotchVal.textContent =
        steamNotch > 0 ? `FWD +${steamNotch}%` : steamNotch < 0 ? `REV ${steamNotch}%` : "NEUTRAL 0%";
    }
    if (stirlingThVal) stirlingThVal.textContent = `${stirlingTh} K`;
    if (stirlingTcVal) stirlingTcVal.textContent = `${stirlingTc} K`;
    syncPresetButtons();
    if (mode === "2d") renderStatic2D();
    else updateTelemetryAndReadout();
  };

  const onModeClick = (ev: Event): void => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const next = btn?.dataset.rvKinMode as ViewMode | undefined;
    if (next === "2d" || next === "3d") setMode(next);
  };

  const onPresetClick = (ev: Event): void => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const raw = btn?.dataset.rvKinPreset;
    if (!raw) return;
    const [kwStr, rpmStr] = raw.split(":");
    const nextKw = Number(kwStr);
    const nextRpm = Number(rpmStr);
    if (!Number.isFinite(nextKw) || !Number.isFinite(nextRpm)) return;
    if (kwInput) kwInput.value = String(nextKw);
    if (rpmInput) rpmInput.value = String(nextRpm);
    powerKw = nextKw;
    rpm1 = nextRpm;
    if (kwVal) kwVal.textContent = `${powerKw} kW`;
    if (rpmVal) rpmVal.textContent = `${rpm1} rpm`;
    syncPresetButtons();
    if (mode === "2d") renderStatic2D();
    else updateTelemetryAndReadout();
  };

  const onCamClick = (ev: Event): void => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const key = btn?.dataset.rvKinCam as CameraPreset | undefined;
    if (!key || !(key in CAMERA_PRESETS)) return;
    applyCameraPreset(key);
  };

  const onPlayToggle = (): void => {
    running = !running;
    if (playBtn) {
      playBtn.textContent = running
        ? en
          ? "❚❚ Pause"
          : "❚❚ Dừng"
        : en
          ? "▶ Play"
          : "▶ Chạy";
    }
  };

  const onPointerDown = (ev: PointerEvent): void => {
    if (mode !== "3d") return;
    dragging = true;
    dragStartX = ev.clientX;
    dragStartY = ev.clientY;
    dragStartYaw = cam.targetYaw;
    dragStartPitch = cam.targetPitch;
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture?.(ev.pointerId);
  };

  const onPointerMove = (ev: PointerEvent): void => {
    if (!dragging || mode !== "3d") return;
    const dx = ev.clientX - dragStartX;
    const dy = ev.clientY - dragStartY;
    cam.targetYaw = dragStartYaw + dx * 0.0085;
    cam.targetPitch = Math.max(-1.45, Math.min(1.48, dragStartPitch + dy * 0.0075));
    syncCamButtons(null);
  };

  const onPointerUp = (ev: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = mode === "3d" ? "grab" : "default";
    canvas.releasePointerCapture?.(ev.pointerId);
  };

  const onWheel = (ev: WheelEvent): void => {
    if (mode !== "3d") return;
    ev.preventDefault();
    cam.targetDist = Math.max(260, Math.min(900, cam.targetDist + ev.deltaY * 0.45));
  };

  const onResize = (): void => {
    if (mode === "2d" && !disposed) renderStatic2D();
  };

  for (const btn of modeBtns) btn.addEventListener("click", onModeClick);
  for (const btn of camBtns) btn.addEventListener("click", onCamClick);
  for (const btn of presetBtns) btn.addEventListener("click", onPresetClick);
  playBtn?.addEventListener("click", onPlayToggle);
  kwInput?.addEventListener("input", syncInputs);
  rpmInput?.addEventListener("input", syncInputs);
  loadInput?.addEventListener("input", syncInputs);
  winchRpmInput?.addEventListener("input", syncInputs);
  steamPInput?.addEventListener("input", syncInputs);
  steamNotchInput?.addEventListener("input", syncInputs);
  stirlingThInput?.addEventListener("input", syncInputs);
  stirlingTcInput?.addEventListener("input", syncInputs);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("resize", onResize);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      if (mode === "2d") renderStatic2D();
    });
    resizeObserver.observe(canvas);
  }

  syncModeUI();
  syncCamButtons("iso");
  syncInputs(); // Also triggers initial pure static 2D render!

  return {
    dispose: () => {
      disposed = true;
      stopLoop();
      resizeObserver?.disconnect();
      resizeObserver = null;
      for (const btn of modeBtns) btn.removeEventListener("click", onModeClick);
      for (const btn of camBtns) btn.removeEventListener("click", onCamClick);
      for (const btn of presetBtns) btn.removeEventListener("click", onPresetClick);
      playBtn?.removeEventListener("click", onPlayToggle);
      kwInput?.removeEventListener("input", syncInputs);
      rpmInput?.removeEventListener("input", syncInputs);
      loadInput?.removeEventListener("input", syncInputs);
      winchRpmInput?.removeEventListener("input", syncInputs);
      steamPInput?.removeEventListener("input", syncInputs);
      steamNotchInput?.removeEventListener("input", syncInputs);
      stirlingThInput?.removeEventListener("input", syncInputs);
      stirlingTcInput?.removeEventListener("input", syncInputs);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
    },
  };
}
