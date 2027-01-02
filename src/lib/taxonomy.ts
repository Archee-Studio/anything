export interface Facet {
  id: string;
  label: string;
  pattern: RegExp;
}

export const MACHINE_TYPES: readonly Facet[] = [
  {
    id: "drives",
    label: "Hộp giảm tốc & truyền động",
    pattern:
      /\b(gearbox|gearboxes|reducer|transmission|planetary|drivetrain|gear|pinion)s?\b|hộp giảm tốc|giảm tốc|truyền động|bánh răng|hành tinh/,
  },
  {
    id: "propulsion",
    label: "Động cơ tên lửa & phản lực",
    pattern:
      /\b(rocket|jet|engine|nozzle|combustor|combustion|thruster|propulsion|w16|turbo)s?\b|động cơ|tên lửa|phản lực|buồng đốt|vòi phun|tăng áp/,
  },
  {
    id: "turbomachinery",
    label: "Bơm, lọc & tua-bin",
    pattern:
      /\b(pump|turbopump|turbine|compressor|blower|filter|filtration)s?\b|bơm|tua-?bin|máy nén|lọc nước|bồn lọc|máy thổi/,
  },
  {
    id: "robotics",
    label: "Robot & tự động hóa",
    pattern:
      /\b(robot|robotic|robotics|manipulator|gripper|actuator|cnc|amr|agv|mecanum)s?\b|rô-?bốt|tự động hóa|cánh tay máy|tay gắp|xe tự hành/,
  },
  {
    id: "heavy",
    label: "Nâng hạ, đào hầm & công nghiệp nặng",
    pattern:
      /\b(tunnel|tunnelling|boring machine|crane|excavator|crusher|press|mining|tower|hoist|winch)s?\b|tời|cầu trục|pa ?lăng|đào hầm|máy ép|máy nghiền|nâng hạ/,
  },
  {
    id: "aerospace",
    label: "Hàng không & vũ trụ",
    pattern:
      /\b(aircraft|airframe|spacecraft|satellite|launcher|rover|drone|wing|uav)s?\b|hàng không|vũ trụ|vệ tinh|máy bay/,
  },
];

export const OTHER_MACHINE: Facet = { id: "other", label: "Máy móc khác", pattern: /(?!)/ };

export const PART_KINDS: readonly Facet[] = [
  {
    id: "gears",
    label: "Bánh răng",
    pattern: /\b(gear|gears|pinion|pinions|sprocket|sprockets)\b|bánh răng|nhông xích/,
  },
  {
    id: "bearings",
    label: "Ổ lăn & bạc",
    pattern: /\b(bearing|bearings|bushing|bushings)\b|ổ bi|ổ lăn|ổ đũa|bạc đạn|bạc lót/,
  },
  {
    id: "shafts",
    label: "Trục & khớp nối",
    pattern: /\b(shaft|shafts|coupling|couplings)\b|trục|khớp nối|then bằng/,
  },
  {
    id: "blades",
    label: "Cánh & bánh công tác",
    pattern:
      /\b(blade|blades|blisk|impeller|impellers|inducer|rotor|rotors|stator|stators)\b|cánh quạt|cánh bơm|bánh công tác|rô-?to|stato/,
  },
  {
    id: "housings",
    label: "Vỏ & thân máy",
    pattern:
      /\b(housing|housings|casing|casings|volute|manifold|manifolds)\b|vỏ hộp|thân máy|vỏ máy|ống góp|bồn áp lực/,
  },
  {
    id: "seals",
    label: "Phớt & gioăng",
    pattern: /\b(seal|seals|gasket|gaskets|o-ring|o-rings)\b|phớt|gioăng|vòng đệm/,
  },
  {
    id: "fasteners",
    label: "Chi tiết ghép",
    pattern: /\b(fastener|fasteners|bolt|bolts|screw|screws|nut|nuts)\b|bu ?lông|đai ốc|vít|chốt định vị/,
  },
  {
    id: "frames",
    label: "Khung & giá đỡ",
    pattern: /\b(frame|frames|bracket|brackets|mount|mounts|flange|flanges)\b|khung|giá đỡ|mặt bích|bệ máy/,
  },
  {
    id: "electronics",
    label: "Điện & mạch PCB",
    pattern:
      /\b(pcb|mcu|stm32|esp32|jetson|plc|sensor|sensors|lidar|driver|inverter|controller|circuit|wiring)s?\b|mạch|điều khiển|cảm biến|tủ điện|biến tần|bo mạch/,
  },
];

export function machineTypeOf(title: string, details: string): string {
  for (const text of [title.toLowerCase(), details.toLowerCase()]) {
    const found = MACHINE_TYPES.find((type) => type.pattern.test(text));
    if (found) return found.id;
  }
  return OTHER_MACHINE.id;
}

export function partKindsOf(text: string): string[] {
  const haystack = text.toLowerCase();
  return PART_KINDS.filter((kind) => kind.pattern.test(haystack)).map((kind) => kind.id);
}
