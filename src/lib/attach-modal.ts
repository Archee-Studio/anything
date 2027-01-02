import type { MachineProfile } from "../data/machines";
import { triggerFileDownload } from "./exporters";
import { escapeHtml } from "./html";

type DrawerTabId = "matlab" | "urdf" | "motor" | "github";

type AttachmentItem =
  | {
      id: string;
      kind: "matlab";
      createdAt: string;
      note: string;
    }
  | {
      id: string;
      kind: "motor";
      createdAt: string;
      flange: string;
      encoderCpr: string;
      bus: string;
      supply: string;
    }
  | {
      id: string;
      kind: "github";
      createdAt: string;
      url: string;
      branch: string;
      note: string;
    };

const STORAGE_PREFIX = "archee-attachments-v1:";
const STYLE_ID = "archee-attach-drawer-styles";
const ROOT_ID = "archee-attach-drawer-root";

function storageKey(slug: string): string {
  return `${STORAGE_PREFIX}${slug}`;
}

function readAttachments(slug: string): AttachmentItem[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttachmentItem[]) : [];
  } catch {
    return [];
  }
}

function writeAttachments(slug: string, items: AttachmentItem[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(storageKey(slug), JSON.stringify(items));
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
}

export function getSavedAttachmentsCount(slug: string): number {
  return readAttachments(slug).length;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function sanitizeIdent(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^_+/, "");
  if (!cleaned) return "archee_machine";
  return /^[0-9]/.test(cleaned) ? `m_${cleaned}` : cleaned;
}

function sanitizeMatlabString(raw: string): string {
  return raw.replace(/'/g, "''").replace(/\r?\n/g, " ");
}

function escapeXml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function parseEnvelopeMeters(envelope: string): { x: number; y: number; z: number; estimated: boolean } {
  const lower = envelope.toLowerCase();
  const isMeters = /\bm\b/.test(lower) && !/\bmm\b/.test(lower);
  const isCm = /\bcm\b/.test(lower);
  const nums = (envelope.match(/\d+(?:[.,]\d+)?/g) ?? [])
    .map((n) => Number.parseFloat(n.replace(",", ".")))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (nums.length >= 3) {
    const scale = isMeters ? 1 : isCm ? 0.01 : 0.001;
    return {
      x: Math.max(0.01, nums[0]! * scale),
      y: Math.max(0.01, nums[1]! * scale),
      z: Math.max(0.01, nums[2]! * scale),
      estimated: false,
    };
  }
  return { x: 0.4, y: 0.3, z: 0.25, estimated: true };
}

function parseNumericSpec(profile: MachineProfile, pattern: RegExp): number | null {
  const specs = profile.principle?.specs ?? [];
  for (const [k, v] of specs) {
    if (!pattern.test(k)) continue;
    const match = v.replace(/,/g, ".").match(/(\d+(?:\.\d+)?)/);
    if (!match?.[1]) continue;
    const num = Number.parseFloat(match[1]);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return null;
}

function deriveDynamicsAndCbfParams(profile: MachineProfile) {
  const mass = Number.isFinite(profile.massKg) && profile.massKg > 0 ? profile.massKg : 1.0;
  const dims = parseEnvelopeMeters(profile.envelope || "");

  // Detect linear/prismatic actuation from slug/title/type; default to revolute.
  const text = `${profile.slug} ${profile.title} ${profile.machineType}`.toLowerCase();
  const isPrismatic = /\b(linear|prismatic|slider|carriage|hydraulic\s*press|jack|actuator|cylinder|gantry|piston|tời\s*kéo\s*thẳng|ép\s*thủy\s*lực|kích)\b/.test(text);
  const jointType: "revolute" | "prismatic" = isPrismatic ? "prismatic" : "revolute";

  // Mass decomposition (conserves total machine mass exactly).
  const baseMass = mass * 0.65;
  const inputMass = mass * 0.15;
  const outputMass = mass * 0.20;

  // Base housing cuboid inertia: I = (m/12)*(b^2 + c^2)
  const baseIxx = (1 / 12) * baseMass * (dims.y * dims.y + dims.z * dims.z);
  const baseIyy = (1 / 12) * baseMass * (dims.x * dims.x + dims.z * dims.z);
  const baseIzz = (1 / 12) * baseMass * (dims.x * dims.x + dims.y * dims.y);

  // Input shaft solid cylinder (local axis = Z):
  // Izz = (1/2) * m * r^2, Ixx = Iyy = (1/12) * m * (3*r^2 + h^2)
  const inputRadius = Math.max(0.008, Math.min(0.15, Math.min(dims.y, dims.z) * 0.12));
  const inputLength = Math.max(0.04, Math.min(1.2, dims.x * 0.45));
  const inputIzz = 0.5 * inputMass * inputRadius * inputRadius;
  const inputIxx = (1 / 12) * inputMass * (3 * inputRadius * inputRadius + inputLength * inputLength);
  const inputIyy = inputIxx;

  // Output rotor / drum / carriage solid cylinder (local axis = Z):
  const outputRadius = Math.max(0.015, Math.min(0.35, Math.min(dims.y, dims.z) * 0.24));
  const outputLength = Math.max(0.03, Math.min(0.9, dims.x * 0.32));
  const outputIzz = 0.5 * outputMass * outputRadius * outputRadius;
  const outputIxx = (1 / 12) * outputMass * (3 * outputRadius * outputRadius + outputLength * outputLength);
  const outputIyy = outputIxx;

  // Safety limits / CBF envelope derived from profile specs or physical envelope.
  const specRpm = parseNumericSpec(profile, /rpm|tốc độ|speed|n\s*\(/i);
  const maxRpm = specRpm && specRpm >= 10 && specRpm <= 30000 ? specRpm : Math.round(Math.max(120, Math.min(3000, 1800 / Math.cbrt(mass))));
  const maxOmegaRadS = (maxRpm * 2 * Math.PI) / 60;

  const specTorque = parseNumericSpec(profile, /torque|mô-?men|momen|t\s*\(/i);
  const maxTorqueNm = specTorque ? specTorque : Number(Math.max(2.5, Math.min(5000, mass * 1.45 * dims.x)).toFixed(2));

  const specTempC = parseNumericSpec(profile, /temp|nhiệt/i);
  const maxTempK = specTempC && specTempC > 20 && specTempC < 400 ? Number((specTempC + 273.15).toFixed(2)) : 358.15; // 85 C default industrial limit

  // Stribeck + Coulomb friction & damping parameters
  const muC = 0.08;   // Coulomb kinetic friction coefficient
  const muS = 0.14;   // Static / stiction friction coefficient
  const vS = 0.12;    // Stribeck characteristic velocity [rad/s or m/s]
  const viscousDamping = Number(Math.max(0.01, Math.min(5.0, 0.04 * Math.sqrt(mass))).toFixed(4));
  const coulombFrictionTorque = Number(Math.max(0.05, maxTorqueNm * muC * 0.25).toFixed(4));

  // Joint kinematic limits
  const strokeM = Number(Math.max(0.05, Math.min(1.5, dims.x * 0.6)).toFixed(4));
  const inputLower = -6.283185;
  const inputUpper = 6.283185;
  const outputLower = jointType === "prismatic" ? 0.0 : -3.141593;
  const outputUpper = jointType === "prismatic" ? strokeM : 3.141593;
  const outputVelLimit = jointType === "prismatic" ? Number(Math.max(0.05, Math.min(2.0, dims.x * 0.8)).toFixed(4)) : Number((maxOmegaRadS * 0.5).toFixed(4));
  const outputEffortLimit = jointType === "prismatic" ? Number((maxTorqueNm / outputRadius).toFixed(2)) : Number((maxTorqueNm * 1.5).toFixed(2));

  return {
    mass,
    dims,
    jointType,
    baseMass,
    baseIxx,
    baseIyy,
    baseIzz,
    inputMass,
    inputRadius,
    inputLength,
    inputIxx,
    inputIyy,
    inputIzz,
    outputMass,
    outputRadius,
    outputLength,
    outputIxx,
    outputIyy,
    outputIzz,
    maxRpm,
    maxOmegaRadS,
    maxTorqueNm,
    maxTempK,
    muC,
    muS,
    vS,
    viscousDamping,
    coulombFrictionTorque,
    inputLower,
    inputUpper,
    outputLower,
    outputUpper,
    outputVelLimit,
    outputEffortLimit,
  };
}

export function buildMatlabScript(profile: MachineProfile): string {
  const dyn = deriveDynamicsAndCbfParams(profile);
  const { mass, dims } = dyn;
  const ixx = ((1 / 12) * mass * (dims.y * dims.y + dims.z * dims.z)).toFixed(6);
  const iyy = ((1 / 12) * mass * (dims.x * dims.x + dims.z * dims.z)).toFixed(6);
  const izz = ((1 / 12) * mass * (dims.x * dims.x + dims.y * dims.y)).toFixed(6);

  const specLines = (profile.principle?.specs ?? []).map(([key, val]) => {
    const field = sanitizeIdent(key.toLowerCase());
    return `params.specs.${field} = '${sanitizeMatlabString(val)}'; % ${sanitizeMatlabString(key)}`;
  });

  const lines = [
    `%% ${sanitizeMatlabString(profile.title)} — Parameter & CBF Safety Initialization Script`,
    `% Machine: @archee/${profile.slug}`,
    `% Generated by Archee Anything (MATLAB / Simulink connector)`,
    `% Usage: run('${profile.slug}_params.m') before opening your .slx model.`,
    ``,
    `params = struct();`,
    `params.slug     = '${sanitizeMatlabString(profile.slug)}';`,
    `params.title    = '${sanitizeMatlabString(profile.title)}';`,
    `params.envelope = '${sanitizeMatlabString(profile.envelope || "N/A")}';`,
    `params.joint_type = '${dyn.jointType}';`,
    ``,
    `%% Mass & Bounding Box Inertia (whole assembly estimate)`,
    `params.mass_kg  = ${mass}; % [kg]`,
    `params.dim_m    = [${dims.x.toFixed(4)}, ${dims.y.toFixed(4)}, ${dims.z.toFixed(4)}]; % [L, W, H] in meters${dims.estimated ? " (fallback default)" : ""}`,
    `params.Ixx      = ${ixx}; % [kg*m^2]`,
    `params.Iyy      = ${iyy}; % [kg*m^2]`,
    `params.Izz      = ${izz}; % [kg*m^2]`,
    ``,
    `%% Multi-Link Articulated Inertia (matches ${profile.slug}.urdf 1:1)`,
    `params.links.base.mass_kg = ${dyn.baseMass.toFixed(4)};`,
    `params.links.base.inertia = [${dyn.baseIxx.toFixed(6)}, ${dyn.baseIyy.toFixed(6)}, ${dyn.baseIzz.toFixed(6)}]; % [Ixx, Iyy, Izz] kg*m^2`,
    `params.links.input_shaft.mass_kg  = ${dyn.inputMass.toFixed(4)};`,
    `params.links.input_shaft.radius_m = ${dyn.inputRadius.toFixed(4)};`,
    `params.links.input_shaft.length_m = ${dyn.inputLength.toFixed(4)};`,
    `params.links.input_shaft.inertia  = [${dyn.inputIxx.toFixed(6)}, ${dyn.inputIyy.toFixed(6)}, ${dyn.inputIzz.toFixed(6)}]; % solid cylinder`,
    `params.links.output_rotor.mass_kg  = ${dyn.outputMass.toFixed(4)};`,
    `params.links.output_rotor.radius_m = ${dyn.outputRadius.toFixed(4)};`,
    `params.links.output_rotor.length_m = ${dyn.outputLength.toFixed(4)};`,
    `params.links.output_rotor.inertia  = [${dyn.outputIxx.toFixed(6)}, ${dyn.outputIyy.toFixed(6)}, ${dyn.outputIzz.toFixed(6)}]; % solid cylinder`,
    ``,
    `%% Stribeck + Coulomb Friction Model`,
    `params.friction.mu_c    = ${dyn.muC.toFixed(4)}; % Coulomb friction coefficient [-]`,
    `params.friction.mu_s    = ${dyn.muS.toFixed(4)}; % Static (stiction) friction coefficient [-]`,
    `params.friction.v_s     = ${dyn.vS.toFixed(4)}; % Stribeck characteristic velocity [rad/s]`,
    `params.friction.damping = ${dyn.viscousDamping.toFixed(4)}; % Viscous damping [N*m*s/rad]`,
    `params.friction.tau_c   = ${dyn.coulombFrictionTorque.toFixed(4)}; % Coulomb torque [N*m]`,
    ``,
    `%% Control Barrier Function (CBF) Safety Filter Block`,
    `% Forward-invariance barrier conditions (must stay >= 0 for all t >= 0):`,
    `params.cbf.omega_max = ${dyn.maxOmegaRadS.toFixed(4)}; % [rad/s] (${dyn.maxRpm} RPM)`,
    `params.cbf.tau_max   = ${dyn.maxTorqueNm.toFixed(4)}; % [N*m]`,
    `params.cbf.T_max     = ${dyn.maxTempK.toFixed(2)}; % [K]`,
    `params.cbf.alpha_w   = 8.0; % class-K gain for velocity barrier`,
    `params.cbf.alpha_T   = 0.5; % class-K gain for thermal barrier`,
    ``,
    `% Barrier functions`,
    `h_omega   = @(w)   params.cbf.omega_max^2 - w.^2;          % h_omega(w) >= 0`,
    `h_torque  = @(tau) params.cbf.tau_max - abs(tau);          % h_torque(tau) >= 0`,
    `h_thermal = @(T)   params.cbf.T_max - T;                   % h_thermal(T) >= 0`,
    ``,
    `% Safe torque filter (analytical 1D CBF-QP projection)`,
    `% tau_safe = cbf_safety_filter(tau_des, omega, T_now, params)`,
    `params.cbf.filter = @(tau_des, w, T) min(max(tau_des, -params.cbf.tau_max), ...`,
    `  params.cbf.tau_max * max(0, min(1, h_thermal(T) / 10.0)) .* ...`,
    `  ((abs(w) < params.cbf.omega_max) + (abs(w) >= params.cbf.omega_max) .* (sign(w).*tau_des <= 0)));`,
    ``,
    `%% Principle Specifications`,
    ...(specLines.length > 0 ? specLines : [`% No principle.specs entries found on this machine profile.`]),
    ``,
    `%% Control Loop Defaults (edit to match your actuator/driver)`,
    `params.control.sample_time_s = 0.001; % 1 kHz`,
    `params.control.gravity_mps2  = 9.81;`,
    ``,
    `fprintf('Loaded params + CBF safety filter for @archee/%s (mass = %.2f kg, omega_max = %.1f rad/s)\\n', params.slug, params.mass_kg, params.cbf.omega_max);`,
    ``,
  ];
  return lines.join("\n");
}

export function buildUrdfXml(profile: MachineProfile): string {
  const robotName = sanitizeIdent(profile.slug);
  const dyn = deriveDynamicsAndCbfParams(profile);
  const { dims } = dyn;
  const sx = dims.x.toFixed(4);
  const sy = dims.y.toFixed(4);
  const sz = dims.z.toFixed(4);
  const halfZ = (dims.z / 2).toFixed(4);

  const inputOffsetX = (dims.x * 0.28).toFixed(4);
  const outputOffsetX = (-dims.x * 0.56).toFixed(4);
  const shaftMountZ = (dims.z * 0.62).toFixed(4);

  const softPadIn = 0.15;
  const softPadOut = dyn.jointType === "prismatic" ? Math.min(0.02, (dyn.outputUpper - dyn.outputLower) * 0.05) : 0.15;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!--`,
    `  Multi-Link Articulated URDF for ${escapeXml(profile.title)} (@archee/${escapeXml(profile.slug)})`,
    `  Envelope: ${escapeXml(profile.envelope || "N/A")}${dims.estimated ? " (default box used)" : ""}`,
    `  Total mass: ${dyn.mass.toFixed(3)} kg | Base=${dyn.baseMass.toFixed(3)} kg, Input=${dyn.inputMass.toFixed(3)} kg, Output=${dyn.outputMass.toFixed(3)} kg`,
    `  Cylindrical solid inertia formula: Izz = 0.5*m*r^2, Ixx = Iyy = (1/12)*m*(3*r^2 + h^2)`,
    `  Safety controller envelopes aligned with CBF bounds: omega_max=${dyn.maxOmegaRadS.toFixed(3)} rad/s, tau_max=${dyn.maxTorqueNm.toFixed(2)} N*m, T_max=${dyn.maxTempK.toFixed(2)} K`,
    `  Replace primitive <box>/<cylinder> geometry with exported .stl/.dae meshes for ROS2 / Gazebo / Drake.`,
    `-->`,
    `<robot name="${robotName}">`,
    ``,
    `  <!-- Root frame for RViz / TF2 tree -->`,
    `  <link name="base_footprint" />`,
    ``,
    `  <!-- Primary housing / chassis link (solid cuboid inertia) -->`,
    `  <link name="base_link">`,
    `    <inertial>`,
    `      <origin xyz="0 0 ${halfZ}" rpy="0 0 0" />`,
    `      <mass value="${dyn.baseMass.toFixed(4)}" />`,
    `      <inertia ixx="${dyn.baseIxx.toFixed(6)}" ixy="0.0" ixz="0.0" iyy="${dyn.baseIyy.toFixed(6)}" iyz="0.0" izz="${dyn.baseIzz.toFixed(6)}" />`,
    `    </inertial>`,
    `    <visual>`,
    `      <origin xyz="0 0 ${halfZ}" rpy="0 0 0" />`,
    `      <geometry>`,
    `        <box size="${sx} ${sy} ${sz}" />`,
    `      </geometry>`,
    `      <material name="archee_slate">`,
    `        <color rgba="0.32 0.38 0.44 1.0" />`,
    `      </material>`,
    `    </visual>`,
    `    <collision>`,
    `      <origin xyz="0 0 ${halfZ}" rpy="0 0 0" />`,
    `      <geometry>`,
    `        <box size="${sx} ${sy} ${sz}" />`,
    `      </geometry>`,
    `    </collision>`,
    `  </link>`,
    ``,
    `  <!-- Fixed mount connecting footprint to machine base -->`,
    `  <joint name="base_footprint_to_base_link" type="fixed">`,
    `    <parent link="base_footprint" />`,
    `    <child link="base_link" />`,
    `    <origin xyz="0 0 0" rpy="0 0 0" />`,
    `  </joint>`,
    ``,
    `  <!-- Input shaft link (solid cylinder, local spin axis = Z) -->`,
    `  <link name="input_shaft_link">`,
    `    <inertial>`,
    `      <origin xyz="0 0 0" rpy="0 0 0" />`,
    `      <mass value="${dyn.inputMass.toFixed(4)}" />`,
    `      <inertia ixx="${dyn.inputIxx.toFixed(6)}" ixy="0.0" ixz="0.0" iyy="${dyn.inputIyy.toFixed(6)}" iyz="0.0" izz="${dyn.inputIzz.toFixed(6)}" />`,
    `    </inertial>`,
    `    <visual>`,
    `      <origin xyz="0 0 0" rpy="0 0 0" />`,
    `      <geometry>`,
    `        <cylinder radius="${dyn.inputRadius.toFixed(4)}" length="${dyn.inputLength.toFixed(4)}" />`,
    `      </geometry>`,
    `      <material name="archee_steel_c45">`,
    `        <color rgba="0.72 0.75 0.78 1.0" />`,
    `      </material>`,
    `    </visual>`,
    `    <collision>`,
    `      <origin xyz="0 0 0" rpy="0 0 0" />`,
    `      <geometry>`,
    `        <cylinder radius="${dyn.inputRadius.toFixed(4)}" length="${dyn.inputLength.toFixed(4)}" />`,
    `      </geometry>`,
    `    </collision>`,
    `  </link>`,
    ``,
    `  <!-- Actuated input drive joint with Stribeck/Coulomb dynamics and CBF safety controller -->`,
    `  <joint name="input_drive_joint" type="revolute">`,
    `    <parent link="base_link" />`,
    `    <child link="input_shaft_link" />`,
    `    <origin xyz="${inputOffsetX} 0 ${shaftMountZ}" rpy="0 0 0" />`,
    `    <axis xyz="0 0 1" />`,
    `    <limit lower="${dyn.inputLower.toFixed(6)}" upper="${dyn.inputUpper.toFixed(6)}" effort="${dyn.maxTorqueNm.toFixed(2)}" velocity="${dyn.maxOmegaRadS.toFixed(4)}" />`,
    `    <dynamics damping="${dyn.viscousDamping.toFixed(4)}" friction="${dyn.coulombFrictionTorque.toFixed(4)}" />`,
    `    <safety_controller soft_lower_limit="${(dyn.inputLower + softPadIn).toFixed(6)}" soft_upper_limit="${(dyn.inputUpper - softPadIn).toFixed(6)}" k_position="20.0" k_velocity="8.0" />`,
    `  </joint>`,
    ``,
    `  <!-- Output rotor / drum / carriage link (solid cylinder, local axis = Z) -->`,
    `  <link name="output_rotor_link">`,
    `    <inertial>`,
    `      <origin xyz="0 0 0" rpy="0 0 0" />`,
    `      <mass value="${dyn.outputMass.toFixed(4)}" />`,
    `      <inertia ixx="${dyn.outputIxx.toFixed(6)}" ixy="0.0" ixz="0.0" iyy="${dyn.outputIyy.toFixed(6)}" iyz="0.0" izz="${dyn.outputIzz.toFixed(6)}" />`,
    `    </inertial>`,
    `    <visual>`,
    `      <origin xyz="0 0 0" rpy="0 0 0" />`,
    `      <geometry>`,
    `        <cylinder radius="${dyn.outputRadius.toFixed(4)}" length="${dyn.outputLength.toFixed(4)}" />`,
    `      </geometry>`,
    `      <material name="archee_bronze">`,
    `        <color rgba="0.74 0.56 0.30 1.0" />`,
    `      </material>`,
    `    </visual>`,
    `    <collision>`,
    `      <origin xyz="0 0 0" rpy="0 0 0" />`,
    `      <geometry>`,
    `        <cylinder radius="${dyn.outputRadius.toFixed(4)}" length="${dyn.outputLength.toFixed(4)}" />`,
    `      </geometry>`,
    `    </collision>`,
    `  </link>`,
    ``,
    `  <!-- Articulated output joint (${dyn.jointType}) with CBF safety envelope -->`,
    `  <joint name="output_transmission_joint" type="${dyn.jointType}">`,
    `    <parent link="input_shaft_link" />`,
    `    <child link="output_rotor_link" />`,
    `    <origin xyz="${outputOffsetX} 0 0" rpy="0 0 0" />`,
    `    <axis xyz="0 0 1" />`,
    `    <limit lower="${dyn.outputLower.toFixed(6)}" upper="${dyn.outputUpper.toFixed(6)}" effort="${dyn.outputEffortLimit.toFixed(2)}" velocity="${dyn.outputVelLimit.toFixed(4)}" />`,
    `    <dynamics damping="${(dyn.viscousDamping * 1.2).toFixed(4)}" friction="${(dyn.coulombFrictionTorque * 1.15).toFixed(4)}" />`,
    `    <safety_controller soft_lower_limit="${(dyn.outputLower + softPadOut).toFixed(6)}" soft_upper_limit="${(dyn.outputUpper - softPadOut).toFixed(6)}" k_position="25.0" k_velocity="10.0" />`,
    `  </joint>`,
    ``,
    `</robot>`,
    ``,
  ].join("\n");
}

function normalizeGitHubUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^github\.com\//i.test(trimmed) ? `https://${trimmed}` : trimmed;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (!/(^|\.)github\.com$/i.test(parsed.hostname)) return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  return `https://github.com/${parts[0]}/${parts[1]!.replace(/\.git$/i, "")}`;
}

function ensureStyles(): void {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .aad-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(8, 12, 16, 0.56);
      display: flex;
      justify-content: flex-end;
      backdrop-filter: blur(2px);
    }
    .aad-drawer {
      width: min(560px, 100vw);
      height: 100vh;
      background: var(--surface);
      color: var(--fg);
      border-left: 1px solid var(--hair);
      display: flex;
      flex-direction: column;
      box-shadow: -12px 0 36px rgba(0, 0, 0, 0.28);
      animation: aad-slide-in 180ms ease-out;
    }
    @keyframes aad-slide-in {
      from { transform: translateX(28px); opacity: 0.92; }
      to { transform: translateX(0); opacity: 1; }
    }
    .aad-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--hair);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      background: var(--tint);
    }
    .aad-slug {
      font: 600 12px/1.3 var(--mono, ui-monospace, monospace);
      color: var(--primary);
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .aad-count-pill {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      font: 500 11px/1.3 var(--mono, ui-monospace, monospace);
    }
    .aad-title {
      margin: 4px 0 0;
      font: 600 17px/1.3 var(--sans, inherit);
      color: var(--fg);
    }
    .aad-close {
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      width: 32px;
      height: 32px;
      border-radius: 8px;
      font: 400 20px/1 sans-serif;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .aad-close:hover,
    .aad-close:focus-visible {
      border-color: var(--primary);
      color: var(--primary);
      outline: none;
    }
    .aad-tabs {
      display: flex;
      gap: 4px;
      padding: 10px 16px 0;
      border-bottom: 1px solid var(--hair);
      overflow-x: auto;
      background: var(--surface);
    }
    .aad-tab {
      border: 1px solid transparent;
      border-bottom: none;
      background: transparent;
      color: var(--muted);
      padding: 9px 12px;
      border-radius: 8px 8px 0 0;
      font: 500 12px/1.2 var(--sans, inherit);
      white-space: nowrap;
      cursor: pointer;
      transition: color 120ms ease, background 120ms ease;
    }
    .aad-tab:hover {
      color: var(--fg);
      background: var(--tint);
    }
    .aad-tab[aria-selected="true"] {
      color: var(--fg);
      background: var(--tint);
      border-color: var(--hair);
      font-weight: 600;
      box-shadow: inset 0 2px 0 var(--primary);
    }
    .aad-body {
      flex: 1;
      overflow-y: auto;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .aad-note {
      margin: 0;
      font-size: 13px;
      color: var(--muted);
      line-height: 1.5;
    }
    .aad-card {
      border: 1px solid var(--hair);
      border-radius: 10px;
      padding: 14px;
      background: var(--tint);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .aad-label {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      font-weight: 600;
      color: var(--fg);
    }
    .aad-input,
    .aad-textarea,
    .aad-select {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid var(--hair);
      border-radius: 8px;
      background: var(--surface);
      color: var(--fg);
      padding: 8px 10px;
      font: 400 13px/1.4 var(--sans, inherit);
    }
    .aad-input:focus-visible,
    .aad-textarea:focus-visible,
    .aad-select:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 1px;
    }
    .aad-grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    @media (max-width: 480px) {
      .aad-grid-2 {
        grid-template-columns: 1fr;
      }
    }
    .aad-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .aad-btn {
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      border-radius: 8px;
      padding: 8px 13px;
      font: 600 12.5px/1.2 var(--sans, inherit);
      cursor: pointer;
    }
    .aad-btn:hover {
      border-color: var(--primary);
    }
    .aad-btn-primary {
      background: var(--primary);
      color: #111618;
      border-color: var(--primary);
    }
    .aad-btn-primary:hover {
      filter: brightness(1.06);
    }
    .aad-pre {
      margin: 0;
      padding: 12px;
      border-radius: 8px;
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      font: 400 11.5px/1.45 var(--mono, ui-monospace, monospace);
      max-height: 220px;
      overflow: auto;
      white-space: pre;
    }
    .aad-error {
      margin: 0;
      font-size: 12px;
      color: var(--danger, #f87171);
      font-weight: 500;
    }
    .aad-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .aad-list-item {
      border: 1px solid var(--hair);
      border-radius: 8px;
      padding: 10px 12px;
      background: var(--surface);
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .aad-item-main {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 12.5px;
    }
    .aad-item-meta {
      color: var(--muted);
      font: 400 11.5px/1.35 var(--mono, ui-monospace, monospace);
      word-break: break-word;
    }
    .aad-link {
      color: var(--primary);
      text-decoration: none;
      font-weight: 600;
      word-break: break-all;
    }
    .aad-link:hover {
      text-decoration: underline;
    }
    .aad-rm {
      border: 1px solid var(--hair);
      background: transparent;
      color: var(--muted);
      border-radius: 6px;
      padding: 3px 8px;
      font: 500 11.5px/1.2 var(--sans, inherit);
      cursor: pointer;
      flex-shrink: 0;
    }
    .aad-rm:hover {
      border-color: var(--danger, #f87171);
      color: var(--danger, #f87171);
    }
    .aad-empty {
      margin: 0;
      font-size: 12.5px;
      color: var(--muted);
      font-style: italic;
    }
    .aad-foot {
      padding: 12px 20px;
      border-top: 1px solid var(--hair);
      background: var(--surface);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .aad-foot-link {
      color: var(--primary);
      text-decoration: none;
      font: 600 13px/1.3 var(--sans, inherit);
    }
    .aad-foot-link:hover {
      text-decoration: underline;
    }
  `;
  document.head.appendChild(style);
}

export function openAttachDrawer(profile: MachineProfile, lang: "vi" | "en"): void {
  if (typeof document === "undefined") return;
  ensureStyles();

  // Remove any previously mounted drawer so we never stack overlays.
  document.getElementById(ROOT_ID)?.remove();

  const vi = lang === "vi";
  const previousFocus = document.activeElement as HTMLElement | null;
  let activeTab: DrawerTabId = "matlab";
  let items: AttachmentItem[] = readAttachments(profile.slug);

  const matlabScript = buildMatlabScript(profile);
  const urdfXml = buildUrdfXml(profile);
  const shareUrl = `/share?repo=${encodeURIComponent(profile.slug)}`;

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.className = "aad-backdrop";

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      closeDrawer();
    }
  };

  const closeDrawer = (): void => {
    document.removeEventListener("keydown", onKeyDown);
    root.remove();
    previousFocus?.focus?.();
  };

  const saveAndRefresh = (next: AttachmentItem[]): void => {
    items = next;
    writeAttachments(profile.slug, items);
    renderShell();
  };

  const renderSavedList = (kind: AttachmentItem["kind"]): string => {
    const filtered = items.filter((item) => item.kind === kind);
    if (filtered.length === 0) {
      return `<p class="aad-empty">${
        vi ? "Chưa có mục nào được lưu cho tab này." : "No saved entries for this tab yet."
      }</p>`;
    }
    return `<ul class="aad-list">${filtered
      .map((item) => {
        if (item.kind === "matlab") {
          return `<li class="aad-list-item">
            <div class="aad-item-main">
              <strong>${escapeHtml(item.note)}</strong>
              <span class="aad-item-meta">MATLAB / Simulink · ${escapeHtml(item.createdAt.slice(0, 10))}</span>
            </div>
            <button type="button" class="aad-rm" data-delete-id="${escapeHtml(item.id)}" aria-label="${
              vi ? "Xóa mục" : "Delete item"
            }">${vi ? "Xóa" : "Delete"}</button>
          </li>`;
        }
        if (item.kind === "motor") {
          return `<li class="aad-list-item">
            <div class="aad-item-main">
              <strong>${escapeHtml(item.flange)} · ${escapeHtml(item.bus)} · ${escapeHtml(item.supply)}</strong>
              <span class="aad-item-meta">Encoder: ${escapeHtml(item.encoderCpr)} CPR · ${escapeHtml(item.createdAt.slice(0, 10))}</span>
            </div>
            <button type="button" class="aad-rm" data-delete-id="${escapeHtml(item.id)}" aria-label="${
              vi ? "Xóa cấu hình động cơ" : "Delete motor entry"
            }">${vi ? "Xóa" : "Delete"}</button>
          </li>`;
        }
        return `<li class="aad-list-item">
          <div class="aad-item-main">
            <a class="aad-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.url)} ↗</a>
            <span class="aad-item-meta">branch: ${escapeHtml(item.branch)}${item.note ? ` · ${escapeHtml(item.note)}` : ""}</span>
          </div>
          <button type="button" class="aad-rm" data-delete-id="${escapeHtml(item.id)}" aria-label="${
            vi ? "Xóa liên kết GitHub" : "Delete GitHub link"
          }">${vi ? "Xóa" : "Delete"}</button>
        </li>`;
      })
      .join("")}</ul>`;
  };

  const renderPanel = (): string => {
    if (activeTab === "matlab") {
      return `
        <p class="aad-note">${
          vi
            ? "Xuất tệp khởi tạo tham số MATLAB (.m) từ khối lượng, bao hình và thông số nguyên lý của máy này, hoặc lưu ghi chú/liên kết mô hình Simulink (.slx)."
            : "Export a ready-to-run MATLAB parameter script (.m) populated from this machine's mass, envelope, and principle specs, or save a Simulink (.slx) note or repo link."
        }</p>
        <div class="aad-card">
          <div class="aad-actions">
            <button type="button" class="aad-btn aad-btn-primary" data-action="download-matlab">
              ↓ ${vi ? "Tải" : "Download"} ${escapeHtml(profile.slug)}_params.m
            </button>
          </div>
          <pre class="aad-pre">${escapeHtml(matlabScript)}</pre>
        </div>
        <form class="aad-card" data-form="matlab">
          <label class="aad-label">
            <span>${vi ? "Ghi chú mô hình Simulink (.slx / .m) hoặc liên kết kho" : "Simulink model note (.slx / .m) or repo link"}</span>
            <textarea class="aad-textarea" name="note" rows="2" placeholder="https://github.com/.../controller.slx — PID torque loop @ 1 kHz"></textarea>
          </label>
          <div class="aad-actions">
            <button type="submit" class="aad-btn">${vi ? "Lưu ghi chú MATLAB" : "Save MATLAB Note"}</button>
          </div>
          <p class="aad-error" data-error="matlab" hidden></p>
        </form>
        ${renderSavedList("matlab")}
      `;
    }

    if (activeTab === "urdf") {
      return `
        <p class="aad-note">${
          vi
            ? "Tạo URDF đa khâu hợp lệ cho ROS2 / Gazebo / Drake gồm base_link, input_shaft_link, output_rotor_link với mô-men quán tính trụ đặc (Izz=½mr²), khớp revolute/prismatic, Stribeck damping và thẻ CBF safety_controller."
            : "Generate a valid multi-link articulated URDF for ROS2 / Gazebo / Drake with base_link, input_shaft_link, and output_rotor_link using exact cylindrical solid inertia tensors (Izz=½mr²), joint limits, dynamics, and CBF safety_controller tags."
        }</p>
        <div class="aad-card">
          <div class="aad-actions">
            <button type="button" class="aad-btn aad-btn-primary" data-action="download-urdf">
              ↓ ${vi ? "Xuất Starter" : "Export Starter"} ${escapeHtml(profile.slug)}.urdf
            </button>
          </div>
          <pre class="aad-pre">${escapeHtml(urdfXml)}</pre>
        </div>
      `;
    }

    if (activeTab === "motor") {
      return `
        <p class="aad-note">${
          vi
            ? "Khai báo nhanh mặt bích động cơ, encoder, giao tiếp bus và nguồn cấp. Lưu trực tiếp vào trình duyệt cho riêng cỗ máy này."
            : "Attach motor flange, encoder CPR, fieldbus interface, and supply voltage directly to this machine in localStorage."
        }</p>
        <form class="aad-card" data-form="motor">
          <div class="aad-grid-2">
            <label class="aad-label">
              <span>${vi ? "Mặt bích động cơ" : "Motor Flange"}</span>
              <input class="aad-input" name="flange" type="text" placeholder="NEMA 23 / IEC 80" required />
            </label>
            <label class="aad-label">
              <span>Encoder CPR</span>
              <input class="aad-input" name="encoderCpr" type="text" placeholder="4096" value="4096" required />
            </label>
            <label class="aad-label">
              <span>Bus</span>
              <select class="aad-select" name="bus">
                <option value="CANopen">CANopen</option>
                <option value="EtherCAT">EtherCAT</option>
                <option value="Step-Dir">Step-Dir</option>
                <option value="Modbus RTU">Modbus RTU</option>
                <option value="PWM / Analog">PWM / Analog</option>
              </select>
            </label>
            <label class="aad-label">
              <span>${vi ? "Nguồn cấp" : "Supply"}</span>
              <select class="aad-select" name="supply">
                <option value="24V">24V DC</option>
                <option value="48V">48V DC</option>
                <option value="12V">12V DC</option>
                <option value="220V AC">220V AC</option>
                <option value="380V 3-Phase">380V 3-Phase</option>
              </select>
            </label>
          </div>
          <div class="aad-actions">
            <button type="submit" class="aad-btn aad-btn-primary">${vi ? "Lưu cấu hình giao tiếp" : "Save Interface"}</button>
          </div>
          <p class="aad-error" data-error="motor" hidden></p>
        </form>
        ${renderSavedList("motor")}
      `;
    }

    return `
      <p class="aad-note">${
        vi
          ? "Liên kết kho GitHub chứa mã firmware, ROS2 package hoặc mô hình điều khiển đi kèm cỗ máy này."
          : "Link a GitHub repository containing firmware, ROS2 packages, or control models alongside this machine."
      }</p>
      <form class="aad-card" data-form="github">
        <label class="aad-label">
          <span>${vi ? "Liên kết GitHub Repo" : "GitHub URL"}</span>
          <input class="aad-input" name="url" type="url" placeholder="https://github.com/owner/repo" required />
        </label>
        <div class="aad-grid-2">
          <label class="aad-label">
            <span>Branch</span>
            <input class="aad-input" name="branch" type="text" value="main" placeholder="main" />
          </label>
          <label class="aad-label">
            <span>${vi ? "Ghi chú" : "Note"}</span>
            <input class="aad-input" name="note" type="text" placeholder="${vi ? "ROS2 driver / firmware" : "ROS2 driver / firmware"}" />
          </label>
        </div>
        <div class="aad-actions">
          <button type="submit" class="aad-btn aad-btn-primary">${vi ? "Liên kết Repo" : "Link GitHub Repo"}</button>
        </div>
        <p class="aad-error" data-error="github" hidden></p>
      </form>
      ${renderSavedList("github")}
    `;
  };

  const renderShell = (): void => {
    const tabs: { id: DrawerTabId; label: string }[] = [
      { id: "matlab", label: "MATLAB / Simulink" },
      { id: "urdf", label: "ROS2 / URDF" },
      { id: "motor", label: "Motor / Encoder" },
      { id: "github", label: vi ? "GitHub Repo" : "GitHub Repo" },
    ];
    const displayTitle = profile.title;

    root.innerHTML = `
      <aside class="aad-drawer" role="dialog" aria-modal="true" aria-labelledby="aad-dialog-title">
        <header class="aad-head">
          <div>
            <div class="aad-slug">
              <span>@archee/${escapeHtml(profile.slug)}</span>
              <span class="aad-count-pill">${items.length} ${vi ? "đã lưu" : "saved"}</span>
            </div>
            <h2 class="aad-title" id="aad-dialog-title">${escapeHtml(displayTitle)}</h2>
          </div>
          <button type="button" class="aad-close" data-action="close" aria-label="${
            vi ? "Đóng ngăn đính kèm" : "Close attachment drawer"
          }">×</button>
        </header>

        <div class="aad-tabs" role="tablist" aria-label="${
          vi ? "Các tab đính kèm cơ điện tử" : "Mechatronics attachment tabs"
        }">
          ${tabs
            .map(
              (tab) => `<button type="button" role="tab" class="aad-tab" aria-selected="${
                tab.id === activeTab
              }" data-tab="${tab.id}">${escapeHtml(tab.label)}</button>`,
            )
            .join("")}
        </div>

        <div class="aad-body" role="tabpanel">
          ${renderPanel()}
        </div>

        <footer class="aad-foot">
          <a class="aad-foot-link" href="${shareUrl}" data-action="open-share">
            ${
              vi
                ? "Mở trình tải /share đầy đủ giữ ngữ cảnh →"
                : "Open full /share uploader with context →"
            }
          </a>
        </footer>
      </aside>
    `;

    root.querySelector<HTMLButtonElement>('[data-action="close"]')?.addEventListener("click", closeDrawer);

    root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = (btn.dataset.tab as DrawerTabId) || "matlab";
        renderShell();
      });
    });

    root.querySelector<HTMLButtonElement>('[data-action="download-matlab"]')?.addEventListener("click", () => {
      triggerFileDownload(`${profile.slug}_params.m`, matlabScript, "text/plain;charset=utf-8");
    });

    root.querySelector<HTMLButtonElement>('[data-action="download-urdf"]')?.addEventListener("click", () => {
      triggerFileDownload(`${profile.slug}.urdf`, urdfXml, "application/xml;charset=utf-8");
    });

    root.querySelectorAll<HTMLButtonElement>("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.deleteId;
        if (!id) return;
        saveAndRefresh(items.filter((item) => item.id !== id));
      });
    });

    const formStr = (fd: FormData, k: string): string => {
      const v = fd.get(k);
      return typeof v === "string" ? v.trim() : "";
    };

    root.querySelector<HTMLFormElement>('form[data-form="matlab"]')?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget as HTMLFormElement;
      const errEl = form.querySelector<HTMLElement>('[data-error="matlab"]');
      const note = formStr(new FormData(form), "note");
      if (!note) {
        if (errEl) {
          errEl.textContent = vi ? "Vui lòng nhập ghi chú hoặc liên kết .slx / .m." : "Please enter a Simulink note or repo link.";
          errEl.hidden = false;
        }
        return;
      }
      saveAndRefresh([
        { id: makeId("matlab"), kind: "matlab", createdAt: new Date().toISOString(), note },
        ...items,
      ]);
    });

    root.querySelector<HTMLFormElement>('form[data-form="motor"]')?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget as HTMLFormElement;
      const errEl = form.querySelector<HTMLElement>('[data-error="motor"]');
      const data = new FormData(form);
      const flange = formStr(data, "flange");
      const encoderCpr = formStr(data, "encoderCpr");
      const bus = formStr(data, "bus") || "CANopen";
      const supply = formStr(data, "supply") || "24V";
      if (!flange || !encoderCpr) {
        if (errEl) {
          errEl.textContent = vi ? "Vui lòng nhập mặt bích động cơ và Encoder CPR." : "Please enter motor flange and Encoder CPR.";
          errEl.hidden = false;
        }
        return;
      }
      saveAndRefresh([
        { id: makeId("motor"), kind: "motor", createdAt: new Date().toISOString(), flange, encoderCpr, bus, supply },
        ...items,
      ]);
    });

    root.querySelector<HTMLFormElement>('form[data-form="github"]')?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget as HTMLFormElement;
      const errEl = form.querySelector<HTMLElement>('[data-error="github"]');
      const data = new FormData(form);
      const rawUrl = formStr(data, "url");
      const branch = formStr(data, "branch") || "main";
      const note = formStr(data, "note");
      const normalized = normalizeGitHubUrl(rawUrl);
      if (!normalized) {
        if (errEl) {
          errEl.textContent = vi
            ? "Vui lòng nhập URL GitHub hợp lệ (vd: https://github.com/owner/repo)."
            : "Please enter a valid GitHub URL (e.g. https://github.com/owner/repo).";
          errEl.hidden = false;
        }
        return;
      }
      saveAndRefresh([
        { id: makeId("github"), kind: "github", createdAt: new Date().toISOString(), url: normalized, branch, note },
        ...items,
      ]);
    });
  };

  root.addEventListener("click", (ev) => {
    if (ev.target === root) closeDrawer();
  });

  document.addEventListener("keydown", onKeyDown);
  renderShell();
  document.body.appendChild(root);
  root.querySelector<HTMLButtonElement>('[data-action="close"]')?.focus();
}
