// Registry mapping proceduralWebgl IDs to their ProceduralMachineSpec definitions.
// Used by repo.ts (Core 9 WebGL2 PBR Workshop) and explore.ts (Hero auto-tour).

import type { ProceduralMachineSpec } from "../webgl-pbr-engine";
import { EXTRUDER_3DP_SPEC } from "./geom-3dp-extruder";
import { PLANETARY_3DP_SPEC } from "./geom-3dp-planetary";
import { GOM01_TWIN_STEAM_SPEC } from "./geom-gom01-twin-steam";
import { GOM02_FACTORY_STEAM_SPEC } from "./geom-gom02-factory-steam";
import { GOM04_BEAM_PUMP_SPEC } from "./geom-gom04-beam-pump";
import { GOM05_VERT_STIRLING_SPEC } from "./geom-gom05-vert-stirling";
import { GOM07_RADIAL_PNEUMATIC_SPEC } from "./geom-gom07-radial-pneumatic";
import { GOM08_TOGGLE_CLAMP_SPEC } from "./geom-gom08-toggle-clamp";
import { LMS_TUAN44_COUPLING_SPEC } from "./geom-lms-tuan44-coupling";

// 9 verified multi-view procedural 3D machines.
// Single-view under-constrained HCMUT exams (de2-hk241-gearbox, me2089-no01-bearing,
// hk251-worm-shaft) are intentionally unregistered here (2D-Only; no guessed 3D).
export const PROCEDURAL_MACHINE_SPECS = {
  "3dp-planetary": PLANETARY_3DP_SPEC,
  "3dp-extruder": EXTRUDER_3DP_SPEC,
  "gom01-twin-steam": GOM01_TWIN_STEAM_SPEC,
  "gom02-factory-steam": GOM02_FACTORY_STEAM_SPEC,
  "gom04-beam-pump": GOM04_BEAM_PUMP_SPEC,
  "gom05-vert-stirling": GOM05_VERT_STIRLING_SPEC,
  "gom07-radial-pneumatic": GOM07_RADIAL_PNEUMATIC_SPEC,
  "gom08-toggle-clamp": GOM08_TOGGLE_CLAMP_SPEC,
  "lms-tuan44-coupling": LMS_TUAN44_COUPLING_SPEC,
} as const satisfies Record<string, ProceduralMachineSpec>;

export type ProceduralMachineId = keyof typeof PROCEDURAL_MACHINE_SPECS;

export const PROCEDURAL_MACHINE_IDS = Object.keys(
  PROCEDURAL_MACHINE_SPECS,
) as ProceduralMachineId[];

export function isProceduralMachineId(id: string | undefined): id is ProceduralMachineId {
  return Boolean(id && id in PROCEDURAL_MACHINE_SPECS);
}

export function getProceduralMachineSpec(id: string | undefined): ProceduralMachineSpec | null {
  if (!id || !(id in PROCEDURAL_MACHINE_SPECS)) return null;
  return PROCEDURAL_MACHINE_SPECS[id as ProceduralMachineId];
}
