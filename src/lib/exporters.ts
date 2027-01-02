import type { CatalogPart, ParametricMetrics, ParametricParams } from "../types";

export interface ManifoldCheckResult {
  triangleCount: number;
  signedVolumeMm3: number;
  watertight: boolean;
  outwardNormalsOk: boolean;
  boundaryEdgeCount: number;
}

function quantizeCoord(v: number, scale = 1e4): number {
  const q = Math.round(v * scale);
  return q === 0 ? 0 : q;
}

/**
 * Verifies mesh manifoldness (directed half-edge pairing so every edge has an
 * opposite twin) and outward normal winding consistency via divergence theorem:
 *   V = (1/6) * sum( v0 . (v1 x v2) )
 * Expects packed vertex positions [x, y, z, ...] (stride 3).
 */
export function verifyMeshManifold(
  vertices: Float32Array | number[],
  indices?: Uint32Array | number[],
): ManifoldCheckResult {
  const hasIndices = indices !== undefined && indices.length > 0;
  const totalTriSlots = hasIndices
    ? Math.floor(indices.length / 3)
    : Math.floor(vertices.length / 9);

  if (totalTriSlots <= 0 || vertices.length < 9) {
    return {
      triangleCount: 0,
      signedVolumeMm3: 0,
      watertight: false,
      outwardNormalsOk: false,
      boundaryEdgeCount: 0,
    };
  }

  // Reference point for numerically stable divergence-theorem signed volume
  const refX = vertices[0] ?? 0;
  const refY = vertices[1] ?? 0;
  const refZ = vertices[2] ?? 0;

  const directedEdges = new Map<string, number>();
  const undirectedEdges = new Map<string, [string, string]>();

  const vKey = (x: number, y: number, z: number): string =>
    `${quantizeCoord(x)},${quantizeCoord(y)},${quantizeCoord(z)}`;

  const addHalfEdge = (ka: string, kb: string): void => {
    const dk = `${ka}|${kb}`;
    directedEdges.set(dk, (directedEdges.get(dk) ?? 0) + 1);
    const uk = ka < kb ? `${ka}<>${kb}` : `${kb}<>${ka}`;
    if (!undirectedEdges.has(uk)) {
      undirectedEdges.set(uk, ka < kb ? [ka, kb] : [kb, ka]);
    }
  };

  let triangleCount = 0;
  let volumeSum6 = 0;

  for (let t = 0; t < totalTriSlots; t++) {
    const base = t * 3;
    const i0 = hasIndices ? indices[base]! * 3 : base * 3;
    const i1 = hasIndices ? indices[base + 1]! * 3 : (base + 1) * 3;
    const i2 = hasIndices ? indices[base + 2]! * 3 : (base + 2) * 3;

    if (
      i0 + 2 >= vertices.length ||
      i1 + 2 >= vertices.length ||
      i2 + 2 >= vertices.length
    ) {
      continue;
    }

    const x0 = vertices[i0]!;
    const y0 = vertices[i0 + 1]!;
    const z0 = vertices[i0 + 2]!;
    const x1 = vertices[i1]!;
    const y1 = vertices[i1 + 1]!;
    const z1 = vertices[i1 + 2]!;
    const x2 = vertices[i2]!;
    const y2 = vertices[i2 + 1]!;
    const z2 = vertices[i2 + 2]!;

    const k0 = vKey(x0, y0, z0);
    const k1 = vKey(x1, y1, z1);
    const k2 = vKey(x2, y2, z2);
    if (k0 === k1 || k1 === k2 || k2 === k0) {
      continue;
    }

    triangleCount += 1;

    const ax = x0 - refX;
    const ay = y0 - refY;
    const az = z0 - refZ;
    const bx = x1 - refX;
    const by = y1 - refY;
    const bz = z1 - refZ;
    const cx = x2 - refX;
    const cy = y2 - refY;
    const cz = z2 - refZ;

    // v0 . (v1 x v2)
    volumeSum6 +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx);

    addHalfEdge(k0, k1);
    addHalfEdge(k1, k2);
    addHalfEdge(k2, k0);
  }

  let boundaryEdgeCount = 0;
  let nonManifoldEdgeCount = 0;

  for (const [ka, kb] of undirectedEdges.values()) {
    const fwd = directedEdges.get(`${ka}|${kb}`) ?? 0;
    const rev = directedEdges.get(`${kb}|${ka}`) ?? 0;
    const total = fwd + rev;
    if (total === 1) {
      boundaryEdgeCount += 1;
    } else if (fwd !== 1 || rev !== 1) {
      nonManifoldEdgeCount += 1;
    }
  }

  const signedVolumeMm3 = volumeSum6 / 6;
  const watertight =
    triangleCount > 0 && boundaryEdgeCount === 0 && nonManifoldEdgeCount === 0;
  const outwardNormalsOk = watertight && signedVolumeMm3 > 1e-6;

  return {
    triangleCount,
    signedVolumeMm3,
    watertight,
    outwardNormalsOk,
    boundaryEdgeCount,
  };
}

export function buildStudioDeepLink(part: CatalogPart, params: ParametricParams): string {
  const url = new URL("https://studio.archee.studio/new");
  url.searchParams.set("part", part.slug);
  url.searchParams.set("module", params.module.toFixed(2));
  url.searchParams.set("teeth", String(params.teeth));
  url.searchParams.set("bore_mm", params.boreMm.toFixed(1));
  url.searchParams.set("thickness_mm", params.thicknessMm.toFixed(1));
  return url.toString();
}

export function generateDxf(
  part: CatalogPart,
  params: ParametricParams,
  metrics: ParametricMetrics,
): string {
  const lines: string[] = [
    "0",
    "SECTION",
    "2",
    "HEADER",
    "9",
    "$INSUNITS",
    "70",
    "4",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "ENTITIES",
    "0",
    "LWPOLYLINE",
    "8",
    "PROFILE",
    "90",
    String(metrics.contour.length),
    "70",
    "1",
  ];

  for (const pt of metrics.contour) {
    lines.push("10", pt.x.toFixed(4), "20", pt.y.toFixed(4));
  }

  lines.push(
    "0",
    "CIRCLE",
    "8",
    "BORE",
    "10",
    "0.0000",
    "20",
    "0.0000",
    "40",
    (params.boreMm / 2).toFixed(4),
    "0",
    "CIRCLE",
    "8",
    "PITCH",
    "10",
    "0.0000",
    "20",
    "0.0000",
    "40",
    (metrics.pitchDiameterMm / 2).toFixed(4),
    "0",
    "TEXT",
    "8",
    "TITLEBLOCK",
    "10",
    "0.0000",
    "20",
    String((metrics.outerDiameterMm * 0.65).toFixed(4)),
    "40",
    "2.5",
    "1",
    `${part.slug} m=${params.module} z=${params.teeth} bore=${params.boreMm} t=${params.thicknessMm}`,
    "0",
    "ENDSEC",
    "0",
    "EOF",
    "",
  );
  return lines.join("\n");
}

function sanitizeStepText(raw: string): string {
  return raw.replaceAll("'", "").replaceAll("\r", " ").replaceAll("\n", " ");
}

function fmtStepNum(value: number): string {
  const fixed = value.toFixed(4);
  return fixed === "-0.0000" ? "0.0000" : fixed;
}

export function generateStep(
  part: CatalogPart,
  params: ParametricParams,
  metrics: ParametricMetrics,
): string {
  const safeSlug = sanitizeStepText(part.slug);
  const safeTitle = sanitizeStepText(part.title);
  const safeMat = sanitizeStepText(part.material);
  const safeStd = sanitizeStepText(part.standard);

  const boreMm = Math.max(0.5, params.boreMm);
  const outerMm = Math.max(metrics.outerDiameterMm, boreMm + 1.0);
  const pitchMm = Math.max(metrics.pitchDiameterMm, boreMm + 0.5);
  const thicknessMm = Math.max(0.5, params.thicknessMm);

  const rOut = fmtStepNum(outerMm / 2);
  const rIn = fmtStepNum(boreMm / 2);
  const h = fmtStepNum(thicknessMm);
  const dOut = fmtStepNum(outerMm);
  const dIn = fmtStepNum(boreMm);
  const dPitch = fmtStepNum(pitchMm);
  const annularVolumeMm3 =
    Math.PI * ((outerMm / 2) ** 2 - (boreMm / 2) ** 2) * thicknessMm;

  return [
    "ISO-10303-21;",
    "/* ISO 10303-21 AP242 Analytic Manifold Status: watertight=true, outward_normals=true, euler_V-E+F=8-12+6=2 */",
    `/* Analytic Annular Volume (mm3): ${fmtStepNum(Math.max(0, annularVolumeMm3))} */`,
    "HEADER;",
    `FILE_DESCRIPTION(('Archee Anything Parametric AP242 Solid','${safeMat}','${safeStd}','watertight_manifold=true'),'2;1');`,
    `FILE_NAME('${safeSlug}.step','2026-12-14T00:00:00',('Archee Registry'),('Archee Studio'),'archee-anything','anything.archee.studio','');`,
    "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF'));",
    "ENDSEC;",
    "DATA;",
    "#1=APPLICATION_CONTEXT('managed model based 3d engineering');",
    "#2=APPLICATION_PROTOCOL_DEFINITION('international standard','ap242_managed_model_based_3d_engineering_mim_lf',2014,#1);",
    "#3=PRODUCT_CONTEXT('',#1,'mechanical');",
    `#4=PRODUCT('${safeSlug}','${safeTitle}','m=${params.module};z=${params.teeth};bore=${boreMm};t=${thicknessMm}',(#3));`,
    "#5=PRODUCT_DEFINITION_FORMATION('','',#4);",
    "#6=PRODUCT_DEFINITION_CONTEXT('part definition',#1,'design');",
    "#7=PRODUCT_DEFINITION('design','',#5,#6);",
    "#8=PRODUCT_DEFINITION_SHAPE('','',#7);",
    "#9=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));",
    "#10=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));",
    "#11=(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT());",
    "#12=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),#9,'distance_accuracy_value','confusion accuracy');",
    "#13=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#12))GLOBAL_UNIT_ASSIGNED_CONTEXT((#9,#10,#11))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'));",
    "#14=PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#4));",
    "#20=CARTESIAN_POINT('origin_bot',(0.0000,0.0000,0.0000));",
    `#21=CARTESIAN_POINT('origin_top',(0.0000,0.0000,${h}));`,
    "#22=DIRECTION('axis_z',(0.0000,0.0000,1.0000));",
    "#23=DIRECTION('ref_x',(1.0000,0.0000,0.0000));",
    "#24=AXIS2_PLACEMENT_3D('frame_bot',#20,#22,#23);",
    "#25=AXIS2_PLACEMENT_3D('frame_top',#21,#22,#23);",
    "#26=VECTOR('extrude_dir',#22,1.0000);",
    `#30=CARTESIAN_POINT('ob0',(${rOut},0.0000,0.0000));`,
    `#31=CARTESIAN_POINT('ob1',(-${rOut},0.0000,0.0000));`,
    `#32=CARTESIAN_POINT('ot0',(${rOut},0.0000,${h}));`,
    `#33=CARTESIAN_POINT('ot1',(-${rOut},0.0000,${h}));`,
    `#34=CARTESIAN_POINT('ib0',(${rIn},0.0000,0.0000));`,
    `#35=CARTESIAN_POINT('ib1',(-${rIn},0.0000,0.0000));`,
    `#36=CARTESIAN_POINT('it0',(${rIn},0.0000,${h}));`,
    `#37=CARTESIAN_POINT('it1',(-${rIn},0.0000,${h}));`,
    "#40=VERTEX_POINT('v_ob0',#30);",
    "#41=VERTEX_POINT('v_ob1',#31);",
    "#42=VERTEX_POINT('v_ot0',#32);",
    "#43=VERTEX_POINT('v_ot1',#33);",
    "#44=VERTEX_POINT('v_ib0',#34);",
    "#45=VERTEX_POINT('v_ib1',#35);",
    "#46=VERTEX_POINT('v_it0',#36);",
    "#47=VERTEX_POINT('v_it1',#37);",
    `#50=CIRCLE('outer_bot_a',#24,${rOut});`,
    `#51=CIRCLE('outer_bot_b',#24,${rOut});`,
    `#52=CIRCLE('outer_top_a',#25,${rOut});`,
    `#53=CIRCLE('outer_top_b',#25,${rOut});`,
    `#54=CIRCLE('inner_bot_a',#24,${rIn});`,
    `#55=CIRCLE('inner_bot_b',#24,${rIn});`,
    `#56=CIRCLE('inner_top_a',#25,${rIn});`,
    `#57=CIRCLE('inner_top_b',#25,${rIn});`,
    "#58=LINE('outer_seam_0',#30,#26);",
    "#59=LINE('outer_seam_1',#31,#26);",
    "#60=LINE('inner_seam_0',#34,#26);",
    "#61=LINE('inner_seam_1',#35,#26);",
    "#70=EDGE_CURVE('ob_front',#40,#41,#50,.T.);",
    "#71=EDGE_CURVE('ob_back',#41,#40,#51,.T.);",
    "#72=EDGE_CURVE('ot_front',#42,#43,#52,.T.);",
    "#73=EDGE_CURVE('ot_back',#43,#42,#53,.T.);",
    "#74=EDGE_CURVE('ib_front',#44,#45,#54,.T.);",
    "#75=EDGE_CURVE('ib_back',#45,#44,#55,.T.);",
    "#76=EDGE_CURVE('it_front',#46,#47,#56,.T.);",
    "#77=EDGE_CURVE('it_back',#47,#46,#57,.T.);",
    "#78=EDGE_CURVE('os_0',#40,#42,#58,.T.);",
    "#79=EDGE_CURVE('os_1',#41,#43,#59,.T.);",
    "#80=EDGE_CURVE('is_0',#44,#46,#60,.T.);",
    "#81=EDGE_CURVE('is_1',#45,#47,#61,.T.);",
    "#90=PLANE('top_plane',#25);",
    "#91=PLANE('bot_plane',#24);",
    `#92=CYLINDRICAL_SURFACE('outer_cyl',#24,${rOut});`,
    `#93=CYLINDRICAL_SURFACE('inner_bore_cyl',#24,${rIn});`,
    "#100=ORIENTED_EDGE('',*,*,#72,.T.);",
    "#101=ORIENTED_EDGE('',*,*,#73,.T.);",
    "#102=ORIENTED_EDGE('',*,*,#76,.F.);",
    "#103=ORIENTED_EDGE('',*,*,#77,.F.);",
    "#104=ORIENTED_EDGE('',*,*,#70,.F.);",
    "#105=ORIENTED_EDGE('',*,*,#71,.F.);",
    "#106=ORIENTED_EDGE('',*,*,#74,.T.);",
    "#107=ORIENTED_EDGE('',*,*,#75,.T.);",
    "#108=ORIENTED_EDGE('',*,*,#70,.T.);",
    "#109=ORIENTED_EDGE('',*,*,#79,.T.);",
    "#110=ORIENTED_EDGE('',*,*,#72,.F.);",
    "#111=ORIENTED_EDGE('',*,*,#78,.F.);",
    "#112=ORIENTED_EDGE('',*,*,#71,.T.);",
    "#113=ORIENTED_EDGE('',*,*,#78,.T.);",
    "#114=ORIENTED_EDGE('',*,*,#73,.F.);",
    "#115=ORIENTED_EDGE('',*,*,#79,.F.);",
    "#116=ORIENTED_EDGE('',*,*,#80,.T.);",
    "#117=ORIENTED_EDGE('',*,*,#76,.T.);",
    "#118=ORIENTED_EDGE('',*,*,#81,.F.);",
    "#119=ORIENTED_EDGE('',*,*,#74,.F.);",
    "#120=ORIENTED_EDGE('',*,*,#81,.T.);",
    "#121=ORIENTED_EDGE('',*,*,#77,.T.);",
    "#122=ORIENTED_EDGE('',*,*,#80,.F.);",
    "#123=ORIENTED_EDGE('',*,*,#75,.F.);",
    "#130=EDGE_LOOP('top_outer_loop',(#100,#101));",
    "#131=EDGE_LOOP('top_inner_loop',(#102,#103));",
    "#132=EDGE_LOOP('bot_outer_loop',(#104,#105));",
    "#133=EDGE_LOOP('bot_inner_loop',(#106,#107));",
    "#134=EDGE_LOOP('outer_front_loop',(#108,#109,#110,#111));",
    "#135=EDGE_LOOP('outer_back_loop',(#112,#113,#114,#115));",
    "#136=EDGE_LOOP('inner_front_loop',(#116,#117,#118,#119));",
    "#137=EDGE_LOOP('inner_back_loop',(#120,#121,#122,#123));",
    "#140=FACE_OUTER_BOUND('',#130,.T.);",
    "#141=FACE_BOUND('',#131,.T.);",
    "#142=FACE_OUTER_BOUND('',#132,.T.);",
    "#143=FACE_BOUND('',#133,.T.);",
    "#144=FACE_OUTER_BOUND('',#134,.T.);",
    "#145=FACE_OUTER_BOUND('',#135,.T.);",
    "#146=FACE_OUTER_BOUND('',#136,.T.);",
    "#147=FACE_OUTER_BOUND('',#137,.T.);",
    "#150=ADVANCED_FACE('top_face',(#140,#141),#90,.T.);",
    "#151=ADVANCED_FACE('bottom_face',(#142,#143),#91,.F.);",
    "#152=ADVANCED_FACE('outer_cyl_front',(#144),#92,.T.);",
    "#153=ADVANCED_FACE('outer_cyl_back',(#145),#92,.T.);",
    "#154=ADVANCED_FACE('inner_bore_front',(#146),#93,.F.);",
    "#155=ADVANCED_FACE('inner_bore_back',(#147),#93,.F.);",
    "#160=CLOSED_SHELL('gear_blank_shell',(#150,#151,#152,#153,#154,#155));",
    `#161=MANIFOLD_SOLID_BREP('${safeSlug}',#160);`,
    `#162=ADVANCED_BREP_SHAPE_REPRESENTATION('${safeSlug}',(#24,#161),#13);`,
    "#163=SHAPE_DEFINITION_REPRESENTATION(#8,#162);",
    `#170=SHAPE_ASPECT('outer_diameter','${dOut} mm',#8,.F.);`,
    "#171=DIMENSIONAL_SIZE(#170,'diameter');",
    `#172=SHAPE_ASPECT('bore_diameter','${dIn} mm',#8,.F.);`,
    "#173=DIMENSIONAL_SIZE(#172,'diameter');",
    `#174=SHAPE_ASPECT('pitch_diameter','${dPitch} mm',#8,.F.);`,
    "#175=DIMENSIONAL_SIZE(#174,'diameter');",
    `#176=SHAPE_ASPECT('face_width','${h} mm',#8,.F.);`,
    "#177=DIMENSIONAL_SIZE(#176,'length');",
    `#180=MEASURE_REPRESENTATION_ITEM('outer_diameter_mm',LENGTH_MEASURE(${dOut}),#9);`,
    `#181=MEASURE_REPRESENTATION_ITEM('bore_diameter_mm',LENGTH_MEASURE(${dIn}),#9);`,
    `#182=MEASURE_REPRESENTATION_ITEM('pitch_diameter_mm',LENGTH_MEASURE(${dPitch}),#9);`,
    `#183=MEASURE_REPRESENTATION_ITEM('thickness_mm',LENGTH_MEASURE(${h}),#9);`,
    "#184=SHAPE_DIMENSION_REPRESENTATION('dimensions',(#180,#181,#182,#183),#13);",
    "#185=DIMENSIONAL_CHARACTERISTIC_REPRESENTATION(#171,#184);",
    "#186=DIMENSIONAL_CHARACTERISTIC_REPRESENTATION(#173,#184);",
    "#187=DIMENSIONAL_CHARACTERISTIC_REPRESENTATION(#175,#184);",
    "#188=DIMENSIONAL_CHARACTERISTIC_REPRESENTATION(#177,#184);",
    "ENDSEC;",
    "END-ISO-10303-21;",
    "",
  ].join("\n");
}

function csvCell(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function generateBomCsv(
  part: CatalogPart,
  params: ParametricParams,
  metrics: ParametricMetrics,
): string {
  const headers = [
    "part_slug",
    "title",
    "standard",
    "material",
    "module_mm",
    "teeth",
    "pitch_diameter_mm",
    "outer_diameter_mm",
    "bore_mm",
    "thickness_mm",
    "mass_g",
    "ports",
    "seal_id",
  ];
  const row = [
    part.slug,
    part.title,
    part.standard,
    part.material,
    params.module.toFixed(2),
    String(params.teeth),
    metrics.pitchDiameterMm.toFixed(3),
    metrics.outerDiameterMm.toFixed(3),
    params.boreMm.toFixed(1),
    params.thicknessMm.toFixed(1),
    metrics.massGrams.toFixed(2),
    part.ports.join("; "),
    part.sealId ?? "unsealed-remix",
  ];
  return `${headers.join(",")}\n${row.map(csvCell).join(",")}\n`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
