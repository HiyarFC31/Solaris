import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityTextures } from './textures';
import {
  type BeardStyleId,
  type EquippableWeaponId,
  type HairStyleId,
  HAIR_COLOR_SPECS,
  OUTFIT_SPECS,
  type PlayerAppearance,
  type VehicleType,
  type WeaponId,
} from './types';

export interface PlayerCustomizationRefs {
  jacketMat: THREE.MeshPhysicalMaterial;
  teeMat: THREE.MeshPhysicalMaterial;
  pantsMat: THREE.MeshPhysicalMaterial;
  shoeUpperMat: THREE.MeshPhysicalMaterial;
  soleMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshPhysicalMaterial;
  beardMat: THREE.MeshPhysicalMaterial;
  sunglassesGroup: THREE.Group;
  hairStyleGroups: Record<HairStyleId, THREE.Group>;
  beardStyleGroups: Record<BeardStyleId, THREE.Group>;
}

export type VehicleDamageZone = 'front' | 'rear' | 'left' | 'right';

export interface VehicleDamagePartRef {
  obj: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
  kind: 'bumper' | 'trim' | 'hood' | 'trunk' | 'mirror' | 'door' | 'light' | 'wing';
}

export interface VehicleRig {
  group: THREE.Group;
  chassisGroup?: THREE.Group;
  bodyMesh: THREE.Mesh;
  glassMesh: THREE.Mesh;
  hitMeshes: THREE.Object3D[];
  wheels: THREE.Group[]; // [FL, FR, RL, RR]
  frontSteerPivots: THREE.Group[]; // [FL, FR]
  brakeLights: THREE.Mesh[];
  headlights?: THREE.Mesh[];
  headlightCone?: THREE.Mesh;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  rotors?: THREE.Object3D[];
  afterburners?: THREE.Mesh[];
  driverGroup?: THREE.Group;
  driverHead?: THREE.Group;
  damageZones?: Record<VehicleDamageZone, VehicleDamagePartRef[]>;
  baseBodyPositions?: Float32Array;
  baseColor: THREE.Color;
  halfWidth: number;
  halfLength: number;
}

export type FirearmId = Exclude<WeaponId, 'unarmed' | 'knife'>;

export interface CharacterRig {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftAnkle?: THREE.Group;
  rightAnkle?: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftHand?: THREE.Group;
  rightHand?: THREE.Group;
  headGroup: THREE.Group;
  eyelids?: THREE.Mesh[];
  weaponGroup: THREE.Group;
  weaponMeshes: Record<EquippableWeaponId, THREE.Group>;
  torsoMesh: THREE.Mesh;
  shadowMesh?: THREE.Mesh;
  customization?: PlayerCustomizationRefs;
}

export interface PoliceHeliRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  searchlightCone: THREE.Mesh;
  spotTarget: THREE.Mesh;
  beaconRed: THREE.Mesh;
  beaconBlue: THREE.Mesh;
}

// ============================================================================
// SHARED VEHICLE GEOMETRIES & PBR MATERIALS
// ============================================================================
const tireProfilePts = [
  new THREE.Vector2(0.24, -0.124),
  new THREE.Vector2(0.275, -0.138),
  new THREE.Vector2(0.352, -0.133),
  new THREE.Vector2(0.378, -0.102),
  new THREE.Vector2(0.382, 0.0),
  new THREE.Vector2(0.378, 0.102),
  new THREE.Vector2(0.352, 0.133),
  new THREE.Vector2(0.275, 0.138),
  new THREE.Vector2(0.24, 0.124),
];
const tireGeo = new THREE.LatheGeometry(tireProfilePts, 32);
tireGeo.rotateZ(Math.PI / 2);
tireGeo.computeVertexNormals();

const sidewallTorusGeo = new THREE.TorusGeometry(0.268, 0.032, 10, 28);
sidewallTorusGeo.rotateY(Math.PI / 2);

const rimBarrelGeo = new THREE.CylinderGeometry(0.248, 0.248, 0.24, 28);
rimBarrelGeo.rotateZ(Math.PI / 2);

const rimLipGeo = new THREE.TorusGeometry(0.246, 0.017, 10, 32);
rimLipGeo.rotateY(Math.PI / 2);

const spokeGeo = new THREE.BoxGeometry(0.024, 0.225, 0.022);

const hubGeo = new THREE.CylinderGeometry(0.064, 0.068, 0.282, 18);
hubGeo.rotateZ(Math.PI / 2);

const lugGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.288, 6);
lugGeo.rotateZ(Math.PI / 2);

const rotorGeo = new THREE.CylinderGeometry(0.194, 0.194, 0.105, 24);
rotorGeo.rotateZ(Math.PI / 2);

const rotorRingGeo = new THREE.TorusGeometry(0.16, 0.011, 6, 24);
rotorRingGeo.rotateY(Math.PI / 2);

const caliperGeo = new THREE.BoxGeometry(0.132, 0.132, 0.088);

const wheelArchGeo = new THREE.TorusGeometry(0.435, 0.056, 12, 26, Math.PI);
wheelArchGeo.rotateY(Math.PI / 2);

const wheelWellLinerGeo = new THREE.CylinderGeometry(0.425, 0.425, 0.36, 22, 1, false, 0, Math.PI);
wheelWellLinerGeo.rotateZ(Math.PI / 2);

const tireMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.86,
  metalness: 0.05,
});

const sidewallMat = new THREE.MeshStandardMaterial({
  color: 0x13151a,
  roughness: 0.78,
  metalness: 0.08,
});

const rimMat = new THREE.MeshStandardMaterial({
  color: 0xf1f5f9,
  roughness: 0.075,
  metalness: 0.97,
  envMapIntensity: 2.55,
});

const rimPocketMat = new THREE.MeshStandardMaterial({
  color: 0x1c212b,
  roughness: 0.32,
  metalness: 0.78,
});

const rotorMat = new THREE.MeshStandardMaterial({
  color: 0xa2aebf,
  roughness: 0.24,
  metalness: 0.92,
});

const caliperMat = new THREE.MeshStandardMaterial({
  color: 0xe63946,
  roughness: 0.26,
  metalness: 0.55,
  clearcoat: 0.7,
} as THREE.MeshStandardMaterialParameters);

const caliperGoldMat = new THREE.MeshStandardMaterial({
  color: 0xd97706,
  roughness: 0.25,
  metalness: 0.75,
});

const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xf4f8fc,
  roughness: 0.04,
  metalness: 0.98,
  envMapIntensity: 2.65,
});

const darkTrimMat = new THREE.MeshStandardMaterial({
  color: 0x161820,
  roughness: 0.46,
  metalness: 0.34,
});

const carbonTrimMat = new THREE.MeshStandardMaterial({
  color: 0x1c2028,
  roughness: 0.32,
  metalness: 0.52,
  envMapIntensity: 1.65,
});

const interiorLeatherMat = new THREE.MeshStandardMaterial({
  color: 0x1f222a,
  roughness: 0.74,
  metalness: 0.08,
});

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0e1d30,
  roughness: 0.015,
  metalness: 0.2,
  clearcoat: 1.0,
  clearcoatRoughness: 0.01,
  transparent: true,
  opacity: 0.44,
  envMapIntensity: 2.85,
});

function toMergeableGeometry(mesh: THREE.Mesh): THREE.BufferGeometry | null {
  const src = mesh.geometry;
  if (!src || !src.getAttribute('position')) return null;
  const g = src.index ? src.toNonIndexed() : src.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  mesh.updateMatrix();
  g.applyMatrix4(mesh.matrix);
  return g;
}

function mergeStaticGroupMeshes(group: THREE.Object3D, exclude?: Set<THREE.Object3D>): void {
  const buckets = new Map<THREE.Material, THREE.Mesh[]>();
  for (let i = 0; i < group.children.length; i++) {
    const child = group.children[i];
    if (exclude && exclude.has(child)) continue;
    if (!(child instanceof THREE.Mesh)) continue;
    if (Array.isArray(child.material)) continue;
    let list = buckets.get(child.material);
    if (!list) {
      list = [];
      buckets.set(child.material, list);
    }
    list.push(child);
  }
  buckets.forEach((meshes, mat) => {
    if (meshes.length < 2) return;
    const geos: THREE.BufferGeometry[] = [];
    let castShadow = false;
    let receiveShadow = false;
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const mg = toMergeableGeometry(m);
      if (mg) {
        geos.push(mg);
        if (m.castShadow) castShadow = true;
        if (m.receiveShadow) receiveShadow = true;
      }
    }
    if (geos.length < 2) {
      geos.forEach((g) => g.dispose());
      return;
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    for (let i = 0; i < meshes.length; i++) {
      group.remove(meshes[i]);
    }
    const mergedMesh = new THREE.Mesh(merged, mat);
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    group.add(mergedMesh);
  });
}

const DRIVER_SHIRT_COLORS = [0xe63946, 0x2ec4b6, 0xf4a261, 0x3a86ff, 0x9b5de5, 0xf8fafc, 0x334155];
const driverTorsoGeo = new THREE.CapsuleGeometry(0.145, 0.24, 4, 10);
const driverHeadGeo = new THREE.SphereGeometry(0.115, 10, 10);
const driverHairGeo = new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
const driverHelmetGeo = new THREE.SphereGeometry(0.145, 12, 10);
const driverVisorGeo = new THREE.BoxGeometry(0.19, 0.075, 0.14);
const driverArmGeo = new THREE.CylinderGeometry(0.044, 0.038, 0.36, 7);
const driverLegGeo = new THREE.CylinderGeometry(0.058, 0.046, 0.38, 7);
const driverCapCrownGeo = new THREE.CylinderGeometry(0.122, 0.116, 0.08, 10);
const driverCapBrimGeo = new THREE.BoxGeometry(0.2, 0.018, 0.11);

const driverSkinMat = new THREE.MeshPhysicalMaterial({
  color: 0xdca583,
  roughness: 0.54,
  sheen: 0.34,
  sheenRoughness: 0.68,
  sheenColor: new THREE.Color(0xffcfb8),
  ior: 1.42,
});
applySkinSSSShader(driverSkinMat);
const driverPoliceMat = new THREE.MeshPhysicalMaterial({
  color: 0x162b4d,
  roughness: 0.56,
  sheen: 0.42,
  sheenRoughness: 0.75,
  sheenColor: new THREE.Color(0x5b76a3),
});
const driverHairMat = new THREE.MeshPhysicalMaterial({
  color: 0x1e1815,
  roughness: 0.46,
  sheen: 0.48,
  sheenRoughness: 0.44,
  anisotropy: 0.68,
});
const driverJeansMat = new THREE.MeshPhysicalMaterial({
  color: 0x1e293b,
  roughness: 0.78,
  sheen: 0.38,
  sheenRoughness: 0.82,
  sheenColor: new THREE.Color(0x64748b),
});
const driverVisorMat = new THREE.MeshPhysicalMaterial({
  color: 0x0b0f17,
  roughness: 0.06,
  metalness: 0.88,
  clearcoat: 1.0,
});

function createVehicleDriverGroup(
  type: VehicleType,
  colorSeed: number,
): { driverGroup: THREE.Group; driverHead: THREE.Group } {
  const driverGroup = new THREE.Group();
  const driverHead = new THREE.Group();
  const isPolice = type === 'police';
  const isMoto = type === 'motorcycle';
  const isPlane = type === 'jet' || type === 'airliner';

  const shirtHex = isPolice
    ? 0x1b345c
    : isPlane
      ? 0xf8fafc
      : DRIVER_SHIRT_COLORS[Math.abs(colorSeed) % DRIVER_SHIRT_COLORS.length];
  const shirtMat = isPolice
    ? driverPoliceMat
    : new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.68 });

  const torso = new THREE.Mesh(driverTorsoGeo, shirtMat);
  torso.position.set(0, 0.22, 0);
  torso.rotation.x = isMoto ? 0.42 : 0.12;
  driverGroup.add(torso);

  driverHead.position.set(0, isMoto ? 0.51 : 0.52, isMoto ? 0.13 : 0.03);
  const headMesh = new THREE.Mesh(driverHeadGeo, driverSkinMat);
  driverHead.add(headMesh);

  if (isMoto) {
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: (colorSeed & 1) === 0 ? 0xf8fafc : 0x161a24,
      roughness: 0.15,
      metalness: 0.4,
      clearcoat: 1.0,
    });
    const helmet = new THREE.Mesh(driverHelmetGeo, helmetMat);
    const visor = new THREE.Mesh(driverVisorGeo, driverVisorMat);
    visor.position.set(0, 0.01, 0.08);
    driverHead.add(helmet, visor);
  } else if (isPolice) {
    const cap = new THREE.Mesh(driverCapCrownGeo, driverPoliceMat);
    cap.position.set(0, 0.09, 0);
    const brim = new THREE.Mesh(driverCapBrimGeo, driverVisorMat);
    brim.position.set(0, 0.06, 0.1);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.038, 0.05), driverVisorMat);
    shades.position.set(0, 0.015, 0.095);
    driverHead.add(cap, brim, shades);
  } else {
    const hair = new THREE.Mesh(driverHairGeo, driverHairMat);
    hair.position.set(0, 0.02, -0.01);
    driverHead.add(hair);
    if ((colorSeed & 2) === 0) {
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.045), driverVisorMat);
      shades.position.set(0, 0.015, 0.095);
      driverHead.add(shades);
    }
  }
  driverGroup.add(driverHead);

  // Arms reaching forward toward steering wheel / handlebars
  [-0.17, 0.17].forEach((ax) => {
    const arm = new THREE.Mesh(driverArmGeo, shirtMat);
    arm.position.set(ax, isMoto ? 0.31 : 0.31, isMoto ? 0.24 : 0.19);
    arm.rotation.x = isMoto ? 1.12 : 1.28;
    arm.rotation.z = ax > 0 ? -0.18 : 0.18;
    driverGroup.add(arm);
  });

  if (isMoto) {
    // Straddling rider legs & boots on footpegs
    [-0.17, 0.17].forEach((lx) => {
      const leg = new THREE.Mesh(driverLegGeo, driverJeansMat);
      leg.position.set(lx, 0.02, 0.06);
      leg.rotation.x = -0.58;
      leg.rotation.z = lx > 0 ? -0.2 : 0.2;
      driverGroup.add(leg);
    });
  }

  driverGroup.visible = false;
  return { driverGroup, driverHead };
}


interface CachedWheelGeos {
  sidewall: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  darkTrim: THREE.BufferGeometry;
}

const wheelGeoCache = new Map<number, CachedWheelGeos>();

function getCachedWheelGeos(sideSign: number): CachedWheelGeos {
  const key = sideSign >= 0 ? 1 : -1;
  const existing = wheelGeoCache.get(key);
  if (existing) return existing;

  const tempGroup = new THREE.Group();
  [-0.098, 0.098].forEach((sx) => {
    const sw = new THREE.Mesh(sidewallTorusGeo, sidewallMat);
    sw.position.x = sx;
    tempGroup.add(sw);
  });

  [-0.132, 0.132].forEach((lx) => {
    const lip = new THREE.Mesh(rimLipGeo, rimMat);
    lip.position.x = lx;
    tempGroup.add(lip);
  });

  const discRing = new THREE.Mesh(rotorRingGeo, darkTrimMat);
  discRing.position.x = key * 0.065;
  tempGroup.add(discRing);

  for (let s = 0; s < 5; s++) {
    const baseAngle = (s / 5) * Math.PI * 2;
    [-0.12, 0.12].forEach((sx) => {
      [-0.19, 0.19].forEach((spread) => {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        const a = baseAngle + spread;
        spoke.position.set(sx, Math.cos(a) * 0.132, Math.sin(a) * 0.132);
        spoke.rotation.x = a;
        spoke.rotation.z = sx > 0 ? -0.09 : 0.09; // subtle concave alloy dish
        tempGroup.add(spoke);
      });
    });
  }

  for (let l = 0; l < 5; l++) {
    const a = (l / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, chromeMat);
    lug.position.set(0, Math.cos(a) * 0.044, Math.sin(a) * 0.044);
    tempGroup.add(lug);
  }

  mergeStaticGroupMeshes(tempGroup);

  const findMergedGeo = (targetMat: THREE.Material, fallback: THREE.BufferGeometry) => {
    const found = tempGroup.children.find(
      (c): c is THREE.Mesh => c instanceof THREE.Mesh && c.material === targetMat,
    );
    return found ? found.geometry : fallback;
  };

  const cached: CachedWheelGeos = {
    sidewall: findMergedGeo(sidewallMat, sidewallTorusGeo),
    rim: findMergedGeo(rimMat, rimLipGeo),
    darkTrim: findMergedGeo(darkTrimMat, lugGeo),
  };
  wheelGeoCache.set(key, cached);
  return cached;
}

function createWheelAssembly(
  textures?: CityTextures,
  sideSign = 1,
  caliperColor: 'red' | 'gold' = 'red',
): { wheel: THREE.Group; caliper: THREE.Mesh } {
  const wheel = new THREE.Group();

  if (textures?.tireTread) {
    if (tireMat.map !== textures.tireTread) {
      tireMat.map = textures.tireTread;
      tireMat.needsUpdate = true;
    }
  } else if (tireMat.color.getHex() !== 0x15161a) {
    tireMat.color.setHex(0x15161a);
  }

  const wheelGeos = getCachedWheelGeos(sideSign);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  const sidewall = new THREE.Mesh(wheelGeos.sidewall, sidewallMat);
  const rimBarrel = new THREE.Mesh(rimBarrelGeo, rimPocketMat);
  const rimSpokes = new THREE.Mesh(wheelGeos.rim, rimMat);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  const darkTrim = new THREE.Mesh(wheelGeos.darkTrim, darkTrimMat);
  const hub = new THREE.Mesh(hubGeo, chromeMat);
  wheel.add(tire, sidewall, rimBarrel, rimSpokes, rotor, darkTrim, hub);

  // Stationary painted brake caliper returned separately so it clamps on steerPivot without spinning!
  const caliper = new THREE.Mesh(caliperGeo, caliperColor === 'gold' ? caliperGoldMat : caliperMat);
  caliper.position.set(sideSign * 0.045, 0.095, -0.095);

  return { wheel, caliper };
}

function createExtrudedChassis(type: VehicleType, halfW: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const wheelY = type === 'suv' ? 0.425 : 0.38;
  const archR = type === 'suv' ? 0.475 : type === 'sports' ? 0.418 : 0.43;
  const sillY = type === 'suv' ? 0.3 : 0.24;
  const dy = sillY - wheelY;
  const thetaEnd = Math.asin(dy / archR);
  const thetaStart = Math.PI - thetaEnd;
  const rearSpan = Math.sqrt(Math.max(0.01, archR * archR - dy * dy));
  const frontSpan = rearSpan;

  // Lower sculpted beltline chassis with carved semicircular wheel-arch cutouts & aerodynamic curves
  if (type === 'sports') {
    shape.moveTo(-2.34, 0.34);
    shape.lineTo(-1.42 - rearSpan, sillY);
    shape.absarc(-1.42, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(1.46 - frontSpan, sillY);
    shape.absarc(1.46, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(2.36, 0.25);
    shape.quadraticCurveTo(2.45, 0.42, 2.34, 0.57);
    shape.quadraticCurveTo(1.94, 0.78, 1.46, 0.83);
    shape.quadraticCurveTo(1.12, 0.86, 0.92, 0.85);
    shape.lineTo(-1.12, 0.87);
    shape.quadraticCurveTo(-1.76, 0.94, -2.28, 0.83);
    shape.quadraticCurveTo(-2.42, 0.66, -2.34, 0.34);
    shape.closePath();
  } else if (type === 'suv') {
    shape.moveTo(-2.34, 0.36);
    shape.lineTo(-1.42 - rearSpan, sillY);
    shape.absarc(-1.42, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(1.46 - frontSpan, sillY);
    shape.absarc(1.46, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(2.34, 0.32);
    shape.quadraticCurveTo(2.44, 0.6, 2.38, 0.91);
    shape.quadraticCurveTo(1.94, 1.03, 1.38, 1.04);
    shape.lineTo(-2.14, 1.05);
    shape.quadraticCurveTo(-2.39, 0.98, -2.34, 0.36);
    shape.closePath();
  } else if (type === 'muscle') {
    shape.moveTo(-2.36, 0.32);
    shape.lineTo(-1.42 - rearSpan, sillY);
    shape.absarc(-1.42, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(1.46 - frontSpan, sillY);
    shape.absarc(1.46, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(2.36, 0.26);
    shape.quadraticCurveTo(2.46, 0.52, 2.39, 0.76);
    shape.quadraticCurveTo(1.88, 0.87, 1.12, 0.89);
    shape.lineTo(-1.18, 0.9);
    shape.quadraticCurveTo(-1.72, 0.95, -2.32, 0.86);
    shape.quadraticCurveTo(-2.42, 0.62, -2.36, 0.32);
    shape.closePath();
  } else {
    shape.moveTo(-2.32, 0.32);
    shape.lineTo(-1.42 - rearSpan, sillY);
    shape.absarc(-1.42, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(1.46 - frontSpan, sillY);
    shape.absarc(1.46, wheelY, archR, thetaStart, thetaEnd, true);
    shape.lineTo(2.33, 0.27);
    shape.quadraticCurveTo(2.43, 0.48, 2.35, 0.71);
    shape.quadraticCurveTo(1.88, 0.84, 1.24, 0.86);
    shape.lineTo(-1.16, 0.88);
    shape.quadraticCurveTo(-1.72, 0.89, -2.28, 0.81);
    shape.quadraticCurveTo(-2.39, 0.6, -2.32, 0.32);
    shape.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: halfW * 2 - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.065,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -(halfW - 0.07));
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createExtrudedCabinTumblehome(type: VehicleType, halfW: number): THREE.ExtrudeGeometry {
  // Narrower upper cabin shell creating authentic automotive inward tumblehome & curved roof silhouette
  const cShape = new THREE.Shape();
  if (type === 'sports') {
    cShape.moveTo(-1.76, 0.82);
    cShape.lineTo(1.06, 0.82);
    cShape.quadraticCurveTo(0.58, 1.07, 0.14, 1.23);
    cShape.quadraticCurveTo(-0.48, 1.27, -1.16, 1.22);
    cShape.quadraticCurveTo(-1.5, 1.05, -1.76, 0.82);
    cShape.closePath();
  } else if (type === 'suv') {
    cShape.moveTo(-2.14, 1.01);
    cShape.lineTo(1.42, 1.01);
    cShape.quadraticCurveTo(1.12, 1.35, 0.84, 1.6);
    cShape.quadraticCurveTo(-0.6, 1.64, -1.98, 1.58);
    cShape.quadraticCurveTo(-2.08, 1.34, -2.14, 1.01);
    cShape.closePath();
  } else if (type === 'muscle') {
    cShape.moveTo(-1.82, 0.86);
    cShape.lineTo(1.14, 0.86);
    cShape.quadraticCurveTo(0.76, 1.12, 0.38, 1.31);
    cShape.quadraticCurveTo(-0.36, 1.34, -1.2, 1.3);
    cShape.quadraticCurveTo(-1.55, 1.1, -1.82, 0.86);
    cShape.closePath();
  } else {
    cShape.moveTo(-1.72, 0.83);
    cShape.lineTo(1.22, 0.83);
    cShape.quadraticCurveTo(0.88, 1.12, 0.56, 1.32);
    cShape.quadraticCurveTo(-0.22, 1.36, -1.04, 1.32);
    cShape.quadraticCurveTo(-1.4, 1.1, -1.72, 0.83);
    cShape.closePath();
  }

  const cabinDepth = halfW * 1.48;
  const geo = new THREE.ExtrudeGeometry(cShape, {
    depth: cabinDepth,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -cabinDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createExtrudedGreenhouse(type: VehicleType, halfW: number): THREE.ExtrudeGeometry {
  // Flush tinted glass dome sitting cleanly inside the tapered A/B/C pillars
  const gShape = new THREE.Shape();
  if (type === 'sports') {
    gShape.moveTo(-1.62, 0.85);
    gShape.lineTo(1.01, 0.85);
    gShape.quadraticCurveTo(0.56, 1.06, 0.16, 1.2);
    gShape.lineTo(-1.1, 1.19);
    gShape.closePath();
  } else if (type === 'suv') {
    gShape.moveTo(-2.02, 1.03);
    gShape.lineTo(1.36, 1.03);
    gShape.quadraticCurveTo(1.08, 1.33, 0.82, 1.55);
    gShape.lineTo(-1.9, 1.53);
    gShape.closePath();
  } else if (type === 'muscle') {
    gShape.moveTo(-1.68, 0.88);
    gShape.lineTo(1.1, 0.88);
    gShape.quadraticCurveTo(0.74, 1.11, 0.39, 1.27);
    gShape.lineTo(-1.14, 1.27);
    gShape.closePath();
  } else {
    gShape.moveTo(-1.6, 0.86);
    gShape.lineTo(1.18, 0.86);
    gShape.quadraticCurveTo(0.86, 1.11, 0.56, 1.28);
    gShape.lineTo(-0.98, 1.28);
    gShape.closePath();
  }

  const glassWidth = halfW * 1.62;
  const geo = new THREE.ExtrudeGeometry(gShape, {
    depth: glassWidth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -glassWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createMotorcycleMesh(
  colorHex: number,
  shadowTex: THREE.Texture,
  headlightTex?: THREE.Texture,
  textures?: CityTextures,
): VehicleRig {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  const halfWidth = 0.44;
  const halfLength = 1.08;

  if (textures?.tireTread && tireMat.map !== textures.tireTread) {
    tireMat.map = textures.tireTread;
    tireMat.needsUpdate = true;
  }

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.11,
    metalness: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.018,
    clearcoatNormalMap: textures?.carPaintFlakeNormal ?? null,
    clearcoatNormalScale: new THREE.Vector2(0.085, 0.085),
    envMapIntensity: 3.1,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.34,
    metalness: 0.82,
  });

  const allyFrameMat = new THREE.MeshStandardMaterial({
    color: 0x9aa5b5,
    roughness: 0.24,
    metalness: 0.92,
  });

  const goldForkMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.2,
    metalness: 0.88,
  });

  const saddleMat = new THREE.MeshStandardMaterial({
    color: 0x14151a,
    roughness: 0.74,
    metalness: 0.06,
  });

  // 1. Sculpted Superbike Fuel Tank, Aero Side Fairings & Tail Cowl
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.82, 0.76);
  tankShape.lineTo(-0.36, 0.78);
  tankShape.lineTo(0.06, 0.74);
  tankShape.lineTo(0.24, 0.97);
  tankShape.lineTo(0.5, 0.98);
  tankShape.lineTo(0.62, 0.78);
  tankShape.lineTo(0.36, 0.56);
  tankShape.lineTo(-0.22, 0.54);
  tankShape.lineTo(-0.78, 0.7);
  tankShape.closePath();

  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  tankGeo.translate(0, 0, -0.175);
  tankGeo.rotateY(-Math.PI / 2);
  tankGeo.computeVertexNormals();

  const bodyMesh = new THREE.Mesh(tankGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Lower aerodynamic carbon belly pan cowl
  const bellyCowl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.56), carbonTrimMat);
  bellyCowl.position.set(0, 0.33, 0.06);
  bellyCowl.rotation.x = 0.08;
  chassisGroup.add(bellyCowl);

  // Twin-spar brushed aluminum perimeter frame rails
  [-0.145, 0.145].forEach((rx) => {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.085, 0.62), allyFrameMat);
    spar.position.set(rx, 0.66, 0.04);
    spar.rotation.x = 0.24;
    chassisGroup.add(spar);
  });

  // Smoke-tinted wind deflector bubble
  const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.23, 0.035), glassMat);
  glassMesh.position.set(0, 1.0, 0.58);
  glassMesh.rotation.x = -0.66;
  chassisGroup.add(glassMesh);

  // Inline-4 Crankcase, radiator fins & swingarm
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.44), frameMat);
  engineBlock.position.set(0, 0.44, 0.04);
  engineBlock.castShadow = true;
  chassisGroup.add(engineBlock);

  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.05), darkTrimMat);
  radiator.position.set(0, 0.48, 0.31);
  radiator.rotation.x = -0.22;
  chassisGroup.add(radiator);

  const swingarmL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.74), allyFrameMat);
  swingarmL.position.set(-0.13, 0.36, -0.38);
  const swingarmR = swingarmL.clone();
  swingarmR.position.x = 0.13;
  chassisGroup.add(swingarmL, swingarmR);

  // Upswept titanium exhaust with carbon end-caps
  const exPipeGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.78, 12);
  exPipeGeo.rotateX(Math.PI / 2);
  const exTipGeo = new THREE.CylinderGeometry(0.046, 0.044, 0.14, 12);
  exTipGeo.rotateX(Math.PI / 2);
  [-0.175, 0.175].forEach((ex) => {
    const muffler = new THREE.Mesh(exPipeGeo, chromeMat);
    muffler.position.set(ex, 0.36, -0.44);
    muffler.rotation.x = -0.22;
    muffler.castShadow = true;
    chassisGroup.add(muffler);

    const tip = new THREE.Mesh(exTipGeo, carbonTrimMat);
    tip.position.set(ex, 0.44, -0.82);
    tip.rotation.x = -0.22;
    chassisGroup.add(tip);
  });

  // Split rider & raised pillion seat
  const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.085, 0.42), saddleMat);
  seatMesh.position.set(0, 0.77, -0.14);
  seatMesh.rotation.x = 0.05;
  chassisGroup.add(seatMesh);

  const pillionSeat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.24), saddleMat);
  pillionSeat.position.set(0, 0.84, -0.5);
  pillionSeat.rotation.x = 0.12;
  chassisGroup.add(pillionSeat);

  // Rear LED taillight + carbon hugger fender
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2238,
    emissive: 0xff162e,
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), tailMat);
  tailLight.position.set(0, 0.74, -0.84);
  chassisGroup.add(tailLight);

  const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.32), carbonTrimMat);
  rearFender.position.set(0, 0.64, -0.8);
  rearFender.rotation.x = 0.45;
  chassisGroup.add(rearFender);

  // Motorcycle wheel factory (no spinning caliper!)
  const makeMotoWheel = (isFront: boolean): THREE.Group => {
    const wGroup = new THREE.Group();
    const tireMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.245, isFront ? 0.078 : 0.092, 14, 28),
      tireMat,
    );
    tireMesh.rotation.y = Math.PI / 2;
    tireMesh.castShadow = true;
    wGroup.add(tireMesh);

    const rimMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.1, 20), rimMat);
    rimMesh.rotation.z = Math.PI / 2;
    wGroup.add(rimMesh);

    const rotorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.125, 20), rotorMat);
    rotorMesh.rotation.z = Math.PI / 2;
    wGroup.add(rotorMesh);

    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.024, 0.31), darkTrimMat);
      sp.rotation.x = ang;
      wGroup.add(sp);
    }

    const axleHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12), chromeMat);
    axleHub.rotation.z = Math.PI / 2;
    wGroup.add(axleHub);
    return wGroup;
  };

  // Rear wheel + stationary rear brake caliper
  const rearWheel = makeMotoWheel(false);
  rearWheel.position.set(0, 0.33, -0.68);
  group.add(rearWheel);

  const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.075), caliperGoldMat);
  rearCaliper.position.set(0.08, 0.43, -0.78);
  group.add(rearCaliper);

  // Front Steering Assembly with Gold Upside-Down Forks + Twin Radial Calipers
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0, 0.56);

  [-0.11, 0.11].forEach((fx) => {
    const forkUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.42, 12), goldForkMat);
    forkUpper.position.set(fx, 0.76, 0.04);
    forkUpper.rotation.x = -0.32;
    frontPivot.add(forkUpper);

    const forkLower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.34, 12), chromeMat);
    forkLower.position.set(fx, 0.48, 0.13);
    forkLower.rotation.x = -0.32;
    frontPivot.add(forkLower);

    const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.095, 0.075), caliperGoldMat);
    frontCaliper.position.set(fx > 0 ? 0.075 : -0.075, 0.36, 0.06);
    frontPivot.add(frontCaliper);
  });

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10), darkTrimMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.96, -0.02);
  frontPivot.add(handlebar);

  // Digital TFT Dash Display on Triple Clamp
  const tftDash = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.075, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.85 }),
  );
  tftDash.position.set(0, 0.99, 0.08);
  tftDash.rotation.x = -0.55;
  frontPivot.add(tftDash);

  [-0.32, 0.32].forEach((gx) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8), saddleMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(gx, 0.96, -0.02);
    frontPivot.add(grip);
  });

  // Front aero nose fairing & dual LED projector headlamps
  const frontFairing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), paintMat);
  frontFairing.position.set(0, 0.84, 0.06);
  frontFairing.rotation.x = 0.22;
  frontFairing.castShadow = true;
  frontPivot.add(frontFairing);

  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.34), carbonTrimMat);
  frontFender.position.set(0, 0.56, 0.22);
  frontFender.rotation.x = 0.32;
  frontPivot.add(frontFender);

  const headlampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f7ff,
    emissiveIntensity: 2.2,
  });
  [-0.08, 0.08].forEach((hx) => {
    const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 12), headlampMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(hx, 0.82, 0.21);
    frontPivot.add(headlamp);
  });

  let headlightCone: THREE.Mesh | undefined;
  if (headlightTex) {
    headlightCone = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 7.2),
      new THREE.MeshBasicMaterial({
        map: headlightTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.35,
      }),
    );
    headlightCone.rotation.x = -Math.PI / 2;
    headlightCone.position.set(0, 0.06, 3.8);
    headlightCone.visible = false;
    frontPivot.add(headlightCone);
  }

  const frontWheel = makeMotoWheel(true);
  frontWheel.position.set(0, 0.33, 0.18);
  frontPivot.add(frontWheel);

  group.add(frontPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 2.6),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  const { driverGroup, driverHead } = createVehicleDriverGroup('motorcycle', colorHex);
  driverGroup.position.set(0, 0.72, -0.17);
  chassisGroup.add(driverGroup);

  mergeStaticGroupMeshes(
    frontPivot,
    new Set<THREE.Object3D>([frontWheel, frontFairing, ...(headlightCone ? [headlightCone] : [])]),
  );
  mergeStaticGroupMeshes(
    chassisGroup,
    new Set<THREE.Object3D>([bodyMesh, glassMesh, tailLight, rearWheel, driverGroup]),
  );

  const motoDamageZones: Record<VehicleDamageZone, VehicleDamagePartRef[]> = {
    front: [
      {
        obj: frontFairing,
        basePos: frontFairing.position.clone(),
        baseRot: frontFairing.rotation.clone(),
        baseScale: frontFairing.scale.clone(),
        kind: 'hood',
      },
      {
        obj: frontFender,
        basePos: frontFender.position.clone(),
        baseRot: frontFender.rotation.clone(),
        baseScale: frontFender.scale.clone(),
        kind: 'trim',
      },
    ],
    rear: [
      {
        obj: tailLight,
        basePos: tailLight.position.clone(),
        baseRot: tailLight.rotation.clone(),
        baseScale: tailLight.scale.clone(),
        kind: 'light',
      },
    ],
    left: [],
    right: [],
  };

  return {
    group,
    chassisGroup,
    bodyMesh,
    glassMesh,
    hitMeshes: [bodyMesh, engineBlock, frontFairing, glassMesh],
    wheels: [frontWheel, rearWheel],
    frontSteerPivots: [frontPivot],
    brakeLights: [tailLight],
    headlightCone,
    driverGroup,
    driverHead,
    damageZones: motoDamageZones,
    baseColor: new THREE.Color(colorHex),
    halfWidth,
    halfLength,
  };
}

function createAirplaneMesh(
  type: 'jet' | 'airliner',
  colorHex: number,
  shadowTex: THREE.Texture,
  headlightTex?: THREE.Texture,
  textures?: CityTextures,
): VehicleRig {
  const group = new THREE.Group();
  const isLiner = type === 'airliner';
  const s = isLiner ? 1.55 : 0.98;
  const halfWidth = isLiner ? 2.4 : 1.45;
  const halfLength = isLiner ? 11.4 : 6.4;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.12,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.022,
    envMapIntensity: 2.65,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: isLiner ? 0x00a8e8 : 0xff4d6d,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 0.9,
  });

  const wingMat = new THREE.MeshPhysicalMaterial({
    color: isLiner ? 0xdde5ef : 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 0.75,
    envMapIntensity: 1.9,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.32,
    metalness: 0.85,
  });

  // Main cylindrical fuselage (+Z nose, -Z tail)
  const fuseRadius = 0.88 * s;
  const fuseLen = 10.6 * s;
  const fuseY = 1.65 * s;

  const bodyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(fuseRadius, fuseRadius * 0.94, fuseLen, 24),
    paintMat,
  );
  bodyMesh.rotation.x = Math.PI / 2;
  bodyMesh.position.set(0, fuseY, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Tapered aerodynamic nose cone (+Z)
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(fuseRadius, 2.75 * s, 24),
    paintMat,
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, fuseY - 0.06 * s, fuseLen * 0.5 + 1.35 * s);
  nose.castShadow = true;
  group.add(nose);

  // Radome nose tip
  const radome = new THREE.Mesh(
    new THREE.SphereGeometry(fuseRadius * 0.22, 12, 10),
    darkTrimMat,
  );
  radome.position.set(0, fuseY - 0.08 * s, fuseLen * 0.5 + 2.65 * s);
  group.add(radome);

  // Tapered tail cone (-Z)
  const tailCone = new THREE.Mesh(
    new THREE.ConeGeometry(fuseRadius * 0.94, 3.0 * s, 20),
    paintMat,
  );
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.set(0, fuseY + 0.08 * s, -(fuseLen * 0.5 + 1.48 * s));
  tailCone.castShadow = true;
  group.add(tailCone);

  // Livery cheatline stripes
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.16 * s, fuseLen * 0.96), accentMat);
    stripe.position.set(side * (fuseRadius - 0.02 * s), fuseY - 0.04 * s, 0.1 * s);
    group.add(stripe);
  }

  // Wraparound cockpit windshield
  const glassMesh = new THREE.Mesh(
    new THREE.BoxGeometry(fuseRadius * 1.42, 0.42 * s, 1.35 * s),
    glassMat,
  );
  glassMesh.position.set(0, fuseY + 0.36 * s, fuseLen * 0.46 + 0.48 * s);
  glassMesh.rotation.x = 0.28;
  group.add(glassMesh);

  // Cabin passenger window strips
  const cabinWinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0xffd166,
    emissiveIntensity: 0.42,
    roughness: 0.1,
    metalness: 0.4,
  });
  for (const side of [-1, 1]) {
    const winCount = isLiner ? 10 : 6;
    for (let i = 0; i < winCount; i++) {
      const wz = (fuseLen * 0.34) - i * (isLiner ? 0.85 * s : 0.92 * s);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.22 * s, 0.34 * s), cabinWinMat);
      win.position.set(side * (fuseRadius - 0.02 * s), fuseY + 0.18 * s, wz);
      group.add(win);
    }
  }

  // Swept main wings with upturned winglets & navigation lights
  const spanHalf = isLiner ? 8.2 * s : 5.4 * s;
  const wingCord = isLiner ? 2.4 * s : 1.7 * s;
  const hitMeshes: THREE.Object3D[] = [bodyMesh, glassMesh, nose, tailCone];

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(spanHalf, 0.16 * s, wingCord), wingMat);
    wing.position.set(side * (spanHalf * 0.48 + fuseRadius * 0.35), fuseY - 0.22 * s, -0.35 * s);
    wing.rotation.y = side * -0.32;
    wing.rotation.z = side * 0.05;
    wing.castShadow = true;
    wing.receiveShadow = true;
    group.add(wing);
    hitMeshes.push(wing);

    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.85 * s, wingCord * 0.56), accentMat);
    winglet.position.set(side * (spanHalf * 0.94 + fuseRadius * 0.35), fuseY + 0.22 * s, -1.75 * s);
    winglet.rotation.z = side * -0.22;
    winglet.rotation.y = side * -0.22;
    winglet.castShadow = true;
    group.add(winglet);

    // Wingtip nav lights (port red, starboard green)
    const navMat = new THREE.MeshStandardMaterial({
      color: side < 0 ? 0xff2a55 : 0x00f59b,
      emissive: side < 0 ? 0xff2a55 : 0x00f59b,
      emissiveIntensity: 2.2,
    });
    const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 8, 8), navMat);
    navLight.position.set(side * (spanHalf * 0.95 + fuseRadius * 0.35), fuseY + 0.62 * s, -1.78 * s);
    group.add(navLight);
  }

  // Tail fin + horizontal stabilizers
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 2.4 * s, 1.85 * s), accentMat);
  tailFin.position.set(0, fuseY + 1.35 * s, -(fuseLen * 0.46 + 0.65 * s));
  tailFin.rotation.x = -0.36;
  tailFin.castShadow = true;
  group.add(tailFin);
  hitMeshes.push(tailFin);

  for (const side of [-1, 1]) {
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.45 * s, 0.12 * s, 1.05 * s), wingMat);
    hStab.position.set(
      side * 1.15 * s,
      isLiner ? fuseY + 0.12 * s : fuseY + 2.35 * s,
      -(fuseLen * 0.46 + 0.85 * s),
    );
    hStab.rotation.y = side * -0.28;
    hStab.castShadow = true;
    group.add(hStab);
  }

  // Twin turbofan engine nacelles + spinning fan blades + emissive afterburners
  const rotors: THREE.Object3D[] = [];
  const afterburners: THREE.Mesh[] = [];
  const brakeLights: THREE.Mesh[] = [];

  for (const side of [-1, 1]) {
    const engX = isLiner ? side * 3.1 * s : side * 1.35 * s;
    const engY = isLiner ? fuseY - 0.65 * s : fuseY + 0.24 * s;
    const engZ = isLiner ? 0.25 * s : -(fuseLen * 0.34);

    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46 * s, 0.42 * s, 1.95 * s, 18),
      chromeMat,
    );
    pod.rotation.x = Math.PI / 2;
    pod.position.set(engX, engY, engZ);
    pod.castShadow = true;
    group.add(pod);
    hitMeshes.push(pod);

    const intakeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.43 * s, 0.055 * s, 10, 20),
      alloyMat,
    );
    intakeRing.position.set(engX, engY, engZ + 0.96 * s);
    group.add(intakeRing);

    // Spinning turbine fan assembly
    const fanPivot = new THREE.Group();
    fanPivot.position.set(engX, engY, engZ + 0.82 * s);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.24 * s, 10), chromeMat);
    spinner.rotation.x = Math.PI / 2;
    fanPivot.add(spinner);
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.36 * s, 0.02 * s), alloyMat);
      blade.rotation.z = (b / 6) * Math.PI * 2;
      blade.position.set(Math.sin(blade.rotation.z) * 0.18 * s, Math.cos(blade.rotation.z) * 0.18 * s, 0);
      fanPivot.add(blade);
    }
    group.add(fanPivot);
    rotors.push(fanPivot);

    // Jet exhaust cone / afterburner glow
    const exhaustMat = new THREE.MeshBasicMaterial({
      color: 0xff9f1c,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const exhaustCone = new THREE.Mesh(new THREE.ConeGeometry(0.32 * s, 1.65 * s, 12), exhaustMat);
    exhaustCone.rotation.x = -Math.PI / 2;
    exhaustCone.position.set(engX, engY, engZ - 1.55 * s);
    group.add(exhaustCone);
    afterburners.push(exhaustCone);

    // Exhaust nozzle ring (reused in brakeLights array cleanly)
    const nozzleLight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34 * s, 0.3 * s, 0.14 * s, 14),
      new THREE.MeshStandardMaterial({ color: 0x33140c, emissive: 0xff6b35, emissiveIntensity: 0.8 }),
    );
    nozzleLight.rotation.x = Math.PI / 2;
    nozzleLight.position.set(engX, engY, engZ - 0.98 * s);
    group.add(nozzleLight);
    brakeLights.push(nozzleLight);
  }

  // Tricycle landing gear struts + wheels
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, 0.38, fuseLen * 0.38);
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.05 * s, fuseY - 0.38, 10), chromeMat);
  noseStrut.position.set(0, (fuseY - 0.38) * 0.5, 0);
  noseGearPivot.add(noseStrut);
  const { wheel: noseWheel } = createWheelAssembly(textures);
  noseWheel.scale.setScalar(0.88 * (isLiner ? 1.25 : 0.92));
  noseGearPivot.add(noseWheel);
  group.add(noseGearPivot);
  wheels.push(noseWheel);
  frontSteerPivots.push(noseGearPivot);

  for (const side of [-1, 1]) {
    const gx = side * (isLiner ? 1.75 * s : 1.15 * s);
    const gz = -0.55 * s;
    const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.06 * s, fuseY - 0.38, 10), chromeMat);
    mainStrut.position.set(gx, 0.38 + (fuseY - 0.38) * 0.5, gz);
    group.add(mainStrut);

    const { wheel: mainWheel } = createWheelAssembly(textures, side);
    mainWheel.scale.setScalar(isLiner ? 1.35 : 0.98);
    mainWheel.position.set(gx, 0.38, gz);
    group.add(mainWheel);
    wheels.push(mainWheel);
  }

  // Landing nose light cone
  let headlightCone: THREE.Mesh | undefined;
  if (headlightTex) {
    const coneMat = new THREE.MeshBasicMaterial({
      map: headlightTex,
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    headlightCone = new THREE.Mesh(new THREE.PlaneGeometry(5.5 * s, 16 * s), coneMat);
    headlightCone.rotation.x = -Math.PI / 2;
    headlightCone.position.set(0, 0.22, fuseLen * 0.5 + 8.5 * s);
    headlightCone.visible = true;
    group.add(headlightCone);
  }

  // Ground contact shadow beneath aircraft
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spanHalf * 1.9, fuseLen * 1.35),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  group.add(shadowPlane);

  const { driverGroup, driverHead } = createVehicleDriverGroup(type, colorHex);
  driverGroup.position.set(0, fuseY - 0.1, fuseLen * 0.45 + 0.15 * s);
  group.add(driverGroup);

  return {
    group,
    bodyMesh,
    glassMesh,
    hitMeshes,
    wheels,
    frontSteerPivots,
    brakeLights,
    headlightCone,
    rotors,
    afterburners,
    driverGroup,
    driverHead,
    baseColor: new THREE.Color(colorHex),
    halfWidth,
    halfLength,
  };
}

function createBoatHullGeo(
  halfW: number,
  halfL: number,
  height: number,
  bowTaper = 0.62,
  sternTaper = 0.84,
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Plan view: y = -halfL maps to +Z (Bow) after rotateX(-Math.PI / 2)
  s.moveTo(0, -halfL);
  s.quadraticCurveTo(halfW * bowTaper, -halfL * 0.56, halfW, -halfL * 0.08);
  s.lineTo(halfW * 0.98, halfL * 0.68);
  s.quadraticCurveTo(halfW * sternTaper, halfL * 0.96, halfW * (sternTaper * 0.9), halfL);
  s.lineTo(-halfW * (sternTaper * 0.9), halfL);
  s.quadraticCurveTo(-halfW * sternTaper, halfL * 0.96, -halfW * 0.98, halfL * 0.68);
  s.lineTo(-halfW, -halfL * 0.08);
  s.quadraticCurveTo(-halfW * bowTaper, -halfL * 0.56, 0, -halfL);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: Math.min(0.28, height * 0.24),
    bevelSize: Math.min(0.22, halfW * 0.14),
    bevelSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function makePropellerAssembly(scale = 1, mat: THREE.Material): THREE.Group {
  const prop = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.045 * scale, 0.14 * scale, 10), mat);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.22 * scale, 0.018 * scale), mat);
    const a = (i / 3) * Math.PI * 2;
    blade.rotation.z = a;
    blade.rotation.y = 0.35;
    blade.position.set(Math.sin(a) * 0.11 * scale, Math.cos(a) * 0.11 * scale, 0);
    prop.add(blade);
  }
  return prop;
}

function createWatercraftMesh(
  type: 'speedboat' | 'yacht' | 'gulet' | 'ship',
  colorHex: number,
  shadowTex: THREE.Texture,
  headlightTex?: THREE.Texture,
): VehicleRig {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  const hitMeshes: THREE.Object3D[] = [];
  const brakeLights: THREE.Mesh[] = [];
  const rotors: THREE.Object3D[] = [];
  let bodyMesh: THREE.Mesh;
  let glassMesh: THREE.Mesh;
  let headlightCone: THREE.Mesh | undefined;
  let halfWidth = 1.4;
  let halfLength = 3.8;

  const teakMat = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.72, metalness: 0.04 });
  const teakDarkMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.62, metalness: 0.06 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.82 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd4a345, roughness: 0.28, metalness: 0.88 });
  const navRedMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e42,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const navGreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  if (type === 'speedboat') {
    halfWidth = 1.38;
    halfLength = 3.85;
    const hullMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.5,
    });
    const stripeMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.14,
      metalness: 0.55,
      clearcoat: 1.0,
    });

    const hullGeo = createBoatHullGeo(1.26, 3.65, 0.88, 0.58, 0.92);
    hullGeo.translate(0, -0.34, 0);
    bodyMesh = new THREE.Mesh(hullGeo, hullMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chassisGroup.add(bodyMesh);
    hitMeshes.push(bodyMesh);

    const stripeGeo = createBoatHullGeo(1.29, 3.62, 0.22, 0.59, 0.92);
    stripeGeo.translate(0, 0.22, 0);
    const stripeMesh = new THREE.Mesh(stripeGeo, stripeMat);
    chassisGroup.add(stripeMesh);

    const deckGeo = createBoatHullGeo(1.06, 3.15, 0.08, 0.54, 0.88);
    deckGeo.translate(0, 0.52, -0.08);
    const deck = new THREE.Mesh(deckGeo, teakMat);
    deck.receiveShadow = true;
    chassisGroup.add(deck);

    // Sport wraparound windshield
    const wsMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c243c,
      roughness: 0.05,
      metalness: 0.45,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1.0,
    });
    glassMesh = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 0.08), wsMat);
    glassMesh.position.set(0, 0.82, 0.72);
    glassMesh.rotation.x = -0.58;
    chassisGroup.add(glassMesh);
    hitMeshes.push(glassMesh);

    [-1.02, 1.02].forEach((sx) => {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.92), wsMat);
      sideGlass.position.set(sx, 0.76, 0.34);
      chassisGroup.add(sideGlass);
    });

    // Helm console, steering wheel & bolster seats
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.32, 0.52), darkTrimMat);
    consoleMesh.position.set(0, 0.64, 0.38);
    chassisGroup.add(consoleMesh);

    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 16), chromeMat);
    wheel.position.set(-0.38, 0.78, 0.16);
    wheel.rotation.x = 0.42;
    chassisGroup.add(wheel);

    [-0.42, 0.42].forEach((bx) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), stripeMat);
      seat.position.set(bx, 0.68, -0.58);
      chassisGroup.add(seat);
    });

    // Aft sunpad & twin outboard engines with spinning bronze propellers
    const sunpad = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.15), canvasMat);
    sunpad.position.set(0, 0.66, -1.78);
    chassisGroup.add(sunpad);

    [-0.44, 0.44].forEach((ox) => {
      const cowling = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.44), darkTrimMat);
      cowling.position.set(ox, 0.72, -3.72);
      cowling.castShadow = true;
      chassisGroup.add(cowling);

      const lowerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.55, 0.22), darkTrimMat);
      lowerUnit.position.set(ox, 0.22, -3.78);
      chassisGroup.add(lowerUnit);

      const prop = makePropellerAssembly(0.92, bronzeMat);
      prop.position.set(ox, 0.02, -3.92);
      chassisGroup.add(prop);
      rotors.push(prop);
    });

    // Stern light & port/starboard nav beacons
    const sternLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.08), navRedMat);
    sternLight.position.set(0, 0.64, -3.56);
    chassisGroup.add(sternLight);
    brakeLights.push(sternLight);
  } else if (type === 'yacht') {
    halfWidth = 1.95;
    halfLength = 5.65;
    const hullMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.12,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      envMapIntensity: 2.6,
    });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f3b5c, roughness: 0.3, metalness: 0.35 });

    const hullGeo = createBoatHullGeo(1.78, 5.45, 1.48, 0.54, 0.94);
    hullGeo.translate(0, -0.52, 0);
    bodyMesh = new THREE.Mesh(hullGeo, hullMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chassisGroup.add(bodyMesh);
    hitMeshes.push(bodyMesh);

    const stripeGeo = createBoatHullGeo(1.81, 5.42, 0.24, 0.55, 0.94);
    stripeGeo.translate(0, 0.12, 0);
    const stripe = new THREE.Mesh(stripeGeo, bootMat);
    chassisGroup.add(stripe);

    const deckGeo = createBoatHullGeo(1.52, 4.95, 0.12, 0.5, 0.9);
    deckGeo.translate(0, 0.94, -0.08);
    const deck = new THREE.Mesh(deckGeo, teakMat);
    deck.receiveShadow = true;
    chassisGroup.add(deck);

    // Aft teak swim platform
    const swimPlat = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 1.05), teakMat);
    swimPlat.position.set(0, 0.25, -5.55);
    chassisGroup.add(swimPlat);

    // Saloon superstructure + panoramic tinted glass
    const saloon = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.05, 5.15), hullMat);
    saloon.position.set(0, 1.46, -0.65);
    saloon.castShadow = true;
    chassisGroup.add(saloon);
    hitMeshes.push(saloon);

    glassMesh = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.62, 4.45), glassMat);
    glassMesh.position.set(0, 1.54, -0.45);
    chassisGroup.add(glassMesh);
    hitMeshes.push(glassMesh);

    // Upper flybridge deck, helm & radar arch
    const flyDeck = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.16, 4.1), hullMat);
    flyDeck.position.set(0, 2.04, -0.95);
    chassisGroup.add(flyDeck);

    const flyConsole = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.56, 0.62), hullMat);
    flyConsole.position.set(0, 2.38, 0.22);
    chassisGroup.add(flyConsole);

    const flyGlass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.08), glassMat);
    flyGlass.position.set(0, 2.75, 0.48);
    flyGlass.rotation.x = -0.45;
    chassisGroup.add(flyGlass);

    const flyWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 8, 16), chromeMat);
    flyWheel.position.set(-0.32, 2.68, -0.05);
    flyWheel.rotation.x = 0.45;
    chassisGroup.add(flyWheel);

    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 8, 18, Math.PI), hullMat);
    arch.position.set(0, 2.15, -1.65);
    chassisGroup.add(arch);

    const satDome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), hullMat);
    satDome.position.set(0, 3.45, -1.65);
    chassisGroup.add(satDome);

    // Stainless bow rails
    [-1, 1].forEach((side) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 8), chromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.rotation.z = side * 0.24;
      rail.position.set(side * 0.92, 1.24, 3.25);
      chassisGroup.add(rail);
    });

    // Twin underwater bronze propellers
    [-0.75, 0.75].forEach((px) => {
      const prop = makePropellerAssembly(1.15, bronzeMat);
      prop.position.set(px, -0.32, -4.95);
      chassisGroup.add(prop);
      rotors.push(prop);
    });

    const portNav = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), navRedMat);
    portNav.position.set(-1.35, 2.12, 0.15);
    const stbdNav = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), navGreenMat);
    stbdNav.position.set(1.35, 2.12, 0.15);
    chassisGroup.add(portNav, stbdNav);
    brakeLights.push(portNav, stbdNav);
  } else if (type === 'gulet') {
    halfWidth = 2.15;
    halfLength = 7.0;
    const mahoganyMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    });

    const hullGeo = createBoatHullGeo(1.98, 6.65, 1.56, 0.56, 0.82);
    hullGeo.translate(0, -0.48, 0);
    bodyMesh = new THREE.Mesh(hullGeo, mahoganyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chassisGroup.add(bodyMesh);
    hitMeshes.push(bodyMesh);

    const gunwaleGeo = createBoatHullGeo(2.04, 6.72, 0.18, 0.56, 0.82);
    gunwaleGeo.translate(0, 1.02, 0);
    const gunwale = new THREE.Mesh(gunwaleGeo, teakDarkMat);
    chassisGroup.add(gunwale);

    const deckGeo = createBoatHullGeo(1.76, 6.25, 0.1, 0.52, 0.8);
    deckGeo.translate(0, 0.96, 0);
    const deck = new THREE.Mesh(deckGeo, teakMat);
    deck.receiveShadow = true;
    chassisGroup.add(deck);

    // Traditional wooden coachroof cabin + brass-trimmed windows
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.88, 5.2), teakDarkMat);
    cabin.position.set(0, 1.42, 0.45);
    cabin.castShadow = true;
    chassisGroup.add(cabin);
    hitMeshes.push(cabin);

    glassMesh = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.42, 4.3), glassMat);
    glassMesh.position.set(0, 1.5, 0.45);
    chassisGroup.add(glassMesh);
    hitMeshes.push(glassMesh);

    // Carved wooden bowsprit spar at bow (+Z)
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.1, 10), teakDarkMat);
    bowsprit.rotation.x = Math.PI * 0.44;
    bowsprit.position.set(0, 1.38, 7.25);
    chassisGroup.add(bowsprit);

    // Twin traditional Gulet masts with furled canvas sails & rigging booms
    [2.55, -2.65].forEach((mz, mi) => {
      const mH = mi === 0 ? 9.4 : 7.6;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, mH, 10), teakDarkMat);
      mast.position.set(0, 1.1 + mH * 0.5, mz);
      mast.castShadow = true;
      chassisGroup.add(mast);

      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 4.2, 8), teakDarkMat);
      boom.rotation.x = Math.PI / 2;
      boom.position.set(0, 3.15, mz - 1.9);
      chassisGroup.add(boom);

      const furledSail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.8, 10), canvasMat);
      furledSail.rotation.x = Math.PI / 2;
      furledSail.position.set(0, 3.3, mz - 1.9);
      chassisGroup.add(furledSail);
    });

    // Aft shaded sun-canopy & cushioned lounge
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.1, 5.4), canvasMat);
    canopy.position.set(0, 2.88, -2.55);
    canopy.castShadow = true;
    chassisGroup.add(canopy);
    [-1.48, 1.48].forEach((px) => {
      [-0.4, -4.6].forEach((pz) => {
        const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.85, 8), chromeMat);
        stanchion.position.set(px, 1.95, pz);
        chassisGroup.add(stanchion);
      });
    });

    const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 16), bronzeMat);
    helmWheel.position.set(0, 1.68, -2.55);
    chassisGroup.add(helmWheel);

    // Stern Turkish crimson accent pennant & propeller
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.58, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xe30a17, roughness: 0.65 }),
    );
    flag.position.set(0, 2.25, -6.5);
    chassisGroup.add(flag);

    const prop = makePropellerAssembly(1.35, bronzeMat);
    prop.position.set(0, -0.3, -6.2);
    chassisGroup.add(prop);
    rotors.push(prop);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), navRedMat);
    lantern.position.set(0, 3.0, -5.15);
    chassisGroup.add(lantern);
    brakeLights.push(lantern);
  } else {
    // 'ship' — Sea-Going Antalya Cargo Freighter
    halfWidth = 6.0;
    halfLength = 21.5;
    const lowerHullMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.55,
      metalness: 0.25,
    });
    const upperHullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.38 });
    const steelDeckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.22 });
    const superMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.08 });

    // Lower rust-red antifouling hull + dark slate upper freeboard
    const lowerGeo = createBoatHullGeo(5.5, 20.6, 2.2, 0.48, 0.88);
    lowerGeo.translate(0, -1.05, 0);
    bodyMesh = new THREE.Mesh(lowerGeo, lowerHullMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chassisGroup.add(bodyMesh);
    hitMeshes.push(bodyMesh);

    const upperGeo = createBoatHullGeo(5.75, 21.0, 2.15, 0.5, 0.9);
    upperGeo.translate(0, 0.65, 0);
    const upperHull = new THREE.Mesh(upperGeo, upperHullMat);
    upperHull.castShadow = true;
    upperHull.receiveShadow = true;
    chassisGroup.add(upperHull);
    hitMeshes.push(upperHull);

    const deckGeo = createBoatHullGeo(5.4, 20.1, 0.22, 0.49, 0.89);
    deckGeo.translate(0, 2.65, 0);
    const mainDeck = new THREE.Mesh(deckGeo, steelDeckMat);
    mainDeck.receiveShadow = true;
    chassisGroup.add(mainDeck);

    // Raised forecastle bow deck (+Z) & cargo hatch coamings
    const forecastle = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.9, 6.2), upperHullMat);
    forecastle.position.set(0, 3.15, 14.5);
    chassisGroup.add(forecastle);

    // Colorful corrugated shipping container stacks across forward/mid cargo holds
    const containerSpecs: [number, number, number, number][] = [
      [-2.1, 4.15, 7.6, 0x2ec4b6],
      [2.1, 4.15, 7.6, 0xe76f51],
      [-2.1, 4.15, -0.8, 0x3a86ff],
      [2.1, 4.15, -0.8, 0xf4a261],
      [0, 6.85, 7.6, 0x0f766e],
      [0, 6.85, -0.8, 0xd62828],
    ];
    containerSpecs.forEach(([cx, cy, cz, cHex]) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 2.65, 7.6),
        new THREE.MeshStandardMaterial({ color: cHex, roughness: 0.62, metalness: 0.18 }),
      );
      box.position.set(cx, cy, cz);
      box.castShadow = true;
      box.receiveShadow = true;
      chassisGroup.add(box);
      hitMeshes.push(box);
    });

    // Twin deck cargo cranes
    [3.4, -5.2].forEach((cz) => {
      const cranePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.6, 10), bronzeMat);
      cranePedestal.position.set(0, 4.6, cz);
      const jib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 6.2), bronzeMat);
      jib.position.set(0, 7.2, cz + 2.4);
      jib.rotation.x = -0.35;
      chassisGroup.add(cranePedestal, jib);
    });

    // 3-tier aft white bridge superstructure + panoramic bridge wings
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.2, 7.6), superMat);
    tier1.position.set(0, 4.45, -13.5);
    tier1.castShadow = true;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.4, 6.2), superMat);
    tier2.position.set(0, 7.25, -13.3);
    tier2.castShadow = true;
    const bridgeHouse = new THREE.Mesh(new THREE.BoxGeometry(10.4, 1.9, 4.4), superMat);
    bridgeHouse.position.set(0, 9.4, -12.8);
    bridgeHouse.castShadow = true;
    chassisGroup.add(tier1, tier2, bridgeHouse);
    hitMeshes.push(tier1, tier2, bridgeHouse);

    glassMesh = new THREE.Mesh(new THREE.BoxGeometry(10.55, 0.95, 3.4), glassMat);
    glassMesh.position.set(0, 9.6, -12.25);
    chassisGroup.add(glassMesh);
    hitMeshes.push(glassMesh);

    // Smokestack funnel & rotating marine radar array
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 3.4, 14), lowerHullMat);
    funnel.position.set(0, 10.6, -15.6);
    const funnelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.65, 14), darkTrimMat);
    funnelCap.position.set(0, 12.2, -15.6);
    chassisGroup.add(funnel, funnelCap);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.6, 10), chromeMat);
    mast.position.set(0, 12.1, -12.8);
    chassisGroup.add(mast);

    const radarPivot = new THREE.Group();
    radarPivot.position.set(0, 13.7, -12.8);
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 0.36), superMat);
    radarPivot.add(radarBar);
    chassisGroup.add(radarPivot);
    rotors.push(radarPivot);

    const portNav = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), navRedMat);
    portNav.position.set(-5.25, 10.1, -11.5);
    const stbdNav = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), navGreenMat);
    stbdNav.position.set(5.25, 10.1, -11.5);
    chassisGroup.add(portNav, stbdNav);
    brakeLights.push(portNav, stbdNav);
  }

  // Forward maritime searchlight cone
  if (headlightTex) {
    const coneW = type === 'ship' ? 8.5 : type === 'gulet' ? 5.2 : 4.2;
    const coneL = type === 'ship' ? 24 : type === 'gulet' ? 14 : 11;
    headlightCone = new THREE.Mesh(
      new THREE.PlaneGeometry(coneW, coneL),
      new THREE.MeshBasicMaterial({
        map: headlightTex,
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    headlightCone.rotation.x = -Math.PI / 2;
    headlightCone.position.set(0, 0.22, halfLength + coneL * 0.45);
    headlightCone.visible = false;
    chassisGroup.add(headlightCone);
  }

  // Subtle submerged hull shadow ring
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(halfWidth * 2.2, halfLength * 2.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.18;
  group.add(shadowPlane);

  const { driverGroup, driverHead } = createVehicleDriverGroup(type, colorHex);
  if (type === 'speedboat') {
    driverGroup.position.set(-0.38, 0.56, -0.35);
  } else if (type === 'yacht') {
    driverGroup.position.set(-0.32, 2.28, -0.25);
  } else if (type === 'gulet') {
    driverGroup.position.set(0, 1.38, -2.95);
  } else {
    driverGroup.position.set(0, 9.2, -12.0);
  }
  chassisGroup.add(driverGroup);

  return {
    group,
    chassisGroup,
    bodyMesh,
    glassMesh,
    hitMeshes,
    wheels: [],
    frontSteerPivots: [],
    brakeLights,
    headlightCone,
    rotors,
    driverGroup,
    driverHead,
    baseColor: new THREE.Color(colorHex),
    halfWidth,
    halfLength,
  };
}

export function createVehicleMesh(
  type: VehicleType,
  colorHex: number,
  shadowTex: THREE.Texture,
  headlightTex?: THREE.Texture,
  textures?: CityTextures,
): VehicleRig {
  if (type === 'motorcycle') {
    return createMotorcycleMesh(colorHex, shadowTex, headlightTex, textures);
  }
  if (type === 'jet' || type === 'airliner') {
    return createAirplaneMesh(type, colorHex, shadowTex, headlightTex, textures);
  }
  if (type === 'speedboat' || type === 'yacht' || type === 'gulet' || type === 'ship') {
    return createWatercraftMesh(type, colorHex, shadowTex, headlightTex);
  }
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  const halfWidth = type === 'suv' ? 1.07 : type === 'sports' ? 1.03 : 0.98;
  const halfLength = type === 'sports' ? 2.42 : 2.42;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.11,
    metalness: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.018,
    clearcoatNormalMap: textures?.carPaintFlakeNormal ?? null,
    clearcoatNormalScale: new THREE.Vector2(0.09, 0.09),
    sheen: 0.18,
    sheenRoughness: 0.3,
    envMapIntensity: 3.15,
  });

  // 1. Primary Sculpted Lower Body (with carved wheel arches), Tapered Tumblehome Cabin & Undercarriage Pan
  const chassisGeo = createExtrudedChassis(type, halfWidth);
  const posAttr = chassisGeo.attributes.position;
  const baseBodyPositions = posAttr ? new Float32Array(posAttr.array as ArrayLike<number>) : undefined;
  const bodyMesh = new THREE.Mesh(chassisGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  const damageZones: Record<VehicleDamageZone, VehicleDamagePartRef[]> = {
    front: [],
    rear: [],
    left: [],
    right: [],
  };
  const registerDamagePart = (
    zone: VehicleDamageZone,
    obj: THREE.Object3D,
    kind: VehicleDamagePartRef['kind'],
  ) => {
    damageZones[zone].push({
      obj,
      basePos: obj.position.clone(),
      baseRot: obj.rotation.clone(),
      baseScale: obj.scale.clone(),
      kind,
    });
  };

  const cabinShellMesh = new THREE.Mesh(createExtrudedCabinTumblehome(type, halfWidth), paintMat);
  cabinShellMesh.castShadow = true;
  cabinShellMesh.receiveShadow = true;
  chassisGroup.add(cabinShellMesh);

  // Subtle roof crown & hood power crease + aerodynamic roof shark-fin antenna
  const cabinTopY = type === 'suv' ? 1.59 : type === 'sports' ? 1.23 : 1.32;
  const roofWidth = type === 'suv' ? halfWidth * 1.5 : halfWidth * 1.44;
  const roofLen = type === 'suv' ? 2.55 : type === 'sports' ? 1.15 : 1.42;
  const roofZ = type === 'suv' ? -0.58 : type === 'sports' ? -0.42 : -0.25;

  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), darkTrimMat);
  sharkFin.scale.set(0.55, 1, 1.75);
  sharkFin.position.set(0, cabinTopY + 0.08, roofZ - roofLen * 0.36);
  chassisGroup.add(sharkFin);

  // Sculpted hood power dome crease
  const hoodPowerCrease = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 0.88, 0.034, type === 'suv' ? 1.05 : 1.22),
    paintMat,
  );
  hoodPowerCrease.position.set(0, type === 'suv' ? 1.03 : type === 'sports' ? 0.77 : 0.84, type === 'suv' ? 1.65 : 1.54);
  hoodPowerCrease.rotation.x = type === 'sports' ? 0.15 : 0.08;
  chassisGroup.add(hoodPowerCrease);
  registerDamagePart('front', hoodPowerCrease, 'hood');

  // Crisp automotive panel shutlines (hood gap, door vertical seams & fuel filler flap)
  const shutlineMat = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.7, metalness: 0.1 });
  [-halfWidth * 0.99, halfWidth * 0.99].forEach((sx) => {
    const sign = sx > 0 ? 1 : -1;
    const beltY = type === 'suv' ? 0.68 : 0.56;
    const doorH = type === 'suv' ? 0.64 : 0.52;
    const seamsZ = type === 'sports' || type === 'muscle' ? [0.88, -0.78] : [0.92, 0.04, -0.82];
    seamsZ.forEach((sz) => {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.015, doorH, 0.014), shutlineMat);
      seam.position.set(sx + sign * 0.008, beltY, sz);
      chassisGroup.add(seam);
    });
    const waistCrease = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 2.05), shutlineMat);
    waistCrease.position.set(sx + sign * 0.007, type === 'suv' ? 0.92 : 0.76, 0.05);
    chassisGroup.add(waistCrease);
  });

  const fuelDoor = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.13, 0.16), shutlineMat);
  fuelDoor.position.set(halfWidth + 0.006, type === 'suv' ? 0.82 : 0.68, -1.25);
  chassisGroup.add(fuelDoor);

  const underTray = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 1.68, 0.075, halfLength * 1.84),
    darkTrimMat,
  );
  underTray.position.set(0, 0.23, 0);
  chassisGroup.add(underTray);

  // 2. Aerodynamic Greenhouse Glass + Detailed Cabin Interior (Bucket Seats, Center Console, Mirror & Cluster)
  const glassMesh = new THREE.Mesh(createExtrudedGreenhouse(type, halfWidth), glassMat);
  chassisGroup.add(glassMesh);

  const hitMeshes: THREE.Object3D[] = [bodyMesh, glassMesh, cabinShellMesh];

  // Center console & sport shifter
  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.38), darkTrimMat);
  centerConsole.position.set(0, 0.64, -0.1);
  chassisGroup.add(centerConsole);

  const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), chromeMat);
  shiftKnob.position.set(0, 0.81, 0.16);
  chassisGroup.add(shiftKnob);

  const interiorDash = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 1.52, 0.16, 0.44),
    darkTrimMat,
  );
  interiorDash.position.set(0, 0.87, 0.56);
  chassisGroup.add(interiorDash);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 16), darkTrimMat);
  steerWheel.rotation.x = 0.45;
  steerWheel.position.set(-0.38, 0.99, 0.36);
  chassisGroup.add(steerWheel);

  const gaugeGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.058, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.75 }),
  );
  gaugeGlow.position.set(-0.38, 0.96, 0.48);
  chassisGroup.add(gaugeGlow);

  // Rearview mirror inside upper windshield
  const interiorMirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.035), darkTrimMat);
  interiorMirror.position.set(0, cabinTopY - 0.08, type === 'suv' ? 0.68 : 0.26);
  chassisGroup.add(interiorMirror);

  // Windshield wiper blades
  [-0.28, 0.28].forEach((wx) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.015, 0.018), darkTrimMat);
    wiper.position.set(wx, type === 'suv' ? 1.04 : 0.88, type === 'suv' ? 1.32 : 1.08);
    wiper.rotation.z = 0.06;
    chassisGroup.add(wiper);
  });

  // Full bolstered front bucket seats + rear bench seats visible through crystal glass
  [-0.38, 0.38].forEach((hx) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.12), interiorLeatherMat);
    seatBack.position.set(hx, cabinTopY - 0.44, -0.06);
    seatBack.rotation.x = -0.16;
    chassisGroup.add(seatBack);

    const frontHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.11), interiorLeatherMat);
    frontHeadrest.position.set(hx, cabinTopY - 0.17, -0.1);
    frontHeadrest.rotation.x = -0.14;
    chassisGroup.add(frontHeadrest);

    if (type !== 'sports') {
      const rearHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.11), interiorLeatherMat);
      rearHeadrest.position.set(hx, cabinTopY - 0.23, -0.78);
      chassisGroup.add(rearHeadrest);
    }
  });

  // B-Pillar & C-Pillar window divider frames
  [-halfWidth * 0.9, halfWidth * 0.9].forEach((px) => {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.11), darkTrimMat);
    bPillar.position.set(px, cabinTopY - 0.2, -0.12);
    chassisGroup.add(bPillar);
  });

  // 3. Role-Specific Automotive Features & Liveries
  if (type === 'police') {
    const doorGeo = new THREE.BoxGeometry(halfWidth * 2 + 0.04, 0.48, 1.68);
    const doorMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.3,
    });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 0.64, -0.05);
    chassisGroup.add(door);
    hitMeshes.push(door);

    // Crisp white Police Roof cap
    const policeRoof = new THREE.Mesh(new THREE.BoxGeometry(roofWidth + 0.02, 0.06, roofLen + 0.02), doorMat);
    policeRoof.position.set(0, cabinTopY + 0.032, roofZ);
    chassisGroup.add(policeRoof);

    // Authentic Turkish Emniyet POLİS 155 Hood & Door Decal Plates
    const policeDecalMat = textures?.policeHood
      ? new THREE.MeshStandardMaterial({ map: textures.policeHood, roughness: 0.25, metalness: 0.1 })
      : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });

    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.62), policeDecalMat);
    hoodDecal.rotation.x = -Math.PI / 2 + 0.08;
    hoodDecal.position.set(0, 0.87, 1.62);
    chassisGroup.add(hoodDecal);

    [-halfWidth - 0.028, halfWidth + 0.028].forEach((bx) => {
      const sidePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.42), policeDecalMat);
      sidePanel.position.set(bx, 0.64, -0.02);
      sidePanel.rotation.y = bx > 0 ? Math.PI / 2 : -Math.PI / 2;
      chassisGroup.add(sidePanel);
    });
  } else if (type === 'taxi') {
    // Classic Antalya Taksi checkered beltline strip
    const checkMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.36 });
    [-halfWidth - 0.015, halfWidth + 0.015].forEach((tx) => {
      for (let c = 0; c < 8; c++) {
        const sq = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.14), checkMat);
        sq.position.set(tx, c % 2 === 0 ? 0.68 : 0.62, -0.68 + c * 0.17);
        chassisGroup.add(sq);
      }
    });
  } else if (type === 'muscle') {
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf8f9fa,
      roughness: 0.22,
      metalness: 0.18,
    });
    [-0.18, 0.18].forEach((sx) => {
      const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 1.44), stripeMat);
      hoodStripe.position.set(sx, 0.87, 1.48);
      hoodStripe.rotation.x = 0.07;
      chassisGroup.add(hoodStripe);

      const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 1.38), stripeMat);
      roofStripe.position.set(sx, 1.35, -0.45);
      chassisGroup.add(roofStripe);
    });

    // Chrome Supercharger Shaker Blower protruding from hood bulge
    const bulge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.92), carbonTrimMat);
    bulge.position.set(0, 0.91, 1.38);
    chassisGroup.add(bulge);

    const blowerBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.52), chromeMat);
    blowerBody.position.set(0, 0.98, 1.42);
    chassisGroup.add(blowerBody);

    const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.095, 0.18), chromeMat);
    intakeScoop.position.set(0, 1.07, 1.54);
    chassisGroup.add(intakeScoop);

    [-0.1, 0.1].forEach((bx) => {
      const butterfly = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10),
        new THREE.MeshStandardMaterial({ color: 0xe63946, emissive: 0x5c0a12, emissiveIntensity: 0.5 }),
      );
      butterfly.rotation.x = Math.PI / 2;
      butterfly.position.set(bx, 1.07, 1.64);
      chassisGroup.add(butterfly);
    });

    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.9, 0.11, 0.24), paintMat);
    ducktail.position.set(0, 0.93, -halfLength + 0.16);
    ducktail.rotation.x = -0.34;
    chassisGroup.add(ducktail);
    registerDamagePart('rear', ducktail, 'trunk');
  } else if (type === 'sports') {
    // Sculpted side air intake scoops + hood aero extractors
    [-halfWidth - 0.025, halfWidth + 0.025].forEach((sx) => {
      const sideScoop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.58), carbonTrimMat);
      sideScoop.position.set(sx, 0.64, -0.58);
      chassisGroup.add(sideScoop);
      registerDamagePart(sx > 0 ? 'left' : 'right', sideScoop, 'door');
    });
    [-0.44, 0.44].forEach((vx) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.44), carbonTrimMat);
      vent.position.set(vx, 0.81, 1.48);
      vent.rotation.x = 0.13;
      chassisGroup.add(vent);
    });

    // Transparent Glass Engine Bay Cover revealing twin-plenum V8 Engine inside rear deck!
    const engineDeckGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 0.88), glassMat);
    engineDeckGlass.position.set(0, 0.98, -1.46);
    engineDeckGlass.rotation.x = -0.18;
    chassisGroup.add(engineDeckGlass);

    const v8Block = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), chromeMat);
    v8Block.position.set(0, 0.86, -1.48);
    chassisGroup.add(v8Block);

    [-0.22, 0.22].forEach((vx) => {
      const valveCover = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.07, 0.52),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25, metalness: 0.6 }),
      );
      valveCover.position.set(vx, 0.92, -1.48);
      chassisGroup.add(valveCover);
    });
  } else if (type === 'suv') {
    // Panoramic tinted glass sunroof
    const sunroof = new THREE.Mesh(
      new THREE.BoxGeometry(roofWidth * 0.76, 0.03, 1.38),
      new THREE.MeshPhysicalMaterial({ color: 0x09131f, roughness: 0.04, metalness: 0.4, clearcoat: 1.0 }),
    );
    sunroof.position.set(0, cabinTopY + 0.05, -0.45);
    chassisGroup.add(sunroof);

    // Side step running boards
    [-halfWidth - 0.05, halfWidth + 0.05].forEach((rx) => {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 1.82), carbonTrimMat);
      step.position.set(rx, 0.27, 0);
      chassisGroup.add(step);
      registerDamagePart(rx > 0 ? 'left' : 'right', step, 'trim');
    });
  }

  // 4. Recessed Inner Wheel-Well Liners + Sculpted Fender Flares
  const wheelCoords: [number, number][] = [
    [-halfWidth + 0.03, 1.46],
    [halfWidth - 0.03, 1.46],
    [-halfWidth + 0.03, -1.42],
    [halfWidth - 0.03, -1.42],
  ];
  const archMat = type === 'suv' ? darkTrimMat : type === 'sports' ? carbonTrimMat : paintMat;
  const wheelCenterY = type === 'suv' ? 0.425 : 0.38;
  wheelCoords.forEach(([wx, wz]) => {
    const sign = wx > 0 ? 1 : -1;
    const wellLiner = new THREE.Mesh(wheelWellLinerGeo, darkTrimMat);
    wellLiner.position.set(wx - sign * 0.04, wheelCenterY, wz);
    if (type === 'suv') wellLiner.scale.setScalar(1.1);
    chassisGroup.add(wellLiner);

    const arch = new THREE.Mesh(wheelArchGeo, archMat);
    arch.position.set(wx + sign * 0.045, wheelCenterY, wz);
    if (type === 'suv') arch.scale.setScalar(1.1);
    chassisGroup.add(arch);
  });

  // 5. Integrated Body-Colored Bumpers, Carbon Aero Splitter, Side Skirts & F1 Diffuser
  const bumperMat = type === 'police' ? carbonTrimMat : paintMat;
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.92, 0.2, 0.16), bumperMat);
  frontBumper.position.set(0, 0.35, halfLength - 0.01);
  chassisGroup.add(frontBumper);
  hitMeshes.push(frontBumper);
  registerDamagePart('front', frontBumper, 'bumper');

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.92, 0.22, 0.16), bumperMat);
  rearBumper.position.set(0, 0.36, -halfLength + 0.01);
  chassisGroup.add(rearBumper);
  hitMeshes.push(rearBumper);
  registerDamagePart('rear', rearBumper, 'bumper');

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.94, 0.046, 0.28), carbonTrimMat);
  splitter.position.set(0, 0.22, halfLength + 0.04);
  chassisGroup.add(splitter);
  registerDamagePart('front', splitter, 'trim');

  if (type === 'sports') {
    [-halfWidth * 0.95, halfWidth * 0.95].forEach((cx) => {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.26), carbonTrimMat);
      canard.position.set(cx, 0.26, halfLength + 0.03);
      chassisGroup.add(canard);
    });
  }

  // Sculpted side rocker skirts + door handles
  const doorHandleOffsets = type === 'sports' || type === 'muscle' ? [0.16] : [0.22, -0.58];
  [-halfWidth, halfWidth].forEach((sx) => {
    const sign = sx > 0 ? 1 : -1;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.085, 2.08), carbonTrimMat);
    skirt.position.set(sx + sign * 0.018, 0.23, 0);
    chassisGroup.add(skirt);
    registerDamagePart(sx > 0 ? 'left' : 'right', skirt, 'trim');

    doorHandleOffsets.forEach((hz) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.16), chromeMat);
      handle.position.set(sx + sign * 0.018, 0.78, hz);
      chassisGroup.add(handle);
    });
  });

  // Rear aero diffuser with vertical fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.11, 0.2), carbonTrimMat);
  diffuser.position.set(0, 0.24, -halfLength + 0.02);
  chassisGroup.add(diffuser);
  registerDamagePart('rear', diffuser, 'trim');
  [-0.42, -0.15, 0.15, 0.42].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.13, 0.22), carbonTrimMat);
    fin.position.set(fx, 0.24, -halfLength);
    chassisGroup.add(fin);
  });

  // License plates
  const plateMat = textures?.licensePlate
    ? new THREE.MeshStandardMaterial({ map: textures.licensePlate, roughness: 0.36, metalness: 0.12 })
    : new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.4 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.03), plateMat);
  frontPlate.position.set(0, 0.35, halfLength + 0.08);
  chassisGroup.add(frontPlate);
  registerDamagePart('front', frontPlate, 'trim');
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.03), plateMat);
  rearPlate.position.set(0, 0.54, -halfLength - 0.02);
  chassisGroup.add(rearPlate);
  registerDamagePart('rear', rearPlate, 'trim');

  if (type === 'police') {
    const barGeo = new THREE.CylinderGeometry(0.052, 0.052, 1.16, 10);
    barGeo.rotateZ(Math.PI / 2);
    const barTop = new THREE.Mesh(barGeo, darkTrimMat);
    barTop.position.set(0, 0.68, halfLength + 0.11);
    chassisGroup.add(barTop);
    registerDamagePart('front', barTop, 'bumper');
    const barMid = new THREE.Mesh(barGeo, darkTrimMat);
    barMid.position.set(0, 0.48, halfLength + 0.11);
    chassisGroup.add(barMid);
    registerDamagePart('front', barMid, 'bumper');
    [-0.4, 0.4].forEach((bx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.44, 10), darkTrimMat);
      post.position.set(bx, 0.5, halfLength + 0.09);
      chassisGroup.add(post);
    });
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.68, 6), darkTrimMat);
    whip.position.set(-0.68, 1.18, -1.96);
    whip.rotation.x = -0.14;
    chassisGroup.add(whip);
  } else if (type === 'suv') {
    const skidMat = new THREE.MeshStandardMaterial({ color: 0xadb5bd, metalness: 0.85, roughness: 0.28 });
    const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.12), skidMat);
    frontSkid.position.set(0, 0.27, halfLength + 0.03);
    const rearSkid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.12), skidMat);
    rearSkid.position.set(0, 0.27, -halfLength - 0.02);
    chassisGroup.add(frontSkid, rearSkid);
    registerDamagePart('front', frontSkid, 'trim');
    registerDamagePart('rear', rearSkid, 'trim');
  }

  // 6. Twin/Quad Hollow-Core Chrome Exhaust Tips
  const exhaustGeo = new THREE.CylinderGeometry(0.054, 0.062, 0.22, 16);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustCoreGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.23, 12);
  exhaustCoreGeo.rotateX(Math.PI / 2);
  const exhaustXs = type === 'sports' ? [-0.66, -0.5, 0.5, 0.66] : [-0.56, 0.56];
  exhaustXs.forEach((ex) => {
    const exMesh = new THREE.Mesh(exhaustGeo, chromeMat);
    exMesh.position.set(ex, 0.25, -halfLength - 0.03);
    const exCore = new THREE.Mesh(exhaustCoreGeo, shutlineMat);
    exCore.position.set(ex, 0.25, -halfLength - 0.035);
    chassisGroup.add(exMesh, exCore);
  });

  // 7. Spoiler / Illuminated TAKSİ Sign / SUV Roof Rack / Police LED Lightbar
  if (type === 'sports') {
    const wingGeo = new THREE.BoxGeometry(halfWidth * 1.94, 0.05, 0.36);
    const wing = new THREE.Mesh(wingGeo, carbonTrimMat);
    wing.position.set(0, 1.11, -2.08);
    wing.rotation.x = -0.06;
    chassisGroup.add(wing);
    registerDamagePart('rear', wing, 'wing');

    [-halfWidth * 0.96, halfWidth * 0.96].forEach((epx) => {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.22, 0.44), paintMat);
      endplate.position.set(epx, 1.1, -2.08);
      chassisGroup.add(endplate);
    });

    [-0.54, 0.54].forEach((sx) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.27, 0.14), chromeMat);
      strut.position.set(sx, 0.96, -2.06);
      chassisGroup.add(strut);
    });
  } else if (type === 'taxi') {
    const taxiSignMat = textures?.taxiSign
      ? new THREE.MeshStandardMaterial({
          map: textures.taxiSign,
          emissiveMap: textures.taxiSign,
          emissive: 0xffd166,
          emissiveIntensity: 1.15,
          roughness: 0.22,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffe066,
          emissive: 0xffb703,
          emissiveIntensity: 1.05,
          roughness: 0.25,
        });
    const signBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.26), darkTrimMat);
    signBase.position.set(0, 1.35, -0.22);
    chassisGroup.add(signBase);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.22), taxiSignMat);
    sign.position.set(0, 1.44, -0.22);
    chassisGroup.add(sign);
  } else if (type === 'suv') {
    [-0.65, 0.65].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.25, 10), chromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 1.66, -0.55);
      chassisGroup.add(rail);
    });
    [-1.25, 0.15].forEach((rz) => {
      const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.32, 8), darkTrimMat);
      crossBar.rotation.z = Math.PI / 2;
      crossBar.position.set(0, 1.66, rz);
      chassisGroup.add(crossBar);
    });
  }

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (type === 'police') {
    const barY = 1.41;
    const baseBar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.065, 0.26), darkTrimMat);
    baseBar.position.set(0, barY - 0.025, -0.22);
    chassisGroup.add(baseBar);

    const centerWhite = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.085, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xf4f8ff, emissive: 0x99ccff, emissiveIntensity: 0.65 }),
    );
    centerWhite.position.set(0, barY + 0.02, -0.22);
    chassisGroup.add(centerWhite);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xff2a4b,
      emissive: 0xff1e42,
      emissiveIntensity: 0.4,
      roughness: 0.14,
    });
    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x2494ff,
      emissive: 0x1e88ff,
      emissiveIntensity: 0.4,
      roughness: 0.14,
    });
    const domeGeo = new THREE.CapsuleGeometry(0.085, 0.34, 4, 10);
    domeGeo.rotateZ(Math.PI / 2);
    sirenRed = new THREE.Mesh(domeGeo, redMat);
    sirenRed.position.set(-0.37, barY + 0.03, -0.22);
    chassisGroup.add(sirenRed);

    sirenBlue = new THREE.Mesh(domeGeo, blueMat);
    sirenBlue.position.set(0.37, barY + 0.03, -0.22);
    chassisGroup.add(sirenBlue);
  }

  // 8. Recessed Multi-Bar Grille, Emblem Badge, Aero Wing Mirrors, Multi-Element Projectors & LED Taillights
  const grilleY = type === 'suv' ? 0.59 : 0.51;
  const grilleW = type === 'suv' ? 1.14 : 1.02;
  const grilleH = type === 'suv' ? 0.32 : 0.23;
  const grilleSurround = new THREE.Mesh(
    new THREE.BoxGeometry(grilleW + 0.08, grilleH + 0.06, 0.06),
    type === 'police' || type === 'sports' ? carbonTrimMat : chromeMat,
  );
  grilleSurround.position.set(0, grilleY, halfLength - 0.01);
  chassisGroup.add(grilleSurround);
  registerDamagePart('front', grilleSurround, 'trim');

  const grilleCore = new THREE.Mesh(
    new THREE.BoxGeometry(grilleW, grilleH, 0.08),
    darkTrimMat,
  );
  grilleCore.position.set(0, grilleY, halfLength);
  chassisGroup.add(grilleCore);
  registerDamagePart('front', grilleCore, 'trim');

  // Horizontal radiator mesh slats + lower bumper intake
  for (let row = -1; row <= 1; row++) {
    const hSlat = new THREE.Mesh(new THREE.BoxGeometry(grilleW - 0.06, 0.018, 0.088), chromeMat);
    hSlat.position.set(0, grilleY + row * (grilleH * 0.26), halfLength + 0.005);
    chassisGroup.add(hSlat);
  }
  if (type === 'suv') {
    for (let s = -2; s <= 2; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.028, grilleH - 0.04, 0.092), chromeMat);
      slat.position.set(s * 0.18, grilleY, halfLength + 0.006);
      chassisGroup.add(slat);
    }
  }
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 14), chromeMat);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, grilleY + grilleH * 0.5 + 0.06, halfLength + 0.01);
  chassisGroup.add(emblem);

  // Sculpted wing mirrors with painted shells + dark mirror glass
  [-halfWidth - 0.05, halfWidth + 0.05].forEach((mx) => {
    const sign = mx > 0 ? 1 : -1;
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.034, 0.045), darkTrimMat);
    stalk.position.set(mx - sign * 0.06, type === 'suv' ? 1.06 : 0.89, 0.62);
    chassisGroup.add(stalk);

    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), paintMat);
    mirror.scale.set(1.22, 0.72, 0.96);
    mirror.position.set(mx, type === 'suv' ? 1.08 : 0.91, 0.61);
    chassisGroup.add(mirror);
    registerDamagePart(mx > 0 ? 'left' : 'right', mirror, 'mirror');

    const mirrorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.02), glassMat);
    mirrorGlass.position.set(mx, type === 'suv' ? 1.08 : 0.91, 0.54);
    chassisGroup.add(mirrorGlass);
  });

  // Multi-element projector headlights + clear lens + LED DRL signature
  const hlGeo = new THREE.CapsuleGeometry(0.052, 0.22, 4, 10);
  hlGeo.rotateZ(Math.PI / 2);
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    emissive: 0xfff0c2,
    emissiveIntensity: 3.1,
    roughness: 0.06,
  });
  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: 0xff9f1c,
    emissive: 0xff7b00,
    emissiveIntensity: 1.35,
    roughness: 0.14,
  });
  const projLensGeo = new THREE.CylinderGeometry(0.038, 0.042, 0.05, 14);
  projLensGeo.rotateX(Math.PI / 2);
  const headlights: THREE.Mesh[] = [];

  [-0.68, 0.68].forEach((hx) => {
    const sideHlMat = hlMat.clone();
    const hlY = type === 'suv' ? 0.68 : 0.59;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.085), darkTrimMat);
    housing.position.set(hx, hlY, halfLength - 0.03);
    chassisGroup.add(housing);
    registerDamagePart('front', housing, 'light');

    // Dual optical projector bulbs inside dark housing
    [-0.085, 0.085].forEach((px) => {
      const proj = new THREE.Mesh(projLensGeo, sideHlMat);
      proj.position.set(hx + px, hlY, halfLength + 0.004);
      chassisGroup.add(proj);
      headlights.push(proj);
      registerDamagePart('front', proj, 'light');
    });

    // Sleek LED DRL eyebrow signature
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.022, 0.04), sideHlMat);
    drl.position.set(hx, hlY + 0.056, halfLength + 0.008);
    chassisGroup.add(drl);
    registerDamagePart('front', drl, 'light');

    // Clear protective outer glass lens cover
    const lensCover = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.15, 0.025), glassMat);
    lensCover.position.set(hx, hlY, halfLength + 0.02);
    chassisGroup.add(lensCover);

    const turnSig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.055), amberSignalMat);
    turnSig.position.set(hx + (hx > 0 ? 0.19 : -0.19), hlY - 0.02, halfLength - 0.002);
    chassisGroup.add(turnSig);

    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), sideHlMat);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(hx * 1.05, 0.34, halfLength + 0.045);
    chassisGroup.add(fog);
    registerDamagePart('front', fog, 'light');
  });

  let headlightCone: THREE.Mesh | undefined;
  if (headlightTex) {
    headlightCone = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 13),
      new THREE.MeshBasicMaterial({
        map: headlightTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.34,
      }),
    );
    headlightCone.rotation.x = -Math.PI / 2;
    headlightCone.position.set(0, 0.05, halfLength + 6.4);
    headlightCone.visible = false;
    chassisGroup.add(headlightCone);
  }

  const brakeLights: THREE.Mesh[] = [];
  const revLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.75,
    roughness: 0.12,
  });
  [-0.68, 0.68].forEach((tx) => {
    const tlY = type === 'suv' ? 0.76 : 0.66;
    const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.06), darkTrimMat);
    tlHousing.position.set(tx, tlY, -halfLength + 0.015);
    chassisGroup.add(tlHousing);

    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xb81d2c,
      emissive: 0xff2238,
      emissiveIntensity: 1.05,
      roughness: 0.14,
    });
    const tl = new THREE.Mesh(hlGeo, tlMat);
    tl.position.set(tx, tlY + 0.015, -halfLength - 0.005);
    chassisGroup.add(tl);
    brakeLights.push(tl);
    registerDamagePart('rear', tl, 'light');

    const revStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.03), revLightMat);
    revStrip.position.set(tx + (tx > 0 ? -0.1 : 0.1), tlY - 0.035, -halfLength - 0.005);
    chassisGroup.add(revStrip);
  });
  const rearBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.028, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x9b1826, emissive: 0xee1c34, emissiveIntensity: 0.85 }),
  );
  rearBar.position.set(0, type === 'suv' ? 0.77 : 0.67, -halfLength - 0.004);
  chassisGroup.add(rearBar);
  registerDamagePart('rear', rearBar, 'light');

  // 9. Four Articulated 10-Spoke Alloy Wheels with Stationary Mounted Brake Calipers!
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const caliperTheme: 'red' | 'gold' = type === 'suv' || type === 'police' ? 'gold' : 'red';
  const baseWheelY = type === 'suv' ? 0.425 : 0.38;
  wheelCoords.forEach(([wx, wz], idx) => {
    const sign = wx > 0 ? 1 : -1;
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, baseWheelY, wz);
    const { wheel, caliper } = createWheelAssembly(textures, sign, caliperTheme);
    const wScale = type === 'suv' ? 1.14 : type === 'sports' && idx >= 2 ? 1.06 : 1.0;
    if (wScale !== 1.0) {
      steerPivot.scale.setScalar(wScale);
    }
    steerPivot.add(wheel);
    steerPivot.add(caliper);
    group.add(steerPivot);
    wheels.push(wheel);
    if (idx < 2) frontSteerPivots.push(steerPivot);
  });

  // 10. Grounded Contact Shadow Plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(halfWidth * 2.58, halfLength * 2.38),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  const { driverGroup, driverHead } = createVehicleDriverGroup(type, colorHex);
  const driverSeatY = type === 'suv' ? 0.77 : type === 'sports' ? 0.56 : 0.64;
  driverGroup.position.set(-0.38, driverSeatY, 0.02);
  chassisGroup.add(driverGroup);

  const excludeFromChassisMerge = new Set<THREE.Object3D>([
    bodyMesh,
    glassMesh,
    driverGroup,
    ...hitMeshes,
    ...brakeLights,
    ...headlights,
    ...damageZones.front.map((p) => p.obj),
    ...damageZones.rear.map((p) => p.obj),
    ...damageZones.left.map((p) => p.obj),
    ...damageZones.right.map((p) => p.obj),
    ...(headlightCone ? [headlightCone] : []),
    ...(sirenRed ? [sirenRed] : []),
    ...(sirenBlue ? [sirenBlue] : []),
  ]);
  mergeStaticGroupMeshes(chassisGroup, excludeFromChassisMerge);

  return {
    group,
    chassisGroup,
    bodyMesh,
    glassMesh,
    hitMeshes,
    wheels,
    frontSteerPivots,
    brakeLights,
    headlights,
    headlightCone,
    sirenRed,
    sirenBlue,
    driverGroup,
    driverHead,
    damageZones,
    baseBodyPositions,
    baseColor: new THREE.Color(colorHex),
    halfWidth,
    halfLength,
  };
}

// ============================================================================
// REALISTIC ARTICULATED HUMANOID CHARACTERS (FRANK + POLICE + GANG + CIVILIANS)
// ============================================================================
const charThighProfile = [
  new THREE.Vector2(0.0, -0.205),
  new THREE.Vector2(0.062, -0.205),
  new THREE.Vector2(0.067, -0.13),
  new THREE.Vector2(0.082, -0.02),
  new THREE.Vector2(0.094, 0.07),
  new THREE.Vector2(0.095, 0.16),
  new THREE.Vector2(0.088, 0.205),
  new THREE.Vector2(0.0, 0.205),
];
const charThighGeo = new THREE.LatheGeometry(charThighProfile, 24);

const charKneeCapGeo = new THREE.SphereGeometry(0.062, 14, 12);

const charShinProfile = [
  new THREE.Vector2(0.0, -0.19),
  new THREE.Vector2(0.04, -0.19),
  new THREE.Vector2(0.044, -0.115),
  new THREE.Vector2(0.062, -0.01),
  new THREE.Vector2(0.071, 0.068),
  new THREE.Vector2(0.064, 0.145),
  new THREE.Vector2(0.06, 0.19),
  new THREE.Vector2(0.0, 0.19),
];
const charShinGeo = new THREE.LatheGeometry(charShinProfile, 24);
const charPantCuffGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.055, 20);

const charUpperArmProfile = [
  new THREE.Vector2(0.0, -0.13),
  new THREE.Vector2(0.044, -0.13),
  new THREE.Vector2(0.049, -0.06),
  new THREE.Vector2(0.06, 0.025),
  new THREE.Vector2(0.063, 0.085),
  new THREE.Vector2(0.058, 0.13),
  new THREE.Vector2(0.0, 0.13),
];
const charUpperArmGeo = new THREE.LatheGeometry(charUpperArmProfile, 22);

const charElbowCapGeo = new THREE.SphereGeometry(0.044, 12, 12);

const charForeArmProfile = [
  new THREE.Vector2(0.0, -0.125),
  new THREE.Vector2(0.031, -0.125),
  new THREE.Vector2(0.037, -0.055),
  new THREE.Vector2(0.046, 0.025),
  new THREE.Vector2(0.049, 0.08),
  new THREE.Vector2(0.044, 0.125),
  new THREE.Vector2(0.0, 0.125),
];
const charForeArmGeo = new THREE.LatheGeometry(charForeArmProfile, 22);

const charAnkleCapGeo = new THREE.SphereGeometry(0.039, 12, 10);
const charWristCapGeo = new THREE.SphereGeometry(0.029, 12, 10);
const charPalmGeo = new THREE.CapsuleGeometry(0.024, 0.024, 8, 12);
const charFingerGeo = new THREE.CapsuleGeometry(0.0062, 0.028, 6, 8);
const charThumbGeo = new THREE.CapsuleGeometry(0.0085, 0.026, 6, 10);
const charNailGeo = new THREE.BoxGeometry(0.007, 0.007, 0.003);
const charShoulderGeo = new THREE.SphereGeometry(0.064, 18, 14);
const charClavicleGeo = new THREE.CapsuleGeometry(0.011, 0.072, 6, 10);

const HEAD_RX = 0.086;
const HEAD_RY = 0.118;
const HEAD_RZ = 0.104;

function evalHeadSurfacePoint(x0: number, y0: number, z0: number): THREE.Vector3 {
  const gauss = (dx: number, rx: number, dy: number, ry: number) =>
    Math.exp(-(dx * dx) / (rx * rx) - (dy * dy) / (ry * ry));

  let px = x0 * HEAD_RX;
  let py = y0 * HEAD_RY;
  let pz = z0 * HEAD_RZ;
  const sx = Math.abs(px);

  // Taper lower jawline toward chin + subtle gonial jaw angle & clean submental tuck
  if (py < -0.008) {
    const jawT = THREE.MathUtils.clamp((-0.008 - py) / 0.102, 0, 1);
    px *= 1 - jawT * jawT * 0.28;
  }
  if (pz > -0.02) {
    const jawAngleMask = THREE.MathUtils.smoothstep(pz, -0.02, 0.035);
    px += Math.sign(px) * 0.0046 * gauss(sx - 0.059, 0.019, py + 0.052, 0.024) * jawAngleMask;
  }
  if (py < -0.078 && pz < 0.042) {
    const subMental =
      THREE.MathUtils.smoothstep(-0.078 - py, 0, 0.035) * THREE.MathUtils.smoothstep(0.042 - pz, 0, 0.045);
    py += 0.009 * subMental;
  }

  // Subtle temple narrowing beside upper forehead
  if (sx > 0.052) {
    px -= Math.sign(px) * 0.0036 * gauss(py - 0.032, 0.024, pz - 0.04, 0.032);
  }

  const frontMask = THREE.MathUtils.smoothstep(pz, 0.014, 0.068);
  if (frontMask > 0.0001) {
    // Natural human forehead slope (reduces spherical balloon forehead)
    if (py > 0.035) {
      pz -= 0.0105 * THREE.MathUtils.smoothstep(py, 0.035, 0.108) * frontMask;
    }

    // Supraorbital brow ridge
    pz += 0.0052 * gauss(px, 0.043, py - 0.033, 0.0115) * frontMask;

    // Deep recessed orbital eye sockets for 3D eyeballs (57mm IPD)
    const eyeSoc = gauss(sx - 0.0285, 0.0165, py - 0.012, 0.0118);
    pz -= 0.0205 * eyeSoc * frontMask;

    // Zygomatic cheekbones + subtle buccal hollow
    pz += 0.0062 * gauss(sx - 0.044, 0.02, py + 0.007, 0.017) * frontMask;
    px += Math.sign(px) * 0.0028 * gauss(sx - 0.049, 0.018, py + 0.006, 0.017) * frontMask;
    pz -= 0.004 * gauss(sx - 0.04, 0.016, py + 0.035, 0.017) * frontMask;

    // Continuous anatomical nose (nasion -> bridge -> tip -> alar wings -> nostrils)
    pz += 0.0022 * gauss(px, 0.0085, py - 0.019, 0.008) * frontMask;
    const bridgeY = THREE.MathUtils.clamp((0.018 - py) / 0.033, 0, 1);
    pz += (0.0058 + 0.0105 * bridgeY) * gauss(px, 0.0088, py - 0.003, 0.019) * frontMask;
    pz += 0.0165 * gauss(px, 0.0105, py + 0.014, 0.0105) * frontMask;
    pz += 0.0075 * gauss(sx - 0.0105, 0.0066, py + 0.017, 0.0066) * frontMask;
    px += Math.sign(px) * 0.0018 * gauss(sx - 0.011, 0.0062, py + 0.017, 0.0062) * frontMask;
    pz -= 0.004 * gauss(sx - 0.0068, 0.0038, py + 0.021, 0.0036) * frontMask;

    // Philtrum dimple + philtral columns
    pz -= 0.0022 * gauss(px, 0.0044, py + 0.031, 0.0064) * frontMask;
    pz += 0.0016 * gauss(sx - 0.006, 0.0032, py + 0.031, 0.0064) * frontMask;

    // Natural Cupid's-bow upper lip, parted oral crease & lower lip fullness
    const cupidsY =
      -0.039 -
      0.0014 * Math.exp(-(px * px) / 0.000022) +
      0.0016 * Math.exp(-((sx - 0.0055) * (sx - 0.0055)) / 0.000022);
    pz += 0.0062 * gauss(px, 0.0175, py - cupidsY, 0.005) * frontMask;
    pz -= 0.0042 * gauss(px, 0.0195, py + 0.045, 0.0026) * frontMask;
    pz += 0.0058 * gauss(px, 0.016, py + 0.051, 0.0054) * frontMask;

    // Subtle nasolabial fold crease
    if (py < -0.016 && py > -0.058) {
      const nlX = 0.014 + THREE.MathUtils.clamp((-0.018 - py) / 0.036, 0, 1) * 0.012;
      pz -= 0.0018 * gauss(sx - nlX, 0.0036, 0, 1) * frontMask;
    }

    // Mentolabial sulcus & sculpted chin prominence
    pz -= 0.0034 * gauss(px, 0.019, py + 0.064, 0.0065) * frontMask;
    pz += 0.0094 * gauss(px, 0.0205, py + 0.081, 0.0135) * frontMask;
    py -= 0.0018 * gauss(px, 0.02, py + 0.082, 0.011) * frontMask;
  }

  return new THREE.Vector3(px, py, pz);
}

function createSculptedHumanHeadGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 72, 54);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = THREE.MathUtils.clamp(pos.getY(i), -1, 1);
    const z0 = pos.getZ(i);
    const u0 = uv.getX(i);

    // Non-linear portrait UV mapping matching projHeadUV in textures.ts
    const theta =
      z0 < 0 && Math.abs(x0) < 1e-4 ? (u0 < 0.5 ? -Math.PI : Math.PI) : Math.atan2(x0, z0);
    const s = theta / Math.PI;
    const g = Math.sign(s) * (1.65 * Math.abs(s) - 0.65 * s * s);
    uv.setXY(i, 0.5 + 0.5 * g, 0.5 + Math.asin(y0) / Math.PI);

    const pt = evalHeadSurfacePoint(x0, y0, z0);
    pos.setXYZ(i, pt.x, pt.y, pt.z);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createEyelidGeo(isUpper: boolean): THREE.BufferGeometry {
  const segU = 16;
  const segV = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rBase = 0.0125;

  for (let iv = 0; iv <= segV; iv++) {
    const tv = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const tu = (iu / segU) * 2 - 1;
      const phi = tu * 0.72;
      const arch = Math.max(0, 1 - tu * tu);
      const rimTheta = isUpper ? -0.04 + 0.29 * arch : -0.04 - 0.24 * arch;
      const outerSpan = isUpper ? 0.54 * (0.45 + 0.55 * arch) : -0.38 * (0.45 + 0.55 * arch);
      const theta = rimTheta + tv * outerSpan;

      // Subtle tarsal fold & supratarsal crease relief
      const foldBoost = isUpper && tv > 0.42 && tv < 0.72 ? -0.00035 : 0;
      const r = rBase + (tv < 0.25 ? 0.00055 * (1 - tv / 0.25) : 0) + foldBoost;
      const x = r * Math.cos(theta) * Math.sin(phi);
      const y = r * Math.sin(theta);
      const z = r * Math.cos(theta) * Math.cos(phi);

      positions.push(x, y, z);
      uvs.push(iu / segU, iv / segV);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      if (isUpper) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, d, b, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createTearMeniscusGeo(): THREE.BufferGeometry {
  // Subtle wet tear-film rim hugging the lower eyelid margin for realistic eye sparkle
  const pts: THREE.Vector3[] = [];
  const rRim = 0.0124;
  for (let i = 0; i <= 12; i++) {
    const tu = (i / 12) * 2 - 1;
    const phi = tu * 0.68;
    const arch = Math.max(0, 1 - tu * tu);
    const th = -0.04 - 0.23 * arch;
    pts.push(
      new THREE.Vector3(
        rRim * Math.cos(th) * Math.sin(phi),
        rRim * Math.sin(th),
        rRim * Math.cos(th) * Math.cos(phi),
      ),
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.00045, 5, false);
}

function createEyelashGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vIdx = 0;

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(0, 0, 1, 0, 0.5, 1);
    indices.push(vIdx, vIdx + 1, vIdx + 2);
    vIdx += 3;
  };

  const seg = 16;
  const rRim = 0.0129;
  for (let i = 0; i < seg; i++) {
    const tu0 = (i / seg) * 2 - 1;
    const tu1 = ((i + 1) / seg) * 2 - 1;
    const phi0 = tu0 * 0.7;
    const phi1 = tu1 * 0.7;
    const th0 = -0.03 + 0.28 * Math.max(0, 1 - tu0 * tu0);
    const th1 = -0.03 + 0.28 * Math.max(0, 1 - tu1 * tu1);

    const x0 = rRim * Math.cos(th0) * Math.sin(phi0);
    const y0 = rRim * Math.sin(th0);
    const z0 = rRim * Math.cos(th0) * Math.cos(phi0);
    const x1 = rRim * Math.cos(th1) * Math.sin(phi1);
    const y1 = rRim * Math.sin(th1);
    const z1 = rRim * Math.cos(th1) * Math.cos(phi1);

    const x0u = (rRim + 0.0004) * Math.cos(th0 + 0.05) * Math.sin(phi0);
    const y0u = (rRim + 0.0004) * Math.sin(th0 + 0.05);
    const z0u = (rRim + 0.0004) * Math.cos(th0 + 0.05) * Math.cos(phi0);
    const x1u = (rRim + 0.0004) * Math.cos(th1 + 0.05) * Math.sin(phi1);
    const y1u = (rRim + 0.0004) * Math.sin(th1 + 0.05);
    const z1u = (rRim + 0.0004) * Math.cos(th1 + 0.05) * Math.cos(phi1);

    pushTri(x0, y0, z0, x1, y1, z1, x1u, y1u, z1u);
    pushTri(x0, y0, z0, x1u, y1u, z1u, x0u, y0u, z0u);
  }

  const lashCount = 18;
  for (let i = 0; i < lashCount; i++) {
    const tu = (i / (lashCount - 1)) * 1.72 - 0.86;
    const phi = tu * 0.68;
    const arch = Math.max(0, 1 - tu * tu);
    const th = -0.02 + 0.28 * arch;
    const bx = rRim * Math.cos(th) * Math.sin(phi);
    const by = rRim * Math.sin(th);
    const bz = rRim * Math.cos(th) * Math.cos(phi);
    const lashLen = 0.0015 + 0.0013 * arch;
    const halfW = 0.0004;
    const tx = bx * 1.05 + tu * 0.0007;
    const ty = by + lashLen * 0.84;
    const tz = bz + lashLen * 0.86;
    pushTri(bx - halfW, by, bz, bx + halfW, by, bz, tx, ty, tz);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createEyebrowGeo(side: -1 | 1): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(side * 0.0105, 0.0335, 0.0985),
    new THREE.Vector3(side * 0.0195, 0.037, 0.097),
    new THREE.Vector3(side * 0.0295, 0.038, 0.094),
    new THREE.Vector3(side * 0.0385, 0.0355, 0.0895),
    new THREE.Vector3(side * 0.046, 0.0315, 0.0835),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 12;
  const radSegs = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const up = new THREE.Vector3(0, 1, 0);
    const binorm = new THREE.Vector3().crossVectors(tan, up).normalize();
    const norm = new THREE.Vector3().crossVectors(binorm, tan).normalize();

    const wY = 0.0027 * (1 - t * 0.6);
    const wZ = 0.0016 * (1 - t * 0.45);
    for (let j = 0; j <= radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      positions.push(
        p.x + norm.x * sa * wY + binorm.x * ca * wZ,
        p.y + norm.y * sa * wY + binorm.y * ca * wZ,
        p.z + norm.z * sa * wY + binorm.z * ca * wZ,
      );
      uvs.push(t, j / radSegs);
    }
  }

  const row = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = (i + 1) * row + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

type SculptedHairKind = 'pompadour' | 'buzz' | 'fade' | 'slick' | 'afro' | 'crop' | 'wavy' | 'parted';

function createSculptedHairGeo(kind: SculptedHairKind): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 48, 36);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = THREE.MathUtils.clamp(pos.getY(i), -1, 1);
    const z0 = pos.getZ(i);

    const surf = evalHeadSurfacePoint(x0, y0, z0);
    const sx = Math.abs(surf.x);

    // Organic human hairline: widow's peak + gentle temple recession + sideburns + tapered nape
    const frontFactor = THREE.MathUtils.smoothstep(surf.z, -0.02, 0.06);
    const sideburnFactor =
      THREE.MathUtils.smoothstep(sx, 0.058, 0.08) *
      THREE.MathUtils.smoothstep(surf.z, -0.015, 0.015) *
      THREE.MathUtils.smoothstep(0.055 - surf.z, 0, 0.025);
    const napeFactor = THREE.MathUtils.smoothstep(-surf.z, 0.01, 0.065);

    const frontLine =
      0.055 + 0.012 * THREE.MathUtils.smoothstep(sx, 0.016, 0.052) - 0.004 * Math.exp(-(surf.x * surf.x) / 0.0002);
    const sideLine = 0.036 - 0.044 * sideburnFactor;
    const backLine = -0.052 - 0.016 * napeFactor;
    const hairlineY = frontLine * frontFactor + sideLine * (1 - frontFactor) * (1 - napeFactor) + backLine * napeFactor;

    // Smooth mask: 0 below hairline (tucks softly inside scalp), 1 above hairline
    const coverMask = THREE.MathUtils.smoothstep(surf.y - hairlineY, -0.004, 0.018);

    // Radial outward direction from head center
    const len = Math.max(0.001, surf.length());
    const nx = surf.x / len;
    const ny = surf.y / len;
    const nz = surf.z / len;

    // Multi-frequency organic hair-lock strand ridges flowing front-to-back / side-to-side
    const sidePart = Math.sin(surf.x * 165 + surf.z * 38) * 0.5 + Math.sin(surf.x * 310 - surf.y * 45) * 0.35;
    const crossLock = Math.sin(surf.z * 145 + surf.x * 48) * 0.5 + Math.sin(surf.z * 260 + surf.y * 55) * 0.3;

    let thick = 0.0028;
    let extraY = 0;
    let extraZ = 0;
    let extraX = 0;

    if (kind === 'buzz') {
      thick = 0.0024 + sidePart * 0.0006;
    } else if (kind === 'crop') {
      const topBoost = THREE.MathUtils.smoothstep(surf.y, 0.045, 0.115);
      thick = 0.003 + topBoost * 0.0065 + sidePart * 0.0016;
    } else if (kind === 'pompadour') {
      const topBoost = THREE.MathUtils.smoothstep(surf.y, 0.03, 0.115);
      const quiffMask = THREE.MathUtils.smoothstep(surf.y, 0.052, 0.105) * THREE.MathUtils.smoothstep(surf.z, -0.01, 0.085);
      thick = 0.003 + topBoost * 0.0075 + sidePart * 0.0022;
      extraY = quiffMask * (0.028 + Math.sin(surf.x * 95) * 0.0026);
      extraZ = quiffMask * 0.016;
      extraX = quiffMask * -0.004;
    } else if (kind === 'fade') {
      const crownMask = THREE.MathUtils.smoothstep(surf.y, 0.055, 0.108);
      thick = 0.0018 + crownMask * (0.021 + crossLock * 0.0022);
      extraY = crownMask * 0.012;
    } else if (kind === 'slick') {
      const topBoost = THREE.MathUtils.smoothstep(surf.y, 0.025, 0.115);
      thick = 0.0032 + topBoost * 0.009 + Math.sin(surf.x * 190 + surf.z * 20) * 0.0026;
      extraZ = -topBoost * 0.009;
    } else if (kind === 'afro') {
      const curl =
        Math.sin(surf.x * 160) * Math.cos(surf.z * 160) * 0.0035 +
        Math.sin(surf.y * 190 + surf.x * 90) * 0.0028;
      thick = 0.036 + THREE.MathUtils.smoothstep(surf.y, -0.01, 0.1) * 0.012 + curl;
    } else if (kind === 'wavy') {
      const topBoost = THREE.MathUtils.smoothstep(surf.y, 0.025, 0.115);
      const wave = Math.sin(surf.z * 110 + Math.sin(surf.x * 75) * 1.4) * 0.0028;
      thick = 0.0035 + topBoost * 0.011 + wave;
      extraY = THREE.MathUtils.smoothstep(surf.y, 0.055, 0.11) * THREE.MathUtils.smoothstep(surf.z, 0.01, 0.09) * 0.009;
    } else if (kind === 'parted') {
      const topBoost = THREE.MathUtils.smoothstep(surf.y, 0.03, 0.115);
      const partCrease = Math.exp(-((surf.x + 0.024) * (surf.x + 0.024)) / 0.00004);
      thick = 0.0032 + topBoost * (0.0105 - partCrease * 0.0055) + sidePart * 0.002;
    }

    const offset = coverMask > 0.01 ? thick * coverMask : -0.0045;
    pos.setXYZ(
      i,
      surf.x + nx * offset + extraX * coverMask,
      surf.y + ny * offset + extraY * coverMask,
      surf.z + nz * offset + extraZ * coverMask,
    );
    uv.setXY(i, 0.5 + Math.atan2(x0, z0) / (Math.PI * 2), 0.5 + Math.asin(y0) / Math.PI);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBeardGeo(kind: 'stubble' | 'goatee' | 'full'): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 44, 34);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = THREE.MathUtils.clamp(pos.getY(i), -1, 1);
    const z0 = pos.getZ(i);
    const surf = evalHeadSurfacePoint(x0, y0, z0);
    const sx = Math.abs(surf.x);

    const len = Math.max(0.001, surf.length());
    const nx = surf.x / len;
    const ny = surf.y / len;
    const nz = surf.z / len;

    // Exclude actual lips opening so mouth never gets covered
    const mouthGap = Math.exp(-(surf.x * surf.x) / 0.00038 - ((surf.y + 0.045) * (surf.y + 0.045)) / 0.00009);
    let mask = 0;
    let thick = 0.0016;

    if (kind === 'stubble') {
      const lowerJaw =
        THREE.MathUtils.smoothstep(-0.038 - surf.y, 0, 0.025) *
        THREE.MathUtils.smoothstep(surf.z, -0.015, 0.03) *
        THREE.MathUtils.smoothstep(0.074 - sx, 0, 0.018);
      mask = lowerJaw * (1 - mouthGap);
      thick = 0.0016 + Math.sin(surf.x * 260) * 0.0004;
    } else if (kind === 'goatee') {
      const chinPart =
        THREE.MathUtils.smoothstep(-0.052 - surf.y, 0, 0.014) *
        THREE.MathUtils.smoothstep(0.026 - sx, 0, 0.012) *
        THREE.MathUtils.smoothstep(surf.z, 0.042, 0.068);
      const stachePart =
        THREE.MathUtils.smoothstep(surf.y + 0.038, -0.004, 0.006) *
        THREE.MathUtils.smoothstep(-0.023 - surf.y, -0.004, 0.006) *
        THREE.MathUtils.smoothstep(0.024 - sx, 0, 0.01) *
        THREE.MathUtils.smoothstep(surf.z, 0.075, 0.09);
      mask = Math.max(chinPart, stachePart) * (1 - mouthGap);
      thick = 0.0048 + Math.sin(surf.x * 220 + surf.y * 120) * 0.0012;
    } else {
      const cheekLineY = -0.015 - sx * 0.25;
      const fullJaw =
        THREE.MathUtils.smoothstep(cheekLineY - surf.y, 0, 0.02) *
        THREE.MathUtils.smoothstep(surf.z, -0.02, 0.025) *
        THREE.MathUtils.smoothstep(0.078 - sx, 0, 0.016);
      const stachePart =
        THREE.MathUtils.smoothstep(surf.y + 0.038, -0.004, 0.006) *
        THREE.MathUtils.smoothstep(-0.023 - surf.y, -0.004, 0.006) *
        THREE.MathUtils.smoothstep(0.026 - sx, 0, 0.01) *
        THREE.MathUtils.smoothstep(surf.z, 0.075, 0.09);
      mask = Math.max(fullJaw, stachePart) * (1 - mouthGap);
      const chinExtra = THREE.MathUtils.smoothstep(-0.055 - surf.y, 0, 0.035) * THREE.MathUtils.smoothstep(0.04 - sx, 0, 0.025);
      thick = 0.0052 + chinExtra * 0.0045 + Math.sin(surf.x * 190 + surf.y * 110) * 0.0014;
    }

    const offset = mask > 0.03 ? thick * mask : -0.0055;
    pos.setXYZ(i, surf.x + nx * offset, surf.y + ny * offset, surf.z + nz * offset);
    uv.setXY(i, 0.5 + Math.atan2(x0, z0) / (Math.PI * 2), 0.5 + Math.asin(y0) / Math.PI);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTorsoGeo(): THREE.BufferGeometry {
  const segR = 36;
  const segY = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    const y = -0.04 + ty * 0.625; // -0.04 .. 0.585

    // Anatomical width (half-width X) and depth (half-depth Z): hips -> waist -> athletic chest -> trapezius neck
    let rx = 0.168;
    let rz = 0.102;
    if (y < 0.14) {
      const t = THREE.MathUtils.smoothstep(y, -0.04, 0.14);
      rx = THREE.MathUtils.lerp(0.172, 0.156, t);
      rz = THREE.MathUtils.lerp(0.104, 0.095, t);
    } else if (y < 0.44) {
      const t = THREE.MathUtils.smoothstep(y, 0.14, 0.44);
      rx = THREE.MathUtils.lerp(0.156, 0.214, t);
      rz = THREE.MathUtils.lerp(0.095, 0.118, t);
    } else if (y < 0.535) {
      const t = THREE.MathUtils.smoothstep(y, 0.44, 0.535);
      rx = THREE.MathUtils.lerp(0.214, 0.155, t);
      rz = THREE.MathUtils.lerp(0.118, 0.092, t);
    } else {
      const t = THREE.MathUtils.smoothstep(y, 0.535, 0.585);
      rx = THREE.MathUtils.lerp(0.155, 0.062, t);
      rz = THREE.MathUtils.lerp(0.092, 0.056, t);
    }

    for (let ir = 0; ir <= segR; ir++) {
      const u = ir / segR;
      const phi = u * Math.PI * 2;
      const cx = Math.sin(phi);
      const cz = Math.cos(phi);

      // Squircle-oval human ribcage cross-section + chest pectorals & back spinal groove
      const absX = Math.abs(cx);
      const boxBlend = 1 + 0.09 * (absX * absX * cz * cz * 4);
      let vx = cx * rx * boxBlend;
      let vz = cz * rz * boxBlend;

      // Sculpted pectoral chest contour (+Z) & subtle sternum valley
      if (cz > 0.2 && y > 0.26 && y < 0.49) {
        const pecY = Math.exp(-((y - 0.39) * (y - 0.39)) / 0.0085);
        const pecX = THREE.MathUtils.smoothstep(Math.abs(cx), 0.05, 0.42) * THREE.MathUtils.smoothstep(0.85 - Math.abs(cx), 0, 0.35);
        const sternumDip = Math.exp(-(cx * cx) / 0.025) * 0.008;
        vz += (pecX * 0.014 - sternumDip) * pecY * cz;
      }

      // Subtle back scapula fullness & central spinal crease (-Z)
      if (cz < -0.2 && y > 0.22 && y < 0.5) {
        const backY = Math.exp(-((y - 0.38) * (y - 0.38)) / 0.012);
        const spineDip = Math.exp(-(cx * cx) / 0.022) * 0.009;
        vz += spineDip * backY * -cz;
      }

      // Subtle natural clothing hem fold ripples near waist
      if (y > 0.0 && y < 0.22) {
        const fold = Math.sin(phi * 7 + y * 28) * 0.0025 * Math.sin(((y) / 0.22) * Math.PI);
        vx += cx * fold;
        vz += cz * fold;
      }

      positions.push(vx, y, vz);
      uvs.push(u, ty);
    }
  }

  const row = segR + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ir = 0; ir < segR; ir++) {
      const a = iy * row + ir;
      const b = a + 1;
      const c = (iy + 1) * row + ir;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const charHeadGeo = createSculptedHumanHeadGeo();
const charEyeballGeo = new THREE.SphereGeometry(0.0118, 28, 20);
charEyeballGeo.rotateY(-Math.PI / 2);
const charUpperLidGeo = createEyelidGeo(true);
const charLowerLidGeo = createEyelidGeo(false);
const charTearMeniscusGeo = createTearMeniscusGeo();
const charCaruncleGeo = new THREE.SphereGeometry(0.0022, 8, 8);
const charEyelashGeo = createEyelashGeo();
const charBrowLeftGeo = createEyebrowGeo(-1);
const charBrowRightGeo = createEyebrowGeo(1);
const charEarShellGeo = new THREE.SphereGeometry(0.02, 14, 10);
const charEarHelixGeo = new THREE.TorusGeometry(0.0155, 0.0044, 8, 16, Math.PI * 1.45);

const charHairGeoMap: Record<SculptedHairKind, THREE.BufferGeometry> = {
  pompadour: createSculptedHairGeo('pompadour'),
  buzz: createSculptedHairGeo('buzz'),
  fade: createSculptedHairGeo('fade'),
  slick: createSculptedHairGeo('slick'),
  afro: createSculptedHairGeo('afro'),
  crop: createSculptedHairGeo('crop'),
  wavy: createSculptedHairGeo('wavy'),
  parted: createSculptedHairGeo('parted'),
};
const charBeardGeoMap: Record<'stubble' | 'goatee' | 'full', THREE.BufferGeometry> = {
  stubble: createSculptedBeardGeo('stubble'),
  goatee: createSculptedBeardGeo('goatee'),
  full: createSculptedBeardGeo('full'),
};

const charNeckProfile = [
  new THREE.Vector2(0.0, -0.075),
  new THREE.Vector2(0.068, -0.075),
  new THREE.Vector2(0.059, -0.025),
  new THREE.Vector2(0.053, 0.025),
  new THREE.Vector2(0.056, 0.075),
  new THREE.Vector2(0.0, 0.075),
];
const charNeckGeo = new THREE.LatheGeometry(charNeckProfile, 24);
const charSculptedTorsoGeo = createSculptedTorsoGeo();

let _charVariantCounter = 0;

function applySkinSSSShader(mat: THREE.MeshPhysicalMaterial, isFace = false): void {
  mat.customProgramCacheKey = () => (isFace ? 'dermal-sss-face-v3' : 'dermal-sss-body-v3');
  mat.onBeforeCompile = (shader) => {
    const poreScale = isFace ? '420.0' : '180.0';
    const poreAmp = isFace ? '1.45' : '0.95';

    // 1) Procedural dermal micro-pore hash & smooth value-noise helpers in fragment shader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      float dermalHash2( vec2 p ) {
        p = fract( p * vec2( 123.34, 456.21 ) );
        p += dot( p, p + 45.32 );
        return fract( p.x * p.y );
      }
      float dermalPoreNoise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        float a = dermalHash2( i );
        float b = dermalHash2( i + vec2( 1.0, 0.0 ) );
        float c = dermalHash2( i + vec2( 0.0, 1.0 ) );
        float d = dermalHash2( i + vec2( 1.0, 1.0 ) );
        return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
      }
      `,
    );

    // 2) Fine-tuned GLSL normal perturbation emphasizing skin pores & grazing relief with LOD anti-aliasing
    const skinNormalMapsChunk = THREE.ShaderChunk.normal_fragment_maps.replace(
      'mapN.xy *= normalScale;\n\tnormal = normalize( tbn * mapN );',
      `float uvLodFade = 1.0 - smoothstep( 0.0006, 0.006, fwidth( vNormalMapUv.x ) + fwidth( vNormalMapUv.y ) );
      vec2 microUv = vNormalMapUv * ${poreScale};
      float pC = dermalPoreNoise( microUv );
      float pX = dermalPoreNoise( microUv + vec2( 0.28, 0.0 ) );
      float pY = dermalPoreNoise( microUv + vec2( 0.0, 0.28 ) );
      vec2 poreGrad = vec2( pC - pX, pC - pY ) * ${poreAmp} * uvLodFade;
      float grazingBoost = 1.0 + 0.34 * ( 1.0 - saturate( abs( dot( nonPerturbedNormal, normalize( vViewPosition ) ) ) ) );
      mapN.xy = mapN.xy * normalScale * grazingBoost + poreGrad;
      normal = normalize( tbn * mapN );`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      skinNormalMapsChunk,
    );

    // 3) Micro-pore & sebum/moist-skin roughness refinement
    const skinRoughnessChunk = THREE.ShaderChunk.roughnessmap_fragment.replace(
      'roughnessFactor *= texelRoughness.g;',
      `roughnessFactor *= texelRoughness.g;
      float rLodFade = 1.0 - smoothstep( 0.0006, 0.006, fwidth( vRoughnessMapUv.x ) + fwidth( vRoughnessMapUv.y ) );
      float microPoreR = dermalPoreNoise( vRoughnessMapUv * ${poreScale} );
      roughnessFactor = clamp( roughnessFactor + ( microPoreR - 0.45 ) * 0.14 * rLodFade, 0.16, 0.88 );`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      skinRoughnessChunk,
    );

    // 4) Tri-band RGB dermal subsurface scattering + dual-lobe oily/moist sebum specular + vellus rim
    let sssLightsPars = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      `
      float rawNL = dot( geometryNormal, directLight.direction );
      vec3 sssWrapNL = vec3(
        saturate( ( rawNL + 0.56 ) / 1.56 ),
        saturate( ( rawNL + 0.34 ) / 1.34 ),
        saturate( ( rawNL + 0.16 ) / 1.16 )
      );
      float sssBand = smoothstep( -0.50, 0.26, rawNL ) * ( 1.0 - smoothstep( 0.04, 0.66, rawNL ) );
      float viewBack = pow( saturate( dot( -directLight.direction, geometryViewDir ) * 0.5 + 0.5 ), 2.4 );
      float rimView = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.2 );
      vec3 sssTint = vec3( 0.98, 0.33, 0.20 );
      vec3 sssGlow = directLight.color * sssTint * ( sssBand * 0.32 + viewBack * rimView * 0.24 ) * material.diffuseColor;
      vec3 dermalDirect = irradiance * 0.68 + sssWrapNL * directLight.color * 0.32;
      reflectedLight.directDiffuse += dermalDirect * diffuseBRDF * ( 1.0 - F ) + sssGlow;

      float sebumMask = smoothstep( 0.56, 0.24, material.roughness );
      float nhSebum = saturate( dot( geometryNormal, halfDir ) );
      float sebumExp = mix( 26.0, 110.0, sebumMask );
      float sebumNorm = ( sebumExp + 8.0 ) / 25.13274;
      float sebumSpec = pow( nhSebum, sebumExp ) * sebumNorm * saturate( rawNL * 2.5 + 0.15 );
      reflectedLight.directSpecular += directLight.color * sebumSpec * sebumMask * ( 0.095 * F + 0.025 );
      `,
    );
    sssLightsPars = sssLightsPars.replace(
      'reflectedLight.indirectDiffuse += diffuse;',
      `
      float vellusRim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.2 );
      vec3 warmDermalBounce = diffuse * vec3( 1.06, 0.94, 0.88 )
        + irradiance * material.diffuseColor * ( vec3( 0.055, 0.018, 0.012 ) + vec3( 0.06, 0.04, 0.03 ) * vellusRim );
      reflectedLight.indirectDiffuse += warmDermalBounce;
      `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_physical_pars_fragment>',
      sssLightsPars,
    );
  };
}

const npcSkinMatPool = new Map<number, THREE.MeshPhysicalMaterial>();
const npcHeadFaceMatPool = new Map<string, THREE.MeshPhysicalMaterial>();
const npcEyeMatPool = new Map<string, THREE.MeshPhysicalMaterial>();
const npcNailMatPool = new Map<number, THREE.MeshPhysicalMaterial>();
const npcHairMatPool = new Map<number, THREE.MeshPhysicalMaterial>();
const npcBeardMatPool = new Map<number, THREE.MeshPhysicalMaterial>();
const sharedEyelashMat = new THREE.MeshPhysicalMaterial({
  color: 0x120c0a,
  roughness: 0.42,
  metalness: 0.0,
  sheen: 0.35,
  sheenRoughness: 0.5,
  side: THREE.DoubleSide,
});
const sharedWetEyeMat = new THREE.MeshPhysicalMaterial({
  color: 0xc9736b,
  roughness: 0.04,
  metalness: 0.0,
  ior: 1.38,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  envMapIntensity: 2.2,
});
const sharedBeltMat = new THREE.MeshPhysicalMaterial({
  color: 0x161418,
  roughness: 0.36,
  metalness: 0.22,
  clearcoat: 0.2,
  clearcoatRoughness: 0.4,
});
const sharedSunglassesLensMat = new THREE.MeshPhysicalMaterial({
  color: 0x090d16,
  metalness: 0.48,
  roughness: 0.04,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  transparent: true,
  opacity: 0.9,
  envMapIntensity: 2.4,
});

function getSharedSkinMat(skinBase: number, textures?: CityTextures): THREE.MeshPhysicalMaterial {
  let mat = npcSkinMatPool.get(skinBase);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: skinBase,
      map: textures?.skinDetailMap ?? null,
      normalMap: textures?.skinNormal ?? null,
      normalScale: new THREE.Vector2(0.58, 0.58),
      roughnessMap: textures?.skinRoughness ?? null,
      roughness: 1.0,
      metalness: 0.0,
      ior: 1.42,
      specularIntensity: 0.66,
      sheen: 0.34,
      sheenRoughness: 0.66,
      sheenColor: new THREE.Color(skinBase).lerp(new THREE.Color(0xffd2be), 0.55),
    });
    applySkinSSSShader(mat, false);
    npcSkinMatPool.set(skinBase, mat);
  }
  return mat;
}

function getSharedHeadFaceMat(
  skinIndex: number,
  skinBase: number,
  faceTex?: THREE.Texture,
  textures?: CityTextures,
): THREE.MeshPhysicalMaterial {
  const key = `${skinIndex}_${faceTex ? 'tex' : 'solid'}`;
  let mat = npcHeadFaceMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: faceTex ? 0xffffff : skinBase,
      map: faceTex,
      normalMap: textures?.faceNormal ?? textures?.skinNormal ?? null,
      normalScale: new THREE.Vector2(0.84, 0.84),
      roughnessMap: textures?.faceRoughness ?? textures?.skinRoughness ?? null,
      roughness: 1.0,
      metalness: 0.0,
      ior: 1.44,
      specularIntensity: 0.84,
      clearcoat: 0.16,
      clearcoatRoughness: 0.3,
      sheen: 0.3,
      sheenRoughness: 0.66,
      sheenColor: new THREE.Color(skinBase).lerp(new THREE.Color(0xffd4c2), 0.5),
    });
    applySkinSSSShader(mat, true);
    npcHeadFaceMatPool.set(key, mat);
  }
  return mat;
}

function getSharedEyeMat(skinIndex: number, textures?: CityTextures): THREE.MeshPhysicalMaterial {
  const eyeTex =
    textures?.charEyes && textures.charEyes.length > 0
      ? textures.charEyes[skinIndex % textures.charEyes.length]
      : undefined;
  const key = `${skinIndex}_${eyeTex ? 'tex' : 'solid'}`;
  let mat = npcEyeMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: eyeTex ? 0xffffff : 0xdfe4ea,
      map: eyeTex ?? null,
      roughness: 0.14,
      metalness: 0.0,
      ior: 1.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      specularIntensity: 1.0,
      envMapIntensity: 2.6,
    });
    npcEyeMatPool.set(key, mat);
  }
  return mat;
}

function getSharedNailMat(skinBase: number): THREE.MeshPhysicalMaterial {
  let mat = npcNailMatPool.get(skinBase);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(skinBase).lerp(new THREE.Color(0xf4dcd6), 0.65),
      roughness: 0.26,
      metalness: 0.02,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });
    npcNailMatPool.set(skinBase, mat);
  }
  return mat;
}

function getSharedNpcHairMat(hairColor: number, textures?: CityTextures): THREE.MeshPhysicalMaterial {
  let mat = npcHairMatPool.get(hairColor);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: hairColor,
      map: textures?.hairStrand ?? null,
      normalMap: textures?.hairNormal ?? null,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: textures?.hairRoughness ?? null,
      roughness: 0.92,
      metalness: 0.05,
      sheen: 0.56,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(hairColor).lerp(new THREE.Color(0xffffff), 0.34),
      anisotropy: 0.76,
    });
    npcHairMatPool.set(hairColor, mat);
  }
  return mat;
}

export function createCharacterMesh(
  role: 'player' | 'pedestrian' | 'police' | 'gang' | 'remote',
  shirtColor: number,
  shadowTex: THREE.Texture,
  textures?: CityTextures,
): CharacterRig {
  const variant = _charVariantCounter++;
  const group = new THREE.Group();
  const isCustomizable = role === 'player' || role === 'remote';

  const skinIndex = role === 'player' ? 0 : variant % 8;
  const skinColors = [0xdea986, 0xd29872, 0x9e6948, 0xe9bca2, 0xd7a07b, 0xebc1a9, 0xc28d6c, 0x7a4f37];
  const skinBase = skinColors[skinIndex];
  const faceCount = textures?.charFaces.length ?? 0;
  const faceTex = faceCount > 0 ? textures?.charFaces[skinIndex % faceCount] : undefined;

  const skinMat = getSharedSkinMat(skinBase, textures);
  const headFaceMat = getSharedHeadFaceMat(skinIndex, skinBase, faceTex, textures);
  const nailMat = getSharedNailMat(skinBase);

  // Diverse Antalya casual & street apparel palettes
  const pedTopPalette = [0x2b6cb0, 0xd97745, 0x3b7a6c, 0xded9ce, 0x6b4f3a, 0x4b5563, 0xb83b5e, 0x5f7449];
  const pedPantPalette = [0x253042, 0x3b332c, 0x4c586b, 0x7a6a58, 0x1e222b, 0x32413b];
  const pedShoePalette = [0xe4e7ec, 0x22252d, 0x7c583c, 0x334155, 0xc94f44];

  // Frank wears a signature dark leather biker jacket with teal henley tee & dark indigo denim
  const jacketColor =
    role === 'player'
      ? 0x1b202c
      : role === 'police'
        ? 0x182e54
        : role === 'gang'
          ? 0x8a1d32
          : variant % 5 === 0
            ? shirtColor
            : pedTopPalette[variant % pedTopPalette.length];
  const pantsColor =
    role === 'police'
      ? 0x131f33
      : isCustomizable
        ? 0x222b3e
        : pedPantPalette[variant % pedPantPalette.length];

  const useLeather = role === 'player';
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: jacketColor,
    map: useLeather ? textures?.leather : textures?.fabric,
    normalMap: useLeather ? (textures?.leatherNormal ?? null) : (textures?.fabricNormal ?? null),
    normalScale: new THREE.Vector2(useLeather ? 0.78 : 0.62, useLeather ? 0.78 : 0.62),
    roughnessMap: useLeather ? (textures?.leatherRoughness ?? null) : (textures?.fabricRoughness ?? null),
    roughness: useLeather ? 0.96 : 0.98,
    metalness: useLeather ? 0.12 : 0.02,
    clearcoat: useLeather ? 0.22 : 0.0,
    clearcoatRoughness: 0.38,
    sheen: useLeather ? 0.08 : 0.5,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(jacketColor).lerp(new THREE.Color(0xffffff), 0.38),
  });
  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: pantsColor,
    map: textures?.denim,
    normalMap: textures?.denimNormal ?? null,
    normalScale: new THREE.Vector2(0.68, 0.68),
    roughnessMap: textures?.denimRoughness ?? null,
    roughness: 0.98,
    metalness: 0.02,
    sheen: 0.44,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(pantsColor).lerp(new THREE.Color(0xdbeafe), 0.32),
  });
  const shoeColorHex = isCustomizable
    ? 0x1e2028
    : role === 'police'
      ? 0x121318
      : pedShoePalette[variant % pedShoePalette.length];
  const shoeUpperMat = new THREE.MeshPhysicalMaterial({
    color: shoeColorHex,
    map: textures?.leather ?? null,
    normalMap: textures?.leatherNormal ?? null,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: textures?.leatherRoughness ?? null,
    roughness: role === 'police' ? 0.85 : 0.98,
    metalness: 0.08,
    clearcoat: role === 'police' ? 0.34 : 0.14,
    clearcoatRoughness: 0.34,
  });
  const soleWhiteMat = new THREE.MeshStandardMaterial({
    color: role === 'police' ? 0x16181e : 0xe9ecef,
    roughness: 0.76,
    metalness: 0.04,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    metalness: 0.94,
    roughness: 0.16,
  });

  // 1. Articulated Anatomical 3-Segment Legs (Hip -> Quad Thigh -> Knee -> Calf Shin -> Ankle Pivot -> Lace-Up Sneaker/Boot)
  const bareCalf = role === 'pedestrian' && variant % 4 === 3;
  const makeLeg = (offsetX: number): { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(offsetX, 0.9, 0);

    const thigh = new THREE.Mesh(charThighGeo, pantsMat);
    thigh.scale.set(1.03, 1, 1.1);
    thigh.position.y = -0.205;
    thigh.castShadow = role === 'player';
    hip.add(thigh);

    if (bareCalf) {
      const shortsHem = new THREE.Mesh(charPantCuffGeo, pantsMat);
      shortsHem.scale.set(1.18, 1.0, 1.2);
      shortsHem.position.y = -0.37;
      hip.add(shortsHem);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(charKneeCapGeo, bareCalf ? skinMat : pantsMat);
    kneeCap.scale.set(0.96, 1.0, 1.06);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(charShinGeo, bareCalf ? skinMat : pantsMat);
    shin.scale.set(0.98, 1, 1.08);
    shin.position.set(0, -0.195, -0.004);
    shin.castShadow = role === 'player';
    knee.add(shin);

    const cuff = new THREE.Mesh(charPantCuffGeo, bareCalf ? soleWhiteMat : pantsMat);
    cuff.scale.set(bareCalf ? 0.84 : 1, bareCalf ? 1.15 : 1, bareCalf ? 0.88 : 1);
    cuff.position.y = -0.365;
    knee.add(cuff);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.44, 0.01);
    knee.add(ankle);

    const ankleCap = new THREE.Mesh(charAnkleCapGeo, bareCalf ? skinMat : pantsMat);
    ankleCap.scale.set(0.95, 0.85, 1.02);
    ankleCap.position.set(0, 0.036, -0.01);
    ankle.add(ankleCap);

    // Contoured sneaker / tactical boot (outsole, rounded midsole, sculpted vamp, heel stabilizer, padded tongue & laces)
    const shoe = new THREE.Group();
    shoe.position.set(0, 0, 0.032);

    const outsole = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.135, 6, 12), darkTrimMat);
    outsole.rotation.x = Math.PI / 2;
    outsole.scale.set(0.96, 1.0, 0.28);
    outsole.position.set(0, -0.04, 0.015);

    const midsole = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.132, 6, 12), soleWhiteMat);
    midsole.rotation.x = Math.PI / 2;
    midsole.scale.set(0.95, 1.0, 0.38);
    midsole.position.set(0, -0.022, 0.015);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.105, 6, 12), shoeUpperMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(0.92, 1.0, 0.68);
    upper.position.set(0, 0.02, -0.008);

    const heelCounter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.048, 0.062, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      darkTrimMat,
    );
    heelCounter.position.set(0, 0.024, -0.052);

    const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), shoeUpperMat);
    vamp.scale.set(0.88, 0.55, 1.48);
    vamp.position.set(0, 0.01, 0.066);

    const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.023, 0.032, 4, 8), soleWhiteMat);
    tongue.rotation.x = -0.42;
    tongue.scale.set(1.15, 1.0, 0.4);
    tongue.position.set(0, 0.05, 0.032);

    shoe.add(outsole, midsole, upper, heelCounter, vamp, tongue);

    mergeStaticGroupMeshes(shoe);
    ankle.add(shoe);

    return { hip, knee, ankle };
  };

  const leftLegData = makeLeg(-0.108);
  const rightLegData = makeLeg(0.108);
  group.add(leftLegData.hip, rightLegData.hip);

  // Pelvis, Belt & Belt Loops (matched cleanly to real anatomical waist/hip width)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.146, 0.17, 20), pantsMat);
  pelvis.scale.set(1.06, 1, 0.68);
  pelvis.position.y = 0.9;
  group.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.052, 20), sharedBeltMat);
  belt.scale.set(1.06, 1, 0.7);
  belt.position.y = 0.955;
  group.add(belt);

  [-0.1, 0.1].forEach((lx) => {
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.064, 0.018), pantsMat);
    loop.position.set(lx, 0.955, 0.108);
    group.add(loop);
  });

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.046, 0.022), chromeMat);
  buckle.position.set(0, 0.955, 0.112);
  group.add(buckle);

  // 2. Articulated Anatomical Upper Body (`torsoGroup` pivoted at waist y=0.95)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.95, 0);
  group.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(charSculptedTorsoGeo, jacketMat);
  torsoMesh.position.y = 0.0;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Integrated anatomical deltoid shoulder caps flowing seamlessly into arms
  [-0.206, 0.206].forEach((sx) => {
    const sh = new THREE.Mesh(charShoulderGeo, jacketMat);
    sh.scale.set(0.92, 1.15, 0.95);
    sh.position.set(sx, 0.465, 0);
    torsoGroup.add(sh);
  });

  if (isCustomizable || (role === 'pedestrian' && variant % 4 !== 1)) {
    [-0.068, 0.068].forEach((cx) => {
      const clav = new THREE.Mesh(charClavicleGeo, skinMat);
      clav.rotation.z = cx > 0 ? Math.PI / 2 - 0.14 : -Math.PI / 2 + 0.14;
      clav.rotation.y = cx > 0 ? 0.2 : -0.2;
      clav.position.set(cx, 0.545, 0.048);
      torsoGroup.add(clav);
    });
  }

  let playerTeeMat: THREE.MeshPhysicalMaterial | undefined;

  if (isCustomizable) {
    // Frank & Online Players: open tailored biker jacket panels + inner tee + buttons + silver chain
    playerTeeMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5c6,
      map: textures?.fabric,
      normalMap: textures?.fabricNormal ?? null,
      normalScale: new THREE.Vector2(0.56, 0.56),
      roughnessMap: textures?.fabricRoughness ?? null,
      roughness: 0.98,
      sheen: 0.5,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0x9be7f5),
    });
    const innerTee = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.52, 20), playerTeeMat);
    innerTee.scale.set(0.96, 1, 0.54);
    innerTee.position.set(0, 0.27, 0.072);
    torsoGroup.add(innerTee);

    [0.42, 0.47].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 8), chromeMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, by, 0.123);
      torsoGroup.add(btn);
    });
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0045, 6, 14), chromeMat);
    chain.rotation.x = Math.PI / 2 - 0.36;
    chain.position.set(0, 0.51, 0.042);
    torsoGroup.add(chain);

    [-0.065, 0.065].forEach((lx) => {
      const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.43, 4, 8), jacketMat);
      lapel.scale.set(1.15, 1, 0.42);
      lapel.position.set(lx, 0.285, 0.114);
      lapel.rotation.y = lx > 0 ? -0.22 : 0.22;
      torsoGroup.add(lapel);

      const zipStrip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.44, 0.01), chromeMat);
      zipStrip.position.set(lx * 0.66, 0.265, 0.126);
      torsoGroup.add(zipStrip);

      const chestZip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.009, 0.01), chromeMat);
      chestZip.position.set(lx * 1.65, 0.39, 0.118);
      chestZip.rotation.z = lx > 0 ? -0.18 : 0.18;
      torsoGroup.add(chestZip);
    });

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.078, 0.018, 10, 18, Math.PI * 1.45),
      jacketMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = Math.PI * 0.28;
    collar.position.set(0, 0.545, 0.004);
    torsoGroup.add(collar);
  } else if (role === 'police') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.016, 8, 16, Math.PI * 1.6), jacketMat);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = Math.PI * 0.2;
    collar.position.set(0, 0.55, 0.004);
    torsoGroup.add(collar);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.012), darkTrimMat);
    tie.position.set(0, 0.37, 0.122);
    torsoGroup.add(tie);

    const polisReflectiveMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.35,
    });
    const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.182, 0.028, 22), polisReflectiveMat);
    chestStripe.scale.set(1.02, 1, 0.62);
    chestStripe.position.set(0, 0.3, 0);
    torsoGroup.add(chestStripe);

    [-0.085, 0.085].forEach((px) => {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.1, 0.018), jacketMat);
      pocket.position.set(px, 0.385, 0.118);
      torsoGroup.add(pocket);

      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.024, 0.022), jacketMat);
      flap.position.set(px, 0.425, 0.12);
      torsoGroup.add(flap);
    });

    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.016, 6), goldMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.095, 0.415, 0.13);
    torsoGroup.add(badge);

    const radioMic = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.048, 0.022), darkTrimMat);
    radioMic.position.set(-0.145, 0.48, 0.088);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.075, 6), darkTrimMat);
    antenna.position.set(-0.155, 0.53, 0.088);
    torsoGroup.add(radioMic, antenna);

    const policeTrimMat = new THREE.MeshStandardMaterial({ color: 0xe5e9f0, roughness: 0.4, metalness: 0.22 });
    [-0.175, 0.175].forEach((ex) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.016, 0.046), policeTrimMat);
      ep.position.set(ex, 0.52, 0);
      torsoGroup.add(ep);
    });

    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.15, 0.085), darkTrimMat);
    holster.position.set(0.185, -0.02, 0.015);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.068, 0.052), darkTrimMat);
    pouch.position.set(-0.17, 0.03, 0.048);
    torsoGroup.add(holster, pouch);
  } else if (role === 'gang') {
    const hoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.032, 10, 16), jacketMat);
    hoodFold.rotation.x = Math.PI / 2 + 0.18;
    hoodFold.position.set(0, 0.525, -0.024);
    torsoGroup.add(hoodFold);

    const kangaroo = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.115, 4, 8), jacketMat);
    kangaroo.rotation.z = Math.PI / 2;
    kangaroo.scale.set(1, 1, 0.36);
    kangaroo.position.set(0, 0.13, 0.102);
    torsoGroup.add(kangaroo);

    [-0.028, 0.028].forEach((dx) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.16, 6), soleWhiteMat);
      cord.position.set(dx, 0.44, 0.115);
      torsoGroup.add(cord);
    });

    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.01, 8, 18), goldMat);
    chain.rotation.x = Math.PI / 2 - 0.32;
    chain.position.set(0, 0.47, 0.065);
    torsoGroup.add(chain);
  } else {
    const pedStyle = variant % 4;
    if (pedStyle === 2) {
      const teeMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.78 });
      const innerTee = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.52, 16), teeMat);
      innerTee.scale.set(0.95, 1, 0.54);
      innerTee.position.set(0, 0.27, 0.07);
      torsoGroup.add(innerTee);

      [-0.062, 0.062].forEach((lx) => {
        const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.43, 4, 8), jacketMat);
        lapel.scale.set(1.12, 1, 0.4);
        lapel.position.set(lx, 0.285, 0.112);
        torsoGroup.add(lapel);
      });
    } else if (pedStyle === 1) {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.028, 8, 14), jacketMat);
      hood.rotation.x = Math.PI / 2 + 0.18;
      hood.position.set(0, 0.525, -0.022);
      torsoGroup.add(hood);
    } else {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 8, 16), jacketMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.545, 0.008);
      torsoGroup.add(collar);

      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.01), darkTrimMat);
      placket.position.set(0, 0.35, 0.118);
      torsoGroup.add(placket);
    }

    if (variant % 3 === 0) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.011, 6, 20), darkTrimMat);
      strap.scale.set(0.96, 1.32, 0.55);
      strap.rotation.z = 0.56;
      strap.position.set(0, 0.29, 0.008);
      const pouchBag = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.12, 0.056), darkTrimMat);
      pouchBag.position.set(0.16, 0.1, 0.066);
      pouchBag.rotation.y = 0.4;
      torsoGroup.add(strap, pouchBag);
    } else if (variant % 5 === 2) {
      const packMat = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.72 });
      const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.095), packMat);
      backpack.position.set(0, 0.3, -0.142);
      const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.13, 0.038), darkTrimMat);
      packPocket.position.set(0, 0.22, -0.195);
      torsoGroup.add(backpack, packPocket);
    }
  }

  // 3. Articulated Anatomical 3-Segment Arms (real ~43cm shoulder breadth)
  const makeArm = (
    offsetX: number,
    bareForearm: boolean,
    isLeft: boolean,
  ): { shoulder: THREE.Group; elbow: THREE.Group; hand: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(offsetX, 0.465, 0);

    const upperArm = new THREE.Mesh(charUpperArmGeo, jacketMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = role === 'player';
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(charElbowCapGeo, bareForearm ? skinMat : jacketMat);
    elbow.add(elbowCap);

    if (bareForearm) {
      const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.009, 6, 12), jacketMat);
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.y = 0.01;
      elbow.add(sleeveCuff);
    }

    const foreArm = new THREE.Mesh(charForeArmGeo, bareForearm ? skinMat : jacketMat);
    foreArm.position.y = -0.125;
    foreArm.castShadow = role === 'player';
    elbow.add(foreArm);

    const wristCap = new THREE.Mesh(charWristCapGeo, skinMat);
    wristCap.scale.set(1.0, 0.85, 0.78);
    wristCap.position.set(0, -0.242, 0.004);
    elbow.add(wristCap);

    if ((isCustomizable || (role === 'pedestrian' && variant % 2 === 1)) && isLeft) {
      const watchBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.018, 14),
        isCustomizable ? chromeMat : darkTrimMat,
      );
      watchBand.scale.set(1, 1, 0.82);
      watchBand.position.y = -0.215;
      const watchFace = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.009, 12), darkTrimMat);
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(-0.034, -0.215, 0);
      elbow.add(watchBand, watchFace);
    }

    // Sculpted anatomical hand (flattened palm + 4 slender curled fingers + thumb + flush nails)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.258, 0.006);

    const palm = new THREE.Mesh(charPalmGeo, skinMat);
    palm.scale.set(0.95, 1.0, 0.56);
    handGroup.add(palm);

    [-0.015, -0.005, 0.005, 0.015].forEach((fz, fIdx) => {
      const finger = new THREE.Mesh(charFingerGeo, skinMat);
      const lenScale = fIdx === 1 || fIdx === 2 ? 1.06 : fIdx === 0 ? 0.96 : 0.8;
      finger.scale.set(1, lenScale, 1);
      finger.position.set(isLeft ? -0.003 : 0.003, -0.039, fz * 0.92);
      finger.rotation.x = 0.16;
      finger.rotation.z = isLeft ? -0.18 : 0.18;
      handGroup.add(finger);

      const nail = new THREE.Mesh(charNailGeo, nailMat);
      nail.position.set(isLeft ? -0.009 : 0.009, -0.052 * lenScale, fz * 0.92 + 0.003);
      nail.rotation.x = 0.16;
      nail.rotation.z = isLeft ? -0.18 : 0.18;
      handGroup.add(nail);
    });

    const thumb = new THREE.Mesh(charThumbGeo, skinMat);
    thumb.position.set(isLeft ? 0.02 : -0.02, -0.012, 0.026);
    thumb.rotation.x = 0.55;
    thumb.rotation.z = isLeft ? 0.35 : -0.35;
    handGroup.add(thumb);
    mergeStaticGroupMeshes(handGroup);
    elbow.add(handGroup);

    return { shoulder, elbow, hand: handGroup };
  };

  const bareNPCForearm =
    (role === 'pedestrian' && (variant % 4 === 0 || variant % 4 === 3)) ||
    (role === 'police' && variant % 2 === 0);
  const leftArmData = makeArm(-0.232, bareNPCForearm, true);
  const rightArmData = makeArm(0.232, bareNPCForearm, false);
  torsoGroup.add(leftArmData.shoulder, rightArmData.shoulder);

  // Composite Firearm Models (Pistol, SMG, Shotgun, Rifle) attached to right forearm hand
  const gunSteelMat = new THREE.MeshStandardMaterial({ color: 0x262a34, metalness: 0.88, roughness: 0.24 });
  const gunPolymerMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.78, metalness: 0.12 });
  const gunWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.72, metalness: 0.05 });
  const knifeBladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.14 });

  const buildWeaponModel = (kind: EquippableWeaponId): THREE.Group => {
    const fg = new THREE.Group();
    if (kind === 'knife') {
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.09, 4, 8), gunPolymerMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(0, 0.0, 0.0);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.028, 0.016), chromeMat);
      guard.position.set(0, 0.0, 0.06);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.034, 0.2), knifeBladeMat);
      blade.position.set(0, 0.004, 0.165);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 4), knifeBladeMat);
      tip.rotation.x = Math.PI / 2;
      tip.scale.set(0.32, 1, 1);
      tip.position.set(0, 0.004, 0.295);
      fg.add(handle, guard, blade, tip);
    } else if (kind === 'pistol') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.28), gunSteelMat);
      slide.position.set(0, 0.02, 0.12);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), chromeMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.022, 0.2);
      const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 4, 8), gunPolymerMat);
      grip.rotation.x = 0.22;
      grip.position.set(0, -0.05, 0.02);
      fg.add(slide, barrel, grip);
    } else if (kind === 'smg') {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.36), gunSteelMat);
      receiver.position.set(0, 0.02, 0.14);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), darkTrimMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.022, 0.36);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.055), gunPolymerMat);
      mag.rotation.x = -0.15;
      mag.position.set(0, -0.09, 0.18);
      const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.08, 4, 8), gunPolymerMat);
      grip.rotation.x = 0.2;
      grip.position.set(0, -0.05, 0.02);
      fg.add(receiver, barrel, mag, grip);
    } else if (kind === 'shotgun') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.28), gunWoodMat);
      stock.position.set(0, -0.01, -0.08);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.28), gunSteelMat);
      receiver.position.set(0, 0.02, 0.14);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.56, 10), gunSteelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.036, 0.44);
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.22, 10), gunWoodMat);
      pump.rotation.x = Math.PI / 2;
      pump.position.set(0, -0.005, 0.4);
      fg.add(stock, receiver, barrel, pump);
    } else {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.24), gunPolymerMat);
      stock.position.set(0, 0.0, -0.09);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.38), gunSteelMat);
      receiver.position.set(0, 0.02, 0.16);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 10), darkTrimMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.024, 0.48);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 10), gunPolymerMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.085, 0.16);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.2, 0.065), gunPolymerMat);
      mag.rotation.x = -0.22;
      mag.position.set(0, -0.1, 0.22);
      fg.add(stock, receiver, barrel, scope, mag);
    }
    return fg;
  };

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.26, 0.08);
  const weaponMeshes: Record<EquippableWeaponId, THREE.Group> = {
    knife: buildWeaponModel('knife'),
    pistol: buildWeaponModel('pistol'),
    smg: buildWeaponModel('smg'),
    shotgun: buildWeaponModel('shotgun'),
    rifle: buildWeaponModel('rifle'),
  };
  (Object.keys(weaponMeshes) as EquippableWeaponId[]).forEach((k) => {
    weaponMeshes[k].visible = k === 'pistol';
    weaponGroup.add(weaponMeshes[k]);
  });
  weaponGroup.visible = role === 'player' || role === 'police' || role === 'gang' || role === 'remote';
  rightArmData.elbow.add(weaponGroup);

  // 4. Real-Proportioned Sculpted Human Head, Wet 3D Eyes, Eyelids, Eyelashes, Eyebrows & Multi-Lock Hair
  const neck = new THREE.Mesh(charNeckGeo, skinMat);
  neck.position.set(0, 0.618, -0.003);
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.748, 0.01);
  headGroup.scale.set(1.22, 1.12, 1.14);

  const cranium = new THREE.Mesh(charHeadGeo, headFaceMat);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Real 3D Eyeballs (23.6mm, 57mm IPD) + Wet Tear Caruncle + Tear Meniscus + Sculpted Eyelids + Eyelashes
  const eyeMat = getSharedEyeMat(skinIndex, textures);
  const playerEyelids: THREE.Mesh[] = [];
  [-0.0285, 0.0285].forEach((ex) => {
    const canthusTilt = ex < 0 ? -0.07 : 0.07;
    const eyeball = new THREE.Mesh(charEyeballGeo, eyeMat);
    eyeball.position.set(ex, 0.012, 0.0835);
    eyeball.rotation.y = ex < 0 ? 0.018 : -0.018;

    const upperLid = new THREE.Mesh(charUpperLidGeo, skinMat);
    upperLid.position.set(ex, 0.012, 0.0835);
    upperLid.rotation.z = canthusTilt;
    if (isCustomizable) playerEyelids.push(upperLid);

    const lowerLid = new THREE.Mesh(charLowerLidGeo, skinMat);
    lowerLid.position.set(ex, 0.012, 0.0835);
    lowerLid.rotation.z = canthusTilt;

    const tearMeniscus = new THREE.Mesh(charTearMeniscusGeo, sharedWetEyeMat);
    tearMeniscus.position.set(ex, 0.012, 0.0835);
    tearMeniscus.rotation.z = canthusTilt;

    const caruncle = new THREE.Mesh(charCaruncleGeo, sharedWetEyeMat);
    caruncle.position.set(ex + (ex < 0 ? 0.0086 : -0.0086), 0.0108, 0.0912);

    const lashes = new THREE.Mesh(charEyelashGeo, sharedEyelashMat);
    lashes.position.set(ex, 0.012, 0.0835);
    lashes.rotation.z = canthusTilt;
    if (isCustomizable) playerEyelids.push(lashes);

    headGroup.add(eyeball, upperLid, lowerLid, tearMeniscus, caruncle, lashes);
  });

  // Anatomically proportioned sculpted ears with helix rim
  [-0.086, 0.086].forEach((ex) => {
    const ear = new THREE.Mesh(charEarShellGeo, skinMat);
    ear.scale.set(0.4, 1.05, 0.72);
    ear.rotation.y = ex < 0 ? 0.18 : -0.18;
    ear.rotation.x = -0.12;
    ear.position.set(ex, -0.004, -0.006);
    const helix = new THREE.Mesh(charEarHelixGeo, skinMat);
    helix.rotation.y = (ex < 0 ? Math.PI / 2 : -Math.PI / 2) + (ex < 0 ? 0.18 : -0.18);
    helix.position.set(ex * 1.025, -0.002, -0.006);
    headGroup.add(ear, helix);
  });

  let playerHairMat: THREE.MeshPhysicalMaterial | undefined;
  let playerBeardMat: THREE.MeshPhysicalMaterial | undefined;
  let playerHairStyleGroups: Record<HairStyleId, THREE.Group> | undefined;
  let playerBeardStyleGroups: Record<BeardStyleId, THREE.Group> | undefined;
  let playerSunglassesGroup: THREE.Group | undefined;

  if (role === 'police') {
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.094, 0.072, 20), jacketMat);
    capCrown.scale.set(0.95, 1, 1.15);
    capCrown.position.set(0, 0.095, -0.006);
    const capBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.096, 0.096, 0.02, 20),
      new THREE.MeshStandardMaterial({ color: 0xe5e9f0, roughness: 0.42, metalness: 0.2 }),
    );
    capBand.scale.set(0.95, 1, 1.15);
    capBand.position.set(0, 0.064, -0.004);
    const capEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 8), goldMat);
    capEmblem.rotation.x = Math.PI / 2;
    capEmblem.position.set(0, 0.096, 0.104);
    const capVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.108, 0.108, 0.015, 18, 1, false, -0.85, 1.7),
      soleWhiteMat,
    );
    capVisor.rotation.x = 0.14;
    capVisor.position.set(0, 0.056, 0.045);
    headGroup.add(capCrown, capBand, capEmblem, capVisor);

    const policeHairMat = getSharedNpcHairMat(0x1a1412, textures);
    headGroup.add(
      new THREE.Mesh(charHairGeoMap.buzz, policeHairMat),
      new THREE.Mesh(charBrowLeftGeo, policeHairMat),
      new THREE.Mesh(charBrowRightGeo, policeHairMat),
    );
  } else if (isCustomizable) {
    playerHairMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1412,
      map: textures?.hairStrand ?? null,
      normalMap: textures?.hairNormal ?? null,
      normalScale: new THREE.Vector2(0.68, 0.68),
      roughnessMap: textures?.hairRoughness ?? null,
      roughness: 0.92,
      metalness: 0.04,
      sheen: 0.6,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xd8d2c8),
      anisotropy: 0.78,
    });
    playerBeardMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1412,
      map: textures?.hairStrand ?? null,
      normalMap: textures?.hairNormal ?? null,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: textures?.hairRoughness ?? null,
      roughness: 0.96,
      sheen: 0.36,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color(0x887f78),
    });

    const pompadourG = new THREE.Group();
    pompadourG.add(new THREE.Mesh(charHairGeoMap.pompadour, playerHairMat));

    const buzzG = new THREE.Group();
    buzzG.add(new THREE.Mesh(charHairGeoMap.buzz, playerHairMat));

    const fadeG = new THREE.Group();
    fadeG.add(new THREE.Mesh(charHairGeoMap.fade, playerHairMat));

    const slickG = new THREE.Group();
    slickG.add(new THREE.Mesh(charHairGeoMap.slick, playerHairMat));

    const afroG = new THREE.Group();
    afroG.add(new THREE.Mesh(charHairGeoMap.afro, playerHairMat));

    const baldG = new THREE.Group();

    playerHairStyleGroups = {
      pompadour: pompadourG,
      buzz: buzzG,
      fade: fadeG,
      slick: slickG,
      afro: afroG,
      bald: baldG,
    };
    (Object.keys(playerHairStyleGroups) as HairStyleId[]).forEach((hs) => {
      playerHairStyleGroups![hs].visible = hs === 'pompadour';
      headGroup.add(playerHairStyleGroups![hs]);
    });

    headGroup.add(
      new THREE.Mesh(charBrowLeftGeo, playerHairMat),
      new THREE.Mesh(charBrowRightGeo, playerHairMat),
    );

    // Vertex-contoured jaw-hugging beard shells (zero floating donuts or balls)
    const stubbleG = new THREE.Group();
    stubbleG.add(new THREE.Mesh(charBeardGeoMap.stubble, playerBeardMat));

    const cleanG = new THREE.Group();

    const goateeG = new THREE.Group();
    goateeG.add(new THREE.Mesh(charBeardGeoMap.goatee, playerBeardMat));

    const fullBeardG = new THREE.Group();
    fullBeardG.add(new THREE.Mesh(charBeardGeoMap.full, playerBeardMat));

    playerBeardStyleGroups = {
      stubble: stubbleG,
      clean: cleanG,
      goatee: goateeG,
      full: fullBeardG,
    };
    (Object.keys(playerBeardStyleGroups) as BeardStyleId[]).forEach((bs) => {
      playerBeardStyleGroups![bs].visible = bs === 'stubble';
      headGroup.add(playerBeardStyleGroups![bs]);
    });
  } else {
    const hairPalette = [0x1c1513, 0x3b261c, 0x61442c, 0x18181b, 0x4e3524];
    const hairColor = hairPalette[variant % hairPalette.length];
    const hairMat = getSharedNpcHairMat(hairColor, textures);

    const npcHairKind: SculptedHairKind =
      variant % 4 === 0 ? 'wavy' : variant % 4 === 2 ? 'parted' : variant % 4 === 3 ? 'crop' : 'buzz';
    headGroup.add(
      new THREE.Mesh(charHairGeoMap[npcHairKind], hairMat),
      new THREE.Mesh(charBrowLeftGeo, hairMat),
      new THREE.Mesh(charBrowRightGeo, hairMat),
    );

    if (role === 'gang' || variant % 5 === 1) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), jacketMat);
      cap.scale.set(0.95, 1.05, 1.15);
      cap.position.set(0, 0.025, -0.004);
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.013, 14, 1, false, -0.8, 1.6),
        darkTrimMat,
      );
      brim.position.set(0, 0.048, role === 'gang' ? -0.036 : 0.042);
      if (role === 'gang') brim.rotation.y = Math.PI;
      headGroup.add(cap, brim);
    }

    if (variant % 3 === 1) {
      let npcBeardMat = npcBeardMatPool.get(hairColor);
      if (!npcBeardMat) {
        npcBeardMat = new THREE.MeshPhysicalMaterial({
          color: hairColor,
          map: textures?.hairStrand ?? null,
          normalMap: textures?.hairNormal ?? null,
          normalScale: new THREE.Vector2(0.5, 0.5),
          roughness: 0.64,
          sheen: 0.34,
          sheenRoughness: 0.6,
          sheenColor: new THREE.Color(hairColor).lerp(new THREE.Color(0xffffff), 0.25),
        });
        npcBeardMatPool.set(hairColor, npcBeardMat);
      }
      const npcBeardKind = variant % 6 === 1 ? 'full' : 'stubble';
      headGroup.add(new THREE.Mesh(charBeardGeoMap[npcBeardKind], npcBeardMat));
    }
  }

  // Sleek Tinted Aviator Sunglasses fitted cleanly to real 57mm IPD & slim temple arms
  if (isCustomizable || (role === 'police' && variant % 3 === 0) || (role === 'gang' && variant % 3 === 0) || variant % 8 === 0) {
    const sgGroup = new THREE.Group();
    const frameMat = isCustomizable ? chromeMat : darkTrimMat;
    [-0.031, 0.031].forEach((lx) => {
      const sign = lx > 0 ? 1 : -1;
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.019, 0.005, 14),
        sharedSunglassesLensMat,
      );
      lens.rotation.x = Math.PI / 2;
      lens.scale.set(1.16, 1, 0.86);
      lens.position.set(lx, 0.012, 0.106);
      sgGroup.add(lens);

      const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.0045, 0.102), frameMat);
      templeArm.position.set(sign * 0.074, 0.016, 0.052);
      templeArm.rotation.y = sign * -0.14;
      sgGroup.add(templeArm);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.0045, 0.006), frameMat);
    bridge.position.set(0, 0.019, 0.109);
    sgGroup.add(bridge);
    headGroup.add(sgGroup);
    if (isCustomizable) {
      playerSunglassesGroup = sgGroup;
    }
  }

  if (!isCustomizable) {
    mergeStaticGroupMeshes(headGroup);
    mergeStaticGroupMeshes(torsoGroup, new Set<THREE.Object3D>([torsoMesh]));
  }

  torsoGroup.add(headGroup);

  // Subtle natural height & build variation across Antalya pedestrians (feet remain planted at y=0)
  if (role === 'pedestrian') {
    const wScale = 0.94 + ((variant * 7) % 13) * 0.01;
    const hScale = 0.95 + ((variant * 5) % 11) * 0.01;
    group.scale.set(wScale, hScale, wScale);
  }

  // 5. Contact Shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.015;
  group.add(shadow);

  const customization: PlayerCustomizationRefs | undefined =
    isCustomizable &&
    playerTeeMat &&
    playerHairMat &&
    playerBeardMat &&
    playerSunglassesGroup &&
    playerHairStyleGroups &&
    playerBeardStyleGroups
      ? {
          jacketMat,
          teeMat: playerTeeMat,
          pantsMat,
          shoeUpperMat,
          soleMat: soleWhiteMat,
          hairMat: playerHairMat,
          beardMat: playerBeardMat,
          sunglassesGroup: playerSunglassesGroup,
          hairStyleGroups: playerHairStyleGroups,
          beardStyleGroups: playerBeardStyleGroups,
        }
      : undefined;

  return {
    group,
    torsoGroup,
    leftLeg: leftLegData.hip,
    rightLeg: rightLegData.hip,
    leftKnee: leftLegData.knee,
    rightKnee: rightLegData.knee,
    leftAnkle: leftLegData.ankle,
    rightAnkle: rightLegData.ankle,
    leftArm: leftArmData.shoulder,
    rightArm: rightArmData.shoulder,
    leftElbow: leftArmData.elbow,
    rightElbow: rightArmData.elbow,
    leftHand: leftArmData.hand,
    rightHand: rightArmData.hand,
    headGroup,
    eyelids: isCustomizable ? playerEyelids : undefined,
    weaponGroup,
    weaponMeshes,
    torsoMesh,
    shadowMesh: shadow,
    customization,
  };
}

export function applyPlayerAppearance(
  rig: CharacterRig,
  appearance: PlayerAppearance,
  textures?: CityTextures,
): void {
  const c = rig.customization;
  if (!c) return;

  const outfit = OUTFIT_SPECS[appearance.outfit];
  c.jacketMat.color.setHex(outfit.jacketColor);
  c.jacketMat.map = outfit.leather ? (textures?.leather ?? null) : (textures?.fabric ?? null);
  c.jacketMat.normalMap = outfit.leather ? (textures?.leatherNormal ?? null) : (textures?.fabricNormal ?? null);
  c.jacketMat.normalScale.set(outfit.leather ? 0.78 : 0.62, outfit.leather ? 0.78 : 0.62);
  c.jacketMat.roughnessMap = outfit.leather ? (textures?.leatherRoughness ?? null) : (textures?.fabricRoughness ?? null);
  c.jacketMat.roughness = outfit.leather ? 0.96 : 0.98;
  c.jacketMat.metalness = outfit.leather ? 0.12 : 0.02;
  c.jacketMat.clearcoat = outfit.leather ? 0.22 : 0.0;
  c.jacketMat.sheen = outfit.leather ? 0.08 : 0.5;
  c.jacketMat.sheenColor.setHex(outfit.jacketColor).lerp(new THREE.Color(0xffffff), 0.38);
  c.jacketMat.needsUpdate = true;

  c.teeMat.color.setHex(outfit.teeColor);
  c.teeMat.sheenColor.setHex(outfit.teeColor).lerp(new THREE.Color(0xffffff), 0.4);
  c.pantsMat.color.setHex(outfit.pantsColor);
  c.pantsMat.sheenColor.setHex(outfit.pantsColor).lerp(new THREE.Color(0xdbeafe), 0.32);
  c.shoeUpperMat.color.setHex(outfit.shoeColor);
  c.soleMat.color.setHex(outfit.soleColor);

  c.sunglassesGroup.visible = appearance.sunglasses;

  const hairHex = HAIR_COLOR_SPECS[appearance.hairColor].hex;
  c.hairMat.color.setHex(hairHex);
  c.hairMat.sheenColor.setHex(hairHex).lerp(new THREE.Color(0xffffff), 0.32);
  c.beardMat.color.setHex(hairHex);
  c.beardMat.sheenColor.setHex(hairHex).lerp(new THREE.Color(0xffffff), 0.25);
  if (appearance.hairColor === 'neon') {
    c.hairMat.emissive.setHex(0x00a896);
    c.hairMat.emissiveIntensity = 0.28;
  } else {
    c.hairMat.emissive.setHex(0x000000);
    c.hairMat.emissiveIntensity = 0;
  }

  (Object.keys(c.hairStyleGroups) as HairStyleId[]).forEach((hs) => {
    c.hairStyleGroups[hs].visible = hs === appearance.hairStyle;
  });
  (Object.keys(c.beardStyleGroups) as BeardStyleId[]).forEach((bs) => {
    c.beardStyleGroups[bs].visible = bs === appearance.beardStyle;
  });
}

export function createDroppedWeaponMesh(weaponId: EquippableWeaponId, accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x262a34, metalness: 0.88, roughness: 0.24 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.78 });

  if (weaponId === 'knife') {
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.14 });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.2), polymer);
    handle.position.set(0, 0.36, -0.12);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.03), chromeMat);
    guard.position.set(0, 0.36, -0.01);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.36), bladeMat);
    blade.position.set(0, 0.36, 0.18);
    g.add(handle, guard, blade);
  } else {
    const bodyLen = weaponId === 'pistol' ? 0.34 : weaponId === 'smg' ? 0.54 : 0.78;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, bodyLen), steel);
    body.position.y = 0.36;
    body.rotation.z = 0.2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, bodyLen * 0.65, 8), polymer);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.38, bodyLen * 0.45);
    g.add(body, barrel);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.66, 20),
    new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  return g;
}

export function createMoneyBagMesh(): THREE.Group {
  const g = new THREE.Group();

  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0x155e43,
    roughness: 0.72,
    metalness: 0.08,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.55,
    metalness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.88,
    emissive: 0x92400e,
    emissiveIntensity: 0.22,
  });
  const cashMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.5,
    emissive: 0x10b981,
    emissiveIntensity: 0.3,
  });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  // Main rounded duffel hull
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.72, 8, 16), canvasMat);
  body.rotation.z = Math.PI / 2;
  body.scale.set(0.88, 1, 0.96);
  body.position.y = 0.28;
  body.castShadow = true;
  g.add(body);

  // Reinforcing black harness straps + gold buckles
  [-0.28, 0.28].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.024, 6, 18), strapMat);
    strap.rotation.y = Math.PI / 2;
    strap.scale.set(0.97, 0.88, 1);
    strap.position.set(sx, 0.28, 0);
    g.add(strap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.06), goldMat);
    buckle.position.set(sx, 0.34, 0.28);
    g.add(buckle);
  });

  // Top zipper seam & dual arched carrying handles
  const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.05), goldMat);
  zipper.position.set(0, 0.56, 0);
  g.add(zipper);

  [-0.14, 0.14].forEach((hz) => {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 14, Math.PI), strapMat);
    handle.position.set(0, 0.54, hz);
    g.add(handle);
  });

  // Visible stuffed banknote stacks peeking from top seam
  [-0.16, 0, 0.16].forEach((bx, bi) => {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.11), cashMat);
    stack.position.set(bx, 0.58, (bi % 2 === 0 ? 1 : -1) * 0.02);
    stack.rotation.y = (bi - 1) * 0.18;
    const wrapper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.096, 0.116), bandMat);
    wrapper.position.copy(stack.position);
    wrapper.rotation.copy(stack.rotation);
    g.add(stack, wrapper);
  });

  return g;
}

// ============================================================================
// POLICE PURSUIT HELICOPTER (4-5 WANTED STARS)
// ============================================================================
export function createPoliceHeliMesh(): PoliceHeliRig {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x162238,
    roughness: 0.28,
    metalness: 0.6,
    clearcoat: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f9,
    roughness: 0.35,
  });

  // Sculpted aerodynamic fuselage
  const fuselage = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 14), hullMat);
  fuselage.scale.set(0.9, 0.85, 2.1);
  group.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 12), glassMat);
  canopy.scale.set(0.86, 0.72, 1.35);
  canopy.position.set(0, 0.15, 0.9);
  group.add(canopy);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.32, 16), accentMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.set(0.92, 1.5, 0.9);
  stripe.position.set(0, -0.05, 0);
  group.add(stripe);

  // Tail boom + fin
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 4.6, 12), hullMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.22, -3.9);
  group.add(tailBoom);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.8), hullMat);
  tailFin.position.set(0, 0.65, -6.0);
  group.add(tailFin);

  // Landing skids
  [-1.05, 1.05].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), darkTrimMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.25, 0.2);
    group.add(skid);

    [-0.9, 0.9].forEach((sz) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), darkTrimMat);
      strut.position.set(sx * 0.82, -0.9, sz);
      strut.rotation.z = sx > 0 ? 0.35 : -0.35;
      group.add(strut);
    });
  });

  // Main 4-blade rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.35, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.45, 10), darkTrimMat);
  mainRotor.add(mast);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.4, metalness: 0.5 });
  for (let b = 0; b < 2; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.04, 0.26), bladeMat);
    blade.position.y = 0.22;
    blade.rotation.y = (b * Math.PI) / 2;
    mainRotor.add(blade);
  }
  group.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.2, 0.72, -6.05);
  const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.45, 0.14), bladeMat);
  tailRotor.add(tBlade);
  group.add(tailRotor);

  // Strobes
  const beaconRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff2244, emissiveIntensity: 3.0 }),
  );
  beaconRed.position.set(0, 1.25, -5.95);
  group.add(beaconRed);

  const beaconBlue = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x2288ff, emissiveIntensity: 3.0 }),
  );
  beaconBlue.position.set(0, -1.1, 1.4);
  group.add(beaconBlue);

  // Volumetric Searchlight Cone (projected down toward target)
  const coneGeo = new THREE.CylinderGeometry(0.3, 9.0, 38, 22, 1, true);
  coneGeo.translate(0, -19, 0);
  const searchlightCone = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: 0xe6f6ff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  searchlightCone.position.set(0, -1.0, 1.5);
  group.add(searchlightCone);

  const spotTarget = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe6f6ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  spotTarget.rotation.x = -Math.PI / 2;

  return {
    group,
    mainRotor,
    tailRotor,
    searchlightCone,
    spotTarget,
    beaconRed,
    beaconBlue,
  };
}
