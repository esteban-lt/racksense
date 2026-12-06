// Procedural industrial pallet rack.
// Units: meters. Y up. Front (aisle side) faces +Z. Origin: base center, floor level.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from 'three';

export type MaterialName = 'Frame_Steel' | 'Beam_Orange' | 'Shelf_Deck' | 'Cargo_Box' | 'Sensor_Body' | 'Sensor_Status';

export interface RackParams {
  levels: number;
  uprights: number;        // posts across the width; 2 = one bay
  autoUprights: boolean;   // derive `uprights` from width and maxBeamLength
  maxBeamLength: number;
  height: number;
  width: number;
  depth: number;
  postSize: number;
  firstLevel: number;      // top of the first level beams above the floor
  sensorPost: number;      // 1 = leftmost post seen from the aisle
  sensorSide: 'front' | 'back';
  sensorHeight: number | null;   // null = just below the top
  cargoType: 'auto' | 'boxes' | 'pallets';
  cargoDensity: number;    // 0..1 share of cargo positions that are occupied
  includeCargo: boolean;
  colors: Record<MaterialName, string>;
}

export type ResolvedRackParams = RackParams & { sensorHeight: number };

export const DEFAULTS: RackParams = {
  levels: 4,
  uprights: 2,
  autoUprights: false,
  maxBeamLength: 2.7,
  height: 2.4,
  width: 1.8,
  depth: 0.9,
  postSize: 0.08,
  firstLevel: 0.2,
  sensorPost: 2,
  sensorSide: 'front',
  sensorHeight: null,
  cargoType: 'auto',
  cargoDensity: 1,
  includeCargo: true,
  colors: {
    Frame_Steel: '#79828d',
    Beam_Orange: '#f26a1b',
    Shelf_Deck: '#a4acb5',
    Cargo_Box: '#c09a68',
    Sensor_Body: '#33404f',
    Sensor_Status: '#2fd673',
  },
};

// Secondary dimensions, in meters unless noted
export const DETAIL = {
  chamfer: 0.004,
  slotPitch: 0.075,
  slotHeight: 0.032,
  slotWidthRatio: 0.32,
  slotRelief: 0.002,
  slotShade: 0.42,
  braceRatio: 0.4,
  braceMargin: 0.12,
  footPlateThickness: 0.008,
  footPlateXRatio: 1.9,
  footPlateZRatio: 1.5,
  boltRadius: 0.011,
  boltHeight: 0.01,
  beamHeight: 0.1,
  beamDepth: 0.05,
  bracketThickness: 0.008,
  bracketExtra: 0.05,
  deckThickness: 0.02,
  deckDrop: 0.004,
  deckPanelTarget: 0.6,
  deckGap: 0.006,
  deckBarSize: 0.03,
  sensorScale: 1.5,        // enlarged so the LED reads at card size
  sensorDrop: 0.22,
  cargoSeed: 7,
  cargoMaxHeight: 0.9,
  palletWidth: 1.0,
  palletDepth: 1.2,
  palletHeight: 0.144,
  palletGap: 0.06,
  palletMinClear: 0.7,     // 'auto' switches to pallets from this clearance
  palletLoadMax: 1.5,
  palletLayer: 0.32,
  maxUprights: 10,
  cargoBoxTarget: 0.45,
  minBay: 0.4,
  cargoChamfer: 0.006,
};

const MATERIAL_SPECS: Record<MaterialName, { metalness: number; roughness: number; vertexColors?: boolean; emissive?: boolean }> = {
  Frame_Steel: { metalness: 0.25, roughness: 0.55, vertexColors: true },
  Beam_Orange: { metalness: 0.1, roughness: 0.6 },
  Shelf_Deck: { metalness: 0.3, roughness: 0.5 },
  Cargo_Box: { metalness: 0, roughness: 0.9, vertexColors: true },
  Sensor_Body: { metalness: 0.1, roughness: 0.65 },
  Sensor_Status: { metalness: 0, roughness: 0.4, emissive: true },
};

export const MATERIAL_NAMES = Object.keys(MATERIAL_SPECS) as MaterialName[];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const maxUprights = (params: Pick<RackParams, 'width' | 'postSize'>, wanted = Infinity) => {
  const fit = Math.floor((params.width - params.postSize) / (params.postSize + DETAIL.minBay)) + 1;
  return Math.max(2, Math.min(wanted, fit));
};

export const wantedUprights = (params: RackParams) =>
  params.autoUprights
    ? Math.ceil((params.width - params.postSize) / (params.maxBeamLength + params.postSize)) + 1
    : params.uprights;

export const resolveParams = (input: Partial<RackParams> = {}): ResolvedRackParams => {
  const params = { ...DEFAULTS, ...input, colors: { ...DEFAULTS.colors, ...input.colors } };
  const levels = Math.max(1, Math.round(params.levels));
  const uprights = maxUprights(params, clamp(Math.round(wantedUprights(params)), 2, DETAIL.maxUprights));

  return {
    ...params,
    levels,
    uprights,
    sensorPost: clamp(Math.round(params.sensorPost), 1, uprights),
    sensorHeight: params.sensorHeight == null
      ? params.height - DETAIL.sensorDrop
      : clamp(params.sensorHeight, 0.2, params.height - 0.12),
    cargoDensity: clamp(params.cargoDensity, 0, 1),
  };
};

// Even spacing: every level (including the top one) gets the same clearance
export const levelLayout = (input: Partial<RackParams>) => {
  const params = resolveParams(input);
  const spacing = (params.height - params.firstLevel) / params.levels;
  const heights = Array.from({ length: params.levels }, (_, index) => +(params.firstLevel + index * spacing).toFixed(6));
  return { spacing, heights };
};

const shelfName = (index: number) => `Shelf_${String(index + 1).padStart(2, '0')}`;
const cargoName = (index: number) => `Cargo_${String(index + 1).padStart(2, '0')}`;

const SIGNS = [-1, 1];

// Flat-shaded, indexed geometry with an optional per-vertex shade
const createBuilder = (useColor: boolean) => {
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
  const edgeA = new Vector3(), edgeB = new Vector3(), normal = new Vector3(), centroidOffset = new Vector3();

  // Convex polygon whose normal is flipped to point away from `center`
  const addPolygon = (vertices: Vector3[], center: Vector3, shade = 1) => {
    edgeA.subVectors(vertices[1], vertices[0]);
    edgeB.subVectors(vertices[2], vertices[0]);
    normal.crossVectors(edgeA, edgeB);
    if (normal.lengthSq() < 1e-16) return;
    normal.normalize();
    centroidOffset.set(0, 0, 0);
    for (const vertex of vertices) centroidOffset.add(vertex);
    centroidOffset.multiplyScalar(1 / vertices.length).sub(center);
    let ordered = vertices;
    if (normal.dot(centroidOffset) < 0) { ordered = vertices.slice().reverse(); normal.negate(); }
    const firstIndex = positions.length / 3;
    const shadeByte = Math.round(clamp(shade, 0, 1) * 255);
    for (const vertex of ordered) {
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      if (useColor) colors.push(shadeByte, shadeByte, shadeByte, 255);
    }
    for (let corner = 1; corner < ordered.length - 1; corner++) indices.push(firstIndex, firstIndex + corner, firstIndex + corner + 1);
  };

  // Box centered on the matrix origin, with all 12 edges chamfered by `chamfer`
  const addBox = (sizeX: number, sizeY: number, sizeZ: number, chamfer: number, matrix: Matrix4, shade = 1) => {
    const halfX = sizeX / 2, halfY = sizeY / 2, halfZ = sizeZ / 2;
    const bevel = clamp(chamfer, 0, Math.min(sizeX, sizeY, sizeZ) * 0.3);
    const transform = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(matrix);
    const center = transform(0, 0, 0);
    // Corners of the X, Y and Z faces, inset by the bevel along the other two axes
    const xFaceCorner = (signX: number, signY: number, signZ: number) => transform(signX * halfX, signY * (halfY - bevel), signZ * (halfZ - bevel));
    const yFaceCorner = (signX: number, signY: number, signZ: number) => transform(signX * (halfX - bevel), signY * halfY, signZ * (halfZ - bevel));
    const zFaceCorner = (signX: number, signY: number, signZ: number) => transform(signX * (halfX - bevel), signY * (halfY - bevel), signZ * halfZ);
    for (const signX of SIGNS) addPolygon([xFaceCorner(signX, -1, -1), xFaceCorner(signX, 1, -1), xFaceCorner(signX, 1, 1), xFaceCorner(signX, -1, 1)], center, shade);
    for (const signY of SIGNS) addPolygon([yFaceCorner(-1, signY, -1), yFaceCorner(1, signY, -1), yFaceCorner(1, signY, 1), yFaceCorner(-1, signY, 1)], center, shade);
    for (const signZ of SIGNS) addPolygon([zFaceCorner(-1, -1, signZ), zFaceCorner(1, -1, signZ), zFaceCorner(1, 1, signZ), zFaceCorner(-1, 1, signZ)], center, shade);
    if (bevel > 0) {
      for (const signX of SIGNS) for (const signZ of SIGNS) addPolygon([xFaceCorner(signX, -1, signZ), xFaceCorner(signX, 1, signZ), zFaceCorner(signX, 1, signZ), zFaceCorner(signX, -1, signZ)], center, shade);
      for (const signY of SIGNS) for (const signZ of SIGNS) addPolygon([yFaceCorner(-1, signY, signZ), yFaceCorner(1, signY, signZ), zFaceCorner(1, signY, signZ), zFaceCorner(-1, signY, signZ)], center, shade);
      for (const signX of SIGNS) for (const signY of SIGNS) addPolygon([xFaceCorner(signX, signY, -1), xFaceCorner(signX, signY, 1), yFaceCorner(signX, signY, 1), yFaceCorner(signX, signY, -1)], center, shade);
      for (const signX of SIGNS) for (const signY of SIGNS) for (const signZ of SIGNS) {
        addPolygon([xFaceCorner(signX, signY, signZ), yFaceCorner(signX, signY, signZ), zFaceCorner(signX, signY, signZ)], center, shade);
      }
    }
  };

  // Prism around local Y (bolt heads, cable gland)
  const addPrism = (radius: number, height: number, segments: number, matrix: Matrix4, shade = 1) => {
    const transform = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(matrix);
    const center = transform(0, 0, 0);
    const top: Vector3[] = [], bottom: Vector3[] = [];
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      top.push(transform(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius));
      bottom.push(transform(Math.cos(angle) * radius, -height / 2, Math.sin(angle) * radius));
    }
    for (let segment = 0; segment < segments; segment++) {
      const nextSegment = (segment + 1) % segments;
      addPolygon([bottom[segment], bottom[nextSegment], top[nextSegment], top[segment]], center, shade);
    }
    addPolygon(top, center, shade);
    addPolygon(bottom, center, shade);
  };

  const toGeometry = () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    if (useColor) geometry.setAttribute('color', new BufferAttribute(new Uint8Array(colors), 4, true));
    geometry.setIndex(new BufferAttribute(positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  };

  return { addPolygon, addBox, addPrism, toGeometry, vertexCount: () => positions.length / 3 };
};

type Builder = ReturnType<typeof createBuilder>;
type Random = (() => number) & { roundUp?: boolean };

interface Bay {
  centerX: number;
  beamLength: number;
  deckSpan: number;
  panelCount: number;
  panelWidth: number;
}

const mulberry32 = (seed: number): Random => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

const createMaterials = (colors: Record<MaterialName, string>) =>
  Object.fromEntries(MATERIAL_NAMES.map((name) => {
    const spec = MATERIAL_SPECS[name];
    const material = new MeshStandardMaterial({
      name,
      color: new Color(colors[name]),
      metalness: spec.metalness,
      roughness: spec.roughness,
      vertexColors: !!spec.vertexColors,
    });
    if (spec.emissive) material.emissive = new Color(colors[name]);
    return [name, material];
  })) as Record<MaterialName, MeshStandardMaterial>;

export const buildRack = (input: Partial<RackParams> = {}) => {
  const params = resolveParams(input);
  const { levels, height, width, depth, postSize, uprights } = params;
  const { spacing, heights } = levelLayout(params);
  const materials = createMaterials(params.colors);

  const translation = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
  const createMesh = (name: string, builder: Builder, material: MeshStandardMaterial) => {
    const mesh = new Mesh(builder.toGeometry(), material);
    mesh.name = name;
    return mesh;
  };

  // Post faces are pulled in by slotRelief so the slots keep the total depth
  const zFace = depth / 2 - DETAIL.slotRelief;
  const xPost = width / 2 - postSize / 2;
  const zPost = zFace - postSize / 2;
  const uprightXs = Array.from({ length: uprights }, (_, index) => -xPost + (index * 2 * xPost) / (uprights - 1));
  const zInner = zFace - DETAIL.beamDepth;

  const root = new Group();
  root.name = 'Rack_Root';

  // Frame: posts, perforations, side bracing, foot plates
  const frame = new Group();
  frame.name = 'Frame';
  const frameBuilder = createBuilder(true);

  uprightXs.forEach((uprightX, uprightIndex) => {
    const isFirst = uprightIndex === 0, isLast = uprightIndex === uprights - 1;
    for (const side of SIGNS) {
      frameBuilder.addBox(postSize, height, postSize, DETAIL.chamfer, translation(uprightX, height / 2, side * zPost));
      // perforations as one dark quad each, floating slotRelief off the face
      const slotZ = side * (zFace + DETAIL.slotRelief);
      const slotHalfWidth = (postSize * DETAIL.slotWidthRatio) / 2, slotHalfHeight = DETAIL.slotHeight / 2;
      for (let y = 0.06; y <= height - 0.04; y += DETAIL.slotPitch) {
        frameBuilder.addPolygon([
          new Vector3(uprightX - slotHalfWidth, y - slotHalfHeight, slotZ), new Vector3(uprightX + slotHalfWidth, y - slotHalfHeight, slotZ),
          new Vector3(uprightX + slotHalfWidth, y + slotHalfHeight, slotZ), new Vector3(uprightX - slotHalfWidth, y + slotHalfHeight, slotZ),
        ], new Vector3(uprightX, y, 0), DETAIL.slotShade);
      }
      // foot plate: grows only toward neighbouring bays, so the footprint stays width x depth
      const reach = postSize * (DETAIL.footPlateXRatio - 0.5), flush = postSize / 2 - 0.001;
      const xMin = uprightX - (isFirst ? flush : reach), xMax = uprightX + (isLast ? flush : reach);
      const plateDepth = postSize * DETAIL.footPlateZRatio, plateThickness = DETAIL.footPlateThickness;
      frameBuilder.addBox(xMax - xMin, plateThickness, plateDepth, DETAIL.chamfer,
        translation((xMin + xMax) / 2, plateThickness / 2, side * (zFace - 0.001 - plateDepth / 2)));
      for (const direction of SIGNS) {
        if ((direction < 0 && isFirst) || (direction > 0 && isLast)) continue;
        for (const boltInset of [0.3, 1.2]) {
          frameBuilder.addPrism(DETAIL.boltRadius, DETAIL.boltHeight, 6,
            translation(uprightX + direction * 0.95 * postSize, plateThickness + DETAIL.boltHeight / 2, side * (zFace - boltInset * postSize)), 0.8);
        }
      }
    }
    // side bracing: horizontals at each node, diagonals zig-zag between them
    const braceSize = postSize * DETAIL.braceRatio;
    const braceBottom = DETAIL.braceMargin, braceTop = height - DETAIL.braceMargin;
    const bracePanels = Math.max(1, Math.round((braceTop - braceBottom) / (2 * zPost)));
    const braceNodeY = (node: number) => braceBottom + (node * (braceTop - braceBottom)) / bracePanels;
    for (let node = 0; node <= bracePanels; node++) {
      frameBuilder.addBox(braceSize, braceSize, 2 * zPost, 0, translation(uprightX, braceNodeY(node), 0));
    }
    for (let panel = 0; panel < bracePanels; panel++) {
      const direction = panel % 2 === 0 ? 1 : -1;
      const rise = braceNodeY(panel + 1) - braceNodeY(panel), run = direction * 2 * zPost;
      const matrix = translation(uprightX, (braceNodeY(panel) + braceNodeY(panel + 1)) / 2, 0)
        .multiply(new Matrix4().makeRotationX(-Math.atan2(rise, run)));
      frameBuilder.addBox(braceSize * 0.8, braceSize, Math.hypot(rise, run), 0, matrix);
    }
  });
  frame.add(createMesh('Frame_Structure', frameBuilder, materials.Frame_Steel));
  root.add(frame);

  // Shelves: one group per level, origin at the top of its beams
  const bays: Bay[] = [];
  for (let bayIndex = 0; bayIndex < uprights - 1; bayIndex++) {
    const beamLength = uprightXs[bayIndex + 1] - uprightXs[bayIndex] - postSize;
    const deckSpan = beamLength - 2 * (DETAIL.bracketThickness + 0.002);
    const panelCount = Math.max(1, Math.round(deckSpan / DETAIL.deckPanelTarget));
    bays.push({
      centerX: (uprightXs[bayIndex] + uprightXs[bayIndex + 1]) / 2, beamLength, deckSpan, panelCount,
      panelWidth: (deckSpan - (panelCount - 1) * DETAIL.deckGap) / panelCount,
    });
  }

  heights.forEach((levelY, levelIndex) => {
    const shelf = new Group();
    shelf.name = shelfName(levelIndex);
    shelf.position.y = levelY;
    shelf.userData = { level: levelIndex + 1, height: levelY };

    const beamBuilder = createBuilder(false);
    const deckBuilder = createBuilder(false);
    const deckY = -DETAIL.deckDrop - DETAIL.deckThickness / 2;
    const barY = -DETAIL.deckDrop - DETAIL.deckThickness - DETAIL.deckBarSize / 2;
    for (const bay of bays) {
      for (const side of SIGNS) {
        beamBuilder.addBox(bay.beamLength, DETAIL.beamHeight, DETAIL.beamDepth, DETAIL.chamfer,
          translation(bay.centerX, -DETAIL.beamHeight / 2, side * (zFace - DETAIL.beamDepth / 2)));
        for (const end of SIGNS) {
          beamBuilder.addBox(DETAIL.bracketThickness, DETAIL.beamHeight + DETAIL.bracketExtra, postSize * 0.96, 0,
            translation(bay.centerX + end * (bay.beamLength / 2 - DETAIL.bracketThickness / 2), -DETAIL.beamHeight / 2, side * zPost));
        }
      }
      for (let panel = 0; panel < bay.panelCount; panel++) {
        const x = bay.centerX - bay.deckSpan / 2 + bay.panelWidth / 2 + panel * (bay.panelWidth + DETAIL.deckGap);
        deckBuilder.addBox(bay.panelWidth, DETAIL.deckThickness, 2 * zInner, DETAIL.chamfer, translation(x, deckY, 0));
      }
      const seamXs = bay.panelCount > 1
        ? Array.from({ length: bay.panelCount - 1 },
            (_, seam) => bay.centerX - bay.deckSpan / 2 + (seam + 1) * (bay.panelWidth + DETAIL.deckGap) - DETAIL.deckGap / 2)
        : [bay.centerX];
      for (const x of seamXs) deckBuilder.addBox(DETAIL.deckBarSize, DETAIL.deckBarSize, 2 * zInner, 0, translation(x, barY, 0));
    }
    shelf.add(createMesh(`${shelf.name}_Beams`, beamBuilder, materials.Beam_Orange));
    shelf.add(createMesh(`${shelf.name}_Deck`, deckBuilder, materials.Shelf_Deck));
    root.add(shelf);
  });

  // SensorNode: enclosure + status LED. Local +Z always points away from the rack.
  const sensor = new Group();
  sensor.name = 'SensorNode';
  const scale = DETAIL.sensorScale;
  const sensorHalfWidth = (0.1 * scale) / 2;
  const sensorX = clamp(uprightXs[params.sensorPost - 1], -width / 2 + sensorHalfWidth, width / 2 - sensorHalfWidth);
  const sensorFacing = params.sensorSide === 'back' ? -1 : 1;
  sensor.position.set(sensorX, params.sensorHeight, (sensorFacing * depth) / 2);
  if (sensorFacing < 0) sensor.rotation.y = Math.PI;
  const bodyBuilder = createBuilder(false);
  bodyBuilder.addBox(0.1 * scale, 0.17 * scale, 0.006 * scale, 0.002, translation(0, 0, 0.003 * scale));
  bodyBuilder.addBox(0.085 * scale, 0.14 * scale, 0.045 * scale, 0.006 * scale, translation(0, 0, (0.006 + 0.0225) * scale));
  bodyBuilder.addPrism(0.007 * scale, 0.03 * scale, 8, translation(0, -(0.07 + 0.012) * scale, 0.028 * scale));
  sensor.add(createMesh('SensorNode_Body', bodyBuilder, materials.Sensor_Body));
  const ledBuilder = createBuilder(false);
  ledBuilder.addBox(0.062 * scale, 0.026 * scale, 0.006 * scale, 0.002 * scale, translation(0, 0.038 * scale, (0.006 + 0.045 + 0.002) * scale));
  sensor.add(createMesh('SensorNode_LED', ledBuilder, materials.Sensor_Status));
  root.add(sensor);

  // Cargo: loose boxes or loaded pallets, one mesh per level
  const cargo = new Group();
  cargo.name = 'Cargo';
  if (params.includeCargo && params.cargoDensity > 0) {
    const rotationY = (angle: number) => new Matrix4().makeRotationY(angle);
    const addTape = (builder: Builder, matrix: Matrix4, halfWidth: number, halfDepth: number) => builder.addPolygon(
      [new Vector3(-halfWidth, 0, -halfDepth), new Vector3(halfWidth, 0, -halfDepth), new Vector3(halfWidth, 0, halfDepth), new Vector3(-halfWidth, 0, halfDepth)]
        .map((corner) => corner.applyMatrix4(matrix)),
      new Vector3(0, -1, 0).applyMatrix4(matrix), 0.7);

    const addBoxes = (builder: Builder, bay: Bay, clearance: number, random: Random, isOccupied: () => boolean) => {
      const usableWidth = bay.deckSpan - 0.04, usableDepth = 2 * zInner - 0.05;
      if (usableWidth < 0.25) return;
      const maxHeight = Math.min(clearance, DETAIL.cargoMaxHeight);
      const idealCount = usableWidth / Math.max(DETAIL.cargoBoxTarget, maxHeight * 0.85);
      const count = Math.max(1, random.roundUp ? Math.ceil(idealCount) : Math.floor(idealCount));
      const slotWidth = usableWidth / count;
      for (let slot = 0; slot < count; slot++) {
        const boxWidth = slotWidth * (0.66 + 0.2 * random());
        const boxDepth = usableDepth * (0.55 + 0.33 * random());
        const boxHeight = maxHeight * (0.45 + 0.5 * random());
        const x = bay.centerX - usableWidth / 2 + slotWidth * (slot + 0.5) + (random() - 0.5) * (slotWidth - boxWidth) * 0.4;
        const z = (random() - 0.5) * (usableDepth - boxDepth) * 0.5;
        const rotation = (random() - 0.5) * 0.1;
        const shade = 0.86 + 0.14 * random();
        const stack = [[boxWidth, boxHeight, boxDepth, 0]];
        if (random() < 0.4 && boxHeight < maxHeight * 0.6) {
          stack.push([boxWidth * 0.72, Math.min(maxHeight - boxHeight, boxHeight * 0.75), boxDepth * 0.72, boxHeight]);
        }
        // Drawn after all the random picks, so the density never reshuffles the sizes
        if (!isOccupied()) continue;
        for (const [layerWidth, layerHeight, layerDepth, baseY] of stack) {
          builder.addBox(layerWidth, layerHeight, layerDepth, DETAIL.cargoChamfer,
            translation(x, -DETAIL.deckDrop + baseY + layerHeight / 2, z).multiply(rotationY(rotation)), shade);
          addTape(builder, translation(x, -DETAIL.deckDrop + baseY + layerHeight + 0.001, z).multiply(rotationY(rotation)),
            layerWidth / 2 - DETAIL.cargoChamfer, Math.min(0.05, layerDepth * 0.2) / 2);
        }
      }
    };

    const addPallets = (builder: Builder, bay: Bay, clearance: number, random: Random, isOccupied: () => boolean, count: number) => {
      const usableWidth = bay.deckSpan - 0.04;
      const palletWidth = DETAIL.palletWidth, palletDepth = Math.min(DETAIL.palletDepth, depth - 0.06), palletHeight = DETAIL.palletHeight;
      const boardThickness = 0.022, runnerHeight = palletHeight - 2 * boardThickness;
      const pitch = usableWidth / count;
      for (let slot = 0; slot < count; slot++) {
        const x = bay.centerX - usableWidth / 2 + pitch * (slot + 0.5) + (random() - 0.5) * Math.min(0.06, pitch - palletWidth);
        const palletMatrix = translation(x, 0.001, 0).multiply(rotationY((random() - 0.5) * 0.04));
        const woodShade = 0.58 + 0.1 * random();
        const maxLoadHeight = Math.min(clearance - palletHeight - 0.05, DETAIL.palletLoadMax);
        const loadHeight = maxLoadHeight * (0.5 + 0.5 * random());
        const layers = clamp(Math.round(loadHeight / DETAIL.palletLayer), 1, 5);
        const hasSingleTopBox = layers > 1 && random() < 0.3;
        const boxPicks = Array.from({ length: layers * 2 }, () => [random(), random(), random()]);
        if (!isOccupied()) continue;
        const addPart = (partWidth: number, partHeight: number, partDepth: number, partX: number, partY: number, partZ: number, shade: number, chamfer = 0) =>
          builder.addBox(partWidth, partHeight, partDepth, chamfer, palletMatrix.clone().multiply(translation(partX, partY, partZ)), shade);
        for (const boardZ of [-palletDepth / 2 + 0.05, 0, palletDepth / 2 - 0.05]) {
          addPart(palletWidth, boardThickness, 0.1, 0, boardThickness / 2, boardZ, woodShade);
        }
        for (const runnerX of [-palletWidth / 2 + 0.05, 0, palletWidth / 2 - 0.05]) {
          addPart(0.1, runnerHeight, palletDepth, runnerX, boardThickness + runnerHeight / 2, 0, woodShade * 0.92);
        }
        const topBoardDepth = (palletDepth - 4 * 0.03) / 5;
        for (let board = 0; board < 5; board++) {
          addPart(palletWidth, boardThickness, topBoardDepth, 0, palletHeight - boardThickness / 2,
            -palletDepth / 2 + topBoardDepth / 2 + board * (topBoardDepth + 0.03), woodShade);
        }
        if (maxLoadHeight < 0.12) continue;
        const layerHeight = loadHeight / layers, halfWidth = (palletWidth - 0.04) / 2;
        for (let layer = 0; layer < layers; layer++) {
          const isTopLayer = layer === layers - 1;
          for (let boxIndex = 0; boxIndex < 2; boxIndex++) {
            if (isTopLayer && hasSingleTopBox && boxIndex === 1) continue;
            const [depthPick, xPick, zPick] = boxPicks[layer * 2 + boxIndex];
            const boxWidth = halfWidth - 0.01, boxDepth = palletDepth - 0.06 - depthPick * 0.05;
            const boxX = (boxIndex - 0.5) * halfWidth + (xPick - 0.5) * 0.012, boxZ = (zPick - 0.5) * 0.03;
            addPart(boxWidth, layerHeight - 0.004, boxDepth, boxX, palletHeight + layer * layerHeight + layerHeight / 2, boxZ,
              0.86 + 0.14 * depthPick, DETAIL.cargoChamfer);
            if (isTopLayer) {
              addTape(builder, palletMatrix.clone().multiply(translation(boxX, palletHeight + (layer + 1) * layerHeight - 0.001, boxZ)),
                boxWidth / 2 - DETAIL.cargoChamfer, 0.025);
            }
          }
        }
      }
    };

    heights.forEach((levelY, levelIndex) => {
      const clearance = (levelIndex < levels - 1 ? spacing - DETAIL.beamHeight : spacing) - 0.03;
      if (clearance < 0.06) return;
      const cargoBuilder = createBuilder(true);
      bays.forEach((bay, bayIndex) => {
        const random = mulberry32(DETAIL.cargoSeed + levelIndex * 101 + bayIndex * 13);
        random.roundUp = (levelIndex + bayIndex) % 2 === 0;
        // separate stream: density never reshuffles sizes
        const occupancyRandom = mulberry32(DETAIL.cargoSeed * 977 + levelIndex * 31 + bayIndex * 7);
        const isOccupied = () => occupancyRandom() < params.cargoDensity;
        const palletsThatFit = Math.floor((bay.deckSpan - 0.04 + DETAIL.palletGap) / (DETAIL.palletWidth + DETAIL.palletGap));
        const wantsPallets = params.cargoType === 'pallets' || (params.cargoType === 'auto' && clearance >= DETAIL.palletMinClear);
        if (wantsPallets && palletsThatFit >= 1 && clearance >= DETAIL.palletHeight + 0.2) {
          addPallets(cargoBuilder, bay, clearance, random, isOccupied, palletsThatFit);
        } else {
          addBoxes(cargoBuilder, bay, clearance, random, isOccupied);
        }
      });
      if (!cargoBuilder.vertexCount()) return;
      const cargoMesh = createMesh(cargoName(levelIndex), cargoBuilder, materials.Cargo_Box);
      cargoMesh.position.y = levelY;
      cargoMesh.userData = { level: levelIndex + 1 };
      cargo.add(cargoMesh);
    });
  }
  root.add(cargo);

  root.userData = { levelHeights: heights };
  return root;
};

export const rackMaterials = (root: Object3D) => {
  const materials = new Set<MeshStandardMaterial>();
  root.traverse((object) => {
    if ((object as Mesh).isMesh) materials.add((object as Mesh).material as MeshStandardMaterial);
  });
  return [...materials];
};

// Free GPU memory of a rack that is about to be replaced
export const disposeRack = (root: Object3D) => {
  root.traverse((object) => {
    if ((object as Mesh).isMesh) (object as Mesh).geometry.dispose();
  });
  rackMaterials(root).forEach((material) => material.dispose());
};
