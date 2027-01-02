import type { MachineProfile } from "../data/machines";
import { escapeHtml } from "./html";
import { readUiLang, type UiLang } from "./real-media";

export type CaeStudyId = "mbd" | "fea" | "modal" | "thermal" | "fatigue" | "control";
export type CaeMaterialId = "40Cr" | "C45" | "20CrMnTi";
export type CaeMeshDensity = "18k" | "64k" | "185k";

interface MaterialSpec {
  id: CaeMaterialId;
  label: string;
  yieldMPa: number;
  sigmaHlimMPa: number;
  sigmaFlimMPa: number;
  youngGPa: number;
  densityKgM3: number;
}

const MATERIALS: Readonly<Record<CaeMaterialId, MaterialSpec>> = {
  "40Cr": {
    id: "40Cr",
    label: "40Cr (780 MPa)",
    yieldMPa: 780,
    sigmaHlimMPa: 680,
    sigmaFlimMPa: 420,
    youngGPa: 210,
    densityKgM3: 7850,
  },
  C45: {
    id: "C45",
    label: "C45 (450 MPa)",
    yieldMPa: 450,
    sigmaHlimMPa: 540,
    sigmaFlimMPa: 310,
    youngGPa: 205,
    densityKgM3: 7850,
  },
  "20CrMnTi": {
    id: "20CrMnTi",
    label: "20CrMnTi (980 MPa)",
    yieldMPa: 980,
    sigmaHlimMPa: 1120,
    sigmaFlimMPa: 560,
    youngGPa: 210,
    densityKgM3: 7820,
  },
};

const MESH_NODES: Readonly<Record<CaeMeshDensity, { label: string; elements: number; gridStep: number; refineFactor: number }>> = {
  "18k": { label: "18k", elements: 18420, gridStep: 36, refineFactor: 0.96 },
  "64k": { label: "64k", elements: 64280, gridStep: 24, refineFactor: 1.0 },
  "185k": { label: "185k", elements: 185640, gridStep: 16, refineFactor: 1.045 },
};

// Gearbox baseline geometry constants (2-stage coaxial helical gearbox)
const Z1 = 18;
const Z2 = 59;
const Z3 = 19;
const Z4 = 63;
const U1 = Z2 / Z1; // ~3.278
const U2 = Z4 / Z3; // ~3.316
const U_GB = U1 * U2; // ~10.868
const U_CHAIN = 2.0;
const ETA_GB = 0.94;
const ETA_CHAIN = 0.96;
const DRUM_DIAM_M = 0.4;
const MODULE_MM = 3.0;
const ALLOWABLE_OIL_C = 85;
const AMBIENT_C = 25;

interface SolverState {
  study: CaeStudyId;
  powerKw: number;
  speedRpm: number;
  material: CaeMaterialId;
  mesh: CaeMeshDensity;
  showMesh: boolean;
  deformScale: number; // 1..200
  modeIndex: 1 | 2 | 3;
  shockLoad: boolean;
  startupRamp: boolean;
  kp: number;
  ki: number;
  kd: number;
  disturbanceStep: boolean;
  playing: boolean;
  solving: boolean;
  residualExp: number; // -2..-6
  lastSolvedAt: string | null;
}

interface ControlSample {
  t: number;
  ref: number; // rad/s
  omega: number; // rad/s
  u: number; // control current (A)
  error: number; // rad/s
}

interface ControlResult {
  samples: ControlSample[];
  tStep: number;
  tDisturb: number;
  tEnd: number;
  omegaRef: number;
  uMax: number;
  riseTimeS: number;
  overshootPct: number;
  settlingTimeS: number;
  steadyStateErrPct: number;
  inertiaJ: number;
  dampingB: number;
  kt: number;
}

const CONTROL_T_END = 2.5;
const CONTROL_DT = 0.005;
const CONTROL_T_STEP = 0.1;
const CONTROL_T_DISTURB = 1.35;

/** Real discrete second-order electromechanical plant (J·dω/dt + b·ω = K_t·u - T_load) with PID + anti-windup. */
function simulateControlLoop(s: SolverState, m: CaeMetrics): ControlResult {
  const inertiaJ = 0.06 + s.powerKw * 0.003; // reflected motor+gearbox inertia (kg·m²)
  const dampingB = 0.18; // viscous friction (N·m·s/rad)
  const kt = 1.25; // torque constant (N·m/A)
  const omegaRefTarget = (s.speedRpm * 2 * Math.PI) / 60;
  const baseLoadNm = m.torque1Nm * 0.24;
  const disturbNm = Math.max(10, m.torque1Nm * 0.55);
  const uMax = Math.max(120, m.torque1Nm * 3.8);

  const steps = Math.round(CONTROL_T_END / CONTROL_DT);
  const samples: ControlSample[] = [];
  let omega = 0;
  let integral = 0;
  let prevErr = 0;
  let dFiltered = 0;

  let t10: number | null = null;
  let t90: number | null = null;
  let maxOmega = 0;
  let lastOutsideSettle = CONTROL_T_STEP;

  for (let k = 0; k <= steps; k++) {
    const t = k * CONTROL_DT;
    const ref = t >= CONTROL_T_STEP ? omegaRefTarget : 0;
    const err = ref - omega;

    const rawDeriv = k === 0 ? 0 : (err - prevErr) / CONTROL_DT;
    // Low-pass filter on derivative to avoid step kick spikes
    dFiltered = dFiltered * 0.72 + rawDeriv * 0.28;
    const candIntegral = integral + err * CONTROL_DT;
    const uRaw = s.kp * err + s.ki * candIntegral + s.kd * dFiltered;
    const u = Math.max(-uMax, Math.min(uMax, uRaw));
    // Conditional anti-windup
    if ((u === uRaw) || Math.sign(err) !== Math.sign(uRaw)) {
      integral = candIntegral;
    }

    const tLoad = t >= CONTROL_T_STEP ? baseLoadNm + (s.disturbanceStep && t >= CONTROL_T_DISTURB ? disturbNm : 0) : 0;
    const dOmega = (kt * u - dampingB * omega - tLoad) / inertiaJ;
    omega = Math.max(0, omega + dOmega * CONTROL_DT);

    samples.push({ t, ref, omega, u, error: err });
    prevErr = err;

    if (t >= CONTROL_T_STEP && omegaRefTarget > 0) {
      if (t10 === null && omega >= 0.1 * omegaRefTarget) t10 = t;
      if (t90 === null && omega >= 0.9 * omegaRefTarget) t90 = t;
      if (omega > maxOmega) maxOmega = omega;
      if (Math.abs(omega - omegaRefTarget) > 0.02 * omegaRefTarget) {
        lastOutsideSettle = t;
      }
    }
  }

  const riseTimeS = t10 !== null && t90 !== null ? Math.max(0, t90 - t10) : CONTROL_T_END;
  const overshootPct = omegaRefTarget > 0 ? Math.max(0, ((maxOmega - omegaRefTarget) / omegaRefTarget) * 100) : 0;
  const settlingTimeS = Math.max(0, lastOutsideSettle - CONTROL_T_STEP);
  const lastOmega = samples[samples.length - 1]?.omega ?? 0;
  const steadyStateErrPct = omegaRefTarget > 0 ? (Math.abs(omegaRefTarget - lastOmega) / omegaRefTarget) * 100 : 0;

  return {
    samples,
    tStep: CONTROL_T_STEP,
    tDisturb: CONTROL_T_DISTURB,
    tEnd: CONTROL_T_END,
    omegaRef: omegaRefTarget,
    uMax,
    riseTimeS,
    overshootPct,
    settlingTimeS,
    steadyStateErrPct,
    inertiaJ,
    dampingB,
    kt,
  };
}

export interface CaeMetrics {
  powerKw: number;
  speedRpm: number;
  n2Rpm: number;
  n3Rpm: number;
  nDrumRpm: number;
  torque1Nm: number;
  torque2Nm: number;
  torque3Nm: number;
  chainTensionKn: number;
  beltSpeedMs: number;
  tangentialForceN: number;
  sigmaVMMaxMPa: number;
  sigmaHMPa: number;
  sigmaFMPa: number;
  sfYield: number;
  sfH: number;
  sfF: number;
  deflectionMaxMm: number;
  deflectionAllowMm: number;
  f1Hz: number;
  f2Hz: number;
  f3Hz: number;
  fzMeshHz: number;
  resonanceSafe: boolean;
  powerLossW: number;
  oilTempC: number;
  bearingTempC: number;
  l10hHours: number;
  verdict: "pass" | "warn" | "fail";
}

function computeMetrics(s: SolverState): CaeMetrics {
  const mat = MATERIALS[s.material];
  const meshMeta = MESH_NODES[s.mesh];
  const pW = s.powerKw * 1000;
  const n1 = s.speedRpm;
  const n2 = n1 / U1;
  const n3 = n1 / U_GB;
  const nDrum = n3 / U_CHAIN;

  const torque1Nm = (9550 * s.powerKw) / Math.max(1, n1);
  const torque2Nm = torque1Nm * U1 * 0.97;
  const torque3Nm = torque1Nm * U_GB * ETA_GB;

  const d1Mm = Z1 * MODULE_MM;
  const tangentialForceN = (2000 * torque1Nm) / d1Mm;
  const rSprocketM = 0.11;
  const chainTensionKn = (torque3Nm / rSprocketM) / 1000;
  const beltSpeedMs = (Math.PI * DRUM_DIAM_M * nDrum) / 60;

  // FEA Von Mises stress (tooth root + shaft keyway peak)
  const rawSigmaF = (tangentialForceN / (MODULE_MM * 42)) * 2.65 * 1.18;
  const shaftShear = (16 * torque3Nm * 1000) / (Math.PI * Math.pow(52, 3));
  const shaftBend = (32 * (torque3Nm * 0.34 * 1000)) / (Math.PI * Math.pow(52, 3));
  const keywayPeak = Math.sqrt(shaftBend * shaftBend + 3 * shaftShear * shaftShear) * 2.05;
  const sigmaVMMaxMPa = Math.max(rawSigmaF * 1.92, keywayPeak * 1.35) * meshMeta.refineFactor;

  // ISO 6336 contact & bending
  const sigmaHMPa = 290 * Math.sqrt(Math.max(0.1, tangentialForceN / 2600));
  const sigmaFMPa = rawSigmaF * 1.32 * meshMeta.refineFactor;

  const sfYield = mat.yieldMPa / Math.max(1, sigmaVMMaxMPa);
  const sfH = mat.sigmaHlimMPa / Math.max(1, sigmaHMPa);
  const sfF = mat.sigmaFlimMPa / Math.max(1, sigmaFMPa);

  // Shaft bending deflection (Output shaft equivalent span L = 245 mm, d = 52 mm)
  const youngMPa = mat.youngGPa * 1000;
  const I = (Math.PI * Math.pow(52, 4)) / 64;
  const radialLoadN = (2000 * torque3Nm) / (Z4 * MODULE_MM);
  const deflectionMaxMm = ((radialLoadN * Math.pow(245, 3)) / (48 * youngMPa * I)) * 1.15;
  const deflectionAllowMm = 0.03 * MODULE_MM; // 0.09 mm

  // Modal eigenfrequencies (Hz)
  const f1Hz = 112 * Math.sqrt(mat.youngGPa / 210);
  const f2Hz = f1Hz * 2.18;
  const f3Hz = f1Hz * 3.74;
  const fzMeshHz = (Z1 * n1) / 60;
  const resonanceSafe =
    Math.abs(fzMeshHz - f1Hz) / f1Hz > 0.14 &&
    Math.abs(fzMeshHz - f2Hz) / f2Hz > 0.12 &&
    Math.abs(fzMeshHz - f3Hz) / f3Hz > 0.12;

  // Thermal balance
  const powerLossW = pW * (1 - ETA_GB);
  const housingUA = 9.4 + (n1 / 1450) * 1.6; // W/K convective splash cooling factor
  const oilTempC = AMBIENT_C + powerLossW / housingUA;
  const bearingTempC = oilTempC + 6.5 + (s.powerKw / 22) * 5.2;

  // Bearing life L10h (ball/roller bearing 6309 on output stage)
  const cDynKn = 52.7;
  const pEqKn = Math.max(1.2, (radialLoadN / 1000) * 1.32);
  const l10hHours = Math.min(250000, (1e6 / (60 * Math.max(1, n3))) * Math.pow(cDynKn / pEqKn, 3));

  let verdict: "pass" | "warn" | "fail" = "pass";
  if (sfYield < 1.2 || oilTempC > ALLOWABLE_OIL_C || deflectionMaxMm > deflectionAllowMm * 1.25) {
    verdict = "fail";
  } else if (sfYield < 1.6 || oilTempC > ALLOWABLE_OIL_C - 10 || deflectionMaxMm > deflectionAllowMm || !resonanceSafe) {
    verdict = "warn";
  }

  return {
    powerKw: s.powerKw,
    speedRpm: n1,
    n2Rpm: n2,
    n3Rpm: n3,
    nDrumRpm: nDrum,
    torque1Nm,
    torque2Nm,
    torque3Nm,
    chainTensionKn,
    beltSpeedMs,
    tangentialForceN,
    sigmaVMMaxMPa,
    sigmaHMPa,
    sigmaFMPa,
    sfYield,
    sfH,
    sfF,
    deflectionMaxMm,
    deflectionAllowMm,
    f1Hz,
    f2Hz,
    f3Hz,
    fzMeshHz,
    resonanceSafe,
    powerLossW,
    oilTempC,
    bearingTempC,
    l10hHours,
    verdict,
  };
}

/** Ansys-style rainbow/jet colormap (0 = deep blue, 0.25 = cyan, 0.5 = green, 0.75 = yellow, 1 = red). */
function jetColor(tRaw: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, tRaw));
  const r = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 3)));
  const g = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 2)));
  const b = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 1)));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function jetCss(t: number, alpha = 1): string {
  const [r, g, b] = jetColor(t);
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

interface ProbeInfo {
  nx: number; // 0..1 inside plot
  ny: number; // 0..1 inside plot
  xMm: number;
  yMm: number;
  valueLabel: string;
  extra: string;
}

function studyLabel(id: CaeStudyId, lang: UiLang): string {
  const vi: Record<CaeStudyId, string> = {
    mbd: "MBD Hệ truyền động",
    fea: "FEA Von Mises",
    modal: "Độ võng & Modal",
    thermal: "Nhiệt & Dầu CFD",
    fatigue: "Mỏi S-N (ISO 6336)",
    control: "Điều khiển / MATLAB",
  };
  const en: Record<CaeStudyId, string> = {
    mbd: "MBD Drivetrain",
    fea: "FEA Von Mises",
    modal: "Deflection & Modal",
    thermal: "Thermal & Oil CFD",
    fatigue: "Fatigue S-N (ISO 6336)",
    control: "Control / MATLAB",
  };
  return lang === "en" ? en[id] : vi[id];
}

const EN_MACHINE_TITLES: Readonly<Record<string, string>> = {
  "hop-giam-toc-2-cap": "2-Stage Coaxial Helical Gearbox",
  "me2090-tuan44-coupling": "Ø140 Flanged Rigid Coupling (ME2090 Week 44)",
  "tang-toi-keo-de3": "Cable Winch Drum (ME2089)",
  "steam-engine-p0003": "Vertical Reversing Steam Engine (P0003)",
  "beam-engine-pump-p0004": "Beam Steam Engine & Centrifugal Pump (P0004)",
  "twin-steam-engine-p0001": "Twin Vertical Steam Engine (P0001)",
  "factory-twin-steam-p0002": "Horizontal Factory Twin Steam Engine (P0002)",
  "stirling-engine-p0005": "Vertical Glass-Dome Stirling Engine (P0005)",
  "radial-air-engine-p0007": "6-Cylinder Radial Air Engine (P0007)",
  "toggle-clamp-p0008": "Manual Toggle Clamp 0–75 mm (P0008)",
  "de2-hk241-gearbox": "Single-Stage Gearbox (ME2089 HK241)",
  "me2089-no01-bearing": "Shaft–Bearing 206–Gear Assembly (ME2089 HK242)",
  "hk251-worm-shaft": "Worm Shaft–Bearing 208/7208 Assembly (HK251)",
};

function displayMachineTitle(profile: MachineProfile, lang: UiLang): string {
  if (lang !== "en") return profile.title;
  const mapped = EN_MACHINE_TITLES[profile.slug];
  if (mapped) return mapped;
  for (let i = 0; i < profile.title.length; i++) {
    if (profile.title.charCodeAt(i) > 127) return profile.slug.replace(/-/g, " ");
  }
  return profile.title;
}

function studySub(id: CaeStudyId, lang: UiLang): string {
  const vi: Record<CaeStudyId, string> = {
    mbd: "Động học / Động lực",
    fea: "Ứng suất kết cấu",
    modal: "δ & Tần số riêng",
    thermal: "Trường °C & Dầu văng",
    fatigue: "Tuổi thọ bánh răng",
    control: "PID vòng kín",
  };
  const en: Record<CaeStudyId, string> = {
    mbd: "Kinematics / Dynamics",
    fea: "Structural Stress",
    modal: "δ & Eigenmodes",
    thermal: "°C Field & Splash",
    fatigue: "ISO 6336 Life",
    control: "Closed-Loop PID",
  };
  return lang === "en" ? en[id] : vi[id];
}

export function renderCaeWorkbenchHtml(profile: MachineProfile): string {
  const lang = readUiLang();
  const h = (v: string | number): string => escapeHtml(String(v));
  const initState: SolverState = {
    study: "mbd",
    powerKw: 7.5,
    speedRpm: 1450,
    material: "40Cr",
    mesh: "64k",
    showMesh: false,
    deformScale: 50,
    modeIndex: 1,
    shockLoad: false,
    startupRamp: false,
    kp: 0.75,
    ki: 6.0,
    kd: 0.02,
    disturbanceStep: false,
    playing: true,
    solving: false,
    residualExp: -6,
    lastSolvedAt: null,
  };
  const m = computeMetrics(initState);

  const studyIds: CaeStudyId[] = ["mbd", "fea", "modal", "thermal", "fatigue", "control"];
  const studyTabs = studyIds
    .map(
      (id, idx) =>
        `<button type="button" class="cae-study-btn${id === initState.study ? " is-active" : ""}" data-cae-study="${id}" aria-pressed="${id === initState.study}">
          <span class="cae-study-idx">${idx + 1}</span>
          <span class="cae-study-meta">
            <strong>${h(studyLabel(id, lang))}</strong>
            <small>${h(studySub(id, lang))}</small>
          </span>
        </button>`,
    )
    .join("");

  const matOptions = (Object.keys(MATERIALS) as CaeMaterialId[])
    .map((id) => `<option value="${id}"${id === initState.material ? " selected" : ""}>${h(MATERIALS[id].label)}</option>`)
    .join("");

  const meshBtns = (["18k", "64k", "185k"] as CaeMeshDensity[])
    .map(
      (id) =>
        `<button type="button" class="cae-seg-btn${id === initState.mesh ? " is-active" : ""}" data-cae-mesh="${id}" aria-pressed="${id === initState.mesh}">${id}</button>`,
    )
    .join("");

  const verdictText =
    m.verdict === "pass"
      ? lang === "en"
        ? "PASS · Safe"
        : "ĐẠT · An toàn"
      : m.verdict === "warn"
        ? lang === "en"
          ? "MARGINAL"
          : "CẬN BIÊN"
        : lang === "en"
          ? "FAIL · Overstress"
          : "KHÔNG ĐẠT";

  return `<div class="cae-workbench" data-cae-root="1" data-cae-slug="${h(profile.slug)}">
    <div class="cae-topbar">
      <div class="cae-brand">
        <span class="cae-badge-solver">ARCHEE CAE</span>
        <div class="cae-title-wrap">
          <h3>${h(lang === "en" ? "Multi-Physics Simulation Workbench" : "Phòng thí nghiệm mô phỏng đa vật lý CAE")}</h3>
          <p>${h(lang === "en" ? `${displayMachineTitle(profile, lang)} · Parametric multi-physics solver` : `${profile.title} · Bộ giải đa vật lý tham số`)}</p>
        </div>
      </div>
      <div class="cae-top-actions">
        <span class="cae-verdict cae-verdict--${m.verdict}" data-cae-verdict>${h(verdictText)}</span>
        <button type="button" class="cae-btn cae-btn--ghost" data-cae-export>
          ↓ ${h(lang === "en" ? "Export Solver Report (CSV)" : "Xuất báo cáo CAE (CSV)")}
        </button>
        <button type="button" class="cae-btn cae-btn--primary" data-cae-run>
          ▶ ${h(lang === "en" ? "Run Solver" : "Chạy bộ giải")}
        </button>
      </div>
    </div>

    <div class="cae-study-bar" role="tablist" aria-label="${h(lang === "en" ? "CAE Solver Studies" : "Các bài toán mô phỏng CAE")}">
      ${studyTabs}
    </div>

    <div class="cae-body">
      <div class="cae-viewport-col">
        <div class="cae-canvas-frame">
          <div class="cae-canvas-head">
            <span class="cae-canvas-title" data-cae-title>1 · ${h(studyLabel("mbd", lang))} — 4A132S4Y3 → Coupling → Gearbox z₁–z₄ → Chain → Conveyor</span>
            <div class="cae-canvas-head-right">
              <button type="button" class="cae-mini-btn" data-cae-shock aria-pressed="false" title="Toggle transient shock load">
                ${h(lang === "en" ? "Shock Load +65%" : "Va đập tải +65%")}
              </button>
              <button type="button" class="cae-mini-btn" data-cae-ramp aria-pressed="false" title="Replay startup ramp">
                ↗ ${h(lang === "en" ? "Startup Ramp" : "Khởi động có tải")}
              </button>
              <button type="button" class="cae-mini-btn is-active" data-cae-play aria-pressed="true">
                ❚❚ ${h(lang === "en" ? "Pause" : "Tạm dừng")}
              </button>
            </div>
          </div>

          <div class="cae-stage">
            <div class="cae-canvas-wrap">
              <canvas class="cae-canvas" data-cae-canvas width="920" height="430"></canvas>
              <div class="cae-probe" data-cae-probe hidden></div>
              <div class="cae-solver-overlay" data-cae-solver-overlay hidden>
                <div class="cae-solver-box">
                  <strong data-cae-solver-label>${h(lang === "en" ? "Solving finite element system..." : "Đang giải hệ phương trình phần tử hữu hạn...")}</strong>
                  <div class="cae-res-bar"><span data-cae-res-fill style="width:20%"></span></div>
                  <code data-cae-res-text>Residual: 1.00e-2 → 1.00e-6</code>
                </div>
              </div>
            </div>

            <aside class="cae-colorbar" data-cae-colorbar hidden aria-label="Colorbar legend">
              <div class="cae-cb-unit" data-cae-cb-unit>MPa</div>
              <div class="cae-cb-body">
                <div class="cae-cb-bar"></div>
                <div class="cae-cb-ticks" data-cae-cb-ticks>
                  <span>300</span><span>250</span><span>200</span><span>150</span><span>100</span><span>50</span><span>0</span>
                </div>
              </div>
            </aside>
          </div>

          <div class="cae-telemetry-strip" data-cae-telemetry-strip>
            <div class="cae-tel-kpis">
              <div class="cae-tel-kpi"><span>T₁ Input</span><strong data-cae-tel-t1>${m.torque1Nm.toFixed(1)} N·m</strong></div>
              <div class="cae-tel-kpi"><span>T₃ Output</span><strong data-cae-tel-t3>${m.torque3Nm.toFixed(1)} N·m</strong></div>
              <div class="cae-tel-kpi"><span>Fₓ Chain</span><strong data-cae-tel-fx>${m.chainTensionKn.toFixed(2)} kN</strong></div>
              <div class="cae-tel-kpi"><span>v Belt</span><strong data-cae-tel-v>${m.beltSpeedMs.toFixed(2)} m/s</strong></div>
            </div>
            <canvas class="cae-scope" data-cae-scope width="880" height="86"></canvas>
          </div>
        </div>

        <div class="cae-kpi-row">
          <div class="cae-kpi">
            <span data-cae-kpi-lbl-1>${h(lang === "en" ? "Von Mises Max" : "Ứng suất Von Mises")}</span>
            <strong data-cae-kpi-vm>${m.sigmaVMMaxMPa.toFixed(1)} MPa</strong>
            <small data-cae-kpi-sf>SF = ${m.sfYield.toFixed(2)}</small>
          </div>
          <div class="cae-kpi">
            <span data-cae-kpi-lbl-2>${h(lang === "en" ? "Max Deflection δ" : "Độ võng cực đại δ")}</span>
            <strong data-cae-kpi-delta>${m.deflectionMaxMm.toFixed(3)} mm</strong>
            <small data-cae-kpi-delta-lim>${h(lang === "en" ? "Limit" : "Cho phép")} ${m.deflectionAllowMm.toFixed(3)} mm</small>
          </div>
          <div class="cae-kpi">
            <span data-cae-kpi-lbl-3>${h(lang === "en" ? "Peak Oil Temp" : "Nhiệt độ dầu cực đại")}</span>
            <strong data-cae-kpi-temp>${m.oilTempC.toFixed(1)} °C</strong>
            <small data-cae-kpi-loss>P_loss = ${m.powerLossW.toFixed(0)} W</small>
          </div>
          <div class="cae-kpi">
            <span data-cae-kpi-lbl-4>${h(lang === "en" ? "Gear Mesh f_z vs f₁" : "Tần số ăn khớp f_z / f₁")}</span>
            <strong data-cae-kpi-freq>${m.fzMeshHz.toFixed(0)} / ${m.f1Hz.toFixed(0)} Hz</strong>
            <small data-cae-kpi-res>${m.resonanceSafe ? (lang === "en" ? "No resonance" : "Không cộng hưởng") : (lang === "en" ? "Resonance risk!" : "Nguy cơ cộng hưởng!")}</small>
          </div>
          <div class="cae-kpi">
            <span data-cae-kpi-lbl-5>${h(lang === "en" ? "Bearing Life L₁₀h" : "Tuổi thọ ổ lăn L₁₀h")}</span>
            <strong data-cae-kpi-l10>${Math.round(m.l10hHours).toLocaleString("en-US")} h</strong>
            <small data-cae-kpi-iso>S_H=${m.sfH.toFixed(2)} · S_F=${m.sfF.toFixed(2)}</small>
          </div>
        </div>
      </div>

      <aside class="cae-controls">
        <div class="cae-ctrl-group">
          <div class="cae-ctrl-head">
            <label for="cae-power">${h(lang === "en" ? "Load Power P" : "Công suất tải P")}</label>
            <strong data-cae-val-power>${initState.powerKw.toFixed(1)} kW</strong>
          </div>
          <input id="cae-power" type="range" min="3" max="22" step="0.5" value="${initState.powerKw}" data-cae-power />
          <div class="cae-range-ends"><span>3 kW</span><span>22 kW</span></div>
        </div>

        <div class="cae-ctrl-group">
          <div class="cae-ctrl-head">
            <label for="cae-speed">${h(lang === "en" ? "Motor Speed n₁" : "Tốc độ động cơ n₁")}</label>
            <strong data-cae-val-speed>${initState.speedRpm} rpm</strong>
          </div>
          <input id="cae-speed" type="range" min="720" max="2900" step="10" value="${initState.speedRpm}" data-cae-speed />
          <div class="cae-range-ends"><span>720 rpm</span><span>2900 rpm</span></div>
        </div>

        <div class="cae-ctrl-group">
          <label for="cae-material" class="cae-ctrl-label">${h(lang === "en" ? "Gear & Shaft Steel" : "Vật liệu thép bánh răng / trục")}</label>
          <select id="cae-material" class="cae-select" data-cae-material>${matOptions}</select>
        </div>

        <div class="cae-ctrl-group">
          <div class="cae-ctrl-head">
            <span>${h(lang === "en" ? "Mesh Density (Tet)" : "Mật độ lưới FEA")}</span>
            <strong data-cae-val-mesh>${MESH_NODES[initState.mesh].elements.toLocaleString("en-US")}</strong>
          </div>
          <div class="cae-seg-row">${meshBtns}</div>
          <label class="cae-toggle">
            <input type="checkbox" data-cae-show-mesh />
            <span>${h(lang === "en" ? "Show FEA Mesh Wireframe" : "Hiện lưới phần tử hữu hạn")}</span>
          </label>
        </div>

        <div class="cae-ctrl-group">
          <div class="cae-ctrl-head">
            <label for="cae-deform">${h(lang === "en" ? "Deformation Scale" : "Hệ số phóng đại biến dạng")}</label>
            <strong data-cae-val-deform>${initState.deformScale}×</strong>
          </div>
          <input id="cae-deform" type="range" min="1" max="200" step="1" value="${initState.deformScale}" data-cae-deform />
          <div class="cae-range-ends"><span>1×</span><span>50×</span><span>200×</span></div>
        </div>

        <div class="cae-ctrl-group" data-cae-mode-group hidden>
          <span class="cae-ctrl-label">${h(lang === "en" ? "Harmonic Eigenmode" : "Dạng dao động riêng")}</span>
          <div class="cae-seg-row">
            <button type="button" class="cae-seg-btn is-active" data-cae-mode="1" aria-pressed="true">Mode 1</button>
            <button type="button" class="cae-seg-btn" data-cae-mode="2" aria-pressed="false">Mode 2</button>
            <button type="button" class="cae-seg-btn" data-cae-mode="3" aria-pressed="false">Mode 3</button>
          </div>
        </div>

        <div class="cae-ctrl-group" data-cae-control-group hidden>
          <span class="cae-ctrl-label">${h(lang === "en" ? "PID Controller (MATLAB / Simulink)" : "Bộ điều khiển PID (MATLAB / Simulink)")}</span>
          <div class="cae-ctrl-head">
            <label for="cae-kp">K<sub>p</sub> (Proportional)</label>
            <strong data-cae-val-kp>${initState.kp.toFixed(2)}</strong>
          </div>
          <input id="cae-kp" type="range" min="0.1" max="4.0" step="0.05" value="${initState.kp}" data-cae-kp />
          <div class="cae-ctrl-head">
            <label for="cae-ki">K<sub>i</sub> (Integral)</label>
            <strong data-cae-val-ki>${initState.ki.toFixed(2)}</strong>
          </div>
          <input id="cae-ki" type="range" min="0.0" max="15.0" step="0.2" value="${initState.ki}" data-cae-ki />
          <div class="cae-ctrl-head">
            <label for="cae-kd">K<sub>d</sub> (Derivative)</label>
            <strong data-cae-val-kd>${initState.kd.toFixed(2)}</strong>
          </div>
          <input id="cae-kd" type="range" min="0.0" max="0.5" step="0.01" value="${initState.kd}" data-cae-kd />
          <label class="cae-toggle">
            <input type="checkbox" data-cae-disturb />
            <span>${h(lang === "en" ? "Disturbance Step @ 1.35 s" : "Tải nhiễu đột ngột @ 1.35 s")}</span>
          </label>
        </div>

        <div class="cae-ctrl-summary">
          <h4>${h(lang === "en" ? "Solver Metadata" : "Thông số bộ giải")}</h4>
          <dl>
            <div><dt>${h(lang === "en" ? "Gear Ratio" : "Tỷ số truyền")}</dt><dd>u = ${U_GB.toFixed(2)} (×${U_CHAIN.toFixed(1)})</dd></div>
            <div><dt>${h(lang === "en" ? "Teeth z₁–z₄" : "Số răng z₁–z₄")}</dt><dd>${Z1}/${Z2} · ${Z3}/${Z4}</dd></div>
            <div><dt>${h(lang === "en" ? "Residual" : "Sai số hội tụ")}</dt><dd data-cae-meta-res>1.00e-6 OK</dd></div>
            <div><dt>${h(lang === "en" ? "Status" : "Trạng thái")}</dt><dd data-cae-meta-time>${h(lang === "en" ? "Ready" : "Sẵn sàng")}</dd></div>
          </dl>
        </div>
      </aside>
    </div>
  </div>`;
}

function downloadCsv(filename: string, csv: string): void {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  teeth: number,
  angle: number,
  fill: string,
  stroke: string,
  hubR: number,
): void {
  const rRoot = rOuter * 0.84;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.72;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    else ctx.lineTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    ctx.lineTo(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter);
    ctx.lineTo(Math.cos(a3) * rOuter, Math.sin(a3) * rOuter);
    ctx.lineTo(Math.cos(a4) * rRoot, Math.sin(a4) * rRoot);
    ctx.lineTo(Math.cos(a2 + step * 0.65) * rRoot, Math.sin(a2 + step * 0.65) * rRoot);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Inner web & spokes
  ctx.beginPath();
  ctx.arc(0, 0, rRoot * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(148,163,184,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let s = 0; s < 4; s++) {
    const sa = (s * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * hubR, Math.sin(sa) * hubR);
    ctx.lineTo(Math.cos(sa) * rRoot * 0.68, Math.sin(sa) * rRoot * 0.68);
    ctx.strokeStyle = "rgba(148,163,184,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Bore & keyway
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-3, -hubR - 2.5, 6, 4.5);
  ctx.restore();
}

function drawBackgroundGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#0b1220");
  bg.addColorStop(1, "#0f172a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  const step = 40;
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

export function mountCaeWorkbench(root: HTMLElement, profile: MachineProfile): () => void {
  if (typeof window === "undefined") return () => {};

  const lang = readUiLang();
  const canvas = root.querySelector<HTMLCanvasElement>("[data-cae-canvas]");
  const scopeCanvas = root.querySelector<HTMLCanvasElement>("[data-cae-scope]");
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  const scopeCtx = scopeCanvas?.getContext("2d") ?? null;
  if (!ctx) return () => {};

  const state: SolverState = {
    study: "mbd",
    powerKw: 7.5,
    speedRpm: 1450,
    material: "40Cr",
    mesh: "64k",
    showMesh: false,
    deformScale: 50,
    modeIndex: 1,
    shockLoad: false,
    startupRamp: false,
    kp: 0.75,
    ki: 6.0,
    kd: 0.02,
    disturbanceStep: false,
    playing: true,
    solving: false,
    residualExp: -6,
    lastSolvedAt: null,
  };

  let simTime = 0;
  let rampStart = 0;
  let motorAngle = 0;
  let rafId: number | null = null;
  let lastFrameMs = performance.now();
  let solveTimer: ReturnType<typeof setInterval> | null = null;

  // Scrolling telemetry ring buffer for MBD Drivetrain
  const SCOPE_LEN = 180;
  const histT1: number[] = new Array(SCOPE_LEN).fill(0);
  const histT3: number[] = new Array(SCOPE_LEN).fill(0);
  const histFx: number[] = new Array(SCOPE_LEN).fill(0);
  const histV: number[] = new Array(SCOPE_LEN).fill(0);
  let histTick = 0;

  // Hover probe tracking
  let hoverPos: { x: number; y: number } | null = null;

  // UI element refs
  const titleEl = root.querySelector<HTMLElement>("[data-cae-title]");
  const verdictEl = root.querySelector<HTMLElement>("[data-cae-verdict]");
  const probeEl = root.querySelector<HTMLElement>("[data-cae-probe]");
  const colorbarEl = root.querySelector<HTMLElement>("[data-cae-colorbar]");
  const cbUnitEl = root.querySelector<HTMLElement>("[data-cae-cb-unit]");
  const cbTicksEl = root.querySelector<HTMLElement>("[data-cae-cb-ticks]");
  const telemetryStripEl = root.querySelector<HTMLElement>("[data-cae-telemetry-strip]");
  const modeGroupEl = root.querySelector<HTMLElement>("[data-cae-mode-group]");
  const controlGroupEl = root.querySelector<HTMLElement>("[data-cae-control-group]");
  const solverOverlayEl = root.querySelector<HTMLElement>("[data-cae-solver-overlay]");
  const resFillEl = root.querySelector<HTMLElement>("[data-cae-res-fill]");
  const resTextEl = root.querySelector<HTMLElement>("[data-cae-res-text]");
  const metaResEl = root.querySelector<HTMLElement>("[data-cae-meta-res]");
  const metaTimeEl = root.querySelector<HTMLElement>("[data-cae-meta-time]");

  const kpiLbl1 = root.querySelector<HTMLElement>("[data-cae-kpi-lbl-1]");
  const kpiLbl2 = root.querySelector<HTMLElement>("[data-cae-kpi-lbl-2]");
  const kpiLbl3 = root.querySelector<HTMLElement>("[data-cae-kpi-lbl-3]");
  const kpiLbl4 = root.querySelector<HTMLElement>("[data-cae-kpi-lbl-4]");
  const kpiLbl5 = root.querySelector<HTMLElement>("[data-cae-kpi-lbl-5]");

  const kpiVm = root.querySelector<HTMLElement>("[data-cae-kpi-vm]");
  const kpiSf = root.querySelector<HTMLElement>("[data-cae-kpi-sf]");
  const kpiDelta = root.querySelector<HTMLElement>("[data-cae-kpi-delta]");
  const kpiDeltaLim = root.querySelector<HTMLElement>("[data-cae-kpi-delta-lim]");
  const kpiTemp = root.querySelector<HTMLElement>("[data-cae-kpi-temp]");
  const kpiLoss = root.querySelector<HTMLElement>("[data-cae-kpi-loss]");
  const kpiFreq = root.querySelector<HTMLElement>("[data-cae-kpi-freq]");
  const kpiRes = root.querySelector<HTMLElement>("[data-cae-kpi-res]");
  const kpiL10 = root.querySelector<HTMLElement>("[data-cae-kpi-l10]");
  const kpiIso = root.querySelector<HTMLElement>("[data-cae-kpi-iso]");

  const telT1 = root.querySelector<HTMLElement>("[data-cae-tel-t1]");
  const telT3 = root.querySelector<HTMLElement>("[data-cae-tel-t3]");
  const telFx = root.querySelector<HTMLElement>("[data-cae-tel-fx]");
  const telV = root.querySelector<HTMLElement>("[data-cae-tel-v]");

  const valPower = root.querySelector<HTMLElement>("[data-cae-val-power]");
  const valSpeed = root.querySelector<HTMLElement>("[data-cae-val-speed]");
  const valMesh = root.querySelector<HTMLElement>("[data-cae-val-mesh]");
  const valDeform = root.querySelector<HTMLElement>("[data-cae-val-deform]");
  const valKp = root.querySelector<HTMLElement>("[data-cae-val-kp]");
  const valKi = root.querySelector<HTMLElement>("[data-cae-val-ki]");
  const valKd = root.querySelector<HTMLElement>("[data-cae-val-kd]");

  let lastControl: ControlResult = simulateControlLoop(state, computeMetrics(state));

  function updateColorbar(unit: string, maxVal: number, minVal = 0): void {
    if (!colorbarEl || !cbUnitEl || !cbTicksEl) return;
    cbUnitEl.textContent = unit;
    const ticks: string[] = [];
    for (let i = 0; i < 7; i++) {
      const v = maxVal - ((maxVal - minVal) * i) / 6;
      ticks.push(maxVal >= 10 ? v.toFixed(0) : v.toFixed(3));
    }
    cbTicksEl.innerHTML = ticks.map((t) => `<span>${t}</span>`).join("");
  }

  function syncUi(): void {
    const m = computeMetrics(state);
    if (valPower) valPower.textContent = `${state.powerKw.toFixed(1)} kW`;
    if (valSpeed) valSpeed.textContent = `${state.speedRpm} rpm`;
    if (valMesh) valMesh.textContent = MESH_NODES[state.mesh].elements.toLocaleString("en-US");
    if (valDeform) valDeform.textContent = `${state.deformScale}×`;
    if (valKp) valKp.textContent = state.kp.toFixed(2);
    if (valKi) valKi.textContent = state.ki.toFixed(2);
    if (valKd) valKd.textContent = state.kd.toFixed(2);

    lastControl = simulateControlLoop(state, m);

    if (state.study === "control") {
      if (kpiLbl1) kpiLbl1.textContent = lang === "en" ? "Rise Time t_r" : "Thời gian lên t_r";
      if (kpiVm) kpiVm.textContent = `${lastControl.riseTimeS.toFixed(3)} s`;
      if (kpiSf) kpiSf.textContent = "10% → 90% ω_ref";

      if (kpiLbl2) kpiLbl2.textContent = lang === "en" ? "Overshoot %OS" : "Độ vọt lố %OS";
      if (kpiDelta) kpiDelta.textContent = `${lastControl.overshootPct.toFixed(1)} %`;
      if (kpiDeltaLim) kpiDeltaLim.textContent = lastControl.overshootPct <= 15 ? (lang === "en" ? "Well damped" : "Tắt dần tốt") : (lang === "en" ? "High OS!" : "Vọt lố cao!");

      if (kpiLbl3) kpiLbl3.textContent = lang === "en" ? "Settling Time t_s" : "Thời gian xác lập t_s";
      if (kpiTemp) kpiTemp.textContent = `${lastControl.settlingTimeS.toFixed(3)} s`;
      if (kpiLoss) kpiLoss.textContent = "±2% band";

      if (kpiLbl4) kpiLbl4.textContent = lang === "en" ? "Steady Error e_ss" : "Sai số xác lập e_ss";
      if (kpiFreq) kpiFreq.textContent = `${lastControl.steadyStateErrPct.toFixed(2)} %`;
      if (kpiRes) kpiRes.textContent = state.disturbanceStep ? (lang === "en" ? "Disturb @ 1.35 s" : "Nhiễu @ 1.35 s") : (lang === "en" ? "Nominal load" : "Tải định mức");

      if (kpiLbl5) kpiLbl5.textContent = lang === "en" ? "Plant Inertia J" : "Quán tính quy đổi J";
      if (kpiL10) kpiL10.textContent = `${lastControl.inertiaJ.toFixed(3)} kg·m²`;
      if (kpiIso) kpiIso.textContent = `b=${lastControl.dampingB} · K_t=${lastControl.kt}`;
    } else {
      if (kpiLbl1) kpiLbl1.textContent = lang === "en" ? "Von Mises Max" : "Ứng suất Von Mises";
      if (kpiVm) kpiVm.textContent = `${m.sigmaVMMaxMPa.toFixed(1)} MPa`;
      if (kpiSf) kpiSf.textContent = `SF = ${m.sfYield.toFixed(2)}`;
      if (kpiLbl2) kpiLbl2.textContent = lang === "en" ? "Max Deflection δ" : "Độ võng cực đại δ";
      if (kpiDelta) kpiDelta.textContent = `${m.deflectionMaxMm.toFixed(3)} mm`;
      if (kpiDeltaLim) kpiDeltaLim.textContent = `${lang === "en" ? "Limit" : "Cho phép"} ${m.deflectionAllowMm.toFixed(3)} mm`;
      if (kpiLbl3) kpiLbl3.textContent = lang === "en" ? "Peak Oil Temp" : "Nhiệt độ dầu cực đại";
      if (kpiTemp) kpiTemp.textContent = `${m.oilTempC.toFixed(1)} °C`;
      if (kpiLoss) kpiLoss.textContent = `P_loss = ${m.powerLossW.toFixed(0)} W`;
      if (kpiLbl4) kpiLbl4.textContent = lang === "en" ? "Gear Mesh f_z vs f₁" : "Tần số ăn khớp f_z / f₁";
      if (kpiFreq) kpiFreq.textContent = `${m.fzMeshHz.toFixed(0)} / ${m.f1Hz.toFixed(0)} Hz`;
      if (kpiRes) {
        kpiRes.textContent = m.resonanceSafe
          ? lang === "en"
            ? "No resonance"
            : "Không cộng hưởng"
          : lang === "en"
            ? "Resonance risk!"
            : "Nguy cơ cộng hưởng!";
      }
      if (kpiLbl5) kpiLbl5.textContent = lang === "en" ? "Bearing Life L₁₀h" : "Tuổi thọ ổ lăn L₁₀h";
      if (kpiL10) kpiL10.textContent = `${Math.round(m.l10hHours).toLocaleString("en-US")} h`;
      if (kpiIso) kpiIso.textContent = `S_H=${m.sfH.toFixed(2)} · S_F=${m.sfF.toFixed(2)}`;
    }

    if (verdictEl) {
      verdictEl.className = `cae-verdict cae-verdict--${m.verdict}`;
      verdictEl.textContent =
        m.verdict === "pass"
          ? lang === "en"
            ? "PASS · Safe"
            : "ĐẠT · An toàn"
          : m.verdict === "warn"
            ? lang === "en"
              ? "MARGINAL"
              : "CẬN BIÊN"
            : lang === "en"
              ? "FAIL · Overstress"
              : "KHÔNG ĐẠT";
    }

    const showCb = state.study === "fea" || state.study === "modal" || state.study === "thermal";
    if (colorbarEl) colorbarEl.hidden = !showCb;
    if (telemetryStripEl) telemetryStripEl.hidden = state.study !== "mbd";
    if (modeGroupEl) modeGroupEl.hidden = state.study !== "modal";
    if (controlGroupEl) controlGroupEl.hidden = state.study !== "control";

    if (state.study === "fea") updateColorbar("MPa", Math.ceil(m.sigmaVMMaxMPa / 20) * 20, 0);
    if (state.study === "modal") updateColorbar("mm", Math.max(0.05, m.deflectionMaxMm * 1.15), 0);
    if (state.study === "thermal") updateColorbar("°C", Math.max(90, Math.ceil(m.bearingTempC / 5) * 5), AMBIENT_C);

    if (titleEl) {
      const titles: Record<CaeStudyId, string> = {
        mbd: `1 · ${studyLabel("mbd", lang)} — 4A132S4Y3 → Coupling → Gearbox z₁–z₄ → Chain → Conveyor`,
        fea: `2 · ${studyLabel("fea", lang)} — 2-Stage Coaxial Gearbox (${MESH_NODES[state.mesh].elements.toLocaleString("en-US")} tet elements)`,
        modal: `3 · ${studyLabel("modal", lang)} — Mode ${state.modeIndex} · Scale ${state.deformScale}×`,
        thermal: `4 · ${studyLabel("thermal", lang)} — P_loss = ${m.powerLossW.toFixed(0)} W · T_oil = ${m.oilTempC.toFixed(1)} °C`,
        fatigue: `5 · ${studyLabel("fatigue", lang)} — ${MATERIALS[state.material].label} Wöhler S-N Curve`,
        control: `6 · ${studyLabel("control", lang)} — PID (Kp=${state.kp.toFixed(2)}, Ki=${state.ki.toFixed(2)}, Kd=${state.kd.toFixed(2)}) · J·dω/dt + b·ω = K_t·u − T_load`,
      };
      titleEl.textContent = titles[state.study];
    }

    if (metaTimeEl && state.lastSolvedAt) {
      metaTimeEl.textContent = state.lastSolvedAt;
    }

    root.querySelectorAll<HTMLButtonElement>("[data-cae-study]").forEach((btn) => {
      const active = btn.dataset.caeStudy === state.study;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    root.querySelectorAll<HTMLButtonElement>("[data-cae-mesh]").forEach((btn) => {
      const active = btn.dataset.caeMesh === state.mesh;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    root.querySelectorAll<HTMLButtonElement>("[data-cae-mode]").forEach((btn) => {
      const active = Number(btn.dataset.caeMode) === state.modeIndex;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  /* ───────────────────── Stress / Thermal / Modal Field Functions ───────────────────── */
  function sampleFeaMPa(nx: number, ny: number, m: CaeMetrics): number {
    // 2-stage coaxial gearbox cutaway normalized coordinates:
    // Stage 1 mesh (z1/z2) at (0.37, 0.50); Stage 2 mesh (z3/z4) at (0.63, 0.50);
    // Input shaft left (0.14..0.37), Output keyway right (0.72..0.86)
    const dMesh1 = Math.hypot((nx - 0.37) * 1.6, ny - 0.44);
    const dMesh2 = Math.hypot((nx - 0.62) * 1.6, ny - 0.55);
    const dKeyway = Math.hypot((nx - 0.78) * 1.9, ny - 0.50);
    const dShoulder = Math.hypot((nx - 0.25) * 1.8, ny - 0.50);
    const dBearingL = Math.hypot((nx - 0.21) * 2.2, ny - 0.50);
    const dBearingR = Math.hypot((nx - 0.80) * 2.2, ny - 0.50);

    const kMesh1 = Math.exp(-Math.pow(dMesh1 / 0.11, 2)) * 0.92;
    const kMesh2 = Math.exp(-Math.pow(dMesh2 / 0.10, 2)) * 1.0;
    const kKey = Math.exp(-Math.pow(dKeyway / 0.08, 2)) * 0.78;
    const kSh = Math.exp(-Math.pow(dShoulder / 0.09, 2)) * 0.56;
    const kBrg = Math.max(Math.exp(-Math.pow(dBearingL / 0.09, 2)), Math.exp(-Math.pow(dBearingR / 0.09, 2))) * 0.44;
    const baseShaft = ny > 0.44 && ny < 0.56 && nx > 0.12 && nx < 0.88 ? 0.22 : 0.05;

    const factor = Math.min(1.0, Math.max(0.03, baseShaft + Math.max(kMesh1, kMesh2, kKey, kSh, kBrg) * 0.88));
    return factor * m.sigmaVMMaxMPa;
  }

  function sampleThermalC(nx: number, ny: number, m: CaeMetrics): number {
    const dT = m.oilTempC - AMBIENT_C;
    const dMesh1 = Math.hypot((nx - 0.37) * 1.4, ny - 0.46);
    const dMesh2 = Math.hypot((nx - 0.62) * 1.4, ny - 0.52);
    const dSump = Math.hypot((nx - 0.50) * 0.9, (ny - 0.76) * 2.1);
    const dBrg1 = Math.hypot((nx - 0.22) * 1.8, ny - 0.50);
    const dBrg2 = Math.hypot((nx - 0.79) * 1.8, ny - 0.50);

    const hot =
      Math.exp(-Math.pow(dMesh1 / 0.18, 2)) * 0.88 +
      Math.exp(-Math.pow(dMesh2 / 0.18, 2)) * 1.0 +
      Math.exp(-Math.pow(dSump / 0.36, 2)) * 0.55 +
      Math.exp(-Math.pow(dBrg1 / 0.12, 2)) * 0.45 +
      Math.exp(-Math.pow(dBrg2 / 0.12, 2)) * 0.5;
    const norm = Math.min(1.08, Math.max(0.12, hot * 0.84));
    return AMBIENT_C + dT * norm * 1.12;
  }

  /* ───────────────────── Study 1: MBD Drivetrain (Adams/Motion) ───────────────────── */
  function drawMbdStudy(w: number, h: number, m: CaeMetrics, t: number): void {
    drawBackgroundGrid(ctx!, w, h);

    // Compute dynamic transient load factor
    const ramp = state.startupRamp ? Math.min(1, Math.max(0.12, (t - rampStart) / 2.2)) : 1;
    const shockWave = state.shockLoad
      ? 1 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 2.9)), 6) + 0.08 * Math.sin(t * 21)
      : 1 + 0.025 * Math.sin(t * 5.2);
    const loadMul = ramp * shockWave;

    const effT1 = m.torque1Nm * loadMul;
    const effT3 = m.torque3Nm * loadMul;
    const effFx = m.chainTensionKn * loadMul;
    const effV = m.beltSpeedMs * ramp;

    // Update live telemetry strip
    if (telT1) telT1.textContent = `${effT1.toFixed(1)} N·m`;
    if (telT3) telT3.textContent = `${effT3.toFixed(1)} N·m`;
    if (telFx) telFx.textContent = `${effFx.toFixed(2)} kN`;
    if (telV) telV.textContent = `${effV.toFixed(2)} m/s`;

    if (state.playing) {
      histTick += 1;
      if (histTick % 2 === 0) {
        histT1.shift();
        histT1.push(effT1);
        histT3.shift();
        histT3.push(effT3);
        histFx.shift();
        histFx.push(effFx);
        histV.shift();
        histV.push(effV);
      }
    }

    const baseLineY = h * 0.56;
    const padX = w * 0.05;

    // Machine bedplate / base rail
    ctx!.fillStyle = "#1e293b";
    ctx!.fillRect(padX, baseLineY + 76, w - padX * 2, 14);
    ctx!.strokeStyle = "#475569";
    ctx!.lineWidth = 1;
    ctx!.strokeRect(padX, baseLineY + 76, w - padX * 2, 14);
    for (let x = padX + 20; x < w - padX - 10; x += 28) {
      ctx!.beginPath();
      ctx!.moveTo(x, baseLineY + 90);
      ctx!.lineTo(x - 10, baseLineY + 102);
      ctx!.strokeStyle = "rgba(100,116,139,0.5)";
      ctx!.stroke();
    }

    // Centerline dashed axis
    ctx!.save();
    ctx!.setLineDash([8, 5]);
    ctx!.strokeStyle = "rgba(56,189,248,0.28)";
    ctx!.lineWidth = 1;
    ctx!.beginPath();
    ctx!.moveTo(padX + 10, baseLineY);
    ctx!.lineTo(w * 0.62, baseLineY);
    ctx!.stroke();
    ctx!.restore();

    // 1. Electric Motor (4A132S4Y3)
    const mx = w * 0.06;
    const mw = w * 0.135;
    const mh = 86;
    const my = baseLineY - mh / 2;
    ctx!.fillStyle = "#1e3a5f";
    ctx!.strokeStyle = "#60a5fa";
    ctx!.lineWidth = 1.6;
    ctx!.beginPath();
    ctx!.roundRect(mx, my, mw, mh, 6);
    ctx!.fill();
    ctx!.stroke();
    // Cooling fins
    for (let i = 1; i <= 5; i++) {
      const fy = my + (mh * i) / 6;
      ctx!.beginPath();
      ctx!.moveTo(mx + 8, fy);
      ctx!.lineTo(mx + mw - 10, fy);
      ctx!.strokeStyle = "rgba(147,197,253,0.45)";
      ctx!.lineWidth = 1.5;
      ctx!.stroke();
    }
    // Motor terminal box
    ctx!.fillStyle = "#1d4ed8";
    ctx!.fillRect(mx + mw * 0.34, my - 18, mw * 0.32, 18);
    ctx!.strokeRect(mx + mw * 0.34, my - 18, mw * 0.32, 18);
    // Motor feet
    ctx!.fillStyle = "#334155";
    ctx!.fillRect(mx + 14, baseLineY + 43, 18, 33);
    ctx!.fillRect(mx + mw - 32, baseLineY + 43, 18, 33);

    // Spinning rotor dot badge
    const rcx = mx + mw * 0.5;
    const rcy = baseLineY;
    ctx!.beginPath();
    ctx!.arc(rcx, rcy, 15, 0, Math.PI * 2);
    ctx!.fillStyle = "#0f172a";
    ctx!.fill();
    ctx!.strokeStyle = "#38bdf8";
    ctx!.stroke();
    ctx!.beginPath();
    ctx!.moveTo(rcx, rcy);
    ctx!.lineTo(rcx + Math.cos(motorAngle) * 12, rcy + Math.sin(motorAngle) * 12);
    ctx!.strokeStyle = "#fbbf24";
    ctx!.lineWidth = 2.4;
    ctx!.stroke();

    // 2. Elastic Pin Coupling (Khớp nối vòng đàn hồi)
    const shaftInEndX = w * 0.275;
    ctx!.fillStyle = "#94a3b8";
    ctx!.fillRect(mx + mw, baseLineY - 7, shaftInEndX - (mx + mw), 14);
    const coupX = mx + mw + (shaftInEndX - (mx + mw)) * 0.5;
    const coupTwist = state.shockLoad ? Math.sin(t * 21) * 3 : 0;
    ctx!.fillStyle = "#334155";
    ctx!.strokeStyle = "#e2e8f0";
    ctx!.lineWidth = 1.4;
    ctx!.fillRect(coupX - 15, baseLineY - 25, 13, 50);
    ctx!.strokeRect(coupX - 15, baseLineY - 25, 13, 50);
    ctx!.fillRect(coupX + 2, baseLineY - 25 + coupTwist * 0.4, 13, 50);
    ctx!.strokeRect(coupX + 2, baseLineY - 25 + coupTwist * 0.4, 13, 50);
    // Elastic rubber pins bouncing along Y
    for (let p = 0; p < 3; p++) {
      const py = baseLineY + Math.sin(motorAngle + (p * Math.PI * 2) / 3) * 16;
      ctx!.beginPath();
      ctx!.arc(coupX, py, 3.6, 0, Math.PI * 2);
      ctx!.fillStyle = state.shockLoad ? "#f97316" : "#fbbf24";
      ctx!.fill();
    }

    // 3. 2-Stage Coaxial Gearbox Cutaway
    const gx = w * 0.275;
    const gw = w * 0.27;
    const gh = 152;
    const gy = baseLineY - gh / 2;
    ctx!.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx!.strokeStyle = "#64748b";
    ctx!.lineWidth = 2;
    ctx!.beginPath();
    ctx!.roundRect(gx, gy, gw, gh, 8);
    ctx!.fill();
    ctx!.stroke();

    // Oil sump level inside gearbox
    ctx!.fillStyle = "rgba(245, 158, 11, 0.16)";
    ctx!.fillRect(gx + 3, gy + gh - 30, gw - 6, 27);
    ctx!.beginPath();
    ctx!.moveTo(gx + 3, gy + gh - 30);
    for (let ox = gx + 3; ox <= gx + gw - 3; ox += 12) {
      ctx!.lineTo(ox, gy + gh - 30 + Math.sin(t * 7 + ox * 0.08) * (state.shockLoad ? 3.5 : 1.5));
    }
    ctx!.strokeStyle = "rgba(251, 191, 36, 0.6)";
    ctx!.lineWidth = 1.4;
    ctx!.stroke();

    // Coaxial shafts & meshing gears inside housing
    const stage1X = gx + gw * 0.30;
    const stage2X = gx + gw * 0.70;
    const interY = baseLineY - 40;
    // Gears: z1 (input), z2 (intermediate upper), z3 (intermediate), z4 (output)
    const ang1 = motorAngle * 0.45;
    const ang2 = -ang1 / U1;
    const ang3 = -ang2 / U2;

    // Input shaft & Output shaft stubs
    ctx!.fillStyle = "#cbd5e1";
    ctx!.fillRect(gx - 2, baseLineY - 6, gw * 0.30 + 2, 12);
    ctx!.fillRect(stage2X, baseLineY - 8, w * 0.065 + (gx + gw - stage2X), 16);
    // Intermediate shaft
    ctx!.fillStyle = "#94a3b8";
    ctx!.fillRect(stage1X, interY - 5, stage2X - stage1X, 10);

    drawGear(ctx!, stage1X, baseLineY, 20, 14, ang1, "#0284c7", "#7dd3fc", 6);
    drawGear(ctx!, stage1X, interY, 24, 20, ang2, "#0369a1", "#bae6fd", 6);
    drawGear(ctx!, stage2X, interY, 18, 13, ang2, "#d97706", "#fde68a", 6);
    drawGear(ctx!, stage2X, baseLineY, 34, 24, ang3, "#b45309", "#fcd34d", 8);

    // 4. Roller Chain Drive (u_x = 2.0)
    const sp1X = w * 0.61;
    const sp1Y = baseLineY;
    const sp1R = 17;
    const sp2X = w * 0.735;
    const sp2Y = baseLineY - 22;
    const sp2R = 30;
    const angDrum = ang3 / U_CHAIN;

    // Animated chain links
    ctx!.save();
    ctx!.strokeStyle = state.shockLoad ? "#f97316" : "#fbbf24";
    ctx!.lineWidth = 3.2;
    ctx!.setLineDash([7, 5]);
    ctx!.lineDashOffset = -ang3 * 22;
    ctx!.beginPath();
    ctx!.moveTo(sp1X, sp1Y - sp1R);
    ctx!.lineTo(sp2X, sp2Y - sp2R);
    ctx!.stroke();
    ctx!.beginPath();
    ctx!.moveTo(sp1X, sp1Y + sp1R);
    const slack = state.shockLoad ? 6 + Math.sin(t * 18) * 3 : 4;
    ctx!.quadraticCurveTo((sp1X + sp2X) / 2, (sp1Y + sp2Y) / 2 + sp2R + slack, sp2X, sp2Y + sp2R);
    ctx!.stroke();
    ctx!.restore();

    drawGear(ctx!, sp1X, sp1Y, sp1R, 12, ang3, "#475569", "#f8fafc", 5);
    drawGear(ctx!, sp2X, sp2Y, sp2R, 18, angDrum, "#334155", "#f8fafc", 8);

    // 5. Conveyor Drum & Belt carrying moving Load Boxes
    const convEndX = w * 0.94;
    const convY = sp2Y;
    const drumR = 24;

    // Belt top & bottom runs
    ctx!.fillStyle = "#1f2937";
    ctx!.strokeStyle = "#94a3b8";
    ctx!.lineWidth = 2;
    ctx!.beginPath();
    ctx!.moveTo(sp2X, convY - drumR);
    ctx!.lineTo(convEndX, convY - drumR);
    ctx!.arc(convEndX, convY, drumR, -Math.PI / 2, Math.PI / 2);
    ctx!.lineTo(sp2X, convY + drumR);
    ctx!.arc(sp2X, convY, drumR, Math.PI / 2, -Math.PI / 2);
    ctx!.closePath();
    ctx!.fill();
    ctx!.stroke();

    // Belt moving cleats
    const beltLen = convEndX - sp2X;
    const cleatOffset = ((t * (42 * (effV / 0.65))) % 28 + 28) % 28;
    ctx!.strokeStyle = "rgba(56,189,248,0.65)";
    ctx!.lineWidth = 2;
    for (let bx = sp2X + cleatOffset; bx < convEndX; bx += 28) {
      ctx!.beginPath();
      ctx!.moveTo(bx, convY - drumR);
      ctx!.lineTo(bx, convY - drumR + 6);
      ctx!.stroke();
    }

    // Idler drum
    ctx!.beginPath();
    ctx!.arc(convEndX, convY, drumR - 4, 0, Math.PI * 2);
    ctx!.fillStyle = "#0f172a";
    ctx!.fill();
    ctx!.strokeStyle = "#cbd5e1";
    ctx!.lineWidth = 1.6;
    ctx!.stroke();
    ctx!.beginPath();
    ctx!.moveTo(convEndX, convY);
    ctx!.lineTo(convEndX + Math.cos(angDrum) * (drumR - 7), convY + Math.sin(angDrum) * (drumR - 7));
    ctx!.strokeStyle = "#38bdf8";
    ctx!.lineWidth = 2;
    ctx!.stroke();

    // Conveyor support legs
    ctx!.fillStyle = "#334155";
    ctx!.fillRect(sp2X - 6, convY + drumR, 12, baseLineY + 76 - (convY + drumR));
    ctx!.fillRect(convEndX - 6, convY + drumR, 12, baseLineY + 76 - (convY + drumR));

    // Moving load boxes on conveyor belt
    const boxSpacing = 74;
    const boxTravel = (t * (48 * (effV / 0.65))) % boxSpacing;
    for (let i = -1; i <= Math.ceil(beltLen / boxSpacing); i++) {
      const bx = sp2X + i * boxSpacing + boxTravel;
      if (bx < sp2X - 8 || bx > convEndX - 18) continue;
      const bounce = state.shockLoad ? Math.abs(Math.sin(t * 14 + i)) * 3.5 : 0;
      const bw = 30;
      const bh = 22;
      const by = convY - drumR - bh - bounce;
      ctx!.fillStyle = state.shockLoad ? "#ea580c" : "#0ea5e9";
      ctx!.strokeStyle = "#e0f2fe";
      ctx!.lineWidth = 1.2;
      ctx!.beginPath();
      ctx!.roundRect(bx, by, bw, bh, 3);
      ctx!.fill();
      ctx!.stroke();
      ctx!.fillStyle = "rgba(255,255,255,0.85)";
      ctx!.font = "600 9px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "center";
      ctx!.fillText("LOAD", bx + bw / 2, by + bh / 2 + 3);
    }

    // Component labels & live RPM / Torque callouts
    ctx!.textAlign = "center";
    const labels: [number, number, string, string][] = [
      [mx + mw / 2, my - 28, "4A132S4Y3", `${Math.round(m.speedRpm * ramp)} rpm · ${state.powerKw.toFixed(1)} kW`],
      [coupX, baseLineY - 40, lang === "en" ? "Pin Coupling" : "Khớp nối ĐH", `T₁ = ${effT1.toFixed(0)} N·m`],
      [gx + gw / 2, gy - 16, lang === "en" ? "2-Stage Gearbox" : "Hộp giảm tốc 2 cấp", `u = ${U_GB.toFixed(2)} · η = 0.94`],
      [(sp1X + sp2X) / 2, sp2Y - sp2R - 20, lang === "en" ? "Roller Chain" : "Xích con lăn", `Fₓ = ${effFx.toFixed(2)} kN`],
      [(sp2X + convEndX) / 2, convY - drumR - 42, lang === "en" ? "Conveyor Belt" : "Băng tải", `v = ${effV.toFixed(2)} m/s`],
    ];
    for (const [lx, ly, top, sub] of labels) {
      ctx!.fillStyle = "#e2e8f0";
      ctx!.font = "700 11px system-ui, -apple-system, sans-serif";
      ctx!.fillText(top, lx, ly);
      ctx!.fillStyle = "#38bdf8";
      ctx!.font = "600 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.fillText(sub, lx, ly + 13);
    }

    // Status pill inside canvas if Shock Load or Ramp is active
    if (state.shockLoad || state.startupRamp) {
      ctx!.fillStyle = state.shockLoad ? "rgba(234,88,12,0.22)" : "rgba(14,165,233,0.22)";
      ctx!.strokeStyle = state.shockLoad ? "#fb923c" : "#38bdf8";
      ctx!.lineWidth = 1.2;
      ctx!.beginPath();
      ctx!.roundRect(14, 14, 210, 26, 6);
      ctx!.fill();
      ctx!.stroke();
      ctx!.fillStyle = state.shockLoad ? "#fdba74" : "#bae6fd";
      ctx!.font = "700 11px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "left";
      ctx!.fillText(
        state.shockLoad
          ? "TRANSIENT SHOCK LOAD ACTIVE"
          : `STARTUP RAMP ${(ramp * 100).toFixed(0)}%`,
        24,
        31,
      );
    }
  }

  function drawScope(m: CaeMetrics): void {
    if (!scopeCanvas || !scopeCtx || state.study !== "mbd") return;
    const w = scopeCanvas.width;
    const h = scopeCanvas.height;
    scopeCtx.clearRect(0, 0, w, h);
    scopeCtx.fillStyle = "#090f1a";
    scopeCtx.fillRect(0, 0, w, h);

    // Subtle gridlines
    scopeCtx.strokeStyle = "rgba(148,163,184,0.1)";
    scopeCtx.lineWidth = 1;
    for (let y = h * 0.25; y < h; y += h * 0.25) {
      scopeCtx.beginPath();
      scopeCtx.moveTo(0, y);
      scopeCtx.lineTo(w, y);
      scopeCtx.stroke();
    }

    const drawSeries = (data: number[], maxVal: number, color: string): void => {
      if (maxVal <= 0) return;
      scopeCtx.beginPath();
      scopeCtx.strokeStyle = color;
      scopeCtx.lineWidth = 1.8;
      for (let i = 0; i < data.length; i++) {
        const x = (i / (data.length - 1)) * w;
        const y = h - 6 - Math.min(1, Math.max(0, data[i]! / maxVal)) * (h - 14);
        if (i === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
      scopeCtx.stroke();
    };

    drawSeries(histT3, Math.max(100, m.torque3Nm * 2.0), "#f59e0b");
    drawSeries(histFx, Math.max(2, m.chainTensionKn * 2.0), "#f87171");
    drawSeries(histT1, Math.max(40, m.torque1Nm * 2.2), "#38bdf8");
    drawSeries(histV, Math.max(1, m.beltSpeedMs * 1.5), "#34d399");

    // Legend strip
    scopeCtx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
    const items: [string, string][] = [
      ["T₁", "#38bdf8"],
      ["T₃", "#f59e0b"],
      ["Fₓ", "#f87171"],
      ["v", "#34d399"],
    ];
    let lx = 10;
    for (const [label, col] of items) {
      scopeCtx.fillStyle = col;
      scopeCtx.fillRect(lx, 8, 10, 3);
      scopeCtx.fillStyle = "#cbd5e1";
      scopeCtx.fillText(label, lx + 14, 13);
      lx += 48;
    }
  }

  /* ───────────────────── Study 2: FEA Structural (Von Mises) ───────────────────── */
  function drawFeaStudy(w: number, h: number, m: CaeMetrics): void {
    drawBackgroundGrid(ctx!, w, h);
    const maxScale = Math.ceil(m.sigmaVMMaxMPa / 20) * 20;

    // Gearbox housing silhouette mask bounds
    const padX = w * 0.1;
    const padY = h * 0.14;
    const gw = w - padX * 2;
    const gh = h - padY * 2;

    // Render contoured field inside gearbox cross-section using crisp cells
    const cell = state.mesh === "185k" ? 8 : state.mesh === "64k" ? 11 : 15;
    for (let x = padX; x < padX + gw; x += cell) {
      for (let y = padY; y < padY + gh; y += cell) {
        const nx = (x - padX) / gw;
        const ny = (y - padY) / gh;
        // Include shaft extensions & main gear body cross-section
        const inShaft = ny > 0.43 && ny < 0.57 && nx >= 0.02 && nx <= 0.98;
        const inGear1 = Math.hypot((nx - 0.37) * 1.45, ny - 0.5) < 0.34;
        const inGear2 = Math.hypot((nx - 0.62) * 1.45, ny - 0.5) < 0.40;
        const inHousing = nx > 0.16 && nx < 0.84 && ny > 0.16 && ny < 0.84;
        if (!inShaft && !inGear1 && !inGear2 && !inHousing) continue;

        const val = sampleFeaMPa(nx, ny, m);
        const norm = Math.min(1, val / Math.max(1, maxScale));
        const alpha = inShaft || inGear1 || inGear2 ? 0.92 : 0.24;
        ctx!.fillStyle = jetCss(norm, alpha);
        ctx!.fillRect(x, y, cell + 0.5, cell + 0.5);
      }
    }

    // Crisp structural outline
    ctx!.strokeStyle = "#e2e8f0";
    ctx!.lineWidth = 1.8;
    ctx!.strokeRect(padX + gw * 0.16, padY + gh * 0.16, gw * 0.68, gh * 0.68);
    // Shaft centerline
    ctx!.save();
    ctx!.setLineDash([8, 4]);
    ctx!.strokeStyle = "rgba(255,255,255,0.45)";
    ctx!.beginPath();
    ctx!.moveTo(padX, padY + gh * 0.5);
    ctx!.lineTo(padX + gw, padY + gh * 0.5);
    ctx!.stroke();
    ctx!.restore();

    // Optional FEA Triangular Mesh Wireframe Overlay
    if (state.showMesh) {
      const step = MESH_NODES[state.mesh].gridStep;
      ctx!.strokeStyle = "rgba(255,255,255,0.22)";
      ctx!.lineWidth = 0.7;
      for (let x = padX + gw * 0.16; x < padX + gw * 0.84; x += step) {
        for (let y = padY + gh * 0.16; y < padY + gh * 0.84; y += step) {
          ctx!.beginPath();
          ctx!.moveTo(x, y);
          ctx!.lineTo(x + step, y);
          ctx!.lineTo(x, y + step);
          ctx!.closePath();
          ctx!.stroke();
        }
      }
    }

    // Max stress marker callout (Ansys "MAX" flag)
    const maxX = padX + gw * 0.62;
    const maxY = padY + gh * 0.55;
    ctx!.beginPath();
    ctx!.arc(maxX, maxY, 6, 0, Math.PI * 2);
    ctx!.fillStyle = "#ffffff";
    ctx!.fill();
    ctx!.strokeStyle = "#dc2626";
    ctx!.lineWidth = 2;
    ctx!.stroke();

    ctx!.fillStyle = "#0f172a";
    ctx!.strokeStyle = "#ef4444";
    ctx!.lineWidth = 1.4;
    ctx!.beginPath();
    ctx!.roundRect(maxX + 12, maxY - 38, 152, 32, 5);
    ctx!.fill();
    ctx!.stroke();
    ctx!.fillStyle = "#fca5a5";
    ctx!.font = "700 10px ui-monospace, SFMono-Regular, monospace";
    ctx!.textAlign = "left";
    ctx!.fillText(`MAX σ_vM = ${m.sigmaVMMaxMPa.toFixed(1)} MPa`, maxX + 20, maxY - 23);
    ctx!.fillStyle = "#e2e8f0";
    ctx!.fillText(`SF = ${m.sfYield.toFixed(2)} (${state.material})`, maxX + 20, maxY - 11);

    // Keyway & tooth-root annotation
    ctx!.fillStyle = "#cbd5e1";
    ctx!.font = "600 11px ui-monospace, SFMono-Regular, monospace";
    ctx!.textAlign = "center";
    ctx!.fillText(`Stage 1 Mesh (z₁=${Z1}/z₂=${Z2})`, padX + gw * 0.37, padY + gh * 0.11);
    ctx!.fillText(`Stage 2 Mesh (z₃=${Z3}/z₄=${Z4})`, padX + gw * 0.62, padY + gh * 0.11);
    ctx!.fillText(`Output Keyway Concentration`, padX + gw * 0.78, padY + gh * 0.94);
  }

  /* ───────────────────── Study 3: Deflection & Modal ───────────────────── */
  function drawModalStudy(w: number, h: number, m: CaeMetrics, t: number): void {
    drawBackgroundGrid(ctx!, w, h);
    const padX = w * 0.1;
    const midY = h * 0.44;
    const span = w - padX * 2;
    const harmonic = Math.sin(t * (2.6 + state.modeIndex * 1.4));
    const ampPx = Math.min(82, (m.deflectionMaxMm / 0.09) * (state.deformScale / 50) * 32);

    // Undeformed dashed reference shaft
    ctx!.save();
    ctx!.setLineDash([7, 5]);
    ctx!.strokeStyle = "rgba(148,163,184,0.45)";
    ctx!.lineWidth = 2;
    ctx!.beginPath();
    ctx!.moveTo(padX, midY);
    ctx!.lineTo(padX + span, midY);
    ctx!.stroke();
    ctx!.restore();

    // Bearing supports (triangles)
    for (const bx of [padX + span * 0.12, padX + span * 0.88]) {
      ctx!.fillStyle = "#475569";
      ctx!.beginPath();
      ctx!.moveTo(bx, midY + 12);
      ctx!.lineTo(bx - 16, midY + 38);
      ctx!.lineTo(bx + 16, midY + 38);
      ctx!.closePath();
      ctx!.fill();
      ctx!.strokeStyle = "#94a3b8";
      ctx!.lineWidth = 1.4;
      ctx!.stroke();
    }

    // Animated deformed shaft centerline with jet contour coloring
    const segs = 72;
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const x0 = padX + u0 * span;
      const x1 = padX + u1 * span;
      const s0 = Math.sin(u0 * Math.PI * state.modeIndex);
      const s1 = Math.sin(u1 * Math.PI * state.modeIndex);
      const y0 = midY + s0 * ampPx * harmonic;
      const y1 = midY + s1 * ampPx * harmonic;
      const norm = Math.abs((s0 + s1) / 2);

      ctx!.strokeStyle = jetCss(norm);
      ctx!.lineWidth = 18;
      ctx!.lineCap = "round";
      ctx!.beginPath();
      ctx!.moveTo(x0, y0);
      ctx!.lineTo(x1, y1);
      ctx!.stroke();
    }

    // Resonance check horizontal bar chart at bottom
    const barX = padX;
    const barY = h * 0.74;
    const barW = span;
    const maxHz = 600;

    ctx!.fillStyle = "rgba(15,23,42,0.85)";
    ctx!.strokeStyle = "#334155";
    ctx!.lineWidth = 1.2;
    ctx!.beginPath();
    ctx!.roundRect(barX - 10, barY - 24, barW + 20, 74, 8);
    ctx!.fill();
    ctx!.stroke();

    ctx!.fillStyle = "#cbd5e1";
    ctx!.font = "700 11px ui-monospace, SFMono-Regular, monospace";
    ctx!.textAlign = "left";
    ctx!.fillText(
      `RESONANCE CHECK: f_z = ${m.fzMeshHz.toFixed(1)} Hz vs Eigenmodes f₁=${m.f1Hz.toFixed(0)} · f₂=${m.f2Hz.toFixed(0)} · f₃=${m.f3Hz.toFixed(0)} Hz`,
      barX,
      barY - 6,
    );

    // Axis track
    ctx!.fillStyle = "#1e293b";
    ctx!.fillRect(barX, barY + 14, barW, 12);

    const markers: [number, string, string][] = [
      [m.f1Hz, "f₁", "#38bdf8"],
      [m.f2Hz, "f₂", "#60a5fa"],
      [m.f3Hz, "f₃", "#818cf8"],
      [m.fzMeshHz, "f_z", m.resonanceSafe ? "#22c55e" : "#ef4444"],
    ];
    for (const [hz, lbl, col] of markers) {
      const mx = barX + Math.min(1, hz / maxHz) * barW;
      ctx!.fillStyle = col;
      ctx!.fillRect(mx - 2.5, barY + 6, 5, 28);
      ctx!.font = "700 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "center";
      ctx!.fillText(`${lbl} (${hz.toFixed(0)})`, mx, barY + 46);
    }

    // Callout for δ_max
    ctx!.fillStyle = "#e2e8f0";
    ctx!.font = "700 12px ui-monospace, SFMono-Regular, monospace";
    ctx!.textAlign = "left";
    ctx!.fillText(
      `δ_max = ${m.deflectionMaxMm.toFixed(3)} mm (allow ≤ ${m.deflectionAllowMm.toFixed(3)} mm) · Scale ${state.deformScale}×`,
      padX,
      28,
    );
  }

  /* ───────────────────── Study 4: Thermal & Oil Splash CFD ───────────────────── */
  function drawThermalStudy(w: number, h: number, m: CaeMetrics, t: number): void {
    drawBackgroundGrid(ctx!, w, h);
    const padX = w * 0.1;
    const padY = h * 0.12;
    const gw = w - padX * 2;
    const gh = h - padY * 2;
    const maxC = Math.max(90, Math.ceil(m.bearingTempC / 5) * 5);

    const cell = 11;
    for (let x = padX; x < padX + gw; x += cell) {
      for (let y = padY; y < padY + gh; y += cell) {
        const nx = (x - padX) / gw;
        const ny = (y - padY) / gh;
        if (nx < 0.08 || nx > 0.92 || ny < 0.08 || ny > 0.92) continue;
        const tempC = sampleThermalC(nx, ny, m);
        const norm = (tempC - AMBIENT_C) / Math.max(1, maxC - AMBIENT_C);
        ctx!.fillStyle = jetCss(norm, 0.72);
        ctx!.fillRect(x, y, cell + 0.5, cell + 0.5);
      }
    }

    // Housing outline
    ctx!.strokeStyle = "#cbd5e1";
    ctx!.lineWidth = 2;
    ctx!.strokeRect(padX + gw * 0.08, padY + gh * 0.08, gw * 0.84, gh * 0.84);

    // Animated oil splash velocity streamlines
    ctx!.save();
    for (let s = 0; s < 14; s++) {
      const phase = ((t * 0.65 + s / 14) % 1);
      const startX = padX + gw * (0.28 + (s % 5) * 0.10);
      const startY = padY + gh * 0.82;
      const archX = startX + Math.sin(s * 1.4) * gw * 0.14;
      const archY = padY + gh * (0.22 + (s % 3) * 0.12);
      const px = (1 - phase) * startX + phase * archX;
      const py = (1 - phase) * startY + phase * archY - Math.sin(phase * Math.PI) * 28;
      ctx!.beginPath();
      ctx!.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx!.fillStyle = "rgba(255,255,255,0.85)";
      ctx!.fill();
    }
    ctx!.restore();

    // Oil sump band
    ctx!.strokeStyle = "rgba(251,191,36,0.75)";
    ctx!.lineWidth = 1.6;
    ctx!.setLineDash([6, 4]);
    ctx!.beginPath();
    ctx!.moveTo(padX + gw * 0.08, padY + gh * 0.76);
    ctx!.lineTo(padX + gw * 0.92, padY + gh * 0.76);
    ctx!.stroke();
    ctx!.setLineDash([]);

    ctx!.fillStyle = "#0f172a";
    ctx!.strokeStyle = m.oilTempC > ALLOWABLE_OIL_C ? "#ef4444" : "#22c55e";
    ctx!.lineWidth = 1.5;
    ctx!.beginPath();
    ctx!.roundRect(padX + 18, padY + 18, 260, 42, 6);
    ctx!.fill();
    ctx!.stroke();
    ctx!.fillStyle = "#e2e8f0";
    ctx!.font = "700 11px ui-monospace, SFMono-Regular, monospace";
    ctx!.textAlign = "left";
    ctx!.fillText(`T_oil = ${m.oilTempC.toFixed(1)} °C / ${ALLOWABLE_OIL_C} °C max`, padX + 28, padY + 35);
    ctx!.fillStyle = "#38bdf8";
    ctx!.fillText(`P_loss = ${m.powerLossW.toFixed(0)} W · T_brg = ${m.bearingTempC.toFixed(1)} °C`, padX + 28, padY + 51);
  }

  /* ───────────────────── Study 5: Fatigue S-N (ISO 6336) ───────────────────── */
  function drawFatigueStudy(w: number, h: number, m: CaeMetrics): void {
    drawBackgroundGrid(ctx!, w, h);
    const mat = MATERIALS[state.material];
    const padL = 78;
    const padR = 46;
    const padT = 44;
    const padB = 56;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const maxS = 1400;

    // Axes & log grid (10^4 .. 10^9)
    ctx!.strokeStyle = "rgba(148,163,184,0.22)";
    ctx!.lineWidth = 1;
    for (let e = 4; e <= 9; e++) {
      const gx = padL + ((e - 4) / 5) * pw;
      ctx!.beginPath();
      ctx!.moveTo(gx, padT);
      ctx!.lineTo(gx, padT + ph);
      ctx!.stroke();
      ctx!.fillStyle = "#94a3b8";
      ctx!.font = "600 11px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "center";
      ctx!.fillText(`10^${e}`, gx, padT + ph + 20);
    }

    for (let s = 0; s <= maxS; s += 200) {
      const gy = padT + ph - (s / maxS) * ph;
      ctx!.beginPath();
      ctx!.moveTo(padL, gy);
      ctx!.lineTo(padL + pw, gy);
      ctx!.stroke();
      ctx!.fillStyle = "#94a3b8";
      ctx!.textAlign = "right";
      ctx!.fillText(`${s}`, padL - 10, gy + 4);
    }

    // Contact S-N curve (σ_Hlim)
    const drawCurve = (lim: number, kneeExp: number, color: string, label: string): void => {
      ctx!.beginPath();
      ctx!.strokeStyle = color;
      ctx!.lineWidth = 2.6;
      for (let i = 0; i <= 100; i++) {
        const exp = 4 + (i / 100) * 5;
        const stress = exp < kneeExp ? lim * Math.pow(10, (kneeExp - exp) * 0.11) : lim;
        const x = padL + ((exp - 4) / 5) * pw;
        const y = padT + ph - Math.min(1, stress / maxS) * ph;
        if (i === 0) ctx!.moveTo(x, y);
        else ctx!.lineTo(x, y);
      }
      ctx!.stroke();
      const ly = padT + ph - Math.min(1, lim / maxS) * ph;
      ctx!.fillStyle = color;
      ctx!.font = "700 11px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "right";
      ctx!.fillText(`${label} = ${lim} MPa`, padL + pw - 6, ly - 8);
    };

    drawCurve(mat.sigmaHlimMPa, 7.2, "#38bdf8", "σ_Hlim");
    drawCurve(mat.sigmaFlimMPa, 6.48, "#f59e0b", "σ_Flim");

    // Plot operating point (10^7 design life cycles)
    const opX = padL + ((7.0 - 4) / 5) * pw;
    const drawOp = (val: number, col: string, lbl: string): void => {
      const opY = padT + ph - Math.min(1, val / maxS) * ph;
      ctx!.beginPath();
      ctx!.arc(opX, opY, 6, 0, Math.PI * 2);
      ctx!.fillStyle = col;
      ctx!.fill();
      ctx!.strokeStyle = "#ffffff";
      ctx!.lineWidth = 1.6;
      ctx!.stroke();
      ctx!.fillStyle = "#e2e8f0";
      ctx!.font = "700 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "left";
      ctx!.fillText(`${lbl}: ${val.toFixed(0)} MPa`, opX + 10, opY + 4);
    };

    drawOp(m.sigmaHMPa, "#22c55e", "σ_H");
    drawOp(m.sigmaFMPa, "#f97316", "σ_F");

    ctx!.fillStyle = "#e2e8f0";
    ctx!.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx!.textAlign = "center";
    ctx!.fillText("Stress Cycles N (log scale) · ISO 6336 Endurance", padL + pw / 2, h - 14);
    ctx!.save();
    ctx!.translate(20, padT + ph / 2);
    ctx!.rotate(-Math.PI / 2);
    ctx!.fillText("Allowable / Operating Stress (MPa)", 0, 0);
    ctx!.restore();
  }

  /* ───────────────────── Study 6: Control & Plant (MATLAB / Simulink) ───────────────────── */
  function drawControlStudy(w: number, h: number): void {
    drawBackgroundGrid(ctx!, w, h);
    const ctrl = lastControl;
    const padL = 74;
    const padR = 72;
    const padT = 50;
    const padB = 56;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const maxOmega = Math.max(100, Math.ceil((ctrl.omegaRef * 1.38) / 25) * 25);
    const maxU = Math.max(40, Math.ceil((ctrl.uMax * 1.05) / 20) * 20);

    const xOfT = (t: number): number => padL + (t / ctrl.tEnd) * pw;
    const yOfW = (omega: number): number => padT + ph - Math.min(1.02, Math.max(-0.02, omega / maxOmega)) * ph;
    const yOfU = (u: number): number => padT + ph - Math.min(1.02, Math.max(0, (u + maxU * 0.25) / (maxU * 1.25))) * ph;

    // Plot area subtle card fill
    ctx!.fillStyle = "rgba(9, 15, 26, 0.78)";
    ctx!.fillRect(padL, padT, pw, ph);

    // ±2% settling band around ω_ref (from tStep to tEnd)
    const bandTop = yOfW(ctrl.omegaRef * 1.02);
    const bandBot = yOfW(ctrl.omegaRef * 0.98);
    ctx!.fillStyle = "rgba(34, 197, 94, 0.11)";
    ctx!.fillRect(xOfT(ctrl.tStep), bandTop, pw - (xOfT(ctrl.tStep) - padL), Math.max(2, bandBot - bandTop));

    // Vertical time grid (0.0 .. 2.5 s)
    ctx!.strokeStyle = "rgba(148,163,184,0.16)";
    ctx!.lineWidth = 1;
    for (let t = 0; t <= ctrl.tEnd + 0.001; t += 0.25) {
      const gx = xOfT(t);
      ctx!.beginPath();
      ctx!.moveTo(gx, padT);
      ctx!.lineTo(gx, padT + ph);
      ctx!.stroke();
      ctx!.fillStyle = "#94a3b8";
      ctx!.font = "600 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "center";
      ctx!.fillText(`${t.toFixed(2)}`, gx, padT + ph + 18);
    }

    // Horizontal grid & left axis (ω rad/s)
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
      const val = (maxOmega * i) / yTicks;
      const gy = padT + ph - (i / yTicks) * ph;
      ctx!.beginPath();
      ctx!.moveTo(padL, gy);
      ctx!.lineTo(padL + pw, gy);
      ctx!.stroke();
      ctx!.fillStyle = "#38bdf8";
      ctx!.font = "600 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "right";
      ctx!.fillText(`${val.toFixed(0)}`, padL - 10, gy + 3);

      // Right axis ticks for control current u(t)
      const uTickVal = -maxU * 0.25 + ((maxU * 1.25) * i) / yTicks;
      ctx!.fillStyle = "#fbbf24";
      ctx!.textAlign = "left";
      ctx!.fillText(`${uTickVal.toFixed(0)}`, padL + pw + 8, gy + 3);
    }

    // Plot border
    ctx!.strokeStyle = "rgba(148,163,184,0.42)";
    ctx!.lineWidth = 1.2;
    ctx!.strokeRect(padL, padT, pw, ph);

    // Optional disturbance step marker line
    if (state.disturbanceStep) {
      const dx = xOfT(ctrl.tDisturb);
      ctx!.save();
      ctx!.setLineDash([5, 4]);
      ctx!.strokeStyle = "#f97316";
      ctx!.lineWidth = 1.6;
      ctx!.beginPath();
      ctx!.moveTo(dx, padT);
      ctx!.lineTo(dx, padT + ph);
      ctx!.stroke();
      ctx!.restore();
      ctx!.fillStyle = "#fdba74";
      ctx!.font = "700 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "left";
      ctx!.fillText(`T_dist @ ${ctrl.tDisturb.toFixed(2)} s`, dx + 6, padT + 14);
    }

    // Secondary curve: Control torque/current u(t)
    ctx!.beginPath();
    ctx!.strokeStyle = "rgba(251, 191, 36, 0.78)";
    ctx!.lineWidth = 1.6;
    for (let i = 0; i < ctrl.samples.length; i++) {
      const pt = ctrl.samples[i]!;
      const x = xOfT(pt.t);
      const y = yOfU(pt.u);
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.stroke();

    // Reference step dashed line ω_ref
    ctx!.save();
    ctx!.setLineDash([7, 5]);
    ctx!.strokeStyle = "rgba(248, 250, 252, 0.78)";
    ctx!.lineWidth = 1.8;
    ctx!.beginPath();
    for (let i = 0; i < ctrl.samples.length; i++) {
      const pt = ctrl.samples[i]!;
      const x = xOfT(pt.t);
      const y = yOfW(pt.ref);
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.stroke();
    ctx!.restore();

    // Primary curve: Actual shaft response ω(t)
    ctx!.beginPath();
    ctx!.strokeStyle = "#38bdf8";
    ctx!.lineWidth = 2.8;
    for (let i = 0; i < ctrl.samples.length; i++) {
      const pt = ctrl.samples[i]!;
      const x = xOfT(pt.t);
      const y = yOfW(pt.omega);
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.stroke();

    // Mark peak overshoot point if OS > 0.5%
    if (ctrl.overshootPct > 0.5) {
      let peakPt = ctrl.samples[0]!;
      for (const pt of ctrl.samples) {
        if (pt.t >= ctrl.tStep && pt.omega > peakPt.omega) peakPt = pt;
      }
      const px = xOfT(peakPt.t);
      const py = yOfW(peakPt.omega);
      ctx!.beginPath();
      ctx!.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx!.fillStyle = "#f43f5e";
      ctx!.fill();
      ctx!.strokeStyle = "#ffffff";
      ctx!.lineWidth = 1.4;
      ctx!.stroke();
      ctx!.fillStyle = "#fda4af";
      ctx!.font = "700 10px ui-monospace, SFMono-Regular, monospace";
      ctx!.textAlign = "left";
      ctx!.fillText(`Peak +${ctrl.overshootPct.toFixed(1)}%`, px + 7, py - 4);
    }

    // Hover crosshair & live dot on ω(t)
    if (hoverPos && canvas) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const cx = ((hoverPos.x - rect.left) / rect.width) * w;
        if (cx >= padL && cx <= padL + pw) {
          const tHover = ((cx - padL) / pw) * ctrl.tEnd;
          const idx = Math.min(ctrl.samples.length - 1, Math.max(0, Math.round(tHover / CONTROL_DT)));
          const pt = ctrl.samples[idx]!;
          const hx = xOfT(pt.t);
          const hy = yOfW(pt.omega);
          ctx!.save();
          ctx!.setLineDash([3, 3]);
          ctx!.strokeStyle = "rgba(56,189,248,0.55)";
          ctx!.lineWidth = 1;
          ctx!.beginPath();
          ctx!.moveTo(hx, padT);
          ctx!.lineTo(hx, padT + ph);
          ctx!.stroke();
          ctx!.restore();
          ctx!.beginPath();
          ctx!.arc(hx, hy, 5, 0, Math.PI * 2);
          ctx!.fillStyle = "#38bdf8";
          ctx!.fill();
          ctx!.strokeStyle = "#fff";
          ctx!.lineWidth = 1.6;
          ctx!.stroke();
        }
      }
    }

    // Legend bar (top)
    ctx!.font = "600 11px ui-monospace, SFMono-Regular, monospace";
    const items: [string, string, boolean][] = [
      [`ω_ref (${ctrl.omegaRef.toFixed(1)} rad/s)`, "#f8fafc", true],
      ["ω(t) Shaft Speed", "#38bdf8", false],
      ["u(t) Control Current (A)", "#fbbf24", false],
      ["±2% Band", "#22c55e", false],
    ];
    let lx = padL;
    for (const [label, col, dashed] of items) {
      ctx!.save();
      ctx!.strokeStyle = col;
      ctx!.lineWidth = 2.4;
      if (dashed) ctx!.setLineDash([5, 3]);
      ctx!.beginPath();
      ctx!.moveTo(lx, 24);
      ctx!.lineTo(lx + 18, 24);
      ctx!.stroke();
      ctx!.restore();
      ctx!.fillStyle = "#e2e8f0";
      ctx!.textAlign = "left";
      ctx!.fillText(label, lx + 23, 28);
      lx += label.length * 6.9 + 40;
    }

    // Compact live metrics badge inside plot bottom-right
    const hudW = 248;
    const hudH = 62;
    const hudX = padL + pw - hudW - 10;
    const hudY = padT + ph - hudH - 10;
    ctx!.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx!.strokeStyle = "rgba(56, 189, 248, 0.42)";
    ctx!.lineWidth = 1.2;
    ctx!.beginPath();
    ctx!.roundRect(hudX, hudY, hudW, hudH, 6);
    ctx!.fill();
    ctx!.stroke();
    ctx!.font = "700 10px ui-monospace, SFMono-Regular, monospace";
    ctx!.textAlign = "left";
    ctx!.fillStyle = "#38bdf8";
    ctx!.fillText(`t_r = ${ctrl.riseTimeS.toFixed(3)} s`, hudX + 12, hudY + 21);
    ctx!.fillText(`t_s = ${ctrl.settlingTimeS.toFixed(3)} s`, hudX + 12, hudY + 41);
    ctx!.fillStyle = ctrl.overshootPct <= 15 ? "#34d399" : "#fda4af";
    ctx!.fillText(`%OS = ${ctrl.overshootPct.toFixed(1)} %`, hudX + 126, hudY + 21);
    ctx!.fillStyle = "#e2e8f0";
    ctx!.fillText(`e_ss = ${ctrl.steadyStateErrPct.toFixed(2)} %`, hudX + 126, hudY + 41);

    // Axis titles
    ctx!.fillStyle = "#cbd5e1";
    ctx!.font = "700 11px system-ui, -apple-system, sans-serif";
    ctx!.textAlign = "center";
    ctx!.fillText("Time t (s) · Closed-Loop Step Response (MATLAB / Simulink)", padL + pw / 2, h - 14);
    ctx!.save();
    ctx!.translate(18, padT + ph / 2);
    ctx!.rotate(-Math.PI / 2);
    ctx!.fillStyle = "#38bdf8";
    ctx!.fillText("Angular Speed ω (rad/s)", 0, 0);
    ctx!.restore();
    ctx!.save();
    ctx!.translate(w - 16, padT + ph / 2);
    ctx!.rotate(Math.PI / 2);
    ctx!.fillStyle = "#fbbf24";
    ctx!.fillText("Control Input u (A)", 0, 0);
    ctx!.restore();
  }

  function renderFrame(): void {
    const m = computeMetrics(state);
    const w = canvas!.width;
    const h = canvas!.height;
    switch (state.study) {
      case "mbd":
        drawMbdStudy(w, h, m, simTime);
        drawScope(m);
        break;
      case "fea":
        drawFeaStudy(w, h, m);
        break;
      case "modal":
        drawModalStudy(w, h, m, simTime);
        break;
      case "thermal":
        drawThermalStudy(w, h, m, simTime);
        break;
      case "fatigue":
        drawFatigueStudy(w, h, m);
        break;
      case "control":
        drawControlStudy(w, h);
        break;
    }
  }

  function tick(now: number): void {
    const dt = Math.min(0.05, (now - lastFrameMs) / 1000);
    lastFrameMs = now;
    if (state.playing) {
      simTime += dt;
      const ramp = state.startupRamp ? Math.min(1, Math.max(0.12, (simTime - rampStart) / 2.2)) : 1;
      const radPerSec = (state.speedRpm / 60) * 0.42 * ramp;
      motorAngle += dt * radPerSec * Math.PI * 2;
    }
    renderFrame();
    rafId = window.requestAnimationFrame(tick);
  }

  function computeProbe(clientX: number, clientY: number): ProbeInfo | null {
    const rect = canvas!.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null;
    const m = computeMetrics(state);
    const xMm = nx * 588;
    const yMm = ny * 320;
    if (state.study === "fea") {
      const val = sampleFeaMPa(nx, ny, m);
      return { nx, ny, xMm, yMm, valueLabel: `σ = ${val.toFixed(1)} MPa`, extra: `SF = ${(MATERIALS[state.material].yieldMPa / Math.max(1, val)).toFixed(2)}` };
    }
    if (state.study === "thermal") {
      const val = sampleThermalC(nx, ny, m);
      return { nx, ny, xMm, yMm, valueLabel: `T = ${val.toFixed(1)} °C`, extra: val > ALLOWABLE_OIL_C ? "Above limit" : "OK" };
    }
    if (state.study === "modal") {
      const val = Math.abs(Math.sin(nx * Math.PI * state.modeIndex)) * m.deflectionMaxMm;
      return { nx, ny, xMm, yMm, valueLabel: `δ = ${val.toFixed(3)} mm`, extra: `Mode ${state.modeIndex}` };
    }
    if (state.study === "fatigue") {
      const exp = 4 + nx * 5;
      const stress = (1 - ny) * 1400;
      return { nx, ny, xMm, yMm, valueLabel: `σ ≈ ${stress.toFixed(0)} MPa`, extra: `N ≈ 10^${exp.toFixed(1)}` };
    }
    if (state.study === "control") {
      const w = canvas!.width;
      const padL = 74;
      const padR = 72;
      const pw = w - padL - padR;
      const frac = Math.max(0, Math.min(1, (nx * w - padL) / Math.max(1, pw)));
      const tHover = frac * lastControl.tEnd;
      const idx = Math.min(lastControl.samples.length - 1, Math.max(0, Math.round(tHover / CONTROL_DT)));
      const pt = lastControl.samples[idx]!;
      return {
        nx,
        ny,
        xMm,
        yMm,
        valueLabel: `ω(${pt.t.toFixed(2)}s) = ${pt.omega.toFixed(1)} rad/s`,
        extra: `e = ${pt.error.toFixed(1)} · u = ${pt.u.toFixed(1)} A`,
      };
    }
    return { nx, ny, xMm, yMm, valueLabel: `T₃ = ${m.torque3Nm.toFixed(1)} N·m`, extra: `v = ${m.beltSpeedMs.toFixed(2)} m/s` };
  }

  const onMouseMove = (e: MouseEvent): void => {
    const info = computeProbe(e.clientX, e.clientY);
    if (!info || !probeEl) return;
    hoverPos = { x: e.clientX, y: e.clientY };
    probeEl.hidden = false;
    probeEl.style.left = `${Math.min(72, Math.max(2, info.nx * 100 + 2))}%`;
    probeEl.style.top = `${Math.min(80, Math.max(4, info.ny * 100 - 12))}%`;
    probeEl.innerHTML = `<strong>${info.valueLabel}</strong><span>${info.extra} · (${info.xMm.toFixed(0)}, ${info.yMm.toFixed(0)} mm)</span>`;
  };

  const onMouseLeave = (): void => {
    hoverPos = null;
    if (probeEl) probeEl.hidden = true;
  };

  function runSolver(): void {
    if (state.solving) return;
    state.solving = true;
    state.residualExp = -2;
    if (solverOverlayEl) solverOverlayEl.hidden = false;
    if (solveTimer) clearInterval(solveTimer);
    solveTimer = setInterval(() => {
      state.residualExp -= 0.5;
      const pct = Math.min(100, ((-state.residualExp - 2) / 4) * 100);
      if (resFillEl) resFillEl.style.width = `${pct.toFixed(0)}%`;
      const txt = `1.00e${Math.round(state.residualExp)}`;
      if (resTextEl) resTextEl.textContent = `Residual: 1.00e-2 → ${txt}`;
      if (metaResEl) metaResEl.textContent = `${txt}`;
      if (state.residualExp <= -6) {
        if (solveTimer) clearInterval(solveTimer);
        solveTimer = null;
        state.solving = false;
        state.lastSolvedAt = lang === "en" ? "Converged" : "Đã hội tụ";
        if (metaResEl) metaResEl.textContent = "1.00e-6 OK";
        setTimeout(() => {
          if (solverOverlayEl) solverOverlayEl.hidden = true;
        }, 280);
        syncUi();
      }
    }, 110);
  }

  function exportCsv(): void {
    const m = computeMetrics(state);
    const rows = [
      ["Parameter", "Value", "Unit", "Notes"],
      ["Machine", profile.title, "", profile.slug],
      ["Material", MATERIALS[state.material].label, "", ""],
      ["Mesh Density", MESH_NODES[state.mesh].elements, "tet elements", state.mesh],
      ["Input Power P", m.powerKw.toFixed(2), "kW", ""],
      ["Input Speed n1", m.speedRpm.toFixed(0), "rpm", ""],
      ["Input Torque T1", m.torque1Nm.toFixed(2), "N.m", ""],
      ["Output Torque T3", m.torque3Nm.toFixed(2), "N.m", `u=${U_GB.toFixed(2)}`],
      ["Chain Tension Fx", m.chainTensionKn.toFixed(3), "kN", `u_x=${U_CHAIN}`],
      ["Conveyor Belt Speed v", m.beltSpeedMs.toFixed(3), "m/s", ""],
      ["Von Mises Max Stress", m.sigmaVMMaxMPa.toFixed(2), "MPa", `SF=${m.sfYield.toFixed(2)}`],
      ["Contact Stress sigma_H", m.sigmaHMPa.toFixed(2), "MPa", `S_H=${m.sfH.toFixed(2)}`],
      ["Bending Stress sigma_F", m.sigmaFMPa.toFixed(2), "MPa", `S_F=${m.sfF.toFixed(2)}`],
      ["Max Shaft Deflection", m.deflectionMaxMm.toFixed(4), "mm", `Limit=${m.deflectionAllowMm.toFixed(4)}`],
      ["Natural Frequencies f1/f2/f3", `${m.f1Hz.toFixed(1)}/${m.f2Hz.toFixed(1)}/${m.f3Hz.toFixed(1)}`, "Hz", `f_z=${m.fzMeshHz.toFixed(1)} Hz`],
      ["Power Loss P_loss", m.powerLossW.toFixed(1), "W", `eta=${ETA_GB}`],
      ["Peak Oil Temp T_oil", m.oilTempC.toFixed(1), "C", `Limit=${ALLOWABLE_OIL_C} C`],
      ["Bearing Life L10h", Math.round(m.l10hHours), "hours", ""],
      ["PID Gains (Kp/Ki/Kd)", `${state.kp.toFixed(2)}/${state.ki.toFixed(2)}/${state.kd.toFixed(2)}`, "", `Disturbance=${state.disturbanceStep ? "ON@1.35s" : "OFF"}`],
      ["Control Rise Time t_r", lastControl.riseTimeS.toFixed(3), "s", "10% to 90% w_ref"],
      ["Control Overshoot %OS", lastControl.overshootPct.toFixed(2), "%", ""],
      ["Control Settling Time t_s", lastControl.settlingTimeS.toFixed(3), "s", "+/-2% band"],
      ["Control Steady-State Error e_ss", lastControl.steadyStateErrPct.toFixed(2), "%", ""],
      ["Engineering Verdict", m.verdict.toUpperCase(), "", ""],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
    downloadCsv(`${profile.slug}-cae-report.csv`, csv);
  }

  const onClick = (e: Event): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const studyBtn = target.closest<HTMLButtonElement>("[data-cae-study]");
    if (studyBtn?.dataset.caeStudy) {
      state.study = studyBtn.dataset.caeStudy as CaeStudyId;
      syncUi();
      return;
    }
    const meshBtn = target.closest<HTMLButtonElement>("[data-cae-mesh]");
    if (meshBtn?.dataset.caeMesh) {
      state.mesh = meshBtn.dataset.caeMesh as CaeMeshDensity;
      syncUi();
      return;
    }
    const modeBtn = target.closest<HTMLButtonElement>("[data-cae-mode]");
    if (modeBtn?.dataset.caeMode) {
      state.modeIndex = Number(modeBtn.dataset.caeMode) as 1 | 2 | 3;
      syncUi();
      return;
    }
    if (target.closest("[data-cae-run]")) {
      runSolver();
      return;
    }
    if (target.closest("[data-cae-export]")) {
      exportCsv();
      return;
    }
    const playBtn = target.closest<HTMLButtonElement>("[data-cae-play]");
    if (playBtn) {
      state.playing = !state.playing;
      playBtn.classList.toggle("is-active", state.playing);
      playBtn.setAttribute("aria-pressed", String(state.playing));
      playBtn.textContent = state.playing
        ? lang === "en"
          ? "❚❚ Pause"
          : "❚❚ Tạm dừng"
        : lang === "en"
          ? "▶ Play"
          : "▶ Chạy";
      return;
    }
    const shockBtn = target.closest<HTMLButtonElement>("[data-cae-shock]");
    if (shockBtn) {
      state.shockLoad = !state.shockLoad;
      shockBtn.classList.toggle("is-active", state.shockLoad);
      shockBtn.setAttribute("aria-pressed", String(state.shockLoad));
      return;
    }
    const rampBtn = target.closest<HTMLButtonElement>("[data-cae-ramp]");
    if (rampBtn) {
      state.startupRamp = !state.startupRamp;
      if (state.startupRamp) rampStart = simTime;
      rampBtn.classList.toggle("is-active", state.startupRamp);
      rampBtn.setAttribute("aria-pressed", String(state.startupRamp));
    }
  };

  const onInput = (e: Event): void => {
    const target = e.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) return;
    if (target.matches("[data-cae-power]")) {
      state.powerKw = Number(target.value);
      syncUi();
    } else if (target.matches("[data-cae-speed]")) {
      state.speedRpm = Number(target.value);
      syncUi();
    } else if (target.matches("[data-cae-deform]")) {
      state.deformScale = Number(target.value);
      syncUi();
    } else if (target.matches("[data-cae-material]")) {
      state.material = target.value as CaeMaterialId;
      syncUi();
    } else if (target.matches("[data-cae-show-mesh]")) {
      state.showMesh = (target as HTMLInputElement).checked;
    } else if (target.matches("[data-cae-kp]")) {
      state.kp = Number(target.value);
      syncUi();
    } else if (target.matches("[data-cae-ki]")) {
      state.ki = Number(target.value);
      syncUi();
    } else if (target.matches("[data-cae-kd]")) {
      state.kd = Number(target.value);
      syncUi();
    } else if (target.matches("[data-cae-disturb]")) {
      state.disturbanceStep = (target as HTMLInputElement).checked;
      syncUi();
    }
  };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("change", onInput);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mouseleave", onMouseLeave);

  // Seed telemetry ring buffer with realistic initial steady-state
  const initM = computeMetrics(state);
  histT1.fill(initM.torque1Nm);
  histT3.fill(initM.torque3Nm);
  histFx.fill(initM.chainTensionKn);
  histV.fill(initM.beltSpeedMs);

  syncUi();
  if (hoverPos) hoverPos = null;
  rafId = window.requestAnimationFrame(tick);

  return (): void => {
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    if (solveTimer !== null) clearInterval(solveTimer);
    root.removeEventListener("click", onClick);
    root.removeEventListener("input", onInput);
    root.removeEventListener("change", onInput);
    canvas.removeEventListener("mousemove", onMouseMove);
    canvas.removeEventListener("mouseleave", onMouseLeave);
  };
}
