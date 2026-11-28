import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityTextures } from './textures';
import type { AABBCollider, RampCollider, VehicleType } from './types';

export interface CityData {
  group: THREE.Group;
  colliders: AABBCollider[];
  ramps: RampCollider[];
  roadCoords: number[];
  roadWidth: number;
  playableBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  payNSprayPos: THREE.Vector3;
  missionHubPos: THREE.Vector3;
  missionStartPoints: { index: number; pos: THREE.Vector3; label: string }[];
  weaponShopPos: THREE.Vector3;
  clothingShopPos: THREE.Vector3;
  barberShopPos: THREE.Vector3;
  airportPos: THREE.Vector3;
  atcRadar: THREE.Group;
  spawnPoints: {
    player: THREE.Vector3;
    deliveryTargets: THREE.Vector3[];
    gangZones: THREE.Vector3[];
    parkedCars: { x: number; z: number; rotY: number }[];
    parkedMotorcycles: { x: number; z: number; rotY: number }[];
    parkedBoats: { type: VehicleType; color: number; x: number; z: number; rotY: number }[];
  };
  minimapBuildings: { x: number; z: number; w: number; d: number; round?: boolean }[];
  mountainPeaks: { x: number; z: number; r: number }[];
  mountainTrail: [number, number][];
  waterMesh: THREE.Mesh;
  roadMaterials: THREE.MeshStandardMaterial[];
  facadeMats: THREE.MeshStandardMaterial[];
  lampBulbMat: THREE.MeshStandardMaterial;
  lampHaloMat: THREE.MeshBasicMaterial;
  lampPoolMat: THREE.MeshBasicMaterial;
  nightAccentMats: THREE.MeshStandardMaterial[];
  waterfallShaders: THREE.ShaderMaterial[];
  teleferikGondolas: { group: THREE.Group; phaseOffset: number; start: THREE.Vector3; end: THREE.Vector3 }[];
  flags: THREE.Mesh[];
  lampPositions: { x: number; z: number }[];
  airportSecurity: {
    zoneMinX: number;
    zoneMaxX: number;
    zoneMinZ: number;
    zoneMaxZ: number;
    gateZ: number;
    gateHalfWidth: number;
    guardSpawns: { x: number; z: number; rotY: number }[];
    gateBarriers: THREE.Object3D[];
  };
  trafficSignalMats: {
    evenNS: THREE.MeshStandardMaterial;
    evenEW: THREE.MeshStandardMaterial;
    oddNS: THREE.MeshStandardMaterial;
    oddEW: THREE.MeshStandardMaterial;
  };
  stopIntersections: { x: number; z: number }[];
  getSurfaceHeight: (x: number, z: number) => number;
}

export const ROAD_COORDS = [-120, -60, 0, 60, 120, 180];
export const ROAD_WIDTH = 16;

export const MOUNTAIN_TRAIL_POINTS: [number, number][] = [
  [0, -128],
  [0, -152],
  [24, -176],
  [30, -206],
  [10, -228],
  [-12, -238],
];

const CLIMBABLE_PEAKS: { x: number; z: number; h: number; sigma: number }[] = [
  // Primary climbable Mount Solaris (North)
  { x: -12, z: -238, h: 56, sigma: 50 },
  { x: -95, z: -228, h: 46, sigma: 46 },
  { x: 82, z: -232, h: 50, sigma: 48 },
  { x: 185, z: -222, h: 48, sigma: 46 },
  // Distant northern alpine backdrop
  { x: -75, z: -348, h: 118, sigma: 72 },
  { x: 45, z: -360, h: 132, sigma: 76 },
  { x: 180, z: -338, h: 112, sigma: 70 },
  // Eastern Canyon Ridge (pushed east past x=290 for expanded 5x5 city & Stadium)
  { x: 296, z: -30, h: 56, sigma: 50 },
  { x: 302, z: 95, h: 52, sigma: 48 },
  { x: 292, z: -138, h: 46, sigma: 46 },
  { x: 410, z: -65, h: 124, sigma: 76 },
  { x: 415, z: 95, h: 128, sigma: 76 },
  { x: 380, z: 245, h: 92, sigma: 66 },
  // Southern Coastal Hills (pushed far south of z=650 to frame Airport & Expressway)
  { x: 64, z: 678, h: 58, sigma: 52 },
  { x: 185, z: 668, h: 54, sigma: 50 },
  { x: -64, z: 675, h: 46, sigma: 46 },
  { x: -152, z: 685, h: 38, sigma: 42 },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function distToPolyline(px: number, pz: number, pts: [number, number][]): number {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz || 1;
    const t = THREE.MathUtils.clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < minD) minD = d;
  }
  return minD;
}

export function getMountainTrailFactor(x: number, z: number): number {
  if (z > -130) return 0;
  const d = distToPolyline(x, z, MOUNTAIN_TRAIL_POINTS);
  return 1 - smoothstep(3.2, 6.2, d);
}

export function getTerrainHeight(x: number, z: number): number {
  const northDist = Math.max(0, -148 - z);
  const eastDist = Math.max(0, x - 208);
  const southDist = Math.max(0, z - 208);
  const edgeDist = Math.max(northDist, eastDist, southDist);
  if (edgeDist <= 0.001) return 0;

  const oceanFade = smoothstep(-176, -112, x);
  const rampMask = smoothstep(0, 32, edgeDist) * oceanFade;
  if (rampMask <= 0.0001) return 0;

  let h = 0;
  for (let i = 0; i < CLIMBABLE_PEAKS.length; i++) {
    const p = CLIMBABLE_PEAKS[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const g = p.h * Math.exp(-(dx * dx + dz * dz) / (2 * p.sigma * p.sigma));
    if (g > h) {
      h = g + h * 0.22;
    } else {
      h += g * 0.22;
    }
  }

  // Natural rocky ridges (damped on the dirt mountain trail so driving up is smooth)
  const trail = getMountainTrailFactor(x, z);
  const ridgeNoise =
    (Math.sin(x * 0.045 + z * 0.032) * 2.4 + Math.cos(x * 0.09 - z * 0.075) * 1.1) *
    (1 - trail * 0.88);

  let rawH = Math.max(0, h + ridgeNoise * smoothstep(8, 36, edgeDist));

  // Flatten a scenic summit plateau around Mount Solaris Overlook (-12, -238)
  const dSummit = Math.hypot(x - -12, z - -238);
  if (dSummit < 14) {
    const platBlend = 1 - smoothstep(7, 14, dSummit);
    rawH = THREE.MathUtils.lerp(rawH, 53.5, platBlend);
  }

  // Flatten Industrial Port basin (x in [-140..-24], z in [195..385])
  const portMaskX = (1 - smoothstep(42, 62, Math.abs(x + 82))) * smoothstep(190, 212, z) * (1 - smoothstep(375, 398, z));

  // Flatten Airport Expressway corridor (x in [-22..22], z in [188..485]) and far Airport plateau (z in [468..620])
  const hwyMaskX = 1 - smoothstep(16, 28, Math.abs(x));
  const hwyMaskZ = smoothstep(184, 198, z) * (1 - smoothstep(480, 502, z));
  const hwyFlatMask = hwyMaskX * hwyMaskZ;

  const airMaskX = 1 - smoothstep(148, 178, Math.abs(x));
  const airMaskZ = smoothstep(458, 480, z) * (1 - smoothstep(606, 636, z));
  const airFlatMask = Math.max(hwyFlatMask, portMaskX, airMaskX * airMaskZ);

  return rawH * rampMask * (1 - airFlatMask);
}

function createChamferedPrismGeo(w: number, d: number, h: number, bevel: number): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(bevel, hw * 0.4, hd * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildCity(textures: CityTextures): CityData {
  const group = new THREE.Group();
  const colliders: AABBCollider[] = [];
  const ramps: RampCollider[] = [];
  const minimapBuildings: { x: number; z: number; w: number; d: number; round?: boolean }[] = [];
  const waterfallShaders: THREE.ShaderMaterial[] = [];
  const teleferikGondolas: { group: THREE.Group; phaseOffset: number; start: THREE.Vector3; end: THREE.Vector3 }[] = [];
  const flags: THREE.Mesh[] = [];

  // 1. Extended Land Ground Base (kept strictly east of Konyaaltı shoreline x >= -130 so it never clips through sea waves)
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 2400),
    new THREE.MeshStandardMaterial({ color: 0x262925, roughness: 0.95, metalness: 0.0 }),
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.set(570, -0.14, 150);
  baseGround.receiveShadow = true;
  group.add(baseGround);

  // 2. Coastal Beach Sand Strip sloping smoothly beneath the Mediterranean Sea west of x = -193.5
  const sandGeo = new THREE.PlaneGeometry(88, 1800, 18, 1);
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const wx = sPos.getX(i) - 172;
    const shelfDrop = wx < -193.5 ? smoothstep(-193.5, -214.0, wx) * 2.95 : 0;
    sPos.setY(i, -0.05 - shelfDrop);
  }
  sandGeo.computeVertexNormals();
  const sandMesh = new THREE.Mesh(
    sandGeo,
    new THREE.MeshStandardMaterial({
      map: textures.sand,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  sandMesh.position.set(-172, 0, 160);
  sandMesh.receiveShadow = true;
  group.add(sandMesh);

  // Coastal Promenade Curb Wall separating avenues from the beach
  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.55, 680),
    new THREE.MeshStandardMaterial({ color: 0xb6aba0, roughness: 0.8 }),
  );
  seawall.position.set(-130, 0.15, 165);
  seawall.receiveShadow = true;
  group.add(seawall);

  // 3. Photorealistic Antalya Mediterranean Turquoise Sea (Turkuaz Akdeniz):
  // Smooth Gerstner swells, wrapped volumetric turquoise body scatter, dual-layer seabed caustics,
  // subsurface wave crest glow, raindrop ripples, sky-clamped Schlick Fresnel & live boat Kelvin V-wake
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e84a2,
    roughness: 0.055,
    metalness: 0.0,
    ior: 1.333,
    reflectivity: 0.92,
    clearcoat: 0.78,
    clearcoatRoughness: 0.045,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: 1.45,
    transparent: true,
    depthWrite: true,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uSunDir = { value: new THREE.Vector3(-0.78, 0.34, -0.48).normalize() };
    shader.uniforms.uSkyHorizonCol = { value: new THREE.Color(0xf6d19a) };
    shader.uniforms.uSkyTopCol = { value: new THREE.Color(0x1d63b8) };
    shader.uniforms.uSunColor = { value: new THREE.Color(0xffe8c2) };
    shader.uniforms.uNightFactor = { value: 0 };
    shader.uniforms.uRainIntensity = { value: 0 };
    shader.uniforms.uBoatPos = { value: new THREE.Vector4(0, 0, 0, 0) };
    shader.uniforms.uBoatDir = { value: new THREE.Vector2(0, 1) };
    waterMat.userData.shader = shader;

    shader.vertexShader =
      `uniform float uTime;\nvarying vec3 vWaterWorldPos;\nvarying float vWaveHeight;\nvarying vec2 vWaveSlope;\n` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vec4 wpNorm = modelMatrix * vec4(position, 1.0);
           float shoreDampN = 1.0 - smoothstep(-222.0, -195.5, wpNorm.x);
           float dHx = (
             cos(wpNorm.x * 0.11 + wpNorm.z * 0.035 + uTime * 1.35) * 0.11 * 0.17 +
             cos(wpNorm.x * 0.065 - wpNorm.z * 0.085 + uTime * 1.05) * 0.065 * 0.13 +
             cos(wpNorm.x * 0.19 + wpNorm.z * 0.11 - uTime * 1.85) * 0.19 * 0.045
           ) * shoreDampN;
           float dHz = (
             cos(wpNorm.x * 0.11 + wpNorm.z * 0.035 + uTime * 1.35) * 0.035 * 0.17 -
             cos(wpNorm.x * 0.065 - wpNorm.z * 0.085 + uTime * 1.05) * 0.085 * 0.13 -
             sin(wpNorm.z * 0.145 - uTime * 1.55) * 0.145 * 0.08 +
             cos(wpNorm.x * 0.19 + wpNorm.z * 0.11 - uTime * 1.85) * 0.11 * 0.045
           ) * shoreDampN;
           vWaveSlope = vec2(dHx, dHz);
           objectNormal = normalize(vec3(-dHx, dHz, 1.0));`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 wpPos = modelMatrix * vec4(transformed, 1.0);
           float shoreDamp = 1.0 - smoothstep(-222.0, -195.5, wpPos.x);
           float wave1 = sin(wpPos.x * 0.11 + wpPos.z * 0.035 + uTime * 1.35) * 0.17;
           float wave2 = sin(wpPos.x * 0.065 - wpPos.z * 0.085 + uTime * 1.05) * 0.13;
           float wave3 = cos(wpPos.z * 0.145 - uTime * 1.55) * 0.08;
           float wave4 = sin(wpPos.x * 0.19 + wpPos.z * 0.11 - uTime * 1.85) * 0.045;
           float waveSum = (wave1 + wave2 + wave3 + wave4) * shoreDamp;
           // Gentle trochoidal swell horizontal shift + tiny shoreline lapping lift
           transformed.x += cos(wpPos.x * 0.11 + uTime * 1.35) * 0.14 * shoreDamp;
           transformed.z += waveSum + (1.0 - shoreDamp) * 0.035 * sin(uTime * 2.1 + wpPos.z * 0.08);
           vWaveHeight = waveSum;
           vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

    shader.fragmentShader =
      `uniform float uTime;\nuniform vec3 uSunDir;\nuniform vec3 uSkyHorizonCol;\nuniform vec3 uSkyTopCol;\nuniform vec3 uSunColor;\nuniform float uNightFactor;\nuniform float uRainIntensity;\nuniform vec4 uBoatPos;\nuniform vec2 uBoatDir;\nvarying vec3 vWaterWorldPos;\nvarying float vWaveHeight;\nvarying vec2 vWaveSlope;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float coastCurve = sin(vWaterWorldPos.z * 0.022) * 1.15 + cos(vWaterWorldPos.z * 0.055) * 0.45;
           float waterDepth = max(0.0, -vWaterWorldPos.x - 194.8 + coastCurve);
           float shallowMask = 1.0 - smoothstep(0.0, 26.0, waterDepth);
           float midMask = 1.0 - smoothstep(8.0, 95.0, waterDepth);
           vec3 shallowCrystal = mix(vec3(0.08, 0.78, 0.76), vec3(0.022, 0.16, 0.22), uNightFactor);
           vec3 midTurquoise = mix(vec3(0.025, 0.48, 0.68), vec3(0.015, 0.095, 0.18), uNightFactor);
           vec3 deepAkdeniz = mix(vec3(0.018, 0.22, 0.48), vec3(0.008, 0.038, 0.095), uNightFactor);
           vec3 depthColor = mix(deepAkdeniz, midTurquoise, midMask);
           depthColor = mix(depthColor, shallowCrystal, shallowMask * 0.9);
           diffuseColor.rgb = depthColor;
           // Translucent shallow beach overlap so Konyaaltı pebbles glow smoothly beneath the turquoise surf
           diffuseColor.a = clamp(smoothstep(0.0, 0.85, waterDepth) * (0.34 + 0.65 * smoothstep(0.45, 13.0, waterDepth)), 0.0, 0.99);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `// Unified ocean normal (swell + capillary ripples + rain rings) clamped safely to upward hemisphere
           vec3 viewVecW = normalize(cameraPosition - vWaterWorldPos);
           vec3 sunNorm = normalize(uSunDir);
           float distCam = length(cameraPosition - vWaterWorldPos);
           float microFade = 1.0 - smoothstep(95.0, 420.0, distCam);
           float ripX =
             sin(vWaterWorldPos.x * 0.46 + uTime * 2.05) * 0.075 +
             cos(vWaterWorldPos.z * 0.62 - uTime * 1.65) * 0.058 +
             sin(vWaterWorldPos.x * 1.85 - vWaterWorldPos.z * 1.25 + uTime * 3.3) * 0.048 * microFade +
             cos(vWaterWorldPos.x * 3.6 + vWaterWorldPos.z * 2.7 - uTime * 4.2) * 0.024 * microFade;
           float ripZ =
             cos(vWaterWorldPos.z * 0.52 + uTime * 1.85) * 0.075 -
             sin(vWaterWorldPos.x * 0.40 + uTime * 1.45) * 0.058 +
             cos(vWaterWorldPos.z * 1.95 + vWaterWorldPos.x * 1.15 - uTime * 3.0) * 0.048 * microFade -
             sin(vWaterWorldPos.z * 3.7 - vWaterWorldPos.x * 2.5 + uTime * 3.9) * 0.024 * microFade;

           vec2 totalSlope = -vWaveSlope + vec2(ripX, ripZ);
           if (uRainIntensity > 0.02 && microFade > 0.05) {
             vec2 rCell = floor(vWaterWorldPos.xz * 0.65);
             vec2 rLocal = fract(vWaterWorldPos.xz * 0.65) - 0.5;
             float rSeed = fract(sin(dot(rCell, vec2(127.1, 311.7))) * 43758.5453);
             float rPhase = fract(uTime * 1.45 + rSeed);
             float rDist = length(rLocal);
             float rRing = sin((rDist - rPhase * 0.46) * 44.0) * exp(-abs(rDist - rPhase * 0.46) * 14.0) * (1.0 - rPhase);
             totalSlope += normalize(rLocal + vec2(0.0001)) * rRing * 0.16 * uRainIntensity * microFade;
           }
           vec3 waterN = normalize(vec3(clamp(totalSlope.x, -0.45, 0.45), 1.0, clamp(totalSlope.y, -0.45, 0.45)));

           // Volumetric underwater body light (wrapped scatter prevents dark/black wave troughs!)
           float coastCurveW = sin(vWaterWorldPos.z * 0.022) * 1.15 + cos(vWaterWorldPos.z * 0.055) * 0.45;
           float depthW = max(0.0, -vWaterWorldPos.x - 194.8 + coastCurveW);
           float shallowW = 1.0 - smoothstep(0.0, 26.0, depthW);
           float sunWrap = clamp(dot(waterN, sunNorm) * 0.45 + 0.55, 0.25, 1.0);
           vec3 skyScatter = mix(uSkyTopCol, uSkyHorizonCol, 0.42) * mix(0.55, 0.25, uNightFactor);
           vec3 waterBody = diffuseColor.rgb * (skyScatter + uSunColor * sunWrap * mix(0.95, 0.28, uNightFactor));
           // Keep gentle PBR night-lamp specular contribution without letting PBR darkness crush waves
           waterBody = max(waterBody, diffuseColor.rgb * 0.35) + outgoingLight * 0.16;

           // Dual-layer animated seabed sunlight caustics across Konyaaltı shallows
           float c1 = sin(vWaterWorldPos.x * 1.45 + uTime * 2.1 + sin(vWaterWorldPos.z * 0.85 - uTime * 1.35));
           float c2 = cos(vWaterWorldPos.z * 1.55 - uTime * 1.85 + cos(vWaterWorldPos.x * 0.92 + uTime * 1.2));
           float c3 = sin((vWaterWorldPos.x + vWaterWorldPos.z) * 1.15 - uTime * 1.6);
           float caustics = pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 3.2) * 0.75 + pow(clamp(0.5 + 0.5 * c2 * c3, 0.0, 1.0), 3.8) * 0.45;
           caustics *= shallowW * (1.0 - uNightFactor * 0.82) * (1.0 - uRainIntensity * 0.45);
           waterBody += vec3(0.14, 0.42, 0.38) * caustics;

           // Subsurface scattering inside sunlit Mediterranean wave crests
           float sssView = pow(clamp(dot(-viewVecW, sunNorm), 0.0, 1.0), 2.5);
           float crestMask = smoothstep(-0.04, 0.26, vWaveHeight);
           vec3 sssCol = mix(vec3(0.04, 0.58, 0.62), vec3(0.12, 0.82, 0.76), crestMask);
           waterBody += sssCol * (crestMask * 0.18 + sssView * crestMask * 0.36) * (1.0 - uNightFactor * 0.84);

           // Sky-clamped Schlick Fresnel reflection (never reflects black underground below horizon)
           float ndv = clamp(dot(viewVecW, waterN), 0.0, 1.0);
           float fresnel = 0.03 + 0.97 * pow(1.0 - ndv, 4.4);
           vec3 reflDir = reflect(-viewVecW, waterN);
           float reflElev = clamp(reflDir.y, 0.0, 1.0);
           vec3 reflSky = mix(uSkyHorizonCol, uSkyTopCol, smoothstep(0.0, 0.52, reflElev));
           vec3 waterCol = mix(waterBody, reflSky, clamp(fresnel * 0.68, 0.0, 0.86));

           // Crisp Sun / Moon Specular Glitter Path across wavelets
           float sunCos = max(dot(reflDir, sunNorm), 0.0);
           float sunSparkle = pow(sunCos, 180.0) * 2.15;
           float sunCoreGlint = pow(sunCos, 46.0) * 0.65;
           float sunSheen = pow(sunCos, 9.0) * 0.14;
           float glintScale = mix(1.45, 0.62, uNightFactor) * (1.0 - uRainIntensity * 0.48);
           waterCol += uSunColor * (sunSparkle + sunCoreGlint + sunSheen) * glintScale;

           // Rolling shoreline surf lines + Lighthouse rocks + Düden waterfall splash foam + live boat Kelvin V-wake
           float surfWave1 = sin(depthW * 1.25 - uTime * 2.35 + sin(vWaterWorldPos.z * 0.075) * 2.1);
           float surfWave2 = sin(depthW * 2.1 - uTime * 3.1 + cos(vWaterWorldPos.z * 0.14) * 1.4);
           float lacyDetail = sin(vWaterWorldPos.z * 0.62 + uTime * 1.4) * cos(depthW * 2.6 - uTime * 2.2);
           float surfBand = (1.0 - smoothstep(0.0, 13.5, depthW)) * smoothstep(0.26, 0.86, surfWave1 * 0.65 + surfWave2 * 0.35 + lacyDetail * 0.22);
           float shoreLip = (1.0 - smoothstep(0.0, 2.2, depthW)) * (0.72 + 0.28 * sin(vWaterWorldPos.z * 0.45 + uTime * 2.8));

           float lhDist = length(vWaterWorldPos.xz - vec2(-210.0, -152.0));
           float lhFoam = (1.0 - smoothstep(9.2, 16.5, lhDist)) * smoothstep(-0.2, 0.75, sin(lhDist * 1.8 - uTime * 2.7 + lacyDetail));
           float dudenDist = length(vWaterWorldPos.xz - vec2(-195.0, 165.0));
           float dudenFoam = (1.0 - smoothstep(4.0, 22.0, dudenDist)) * (0.45 + 0.55 * sin(dudenDist * 1.4 - uTime * 4.2));

           float wakeFoam = 0.0;
           if (uBoatPos.w > 0.5 && uBoatPos.z > 0.04) {
             vec2 toFrag = vWaterWorldPos.xz - uBoatPos.xy;
             float along = dot(toFrag, uBoatDir);
             float across = abs(toFrag.x * uBoatDir.y - toFrag.y * uBoatDir.x);
             float wakeBack = max(0.0, -along);
             if (along < 6.0 && wakeBack < 44.0) {
               float vSpread = 1.35 + wakeBack * 0.34;
               float armDist = abs(across - vSpread);
               float vArm = exp(-armDist * armDist * 0.55) * (1.0 - smoothstep(6.0, 42.0, wakeBack));
               float propWash = exp(-across * across * 0.48) * (1.0 - smoothstep(0.0, 26.0, wakeBack));
               float churn = 0.58 + 0.42 * sin(wakeBack * 1.4 - uTime * 9.5 + across * 2.2);
               wakeFoam = clamp((vArm * 0.85 + propWash * 0.78) * churn * uBoatPos.z, 0.0, 0.92);
             }
           }

           float totalFoam = clamp(surfBand * 0.76 + shoreLip * 0.85 + lhFoam * 0.75 + dudenFoam * 0.82 + wakeFoam, 0.0, 0.94);
           vec3 foamCol = mix(vec3(0.95, 0.99, 1.0), uSkyHorizonCol * 0.45 + vec3(0.24, 0.30, 0.36), uNightFactor * 0.72);
           outgoingLight = mix(waterCol, foamCol, totalFoam);
           diffuseColor.a = clamp(max(diffuseColor.a, totalFoam * smoothstep(0.0, 0.35, depthW)), 0.0, 0.995);
           #include <opaque_fragment>`,
        );
  };
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(902, 2000, 128, 220), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(-645, -0.22, 160);
  waterMesh.receiveShadow = false;
  group.add(waterMesh);

  // Wooden Coastal Pier ("Solaris İskelesi") extending out over the ocean at z = 0
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6c4c36, roughness: 0.88 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(62, 0.35, 11.5), woodMat);
  pierDeck.position.set(-198, 0.18, 0);
  pierDeck.receiveShadow = true;
  pierDeck.castShadow = true;
  group.add(pierDeck);

  for (let px = -172; px >= -226; px -= 9) {
    [-5.2, 5.2].forEach((pz) => {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 2.2, 10), woodMat);
      piling.position.set(px, 0.35, pz);
      group.add(piling);
    });
  }
  const pierEndLantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.9 }),
  );
  pierEndLantern.position.set(-228, 2.3, 0);
  group.add(pierEndLantern);

  // Coastal Yacht Marina (North-West Beach x=-170..-214, z=-84..-52) & Harbor Lighthouse
  const marinaDeck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.32, 4.2), woodMat);
  marinaDeck.position.set(-192, 0.2, -68);
  marinaDeck.castShadow = true;
  marinaDeck.receiveShadow = true;
  group.add(marinaDeck);
  [-80, -56].forEach((fz) => {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 18), woodMat);
    finger.position.set(-198, 0.18, fz);
    finger.receiveShadow = true;
    group.add(finger);
  });
  // Yachts & Traditional Wooden Gulet at Kaleiçi Marina are spawned as live drivable vessels in engine.ts

  // Historic Kaleiçi Yat Limanı Stone Sea-Walls (Surlar) & Arched Harbor Gate (x=-136..-152, z=-86..-50)
  const ashlarMat = new THREE.MeshStandardMaterial({ map: textures.rusticatedStone, roughness: 0.85 });
  [
    [-136, -80, 3.2, 16, 4.8],
    [-136, -56, 3.2, 16, 4.8],
  ].forEach(([wx, wz, ww, wd, wh]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), ashlarMat);
    wall.position.set(wx, wh * 0.5, wz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    for (let mz = wz - wd * 0.42; mz <= wz + wd * 0.42; mz += 2.6) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(ww * 0.9, 0.85, 1.3), ashlarMat);
      merlon.position.set(wx, wh + 0.42, mz);
      group.add(merlon);
    }
    colliders.push({ minX: wx - ww * 0.5, maxX: wx + ww * 0.5, minZ: wz - wd * 0.5, maxZ: wz + wd * 0.5, height: wh + 0.8 });
  });

  // Antalya Cam Piramit (Glass Pyramid Exhibition Hall in Atatürk Kültür Parkı, x=-158, z=-148)
  const cpGroup = new THREE.Group();
  cpGroup.position.set(-158, 0.04, -148);
  const cpLawn = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 15.0, 0.14, 28),
    new THREE.MeshStandardMaterial({ color: 0x2e6f40, roughness: 0.9 }),
  );
  cpLawn.receiveShadow = true;
  const cpPool = new THREE.Mesh(
    new THREE.CylinderGeometry(11.6, 11.8, 0.22, 28),
    new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.06, metalness: 0.35, clearcoat: 1.0 }),
  );
  cpPool.position.y = 0.08;
  const cpPodium = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 0.55, 15.2),
    new THREE.MeshStandardMaterial({ color: 0xe5ddd0, roughness: 0.7 }),
  );
  cpPodium.position.y = 0.35;
  const cpGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0, 10.2, 10.6, 4),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.04,
      metalness: 0.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.45,
      transparent: true,
      opacity: 0.78,
    }),
  );
  cpGlass.rotation.y = Math.PI / 4;
  cpGlass.position.y = 5.9;
  cpGlass.castShadow = true;
  const cpRibMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.55, roughness: 0.3 });
  const cpFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 10.35, 10.7, 4), cpRibMat);
  cpFrame.rotation.y = Math.PI / 4;
  cpFrame.position.y = 5.95;
  (cpFrame.material as THREE.MeshStandardMaterial).wireframe = true;
  const cpApex = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 1.4 }),
  );
  cpApex.position.y = 11.45;
  cpGroup.add(cpLawn, cpPool, cpPodium, cpGlass, cpFrame, cpApex);
  group.add(cpGroup);
  colliders.push({ minX: -165.6, maxX: -150.4, minZ: -155.6, maxZ: -140.4, height: 11.5, label: 'camPiramit' });
  minimapBuildings.push({ x: -158, z: -148, w: 15, d: 15 });

  // "I ♥ ANTALYA" Waterfront Photo Monument at Konyaaltı Promenade (x=-133.2, z=-15)
  const monGroup = new THREE.Group();
  monGroup.position.set(-133.2, 0.1, -15);
  monGroup.rotation.y = Math.PI * 0.5;
  const monBase = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }),
  );
  monBase.position.y = 0.25;
  const monBoard = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.9, 0.35),
    new THREE.MeshBasicMaterial({ map: textures.antalyaMonument }),
  );
  monBoard.position.y = 1.45;
  monGroup.add(monBase, monBoard);
  group.add(monGroup);
  colliders.push({
    minX: -134.1,
    maxX: -132.3,
    minZ: -18.9,
    maxZ: -11.1,
    height: 2.6,
    label: 'antalyaMonument',
  });

  // Antalya Nostalji Tramvayı (Red & Cream Heritage Tram along Konyaaltı Sahil Bulvarı sidewalk x=-128.4)
  const tramRailMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.82, roughness: 0.3 });
  [-128.9, -127.9].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 220), tramRailMat);
    rail.position.set(rx, 0.04, 0);
    group.add(rail);
  });
  const tramGroup = new THREE.Group();
  tramGroup.position.set(-128.4, 0.12, -24);
  const tramBodyMat = new THREE.MeshBasicMaterial({ map: textures.nostalgiaTram });
  const tramEndMat = new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.4 });
  const tramCab = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 2.8, 9.6),
    [tramBodyMat, tramBodyMat, tramEndMat, tramEndMat, tramEndMat, tramEndMat],
  );
  tramCab.position.y = 1.75;
  tramCab.castShadow = true;
  const tramRoof = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 0.35, 9.9),
    new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.55 }),
  );
  tramRoof.position.y = 3.3;
  const panto = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 }),
  );
  panto.position.y = 4.0;
  tramGroup.add(tramCab, tramRoof, panto);
  group.add(tramGroup);
  colliders.push({ minX: -129.7, maxX: -127.1, minZ: -29.0, maxZ: -19.0, height: 3.6, label: 'nostaljiTram' });

  // Antalya Falezleri (Coastal Limestone Cliffs) & Düden Şelalesi (Cliffside Waterfall into Mediterranean Sea, z=126..204)
  const falezRockMat = new THREE.MeshStandardMaterial({ color: 0xd6cbb6, roughness: 0.92, metalness: 0.02 });
  const falezDarkMat = new THREE.MeshStandardMaterial({ color: 0xa69880, roughness: 0.95 });
  const falezGroup = new THREE.Group();
  const falezLedges: [number, number, number, number, number, THREE.Material][] = [
    [-162, 7.0, 165, 56, 74, falezRockMat],
    [-168, 4.2, 165, 62, 66, falezDarkMat],
    [-154, 10.6, 165, 42, 68, falezRockMat],
    [-176, 11.4, 146, 26, 26, falezRockMat],
    [-178, 10.8, 184, 24, 24, falezRockMat],
    [-152, 13.6, 165, 36, 62, falezRockMat],
  ];
  falezLedges.forEach(([fx, fy, fz, fw, fd, mat]) => {
    const block = new THREE.Mesh(createChamferedPrismGeo(fw, fd, fy * 1.1, 3.2), mat);
    block.position.set(fx, 0, fz);
    block.castShadow = true;
    block.receiveShadow = true;
    falezGroup.add(block);
  });
  // Green cliff-top park lawn & Mediterranean viewing balcony (Falez Seyir Terası)
  const falezLawn = new THREE.Mesh(
    createChamferedPrismGeo(34, 60, 0.35, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x3b7a44, roughness: 0.9 }),
  );
  falezLawn.position.set(-151, 14.8, 165);
  falezLawn.receiveShadow = true;
  falezGroup.add(falezLawn);
  const falezDeck = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.45, 14),
    new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.78 }),
  );
  falezDeck.position.set(-182, 14.9, 165);
  falezGroup.add(falezDeck);
  const falezRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 1.1, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.08 }),
  );
  falezRail.position.set(-186.8, 15.6, 165);
  falezGroup.add(falezRail);

  // Upper Düden Stream Channel flowing across Falez Park to the cliff crest + Park Footbridge
  const riverShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uLightFactor: { value: 1 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLightFactor;
      varying vec2 vUv;
      void main() {
        float flow = fract(vUv.x * 3.5 + uTime * 0.9);
        float ripple = sin(vUv.y * 20.0 + flow * 6.28) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.06, 0.58, 0.68), vec3(0.75, 0.96, 1.0), ripple * 0.45);
        col *= mix(vec3(0.32, 0.42, 0.58), vec3(1.0), uLightFactor);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
  waterfallShaders.push(riverShaderMat);
  const dudenStream = new THREE.Mesh(new THREE.PlaneGeometry(54, 11.5), riverShaderMat);
  dudenStream.rotation.x = -Math.PI / 2;
  dudenStream.position.set(-164, 15.02, 165);
  falezGroup.add(dudenStream);

  // Park Footbridge crossing Upper Düden Stream on Falez Plateau
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 14.5), woodMat);
  bridgeDeck.position.set(-158, 15.35, 165);
  bridgeDeck.castShadow = true;
  falezGroup.add(bridgeDeck);
  [-160, -156].forEach((bxp) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 14.5), woodMat);
    rail.position.set(bxp, 15.9, 165);
    falezGroup.add(rail);
  });

  // Sculpted Limestone Sea-Cave Overhangs along Falez Cliff Face
  [140, 152, 178, 192].forEach((czk) => {
    const karst = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 1), falezDarkMat);
    karst.scale.set(1.2, 1.6, 1.1);
    karst.position.set(-192.5, 4.2, czk);
    falezGroup.add(karst);
  });

  // Düden Şelalesi (Animated Cascading Waterfall Curtain plunging off Falez Cliff into the Sea!)
  const waterfallShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLightFactor: { value: 1 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLightFactor;
      varying vec2 vUv;
      void main() {
        float flow = fract(vUv.y * 4.5 + uTime * 2.4);
        float streak1 = sin(vUv.x * 28.0 + flow * 6.28) * 0.5 + 0.5;
        float streak2 = cos(vUv.x * 46.0 - uTime * 5.0 + vUv.y * 12.0) * 0.5 + 0.5;
        float foam = smoothstep(0.3, 0.92, streak1 * 0.65 + streak2 * 0.45);
        float bottomMist = smoothstep(0.22, 0.0, vUv.y);
        vec3 col = mix(vec3(0.32, 0.82, 0.94), vec3(0.95, 0.99, 1.0), clamp(foam + bottomMist * 0.7, 0.0, 1.0));
        col *= mix(vec3(0.34, 0.44, 0.62), vec3(1.0), uLightFactor);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float alpha = (0.58 + foam * 0.36) * edgeFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  waterfallShaders.push(waterfallShaderMat);

  [-6.2, 0, 5.8].forEach((dz, wi) => {
    const wWidth = wi === 1 ? 8.5 : 5.4;
    const fallCurtain = new THREE.Mesh(new THREE.PlaneGeometry(wWidth, 15.4, 1, 8), waterfallShaderMat);
    fallCurtain.rotation.y = -Math.PI / 2;
    fallCurtain.rotation.z = -0.14;
    fallCurtain.position.set(-192.2 - (wi === 1 ? 0.8 : 0), 7.4, 165 + dz);
    falezGroup.add(fallCurtain);
  });

  // Animated Churning Mist & Foam Pool at base of Düden Waterfall
  const splashShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLightFactor: { value: 1 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLightFactor;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float pulse = sin(r * 16.0 - uTime * 4.5) * 0.5 + 0.5;
        float ring = smoothstep(1.0, 0.25, r) * (0.45 + 0.55 * pulse);
        vec3 col = vec3(0.93, 0.99, 1.0) * mix(vec3(0.36, 0.46, 0.65), vec3(1.0), uLightFactor);
        gl_FragColor = vec4(col, ring * 0.72);
      }
    `,
  });
  waterfallShaders.push(splashShaderMat);
  const splashPool = new THREE.Mesh(new THREE.CircleGeometry(17.5, 32), splashShaderMat);
  splashPool.rotation.x = -Math.PI / 2;
  splashPool.position.set(-195, -0.05, 165);
  falezGroup.add(splashPool);

  // Excursion Gulet viewing Düden Waterfall is spawned as a drivable watercraft in engine.ts

  // Hıdırlık Kulesi (2nd-Century Roman Cylindrical-on-Square Coastal Watchtower on Falez Headland x=-176, z=134)
  const hidirGroup = new THREE.Group();
  hidirGroup.position.set(-176, 14.9, 134);
  const hPodium = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.4, 6.4), ashlarMat);
  hPodium.position.y = 2.2;
  hPodium.castShadow = true;
  hPodium.receiveShadow = true;
  const hDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.9, 7.2, 20), ashlarMat);
  hDrum.position.y = 7.9;
  hDrum.castShadow = true;
  const hCornice = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 2.8, 0.55, 20), falezRockMat);
  hCornice.position.y = 11.7;
  hidirGroup.add(hPodium, hDrum, hCornice);
  for (let hi = 0; hi < 8; hi++) {
    const ha = (hi / 8) * Math.PI * 2;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.55), ashlarMat);
    merlon.position.set(Math.cos(ha) * 2.75, 12.35, Math.sin(ha) * 2.75);
    merlon.rotation.y = -ha + Math.PI * 0.5;
    hidirGroup.add(merlon);
  }
  falezGroup.add(hidirGroup);

  group.add(falezGroup);

  colliders.push(
    {
      minX: -194,
      maxX: -133,
      minZ: 127,
      maxZ: 203,
      height: 14.2,
      label: 'falez',
    },
    {
      minX: -187.1,
      maxX: -186.5,
      minZ: 158,
      maxZ: 172,
      minY: 14.5,
      height: 16.8,
      label: 'falezRail',
    },
    {
      minX: -179.3,
      maxX: -172.7,
      minZ: 130.7,
      maxZ: 137.3,
      height: 27.6,
      label: 'hidirlikKulesi',
    },
  );
  minimapBuildings.push(
    { x: -163, z: 165, w: 58, d: 74 },
    { x: -176, z: 134, w: 6.4, d: 6.4, round: true },
  );

  // Historic Coastal Lighthouse on North-West Rocky Spit (x=-210, z=-152)
  const lhRock = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 12.5, 3.2, 12),
    new THREE.MeshStandardMaterial({ color: 0x4b4a48, roughness: 0.92 }),
  );
  lhRock.position.set(-210, 1.1, -152);
  lhRock.receiveShadow = true;
  group.add(lhRock);
  const lhBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 3.1, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 }),
  );
  lhBase.position.set(-210, 11.2, -152);
  lhBase.castShadow = true;
  const lhBand = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.75, 4.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 }),
  );
  lhBand.position.set(-210, 11.8, -152);
  const lhLanternMat = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffbe0b, emissiveIntensity: 2.2 });
  const lhLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 2.6, 12),
    lhLanternMat,
  );
  lhLantern.position.set(-210, 21.4, -152);
  const lhCap = new THREE.Mesh(
    new THREE.ConeGeometry(2.4, 2.1, 14),
    new THREE.MeshStandardMaterial({ color: 0x1d2633, metalness: 0.6, roughness: 0.35 }),
  );
  lhCap.position.set(-210, 23.6, -152);
  group.add(lhBase, lhBand, lhLantern, lhCap);
  colliders.push({
    minX: -213.2,
    maxX: -206.8,
    minZ: -155.2,
    maxZ: -148.8,
    height: 24.5,
    label: 'lighthouse',
  });

  // Cargo Freighter in Solaris Bay is spawned as a boardable & drivable vessel in engine.ts

  // 4. City Asphalt Grid
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    roughnessMap: textures.asphaltRoughness,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.78,
    metalness: 0.12,
    envMapIntensity: 1.45,
  });
  const intMat = new THREE.MeshStandardMaterial({
    map: textures.intersection,
    roughnessMap: textures.asphaltRoughness,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.78,
    metalness: 0.12,
    envMapIntensity: 1.45,
  });

  const segLen = 60 - ROAD_WIDTH; // 44
  const roadGeoNS = new THREE.PlaneGeometry(ROAD_WIDTH, segLen);
  const roadGeoEW = new THREE.PlaneGeometry(ROAD_WIDTH, segLen);
  const intGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);

  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      const tile = new THREE.Mesh(intGeo, intMat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(rx, 0.0, rz);
      tile.receiveShadow = true;
      group.add(tile);
    }
  }

  for (const rx of ROAD_COORDS) {
    for (let i = 0; i < ROAD_COORDS.length - 1; i++) {
      const midZ = (ROAD_COORDS[i] + ROAD_COORDS[i + 1]) * 0.5;
      const seg = new THREE.Mesh(roadGeoNS, roadMat);
      seg.rotation.x = -Math.PI / 2;
      seg.position.set(rx, 0.0, midZ);
      seg.receiveShadow = true;
      group.add(seg);
    }
  }

  for (const rz of ROAD_COORDS) {
    for (let i = 0; i < ROAD_COORDS.length - 1; i++) {
      const midX = (ROAD_COORDS[i] + ROAD_COORDS[i + 1]) * 0.5;
      const seg = new THREE.Mesh(roadGeoEW, roadMat);
      seg.rotation.x = -Math.PI / 2;
      seg.rotation.z = Math.PI / 2;
      seg.position.set(midX, 0.005, rz);
      seg.receiveShadow = true;
      group.add(seg);
    }
  }

  // 5. Sidewalk Blocks + Varied Sculpted Buildings + Normal Relief
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
    metalness: 0.03,
  });
  const blockSize = 60 - ROAD_WIDTH; // 44
  const sidewalkGeo = createChamferedPrismGeo(blockSize, blockSize, 0.14, 2.2);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2e323e, roughness: 0.78, metalness: 0.15 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0x7b828e, roughness: 0.5, metalness: 0.48 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0x222634, roughness: 0.5, metalness: 0.35 });
  const glassCurtainMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.04,
    metalness: 0.88,
    envMapIntensity: 2.55,
  });
  const kiremitRoofMat = new THREE.MeshStandardMaterial({ map: textures.kiremitRoof, roughness: 0.76 });
  const solarTankMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 });
  const solarPanelMat = new THREE.MeshStandardMaterial({ color: 0x0f2b4c, metalness: 0.5, roughness: 0.25 });
  const neonPalette = [0xff6b4a, 0x00b4d8, 0xffbe0b, 0x38bdf8];
  const neonAccentMats = neonPalette.map(
    (nc) => new THREE.MeshStandardMaterial({ color: nc, emissive: nc, emissiveIntensity: 0.72 }),
  );
  const nightAccentMats: THREE.MeshStandardMaterial[] = [lhLanternMat, ...neonAccentMats];

  let seed = 4217;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const facadeMats = textures.facades.map(
    (facadeSet) =>
      new THREE.MeshStandardMaterial({
        map: facadeSet.map,
        emissiveMap: facadeSet.emissiveMap,
        normalMap: textures.facadeNormal,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: textures.facadeRoughness,
        emissive: 0xffe4c4,
        emissiveIntensity: 0.42,
        roughness: 1.0,
        metalness: 0.22,
        envMapIntensity: 2.0,
      }),
  );

  const palmPositions: { x: number; z: number; scale: number }[] = [];
  const lampPositions: { x: number; z: number; rotY: number }[] = [];

  const payNSprayPos = new THREE.Vector3(90, 0.1, -30);
  const missionStartPoints: { index: number; pos: THREE.Vector3; label: string }[] = [
    { index: 1, pos: new THREE.Vector3(-30, 0.21, -20.5), label: 'Cumhuriyet Meydanı' },
    { index: 2, pos: new THREE.Vector3(-82, 0.15, 47), label: 'Hadrian Kapısı' },
    { index: 3, pos: new THREE.Vector3(-165, 0.05, -68), label: 'Kaleiçi Yat Limanı' },
    { index: 4, pos: new THREE.Vector3(152, 0.15, 115), label: 'Antalya Arena' },
    { index: 5, pos: new THREE.Vector3(30, 0.21, 136), label: 'Karaalioğlu Parkı' },
    { index: 6, pos: new THREE.Vector3(-74, 0.04, 226), label: 'Antalya Limanı' },
    { index: 7, pos: new THREE.Vector3(-126, 0.1, -24), label: 'Kaleiçi Sahil Kulübü' },
    { index: 8, pos: new THREE.Vector3(-196, 0.25, 0), label: 'Konyaaltı İskelesi' },
    { index: 9, pos: new THREE.Vector3(0, 0.1, 456), label: 'Havalimanı VIP Kapısı' },
    { index: 10, pos: new THREE.Vector3(-124, 0.1, 165), label: 'Düden Sahil Bulvarı' },
    { index: 11, pos: new THREE.Vector3(0, 0.1, -128), label: 'Tünektepe Dağ Girişi' },
    { index: 12, pos: new THREE.Vector3(-142, 0.1, -148), label: 'Cam Piramit Parkı' },
  ];
  const missionHubPos = missionStartPoints[0].pos.clone();
  const weaponShopPos = new THREE.Vector3(30, 0.1, -15);
  const clothingShopPos = new THREE.Vector3(-90, 0.1, -15);
  const barberShopPos = new THREE.Vector3(-30, 0.1, 15);

  for (let bx = 0; bx < 5; bx++) {
    for (let bz = 0; bz < 5; bz++) {
      const cx = (ROAD_COORDS[bx] + ROAD_COORDS[bx + 1]) * 0.5;
      const cz = (ROAD_COORDS[bz] + ROAD_COORDS[bz + 1]) * 0.5;

      const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
      sw.position.set(cx, -0.22, cz);
      sw.receiveShadow = true;
      group.add(sw);

      const lo = blockSize * 0.5 - 1.8;
      lampPositions.push(
        { x: cx - lo, z: cz - lo, rotY: Math.PI * 0.25 },
        { x: cx + lo, z: cz + lo, rotY: -Math.PI * 0.75 },
      );

      // Special Block 1: Antalya Cumhuriyet Meydanı & Saat Kulesi + Mission Hub (cx=-30, cz=-30)
      if (bx === 1 && bz === 1) {
        const plazaDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(14.5, 15.2, 0.2, 32),
          new THREE.MeshStandardMaterial({ color: 0xd6cab8, roughness: 0.72 }),
        );
        plazaDisc.position.set(cx, 0.1, cz);
        plazaDisc.receiveShadow = true;
        group.add(plazaDisc);

        const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc9bba6, roughness: 0.84 });
        const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x8f816e, roughness: 0.88 });
        const domeCopperMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.55, roughness: 0.42 });

        // Raised travertine planter ring around Saat Kulesi
        const towerPlanter = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.6, 0.55, 8), darkStoneMat);
        towerPlanter.position.set(cx, 0.38, cz);
        towerPlanter.receiveShadow = true;
        group.add(towerPlanter);

        // Square rough-cut stone base of Antalya Saat Kulesi
        const clockBase = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.6, 4.0), darkStoneMat);
        clockBase.position.set(cx, 2.6, cz);
        clockBase.castShadow = true;
        clockBase.receiveShadow = true;
        group.add(clockBase);

        // Main limestone shaft + cornice ring
        const clockShaft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 6.2, 3.4), stoneMat);
        clockShaft.position.set(cx, 7.8, cz);
        clockShaft.castShadow = true;
        group.add(clockShaft);

        const clockCornice = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.45, 3.9), darkStoneMat);
        clockCornice.position.set(cx, 10.9, cz);
        group.add(clockCornice);

        // 4 Illuminated Antalya Clock Faces
        const clockDialMat = new THREE.MeshBasicMaterial({ map: textures.clockFace });
        const dialOffsets: [number, number, number][] = [
          [0, 1.75, 0],
          [0, -1.75, Math.PI],
          [1.75, 0, Math.PI * 0.5],
          [-1.75, 0, -Math.PI * 0.5],
        ];
        dialOffsets.forEach(([dx, dz, ry]) => {
          const dial = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), clockDialMat);
          dial.position.set(cx + dx, 9.4, cz + dz);
          dial.rotation.y = ry;
          group.add(dial);
        });

        // Upper clock belfry pavilion + domed cap + brass spire
        const belfry = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 2.2, 8), stoneMat);
        belfry.position.set(cx, 12.1, cz);
        belfry.castShadow = true;
        const cupola = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.3, 8), domeCopperMat);
        cupola.position.set(cx, 14.3, cz);
        const finial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.1, 1.1, 8),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 }),
        );
        finial.position.set(cx, 15.8, cz);
        group.add(belfry, cupola, finial);

        // Turkish Flagpole (Ay-Yıldız) in Cumhuriyet Meydanı
        const fPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.12, 9.5, 8),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }),
        );
        fPole.position.set(cx - 11.5, 4.8, cz - 11.5);
        const fCloth = new THREE.Mesh(
          new THREE.PlaneGeometry(3.0, 1.9, 6, 2),
          new THREE.MeshBasicMaterial({ map: textures.turkishFlag, side: THREE.DoubleSide }),
        );
        fCloth.position.set(cx - 10.0, 8.6, cz - 11.5);
        flags.push(fCloth);
        group.add(fPole, fCloth);
        colliders.push({
          minX: cx - 11.78,
          maxX: cx - 11.22,
          minZ: cz - 11.78,
          maxZ: cz - 11.22,
          height: 9.8,
          label: 'flagpole',
        });

        // Antalya Atatürk Anıtı (Republic Square Bronze Equestrian Monument at cx-11.2, cz)
        const statX = cx - 11.2;
        const statZ = cz;
        const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b3528, metalness: 0.78, roughness: 0.28 });
        const statStep1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 4.6), darkStoneMat);
        statStep1.position.set(statX, 0.42, statZ);
        const statPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 3.4), stoneMat);
        statPedestal.position.set(statX, 1.85, statZ);
        statPedestal.castShadow = true;
        const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 2.2), bronzeMat);
        horseBody.position.set(statX, 3.85, statZ);
        const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.55), bronzeMat);
        horseNeck.rotation.x = -0.38;
        horseNeck.position.set(statX, 4.45, statZ + 0.95);
        const riderTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.25, 8), bronzeMat);
        riderTorso.position.set(statX, 4.85, statZ - 0.05);
        const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), bronzeMat);
        riderHead.position.set(statX, 5.65, statZ - 0.05);
        group.add(statStep1, statPedestal, horseBody, horseNeck, riderTorso, riderHead);
        [-0.32, 0.32].forEach((lx) => {
          [-0.75, 0.75].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 6), bronzeMat);
            leg.position.set(statX + lx, 3.32, statZ + lz);
            group.add(leg);
          });
        });

        colliders.push(
          {
            minX: cx - 4.6,
            maxX: cx + 4.6,
            minZ: cz - 4.6,
            maxZ: cz + 4.6,
            height: 16.0,
            label: 'saatKulesi',
          },
          {
            minX: statX - 2.3,
            maxX: statX + 2.3,
            minZ: statZ - 2.3,
            maxZ: statZ + 2.3,
            height: 6.2,
            label: 'ataturkAniti',
          },
        );

        palmPositions.push(
          { x: cx - 15.5, z: cz - 15.5, scale: 1.05 },
          { x: cx + 15.5, z: cz - 15.5, scale: 0.95 },
          { x: cx - 15.5, z: cz + 15.5, scale: 1.1 },
          { x: cx + 15.5, z: cz + 15.5, scale: 1.0 },
        );
        continue;
      }

      // Special Block 2: Pay 'n' Spray Arched Steel Garage (cx=90, cz=-30)
      if (bx === 3 && bz === 1) {
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x252a36, roughness: 0.45, metalness: 0.55 });
        const archRoof = new THREE.Mesh(
          new THREE.CylinderGeometry(9.6, 9.6, 20, 18, 1, false, -Math.PI * 0.5, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0x1a2438, roughness: 0.35, metalness: 0.45 }),
        );
        archRoof.rotation.x = Math.PI / 2;
        archRoof.rotation.z = Math.PI / 2;
        archRoof.scale.set(0.55, 1, 1);
        archRoof.position.set(cx, 4.4, cz);
        archRoof.castShadow = true;
        group.add(archRoof);

        const neonTrim = new THREE.Mesh(
          new THREE.TorusGeometry(9.2, 0.18, 8, 22, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 0.85 }),
        );
        neonTrim.scale.set(1, 0.55, 1);
        neonTrim.position.set(cx, 4.4, cz + 10.0);
        group.add(neonTrim);

        const neonTrimBack = neonTrim.clone();
        neonTrimBack.position.z = cz - 10.0;
        group.add(neonTrimBack);

        [
          [-8.6, -8.5],
          [8.6, -8.5],
          [-8.6, 8.5],
          [8.6, 8.5],
        ].forEach(([px, pz]) => {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 4.8, 12), pillarMat);
          p.position.set(cx + px, 2.4, cz + pz);
          p.castShadow = true;
          group.add(p);
          colliders.push({
            minX: cx + px - 0.65,
            maxX: cx + px + 0.65,
            minZ: cz + pz - 0.65,
            maxZ: cz + pz + 0.65,
            height: 5,
          });
        });

        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(12, 14),
          new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.25 }),
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(cx, 0.11, cz);
        group.add(pad);
        continue;
      }

      // Special Block 3: SOLARIS ARMS Weapon Shop (bx=2, bz=1 -> cx=30, cz=-30)
      if (bx === 2 && bz === 1) {
        const shopMat = new THREE.MeshStandardMaterial({ color: 0x1b1924, roughness: 0.46, metalness: 0.38 });
        const shopBody = new THREE.Mesh(createChamferedPrismGeo(26, 18, 8.2, 1.8), shopMat);
        shopBody.position.set(cx, 0.09, cz - 7);
        shopBody.castShadow = true;
        shopBody.receiveShadow = true;
        group.add(shopBody);

        const shopSign = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 3.5),
          new THREE.MeshBasicMaterial({ map: textures.weaponShopSign }),
        );
        shopSign.position.set(cx, 5.8, cz + 2.2);
        group.add(shopSign);

        const roofSign = new THREE.Mesh(
          new THREE.BoxGeometry(11, 2.2, 0.4),
          new THREE.MeshStandardMaterial({ color: 0xff3d7f, emissive: 0xff2a55, emissiveIntensity: 0.78 }),
        );
        roofSign.position.set(cx, 9.5, cz - 2);
        group.add(roofSign);

        // Warm illuminated storefront display windows
        const winGlowMat = new THREE.MeshStandardMaterial({
          color: 0xffd166,
          emissive: 0xff9f1c,
          emissiveIntensity: 0.42,
          roughness: 0.18,
        });
        [-6.4, 6.4].forEach((wx) => {
          const wPane = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.5), winGlowMat);
          wPane.position.set(cx + wx, 1.9, cz + 2.15);
          group.add(wPane);
        });

        const shopAwning = new THREE.Mesh(
          new THREE.BoxGeometry(16.5, 0.36, 3.8),
          new THREE.MeshStandardMaterial({ color: 0xff3d7f, emissive: 0xff2a55, emissiveIntensity: 0.38 }),
        );
        shopAwning.position.set(cx, 3.6, cz + 3.6);
        group.add(shopAwning);

        const shopPad = new THREE.Mesh(
          new THREE.RingGeometry(2.0, 2.6, 28),
          new THREE.MeshBasicMaterial({ color: 0xffbe0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
        );
        shopPad.rotation.x = -Math.PI / 2;
        shopPad.position.set(weaponShopPos.x, 0.12, weaponShopPos.z);
        group.add(shopPad);

        const shopFloor = new THREE.Mesh(
          new THREE.CircleGeometry(2.0, 24),
          new THREE.MeshBasicMaterial({ color: 0xff3d7f, transparent: true, opacity: 0.25 }),
        );
        shopFloor.rotation.x = -Math.PI / 2;
        shopFloor.position.set(weaponShopPos.x, 0.11, weaponShopPos.z);
        group.add(shopFloor);

        colliders.push({
          minX: cx - 13,
          maxX: cx + 13,
          minZ: cz - 16,
          maxZ: cz + 2,
          height: 8.5,
          label: 'weaponShop',
        });
        minimapBuildings.push({ x: cx, z: cz - 7, w: 26, d: 18 });
        palmPositions.push({ x: cx - 16, z: cz + 15, scale: 1.0 }, { x: cx + 16, z: cz + 15, scale: 1.0 });
        continue;
      }

      // Special Block 4: SOLARIS STYLE Clothing Boutique (bx=0, bz=1 -> cx=-90, cz=-30)
      if (bx === 0 && bz === 1) {
        const boutiqueMat = new THREE.MeshStandardMaterial({ color: 0x22172b, roughness: 0.38, metalness: 0.28 });
        const boutiqueBody = new THREE.Mesh(createChamferedPrismGeo(26, 18, 8.0, 1.8), boutiqueMat);
        boutiqueBody.position.set(cx, 0.09, cz - 7);
        boutiqueBody.castShadow = true;
        boutiqueBody.receiveShadow = true;
        group.add(boutiqueBody);

        const boutiqueSign = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 3.5),
          new THREE.MeshBasicMaterial({ map: textures.clothingShopSign }),
        );
        boutiqueSign.position.set(cx, 5.8, cz + 2.2);
        group.add(boutiqueSign);

        const roofSign = new THREE.Mesh(
          new THREE.BoxGeometry(11, 2.0, 0.4),
          new THREE.MeshStandardMaterial({ color: 0xff70a6, emissive: 0xff4d8d, emissiveIntensity: 0.78 }),
        );
        roofSign.position.set(cx, 9.4, cz - 2);
        group.add(roofSign);

        const boutiqueWinMat = new THREE.MeshStandardMaterial({
          color: 0xffb3d1,
          emissive: 0xff70a6,
          emissiveIntensity: 0.45,
          roughness: 0.14,
        });
        [-6.4, 6.4].forEach((wx) => {
          const wPane = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.7), boutiqueWinMat);
          wPane.position.set(cx + wx, 1.95, cz + 2.15);
          group.add(wPane);
        });

        const boutiqueAwning = new THREE.Mesh(
          new THREE.BoxGeometry(16.5, 0.36, 3.8),
          new THREE.MeshStandardMaterial({ color: 0xff70a6, emissive: 0xff4d8d, emissiveIntensity: 0.36 }),
        );
        boutiqueAwning.position.set(cx, 3.65, cz + 3.6);
        group.add(boutiqueAwning);

        const padRing = new THREE.Mesh(
          new THREE.RingGeometry(2.0, 2.6, 28),
          new THREE.MeshBasicMaterial({ color: 0xff70a6, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
        );
        padRing.rotation.x = -Math.PI / 2;
        padRing.position.set(clothingShopPos.x, 0.12, clothingShopPos.z);
        group.add(padRing);

        const padFloor = new THREE.Mesh(
          new THREE.CircleGeometry(2.0, 24),
          new THREE.MeshBasicMaterial({ color: 0xff70a6, transparent: true, opacity: 0.25 }),
        );
        padFloor.rotation.x = -Math.PI / 2;
        padFloor.position.set(clothingShopPos.x, 0.11, clothingShopPos.z);
        group.add(padFloor);

        colliders.push({
          minX: cx - 13,
          maxX: cx + 13,
          minZ: cz - 16,
          maxZ: cz + 2,
          height: 8.4,
          label: 'clothingShop',
        });
        minimapBuildings.push({ x: cx, z: cz - 7, w: 26, d: 18 });
        palmPositions.push({ x: cx - 16, z: cz + 15, scale: 1.0 }, { x: cx + 16, z: cz + 15, scale: 1.0 });
        continue;
      }

      // Special Block 5: SOLARIS CUTS Barber Shop (bx=1, bz=2 -> cx=-30, cz=30, facing North toward Palm Plaza)
      if (bx === 1 && bz === 2) {
        const barberMat = new THREE.MeshStandardMaterial({ color: 0x162030, roughness: 0.42, metalness: 0.35 });
        const barberBody = new THREE.Mesh(createChamferedPrismGeo(26, 18, 7.6, 1.8), barberMat);
        barberBody.position.set(cx, 0.09, cz + 7);
        barberBody.castShadow = true;
        barberBody.receiveShadow = true;
        group.add(barberBody);

        const barberSign = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 3.5),
          new THREE.MeshBasicMaterial({ map: textures.barberShopSign }),
        );
        barberSign.rotation.y = Math.PI;
        barberSign.position.set(cx, 5.6, cz - 2.2);
        group.add(barberSign);

        const roofSign = new THREE.Mesh(
          new THREE.BoxGeometry(11, 2.0, 0.4),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.78 }),
        );
        roofSign.position.set(cx, 9.0, cz + 2);
        group.add(roofSign);

        const barberWinMat = new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.42,
          roughness: 0.14,
        });
        [-6.4, 6.4].forEach((wx) => {
          const wPane = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.6), barberWinMat);
          wPane.rotation.y = Math.PI;
          wPane.position.set(cx + wx, 1.9, cz - 2.15);
          group.add(wPane);
        });

        const barberAwning = new THREE.Mesh(
          new THREE.BoxGeometry(16.5, 0.36, 3.8),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x38bdf8, emissiveIntensity: 0.35 }),
        );
        barberAwning.position.set(cx, 3.55, cz - 3.6);
        group.add(barberAwning);

        // Classic 3D Red-White-Blue Barber Poles flanking the entrance
        const poleChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
        const poleGlobeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xbae6fd, emissiveIntensity: 0.85 });
        const stripeColors = [0xef4444, 0xf8fafc, 0x2563eb];
        [-3.2, 3.2].forEach((px) => {
          const poleX = cx + px;
          const poleZ = cz - 2.55;
          const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 12), poleChromeMat);
          baseCap.position.set(poleX, 1.25, poleZ);
          const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.18, 12), poleChromeMat);
          topCap.position.set(poleX, 2.65, poleZ);
          const globe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), poleGlobeMat);
          globe.position.set(poleX, 2.86, poleZ);
          group.add(baseCap, topCap, globe);
          stripeColors.forEach((sc, si) => {
            const band = new THREE.Mesh(
              new THREE.CylinderGeometry(0.16, 0.16, 0.4, 14),
              new THREE.MeshStandardMaterial({ color: sc, emissive: sc, emissiveIntensity: 0.32, roughness: 0.25 }),
            );
            band.position.set(poleX, 1.54 + si * 0.4, poleZ);
            group.add(band);
          });
          colliders.push({
            minX: poleX - 0.28,
            maxX: poleX + 0.28,
            minZ: poleZ - 0.28,
            maxZ: poleZ + 0.28,
            height: 3.1,
            label: 'barberPole',
          });
        });

        const padRing = new THREE.Mesh(
          new THREE.RingGeometry(2.0, 2.6, 28),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
        );
        padRing.rotation.x = -Math.PI / 2;
        padRing.position.set(barberShopPos.x, 0.12, barberShopPos.z);
        group.add(padRing);

        const padFloor = new THREE.Mesh(
          new THREE.CircleGeometry(2.0, 24),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 }),
        );
        padFloor.rotation.x = -Math.PI / 2;
        padFloor.position.set(barberShopPos.x, 0.11, barberShopPos.z);
        group.add(padFloor);

        colliders.push({
          minX: cx - 13,
          maxX: cx + 13,
          minZ: cz - 2,
          maxZ: cz + 16,
          height: 8.0,
          label: 'barberShop',
        });
        minimapBuildings.push({ x: cx, z: cz + 7, w: 26, d: 18 });
        palmPositions.push({ x: cx - 16, z: cz - 15, scale: 1.0 }, { x: cx + 16, z: cz - 15, scale: 1.0 });
        continue;
      }

      // Special Block 5b: Tarihi Kaleiçi Mahallesi — Yivli Minare, Hadrian Kapısı & Cumbalı Konaklar (bx=0, bz=2 -> cx=-90, cz=30)
      if (bx === 0 && bz === 2) {
        const kaleiciCourtyard = new THREE.Mesh(
          createChamferedPrismGeo(40, 40, 0.14, 2.0),
          new THREE.MeshStandardMaterial({ color: 0xcabaa4, roughness: 0.85 }),
        );
        kaleiciCourtyard.position.set(cx, 0.06, cz);
        kaleiciCourtyard.receiveShadow = true;
        group.add(kaleiciCourtyard);

        const travertineMat = new THREE.MeshStandardMaterial({ color: 0xdfd3bf, roughness: 0.78 });
        const seljukBrickMat = new THREE.MeshStandardMaterial({ map: textures.yivliBrick, roughness: 0.76 });
        const leadDomeMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, metalness: 0.45, roughness: 0.48 });
        const kiremitMat = new THREE.MeshStandardMaterial({ map: textures.kiremitRoof, roughness: 0.78 });
        const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.84 });

        // 1. Yivli Minare & 6-Domed Seljuk Mosque (cx-8, cz-8 -> x=-98, z=22)
        const mx = cx - 8;
        const mz = cz - 9;
        const mosqueBase = new THREE.Mesh(createChamferedPrismGeo(15, 11, 5.2, 0.8), travertineMat);
        mosqueBase.position.set(mx + 2, 0.1, mz);
        mosqueBase.castShadow = true;
        mosqueBase.receiveShadow = true;
        group.add(mosqueBase);

        for (let dx = -3.8; dx <= 3.8; dx += 3.8) {
          for (let dz = -2.2; dz <= 2.2; dz += 4.4) {
            const dome = new THREE.Mesh(
              new THREE.SphereGeometry(1.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
              kiremitMat,
            );
            dome.position.set(mx + 2 + dx, 5.2, mz + dz);
            group.add(dome);
          }
        }

        // Fluted Yivli Minare Tower (x = cx-12, z = cz-2 -> x=-102, z=28)
        const minX = cx - 12.5;
        const minZ = cz - 2.5;
        const minPedestal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.8, 4.2), travertineMat);
        minPedestal.position.set(minX, 2.5, minZ);
        minPedestal.castShadow = true;
        const minOct = new THREE.Mesh(
          new THREE.CylinderGeometry(1.85, 2.15, 2.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x0ea5a3, roughness: 0.45 }),
        );
        minOct.position.set(minX, 5.9, minZ);
        const minCore = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 11.5, 16), seljukBrickMat);
        minCore.position.set(minX, 12.6, minZ);
        minCore.castShadow = true;
        group.add(minPedestal, minOct, minCore);

        // 8 Semicircular Flutes ("Yiv") around the minaret shaft
        for (let fi = 0; fi < 8; fi++) {
          const ang = (fi / 8) * Math.PI * 2;
          const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 11.2, 10), seljukBrickMat);
          flute.position.set(minX + Math.cos(ang) * 1.4, 12.5, minZ + Math.sin(ang) * 1.4);
          group.add(flute);
        }

        const serefe = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.75, 0.85, 16), travertineMat);
        serefe.position.set(minX, 18.6, minZ);
        const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 3.2, 14), seljukBrickMat);
        upperShaft.position.set(minX, 20.5, minZ);
        const kulah = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4.2, 14), leadDomeMat);
        kulah.position.set(minX, 24.1, minZ);
        const alem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.1, 1.2, 8),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }),
        );
        alem.position.set(minX, 26.6, minZ);
        group.add(serefe, upperShaft, kulah, alem);

        colliders.push(
          { minX: mx - 6, maxX: mx + 10, minZ: mz - 6, maxZ: mz + 6, height: 6.5, label: 'yivliMosque' },
          { minX: minX - 2.3, maxX: minX + 2.3, minZ: minZ - 2.3, maxZ: minZ + 2.3, height: 27, label: 'yivliMinare' },
        );
        minimapBuildings.push({ x: mx + 2, z: mz, w: 15, d: 11 }, { x: minX, z: minZ, w: 4.5, d: 4.5, round: true });

        // 2. Hadrian Kapısı (Üçkapılar / Triple-Arch Roman Marble Triumphal Gate at cx+8, cz+9 -> x=-82, z=39)
        const hgx = cx + 8;
        const hgz = cz + 9;
        const marbleMat = new THREE.MeshStandardMaterial({ color: 0xece3d3, roughness: 0.68 });
        const hadrianGateShape = new THREE.Shape();
        hadrianGateShape.moveTo(-6.6, 0);
        hadrianGateShape.lineTo(-4.95, 0);
        hadrianGateShape.lineTo(-4.95, 2.95);
        hadrianGateShape.absarc(-3.6, 2.95, 1.35, Math.PI, 0, true);
        hadrianGateShape.lineTo(-2.25, 0);
        hadrianGateShape.lineTo(-1.35, 0);
        hadrianGateShape.lineTo(-1.35, 2.95);
        hadrianGateShape.absarc(0, 2.95, 1.35, Math.PI, 0, true);
        hadrianGateShape.lineTo(1.35, 0);
        hadrianGateShape.lineTo(2.25, 0);
        hadrianGateShape.lineTo(2.25, 2.95);
        hadrianGateShape.absarc(3.6, 2.95, 1.35, Math.PI, 0, true);
        hadrianGateShape.lineTo(4.95, 0);
        hadrianGateShape.lineTo(6.6, 0);
        hadrianGateShape.lineTo(6.6, 5.8);
        hadrianGateShape.lineTo(-6.6, 5.8);
        hadrianGateShape.closePath();

        const gateArchGeo = new THREE.ExtrudeGeometry(hadrianGateShape, {
          depth: 2.2,
          bevelEnabled: true,
          bevelThickness: 0.08,
          bevelSize: 0.06,
          bevelSegments: 2,
          curveSegments: 16,
        });
        gateArchGeo.translate(0, 0, -1.1);
        const gateArchMesh = new THREE.Mesh(gateArchGeo, marbleMat);
        gateArchMesh.position.set(hgx, 0.14, hgz);
        gateArchMesh.castShadow = true;
        gateArchMesh.receiveShadow = true;
        group.add(gateArchMesh);

        // Roman Marble Flagstone Avenue passing right under the three arches
        const gatePaving = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.12, 8.4), marbleMat);
        gatePaving.position.set(hgx, 0.14, hgz);
        gatePaving.receiveShadow = true;
        group.add(gatePaving);

        // Corinthian Marble Columns + Plinths + Capitals on BOTH North and South facades
        const pierOffsets = [-5.45, -1.8, 1.8, 5.45];
        pierOffsets.forEach((px) => {
          [-1.45, 1.45].forEach((pz) => {
            const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.8, 0.85), travertineMat);
            plinth.position.set(hgx + px, 0.54, hgz + pz);
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 4.3, 12), marbleMat);
            col.position.set(hgx + px, 3.05, hgz + pz);
            col.castShadow = true;
            const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.25, 0.45, 10), marbleMat);
            capital.position.set(hgx + px, 5.4, hgz + pz);
            group.add(plinth, col, capital);
          });
          colliders.push({
            minX: hgx + px - 0.58,
            maxX: hgx + px + 0.58,
            minZ: hgz - 1.5,
            maxZ: hgz + 1.5,
            height: 6.8,
          });
        });

        // Stepped Entablature Cornice + Carved Roman Inscription Plaques (North & South faces)
        const entablature = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.15, 3.2), marbleMat);
        entablature.position.set(hgx, 6.45, hgz);
        entablature.castShadow = true;
        group.add(entablature);

        const hadrianPlaqueMat = new THREE.MeshBasicMaterial({ map: textures.hadrianInscription });
        [-1.62, 1.62].forEach((pz, pi) => {
          const plaque = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.0), hadrianPlaqueMat);
          plaque.position.set(hgx, 6.45, hgz + pz);
          if (pi === 0) plaque.rotation.y = Math.PI;
          group.add(plaque);
        });

        // Twin Historical Stone Flanking Towers (Julia Sancta South Tower & Seljuk North Tower)
        [-7.8, 7.8].forEach((tx, ti) => {
          const tH = ti === 0 ? 8.8 : 9.6;
          const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, tH, 3.8), ashlarMat);
          tower.position.set(hgx + tx, tH * 0.5 + 0.14, hgz);
          tower.castShadow = true;
          tower.receiveShadow = true;
          group.add(tower);
          for (let mx = -1.1; mx <= 1.1; mx += 1.1) {
            [-1.55, 1.55].forEach((mz) => {
              const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.7, 0.55), ashlarMat);
              merlon.position.set(hgx + tx + mx, tH + 0.45, hgz + mz);
              group.add(merlon);
            });
          }
        });
        colliders.push(
          { minX: hgx - 9.5, maxX: hgx - 6.1, minZ: hgz - 1.9, maxZ: hgz + 1.9, height: 9.8, label: 'hadrianTowerL' },
          { minX: hgx + 6.1, maxX: hgx + 9.5, minZ: hgz - 1.9, maxZ: hgz + 1.9, height: 10.4, label: 'hadrianTowerR' },
        );
        minimapBuildings.push({ x: hgx, z: hgz, w: 18.6, d: 3.8 });

        // 3. Kaleiçi Ottoman Timber-Framed Konak Houses with Red Kiremit Roofs (cx-9, cz+11)
        const konakConfigs: [number, number, number, number][] = [
          [cx - 11, cz + 11, 8.5, 7.2],
          [cx + 10, cz - 10, 9.2, 7.8],
        ];
        konakConfigs.forEach(([kx, kz, kw, kd]) => {
          const kGround = new THREE.Mesh(new THREE.BoxGeometry(kw, 3.0, kd), travertineMat);
          kGround.position.set(kx, 1.6, kz);
          kGround.castShadow = true;
          const kUpper = new THREE.Mesh(
            new THREE.BoxGeometry(kw + 0.9, 3.1, kd + 0.9),
            new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.72 }),
          );
          kUpper.position.set(kx, 4.6, kz);
          kUpper.castShadow = true;
          const kTrim = new THREE.Mesh(new THREE.BoxGeometry(kw + 1.0, 0.28, kd + 1.0), timberMat);
          kTrim.position.set(kx, 3.15, kz);
          const kRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(kw, kd) * 0.78, 2.4, 4), kiremitMat);
          kRoof.rotation.y = Math.PI / 4;
          kRoof.position.set(kx, 7.3, kz);
          kRoof.castShadow = true;
          group.add(kGround, kUpper, kTrim, kRoof);
          colliders.push({
            minX: kx - kw * 0.52,
            maxX: kx + kw * 0.52,
            minZ: kz - kd * 0.52,
            maxZ: kz + kd * 0.52,
            height: 8.5,
            label: 'kaleiciKonak',
          });
          minimapBuildings.push({ x: kx, z: kz, w: kw, d: kd });
        });

        palmPositions.push({ x: cx - 16, z: cz + 2, scale: 0.9 }, { x: cx + 16, z: cz - 2, scale: 0.95 });
        continue;
      }

      // Special Block 6: Karaalioğlu Parkı & Reflecting Lake (bx=2, bz=4 -> cx=30, cz=150)
      if (bx === 2 && bz === 4) {
        const parkGrass = new THREE.Mesh(
          createChamferedPrismGeo(40, 40, 0.12, 2.0),
          new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.92 }),
        );
        parkGrass.position.set(cx, 0.08, cz);
        parkGrass.receiveShadow = true;
        group.add(parkGrass);

        const parkPathH = new THREE.Mesh(
          new THREE.BoxGeometry(40, 0.06, 4.2),
          new THREE.MeshStandardMaterial({ color: 0xd6cab8, roughness: 0.78 }),
        );
        parkPathH.position.set(cx, 0.19, cz);
        parkPathH.receiveShadow = true;
        const parkPathV = new THREE.Mesh(
          new THREE.BoxGeometry(4.2, 0.06, 40),
          new THREE.MeshStandardMaterial({ color: 0xd6cab8, roughness: 0.78 }),
        );
        parkPathV.position.set(cx, 0.19, cz);
        parkPathV.receiveShadow = true;
        group.add(parkPathH, parkPathV);

        const parkPond = new THREE.Mesh(
          new THREE.CylinderGeometry(8.5, 8.8, 0.14, 28),
          new THREE.MeshPhysicalMaterial({ color: 0x0ea5a3, roughness: 0.06, clearcoat: 1.0, metalness: 0.32 }),
        );
        parkPond.position.set(cx, 0.18, cz);
        group.add(parkPond);

        // Karaalioğlu Stone Mirador Gazebo with Terracotta Kiremit Roof
        const gazeboRoof = new THREE.Mesh(
          new THREE.ConeGeometry(4.0, 2.3, 8),
          new THREE.MeshStandardMaterial({ map: textures.kiremitRoof, roughness: 0.72 }),
        );
        gazeboRoof.position.set(cx - 12, 4.0, cz - 12);
        gazeboRoof.castShadow = true;
        const gazeboBase = new THREE.Mesh(
          new THREE.CylinderGeometry(3.3, 3.5, 0.4, 8),
          new THREE.MeshStandardMaterial({ color: 0xe5ddd0, roughness: 0.7 }),
        );
        gazeboBase.position.set(cx - 12, 0.25, cz - 12);
        group.add(gazeboRoof, gazeboBase);
        for (let gi = 0; gi < 4; gi++) {
          const ga = (gi / 4) * Math.PI * 2 + Math.PI / 4;
          const gcx = cx - 12 + Math.cos(ga) * 2.5;
          const gcz = cz - 12 + Math.sin(ga) * 2.5;
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.2, 2.7, 8),
            new THREE.MeshStandardMaterial({ color: 0xeae1d4, roughness: 0.65 }),
          );
          col.position.set(gcx, 1.65, gcz);
          group.add(col);
          colliders.push({
            minX: gcx - 0.25,
            maxX: gcx + 0.25,
            minZ: gcz - 0.25,
            maxZ: gcz + 0.25,
            height: 4.6,
            label: 'gazeboPillar',
          });
        }
        colliders.push({
          minX: cx - 15.6,
          maxX: cx - 8.4,
          minZ: cz - 15.6,
          maxZ: cz - 8.4,
          minY: 3.0,
          height: 5.5,
          label: 'gazeboRoof',
        });

        palmPositions.push(
          { x: cx - 14, z: cz + 14, scale: 1.1 },
          { x: cx + 14, z: cz - 14, scale: 1.05 },
          { x: cx + 14, z: cz + 14, scale: 1.15 },
          { x: cx - 15, z: cz - 6, scale: 0.95 },
          { x: cx + 6, z: cz - 15, scale: 1.0 },
        );
        continue;
      }

      // Special Block 7: Antalya Arena / Corendon Airlines Park (bx=4, bz=3 -> cx=150, cz=90)
      if (bx === 4 && bz === 3) {
        const bowlOuter = new THREE.Mesh(
          new THREE.CylinderGeometry(20.5, 22.0, 9.5, 28, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.2, side: THREE.DoubleSide }),
        );
        bowlOuter.position.set(cx, 4.8, cz);
        bowlOuter.castShadow = true;
        bowlOuter.receiveShadow = true;
        group.add(bowlOuter);

        // Antalyaspor White & Crimson Red Arena Canopy Ring
        const bowlRedStripe = new THREE.Mesh(
          new THREE.CylinderGeometry(20.8, 21.1, 1.6, 28, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, side: THREE.DoubleSide }),
        );
        bowlRedStripe.position.set(cx, 8.6, cz);
        group.add(bowlRedStripe);

        const bowlRim = new THREE.Mesh(
          new THREE.TorusGeometry(20.2, 1.35, 10, 28),
          glassCurtainMat,
        );
        bowlRim.rotation.x = Math.PI / 2;
        bowlRim.position.set(cx, 9.6, cz);
        group.add(bowlRim);

        const stadiumPitch = new THREE.Mesh(
          new THREE.CylinderGeometry(15.5, 15.5, 0.2, 24),
          new THREE.MeshStandardMaterial({ color: 0x2e8b46, roughness: 0.88 }),
        );
        stadiumPitch.position.set(cx, 0.12, cz);
        stadiumPitch.receiveShadow = true;
        group.add(stadiumPitch);

        const floodLightMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff3c4,
          emissiveIntensity: 1.8,
        });
        nightAccentMats.push(floodLightMat);
        [
          [-16, -16],
          [16, -16],
          [-16, 16],
          [16, 16],
        ].forEach(([fx, fz]) => {
          const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 16, 8), acMat);
          pylon.position.set(cx + fx, 8, cz + fz);
          const bank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 0.6), floodLightMat);
          bank.position.set(cx + fx, 16.2, cz + fz);
          bank.lookAt(cx, 0, cz);
          group.add(pylon, bank);
        });

        colliders.push({
          minX: cx - 21,
          maxX: cx + 21,
          minZ: cz - 21,
          maxZ: cz + 21,
          height: 11,
          label: 'stadium',
        });
        minimapBuildings.push({ x: cx, z: cz, w: 41, d: 41, round: true });
        continue;
      }

      // Standard Urban Blocks: Sculpted Architectural Archetypes (Taller Financial Towers in East Downtown bx=4)
      const isFinancialDistrict = bx === 4 && (bz === 1 || bz === 2);
      const subLayouts: [number, number, number, number][] =
        rand() > 0.45
          ? [
              [-9.5, -9.5, 16, 16],
              [9.5, -9.5, 16, 16],
              [0, 9.5, 34, 15],
            ]
          : [
              [-9.5, 0, 16, 34],
              [9.5, -8.5, 16, 17],
              [9.5, 9.5, 16, 15],
            ];

      subLayouts.forEach(([ox, oz, bw, bd], bIdx) => {
        const h = isFinancialDistrict ? 32 + Math.floor(rand() * 32) : 11 + Math.floor(rand() * 28);
        const bMat = facadeMats[Math.floor(rand() * facadeMats.length)];

        const bGroup = new THREE.Group();
        bGroup.position.set(cx + ox, 0.09, cz + oz);

        const archetype = isFinancialDistrict ? bIdx % 2 : (bx * 3 + bz + bIdx) % 4;
        const isSquareFootprint = Math.abs(bw - bd) < 2.5;

        if (archetype === 1 && isSquareFootprint) {
          // Archetype 1: Curved Cylindrical Glass Curtain-Wall Skyscraper
          const rad = bw * 0.48;
          const podiumH = 4.2;
          const podium = new THREE.Mesh(createChamferedPrismGeo(bw, bd, podiumH, 2.2), bMat);
          podium.castShadow = true;
          podium.receiveShadow = true;
          bGroup.add(podium);

          const tower = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, h - podiumH, 24), bMat);
          tower.position.y = podiumH + (h - podiumH) * 0.5;
          tower.castShadow = true;
          tower.receiveShadow = true;
          bGroup.add(tower);

          // Metallic horizontal architectural bands & glass crown
          for (let ry = podiumH + 4; ry < h - 1; ry += 5.5) {
            const band = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.96, rad * 0.96, 0.35, 24), acMat);
            band.position.y = ry;
            bGroup.add(band);
          }
          const crown = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.78, rad * 0.92, 1.8, 24), glassCurtainMat);
          crown.position.y = h + 0.9;
          bGroup.add(crown);

          if (h > 25) {
            const helipad = new THREE.Mesh(
              new THREE.RingGeometry(2.2, 2.7, 20),
              new THREE.MeshBasicMaterial({ color: 0xffbe0b, side: THREE.DoubleSide }),
            );
            helipad.rotation.x = -Math.PI / 2;
            helipad.position.y = h + 1.82;
            bGroup.add(helipad);
          }

          minimapBuildings.push({ x: cx + ox, z: cz + oz, w: bw, d: bd, round: true });
        } else if (archetype === 0) {
          // Archetype 0: Tiered Setback Art-Deco Tower with Spire
          const h1 = h * 0.56;
          const h2 = h * 0.3;
          const h3 = h * 0.14;

          const base = new THREE.Mesh(createChamferedPrismGeo(bw, bd, h1, 1.8), bMat);
          base.castShadow = true;
          base.receiveShadow = true;
          bGroup.add(base);

          const mid = new THREE.Mesh(createChamferedPrismGeo(bw * 0.82, bd * 0.82, h2, 1.5), bMat);
          mid.position.y = h1;
          mid.castShadow = true;
          mid.receiveShadow = true;
          bGroup.add(mid);

          const top = new THREE.Mesh(createChamferedPrismGeo(bw * 0.6, bd * 0.6, h3, 1.2), glassCurtainMat);
          top.position.y = h1 + h2;
          top.castShadow = true;
          bGroup.add(top);

          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.32, 4.5, 10), acMat);
          spire.position.y = h + 2.25;
          bGroup.add(spire);

          minimapBuildings.push({ x: cx + ox, z: cz + oz, w: bw, d: bd });
        } else {
          // Archetype 2 & 3: Chamfered Tower with Street Awning, Balcony Ledges & Rooftop Penthouse
          const body = new THREE.Mesh(createChamferedPrismGeo(bw, bd, h, 2.0), bMat);
          body.castShadow = true;
          body.receiveShadow = true;
          bGroup.add(body);

          // Ground-floor awning canopy
          const awning = new THREE.Mesh(createChamferedPrismGeo(bw + 1.2, bd + 1.2, 0.32, 2.2), awningMat);
          awning.position.y = 3.6;
          bGroup.add(awning);

          // Chamfered parapet cap & real Antalya rooftop (terracotta kiremit pitched roof or Turkish solar water heater tanks!)
          if (h < 22 && rand() > 0.45) {
            const pitchRoof = new THREE.Mesh(
              new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 2.8, 4),
              kiremitRoofMat,
            );
            pitchRoof.rotation.y = Math.PI / 4;
            pitchRoof.position.y = h + 1.4;
            pitchRoof.castShadow = true;
            bGroup.add(pitchRoof);
          } else {
            const cap = new THREE.Mesh(createChamferedPrismGeo(bw + 0.5, bd + 0.5, 0.75, 2.0), roofMat);
            cap.position.y = h;
            bGroup.add(cap);

            // Iconic Turkish Antalya rooftop solar water heaters ("Güneş Enerjisi")
            [-bw * 0.18, bw * 0.18].forEach((sx) => {
              const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.2, 10), solarTankMat);
              tank.rotation.z = Math.PI / 2;
              tank.position.set(sx, h + 1.55, -bd * 0.12);
              const collector = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.8), solarPanelMat);
              collector.rotation.x = 0.42;
              collector.position.set(sx, h + 1.05, -bd * 0.12 + 1.0);
              bGroup.add(tank, collector);
            });
          }

          minimapBuildings.push({ x: cx + ox, z: cz + oz, w: bw, d: bd });
        }

        // Subtle warm architectural accent on select towers
        if (rand() > 0.72) {
          const signMat = neonAccentMats[Math.floor(rand() * neonAccentMats.length)];
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(bw * 0.52, 0.72, 0.24),
            signMat,
          );
          sign.position.set(0, h + 1.0, bd * 0.36);
          bGroup.add(sign);
        }

        group.add(bGroup);

        colliders.push({
          minX: cx + ox - bw * 0.5,
          maxX: cx + ox + bw * 0.5,
          minZ: cz + oz - bd * 0.5,
          maxZ: cz + oz + bd * 0.5,
          height: h,
        });
      });

      palmPositions.push(
        { x: cx - 19, z: cz, scale: 0.9 + rand() * 0.25 },
        { x: cx + 19, z: cz, scale: 0.9 + rand() * 0.25 },
      );
    }
  }

  // Coastal boardwalk palms & beach umbrellas / boulders
  for (let pz = -130; pz <= 130; pz += 26) {
    palmPositions.push({ x: -133, z: pz, scale: 1.0 + rand() * 0.25 });
  }

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5752, roughness: 0.9 });
  for (let i = 0; i < 12; i++) {
    const rz = -135 + i * 24 + (rand() - 0.5) * 8;
    if (Math.abs(rz) < 12) continue; // Keep pier entrance clear
    const rad = 1.4 + rand() * 1.4;
    const rx = -188 - rand() * 8;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), rockMat);
    rock.scale.set(1.3, 0.65, 1.1);
    rock.position.set(rx, 0.12, rz);
    rock.rotation.set(rand(), rand(), rand());
    group.add(rock);
    colliders.push({
      minX: rx - rad * 1.15,
      maxX: rx + rad * 1.15,
      minZ: rz - rad * 1.0,
      maxZ: rz + rad * 1.0,
      height: 1.9,
      label: 'beachRock',
    });
  }

  const umbrellaColors = [0xe30a17, 0x0ea5e9, 0xffbe0b, 0x2ec4b6];
  const umbrellaMats = umbrellaColors.map(
    (uc) => new THREE.MeshStandardMaterial({ color: uc, roughness: 0.65 }),
  );
  const loungerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  for (let i = 0; i < 10; i++) {
    const uz = -118 + i * 24;
    if (Math.abs(uz) < 10) continue;
    const ux = -154 - (i % 2) * 9;
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), woodMat);
    uPole.position.set(ux, 1.1, uz);
    const uCap = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.65, 12),
      umbrellaMats[i % umbrellaMats.length],
    );
    uCap.position.set(ux, 2.25, uz);
    colliders.push({
      minX: ux - 0.22,
      maxX: ux + 0.22,
      minZ: uz - 0.22,
      maxZ: uz + 0.22,
      height: 2.5,
      label: 'umbrellaPole',
    });
    // Konyaaltı white beach sun loungers flanking each umbrella
    [-1.15, 1.15].forEach((lz) => {
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.72), loungerMat);
      lounger.position.set(ux - 0.3, 0.14, uz + lz);
      group.add(lounger);
      colliders.push({
        minX: ux - 1.32,
        maxX: ux + 0.72,
        minZ: uz + lz - 0.38,
        maxZ: uz + lz + 0.38,
        height: 0.38,
        label: 'lounger',
      });
    });
    group.add(uPole, uCap);
  }

  // Antalya Narenciye (Citrus Orange Trees) around Karaalioğlu Park, Kaleiçi & Cumhuriyet Meydanı
  const orangeTreeCoords: [number, number][] = [
    [16, 136], [44, 136], [16, 164], [44, 164],
    [-82, 18], [-98, 16], [-76, 28], [-104, 34],
    [-40, -18], [-20, -18], [-40, -42], [-20, -42],
  ];
  const citrusFolMat = new THREE.MeshStandardMaterial({ color: 0x2d7a36, roughness: 0.76 });
  const orangeFruitMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  orangeTreeCoords.forEach(([ox, oz]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 7), woodMat);
    trunk.position.set(ox, 0.95, oz);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), citrusFolMat);
    canopy.position.set(ox, 2.45, oz);
    group.add(trunk, canopy);
    colliders.push({
      minX: ox - 0.42,
      maxX: ox + 0.42,
      minZ: oz - 0.42,
      maxZ: oz + 0.42,
      height: 3.7,
      label: 'citrusTree',
    });
    for (let fi = 0; fi < 4; fi++) {
      const fa = (fi / 4) * Math.PI * 2 + ox;
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), orangeFruitMat);
      fruit.position.set(ox + Math.cos(fa) * 1.12, 2.25 + (fi % 2) * 0.45, oz + Math.sin(fa) * 1.12);
      group.add(fruit);
    }
  });

  // 6. Instanced Curved Palm Trees
  const palmCount = palmPositions.length;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.2, 0.05),
    new THREE.Vector3(0.42, 4.5, -0.05),
    new THREE.Vector3(0.18, 6.4, 0),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 8, 0.25, 8, false);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4d38, roughness: 0.92 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);

  const frondBlades: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 7; f++) {
    const angle = (f / 7) * Math.PI * 2;
    const blade = new THREE.BoxGeometry(0.68, 0.09, 2.85, 1, 1, 4);
    const pos = blade.attributes.position;
    for (let vi = 0; vi < pos.count; vi++) {
      const z = pos.getZ(vi);
      const t = (z + 1.425) / 2.85;
      const archY = Math.sin(t * Math.PI * 0.85) * 0.55 - t * t * 0.95;
      const taper = 1 - Math.abs(t - 0.35) * 0.72;
      pos.setX(vi, pos.getX(vi) * Math.max(0.18, taper));
      pos.setY(vi, pos.getY(vi) + archY);
      pos.setZ(vi, z + 1.425);
    }
    blade.computeVertexNormals();
    blade.rotateY(angle);
    blade.translate(0.18, 6.4, 0);
    frondBlades.push(blade);
  }
  const frondGeo = mergeGeometries(frondBlades);
  frondBlades.forEach((b) => b.dispose());
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x3b944f, roughness: 0.68 });
  const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmCount);
  frondInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  palmPositions.forEach((p, idx) => {
    const yaw = rand() * Math.PI * 2;
    dummy.position.set(p.x, 0.08, p.z);
    dummy.rotation.set((rand() - 0.5) * 0.08, yaw, (rand() - 0.5) * 0.08);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    frondInst.setMatrixAt(idx, dummy.matrix);

    cColor.setHSL(0.32 + (rand() - 0.5) * 0.04, 0.52, 0.38 + (rand() - 0.5) * 0.08);
    frondInst.setColorAt(idx, cColor);

    const trunkRad = 0.34 * p.scale;
    colliders.push({
      minX: p.x - trunkRad,
      maxX: p.x + trunkRad,
      minZ: p.z - trunkRad,
      maxZ: p.z + trunkRad,
      height: 7.0 * p.scale,
      label: 'palmTree',
    });
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  frondInst.computeBoundingSphere();
  group.add(trunkInst, frondInst);

  // 7. Instanced Curved Street Lamps + Warm Ground Light Pools
  const lampCount = lampPositions.length;
  const lampCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 4.6, 0),
    new THREE.Vector3(0.45, 5.55, 0),
    new THREE.Vector3(1.15, 5.45, 0),
  ]);
  const poleGeo = new THREE.TubeGeometry(lampCurve, 10, 0.11, 8, false);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262b36, metalness: 0.78, roughness: 0.28 });
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);

  const bulbGeo = new THREE.SphereGeometry(0.24, 10, 8);
  bulbGeo.scale(1.4, 0.55, 0.9);
  bulbGeo.translate(1.12, 5.38, 0);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff1c4,
    emissive: 0xffc864,
    emissiveIntensity: 1.85,
  });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);

  const haloGeoA = new THREE.PlaneGeometry(2.8, 2.8);
  haloGeoA.translate(1.12, 5.32, 0);
  const haloGeoB = new THREE.PlaneGeometry(2.8, 2.8);
  haloGeoB.rotateY(Math.PI / 2);
  haloGeoB.translate(1.12, 5.32, 0);
  const haloGeo = mergeGeometries([haloGeoA, haloGeoB]);
  haloGeoA.dispose();
  haloGeoB.dispose();
  const haloMat = new THREE.MeshBasicMaterial({
    map: textures.lampGlow,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    opacity: 0.38,
  });
  const haloInst = new THREE.InstancedMesh(haloGeo, haloMat, lampCount);

  const poolGeo = new THREE.PlaneGeometry(8.8, 8.8);
  poolGeo.rotateX(-Math.PI / 2);
  poolGeo.translate(1.1, 0.03, 0);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.lampGlow,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.26,
  });
  const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, lampCount);

  lampPositions.forEach((lp, idx) => {
    dummy.position.set(lp.x, 0.08, lp.z);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);
    bulbInst.setMatrixAt(idx, dummy.matrix);
    haloInst.setMatrixAt(idx, dummy.matrix);
    poolInst.setMatrixAt(idx, dummy.matrix);
    colliders.push({
      minX: lp.x - 0.22,
      maxX: lp.x + 0.22,
      minZ: lp.z - 0.22,
      maxZ: lp.z + 0.22,
      height: 5.7,
      label: 'streetLamp',
    });
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  haloInst.instanceMatrix.needsUpdate = true;
  poolInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  haloInst.computeBoundingSphere();
  poolInst.computeBoundingSphere();
  group.add(poleInst, bulbInst, haloInst, poolInst);

  // 7b. Cantilevered Dual-Axis Traffic Signals at Central Intersections + Physical STOP ("DUR") Signs at Perimeter Intersections
  const signalCoords = [-60, 0, 60, 120];
  const sigPoleMat = new THREE.MeshStandardMaterial({ color: 0x1d212b, metalness: 0.8, roughness: 0.28 });
  const sigHousingMat = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.5 });
  const evenNS = new THREE.MeshStandardMaterial({ color: 0x2ec4b6, emissive: 0x00f5d4, emissiveIntensity: 1.15 });
  const evenEW = new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff2a55, emissiveIntensity: 1.15 });
  const oddNS = new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff2a55, emissiveIntensity: 1.15 });
  const oddEW = new THREE.MeshStandardMaterial({ color: 0x2ec4b6, emissive: 0x00f5d4, emissiveIntensity: 1.15 });

  for (const sx of signalCoords) {
    for (const sz of signalCoords) {
      const sg = new THREE.Group();
      sg.position.set(sx + 8.8, 0.08, sz + 8.8);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.8, 8), sigPoleMat);
      mast.position.y = 2.9;
      // N-S cantilever arm extending over X lane
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 5.2, 8), sigPoleMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(-2.5, 5.55, 0);
      const boxNS = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.36), sigHousingMat);
      boxNS.position.set(-3.8, 5.3, 0);
      // E-W cantilever arm extending over Z lane
      const armEW = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 5.2, 8), sigPoleMat);
      armEW.rotation.x = Math.PI / 2;
      armEW.position.set(0, 5.55, -2.5);
      const boxEW = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 1.15), sigHousingMat);
      boxEW.position.set(0, 5.3, -3.8);

      const isEven = Math.abs(Math.round((sx + sz) / 60)) % 2 === 0;
      const nsMat = isEven ? evenNS : oddNS;
      const ewMat = isEven ? evenEW : oddEW;

      const ledNSFront = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), nsMat);
      ledNSFront.position.set(-3.8, 5.3, 0.19);
      const ledNSBack = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), nsMat);
      ledNSBack.position.set(-3.8, 5.3, -0.19);

      const ledEWRight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), ewMat);
      ledEWRight.position.set(0.19, 5.3, -3.8);
      const ledEWLeft = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), ewMat);
      ledEWLeft.position.set(-0.19, 5.3, -3.8);

      sg.add(mast, arm, boxNS, ledNSFront, ledNSBack, armEW, boxEW, ledEWRight, ledEWLeft);
      group.add(sg);
      colliders.push({
        minX: sx + 8.8 - 0.24,
        maxX: sx + 8.8 + 0.24,
        minZ: sz + 8.8 - 0.24,
        maxZ: sz + 8.8 + 0.24,
        height: 5.9,
        label: 'trafficSignal',
      });
    }
  }

  // Physical Octagonal STOP ("DUR") Signs at all perimeter intersections (-120 or 180)
  const stopIntersections: { x: number; z: number }[] = [];
  const stopSignPlacements: { x: number; z: number; rotY: number }[] = [];
  for (const sx of ROAD_COORDS) {
    for (const sz of ROAD_COORDS) {
      if (sx === -120 || sx === 180 || sz === -120 || sz === 180) {
        stopIntersections.push({ x: sx, z: sz });
        stopSignPlacements.push(
          { x: sx + 8.7, z: sz + 8.7, rotY: 0 },
          { x: sx - 8.7, z: sz - 8.7, rotY: Math.PI },
        );
      }
    }
  }
  const stopCanvas = document.createElement('canvas');
  stopCanvas.width = 128;
  stopCanvas.height = 128;
  const sCtx = stopCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#c81e2b';
    sCtx.fillRect(0, 0, 128, 128);
    sCtx.strokeStyle = '#ffffff';
    sCtx.lineWidth = 8;
    sCtx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const px = 64 + Math.cos(a) * 56;
      const py = 64 + Math.sin(a) * 56;
      if (k === 0) sCtx.moveTo(px, py);
      else sCtx.lineTo(px, py);
    }
    sCtx.closePath();
    sCtx.stroke();
    sCtx.fillStyle = '#ffffff';
    sCtx.font = 'bold 34px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText('DUR', 64, 66);
  }
  const stopTex = new THREE.CanvasTexture(stopCanvas);
  stopTex.colorSpace = THREE.SRGBColorSpace;
  const stopPostGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.55, 8);
  stopPostGeo.translate(0, 1.275, 0);
  const stopPostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.35 });
  const stopPlateGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 8);
  stopPlateGeo.rotateX(Math.PI / 2);
  stopPlateGeo.rotateZ(Math.PI / 8);
  stopPlateGeo.translate(0, 2.48, 0);
  const stopPlateMat = new THREE.MeshStandardMaterial({ map: stopTex, roughness: 0.36, metalness: 0.15 });
  const stopPostInst = new THREE.InstancedMesh(stopPostGeo, stopPostMat, stopSignPlacements.length);
  const stopPlateInst = new THREE.InstancedMesh(stopPlateGeo, stopPlateMat, stopSignPlacements.length);
  stopSignPlacements.forEach((sp, idx) => {
    dummy.position.set(sp.x, 0.08, sp.z);
    dummy.rotation.set(0, sp.rotY, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stopPostInst.setMatrixAt(idx, dummy.matrix);
    stopPlateInst.setMatrixAt(idx, dummy.matrix);
  });
  stopPostInst.instanceMatrix.needsUpdate = true;
  stopPlateInst.instanceMatrix.needsUpdate = true;
  stopPostInst.computeBoundingSphere();
  stopPlateInst.computeBoundingSphere();
  group.add(stopPostInst, stopPlateInst);

  // Subtle Reflective Cat's-Eye Lane Studs along avenues
  const studPositions: [number, number][] = [];
  for (const r of ROAD_COORDS) {
    for (let s = -108; s <= 168; s += 20) {
      if (Math.abs(Math.abs(s) - 60) < 10 || Math.abs(s) < 10 || Math.abs(s - 120) < 10 || Math.abs(s - 180) < 10 || Math.abs(s + 120) < 10) continue;
      studPositions.push([r, s], [s, r]);
    }
  }
  const studGeo = new THREE.BoxGeometry(0.2, 0.04, 0.2);
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xd4a24e,
    emissive: 0xaa6c1e,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const studInst = new THREE.InstancedMesh(studGeo, studMat, studPositions.length);
  studPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0.02, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    studInst.setMatrixAt(idx, dummy.matrix);
  });
  studInst.instanceMatrix.needsUpdate = true;
  studInst.computeBoundingSphere();
  group.add(studInst);

  // 7c. Instanced Urban Fire Hydrants & Coastal Boardwalk Benches
  const hydrantPositions: [number, number][] = [];
  for (let bx = 0; bx < 5; bx++) {
    for (let bz = 0; bz < 5; bz++) {
      const hcx = (ROAD_COORDS[bx] + ROAD_COORDS[bx + 1]) * 0.5;
      const hcz = (ROAD_COORDS[bz] + ROAD_COORDS[bz + 1]) * 0.5;
      hydrantPositions.push([hcx - 19.6, hcz + 14.5], [hcx + 19.6, hcz - 14.5]);
    }
  }
  const hydBody = new THREE.CylinderGeometry(0.16, 0.18, 0.62, 10);
  hydBody.translate(0, 0.31, 0);
  const hydCap = new THREE.SphereGeometry(0.16, 10, 8);
  hydCap.translate(0, 0.64, 0);
  const hydNozzle = new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8);
  hydNozzle.rotateZ(Math.PI / 2);
  hydNozzle.translate(0, 0.44, 0);
  const hydGeo = mergeGeometries([hydBody, hydCap, hydNozzle]);
  hydBody.dispose();
  hydCap.dispose();
  hydNozzle.dispose();
  const hydMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.36, metalness: 0.42 });
  const hydInst = new THREE.InstancedMesh(hydGeo, hydMat, hydrantPositions.length);
  hydrantPositions.forEach(([hx, hz], idx) => {
    dummy.position.set(hx, 0.08, hz);
    dummy.rotation.set(0, (idx % 4) * (Math.PI * 0.5), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    hydInst.setMatrixAt(idx, dummy.matrix);
    colliders.push({
      minX: hx - 0.25,
      maxX: hx + 0.25,
      minZ: hz - 0.25,
      maxZ: hz + 0.25,
      height: 0.85,
      label: 'hydrant',
    });
  });
  hydInst.instanceMatrix.needsUpdate = true;
  hydInst.computeBoundingSphere();
  group.add(hydInst);

  // Coastal boardwalk wooden benches facing sunset ocean
  const benchPositions: [number, number][] = [];
  for (let bz = -114; bz <= 174; bz += 38) {
    if (Math.abs(bz) < 16) continue;
    benchPositions.push([-132.4, bz]);
  }
  if (benchPositions.length > 0) {
    const bSeat = new THREE.BoxGeometry(0.55, 0.08, 2.1);
    bSeat.translate(0, 0.46, 0);
    const bBack = new THREE.BoxGeometry(0.08, 0.46, 2.1);
    bBack.translate(0.24, 0.72, 0);
    const bLeg1 = new THREE.BoxGeometry(0.48, 0.44, 0.09);
    bLeg1.translate(0, 0.22, -0.82);
    const bLeg2 = new THREE.BoxGeometry(0.48, 0.44, 0.09);
    bLeg2.translate(0, 0.22, 0.82);
    const benchGeo = mergeGeometries([bSeat, bBack, bLeg1, bLeg2]);
    bSeat.dispose();
    bBack.dispose();
    bLeg1.dispose();
    bLeg2.dispose();
    const benchInst = new THREE.InstancedMesh(benchGeo, woodMat, benchPositions.length);
    benchPositions.forEach(([bx, bz], idx) => {
      dummy.position.set(bx, 0.08, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchInst.setMatrixAt(idx, dummy.matrix);
      colliders.push({
        minX: bx - 0.34,
        maxX: bx + 0.34,
        minZ: bz - 1.08,
        maxZ: bz + 1.08,
        height: 0.96,
        label: 'bench',
      });
    });
    benchInst.instanceMatrix.needsUpdate = true;
    benchInst.computeBoundingSphere();
    group.add(benchInst);
  }

  // 7d. Solaris Industrial Port & Shipping Yard (South-West x=-128..-28, z=214..352)
  const portSlab = new THREE.Mesh(
    new THREE.PlaneGeometry(102, 136),
    new THREE.MeshStandardMaterial({ color: 0x2d3138, roughness: 0.9 }),
  );
  portSlab.rotation.x = -Math.PI / 2;
  portSlab.position.set(-78, 0.014, 282);
  portSlab.receiveShadow = true;
  group.add(portSlab);

  const portAccessRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 150), roadMat);
  portAccessRoad.rotation.x = -Math.PI / 2;
  portAccessRoad.position.set(-60, 0.006, 260);
  portAccessRoad.receiveShadow = true;
  group.add(portAccessRoad);

  const containerColors = [0xe63946, 0x2ec4b6, 0xffbe0b, 0x3a86ff, 0xf97316];
  const portContainers: [number, number, number, number][] = [
    [-108, 250, 0, 0],
    [-108, 268, 1, 0],
    [-108, 292, 2, 0],
    [-92, 256, 3, 1],
    [-92, 310, 4, 0],
    [-40, 290, 0, 1],
    [-40, 318, 2, 0],
  ];
  portContainers.forEach(([cxp, czp, ci, stacked]) => {
    const cMat = new THREE.MeshStandardMaterial({ color: containerColors[ci], roughness: 0.65, metalness: 0.28 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 8.2), cMat);
    c1.position.set(cxp, 1.46, czp);
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);
    if (stacked) {
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 8.2), cMat);
      c2.position.set(cxp, 4.36, czp);
      c2.castShadow = true;
      group.add(c2);
    }
    colliders.push({
      minX: cxp - 1.7,
      maxX: cxp + 1.7,
      minZ: czp - 4.2,
      maxZ: czp + 4.2,
      height: stacked ? 6.0 : 3.1,
      label: 'container',
    });
    minimapBuildings.push({ x: cxp, z: czp, w: 3.4, d: 8.4 });
  });

  // Two Towering Yellow Port Gantry Cranes along the West Quay
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.52 });
  [244, 316].forEach((czc) => {
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 16, 1.1), craneMat);
    leg1.position.set(-122, 8, czc - 4);
    const leg2 = leg1.clone();
    leg2.position.z = czc + 4;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 1.8), craneMat);
    boom.position.set(-126, 16.5, czc);
    boom.castShadow = true;
    group.add(leg1, leg2, boom);
    colliders.push(
      { minX: -122.7, maxX: -121.3, minZ: czc - 4.7, maxZ: czc - 3.3, height: 16.5, label: 'craneLeg' },
      { minX: -122.7, maxX: -121.3, minZ: czc + 3.3, maxZ: czc + 4.7, height: 16.5, label: 'craneLeg' },
      { minX: -138, maxX: -114, minZ: czc - 1.0, maxZ: czc + 1.0, minY: 15.2, height: 17.5, label: 'craneBoom' },
    );
  });

  // Twin Fuel Silos in Industrial Port
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.58 });
  [-42, -32].forEach((sx) => {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 9.5, 16), siloMat);
    silo.position.set(sx, 4.75, 246);
    silo.castShadow = true;
    silo.receiveShadow = true;
    group.add(silo);
    colliders.push({ minX: sx - 4.3, maxX: sx + 4.3, minZ: 241.7, maxZ: 250.3, height: 9.8, label: 'silo' });
    minimapBuildings.push({ x: sx, z: 246, w: 8.6, d: 8.6, round: true });
  });

  // 7e. Solaris International Airport (Far South Peninsula z = 468..608, ~525m from Plaza!)
  const airportPos = new THREE.Vector3(0, 0.1, 496);

  // Scenic 296m Divided Airport Expressway connecting South Boulevard (z=188) to Airport Security Checkpoint (z=468)
  for (let hz = 210; hz <= 466; hz += 44) {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH + 2, 45), roadMat);
    seg.rotation.x = -Math.PI / 2;
    seg.position.set(0, 0.004, hz);
    seg.receiveShadow = true;
    group.add(seg);
  }
  const guardrailMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });
  [-10.2, 10.2].forEach((gx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 274), guardrailMat);
    rail.position.set(gx, 0.38, 330);
    group.add(rail);
    colliders.push({
      minX: gx - 0.25,
      maxX: gx + 0.25,
      minZ: 193,
      maxZ: 467,
      height: 0.95,
      label: 'guardrail',
    });
  });
  for (let lz = 212; lz <= 462; lz += 32) {
    lampPositions.push({ x: -10.8, z: lz, rotY: Math.PI / 2 });
    lampPositions.push({ x: 10.8, z: lz, rotY: -Math.PI / 2 });
  }
  // Highway Overhead Gantry Arches (Antalya Havalimanı / Konyaaltı / Lara / Kaleiçi)
  const gantryGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
  const gantrySignMat = new THREE.MeshBasicMaterial({ map: textures.highwaySign });
  [272, 412].forEach((gz) => {
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.8, 8), guardrailMat);
    postL.position.set(-10.5, 3.4, gz);
    const postR = postL.clone();
    postR.position.x = 10.5;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 0.4), guardrailMat);
    beam.position.set(0, 6.7, gz);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.2, 0.28),
      [gantryGreenMat, gantryGreenMat, gantryGreenMat, gantryGreenMat, gantrySignMat, gantrySignMat],
    );
    signBoard.position.set(0, 6.8, gz);
    group.add(postL, postR, beam, signBoard);
    colliders.push(
      { minX: -10.82, maxX: -10.18, minZ: gz - 0.32, maxZ: gz + 0.32, height: 7.0, label: 'gantryPost' },
      { minX: 10.18, maxX: 10.82, minZ: gz - 0.32, maxZ: gz + 0.32, height: 7.0, label: 'gantryPost' },
      { minX: -10.8, maxX: 10.8, minZ: gz - 0.42, maxZ: gz + 0.42, minY: 5.5, height: 8.1, label: 'gantryBeam' },
    );
  });

  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x303644,
    roughness: 0.86,
    metalness: 0.08,
  });
  const airportApron = new THREE.Mesh(new THREE.PlaneGeometry(292, 118), apronMat);
  airportApron.rotation.x = -Math.PI / 2;
  airportApron.position.set(0, 0.015, 544);
  airportApron.receiveShadow = true;
  group.add(airportApron);

  // Main Runway 09 / 27 (276m long x 34m wide at z = 566)
  const runwayMat = new THREE.MeshStandardMaterial({
    map: textures.runway,
    roughness: 0.8,
    metalness: 0.1,
  });
  const runwayMesh = new THREE.Mesh(new THREE.PlaneGeometry(276, 34), runwayMat);
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(0, 0.028, 566);
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  // Taxiway yellow centerline connecting expressway/apron to runway
  const taxiStripeMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
  const taxiCenter = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 64), taxiStripeMat);
  taxiCenter.rotation.x = -Math.PI / 2;
  taxiCenter.position.set(0, 0.031, 522);
  group.add(taxiCenter);

  // Glowing Runway Edge Lights + Approach Lighting System (ALS) Strobes
  const edgeLightGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.38, 8);
  const edgeLightMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffbe0b,
    emissiveIntensity: 2.1,
  });
  nightAccentMats.push(edgeLightMat);
  const edgeLightsCoords: [number, number][] = [];
  for (let lx = -132; lx <= 132; lx += 16) {
    edgeLightsCoords.push([lx, 548.5], [lx, 583.5]);
  }
  const edgeLightInst = new THREE.InstancedMesh(edgeLightGeo, edgeLightMat, edgeLightsCoords.length);
  edgeLightsCoords.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, 0.2, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    edgeLightInst.setMatrixAt(idx, dummy.matrix);
  });
  edgeLightInst.instanceMatrix.needsUpdate = true;
  edgeLightInst.computeBoundingSphere();
  group.add(edgeLightInst);

  const alsMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.4,
  });
  nightAccentMats.push(alsMat);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const alsX = side * (143 + k * 6.8);
      for (const dz of [-4.5, 0, 4.5]) {
        const alsBulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), alsMat);
        alsBulb.position.set(alsX, 0.45, 566 + dz);
        group.add(alsBulb);
      }
    }
  }

  // Antalya Airport Terminal Building with Signature Curved White Mediterranean Roof Ribs
  const termMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.25 });
  const termBody = new THREE.Mesh(createChamferedPrismGeo(48, 18, 10.5, 1.8), termMat);
  termBody.position.set(-46, 0.08, 480);
  termBody.castShadow = true;
  termBody.receiveShadow = true;
  group.add(termBody);

  const termGlass = new THREE.Mesh(new THREE.BoxGeometry(44, 7.0, 18.4), glassCurtainMat);
  termGlass.position.set(-46, 5.0, 480);
  group.add(termGlass);

  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(52, 0.7, 22), acMat);
  termRoof.position.set(-46, 10.8, 480);
  termRoof.castShadow = true;
  group.add(termRoof);

  // Curved white wave-arch roof canopies characteristic of Antalya Airport Dış Hatlar
  const waveArchMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.18 });
  [-62, -46, -30].forEach((ax) => {
    const waveArch = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 8.5, 23, 16, 1, false, -Math.PI * 0.5, Math.PI),
      waveArchMat,
    );
    waveArch.rotation.x = Math.PI / 2;
    waveArch.rotation.z = Math.PI / 2;
    waveArch.scale.set(0.32, 1, 1);
    waveArch.position.set(ax, 11.1, 480);
    group.add(waveArch);
  });

  const termSignFront = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 3.8),
    new THREE.MeshBasicMaterial({ map: textures.airportSign }),
  );
  termSignFront.rotation.y = Math.PI;
  termSignFront.position.set(-46, 8.2, 470.5);
  group.add(termSignFront);

  const termSignApron = termSignFront.clone();
  termSignApron.rotation.y = 0;
  termSignApron.position.set(-46, 8.2, 489.5);
  group.add(termSignApron);

  colliders.push({
    minX: -70,
    maxX: -22,
    minZ: 471,
    maxZ: 489,
    height: 11.5,
    label: 'airportTerminal',
  });
  minimapBuildings.push({ x: -46, z: 480, w: 48, d: 18 });

  // ATC Control Tower with Rotating Radar Dish (East of Airport Plaza at x = 42, z = 482)
  const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 20, 10), termMat);
  atcShaft.position.set(42, 10, 482);
  atcShaft.castShadow = true;
  atcShaft.receiveShadow = true;
  group.add(atcShaft);

  const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 3.9, 4.4, 10), glassCurtainMat);
  atcCab.position.set(42, 21.6, 482);
  atcCab.castShadow = true;
  group.add(atcCab);

  const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 5.7, 0.7, 10), acMat);
  atcRoof.position.set(42, 24.0, 482);
  group.add(atcRoof);

  const atcBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff2a55, emissive: 0xff2a55, emissiveIntensity: 1.8 });
  nightAccentMats.push(atcBeaconMat);
  const atcBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 8),
    atcBeaconMat,
  );
  atcBeacon.position.set(42, 27.2, 482);
  group.add(atcBeacon);

  const atcRadar = new THREE.Group();
  atcRadar.position.set(42, 25.4, 482);
  const radarPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.5, 8), acMat);
  const radarBar = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.75, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00a896, emissiveIntensity: 0.45 }),
  );
  radarBar.position.y = 0.75;
  atcRadar.add(radarPedestal, radarBar);
  group.add(atcRadar);

  colliders.push({
    minX: 38,
    maxX: 46,
    minZ: 478,
    maxZ: 486,
    height: 25,
    label: 'atcTower',
  });
  minimapBuildings.push({ x: 42, z: 482, w: 9, d: 9, round: true });

  // Airport Helipad ("H") in front of ATC Tower
  const heliPadRing = new THREE.Mesh(
    new THREE.RingGeometry(5.2, 6.0, 28),
    new THREE.MeshBasicMaterial({ color: 0xffbe0b, side: THREE.DoubleSide }),
  );
  heliPadRing.rotation.x = -Math.PI / 2;
  heliPadRing.position.set(42, 0.032, 516);
  group.add(heliPadRing);
  const heliHBar1 = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 5.2), taxiStripeMat);
  heliHBar1.rotation.x = -Math.PI / 2;
  heliHBar1.position.set(40.2, 0.033, 516);
  const heliHBar2 = heliHBar1.clone();
  heliHBar2.position.x = 43.8;
  const heliHCross = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.0), taxiStripeMat);
  heliHCross.rotation.x = -Math.PI / 2;
  heliHCross.position.set(42, 0.033, 516);
  group.add(heliHBar1, heliHBar2, heliHCross);

  // Two Open Drive-Through Steel Hangars (West x=-102 & East x=102 at z=512)
  const hangarWallMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.62, metalness: 0.42 });
  const hangarRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4456, roughness: 0.48, metalness: 0.55 });
  [-102, 102].forEach((hx) => {
    const hz = 512;
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.6, 26), hangarWallMat);
    wallL.position.set(hx - 12.3, 3.8, hz);
    wallL.castShadow = true;
    wallL.receiveShadow = true;
    const wallR = wallL.clone();
    wallR.position.x = hx + 12.3;
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(13.2, 13.2, 26.4, 18, 1, false, -Math.PI * 0.5, Math.PI),
      hangarRoofMat,
    );
    arch.rotation.x = Math.PI / 2;
    arch.rotation.z = Math.PI / 2;
    arch.scale.set(0.45, 1, 1);
    arch.position.set(hx, 7.4, hz);
    arch.castShadow = true;
    group.add(wallL, wallR, arch);

    colliders.push(
      { minX: hx - 13.1, maxX: hx - 11.5, minZ: hz - 13, maxZ: hz + 13, height: 8.5, label: 'hangarWall' },
      { minX: hx + 11.5, maxX: hx + 13.1, minZ: hz - 13, maxZ: hz + 13, height: 8.5, label: 'hangarWall' },
    );
    minimapBuildings.push({ x: hx, z: hz, w: 26, d: 26 });
  });

  // 7f. Antalya Airport Perimeter Security Fence & Guarded Main Entrance Checkpoint (z=468..608, x=-152..152)
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.34 });
  const fencePanelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.58,
    roughness: 0.42,
    transparent: true,
    opacity: 0.78,
  });
  const fenceCurbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const fenceSegs: { x: number; z: number; len: number; rotY: number }[] = [
    { x: -81.1, z: 468, len: 141.8, rotY: 0 }, // North-West (-152 .. -10.2)
    { x: 81.1, z: 468, len: 141.8, rotY: 0 },  // North-East (10.2 .. 152)
    { x: -152, z: 538, len: 140, rotY: Math.PI * 0.5 }, // West (468 .. 608)
    { x: 152, z: 538, len: 140, rotY: Math.PI * 0.5 },  // East (468 .. 608)
    { x: 0, z: 608, len: 304, rotY: 0 },       // South (-152 .. 152)
  ];

  const fencePostPositions: [number, number][] = [];
  fenceSegs.forEach((seg) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(seg.len, 0.38, 0.45), fenceCurbMat);
    curb.position.set(seg.x, 0.19, seg.z);
    curb.rotation.y = seg.rotY;
    group.add(curb);

    const meshWall = new THREE.Mesh(new THREE.BoxGeometry(seg.len, 2.85, 0.08), fencePanelMat);
    meshWall.position.set(seg.x, 1.78, seg.z);
    meshWall.rotation.y = seg.rotY;
    group.add(meshWall);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(seg.len, 0.12, 0.16), fencePostMat);
    topRail.position.set(seg.x, 3.22, seg.z);
    topRail.rotation.y = seg.rotY;
    group.add(topRail);

    const steps = Math.max(2, Math.floor(seg.len / 7.5));
    const cosR = Math.cos(seg.rotY);
    const sinR = Math.sin(seg.rotY);
    for (let si = 0; si <= steps; si++) {
      const offset = -seg.len * 0.5 + (si / steps) * seg.len;
      fencePostPositions.push([seg.x + cosR * offset, seg.z - sinR * offset]);
    }
  });

  if (fencePostPositions.length > 0) {
    const fPostGeo = new THREE.CylinderGeometry(0.09, 0.11, 3.45, 7);
    fPostGeo.translate(0, 1.725, 0);
    const fPostInst = new THREE.InstancedMesh(fPostGeo, fencePostMat, fencePostPositions.length);
    fencePostPositions.forEach(([fx, fz], idx) => {
      dummy.position.set(fx, 0, fz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      fPostInst.setMatrixAt(idx, dummy.matrix);
    });
    fPostInst.instanceMatrix.needsUpdate = true;
    fPostInst.computeBoundingSphere();
    group.add(fPostInst);
  }

  colliders.push(
    { minX: -152.5, maxX: -9.8, minZ: 467.4, maxZ: 468.6, height: 3.6, label: 'airportFenceNW' },
    { minX: 9.8, maxX: 152.5, minZ: 467.4, maxZ: 468.6, height: 3.6, label: 'airportFenceNE' },
    { minX: -152.6, maxX: -151.4, minZ: 467.4, maxZ: 608.6, height: 3.6, label: 'airportFenceW' },
    { minX: 151.4, maxX: 152.6, minZ: 467.4, maxZ: 608.6, height: 3.6, label: 'airportFenceE' },
    { minX: -152.5, maxX: 152.5, minZ: 607.4, maxZ: 608.6, height: 3.6, label: 'airportFenceS' },
  );

  // Main Entrance Guarded Security Checkpoint (x=0, z=468)
  const guardBoothMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
  const guardNavyMat = new THREE.MeshStandardMaterial({ color: 0x162b4d, roughness: 0.48, metalness: 0.25 });
  const beaconAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffbe0b,
    emissive: 0xff9f1c,
    emissiveIntensity: 2.2,
  });
  const beaconBlueMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.2,
  });
  nightAccentMats.push(beaconAmberMat, beaconBlueMat);

  [-11.5, 11.5].forEach((bx, bi) => {
    const boothBody = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.9, 3.6), guardBoothMat);
    boothBody.position.set(bx, 1.48, 467.2);
    boothBody.castShadow = true;
    boothBody.receiveShadow = true;
    const boothBand = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.55, 3.68), guardNavyMat);
    boothBand.position.set(bx, 0.55, 467.2);
    const boothWin = new THREE.Mesh(new THREE.BoxGeometry(3.16, 1.15, 2.8), glassCurtainMat);
    boothWin.position.set(bx, 2.05, 467.2);
    const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 4.1), guardNavyMat);
    boothRoof.position.set(bx, 3.05, 467.2);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.34, 10),
      bi === 0 ? beaconBlueMat : beaconAmberMat,
    );
    beacon.position.set(bx, 3.35, 467.2);
    group.add(boothBody, boothBand, boothWin, boothRoof, beacon);
    colliders.push({
      minX: bx - 1.65,
      maxX: bx + 1.65,
      minZ: 465.3,
      maxZ: 469.1,
      height: 3.4,
      label: 'airportSecurityBooth',
    });
  });

  // Security Checkpoint Overhead Gantry Portal & Signage
  [-9.8, 9.8].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 0.45), guardNavyMat);
    pillar.position.set(px, 2.7, 468);
    group.add(pillar);
    colliders.push({
      minX: px - 0.32,
      maxX: px + 0.32,
      minZ: 467.68,
      maxZ: 468.32,
      height: 5.5,
      label: 'airportGatePillar',
    });
  });
  const secPortalBeam = new THREE.Mesh(new THREE.BoxGeometry(20.6, 1.25, 0.65), guardNavyMat);
  secPortalBeam.position.set(0, 5.2, 468);
  secPortalBeam.castShadow = true;
  const secSignMat = new THREE.MeshBasicMaterial({ map: textures.airportSign });
  const secSignF = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 1.05), secSignMat);
  secSignF.position.set(0, 5.2, 467.65);
  secSignF.rotation.y = Math.PI;
  const secSignB = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 1.05), secSignMat);
  secSignB.position.set(0, 5.2, 468.35);
  group.add(secPortalBeam, secSignF, secSignB);
  colliders.push({
    minX: -10.3,
    maxX: 10.3,
    minZ: 467.5,
    maxZ: 468.5,
    minY: 4.5,
    height: 6.1,
    label: 'airportGatePortal',
  });

  // Concrete Security Bollards + Articulated Striped Boom Barriers
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
  [-9.15, 9.15].forEach((bx) => {
    [466.1, 469.9].forEach((bz) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.95, 10), bollardMat);
      bollard.position.set(bx, 0.48, bz);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 10), redStripeMat);
      collar.position.set(bx, 0.78, bz);
      group.add(bollard, collar);
      colliders.push({
        minX: bx - 0.3,
        maxX: bx + 0.3,
        minZ: bz - 0.3,
        maxZ: bz + 0.3,
        height: 1.05,
        label: 'airportBollard',
      });
    });
  });

  const airportGateBarriers: THREE.Object3D[] = [];
  [-9.1, 9.1].forEach((bx, bi) => {
    const dir = bi === 0 ? 1 : -1;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 0.45), beaconAmberMat);
    ped.position.set(bx, 0.58, 468);
    group.add(ped);

    const armPivot = new THREE.Group();
    armPivot.position.set(bx, 1.02, 468);
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.11, 0.09),
        s % 2 === 0 ? redStripeMat : guardBoothMat,
      );
      seg.position.set(dir * (0.72 + s * 1.42), 0, 0);
      armPivot.add(seg);
    }
    armPivot.rotation.z = dir * 1.02; // Raised open by default for legitimate Expressway traffic
    group.add(armPivot);
    airportGateBarriers.push(armPivot);
  });

  const airportSecurity = {
    zoneMinX: -152,
    zoneMaxX: 152,
    zoneMinZ: 469,
    zoneMaxZ: 608,
    gateZ: 468,
    gateHalfWidth: 9.8,
    guardSpawns: [
      { x: -8.3, z: 465.2, rotY: Math.PI },
      { x: 8.3, z: 465.2, rotY: Math.PI },
      { x: -8.5, z: 472.2, rotY: Math.PI },
      { x: 8.5, z: 472.2, rotY: Math.PI },
    ],
    gateBarriers: airportGateBarriers,
  };

  // 8. Stunt Jump Ramps (City + Port + Stadium + Airport Runway Stunt Ramps)
  const rampSpecs: { x: number; z: number; rotY: number; dirX: number; dirZ: number }[] = [
    { x: 0, z: -26, rotY: 0, dirX: 0, dirZ: 1 },
    { x: -120, z: 30, rotY: Math.PI, dirX: 0, dirZ: -1 },
    { x: 30, z: 60, rotY: Math.PI / 2, dirX: 1, dirZ: 0 },
    { x: -30, z: -120, rotY: -Math.PI / 2, dirX: -1, dirZ: 0 },
    { x: 180, z: 60, rotY: 0, dirX: 0, dirZ: 1 },
    { x: -75, z: 278, rotY: -Math.PI / 2, dirX: -1, dirZ: 0 },
    { x: -112, z: 566, rotY: Math.PI / 2, dirX: 1, dirZ: 0 },
    { x: 112, z: 566, rotY: -Math.PI / 2, dirX: -1, dirZ: 0 },
  ];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xe67600,
    roughness: 0.5,
    metalness: 0.22,
  });
  const stripeRampMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.22,
    roughness: 0.4,
  });

  rampSpecs.forEach((rs) => {
    const rShape = new THREE.Shape();
    rShape.moveTo(0, 0);
    rShape.lineTo(7.5, 0);
    rShape.lineTo(7.5, 2.3);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, {
      depth: 4.4,
      bevelEnabled: false,
    });
    rGeo.translate(-3.75, 0, -2.2);
    rGeo.rotateY(-Math.PI / 2);

    const rMesh = new THREE.Mesh(rGeo, rampMat);
    rMesh.position.set(rs.x, 0.01, rs.z);
    rMesh.rotation.y = rs.rotY;
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    group.add(rMesh);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.14, 0.6), stripeRampMat);
    lip.position.set(rs.x + rs.dirX * 3.4, 2.26, rs.z + rs.dirZ * 3.4);
    lip.rotation.y = rs.rotY;
    group.add(lip);

    ramps.push({
      x: rs.x,
      z: rs.z,
      width: 4.5,
      length: 7.5,
      height: 2.3,
      dirX: rs.dirX,
      dirZ: rs.dirZ,
    });
  });

  // 9. Continuous Climbable 3D Mountain Terrain + Mount Solaris Dirt Trail + Alpine Pines
  const mountainPeaks: { x: number; z: number; r: number }[] = CLIMBABLE_PEAKS.map((p) => ({
    x: p.x,
    z: p.z,
    r: p.sigma * 1.45,
  }));

  const terrainSize = 1500;
  const terrainSegs = 160;
  const terrainMinX = 110 - terrainSize * 0.5; // -640
  const terrainMinZ = 140 - terrainSize * 0.5; // -610
  const terrainStep = terrainSize / terrainSegs;
  const terrainGridStride = terrainSegs + 1;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(110, 0, 140); // covers X in [-640..860], Z in [-610..890]

  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const terrainHeights = new Float32Array(tPos.count);

  const colFoothill = new THREE.Color(0x35542d); // Antalya pine & maquis foothills
  const colRocky = new THREE.Color(0x7c7469);    // Taurus limestone slope
  const colPeak = new THREE.Color(0xb6ab9d);     // sunlit karst ridge
  const colTrail = new THREE.Color(0x8f664a);    // warm Mediterranean terra-cotta dirt road
  const colTmp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vz = tPos.getZ(i);
    const h = getTerrainHeight(vx, vz);

    // Keep flat city basin slightly below baseGround (-0.14), and slope seabed deeply west of -194 so sea waves never intersect land
    const seaBedDrop = vx < -194 ? smoothstep(-194, -225, vx) * 4.5 : 0;
    const vy = h > 0.01 ? h : -0.18 - seaBedDrop;
    tPos.setY(i, vy);
    terrainHeights[i] = vy;

    const trail = getMountainTrailFactor(vx, vz);
    if (vx < -194 && h <= 0.01) {
      colTmp.setHex(0xc2a97e).lerp(new THREE.Color(0x145061), smoothstep(-194, -220, vx));
    } else if (h < 18) {
      colTmp.lerpColors(colFoothill, colRocky, THREE.MathUtils.clamp(h / 18, 0, 1));
    } else {
      colTmp.lerpColors(colRocky, colPeak, THREE.MathUtils.clamp((h - 18) / 48, 0, 1));
    }
    if (trail > 0.05) {
      colTmp.lerp(colTrail, trail * 0.85);
    }

    tColors[i * 3] = colTmp.r;
    tColors[i * 3 + 1] = colTmp.g;
    tColors[i * 3 + 2] = colTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.terrainMap,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: false,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Dirt trail apron connecting North Avenue (z = -128) cleanly onto the mountain slope
  const trailApron = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 20),
    new THREE.MeshStandardMaterial({ color: 0x7d674e, roughness: 0.95 }),
  );
  trailApron.rotation.x = -Math.PI / 2;
  trailApron.position.set(0, 0.015, -138);
  trailApron.receiveShadow = true;
  group.add(trailApron);

  // Wooden Trailhead Signposts ("MOUNT SOLARIS ->")
  [-4.8, 4.8].forEach((sx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.8, 8), woodMat);
    post.position.set(sx, 0.9, -130);
    group.add(post);
    colliders.push({
      minX: sx - 0.22,
      maxX: sx + 0.22,
      minZ: -130.22,
      maxZ: -129.78,
      height: 1.9,
      label: 'trailPost',
    });
  });

  // Scatter Instanced Alpine Pine Trees across mountain slopes (avoiding the dirt trail & summit pad)
  const pinePositions: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < 220 && pinePositions.length < 78; i++) {
    const px = -145 + rand() * 520;
    const pz = -310 + rand() * 720;
    const py = getTerrainHeight(px, pz);
    if (py > 2.2 && py < 36 && getMountainTrailFactor(px, pz) < 0.2 && Math.hypot(px + 12, pz + 238) > 13) {
      pinePositions.push({ x: px, y: py, z: pz, s: 0.8 + rand() * 0.65 });
    }
  }
  if (pinePositions.length > 0) {
    const pTrunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6);
    pTrunkGeo.translate(0, 1.1, 0);
    const pCone1 = new THREE.ConeGeometry(2.1, 4.4, 7);
    pCone1.translate(0, 3.6, 0);
    const pCone2 = new THREE.ConeGeometry(1.5, 3.5, 7);
    pCone2.translate(0, 5.7, 0);
    const pFoliageGeo = mergeGeometries([pCone1, pCone2]);
    pCone1.dispose();
    pCone2.dispose();

    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, woodMat, pinePositions.length);
    const pFolInst = new THREE.InstancedMesh(
      pFoliageGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 }),
      pinePositions.length,
    );
    pFolInst.castShadow = true;

    pinePositions.forEach((pp, idx) => {
      dummy.position.set(pp.x, pp.y - 0.15, pp.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(pp.s);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(idx, dummy.matrix);
      pFolInst.setMatrixAt(idx, dummy.matrix);
      cColor.setHSL(0.35 + (rand() - 0.5) * 0.05, 0.36 + rand() * 0.14, 0.18 + rand() * 0.1);
      pFolInst.setColorAt(idx, cColor);
      const pr = 0.42 * pp.s;
      colliders.push({
        minX: pp.x - pr,
        maxX: pp.x + pr,
        minZ: pp.z - pr,
        maxZ: pp.z + pr,
        minY: pp.y - 0.4,
        height: pp.y + 6.8 * pp.s,
        label: 'pineTree',
      });
    });
    pTrunkInst.instanceMatrix.needsUpdate = true;
    pFolInst.instanceMatrix.needsUpdate = true;
    if (pFolInst.instanceColor) pFolInst.instanceColor.needsUpdate = true;
    pTrunkInst.computeBoundingSphere();
    pFolInst.computeBoundingSphere();
    group.add(pTrunkInst, pFolInst);
  }

  // Tünektepe Zirvesi (Turquoise & White Panoramic Summit Complex) + Tünektepe Teleferik (Animated Gondola Cable Car!)
  const summitX = -12;
  const summitZ = -238;
  const summitY = getTerrainHeight(summitX, summitZ);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(9.4, 10.2, 0.8, 18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 }),
  );
  deck.position.set(summitX, summitY + 0.15, summitZ);
  deck.receiveShadow = true;
  group.add(deck);

  // Iconic Tünektepe Turquoise & White Panoramic Rotating Summit Restaurant
  const tunekBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 6.2, 2.4, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 }),
  );
  tunekBase.position.set(summitX, summitY + 1.6, summitZ);
  const tunekGlass = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.2, 2.2, 16), glassCurtainMat);
  tunekGlass.position.set(summitX, summitY + 3.8, summitZ);
  const tunekTurquoiseCap = new THREE.Mesh(
    new THREE.ConeGeometry(7.6, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.36, metalness: 0.25 }),
  );
  tunekTurquoiseCap.position.set(summitX, summitY + 5.9, summitZ);
  group.add(tunekBase, tunekGlass, tunekTurquoiseCap);

  // Turkish Flag on Tünektepe Summit overlooking Antalya
  const sFlagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 11.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }),
  );
  sFlagPole.position.set(summitX + 6.5, summitY + 5.8, summitZ + 4.5);
  const sFlagCloth = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.2, 6, 2),
    new THREE.MeshBasicMaterial({ map: textures.turkishFlag, side: THREE.DoubleSide }),
  );
  sFlagCloth.position.set(summitX + 8.3, summitY + 10.4, summitZ + 4.5);
  flags.push(sFlagCloth);
  group.add(sFlagPole, sFlagCloth);

  const towerGroup = new THREE.Group();
  towerGroup.position.set(summitX - 5.5, summitY + 0.3, summitZ - 4.5);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 1.05, 18, 6),
    new THREE.MeshStandardMaterial({ color: 0x6f7480, metalness: 0.6, roughness: 0.45 }),
  );
  mast.position.y = 9;
  const beaconTipMat = new THREE.MeshStandardMaterial({ color: 0xff3d7f, emissive: 0xff2a55, emissiveIntensity: 1.0 });
  nightAccentMats.push(beaconTipMat);
  const beaconTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 8, 8),
    beaconTipMat,
  );
  beaconTip.position.y = 18.4;
  towerGroup.add(mast, beaconTip);
  group.add(towerGroup);

  colliders.push(
    {
      minX: summitX - 6.0,
      maxX: summitX + 6.0,
      minZ: summitZ - 6.0,
      maxZ: summitZ + 6.0,
      minY: summitY,
      height: summitY + 7.2,
      label: 'tunektepeBuilding',
    },
    {
      minX: summitX + 6.22,
      maxX: summitX + 6.78,
      minZ: summitZ + 4.22,
      maxZ: summitZ + 4.78,
      minY: summitY,
      height: summitY + 11.8,
      label: 'summitFlagpole',
    },
    {
      minX: summitX - 6.45,
      maxX: summitX - 4.55,
      minZ: summitZ - 5.45,
      maxZ: summitZ - 3.55,
      minY: summitY,
      height: summitY + 19.0,
      label: 'summitTower',
    },
  );

  // Tünektepe Teleferik Lower Station, Cables & Animated Gondola Cabins
  const cableStart = new THREE.Vector3(-22, 4.8, -133);
  const cableEnd = new THREE.Vector3(summitX - 1.5, summitY + 4.8, summitZ + 4.2);
  const lowerStation = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.5, 7.6),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
  );
  lowerStation.position.set(cableStart.x, 2.3, cableStart.z);
  lowerStation.castShadow = true;
  const lowerRoof = new THREE.Mesh(
    new THREE.BoxGeometry(8.0, 0.7, 8.4),
    new THREE.MeshStandardMaterial({ color: 0xe30a17, roughness: 0.45 }),
  );
  lowerRoof.position.set(cableStart.x, 4.8, cableStart.z);
  group.add(lowerStation, lowerRoof);
  colliders.push({
    minX: cableStart.x - 3.8,
    maxX: cableStart.x + 3.8,
    minZ: cableStart.z - 4.0,
    maxZ: cableStart.z + 4.0,
    height: 5.5,
    label: 'teleferikStation',
  });

  const cableMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 });
  [-1.1, 1.1].forEach((offset) => {
    const pA = cableStart.clone().add(new THREE.Vector3(offset, 0, 0));
    const pB = cableEnd.clone().add(new THREE.Vector3(offset, 0, 0));
    const len = pA.distanceTo(pB);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 6), cableMat);
    cable.position.copy(pA).lerp(pB, 0.5);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pB.clone().sub(pA).normalize());
    group.add(cable);
  });

  const gondolaColors = [0xe30a17, 0x06b6d4, 0xf59e0b];
  [0.18, 0.5, 0.82].forEach((phaseOffset, gi) => {
    const gGroup = new THREE.Group();
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), cableMat);
    hanger.position.y = -0.95;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.85, 2.1),
      new THREE.MeshStandardMaterial({ color: gondolaColors[gi % gondolaColors.length], roughness: 0.35, metalness: 0.25 }),
    );
    cabin.position.y = -2.6;
    const gWin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.8, 1.6), glassCurtainMat);
    gWin.position.y = -2.35;
    gGroup.add(hanger, cabin, gWin);
    const laneShift = gi % 2 === 0 ? -1.1 : 1.1;
    const gStart = cableStart.clone().add(new THREE.Vector3(laneShift, 0, 0));
    const gEnd = cableEnd.clone().add(new THREE.Vector3(laneShift, 0, 0));
    gGroup.position.copy(gStart).lerp(gEnd, phaseOffset);
    group.add(gGroup);
    teleferikGondolas.push({ group: gGroup, phaseOffset, start: gStart, end: gEnd });
  });

  const summitDeckTopY = summitY + 0.4;

  const sampleTerrainHeight = (x: number, z: number): number => {
    const gx = (x - terrainMinX) / terrainStep;
    const gz = (z - terrainMinZ) / terrainStep;
    if (gx < 0 || gx >= terrainSegs || gz < 0 || gz >= terrainSegs) {
      return getTerrainHeight(x, z);
    }
    const ix = gx | 0;
    const iz = gz | 0;
    const fx = gx - ix;
    const fz = gz - iz;
    const row0 = iz * terrainGridStride;
    const row1 = row0 + terrainGridStride;
    const h00 = terrainHeights[row0 + ix];
    const h10 = terrainHeights[row0 + ix + 1];
    const h01 = terrainHeights[row1 + ix];
    const h11 = terrainHeights[row1 + ix + 1];

    // Exact barycentric interpolation matching Three.js PlaneGeometry diagonal (a,b,d) / (b,c,d)
    if (fx + fz <= 1) {
      return h00 + fx * (h10 - h00) + fz * (h01 - h00);
    }
    return h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
  };

  const getSurfaceHeight = (x: number, z: number): number => {
    const terrainY = sampleTerrainHeight(x, z);

    // Tünektepe Summit Overlook Deck
    if ((x - summitX) * (x - summitX) + (z - summitZ) * (z - summitZ) <= 10.2 * 10.2) {
      return Math.max(terrainY, summitDeckTopY);
    }

    // Antalya Falez Cliffs top promenade (z = 128..202, x = -182..-135)
    if (x >= -184 && x <= -134 && z >= 127 && z <= 203) {
      return Math.max(terrainY, 14.9);
    }

    // Konyaaltı Pier
    if (Math.abs(z) <= 5.75 && x <= -167 && x >= -229) {
      return Math.max(terrainY, 0.355);
    }

    // Kaleiçi Yacht Marina walkway & fingers
    if (x >= -214 && x <= -170 && z >= -70.2 && z <= -65.8) {
      return Math.max(terrainY, 0.36);
    }
    if (x >= -199.7 && x <= -196.3 && ((z >= -89 && z <= -71) || (z >= -65 && z <= -47))) {
      return Math.max(terrainY, 0.32);
    }

    // Coastal Lighthouse Rocky Spit (x=-210, z=-152)
    const lhDist = Math.hypot(x + 210, z + 152);
    if (lhDist <= 12.2) {
      const rockT = 1 - smoothstep(8.2, 12.2, lhDist);
      return -0.2 + rockT * 2.9;
    }

    // Coastal seawall curb along beach
    if (Math.abs(x + 130) <= 0.95 && z >= -180 && z <= 500) {
      return Math.max(terrainY, 0.425);
    }

    // Beach sand & Mediterranean Sea sloped seabed west of promenade
    if (x < -129.1) {
      if (x < -194.2) {
        return -0.05 - smoothstep(-194.2, -204.5, x) * 2.75;
      }
      return Math.max(terrainY, -0.05);
    }

    // Industrial Port slab (South-West x=-128..-28, z=214..352)
    if (x >= -128 && x <= -28 && z >= 214 && z <= 352) {
      return Math.max(terrainY, 0.014);
    }

    // Airport Expressway south of city (x in [-10..10], z in [188..488])
    if (Math.abs(x) <= 10.5 && z >= 188 && z <= 488) {
      return Math.max(terrainY, 0.004);
    }

    // Airport Apron, Runway & Terminal Plaza
    if (x >= -146 && x <= 146 && z >= 484 && z <= 604) {
      let apH = 0.015;
      if (Math.abs(x) <= 138 && z >= 549 && z <= 583) {
        apH = 0.028;
      }
      return Math.max(terrainY, apH);
    }

    // City sidewalks & Central Palm Plaza / Park disc across 5x5 grid [-120..180]
    let baseY = 0.005;
    if (x >= -120 && x <= 180 && z >= -120 && z <= 180) {
      const bx = Math.floor((x + 120) / 60);
      const bz = Math.floor((z + 120) / 60);
      if (bx >= 0 && bx < 5 && bz >= 0 && bz < 5) {
        const cx = -90 + bx * 60;
        const cz = -90 + bz * 60;
        const ax = Math.abs(x - cx);
        const az = Math.abs(z - cz);
        if (bx === 1 && bz === 1 && ax * ax + az * az <= 15.0 * 15.0) {
          baseY = 0.2;
        } else if (bx === 2 && bz === 4 && ax <= 20 && az <= 20) {
          baseY = 0.14;
        } else if (ax <= 22.14 && az <= 22.14 && ax + az <= 42.0) {
          baseY = 0.08;
        }
      }
    }

    return Math.max(terrainY, baseY);
  };

  return {
    group,
    colliders,
    ramps,
    roadCoords: ROAD_COORDS,
    roadWidth: ROAD_WIDTH,
    playableBounds: { minX: -460, maxX: 335, minZ: -285, maxZ: 625 },
    payNSprayPos,
    missionHubPos,
    missionStartPoints,
    weaponShopPos,
    clothingShopPos,
    barberShopPos,
    airportPos,
    atcRadar,
    spawnPoints: {
      player: new THREE.Vector3(-16, 0, -14),
      deliveryTargets: [
        new THREE.Vector3(-218, 0.25, 0), // Solaris Pier tip
        new THREE.Vector3(-120, 0.1, 150),
        new THREE.Vector3(180, 0.1, -95),
        new THREE.Vector3(0, 0.1, 534), // Airport Runway Apron
      ],
      gangZones: [
        new THREE.Vector3(-156, 0.1, 16), // Coastal boardwalk near pier
        new THREE.Vector3(30, 0.1, 60),
        new THREE.Vector3(-90, 0.1, 120),
        new THREE.Vector3(150, 0.1, 120),
        new THREE.Vector3(-60, 0.1, 280), // Industrial Port
      ],
      parkedCars: [
        { x: -11, z: -18, rotY: 0 },
        { x: -55, z: -16, rotY: Math.PI },
        { x: 55, z: -16, rotY: 0 },
        { x: -115, z: 22, rotY: Math.PI },
        { x: 115, z: -42, rotY: 0 },
        { x: 174, z: 54, rotY: Math.PI / 2 }, // Stadium entrance
        { x: 125, z: -48, rotY: 0 },          // Financial District
        { x: 4, z: -124, rotY: Math.PI },     // Trailhead off-road SUV spot
        { x: -54, z: 240, rotY: 0 },          // Industrial Port
        { x: -12, z: 498, rotY: Math.PI },    // Airport Terminal sports car
      ],
      parkedMotorcycles: [
        { x: -14, z: -11, rotY: -Math.PI * 0.25 }, // Right beside Frank's spawn!
        { x: -128, z: 12, rotY: 0 },               // Coastal boardwalk bike
        { x: 24, z: -8, rotY: Math.PI * 0.5 },     // Solaris Arms gun shop alley
        { x: 144, z: 114, rotY: -Math.PI * 0.5 },  // Stadium Plaza sportbike
        { x: 14, z: 150, rotY: 0 },                // Central Park edge
        { x: -10, z: 488, rotY: 0 },               // Airport Terminal forecourt
        { x: 102, z: 512, rotY: 0 },               // Inside East Airport Hangar
      ],
      parkedBoats: [
        { type: 'speedboat', color: 0xe63946, x: -233, z: -10, rotY: Math.PI * 0.72 }, // Solaris Pier tip
        { type: 'speedboat', color: 0x00b4d8, x: -214, z: 48, rotY: -Math.PI * 0.68 }, // Konyaaltı offshore bay
        { type: 'yacht', color: 0xf8fafc, x: -207, z: -86, rotY: Math.PI * 0.5 },      // Kaleiçi Marina north slip
        { type: 'yacht', color: 0xf1f5f9, x: -211, z: -50, rotY: Math.PI * 0.5 },      // Kaleiçi Marina south slip
        { type: 'yacht', color: 0xfff8e7, x: -242, z: 22, rotY: Math.PI * 0.85 },       // Konyaaltı luxury anchor
        { type: 'gulet', color: 0x6b3e26, x: -217.5, z: -68, rotY: Math.PI },      // Kaleiçi Yat Limanı Gulet
        { type: 'gulet', color: 0x7c4527, x: -224, z: 165, rotY: Math.PI * 0.55 },     // Düden Waterfall excursion Gulet
        { type: 'ship', color: 0x7c2d12, x: -274, z: 215, rotY: 0 },                   // Solaris Bay Cargo Freighter
      ],
    },
    minimapBuildings,
    mountainPeaks,
    mountainTrail: MOUNTAIN_TRAIL_POINTS,
    waterMesh,
    roadMaterials: [roadMat, intMat],
    facadeMats,
    lampBulbMat: bulbMat,
    lampHaloMat: haloMat,
    lampPoolMat: poolMat,
    nightAccentMats,
    waterfallShaders,
    teleferikGondolas,
    flags,
    lampPositions: lampPositions.map((lp) => ({
      x: lp.x + Math.cos(lp.rotY) * 1.12,
      z: lp.z - Math.sin(lp.rotY) * 1.12,
    })),
    airportSecurity,
    trafficSignalMats: { evenNS, evenEW, oddNS, oddEW },
    stopIntersections,
    getSurfaceHeight,
  };
}
