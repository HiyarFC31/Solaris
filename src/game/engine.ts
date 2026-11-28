import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ProceduralAudio } from './audio';
import { type DialogueCategory, pickAmbientDialogueLine } from './ambientDialogue';
import { buildCity, type CityData, ROAD_COORDS } from './city';
import { DualSenseController } from './dualsense';
import {
  applyPlayerAppearance,
  type CharacterRig,
  createCharacterMesh,
  createDroppedWeaponMesh,
  createMoneyBagMesh,
  createPoliceHeliMesh,
  createVehicleMesh,
  type FirearmId,
  type PoliceHeliRig,
  type VehicleDamageZone,
  type VehicleRig,
} from './models';
import { getTranslations, loadSavedLanguage, saveLanguage } from './i18n';
import { createCityTextures, type CityTextures } from './textures';
import {
  BEARD_STYLE_SPECS,
  type BeardStyleId,
  type CutsceneHudState,
  type EquippableWeaponId,
  FIREARM_IDS,
  type GamePhase,
  type GraphicsQuality,
  HAIR_COLOR_SPECS,
  HAIR_STYLE_SPECS,
  type HairColorId,
  type HairStyleId,
  type HudSnapshot,
  type LanguageCode,
  type MissionChoiceState,
  type MissionSnapshot,
  type NpcSpeechBubble,
  type OnlineChatMessage,
  type OnlinePlayerInfo,
  type OnlineStatus,
  OUTFIT_SPECS,
  type OutfitId,
  type PlayerAppearance,
  SHOP_WEAPON_IDS,
  type TimeOfDayPhase,
  type VehicleType,
  WEAPON_SPECS,
  type WeaponId,
  type WeatherType,
} from './types';

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _camWorldPos = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _hitLocalPos = new THREE.Vector3();
const _hitWorldNormal = new THREE.Vector3();
const _hitLocalNormal = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _quatInv = new THREE.Quaternion();
const _decalQuat = new THREE.Quaternion();
const _bulletRaycaster = new THREE.Raycaster();
const _skyTop = new THREE.Color();
const _skyMid = new THREE.Color();
const _skyHorizon = new THREE.Color();
const _fogCol = new THREE.Color();
const _dirCol = new THREE.Color();
const _hemiSkyCol = new THREE.Color();
const _hemiGroundCol = new THREE.Color();
const _waterCol = new THREE.Color();
const _sunDirVec = new THREE.Vector3(-0.68, 0.44, -0.45).normalize();
const _moonDirVec = new THREE.Vector3(0.58, 0.52, 0.36).normalize();
const _activeCelestialVec = new THREE.Vector3(-0.68, 0.44, -0.45).normalize();

const RAINY_TOP = new THREE.Color(0x101826);
const RAINY_MID = new THREE.Color(0x2c3b52);
const RAINY_HORIZON = new THREE.Color(0x4b5d75);
const RAINY_FOG = new THREE.Color(0x283446);
const RAINY_DIR = new THREE.Color(0x9cb2cc);
const RAINY_HEMI_SKY = new THREE.Color(0x5e7696);
const RAINY_HEMI_GND = new THREE.Color(0x202632);

const FOGGY_TOP = new THREE.Color(0x3b4152);
const FOGGY_MID = new THREE.Color(0x6f7482);
const FOGGY_HORIZON = new THREE.Color(0xa2a0a6);
const FOGGY_FOG = new THREE.Color(0x767882);
const FOGGY_DIR = new THREE.Color(0xd8cfc8);
const FOGGY_HEMI_SKY = new THREE.Color(0x9ea5b3);
const FOGGY_HEMI_GND = new THREE.Color(0x45454c);

const WEATHER_ORDER: WeatherType[] = ['sunny', 'rainy', 'foggy'];
const TIME_OF_DAY_ORDER: TimeOfDayPhase[] = ['morning', 'afternoon', 'evening', 'night'];
const TIME_PHASE_ANCHOR: Record<TimeOfDayPhase, number> = {
  morning: 0.34, // ~08:10 Antalya sunrise gold
  afternoon: 0.55, // ~13:12 Bright Mediterranean midday
  evening: 0.77, // ~18:29 Konyaaltı golden-crimson sunset
  night: 0.96, // ~23:02 Starlit coastal Antalya night
};
const QUALITY_STORAGE_KEY = 'theft_solaris_quality';

interface TimeKeyframe {
  t: number;
  top: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  dir: THREE.Color;
  hemiSky: THREE.Color;
  hemiGnd: THREE.Color;
  water: THREE.Color;
  dirInt: number;
  hemiInt: number;
  rimInt: number;
  exposure: number;
  envInt: number;
  waterEnv: number;
}

const TIME_KEYFRAMES: TimeKeyframe[] = [
  {
    t: 0.0, // Midnight (Gece — Clear Moonlit & Streetlamp-Lit Antalya)
    top: new THREE.Color(0x0c1630),
    mid: new THREE.Color(0x162b54),
    horizon: new THREE.Color(0x263f6e),
    fog: new THREE.Color(0x18294a),
    dir: new THREE.Color(0xb6d2ff),
    hemiSky: new THREE.Color(0x5c7eb8),
    hemiGnd: new THREE.Color(0x38322c),
    water: new THREE.Color(0x0a385c),
    dirInt: 1.05,
    hemiInt: 0.78,
    rimInt: 0.52,
    exposure: 1.08,
    envInt: 0.72,
    waterEnv: 1.65,
  },
  {
    t: 0.24, // First Dawn Light
    top: new THREE.Color(0x1c3d6e),
    mid: new THREE.Color(0x688ab8),
    horizon: new THREE.Color(0xf4a97a),
    fog: new THREE.Color(0xb89690),
    dir: new THREE.Color(0xffb885),
    hemiSky: new THREE.Color(0x889ec4),
    hemiGnd: new THREE.Color(0x3a322d),
    water: new THREE.Color(0x0c637d),
    dirInt: 1.35,
    hemiInt: 0.62,
    rimInt: 0.44,
    exposure: 0.98,
    envInt: 0.72,
    waterEnv: 1.75,
  },
  {
    t: 0.34, // Morning (Sabah — Crisp Antalya Sunrise)
    top: new THREE.Color(0x1d63b8),
    mid: new THREE.Color(0x6ab4e8),
    horizon: new THREE.Color(0xf6d19a),
    fog: new THREE.Color(0x9bc7e2),
    dir: new THREE.Color(0xffe4b8),
    hemiSky: new THREE.Color(0x9fd3fa),
    hemiGnd: new THREE.Color(0x4a4238),
    water: new THREE.Color(0x0e84a2),
    dirInt: 2.2,
    hemiInt: 0.85,
    rimInt: 0.52,
    exposure: 1.05,
    envInt: 0.96,
    waterEnv: 2.0,
  },
  {
    t: 0.55, // Afternoon (Öğleden Sonra — Radiant Mediterranean Noon)
    top: new THREE.Color(0x125ec4),
    mid: new THREE.Color(0x52b8f2),
    horizon: new THREE.Color(0xcdebfb),
    fog: new THREE.Color(0x9bd7f2),
    dir: new THREE.Color(0xfff5e0),
    hemiSky: new THREE.Color(0xb6e2ff),
    hemiGnd: new THREE.Color(0x5a5044),
    water: new THREE.Color(0x0e98b8),
    dirInt: 2.55,
    hemiInt: 0.94,
    rimInt: 0.48,
    exposure: 1.08,
    envInt: 1.05,
    waterEnv: 2.1,
  },
  {
    t: 0.77, // Evening (Akşam — Iconic Antalya Golden-Crimson Sunset)
    top: new THREE.Color(0x242b62),
    mid: new THREE.Color(0x8b4673),
    horizon: new THREE.Color(0xff8e53),
    fog: new THREE.Color(0xc46b68),
    dir: new THREE.Color(0xff9c5c),
    hemiSky: new THREE.Color(0xd28588),
    hemiGnd: new THREE.Color(0x3b2c32),
    water: new THREE.Color(0x105b78),
    dirInt: 1.85,
    hemiInt: 0.7,
    rimInt: 0.62,
    exposure: 1.02,
    envInt: 0.76,
    waterEnv: 2.2,
  },
  {
    t: 0.88, // Blue-Hour Dusk
    top: new THREE.Color(0x101c3e),
    mid: new THREE.Color(0x243b6b),
    horizon: new THREE.Color(0x4b4c7a),
    fog: new THREE.Color(0x243459),
    dir: new THREE.Color(0x9ec0f0),
    hemiSky: new THREE.Color(0x5d78ad),
    hemiGnd: new THREE.Color(0x332e2e),
    water: new THREE.Color(0x0b4063),
    dirInt: 1.08,
    hemiInt: 0.76,
    rimInt: 0.48,
    exposure: 1.04,
    envInt: 0.72,
    waterEnv: 1.65,
  },
  {
    t: 1.0, // Midnight wrap
    top: new THREE.Color(0x0c1630),
    mid: new THREE.Color(0x162b54),
    horizon: new THREE.Color(0x263f6e),
    fog: new THREE.Color(0x18294a),
    dir: new THREE.Color(0xb6d2ff),
    hemiSky: new THREE.Color(0x5c7eb8),
    hemiGnd: new THREE.Color(0x38322c),
    water: new THREE.Color(0x0a385c),
    dirInt: 1.05,
    hemiInt: 0.78,
    rimInt: 0.52,
    exposure: 1.08,
    envInt: 0.72,
    waterEnv: 1.65,
  },
];

const CinematicVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uSharpen: { value: 0.56 },
    uSaturation: { value: 1.12 },
    uContrast: { value: 1.09 },
    uVignetteOffset: { value: 1.06 },
    uVignetteDarkness: { value: 0.28 },
    uTwilightFactor: { value: 0.0 },
    uNightFactor: { value: 0.0 },
    uWetness: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uSharpen;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignetteOffset;
    uniform float uVignetteDarkness;
    uniform float uTwilightFactor;
    uniform float uNightFactor;
    uniform float uWetness;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;

      // Contrast Adaptive Sharpening (CAS) 5-tap cross — ultra-crisp skin pores, hair strands, fabric weave & edges with zero ringing
      vec3 n = texture2D(tDiffuse, clamp(vUv + vec2(0.0, uTexelSize.y), 0.0, 1.0)).rgb;
      vec3 s = texture2D(tDiffuse, clamp(vUv - vec2(0.0, uTexelSize.y), 0.0, 1.0)).rgb;
      vec3 e = texture2D(tDiffuse, clamp(vUv + vec2(uTexelSize.x, 0.0), 0.0, 1.0)).rgb;
      vec3 w = texture2D(tDiffuse, clamp(vUv - vec2(uTexelSize.x, 0.0), 0.0, 1.0)).rgb;

      vec3 minRGB = min(c, min(min(n, s), min(e, w)));
      vec3 maxRGB = max(c, max(max(n, s), max(e, w)));
      vec3 amp = clamp(min(minRGB, 2.0 - maxRGB) / max(maxRGB, vec3(0.0001)), 0.0, 1.0);
      amp = sqrt(amp);
      vec3 casWeight = amp * (-0.175 * uSharpen);
      vec3 col = clamp((c + (n + s + e + w) * casWeight) / (1.0 + 4.0 * casWeight), vec3(0.0), vec3(12.0));

      // Local GI/cavity micro-contrast boost (2.5px diagonal sample) for natural facial/cloth/architectural crease depth
      vec2 cavOff = uTexelSize * 2.5;
      vec3 c1 = texture2D(tDiffuse, clamp(vUv + vec2(cavOff.x, cavOff.y), 0.0, 1.0)).rgb;
      vec3 c2 = texture2D(tDiffuse, clamp(vUv + vec2(-cavOff.x, cavOff.y), 0.0, 1.0)).rgb;
      vec3 c3 = texture2D(tDiffuse, clamp(vUv + vec2(cavOff.x, -cavOff.y), 0.0, 1.0)).rgb;
      vec3 c4 = texture2D(tDiffuse, clamp(vUv + vec2(-cavOff.x, -cavOff.y), 0.0, 1.0)).rgb;
      vec3 localAvg = (c1 + c2 + c3 + c4) * 0.25;
      float localLuma = dot(localAvg, vec3(0.2126, 0.7152, 0.0722));
      float centerLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float cavityDelta = clamp(centerLuma - localLuma, -0.09, 0.09);
      col = max(vec3(0.0), col + cavityDelta * 0.24);

      // Clean restrained HDR highlight halation (only pure bright glints/headlights/neon)
      vec2 hOff1 = uTexelSize * 4.0;
      vec3 hSum =
        max(texture2D(tDiffuse, clamp(vUv + vec2(hOff1.x, hOff1.y), 0.0, 1.0)).rgb - vec3(0.95), vec3(0.0)) +
        max(texture2D(tDiffuse, clamp(vUv + vec2(-hOff1.x, hOff1.y), 0.0, 1.0)).rgb - vec3(0.95), vec3(0.0)) +
        max(texture2D(tDiffuse, clamp(vUv + vec2(hOff1.x, -hOff1.y), 0.0, 1.0)).rgb - vec3(0.95), vec3(0.0)) +
        max(texture2D(tDiffuse, clamp(vUv + vec2(-hOff1.x, -hOff1.y), 0.0, 1.0)).rgb - vec3(0.95), vec3(0.0));
      col += hSum * (0.024 + 0.014 * uNightFactor + 0.01 * uTwilightFactor);

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation + uWetness * 0.05);

      // Subtle photographic split-toning preserving accurate natural skin tones
      vec3 shadowTint = mix(vec3(0.96, 0.98, 1.04), vec3(0.96, 0.98, 1.06), uNightFactor);
      vec3 highlightTint = mix(vec3(1.03, 1.01, 0.98), vec3(1.09, 0.97, 0.90), uTwilightFactor);
      highlightTint = mix(highlightTint, vec3(0.98, 1.01, 1.06), uNightFactor * 0.45);
      float highlightWeight = smoothstep(0.16, 0.94, luma);
      col *= mix(shadowTint, highlightTint, highlightWeight);

      // Linear filmic micro-contrast preserving HDR specular highlights for OutputPass ACES
      col = max(col, vec3(0.0));
      float dynContrast = uContrast + uWetness * 0.04;
      col = mix(col, pow(col + vec3(0.0001), vec3(dynContrast)), 0.85);

      // Subtle optical vignette
      vec2 vignUv = (vUv - vec2(0.5)) * vec2(uVignetteOffset);
      float vign = clamp(dot(vignUv, vignUv), 0.0, 1.0);
      float effVignDark = uVignetteDarkness * mix(1.0, 0.52, uNightFactor);
      col *= mix(1.0, 1.0 - effVignDark, vign);
      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

interface VehicleEntity {
  id: number;
  type: VehicleType;
  label: string;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  rotY: number;
  moveYaw: number;
  speed: number; // forward m/s
  prevSpeed: number;
  steerAngle: number;
  suspY: number;
  suspVel: number;
  bodyPitch: number;
  bodyPitchVel: number;
  bodyRoll: number;
  bodyRollVel: number;
  gear: number;
  shiftDipTimer: number;
  hp: number;
  maxHp: number;
  exploded: boolean;
  explodeTimer: number;
  aiRole: 'none' | 'traffic' | 'police' | 'missionTarget' | 'convoy' | 'sabotageTarget';
  hasDriver: boolean;
  trafficDirX: number;
  trafficDirZ: number;
  wheelSpin: number;
  airborneTime: number;
  hitFlash: number;
  bulletMarks: THREE.Mesh[];
  bulletMarkCursor: number;
  settledOnGround?: boolean;
  policeStuckTimer?: number;
  policeReverseTimer?: number;
  policeRamCooldown?: number;
  pitchAngle?: number;
  bankAngle?: number;
  throttle?: number;
  turnCooldown?: number;
  trafficWaitTimer?: number;
  trafficBlockedTimer?: number;
  trafficHornCooldown?: number;
  trafficFlashTimer?: number;
  trafficPanicTimer?: number;
  lastStopCoordX?: number;
  lastStopCoordZ?: number;
  zoneDamage: Record<VehicleDamageZone, number>;
  crashDamageCooldown?: number;
}

interface NpcEntity {
  id: number;
  role: 'pedestrian' | 'police' | 'gang';
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  walkPhase: number;
  speed: number;
  dirX: number;
  dirZ: number;
  fleeTimer: number;
  panicTimer: number;
  knockdownTimer: number;
  gettingUpTimer: number;
  shootCooldown: number;
  hitFlash: number;
  dead: boolean;
  deadTimer: number;
  policeMode?: 'patrol' | 'chase' | 'shoot' | 'arrest';
  policeRole?: 'assault' | 'flanker' | 'suppressor';
  dodgeTimer?: number;
  dodgeDir?: number;
  searchAngle?: number;
  animVariant?: number;
  isAirportGuard?: boolean;
  isMissionAlly?: boolean;
  homeX?: number;
  homeZ?: number;
  homeRotY?: number;
  targetVehicleId?: number;
  pedBehavior?: 'sidewalk' | 'stroller' | 'plaza';
  pedAxis?: 'x' | 'z';
  pedSign?: 1 | -1;
  pedBaseSpeed?: number;
  pedPauseTimer?: number;
  pedWaitCooldown?: number;
  pedCrossCooldown?: number;
  pedReaction?: 'none' | 'alert' | 'dodge' | 'flee' | 'cower';
  cowerTimer?: number;
  dangerX?: number;
  dangerZ?: number;
  speechText?: string;
  speechTone?: NpcSpeechBubble['tone'];
  speechTimer?: number;
  speechDuration?: number;
  speechCooldown?: number;
}

interface CutsceneBeat {
  duration: number;
  speaker: string;
  line: string;
  camFrom: THREE.Vector3;
  camTo: THREE.Vector3;
  lookFrom: THREE.Vector3;
  lookTo: THREE.Vector3;
}

const TOTAL_MISSIONS = 12;
const MAX_AMBIENT_PEDS = 28;
const PEDESTRIAN_SHIRT_PALETTE = [
  0xff6b6b,
  0x4ecdc4,
  0xffe66d,
  0x9b5de5,
  0xf15bb5,
  0x00bbf9,
  0xf4a261,
  0x2ec4b6,
  0xe63946,
  0x457b9d,
  0xa8dadc,
  0xf77f00,
];

interface PickupEntity {
  kind: 'cash' | 'health' | 'armor' | 'ammo' | 'bribe' | 'weaponDrop' | 'moneyBag';
  mesh: THREE.Group;
  x: number;
  z: number;
  amount: number;
  life: number;
  weaponId?: EquippableWeaponId;
  magRounds?: number;
  reserveRounds?: number;
  pickupDelay?: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  gravity: number;
}

interface TracerItem {
  mesh: THREE.Mesh;
  life: number;
}

interface RemotePlayerEntity {
  id: string;
  name: string;
  color: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetRotY: number;
  speed: number;
  walkPhase: number;
  weapon: WeaponId;
  aiming: boolean;
  inVehicle: boolean;
  vehicleType: VehicleType;
  vehicleColor: number;
  vehicleSpeed: number;
  health: number;
  wantedStars: number;
  rig: CharacterRig;
  appearanceKey: string;
  vehicleRig: VehicleRig | null;
  activeVehicleType: VehicleType | null;
  activeVehicleColor: number;
  labelSprite: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
}

const VEHICLE_NAMES: Record<VehicleType, string> = {
  sports: 'Antalya GT-X',
  muscle: 'V8 Sabre',
  taxi: 'Antalya Taksi',
  police: 'Polis Devriyesi',
  suv: 'Interceptor SUV',
  motorcycle: 'Antalya R1 Motor',
  jet: 'Antalya Jet',
  airliner: 'Antalya SkyLiner',
  speedboat: 'Antalya Sürat Teknesi',
  yacht: 'Akdeniz Yat',
  gulet: 'Kaleiçi Guleti',
  ship: 'Antalya Kargo Gemisi',
};

const CAR_PALETTE = [0xe63946, 0xff9f1c, 0x2ec4b6, 0x3a86ff, 0x8338ec, 0xf4f1de, 0x52b788];

export class GtaGameEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapStaticCanvas: HTMLCanvasElement | null = null;
  private fullMapCanvas: HTMLCanvasElement | null = null;
  private radarZoom: 'near' | 'wide' = 'near';
  private onHudUpdate: (hud: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private graphicsQuality: GraphicsQuality = (() => {
    try {
      const saved =
        typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(QUALITY_STORAGE_KEY)
          : null;
      if (saved === 'high' || saved === 'balanced' || saved === 'performance') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'balanced';
  })();
  private activeShadowMapSize = 1024;
  private activeShadowHalfExtent = 48;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private vignettePass: ShaderPass | null = null;
  private skyMat!: THREE.ShaderMaterial;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private muzzleLight!: THREE.PointLight;
  private policeSirenLight!: THREE.PointLight;
  private playerHeadlight!: THREE.SpotLight;
  private streetLights: THREE.PointLight[] = [];
  private envDayTex!: THREE.Texture;
  private envTwilightTex!: THREE.Texture;
  private envNightTex!: THREE.Texture;
  private activeEnvKey: 'day' | 'twilight' | 'night' | '' = '';
  private rainLines!: THREE.LineSegments;
  private rainOffsets!: Float32Array;
  private weather: WeatherType = 'sunny';
  private weatherTimer = 75;
  private rainBlend = 0;
  private fogBlend = 0;
  private timeProgress = TIME_PHASE_ANCHOR.morning; // Starts at golden Antalya morning (~08:10)
  private nightFactor = 0;
  private twilightFactor = 0;
  private textures!: CityTextures;
  private city!: CityData;
  public audio = new ProceduralAudio();

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudSyncAccum = 0;
  private minimapAccum = 0;

  // Game phase & core player state
  private phase: GamePhase = 'title';
  private deathAnimType: 'none' | 'wasted' | 'busted' = 'none';
  private deathAnimTimer = 0;
  private readonly deathDuration = 2.15;
  private deathOrbitYaw = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;

  private playerRig!: CharacterRig;
  private playerX = -4;
  private playerY = 0.025;
  private playerZ = -4;
  private playerVy = 0;
  private playerRotY = 0;
  private playerWalkPhase = 0;
  private lastWalkStepCount = 0;
  private playerHitFlash = 0;
  private playerAnimSpeedBlend = 0;
  private playerAimBlend = 0;
  private playerLandTimer = 0;
  private playerLandStrength = 0;
  private playerRecoilTimer = 0;
  private isSwimming = false;
  private swimBlend = 0;
  private swimPhase = 0;
  private lastSwimStrokeCount = 0;
  private health = 100;
  private maxHealth = 100;
  private armor = 50;
  private cash = 250;
  private activeWeapon: WeaponId = 'pistol';
  private lastFirearm: EquippableWeaponId = 'pistol';
  private ownedWeapons: Record<WeaponId, boolean> = {
    unarmed: true,
    knife: false,
    pistol: true,
    smg: false,
    shotgun: false,
    rifle: false,
  };
  private magAmmo: Record<WeaponId, number> = {
    unarmed: 0,
    knife: 0,
    pistol: 12,
    smg: 0,
    shotgun: 0,
    rifle: 0,
  };
  private ammo: Record<WeaponId, number> = {
    unarmed: 0,
    knife: 0,
    pistol: 60,
    smg: 0,
    shotgun: 0,
    rifle: 0,
  };
  private fireCooldown = 0;
  private meleeSwingTimer = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.15;
  private aimToggled = false;
  private virtualAim = false;
  private isAiming = false;
  private nearWeaponShop = false;
  private nearClothingShop = false;
  private nearBarberShop = false;

  private appearance: PlayerAppearance = {
    outfit: 'biker',
    sunglasses: true,
    hairStyle: 'pompadour',
    hairColor: 'black',
    beardStyle: 'stubble',
  };
  private ownedOutfits: Record<OutfitId, boolean> = {
    biker: true,
    miami: false,
    tuxedo: false,
    street: false,
    tactical: false,
    gold: false,
  };
  private ownedHairStyles: Record<HairStyleId, boolean> = {
    pompadour: true,
    buzz: false,
    fade: false,
    slick: false,
    afro: false,
    bald: false,
  };
  private ownedHairColors: Record<HairColorId, boolean> = {
    black: true,
    brown: false,
    blonde: false,
    red: false,
    silver: false,
    neon: false,
  };
  private ownedBeardStyles: Record<BeardStyleId, boolean> = {
    stubble: true,
    clean: false,
    goatee: false,
    full: false,
  };

  // Camera state (damped target angles + presets + manual look timer)
  private cameraYaw = 0;
  private cameraPitch = 0.3;
  private cameraTargetYaw = 0;
  private cameraTargetPitch = 0.3;
  private cameraMode: 0 | 1 | 2 = 0;
  private manualLookTimer = 0;
  private camCurrentPos = new THREE.Vector3(0, 8, -14);
  private camCurrentLook = new THREE.Vector3(0, 1.5, 0);
  private pointerLocked = false;
  private rightMouseDown = false;
  private leftMouseDown = false;
  private lastMousePos = { x: 0, y: 0 };

  // Wanted & police state
  private wantedStars = 0;
  private wantedHeat = 0; // 0..100 builds toward next star
  private wantedEvadeTimer = 0;
  private wantedEvading = false;
  private bustedTimer = 0;
  private arrestToastCooldown = 0;
  private policeSpawnTimer = 0;
  private policeFootSpawnTimer = 0;
  private roadblockTimer = 0;
  private policeHeliRig!: PoliceHeliRig;
  private heliPos = new THREE.Vector3(120, 34, 120);
  private heliOrbitAngle = 0;
  private playerMoveSpeed = 0;
  private lastKnownPlayerX = 0;
  private lastKnownPlayerZ = 0;
  private lastSightTimer = 99;
  private wasInAirport = false;
  private airportAuthorizedEntry = false;

  // Vehicles, NPCs, pickups, VFX
  private nextEntityId = 1;
  private vehicles: VehicleEntity[] = [];
  private currentVehicle: VehicleEntity | null = null;
  private standingOnVehicle: VehicleEntity | null = null;
  private nitro = 100;
  private npcs: NpcEntity[] = [];
  private pickups: PickupEntity[] = [];
  private particles: ParticleItem[] = [];
  private tracers: TracerItem[] = [];
  private skidMarks: THREE.Mesh[] = [];
  private skidCursor = 0;
  private skidAccum = 0;
  private bulletHoleGeo = new THREE.PlaneGeometry(0.16, 0.16);
  private bulletMetalMat!: THREE.MeshStandardMaterial;
  private bulletGlassMat!: THREE.MeshStandardMaterial;

  // Player Settings & Real-Time WebSocket Multiplayer
  private playerName = 'Frank';
  private mouseSensitivity = 1.0;
  private onlineStatus: OnlineStatus = 'offline';
  private onlineRoom = 'antalya-1';
  private onlineDesired = false;
  private ws: WebSocket | null = null;
  private wsReconnectTimer: number | null = null;
  private wsPingTimer: number | null = null;
  private wsReconnectAttempts = 0;
  private webglContextLost = false;
  private lastLoopErrorAt = 0;
  private onlinePlayerId: string | null = null;
  private onlineSyncAccum = 0;
  private remotePlayers = new Map<string, RemotePlayerEntity>();
  private onlineChat: OnlineChatMessage[] = [];
  private language: LanguageCode = loadSavedLanguage();

  // Mission & Beacon system
  private missionBeaconMesh!: THREE.Group;
  private missionTargetMesh!: THREE.Group;
  private shopBeaconMesh!: THREE.Group;
  private clothingBeaconMesh!: THREE.Group;
  private barberBeaconMesh!: THREE.Group;
  private mission: MissionSnapshot = {
    active: false,
    index: 0,
    totalMissions: TOTAL_MISSIONS,
    type: 'none',
    title: getTranslations(this.language).hud.freeRoamTitle,
    objective: getTranslations(this.language).hud.freeRoamObjective,
    timeLeft: 0,
    reward: 0,
  };
  private missionTargetPos = new THREE.Vector3();
  private missionVehicleId: number | null = null;
  private missionGangLeft = 0;
  private missionSabotageLeft = 0;
  private missionStage = 0;
  private missionCounter = 0;
  private raceCheckpoints: THREE.Vector3[] = [];
  private raceCheckpointIdx = 0;
  private missionCompanionNpc: NpcEntity | null = null;
  private missionCompanionInCar = false;
  private pedSpawnAccum = 0;
  private aiHornGlobalCooldown = 0;
  private ambientDialogueTimer = 0;
  private globalSpeechCooldown = 0;
  private readonly _speechProjVec = new THREE.Vector3();
  private cutsceneActive = false;
  private cutsceneTitle = '';
  private cutsceneBeats: CutsceneBeat[] = [];
  private cutsceneBeatIdx = 0;
  private cutsceneBeatElapsed = 0;
  private cutsceneOnComplete: (() => void) | null = null;
  private activeMissionChoice: MissionChoiceState | null = null;
  private missionChoiceCallback: ((optionId: string) => void) | null = null;
  private finaleApproach: 'none' | 'subtle' | 'loud' = 'none';
  private finaleEnding: 'none' | 'betrayRico' | 'dealMarcus' | 'thirdWay' = 'none';

  // Stats, Toast & GTA Mission Banner
  private stats = { missionsCompleted: 0, vehiclesHijacked: 0, stuntCash: 0 };
  private promptText = '';
  private toastText = '';
  private toastTone: HudSnapshot['toastTone'] = 'cash';
  private toastTimer = 0;
  private missionBanner: HudSnapshot['missionBanner'] = null;
  private missionBannerTimer = 0;

  // Input sets
  private held = new Set<string>();
  private justPressed = new Set<string>();

  // PlayStation DualSense & Gamepad state
  private dualsense = new DualSenseController();
  private hapticsEnabled = (() => {
    try {
      return typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem('theft_solaris_haptics') !== '0'
        : true;
    } catch {
      return true;
    }
  })();
  private prevGamepadConnected = false;

  // Virtual touch / mobile inputs
  private virtualMoveX = 0; // -1 (left) .. 1 (right)
  private virtualMoveY = 0; // -1 (back) .. 1 (forward)
  private virtualFire = false;
  private virtualSprint = false;
  private virtualBrake = false;
  private virtualGas = false;
  private virtualReverse = false;
  private virtualClimb = false;
  private virtualDive = false;
  private virtualJumpQueued = false;
  private activeCameraTouchId: number | null = null;
  private lastTouchPos = { x: 0, y: 0 };
  private lastTouchTimestamp = 0;

  // Bound listeners
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onVisibilityChangeBound: () => void;
  private onPageHideBound: () => void;
  private onResizeBound: () => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onTouchStartBound: (e: TouchEvent) => void;
  private onTouchMoveBound: (e: TouchEvent) => void;
  private onTouchEndBound: (e: TouchEvent) => void;
  private onGamepadConnectedBound: (e: GamepadEvent) => void;
  private onGamepadDisconnectedBound: (e: GamepadEvent) => void;
  private onWebglContextLostBound: (e: Event) => void;
  private onWebglContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    minimapCanvas: HTMLCanvasElement | null,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.minimapCanvas = minimapCanvas;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onVisibilityChangeBound = this.handleVisibilityChange.bind(this);
    this.onPageHideBound = this.handlePageHide.bind(this);
    this.onResizeBound = this.handleResize.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();
    this.onPointerLockChangeBound = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer?.domElement;
      this.emitHud();
    };
    this.onTouchStartBound = this.handleTouchStart.bind(this);
    this.onTouchMoveBound = this.handleTouchMove.bind(this);
    this.onTouchEndBound = this.handleTouchEnd.bind(this);
    this.onGamepadConnectedBound = (e: GamepadEvent) => {
      this.dualsense.setActiveIndex(e.gamepad.index);
      const gp = this.dualsense.poll();
      this.prevGamepadConnected = gp.connected;
      if (gp.connected) {
        this.showToast(getTranslations(this.language).engine.gamepadConnectedToast(gp.name), 'mission');
        this.triggerHaptic(0.35, 0.25, 110);
      }
      this.emitHud();
    };
    this.onGamepadDisconnectedBound = () => {
      const gp = this.dualsense.poll();
      this.prevGamepadConnected = gp.connected;
      if (!gp.connected) {
        this.showToast(getTranslations(this.language).engine.gamepadDisconnectedToast, 'mission');
      }
      this.emitHud();
    };
    this.onWebglContextLostBound = (e: Event) => {
      e.preventDefault();
      this.webglContextLost = true;
    };
    this.onWebglContextRestoredBound = () => {
      this.webglContextLost = false;
      this.lastTime = performance.now();
    };

    this.initScene();
    this.bindEvents();
    this.populateWorld();
    this.emitHud();
    this.startLoop();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public setFullMapCanvas(canvas: HTMLCanvasElement | null): void {
    this.fullMapCanvas = canvas;
    if (canvas && this.phase === 'map') {
      this.drawFullMap();
    }
  }

  public toggleRadarZoom(): void {
    this.radarZoom = this.radarZoom === 'near' ? 'wide' : 'near';
    this.drawMinimap();
    this.emitHud();
  }

  public openMap(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.phase = 'map';
    this.clearAllInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
    requestAnimationFrame(() => this.drawFullMap());
  }

  public closeMap(): void {
    if (this.phase !== 'map') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.emitHud();
  }

  public toggleMap(): void {
    if (this.phase === 'map') {
      this.closeMap();
    } else if (this.phase === 'playing') {
      this.openMap();
    }
  }

  private getTargetDpr(w: number, h: number): number {
    if (this.isSoftwareGl) return 1;
    const pixels = w * h;
    const isHighDpiTouch =
      window.devicePixelRatio > 2 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (this.graphicsQuality === 'performance') {
      return pixels > 1400000 ? 0.95 : 1.0;
    }
    if (this.graphicsQuality === 'balanced') {
      const maxDpr = isHighDpiTouch ? 1.2 : pixels > 1600000 ? 1.15 : 1.3;
      return Math.min(window.devicePixelRatio, maxDpr);
    }
    const maxDpr = isHighDpiTouch ? 1.4 : pixels > 2000000 ? 1.35 : 1.6;
    return Math.min(window.devicePixelRatio, maxDpr);
  }

  private rebuildPostProcessing(w: number, h: number, dpr: number): void {
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.vignettePass = null;

    if (this.isSoftwareGl || this.graphicsQuality === 'performance') {
      return;
    }

    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(w * dpr)),
      Math.max(1, Math.floor(h * dpr)),
      {
        type: THREE.HalfFloatType,
        samples: 0,
      },
    );
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    if (this.graphicsQuality === 'high') {
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * 0.25)), Math.max(1, Math.floor(h * 0.25))),
        0.16,
        0.32,
        0.92,
      );
      this.composer.addPass(this.bloomPass);
    }

    this.vignettePass = new ShaderPass(CinematicVignetteShader);
    this.vignettePass.uniforms.uTexelSize.value.set(
      1 / Math.max(1, Math.floor(w * dpr)),
      1 / Math.max(1, Math.floor(h * dpr)),
    );
    this.composer.addPass(this.vignettePass);
    this.composer.addPass(new OutputPass());
  }

  private applyGraphicsQuality(rebuildTargets = true): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.getTargetDpr(w, h);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);

    if (this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = false;
      this.dirLight.castShadow = false;
      return;
    }

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type =
      this.graphicsQuality === 'performance' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.dirLight.castShadow = true;

    let mapSize = 2048;
    let halfExt = 46;
    let radius = 1.25;
    if (this.graphicsQuality === 'high') {
      mapSize = 4096;
      halfExt = 52;
      radius = 1.35;
    } else if (this.graphicsQuality === 'performance') {
      mapSize = 1024;
      halfExt = 38;
      radius = 1.0;
    }

    const sizeChanged = this.activeShadowMapSize !== mapSize;
    this.activeShadowMapSize = mapSize;
    this.activeShadowHalfExtent = halfExt;
    this.dirLight.shadow.mapSize.set(mapSize, mapSize);
    this.dirLight.shadow.camera.left = -halfExt;
    this.dirLight.shadow.camera.right = halfExt;
    this.dirLight.shadow.camera.top = halfExt;
    this.dirLight.shadow.camera.bottom = -halfExt;
    this.dirLight.shadow.radius = radius;
    this.dirLight.shadow.camera.updateProjectionMatrix();
    if (sizeChanged && this.dirLight.shadow.map) {
      this.dirLight.shadow.map.dispose();
      this.dirLight.shadow.map = null;
    }

    if (rebuildTargets) {
      this.rebuildPostProcessing(w, h, dpr);
    }
  }

  private initScene(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.getTargetDpr(w, h);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8ec0e3);
    this.scene.fog = new THREE.FogExp2(0x8ec0e3, 0.0014);

    // Pre-bake 3 HDR-range PMREM environment cubemaps (Day, Twilight, Night) for realistic IBL reflections at every hour
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const buildSkyEnvTex = (mode: 'day' | 'twilight' | 'night'): THREE.Texture => {
      const envScene = new THREE.Scene();
      const envSkyGeo = new THREE.SphereGeometry(20, 24, 16);
      const isNight = mode === 'night' ? 1.0 : 0.0;
      const isTwilight = mode === 'twilight' ? 1.0 : 0.0;
      const envSkyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          uIsNight: { value: isNight },
          uIsTwilight: { value: isTwilight },
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uIsNight;
          uniform float uIsTwilight;
          varying vec3 vDir;
          void main() {
            float y = vDir.y;
            vec3 zenith = mix(vec3(0.10, 0.38, 0.74), vec3(0.11, 0.14, 0.34), uIsTwilight);
            zenith = mix(zenith, vec3(0.045, 0.085, 0.21), uIsNight);
            vec3 mid = mix(vec3(0.42, 0.71, 0.92), vec3(0.48, 0.28, 0.42), uIsTwilight);
            mid = mix(mid, vec3(0.09, 0.16, 0.34), uIsNight);
            vec3 horizon = mix(vec3(0.96, 0.82, 0.60), vec3(1.18, 0.50, 0.26), uIsTwilight);
            horizon = mix(horizon, vec3(0.22, 0.30, 0.48), uIsNight);
            vec3 ground = mix(vec3(0.18, 0.22, 0.26), vec3(0.15, 0.11, 0.13), uIsTwilight);
            ground = mix(ground, vec3(0.14, 0.13, 0.16), uIsNight);

            vec3 col = y >= 0.0
              ? mix(horizon, mix(mid, zenith, smoothstep(0.14, 0.72, y)), smoothstep(0.0, 0.26, y))
              : mix(horizon * 0.58, ground, smoothstep(0.0, -0.24, y));

            float az = atan(vDir.x, vDir.z);
            float skyLineH = 0.03 + 0.05 * step(0.42, fract(sin(floor(az * 14.0)) * 43758.54));
            if (y > -0.02 && y < skyLineH) {
              vec3 cityRefl = mix(
                vec3(0.68, 0.66, 0.60) + vec3(0.25, 0.20, 0.12) * step(0.6, fract(az * 9.0)),
                vec3(1.65, 1.05, 0.48) * step(0.48, fract(sin(floor(az * 26.0)) * 9143.2)),
                uIsNight * 0.92 + uIsTwilight * 0.40
              );
              col = mix(col, cityRefl, 0.58);
            }

            vec3 lightDir = normalize(mix(
              mix(vec3(-0.68, 0.44, -0.45), vec3(-0.88, 0.14, -0.22), uIsTwilight),
              vec3(0.45, 0.55, 0.35),
              uIsNight
            ));
            float lDot = max(dot(normalize(vDir), lightDir), 0.0);
            vec3 coreGlow = mix(vec3(3.4, 2.6, 1.7), vec3(3.8, 1.75, 0.75), uIsTwilight);
            coreGlow = mix(coreGlow, vec3(0.95, 1.15, 1.65), uIsNight);
            col += coreGlow * pow(lDot, 36.0);
            col += coreGlow * 0.22 * pow(lDot, 5.0);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      envScene.add(new THREE.Mesh(envSkyGeo, envSkyMat));
      const tex = pmrem.fromScene(envScene, 0.026).texture;
      envSkyGeo.dispose();
      envSkyMat.dispose();
      return tex;
    };
    this.envDayTex = buildSkyEnvTex('day');
    this.envTwilightTex = buildSkyEnvTex('twilight');
    this.envNightTex = buildSkyEnvTex('night');
    this.scene.environment = this.envDayTex;
    this.activeEnvKey = 'day';
    pmrem.dispose();

    // Mediterranean Azure Sky Dome Shader with Mie Forward Scattering, Cirrus/Cumulus Clouds & Starfield
    const skyGeo = new THREE.SphereGeometry(1050, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1d63b8) },
        midColor: { value: new THREE.Color(0x6ab4e8) },
        horizonColor: { value: new THREE.Color(0xf6d19a) },
        sunDir: { value: _sunDirVec.clone() },
        moonDir: { value: _moonDirVec.clone() },
        uTime: { value: 0 },
        uOvercast: { value: 0 },
        uFogBlend: { value: 0 },
        uNightFactor: { value: 0 },
        uTwilightFactor: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 moonDir;
        uniform float uTime;
        uniform float uOvercast;
        uniform float uFogBlend;
        uniform float uNightFactor;
        uniform float uTwilightFactor;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float hash31(vec3 p) {
          p = fract(p * vec3(0.1031, 0.1030, 0.0973));
          p += dot(p, p.yxz + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = rot * p * 2.04;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, max(h, 0.0)));
          col = mix(col, topColor, smoothstep(0.18, 0.72, max(h, 0.0)));

          float clearSky = 1.0 - clamp(uOvercast, 0.0, 1.0);
          float dayVis = (1.0 - smoothstep(0.45, 0.92, uNightFactor)) * smoothstep(-0.08, 0.16, sunDir.y);

          // Henyey-Greenstein Mie forward scattering + solar disc & Antalya sunset horizon glow
          float sunDot = max(dot(dir, sunDir), 0.0);
          float g = 0.76;
          float hg = (1.0 - g * g) / pow(max(0.05, 1.0 + g * g - 2.0 * g * sunDot), 1.5);
          vec3 sunGlowCol = mix(vec3(1.06, 0.88, 0.58), vec3(1.24, 0.50, 0.24), uTwilightFactor);
          col += sunGlowCol * hg * (0.045 + 0.065 * uTwilightFactor) * clearSky * dayVis;
          col += sunGlowCol * pow(sunDot, 7.0) * (0.26 + 0.34 * uTwilightFactor) * clearSky * dayVis;
          col += vec3(1.25, 1.02, 0.74) * pow(sunDot, 48.0) * 0.45 * clearSky * dayVis;
          col += vec3(1.55, 1.30, 0.96) * smoothstep(0.9968, 0.9993, sunDot) * 1.55 * (0.16 + 0.84 * clearSky) * dayVis;
          col += vec3(1.05, 0.62, 0.36) * exp(-abs(h) * 7.2) * (0.14 + 0.28 * uTwilightFactor) * clearSky * dayVis;

          // Silver-blue Antalya Moon disc, nocturnal halo & distant Antalya coastal city skyglow
          float moonVis = smoothstep(0.28, 0.85, uNightFactor) * smoothstep(-0.04, 0.14, moonDir.y);
          float moonDot = max(dot(dir, moonDir), 0.0);
          col += vec3(0.42, 0.58, 0.88) * pow(moonDot, 16.0) * 0.30 * clearSky * moonVis;
          col += vec3(0.95, 0.98, 1.08) * smoothstep(0.9980, 0.9991, moonDot) * 1.35 * (0.25 + 0.75 * clearSky) * moonVis;
          col += vec3(0.26, 0.18, 0.11) * exp(-abs(h) * 12.0) * uNightFactor * 0.38;

          // Procedural Antalya cumulus + high-altitude wispy cirrus clouds
          float cloudAlpha = 0.0;
          if (h > 0.012) {
            vec2 cuv = dir.xz / (h + 0.16);
            float density = fbm(cuv * 1.25 + vec2(uTime * 0.018, -uTime * 0.012));
            float cirrus = smoothstep(0.56, 0.88, fbm(cuv * vec2(2.6, 1.1) - vec2(uTime * 0.008, 0.0))) * 0.35;
            float cloud = max(smoothstep(0.46 - uOvercast * 0.26, 0.82, density), cirrus * clearSky);
            float rimLight = smoothstep(0.32, 0.78, density) * (0.35 + 0.85 * pow(sunDot, 3.0) + 0.08 * hg) * clearSky;
            vec3 clearCloudBase = mix(vec3(1.0, 0.97, 0.92), vec3(0.94, 0.97, 1.02), smoothstep(0.04, 0.45, h));
            clearCloudBase += mix(vec3(1.08, 0.92, 0.70), vec3(1.26, 0.54, 0.28), uTwilightFactor) * rimLight * 0.38;
            vec3 sunsetCloudCol = mix(vec3(0.98, 0.52, 0.38), vec3(0.46, 0.35, 0.56), smoothstep(0.04, 0.45, h));
            clearCloudBase = mix(clearCloudBase, sunsetCloudCol, uTwilightFactor * 0.65);
            vec3 nightCloudCol = mix(vec3(0.08, 0.12, 0.22), vec3(0.04, 0.06, 0.13), smoothstep(0.04, 0.45, h));
            nightCloudCol += vec3(0.20, 0.26, 0.40) * pow(moonDot, 6.0);
            clearCloudBase = mix(clearCloudBase, nightCloudCol, uNightFactor);
            vec3 stormCloudCol = mix(vec3(0.32, 0.38, 0.48), vec3(0.13, 0.17, 0.24), smoothstep(0.04, 0.45, h));
            stormCloudCol *= mix(1.0, 0.28, uNightFactor);
            vec3 cloudCol = mix(clearCloudBase, stormCloudCol, uOvercast);
            cloudAlpha = cloud * (0.52 + uOvercast * 0.38) * smoothstep(0.012, 0.15, h);
            col = mix(col, cloudCol, cloudAlpha);
          }

          // Twinkling night starfield + subtle galactic band above Antalya
          if (h > 0.02 && uNightFactor > 0.12) {
            float mwBand = exp(-pow((dir.x * 0.6 + dir.z * 0.8 - 0.15) * 3.2, 2.0)) * smoothstep(0.08, 0.45, h);
            float mwTex = fbm(dir.xz * 4.5 + 3.1);
            col += vec3(0.06, 0.08, 0.15) * mwBand * mwTex * smoothstep(0.25, 0.85, uNightFactor) * clearSky * (1.0 - cloudAlpha);

            vec3 starCell = floor(dir * 205.0);
            float rnd = hash31(starCell);
            if (rnd > 0.9905) {
              vec3 starCenter = normalize(starCell + 0.5);
              float distToStar = length(dir - starCenter) * 205.0;
              float starShape = smoothstep(0.34, 0.04, distToStar);
              float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + rnd * 6.0) + rnd * 90.0);
              float starMask = smoothstep(0.02, 0.22, h) * smoothstep(0.12, 0.72, uNightFactor) * clearSky * (1.0 - cloudAlpha);
              vec3 starTint = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.92, 0.80), fract(rnd * 73.1));
              col += starTint * starShape * twinkle * starMask * (0.8 + 0.75 * smoothstep(0.9905, 0.999, rnd));
            }
          }

          // Thick horizon haze blend during fog
          col = mix(col, horizonColor, clamp(uFogBlend * 0.74 * (1.0 - smoothstep(0.0, 0.55, max(h, 0.0))), 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.2, 1350);

    // Bright Mediterranean Antalya sunlight & sky fill lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x9ed4ff, 0x4a4238, 0.88);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe8c2, 2.4);
    this.dirLight.position.set(-82, 78, -54);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 260;
    const d = 48;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.00014;
    this.dirLight.shadow.normalBias = 0.009;
    this.dirLight.shadow.radius = 1.35;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffe7cf, 0.52);
    this.rimLight.position.set(60, 34, 70);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight(0xffbe55, 0, 14, 2);
    this.scene.add(this.muzzleLight);

    this.policeSirenLight = new THREE.PointLight(0xff2244, 0, 18, 2);
    this.scene.add(this.policeSirenLight);

    this.playerHeadlight = new THREE.SpotLight(0xfff1d6, 0, 72, Math.PI * 0.28, 0.72, 1.35);
    this.playerHeadlight.castShadow = false;
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    // 4 pooled dynamic streetlamp PointLights illuminating nearby cars, sidewalks, trees & pedestrians at night
    for (let i = 0; i < 4; i++) {
      const sl = new THREE.PointLight(0xffbe6b, 0, 34, 1.45);
      sl.castShadow = false;
      this.scene.add(sl);
      this.streetLights.push(sl);
    }

    this.applyGraphicsQuality(true);

    // Build textures and city
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createCityTextures(maxAniso);
    this.bulletMetalMat = new THREE.MeshStandardMaterial({
      map: this.textures.bulletHoleMetal,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      roughness: 0.55,
      metalness: 0.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.bulletGlassMat = new THREE.MeshStandardMaterial({
      map: this.textures.bulletHoleGlass,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.city = buildCity(this.textures);
    this.scene.add(this.city.group);

    // Player character (Frank)
    this.playerRig = createCharacterMesh('player', 0x1d2330, this.textures.contactShadow, this.textures);
    this.playerRig.group.rotation.order = 'YXZ';
    this.playerX = this.city.spawnPoints.player.x;
    this.playerZ = this.city.spawnPoints.player.z;
    this.playerY = this.getGroundHeight(this.playerX, this.playerZ) + 0.025;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.playerRig.group);
    this.syncPlayerWeaponMesh();

    // Police Pursuit Helicopter (active at 4-5 stars)
    this.policeHeliRig = createPoliceHeliMesh();
    this.policeHeliRig.group.visible = false;
    this.policeHeliRig.spotTarget.visible = false;
    this.scene.add(this.policeHeliRig.group);
    this.scene.add(this.policeHeliRig.spotTarget);

    // Mission hub beacon, active target marker & Solaris Arms weapon shop beacon
    this.missionBeaconMesh = this.createBeaconMesh(0xffbe0b);
    this.syncMissionStartPoint();
    this.scene.add(this.missionBeaconMesh);

    this.missionTargetMesh = this.createBeaconMesh(0x00f5d4);
    this.missionTargetMesh.visible = false;
    this.scene.add(this.missionTargetMesh);

    this.shopBeaconMesh = this.createBeaconMesh(0xff4d6d);
    this.shopBeaconMesh.position.copy(this.city.weaponShopPos);
    this.scene.add(this.shopBeaconMesh);

    this.clothingBeaconMesh = this.createBeaconMesh(0xff70a6);
    this.clothingBeaconMesh.position.copy(this.city.clothingShopPos);
    this.scene.add(this.clothingBeaconMesh);

    this.barberBeaconMesh = this.createBeaconMesh(0x38bdf8);
    this.barberBeaconMesh.position.copy(this.city.barberShopPos);
    this.scene.add(this.barberBeaconMesh);

    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);

    // 3D Rain Streak Particle System (follows player seamlessly across city & peaks)
    const dropCount = 1100;
    this.rainOffsets = new Float32Array(dropCount * 3);
    const rainPositions = new Float32Array(dropCount * 2 * 3);
    for (let i = 0; i < dropCount; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 76;
      this.rainOffsets[i * 3 + 1] = Math.random() * 34;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2e6ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Pre-allocate smooth spherical particle pool (no blocky cubes)
    const pGeo = new THREE.IcosahedronGeometry(0.24, 1);
    for (let i = 0; i < 120; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        startScale: 1,
        endScale: 0.1,
        gravity: 0,
      });
    }

    // Pre-allocate asphalt tire skid-mark ring buffer (zero runtime heap allocations)
    const skidGeo = new THREE.PlaneGeometry(0.28, 0.92);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0c10,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    for (let i = 0; i < 140; i++) {
      const sMesh = new THREE.Mesh(skidGeo, skidMat);
      sMesh.visible = false;
      sMesh.rotation.order = 'YXZ';
      this.scene.add(sMesh);
      this.skidMarks.push(sMesh);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createBeaconMesh(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.65, 32),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    const corona = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.05, 3.2, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    corona.position.y = 1.65;
    g.add(corona);

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.15, 4),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88 }),
    );
    arrow.rotation.x = Math.PI;
    arrow.position.y = 4.0;
    g.add(arrow);
    return g;
  }

  private setBeaconColor(group: THREE.Group, colorHex: number): void {
    group.children.forEach((child) => {
      const m = child as THREE.Mesh;
      if (m.material && (m.material as THREE.MeshBasicMaterial).color) {
        (m.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      }
    });
  }

  private populateWorld(): void {
    // Clear existing dynamic entities
    this.vehicles.forEach((v) => this.scene.remove(v.rig.group));
    this.npcs.forEach((n) => this.scene.remove(n.rig.group));
    this.pickups.forEach((p) => this.scene.remove(p.mesh));
    this.vehicles = [];
    this.npcs = [];
    this.pickups = [];
    this.currentVehicle = null;
    this.skidMarks.forEach((s) => (s.visible = false));
    this.skidCursor = 0;

    // 1. Spawn parked sports/muscle/SUV cars near player, plaza, airport & mountain trailhead
    const starterTypes: VehicleType[] = ['sports', 'muscle', 'taxi', 'sports', 'suv', 'muscle', 'suv', 'sports'];
    this.city.spawnPoints.parkedCars.forEach((sp, i) => {
      const vt = starterTypes[i % starterTypes.length];
      const col = vt === 'taxi' ? 0xffbe0b : CAR_PALETTE[i % CAR_PALETTE.length];
      this.spawnVehicle(vt, col, sp.x, sp.z, sp.rotY, 'none', false);
    });

    // 1b. Spawn parked sportbikes in city, boardwalk & Solaris Airport
    const bikeColors = [0xff2a55, 0x00f5d4, 0xffbe0b, 0x3a86ff, 0xf8fafc];
    this.city.spawnPoints.parkedMotorcycles.forEach((sp, i) => {
      this.spawnVehicle('motorcycle', bikeColors[i % bikeColors.length], sp.x, sp.z, sp.rotY, 'none', false);
    });

    // 1c. Spawn flyable aircraft at far Solaris International Airport (Runway 09/27 & Apron)
    this.spawnVehicle('jet', 0xf8fafc, 108, 566, -Math.PI / 2, 'none', false);
    this.spawnVehicle('jet', 0x3a86ff, 76, 518, Math.PI * 0.78, 'none', false);
    this.spawnVehicle('airliner', 0xf1f5f9, -40, 524, -0.35, 'none', false);
    this.spawnVehicle('airliner', 0xe2e8f0, 48, 534, -Math.PI * 0.65, 'none', false);

    // 1d. Spawn boardable & drivable Antalya watercraft (speedboats, yachts, gulets & cargo ship)
    this.city.spawnPoints.parkedBoats.forEach((b) => {
      this.spawnVehicle(b.type, b.color, b.x, b.z, b.rotY, 'none', false);
    });

    // 2. Spawn cruising traffic cars & motorcycles along expanded 5x5 city avenues + Airport Expressway
    const trafficTypes: VehicleType[] = ['taxi', 'muscle', 'suv', 'sports', 'motorcycle'];
    for (let i = 0; i < 24; i++) {
      const vt = trafficTypes[i % trafficTypes.length];
      const col =
        vt === 'taxi'
          ? 0xffbe0b
          : vt === 'motorcycle'
            ? bikeColors[i % bikeColors.length]
            : CAR_PALETTE[(i + 2) % CAR_PALETTE.length];
      if (i >= 21) {
        // Cruising expressway traffic connecting downtown to far Airport
        const dir = i % 2 === 0 ? 1 : -1;
        const laneOffset = dir > 0 ? 4.2 : -4.2;
        const zPos = 225 + (i - 21) * 78;
        const v = this.spawnVehicle(vt, col, laneOffset, zPos, dir > 0 ? 0 : Math.PI, 'traffic', true);
        v.trafficDirX = 0;
        v.trafficDirZ = dir;
        v.speed = (vt === 'motorcycle' ? 13.5 : 10.5) + (i % 2) * 1.5;
        continue;
      }
      const alongZ = i % 2 === 0;
      const laneOffset = i % 4 < 2 ? 3.8 : -3.8;
      const roadLine = ROAD_COORDS[i % ROAD_COORDS.length];
      const posAlong = -105 + ((i * 27) % 270);
      const x = alongZ ? roadLine + laneOffset : posAlong;
      const z = alongZ ? posAlong : roadLine + laneOffset;
      const dir = laneOffset > 0 ? 1 : -1;
      const rotY = alongZ ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const v = this.spawnVehicle(vt, col, x, z, rotY, 'traffic', true);
      v.trafficDirX = alongZ ? 0 : dir;
      v.trafficDirZ = alongZ ? dir : 0;
      v.speed = (vt === 'motorcycle' ? 11.5 : 8) + (i % 3) * 1.5;
    }

    // 3. Spawn ambient pedestrians along city sidewalks, plazas & coastal boardwalk
    this.pedSpawnAccum = 0;
    for (let i = 0; i < MAX_AMBIENT_PEDS; i++) {
      const spot = this.findValidPedestrianSpawn();
      if (spot) {
        const ped = this.spawnNpc(
          'pedestrian',
          PEDESTRIAN_SHIRT_PALETTE[i % PEDESTRIAN_SHIRT_PALETTE.length],
          spot.x,
          spot.z,
        );
        this.configurePedestrianPattern(ped, spot.axis, spot.sign, spot.behavior);
      }
    }

    // 3b. Spawn armed security officers at Antalya Airport Main Entrance Checkpoint
    for (const gs of this.city.airportSecurity.guardSpawns) {
      const guard = this.spawnNpc('police', 0x162b4d, gs.x, gs.z);
      guard.isAirportGuard = true;
      guard.homeX = gs.x;
      guard.homeZ = gs.z;
      guard.homeRotY = gs.rotY;
      guard.rotY = gs.rotY;
      guard.speed = 0;
      guard.policeMode = 'patrol';
      guard.rig.group.rotation.y = gs.rotY;
    }

    // 4. Spawn collectible pickups + Police Bribe Stars + Landmarks & Mount Solaris Summit rewards
    const pickupSpots: { kind: PickupEntity['kind']; x: number; z: number; amount: number }[] = [
      { kind: 'armor', x: -39, z: -22, amount: 50 },
      { kind: 'ammo', x: -18, z: -30, amount: 45 },
      { kind: 'cash', x: 0, z: 0, amount: 100 },
      { kind: 'health', x: 60, z: -60, amount: 45 },
      { kind: 'ammo', x: -60, z: 60, amount: 45 },
      { kind: 'cash', x: -120, z: 0, amount: 150 },
      { kind: 'armor', x: 90, z: -42, amount: 50 },
      { kind: 'bribe', x: -158, z: 0, amount: 1 },
      { kind: 'bribe', x: 30, z: -90, amount: 1 },
      { kind: 'bribe', x: -90, z: 30, amount: 1 },
      { kind: 'bribe', x: 30, z: 150, amount: 1 }, // Solaris Central Park gazebo area
      { kind: 'health', x: 150, z: 114, amount: 55 }, // Solaris Grand Stadium south entrance plaza
      { kind: 'ammo', x: -60, z: 280, amount: 60 }, // Industrial Port yard
      { kind: 'cash', x: -82, z: 310, amount: 250 },
      { kind: 'cash', x: -210, z: -142, amount: 300 }, // Coastal Lighthouse Spit
      { kind: 'cash', x: -4.2, z: -236, amount: 500 },
      { kind: 'armor', x: -19.8, z: -240, amount: 50 },
      // Hidden $1,000,000 sea cash bag Easter egg (never displayed on minimap or full map)
      { kind: 'moneyBag', x: -325, z: 225, amount: 1000000 },
    ];
    pickupSpots.forEach((ps) => this.spawnPickup(ps.kind, ps.x, ps.z, ps.amount));
  }

  private isWatercraft(type: VehicleType): boolean {
    return type === 'speedboat' || type === 'yacht' || type === 'gulet' || type === 'ship';
  }

  private getGroundHeight(x: number, z: number): number {
    return this.city.getSurfaceHeight(x, z);
  }

  private spawnVehicle(
    type: VehicleType,
    colorHex: number,
    x: number,
    z: number,
    rotY: number,
    aiRole: VehicleEntity['aiRole'],
    hasDriver: boolean,
  ): VehicleEntity {
    const rig = createVehicleMesh(
      type,
      colorHex,
      this.textures.contactShadow,
      this.textures.headlightGlow,
      this.textures,
    );
    rig.group.rotation.order = 'YXZ';
    const gy = this.isWatercraft(type) ? -0.22 : this.getGroundHeight(x, z);
    rig.group.position.set(x, gy, z);
    rig.group.rotation.y = rotY;
    if (rig.driverGroup) rig.driverGroup.visible = hasDriver;
    this.scene.add(rig.group);

    const maxHp =
      type === 'ship'
        ? 950
        : type === 'airliner'
          ? 380
          : type === 'gulet'
            ? 320
            : type === 'yacht'
              ? 260
              : type === 'jet'
                ? 240
                : type === 'suv' || type === 'police'
                  ? 180
                  : type === 'speedboat'
                    ? 165
                    : type === 'sports'
                      ? 120
                      : type === 'motorcycle'
                        ? 95
                        : 140;
    const entity: VehicleEntity = {
      id: this.nextEntityId++,
      type,
      label: VEHICLE_NAMES[type],
      rig,
      x,
      y: gy,
      z,
      vy: 0,
      rotY,
      moveYaw: rotY,
      speed: 0,
      prevSpeed: 0,
      steerAngle: 0,
      suspY: 0,
      suspVel: 0,
      bodyPitch: 0,
      bodyPitchVel: 0,
      bodyRoll: 0,
      bodyRollVel: 0,
      gear: 1,
      shiftDipTimer: 0,
      hp: maxHp,
      maxHp,
      exploded: false,
      explodeTimer: 0,
      aiRole,
      hasDriver,
      trafficDirX: Math.sin(rotY),
      trafficDirZ: Math.cos(rotY),
      wheelSpin: 0,
      airborneTime: 0,
      hitFlash: 0,
      bulletMarks: [],
      bulletMarkCursor: 0,
      pitchAngle: 0,
      bankAngle: 0,
      throttle: 0,
      zoneDamage: { front: 0, rear: 0, left: 0, right: 0 },
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnNpc(role: NpcEntity['role'], colorHex: number, x: number, z: number): NpcEntity {
    const rig = createCharacterMesh(role, colorHex, this.textures.contactShadow, this.textures);
    const gy = this.getGroundHeight(x, z) + 0.025;
    rig.group.position.set(x, gy, z);
    this.scene.add(rig.group);

    const ang = Math.random() * Math.PI * 2;
    const maxHp = role === 'police' ? 95 : role === 'gang' ? 85 : 50;
    const policeRoles: NpcEntity['policeRole'][] = ['assault', 'flanker', 'suppressor'];
    const assignedId = this.nextEntityId++;
    const npc: NpcEntity = {
      id: assignedId,
      role,
      rig,
      x,
      y: gy,
      z,
      rotY: ang,
      hp: maxHp,
      maxHp,
      walkPhase: Math.random() * Math.PI * 2,
      speed: role === 'pedestrian' ? 2.6 : 5.4,
      dirX: Math.sin(ang),
      dirZ: Math.cos(ang),
      fleeTimer: 0,
      panicTimer: 0,
      knockdownTimer: 0,
      gettingUpTimer: 0,
      shootCooldown: 0.8 + Math.random() * 0.6,
      hitFlash: 0,
      dead: false,
      deadTimer: 0,
      policeRole: role === 'police' ? policeRoles[assignedId % policeRoles.length] : undefined,
      dodgeTimer: 0,
      dodgeDir: assignedId % 2 === 0 ? 1 : -1,
      searchAngle: ((assignedId % 6) / 6) * Math.PI * 2,
      animVariant: assignedId % 3,
      pedBehavior: role === 'pedestrian' ? (assignedId % 5 === 0 ? 'stroller' : 'sidewalk') : undefined,
      pedAxis: role === 'pedestrian' ? (assignedId % 2 === 0 ? 'z' : 'x') : undefined,
      pedSign: role === 'pedestrian' ? (assignedId % 4 < 2 ? 1 : -1) : undefined,
      pedBaseSpeed: role === 'pedestrian' ? 2.0 + (assignedId % 5) * 0.18 : undefined,
      pedPauseTimer: 0,
      pedWaitCooldown: 1 + (assignedId % 4),
      pedCrossCooldown: 2 + (assignedId % 3),
      pedReaction: 'none',
      cowerTimer: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  private configurePedestrianPattern(
    npc: NpcEntity,
    axis: 'x' | 'z',
    sign: 1 | -1,
    behavior: 'sidewalk' | 'stroller' | 'plaza',
  ): void {
    npc.pedAxis = axis;
    npc.pedSign = sign;
    npc.pedBehavior = behavior;
    npc.dirX = axis === 'x' ? sign : 0;
    npc.dirZ = axis === 'z' ? sign : 0;
    npc.rotY = Math.atan2(npc.dirX, npc.dirZ);
    npc.rig.group.rotation.y = npc.rotY;
    npc.pedBaseSpeed = behavior === 'stroller' ? 1.9 + Math.random() * 0.4 : 2.2 + Math.random() * 0.65;
    npc.speed = npc.pedBaseSpeed;
  }

  private findValidPedestrianSpawn(
    aroundX?: number,
    aroundZ?: number,
    minDistFromPlayer = 36,
    maxDistFromPlayer = 118,
  ): { x: number; z: number; axis: 'x' | 'z'; sign: 1 | -1; behavior: 'sidewalk' | 'stroller' | 'plaza' } | null {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const localMode = aroundX !== undefined && aroundZ !== undefined;

    for (let attempt = 0; attempt < 18; attempt++) {
      let cx = 0;
      let cz = 0;
      let axis: 'x' | 'z' = Math.random() < 0.5 ? 'z' : 'x';
      const sign: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      let behavior: 'sidewalk' | 'stroller' | 'plaza' = Math.random() < 0.25 ? 'stroller' : 'sidewalk';

      if (localMode) {
        if (aroundX < -85 && Math.random() < 0.35) {
          // Coastal boardwalk promenade near Konyaaltı beach
          cx = -133 - Math.random() * 14;
          cz = THREE.MathUtils.clamp(aroundZ + (Math.random() - 0.5) * 140, -105, 115);
          axis = 'z';
          behavior = 'stroller';
        } else {
          const validRoads = ROAD_COORDS.filter((rc) => Math.abs(rc - (axis === 'z' ? aroundX : aroundZ)) < maxDistFromPlayer);
          const road =
            validRoads.length > 0
              ? validRoads[Math.floor(Math.random() * validRoads.length)]
              : ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
          const sideOffset = (Math.random() < 0.5 ? 1 : -1) * (9.6 + Math.random() * 1.4);
          if (axis === 'z') {
            cx = road + sideOffset;
            cz = THREE.MathUtils.clamp(aroundZ + (Math.random() - 0.5) * 165, -134, 512);
          } else {
            cz = road + sideOffset;
            cx = THREE.MathUtils.clamp(aroundX + (Math.random() - 0.5) * 165, -142, 198);
          }
        }
      } else {
        const roll = Math.random();
        if (roll < 0.18) {
          // Coastal boardwalk & Cumhuriyet Plaza / Karaalioğlu Park hotspots
          if (Math.random() < 0.55) {
            cx = -134 - Math.random() * 12;
            cz = -85 + Math.random() * 195;
            axis = 'z';
            behavior = 'stroller';
          } else {
            cx = -30 + (Math.random() - 0.5) * 26;
            cz = -30 + (Math.random() - 0.5) * 26;
            behavior = 'plaza';
          }
        } else {
          const road = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
          const sideOffset = (Math.random() < 0.5 ? 1 : -1) * 10.2;
          if (axis === 'z') {
            cx = road + sideOffset;
            cz = -115 + Math.random() * 340;
          } else {
            cz = road + sideOffset;
            cx = -125 + Math.random() * 305;
          }
        }
      }

      if (cx < -152 || cx > 205 || cz < -136 || cz > 515) continue;

      const gy = this.getGroundHeight(cx, cz);
      if (gy < 0.04 || gy > 6.5) continue;

      if (this.isPointNearBuilding(cx, cz, 1.2)) continue;

      if (localMode) {
        const dPlayer = Math.hypot(cx - px, cz - pz);
        if (dPlayer < minDistFromPlayer || dPlayer > maxDistFromPlayer) continue;
      }

      let blocked = false;
      for (const v of this.vehicles) {
        if (Math.hypot(v.x - cx, v.z - cz) < 3.0) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (const other of this.npcs) {
        if (Math.hypot(other.x - cx, other.z - cz) < 2.2) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      return { x: cx, z: cz, axis, sign, behavior };
    }
    return null;
  }

  private alertPedestriansToDanger(
    dangerX: number,
    dangerZ: number,
    radius: number,
    fleeDuration: number,
    panicDuration: number,
    cowerChance = 0.2,
  ): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    let closestSpeechPed: NpcEntity | null = null;
    let closestSpeechDist = 18;

    for (const n of this.npcs) {
      if (n.dead || n.role !== 'pedestrian' || n.isMissionAlly) continue;
      const dist = Math.hypot(n.x - dangerX, n.z - dangerZ);
      if (dist > radius) continue;

      const wasCalm = n.fleeTimer <= 0.15 && (!n.cowerTimer || n.cowerTimer <= 0);
      n.dangerX = dangerX;
      n.dangerZ = dangerZ;
      n.pedPauseTimer = 0;
      n.targetVehicleId = undefined;

      if (
        Math.random() < cowerChance &&
        dist < radius * 0.58 &&
        (!n.cowerTimer || n.cowerTimer <= 0) &&
        n.fleeTimer <= 0.15
      ) {
        n.cowerTimer = 1.5 + Math.random() * 1.4;
        n.pedReaction = 'cower';
        n.panicTimer = 0;
        n.fleeTimer = Math.max(n.fleeTimer, fleeDuration);
      } else {
        n.cowerTimer = 0;
        n.pedReaction = 'flee';
        if (n.fleeTimer <= 0.2) {
          n.panicTimer = Math.max(n.panicTimer, panicDuration);
        }
        n.fleeTimer = Math.max(n.fleeTimer, fleeDuration);
      }

      if (wasCalm && (n.speechCooldown ?? 0) <= 0) {
        const pDist = Math.hypot(n.x - px, n.z - pz);
        if (pDist < closestSpeechDist) {
          closestSpeechDist = pDist;
          closestSpeechPed = n;
        }
      }
    }

    if (closestSpeechPed) {
      this.triggerNpcSpeech(closestSpeechPed, 'panic', 'panic', true);
    }
  }

  private alertPedestriansToHorn(vx: number, vz: number, fwdX: number, fwdZ: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    let closestHornPed: NpcEntity | null = null;
    let closestHornDist = 16;

    for (const n of this.npcs) {
      if (n.dead || n.role !== 'pedestrian' || n.isMissionAlly) continue;
      const dx = n.x - vx;
      const dz = n.z - vz;
      const dist = Math.hypot(dx, dz);
      if (dist > 22 || dist < 0.05) continue;

      const forwardDot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      n.dangerX = vx;
      n.dangerZ = vz;
      if (dist < 8.5 || (dist < 18 && forwardDot > 0.55)) {
        const rx = -fwdZ;
        const rz = fwdX;
        const side = dx * rx + dz * rz >= 0 ? 1 : -1;
        n.dirX = THREE.MathUtils.clamp(rx * side * 0.85 + (dx / dist) * 0.35, -1, 1);
        n.dirZ = THREE.MathUtils.clamp(rz * side * 0.85 + (dz / dist) * 0.35, -1, 1);
        const dLen = Math.hypot(n.dirX, n.dirZ) || 1;
        n.dirX /= dLen;
        n.dirZ /= dLen;
        n.dodgeTimer = Math.max(n.dodgeTimer ?? 0, 0.6);
        n.panicTimer = Math.max(n.panicTimer, 0.42);
        n.fleeTimer = Math.max(n.fleeTimer, 2.8);
        n.pedPauseTimer = 0;
        n.pedReaction = 'dodge';

        const pDist = Math.hypot(n.x - px, n.z - pz);
        if ((n.speechCooldown ?? 0) <= 0 && pDist < closestHornDist) {
          closestHornDist = pDist;
          closestHornPed = n;
        }
      } else if (n.fleeTimer <= 0 && (!n.cowerTimer || n.cowerTimer <= 0)) {
        n.pedPauseTimer = Math.max(n.pedPauseTimer ?? 0, 0.9);
        n.pedReaction = 'alert';
      }
    }

    if (closestHornPed) {
      this.triggerNpcSpeech(closestHornPed, 'traffic', 'traffic', true);
    }
  }

  private triggerNpcSpeech(
    npc: NpcEntity,
    tone: NpcSpeechBubble['tone'],
    category: DialogueCategory,
    force = false,
  ): boolean {
    if (npc.dead || npc.isMissionAlly || this.phase !== 'playing' || this.cutsceneActive) return false;
    if (!force) {
      if ((npc.speechTimer ?? 0) > 0 || (npc.speechCooldown ?? 0) > 0 || this.globalSpeechCooldown > 0) {
        return false;
      }
    } else if ((npc.speechTimer ?? 0) > 1.6 && npc.speechTone === tone) {
      return false;
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const dist = Math.hypot(npc.x - px, npc.z - pz);
    if (dist > 26) return false;

    let activeCount = 0;
    for (const other of this.npcs) {
      if ((other.speechTimer ?? 0) > 0) activeCount++;
    }
    if (activeCount >= 3) return false;

    const text = pickAmbientDialogueLine(this.language, category);
    const dur = tone === 'radio' || tone === 'combat' ? 3.2 : tone === 'panic' || tone === 'traffic' ? 2.8 : 3.4;
    npc.speechText = text;
    npc.speechTone = tone;
    npc.speechDuration = dur;
    npc.speechTimer = dur;
    npc.speechCooldown = force ? 6.5 : 13 + Math.random() * 7;
    this.globalSpeechCooldown = force ? 1.15 : 2.35;

    const vol = THREE.MathUtils.clamp(1 - dist / 28, 0.16, 0.95);
    const pitch = 0.9 + ((npc.id * 37) % 100) / 500;
    this.audio.playNpcVoiceChirp(npc.role, tone, pitch, vol);
    return true;
  }

  private updateAmbientDialogue(dt: number, px: number, pz: number): void {
    this.globalSpeechCooldown = Math.max(0, this.globalSpeechCooldown - dt);

    let activeBubbles = 0;
    for (const n of this.npcs) {
      if (n.speechCooldown && n.speechCooldown > 0) {
        n.speechCooldown = Math.max(0, n.speechCooldown - dt);
      }
      if (n.speechTimer && n.speechTimer > 0) {
        if (n.dead) {
          n.speechTimer = 0;
          n.speechText = undefined;
          n.speechTone = undefined;
        } else {
          n.speechTimer = Math.max(0, n.speechTimer - dt);
          if (n.speechTimer <= 0) {
            n.speechText = undefined;
            n.speechTone = undefined;
          } else {
            activeBubbles++;
          }
        }
      }
    }

    if (this.phase !== 'playing' || this.cutsceneActive || this.globalSpeechCooldown > 0) return;

    this.ambientDialogueTimer -= dt;
    if (this.ambientDialogueTimer > 0) return;
    this.ambientDialogueTimer = 0.85 + Math.random() * 0.75;

    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    if (py > 12 || (this.currentVehicle && Math.abs(this.currentVehicle.speed) > 17)) return;
    if (activeBubbles >= 2) return;

    const eligible: NpcEntity[] = [];
    for (const n of this.npcs) {
      if (
        n.dead ||
        n.isMissionAlly ||
        !n.rig.group.visible ||
        (n.speechTimer ?? 0) > 0 ||
        (n.speechCooldown ?? 0) > 0 ||
        Math.abs(n.y - py) > 4.5
      ) {
        continue;
      }
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d <= 16.5) {
        eligible.push(n);
      }
    }
    if (eligible.length === 0) return;

    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    let tone: NpcSpeechBubble['tone'] = 'casual';
    let category: DialogueCategory = 'casual';
    if (chosen.role === 'police') {
      tone = 'radio';
      category = this.wantedStars > 0 ? 'policeCombat' : 'policePatrol';
    } else if (chosen.role === 'gang') {
      tone = 'combat';
      category = 'gang';
    } else if (chosen.fleeTimer > 0 || (chosen.cowerTimer && chosen.cowerTimer > 0)) {
      tone = 'panic';
      category = 'panic';
    } else if (chosen.pedReaction === 'dodge') {
      tone = 'traffic';
      category = 'traffic';
    }

    this.triggerNpcSpeech(chosen, tone, category, false);
  }

  private updatePedestrianSpawner(dt: number, px: number, pz: number): void {
    let activePeds = 0;
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      if (n.role !== 'pedestrian') continue;
      if (n.isMissionAlly || n.dead) {
        activePeds++;
        continue;
      }
      if (Math.hypot(n.x - px, n.z - pz) > 175) {
        this.scene.remove(n.rig.group);
        this.npcs.splice(i, 1);
      } else {
        activePeds++;
      }
    }

    this.pedSpawnAccum += dt;
    if (this.pedSpawnAccum < 0.45) return;
    this.pedSpawnAccum = 0;

    if (activePeds < MAX_AMBIENT_PEDS) {
      const toSpawn = Math.min(2, MAX_AMBIENT_PEDS - activePeds);
      for (let k = 0; k < toSpawn; k++) {
        const spot = this.findValidPedestrianSpawn(px, pz, 38, 118);
        if (spot) {
          const color = PEDESTRIAN_SHIRT_PALETTE[Math.floor(Math.random() * PEDESTRIAN_SHIRT_PALETTE.length)];
          const ped = this.spawnNpc('pedestrian', color, spot.x, spot.z);
          this.configurePedestrianPattern(ped, spot.axis, spot.sign, spot.behavior);
        }
      }
    }
  }

  private spawnPickup(kind: PickupEntity['kind'], x: number, z: number, amount: number): void {
    if (kind === 'moneyBag') {
      const g = createMoneyBagMesh();
      g.position.set(x, -0.36, z);
      this.scene.add(g);
      this.pickups.push({ kind, mesh: g, x, z, amount, life: 999999 });
      return;
    }

    const g = new THREE.Group();
    const color =
      kind === 'cash'
        ? 0x2ec4b6
        : kind === 'health'
          ? 0xef476f
          : kind === 'armor'
            ? 0x3a86ff
            : kind === 'bribe'
              ? 0xffbe0b
              : 0xff9f1c;

    const coreGeo =
      kind === 'cash'
        ? new THREE.CylinderGeometry(0.42, 0.42, 0.22, 16)
        : kind === 'bribe'
          ? new THREE.OctahedronGeometry(0.55, 0)
          : new THREE.OctahedronGeometry(0.45, 1);

    const core = new THREE.Mesh(
      coreGeo,
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: kind === 'bribe' ? 1.1 : 0.7,
        roughness: 0.22,
        metalness: 0.45,
      }),
    );
    core.position.y = 0.85;
    g.add(core);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 20),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    g.add(ring);

    g.position.set(x, this.getGroundHeight(x, z), z);
    this.scene.add(g);
    this.pickups.push({ kind, mesh: g, x, z, amount, life: 90 });
  }

  private spawnWeaponPickup(
    weaponId: EquippableWeaponId,
    x: number,
    z: number,
    magRounds: number,
    reserveRounds: number,
    pickupDelay = 1.6,
  ): void {
    const g = new THREE.Group();
    const spec = WEAPON_SPECS[weaponId];
    const gunMesh = createDroppedWeaponMesh(weaponId, spec.color);
    gunMesh.position.y = 0.68;
    g.add(gunMesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.78, 22),
      new THREE.MeshBasicMaterial({ color: spec.color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    g.add(ring);

    g.position.set(x, this.getGroundHeight(x, z), z);
    this.scene.add(g);
    this.pickups.push({
      kind: 'weaponDrop',
      mesh: g,
      x,
      z,
      amount: magRounds + reserveRounds,
      life: 140,
      weaponId,
      magRounds,
      reserveRounds,
      pickupDelay,
    });
  }

  // Public Lifecycle Controls
  public startGame(): void {
    this.audio.unlock();
    if (this.phase === 'wasted' || this.phase === 'busted') {
      this.resetGame();
    }
    this.phase = 'playing';
    this.showToast(getTranslations(this.language).engine.welcomeToast(this.playerName), 'mission');
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.audio.unlock();
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearAllInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.emitHud();
    }
  }

  public restartGame(): void {
    this.audio.unlock();
    this.resetGame();
    this.phase = 'playing';
    this.emitHud();
  }

  public continueAfterPenalty(): void {
    this.audio.unlock();
    const wasBusted = this.phase === 'busted' || this.deathAnimType === 'busted';
    this.deathAnimType = 'none';
    this.deathAnimTimer = 0;
    if (this.vignettePass) {
      this.vignettePass.uniforms.uSaturation.value = 1.12;
      this.vignettePass.uniforms.uVignetteDarkness.value = 0.28;
    }

    if (this.currentVehicle) {
      if (this.currentVehicle.rig.headlightCone) this.currentVehicle.rig.headlightCone.visible = false;
      this.currentVehicle = null;
    }

    // Safe plaza/hospital respawn point while keeping weapons, ammo, outfits, hairstyles, stats & campaign progress
    this.playerX = -16;
    this.playerZ = -14;
    this.playerY = this.getGroundHeight(-16, -14) + 0.025;
    this.playerVy = 0;
    this.playerRotY = 0;
    this.standingOnVehicle = null;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.set(0, this.playerRotY, 0);
    this.playerRig.torsoGroup.position.y = 0.95;
    this.playerRig.torsoGroup.rotation.set(0, 0, 0);
    this.playerRig.headGroup.rotation.set(0, 0, 0);
    this.playerRig.leftArm.rotation.set(0, 0, 0);
    this.playerRig.rightArm.rotation.set(0, 0, 0);
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    this.playerRig.leftKnee.rotation.set(0, 0, 0);
    this.playerRig.rightKnee.rotation.set(0, 0, 0);
    if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.set(0, 0, 0);
    if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.set(0, 0, 0);
    if (this.playerRig.leftHand) this.playerRig.leftHand.rotation.set(0, 0, 0);
    if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.set(0, 0, 0);

    this.health = this.maxHealth;
    this.armor = Math.max(this.armor, 25);
    const fee = Math.min(this.cash, 150);
    this.cash -= fee;
    this.reloading = false;
    this.reloadTimer = 0;
    this.meleeSwingTimer = 0;
    this.playerAnimSpeedBlend = 0;
    this.playerAimBlend = 0;
    this.playerLandTimer = 0;
    this.playerLandStrength = 0;
    this.playerRecoilTimer = 0;
    this.isSwimming = false;
    this.swimBlend = 0;
    this.swimPhase = 0;
    this.lastSwimStrokeCount = 0;
    if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
    this.syncPlayerWeaponMesh();
    this.aimToggled = false;
    this.virtualAim = false;
    this.isAiming = false;
    this.clearAllInputs();
    this.wasInAirport = false;
    this.airportAuthorizedEntry = false;
    this.clearPolicePursuit();

    // Preserve mission campaign index! If failed mid-mission, step back 1 so returning to the start marker retries it
    this.clearCutscene();
    this.activeMissionChoice = null;
    this.missionChoiceCallback = null;
    this.finaleApproach = 'none';
    this.finaleEnding = 'none';
    if (this.mission.active) {
      this.missionCounter = Math.max(0, this.missionCounter - 1);
      this.cleanupMissionEntities();
      const t = getTranslations(this.language);
      this.mission = {
        active: false,
        index: this.mission.index,
        totalMissions: TOTAL_MISSIONS,
        type: 'none',
        title: t.hud.freeRoamTitle,
        objective: t.hud.freeRoamObjective,
        timeLeft: 0,
        reward: 0,
      };
      this.missionTargetMesh.visible = false;
      this.syncMissionStartPoint();
      this.missionBeaconMesh.visible = true;
      this.missionVehicleId = null;
      this.missionStage = 0;
      this.raceCheckpoints = [];
      this.raceCheckpointIdx = 0;
    }

    this.cameraTargetYaw = 0;
    this.cameraTargetPitch = 0.3;
    this.cameraYaw = 0;
    this.cameraPitch = 0.3;
    this.phase = 'playing';
    this.showToast(
      wasBusted ? `-$${fee} (${getTranslations(this.language).modals.busted})` : `-$${fee} (${getTranslations(this.language).modals.wasted})`,
      'mission',
    );
    this.emitHud();
  }

  private clearAllInputs(): void {
    this.held.clear();
    this.justPressed.clear();
    this.leftMouseDown = false;
    this.rightMouseDown = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualFire = false;
    this.virtualSprint = false;
    this.virtualBrake = false;
    this.virtualGas = false;
    this.virtualReverse = false;
    this.virtualClimb = false;
    this.virtualDive = false;
    this.virtualJumpQueued = false;
    this.virtualAim = false;
    this.activeCameraTouchId = null;
  }

  // Mobile / Tablet Virtual Control APIs
  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setVirtualFire(active: boolean): void {
    this.audio.unlock();
    this.virtualFire = active;
  }

  public setVirtualAim(active: boolean): void {
    this.audio.unlock();
    this.virtualAim = active;
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public setVirtualBrake(active: boolean): void {
    this.virtualBrake = active;
  }

  public setVirtualGas(active: boolean): void {
    this.audio.unlock();
    this.virtualGas = active;
  }

  public setVirtualReverse(active: boolean): void {
    this.audio.unlock();
    this.virtualReverse = active;
  }

  public setVirtualClimb(active: boolean): void {
    this.audio.unlock();
    this.virtualClimb = active;
  }

  public setVirtualDive(active: boolean): void {
    this.audio.unlock();
    this.virtualDive = active;
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || this.currentVehicle) return;
    this.audio.unlock();
    this.virtualJumpQueued = true;
  }

  public triggerEnterExitVehicle(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.currentVehicle) {
      this.exitCurrentVehicle();
    } else {
      this.tryEnterNearestVehicle();
    }
  }

  public triggerHorn(): void {
    if (this.phase !== 'playing' || !this.currentVehicle) return;
    this.audio.unlock();
    this.audio.playHorn();
  }

  public cycleWeather(): void {
    const idx = WEATHER_ORDER.indexOf(this.weather);
    this.setWeather(WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length]);
  }

  public setWeather(next: WeatherType): void {
    this.weather = next;
    this.weatherTimer = 75;
    const msg = getTranslations(this.language).engine.weatherToasts[this.weather];
    this.showToast(msg, 'mission');
    this.emitHud();
  }

  public getTimeOfDayPhase(): TimeOfDayPhase {
    const t = this.timeProgress;
    if (t >= 0.22 && t < 0.45) return 'morning';
    if (t >= 0.45 && t < 0.7) return 'afternoon';
    if (t >= 0.7 && t < 0.87) return 'evening';
    return 'night';
  }

  private getTimeClockText(): string {
    const totalMinutes = Math.floor(this.timeProgress * 24 * 60) % (24 * 60);
    const hrs = Math.floor(totalMinutes / 60)
      .toString()
      .padStart(2, '0');
    const mins = (totalMinutes % 60).toString().padStart(2, '0');
    return `${hrs}:${mins}`;
  }

  public cycleTimeOfDay(): void {
    const curr = this.getTimeOfDayPhase();
    const next = TIME_OF_DAY_ORDER[(TIME_OF_DAY_ORDER.indexOf(curr) + 1) % TIME_OF_DAY_ORDER.length];
    this.setTimeOfDay(next);
  }

  public setTimeOfDay(phase: TimeOfDayPhase): void {
    this.timeProgress = TIME_PHASE_ANCHOR[phase];
    this.updateAtmosphere(0.016);
    this.showToast(getTranslations(this.language).engine.timeOfDayToasts[phase], 'mission');
    this.emitHud();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    if (this.graphicsQuality === quality) return;
    this.graphicsQuality = quality;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(QUALITY_STORAGE_KEY, quality);
      }
    } catch {
      // ignore storage errors
    }
    this.applyGraphicsQuality(true);
    const t = getTranslations(this.language);
    this.showToast(t.engine.qualityToast(t.quality[quality]), 'mission');
    this.emitHud();
  }

  public setLanguage(lang: LanguageCode): void {
    this.language = lang;
    saveLanguage(lang);
    const t = getTranslations(lang);
    if (!this.mission.active) {
      this.mission.title = t.hud.freeRoamTitle;
      this.mission.objective = t.hud.freeRoamObjective;
    }
    this.updateContextualPrompt();
    this.emitHud();
  }

  public setPlayerName(rawName: string): void {
    const cleaned = rawName.trim().slice(0, 16) || 'Frank';
    this.playerName = cleaned;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendLocalOnlineState(true);
    }
    this.emitHud();
  }

  public setMouseSensitivity(val: number): void {
    this.mouseSensitivity = THREE.MathUtils.clamp(val, 0.4, 2.2);
    this.emitHud();
  }

  public setCameraModePreset(mode: 0 | 1 | 2): void {
    this.cameraMode = mode;
    this.emitHud();
  }

  public toggleHaptics(): void {
    this.hapticsEnabled = !this.hapticsEnabled;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('theft_solaris_haptics', this.hapticsEnabled ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
    if (this.hapticsEnabled) {
      this.triggerHaptic(0.4, 0.3, 120);
    }
    this.emitHud();
  }

  private triggerHaptic(weak: number, strong: number, durationMs: number): void {
    if (!this.hapticsEnabled) return;
    this.dualsense.triggerHaptic(weak, strong, durationMs);
  }

  public connectOnline(room?: string, name?: string): void {
    this.audio.unlock();
    if (typeof name === 'string' && name.trim()) {
      this.playerName = name.trim().slice(0, 16);
    }
    if (typeof room === 'string' && room.trim()) {
      const cleaned = room.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
      if (cleaned) this.onlineRoom = cleaned;
    }

    if (this.phase === 'title') {
      this.startGame();
    } else if (this.phase === 'paused') {
      this.resumeGame();
    }

    if (this.onlineDesired && (this.onlineStatus === 'connected' || this.onlineStatus === 'connecting')) {
      this.emitHud();
      return;
    }

    this.onlineDesired = true;
    this.openOnlineSocket();
  }

  private clearWsTimers(): void {
    if (this.wsReconnectTimer !== null) {
      clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }
    if (this.wsPingTimer !== null) {
      clearInterval(this.wsPingTimer);
      this.wsPingTimer = null;
    }
  }

  private scheduleWsReconnect(): void {
    if (this.disposed || !this.onlineDesired || this.wsReconnectTimer !== null) return;
    const delay = Math.min(8000, 1800 * Math.pow(1.45, Math.min(4, this.wsReconnectAttempts)));
    this.wsReconnectAttempts += 1;
    this.onlineStatus = 'connecting';
    this.emitHud();
    this.wsReconnectTimer = window.setTimeout(() => {
      this.wsReconnectTimer = null;
      this.openOnlineSocket();
    }, delay);
  }

  public disconnectOnline(): void {
    this.onlineDesired = false;
    this.wsReconnectAttempts = 0;
    this.clearWsTimers();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'leave' }));
        }
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }
    this.onlinePlayerId = null;
    this.onlineStatus = 'offline';
    this.clearRemotePlayers();
    this.showToast(getTranslations(this.language).engine.offlineToast, 'mission');
    this.emitHud();
  }

  public sendOnlineChat(text: string): void {
    const trimmed = text.trim().slice(0, 120);
    if (!trimmed || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat', text: trimmed }));
  }

  private openOnlineSocket(): void {
    if (this.disposed || !this.onlineDesired) return;
    this.clearWsTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    this.onlineStatus = 'connecting';
    this.emitHud();

    const customWsUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
    const isNativeCapacitor =
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() ===
        true || window.location.protocol === 'capacitor:';
    if (!customWsUrl && isNativeCapacitor) {
      this.onlineDesired = false;
      this.onlineStatus = 'offline';
      this.showToast(getTranslations(this.language).engine.apkOnlineMissingUrlToast, 'mission');
      this.emitHud();
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = customWsUrl || `${proto}//${window.location.host}/ws`;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.scheduleWsReconnect();
      return;
    }

    this.ws = socket;

    socket.addEventListener('open', () => {
      if (this.disposed || !this.onlineDesired || this.ws !== socket) {
        socket.close();
        return;
      }
      const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
      const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
      const rot = this.currentVehicle ? this.currentVehicle.rotY : this.playerRotY;
      socket.send(
        JSON.stringify({
          type: 'join',
          room: this.onlineRoom,
          name: this.playerName,
          x: px,
          y: py,
          z: pz,
          rotY: rot,
          weapon: this.activeWeapon,
          aiming: this.isAiming,
          inVehicle: Boolean(this.currentVehicle),
          vehicleType: this.currentVehicle?.type ?? 'sports',
          vehicleColor: this.currentVehicle?.rig.baseColor.getHex() ?? 0xff3366,
          health: Math.ceil(this.health),
          wantedStars: this.wantedStars,
          appearance: this.appearance,
        }),
      );
      if (this.wsPingTimer !== null) {
        clearInterval(this.wsPingTimer);
      }
      this.wsPingTimer = window.setInterval(() => {
        if (this.ws === socket && socket.readyState === WebSocket.OPEN) {
          try {
            socket.send(JSON.stringify({ type: 'ping' }));
          } catch {
            // ignore keepalive failure; close event handles recovery
          }
        }
      }, 20000);
    });

    socket.addEventListener('message', (evt) => {
      if (this.ws !== socket) return;
      try {
        const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
        this.handleServerMessage(msg);
      } catch {
        // ignore malformed packet
      }
    });

    socket.addEventListener('close', () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.onlinePlayerId = null;
      if (this.wsPingTimer !== null) {
        clearInterval(this.wsPingTimer);
        this.wsPingTimer = null;
      }
      this.clearRemotePlayers();
      if (this.onlineDesired && !this.disposed) {
        this.scheduleWsReconnect();
      } else {
        this.onlineStatus = 'offline';
        this.emitHud();
      }
    });

    socket.addEventListener('error', () => {
      if (this.ws !== socket) return;
      if (this.onlineDesired && !this.disposed) {
        this.scheduleWsReconnect();
      } else {
        this.onlineStatus = 'error';
        this.emitHud();
      }
    });
  }

  private handleServerMessage(msg: Record<string, unknown>): void {
    const type = msg.type;
    if (type === 'pong') {
      return;
    }
    if (type === 'welcome') {
      this.wsReconnectAttempts = 0;
      this.onlinePlayerId = typeof msg.playerId === 'string' ? msg.playerId : null;
      this.onlineStatus = 'connected';
      this.clearRemotePlayers();
      if (Array.isArray(msg.players)) {
        for (const p of msg.players) {
          this.upsertRemotePlayer(p as Record<string, unknown>);
        }
      }
      this.showToast(getTranslations(this.language).engine.onlineConnectedToast(this.onlineRoom), 'cash');
      this.emitHud();
    } else if (type === 'player:joined') {
      const p = msg.player as Record<string, unknown> | undefined;
      if (p) {
        this.upsertRemotePlayer(p);
        const pName = typeof p.name === 'string' ? p.name : 'Player';
        this.showToast(getTranslations(this.language).engine.playerJoinedToast(pName), 'mission');
        this.emitHud();
      }
    } else if (type === 'player:state') {
      const p = msg.player as Record<string, unknown> | undefined;
      if (p) this.upsertRemotePlayer(p);
    } else if (type === 'player:left') {
      const pid = typeof msg.playerId === 'string' ? msg.playerId : '';
      if (pid) {
        const rp = this.remotePlayers.get(pid);
        if (rp) {
          this.showToast(getTranslations(this.language).engine.playerLeftToast(rp.name), 'mission');
          this.removeRemotePlayer(pid);
          this.emitHud();
        }
      }
    } else if (type === 'player:shot') {
      const ox = Number(msg.ox) || 0;
      const oy = Number(msg.oy) || 1.4;
      const oz = Number(msg.oz) || 0;
      const hx = Number(msg.hx) || ox;
      const hy = Number(msg.hy) || oy;
      const hz = Number(msg.hz) || oz;
      const col = typeof msg.color === 'number' ? msg.color : 0xffd166;
      const weapon = typeof msg.weapon === 'string' ? (msg.weapon as WeaponId) : 'pistol';
      this.spawnTracer(ox, oy, oz, hx, hy, hz, col);
      this.spawnParticles(hx, hy, hz, 3, 0xffbe0b, 3.5, 0.2);
      const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
      if (Math.hypot(ox - px, oz - pz) < 68) {
        this.audio.playGunshot(weapon);
      }
    } else if (type === 'player:damaged') {
      const dmg = typeof msg.damage === 'number' ? msg.damage : 15;
      const fromName = typeof msg.fromName === 'string' ? msg.fromName : 'Player';
      this.damagePlayer(dmg);
      this.showToast(getTranslations(this.language).engine.shotByPlayerToast(fromName), 'wanted');
    } else if (type === 'chat:msg') {
      const id = typeof msg.id === 'string' ? msg.id : String(Date.now());
      const name = typeof msg.name === 'string' ? msg.name : 'Oyuncu';
      const color = typeof msg.color === 'number' ? msg.color : 0x00f5d4;
      const text = typeof msg.text === 'string' ? msg.text : '';
      if (text) {
        this.onlineChat = [...this.onlineChat.slice(-14), { id, name, color, text }];
        this.emitHud();
      }
    }
  }

  private createRemoteNameplate(name: string, colorHex: number): { sprite: THREE.Sprite; tex: THREE.CanvasTexture } {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const hex = `#${colorHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = 'rgba(16, 12, 28, 0.85)';
    ctx.fillRect(16, 10, 224, 42);
    ctx.strokeStyle = hex;
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 10, 224, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 14), 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.2, 0.55, 1);
    return { sprite, tex };
  }

  private upsertRemotePlayer(data: Record<string, unknown>): void {
    const id = typeof data.id === 'string' ? data.id : '';
    if (!id || id === this.onlinePlayerId) return;

    const name = typeof data.name === 'string' ? data.name : 'Oyuncu';
    const color = typeof data.color === 'number' ? data.color : 0x00f5d4;
    const x = typeof data.x === 'number' ? data.x : 0;
    const y = typeof data.y === 'number' ? data.y : 0.08;
    const z = typeof data.z === 'number' ? data.z : 0;
    const rotY = typeof data.rotY === 'number' ? data.rotY : 0;
    const speed = typeof data.speed === 'number' ? data.speed : 0;
    const weapon = typeof data.weapon === 'string' ? (data.weapon as WeaponId) : 'pistol';
    const aiming = Boolean(data.aiming);
    const inVehicle = Boolean(data.inVehicle);
    const vehicleType = typeof data.vehicleType === 'string' ? (data.vehicleType as VehicleType) : 'sports';
    const vehicleColor = typeof data.vehicleColor === 'number' ? data.vehicleColor : color;
    const vehicleSpeed = typeof data.vehicleSpeed === 'number' ? data.vehicleSpeed : 0;
    const health = typeof data.health === 'number' ? data.health : 100;
    const wantedStars = typeof data.wantedStars === 'number' ? data.wantedStars : 0;

    const rawApp = data.appearance as Partial<PlayerAppearance> | undefined;
    const remoteApp: PlayerAppearance = {
      outfit: rawApp?.outfit && rawApp.outfit in OUTFIT_SPECS ? rawApp.outfit : 'biker',
      sunglasses: typeof rawApp?.sunglasses === 'boolean' ? rawApp.sunglasses : true,
      hairStyle: rawApp?.hairStyle && rawApp.hairStyle in HAIR_STYLE_SPECS ? rawApp.hairStyle : 'pompadour',
      hairColor: rawApp?.hairColor && rawApp.hairColor in HAIR_COLOR_SPECS ? rawApp.hairColor : 'black',
      beardStyle: rawApp?.beardStyle && rawApp.beardStyle in BEARD_STYLE_SPECS ? rawApp.beardStyle : 'stubble',
    };
    const appearanceKey = `${remoteApp.outfit}|${remoteApp.sunglasses ? 1 : 0}|${remoteApp.hairStyle}|${remoteApp.hairColor}|${remoteApp.beardStyle}`;

    let rp = this.remotePlayers.get(id);
    if (!rp) {
      const rig = createCharacterMesh('remote', color, this.textures.contactShadow, this.textures);
      applyPlayerAppearance(rig, remoteApp, this.textures);
      rig.group.position.set(x, y, z);
      rig.group.rotation.y = rotY;
      this.scene.add(rig.group);

      const { sprite, tex } = this.createRemoteNameplate(name, color);
      sprite.position.set(x, y + 2.35, z);
      this.scene.add(sprite);

      rp = {
        id,
        name,
        color,
        x,
        y,
        z,
        rotY,
        targetX: x,
        targetY: y,
        targetZ: z,
        targetRotY: rotY,
        speed,
        walkPhase: 0,
        weapon,
        aiming,
        inVehicle,
        vehicleType,
        vehicleColor,
        vehicleSpeed,
        health,
        wantedStars,
        rig,
        appearanceKey,
        vehicleRig: null,
        activeVehicleType: null,
        activeVehicleColor: vehicleColor,
        labelSprite: sprite,
        labelTex: tex,
      };
      this.remotePlayers.set(id, rp);
    } else {
      if (rp.name !== name) {
        rp.name = name;
        this.scene.remove(rp.labelSprite);
        rp.labelTex.dispose();
        (rp.labelSprite.material as THREE.SpriteMaterial).dispose();
        const { sprite, tex } = this.createRemoteNameplate(name, rp.color);
        rp.labelSprite = sprite;
        rp.labelTex = tex;
        this.scene.add(sprite);
      }
      if (rp.appearanceKey !== appearanceKey) {
        rp.appearanceKey = appearanceKey;
        applyPlayerAppearance(rp.rig, remoteApp, this.textures);
      }
      rp.targetX = x;
      rp.targetY = y;
      rp.targetZ = z;
      rp.targetRotY = rotY;
      rp.speed = speed;
      rp.weapon = weapon;
      rp.aiming = aiming;
      rp.inVehicle = inVehicle;
      rp.vehicleType = vehicleType;
      rp.vehicleColor = vehicleColor;
      rp.vehicleSpeed = vehicleSpeed;
      rp.health = health;
      rp.wantedStars = wantedStars;
    }

    // Sync weapon visibility in remote player's hand
    if (rp.weapon === 'unarmed') {
      rp.rig.weaponGroup.visible = false;
    } else {
      rp.rig.weaponGroup.visible = true;
      for (const wid of SHOP_WEAPON_IDS) {
        rp.rig.weaponMeshes[wid].visible = wid === rp.weapon;
      }
    }
  }

  private removeRemotePlayer(id: string): void {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    this.scene.remove(rp.rig.group);
    if (rp.vehicleRig) {
      this.scene.remove(rp.vehicleRig.group);
    }
    this.scene.remove(rp.labelSprite);
    rp.labelTex.dispose();
    (rp.labelSprite.material as THREE.SpriteMaterial).dispose();
    this.remotePlayers.delete(id);
  }

  private clearRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  private sendLocalOnlineState(force = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const rotY = this.currentVehicle ? this.currentVehicle.rotY : this.playerRotY;
    const onFootSpeed =
      !this.currentVehicle &&
      (this.held.has('KeyW') ||
        this.held.has('KeyS') ||
        this.held.has('KeyA') ||
        this.held.has('KeyD') ||
        Math.hypot(this.virtualMoveX, this.virtualMoveY) > 0.1)
        ? this.held.has('ShiftLeft') || this.virtualSprint
          ? 10.5
          : 6.4
        : 0;

    if (!force && this.phase !== 'playing') return;
    this.ws.send(
      JSON.stringify({
        type: 'state',
        name: this.playerName,
        x: px,
        y: py,
        z: pz,
        rotY,
        speed: onFootSpeed,
        weapon: this.activeWeapon,
        aiming: this.isAiming,
        inVehicle: Boolean(this.currentVehicle),
        vehicleType: this.currentVehicle?.type ?? 'sports',
        vehicleColor: this.currentVehicle?.rig.baseColor.getHex() ?? 0xff3366,
        vehicleSpeed: this.currentVehicle ? this.currentVehicle.speed : 0,
        health: Math.ceil(this.health),
        wantedStars: this.wantedStars,
        appearance: this.appearance,
      }),
    );
  }

  private updateOnlineMultiplayer(dt: number): void {
    if (this.onlineStatus !== 'connected') return;

    this.onlineSyncAccum += dt;
    if (this.onlineSyncAccum >= 0.05) {
      this.onlineSyncAccum = 0;
      this.sendLocalOnlineState();
    }

    const posRate = 1 - Math.exp(-14 * dt);
    for (const rp of this.remotePlayers.values()) {
      rp.x = THREE.MathUtils.lerp(rp.x, rp.targetX, posRate);
      rp.y = THREE.MathUtils.lerp(rp.y, rp.targetY, posRate);
      rp.z = THREE.MathUtils.lerp(rp.z, rp.targetZ, posRate);
      rp.rotY = this.lerpAngle(rp.rotY, rp.targetRotY, posRate);

      if (rp.inVehicle) {
        if (!rp.vehicleRig || rp.activeVehicleType !== rp.vehicleType || rp.activeVehicleColor !== rp.vehicleColor) {
          if (rp.vehicleRig) this.scene.remove(rp.vehicleRig.group);
          rp.vehicleRig = createVehicleMesh(
            rp.vehicleType,
            rp.vehicleColor,
            this.textures.contactShadow,
            this.textures.headlightGlow,
            this.textures,
          );
          rp.vehicleRig.group.rotation.order = 'YXZ';
          rp.activeVehicleType = rp.vehicleType;
          rp.activeVehicleColor = rp.vehicleColor;
          this.scene.add(rp.vehicleRig.group);
        }
        if (rp.vehicleType === 'motorcycle') {
          rp.rig.group.visible = true;
          rp.rig.group.position.set(rp.x, rp.y + 0.14, rp.z);
          rp.rig.group.rotation.set(0, rp.rotY, 0);
          rp.rig.torsoGroup.position.y = 0.9;
          rp.rig.torsoGroup.rotation.set(0.32, 0, 0);
          rp.rig.headGroup.rotation.set(-0.22, 0, 0);
          rp.rig.leftLeg.rotation.set(-0.92, 0, -0.2);
          rp.rig.rightLeg.rotation.set(-0.92, 0, 0.2);
          rp.rig.leftKnee.rotation.x = 1.28;
          rp.rig.rightKnee.rotation.x = 1.28;
          rp.rig.leftArm.rotation.set(-0.95, 0, -0.14);
          rp.rig.rightArm.rotation.set(-0.95, 0, 0.14);
          rp.rig.leftElbow.rotation.x = -0.34;
          rp.rig.rightElbow.rotation.x = -0.34;
        } else {
          rp.rig.group.visible = false;
        }
        rp.vehicleRig.group.visible = true;
        rp.vehicleRig.group.position.set(rp.x, rp.y, rp.z);
        rp.vehicleRig.group.rotation.y = rp.rotY;
        const spin = (rp.vehicleSpeed * dt) / 0.38;
        rp.vehicleRig.wheels.forEach((w) => (w.rotation.x += spin));
        if (rp.vehicleRig.rotors) {
          const rSpin = dt * (14 + Math.abs(rp.vehicleSpeed) * 0.8);
          rp.vehicleRig.rotors.forEach((r) => (r.rotation.z += rSpin));
        }
        rp.labelSprite.position.set(
          rp.x,
          rp.y +
            (rp.vehicleType === 'ship'
              ? 11.4
              : rp.vehicleType === 'airliner'
                ? 5.0
                : rp.vehicleType === 'gulet' || rp.vehicleType === 'yacht' || rp.vehicleType === 'jet'
                  ? 3.6
                  : 2.25),
          rp.z,
        );
      } else {
        if (rp.vehicleRig) rp.vehicleRig.group.visible = false;
        rp.rig.group.visible = true;
        rp.rig.group.position.set(rp.x, rp.y, rp.z);
        rp.rig.group.rotation.set(0, rp.rotY, 0);
        rp.rig.leftLeg.rotation.z = 0;
        rp.rig.rightLeg.rotation.z = 0;
        rp.rig.leftArm.rotation.z = 0;
        rp.rig.rightArm.rotation.z = 0;

        const moving = rp.speed > 0.25;
        const sprinting = rp.speed > 8.2;
        if (moving) rp.walkPhase += dt * (rp.speed * 1.9);
        else rp.walkPhase = 0;

        const swing = moving ? Math.sin(rp.walkPhase) * (sprinting ? 0.82 : 0.56) : 0;
        const kneeBendL = moving ? Math.max(0, Math.sin(rp.walkPhase + 0.8)) * (sprinting ? 0.98 : 0.65) : 0.04;
        const kneeBendR = moving ? Math.max(0, -Math.sin(rp.walkPhase + 0.8)) * (sprinting ? 0.98 : 0.65) : 0.04;
        const strideBob = moving ? Math.abs(Math.sin(rp.walkPhase)) * 0.022 : 0;

        rp.rig.torsoGroup.position.y = 0.95 + Math.sin(this.elapsed * 2.4) * 0.006 + strideBob;
        rp.rig.torsoGroup.rotation.x = moving ? (sprinting ? 0.15 : 0.06) : 0;
        rp.rig.torsoGroup.rotation.y = moving && !rp.aiming ? -swing * 0.13 : rp.aiming ? -0.14 : 0;
        rp.rig.torsoGroup.rotation.z = moving ? -Math.cos(rp.walkPhase) * 0.035 : 0;
        rp.rig.headGroup.rotation.y = moving && !rp.aiming ? swing * 0.1 : rp.aiming ? 0.12 : 0;

        rp.rig.leftLeg.rotation.x = swing;
        rp.rig.rightLeg.rotation.x = -swing;
        rp.rig.leftKnee.rotation.x = kneeBendL;
        rp.rig.rightKnee.rotation.x = kneeBendR;
        if (rp.rig.leftAnkle) rp.rig.leftAnkle.rotation.x = moving ? -Math.sin(rp.walkPhase + 0.35) * 0.34 : 0;
        if (rp.rig.rightAnkle) rp.rig.rightAnkle.rotation.x = moving ? Math.sin(rp.walkPhase + 0.35) * 0.34 : 0;

        const twoHandedRemote = rp.weapon === 'rifle' || rp.weapon === 'shotgun' || rp.weapon === 'smg';
        if (rp.aiming && rp.weapon !== 'unarmed' && rp.weapon !== 'knife') {
          rp.rig.rightArm.rotation.x = -Math.PI * 0.46;
          rp.rig.rightElbow.rotation.x = -0.14;
          rp.rig.leftArm.rotation.x = twoHandedRemote ? -1.16 : -1.0;
          rp.rig.leftArm.rotation.z = twoHandedRemote ? 0.36 : 0.25;
          rp.rig.leftElbow.rotation.x = twoHandedRemote ? -0.76 : -0.8;
        } else {
          rp.rig.leftArm.rotation.x = -swing * 0.68;
          rp.rig.leftArm.rotation.z = 0;
          rp.rig.leftElbow.rotation.x = moving ? -0.42 : -0.15;
          rp.rig.rightArm.rotation.x = swing * 0.68;
          rp.rig.rightElbow.rotation.x = moving ? -0.42 : -0.15;
        }
        rp.labelSprite.position.set(rp.x, rp.y + 2.32, rp.z);
      }
    }
  }

  private syncPlayerWeaponMesh(): void {
    if (!this.playerRig) return;
    if (this.activeWeapon === 'unarmed' || this.isSwimming) {
      this.playerRig.weaponGroup.visible = false;
      return;
    }
    this.playerRig.weaponGroup.visible = true;
    for (const wid of SHOP_WEAPON_IDS) {
      this.playerRig.weaponMeshes[wid].visible = wid === this.activeWeapon;
    }
  }

  private getAvailableWeaponOrder(): WeaponId[] {
    const list: WeaponId[] = ['unarmed'];
    for (const wid of SHOP_WEAPON_IDS) {
      if (this.ownedWeapons[wid]) list.push(wid);
    }
    return list;
  }

  public selectWeapon(id: WeaponId): void {
    if (this.phase !== 'playing' || this.currentVehicle) return;
    if (!this.ownedWeapons[id]) {
      this.showToast(getTranslations(this.language).engine.noWeaponToast, 'wanted');
      return;
    }
    this.audio.unlock();
    if (this.activeWeapon !== id) {
      this.reloading = false;
      this.reloadTimer = 0;
      this.audio.playWeaponSwitch();
    }
    this.activeWeapon = id;
    if (id !== 'unarmed') this.lastFirearm = id;
    this.syncPlayerWeaponMesh();
    this.emitHud();
  }

  public cycleWeapon(): void {
    if (this.phase !== 'playing' || this.currentVehicle) return;
    this.audio.unlock();
    const order = this.getAvailableWeaponOrder();
    const cur = order.indexOf(this.activeWeapon);
    const next = order[(cur + 1) % order.length];
    this.selectWeapon(next);
  }

  public toggleHolster(): void {
    if (this.phase !== 'playing' || this.currentVehicle) return;
    this.audio.unlock();
    const t = getTranslations(this.language);
    if (this.activeWeapon !== 'unarmed') {
      this.lastFirearm = this.activeWeapon;
      this.reloading = false;
      this.reloadTimer = 0;
      this.activeWeapon = 'unarmed';
      this.audio.playWeaponSwitch();
      this.syncPlayerWeaponMesh();
      this.showToast(t.engine.holsterToast, 'mission');
    } else {
      const target = this.ownedWeapons[this.lastFirearm]
        ? this.lastFirearm
        : SHOP_WEAPON_IDS.find((id) => this.ownedWeapons[id]);
      if (!target) {
        this.showToast(t.engine.noEquipWeaponToast, 'wanted');
        return;
      }
      this.activeWeapon = target;
      this.audio.playWeaponSwitch();
      this.syncPlayerWeaponMesh();
      this.showToast(t.engine.equippedToast(t.weapons[target].shortName), 'mission');
    }
    this.emitHud();
  }

  public dropCurrentWeapon(): void {
    if (this.phase !== 'playing' || this.currentVehicle) return;
    const t = getTranslations(this.language);
    if (this.activeWeapon === 'unarmed') {
      this.showToast(t.engine.noDropWeaponToast, 'wanted');
      return;
    }
    this.audio.unlock();
    const droppedId = this.activeWeapon;
    const magR = this.magAmmo[droppedId];
    const resR = this.ammo[droppedId];

    this.ownedWeapons[droppedId] = false;
    this.magAmmo[droppedId] = 0;
    this.ammo[droppedId] = 0;
    this.reloading = false;
    this.reloadTimer = 0;

    const dropX = this.playerX + Math.sin(this.playerRotY) * 1.35;
    const dropZ = this.playerZ + Math.cos(this.playerRotY) * 1.35;
    this.spawnWeaponPickup(droppedId, dropX, dropZ, magR, resR, 1.6);

    const fallback = SHOP_WEAPON_IDS.find((id) => this.ownedWeapons[id]) ?? 'unarmed';
    this.activeWeapon = fallback;
    if (fallback !== 'unarmed') this.lastFirearm = fallback;
    this.syncPlayerWeaponMesh();
    this.audio.playPickup(false);
    this.showToast(t.engine.droppedToast(t.weapons[droppedId].shortName), 'mission');
    this.emitHud();
  }

  public reloadWeapon(): void {
    if (this.phase !== 'playing' || this.currentVehicle || this.reloading) return;
    if (this.activeWeapon === 'unarmed' || this.activeWeapon === 'knife') return;
    const w = this.activeWeapon;
    const spec = WEAPON_SPECS[w];
    if (this.magAmmo[w] >= spec.magSize) return;
    if (this.ammo[w] <= 0) {
      this.audio.playEmptyClick();
      this.showToast(getTranslations(this.language).engine.noAmmoToast, 'wanted');
      return;
    }
    this.audio.unlock();
    this.reloading = true;
    this.reloadDuration = spec.reloadTime;
    this.reloadTimer = spec.reloadTime;
    this.audio.playReload();
    this.emitHud();
  }

  public openWeaponShop(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.phase = 'shop';
    this.clearAllInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public closeWeaponShop(): void {
    if (this.phase !== 'shop') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.emitHud();
  }

  public buyWeapon(id: EquippableWeaponId): void {
    const spec = WEAPON_SPECS[id];
    const t = getTranslations(this.language);
    this.audio.unlock();
    if (this.ownedWeapons[id]) {
      this.activeWeapon = id;
      this.lastFirearm = id;
      this.reloading = false;
      this.reloadTimer = 0;
      this.syncPlayerWeaponMesh();
      this.showToast(t.engine.equippedToast(t.weapons[id].shortName), 'mission');
      this.emitHud();
      return;
    }
    if (this.cash < spec.price) {
      this.audio.playEmptyClick();
      this.showToast(t.engine.insufficientFundsToast(spec.price), 'wanted');
      this.emitHud();
      return;
    }
    this.cash -= spec.price;
    this.ownedWeapons[id] = true;
    this.magAmmo[id] = spec.magSize;
    this.ammo[id] += spec.ammoPack;
    this.activeWeapon = id;
    this.lastFirearm = id;
    this.reloading = false;
    this.reloadTimer = 0;
    this.syncPlayerWeaponMesh();
    this.audio.playPurchase();
    this.showToast(t.engine.boughtToast(t.weapons[id].name), 'cash');
    this.emitHud();
  }

  public buyAmmo(id: FirearmId): void {
    const spec = WEAPON_SPECS[id];
    const t = getTranslations(this.language);
    this.audio.unlock();
    if (!this.ownedWeapons[id]) {
      this.showToast(t.engine.buyWeaponFirstToast, 'wanted');
      return;
    }
    if (this.cash < spec.ammoPrice) {
      this.audio.playEmptyClick();
      this.showToast(t.engine.insufficientFundsToast(spec.ammoPrice), 'wanted');
      return;
    }
    this.cash -= spec.ammoPrice;
    this.ammo[id] += spec.ammoPack;
    this.audio.playPurchase();
    this.showToast(t.engine.ammoAddedToast(t.weapons[id].shortName, spec.ammoPack), 'cash');
    this.emitHud();
  }

  public buyGear(kind: 'armor' | 'health'): void {
    this.audio.unlock();
    const t = getTranslations(this.language);
    if (kind === 'armor') {
      if (this.armor >= 100) {
        this.showToast(t.engine.armorFullToast, 'mission');
        return;
      }
      if (this.cash < 200) {
        this.audio.playEmptyClick();
        this.showToast(t.engine.insufficientFundsToast(200), 'wanted');
        return;
      }
      this.cash -= 200;
      this.armor = Math.min(100, this.armor + 50);
      this.audio.playPurchase();
      this.showToast(t.engine.armorBoughtToast, 'cash');
    } else {
      if (this.health >= this.maxHealth) {
        this.showToast(t.engine.healthFullToast, 'mission');
        return;
      }
      if (this.cash < 150) {
        this.audio.playEmptyClick();
        this.showToast(t.engine.insufficientFundsToast(150), 'wanted');
        return;
      }
      this.cash -= 150;
      this.health = Math.min(this.maxHealth, this.health + 50);
      this.audio.playPurchase();
      this.showToast(t.engine.healthBoughtToast, 'cash');
    }
    this.emitHud();
  }

  public openClothingShop(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.phase = 'clothing';
    this.clearAllInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public closeClothingShop(): void {
    if (this.phase !== 'clothing') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.emitHud();
  }

  public buyOrEquipOutfit(id: OutfitId): void {
    const spec = OUTFIT_SPECS[id];
    const t = getTranslations(this.language);
    this.audio.unlock();
    const label = t.clothing.outfits[id].name;
    if (this.ownedOutfits[id]) {
      this.appearance = { ...this.appearance, outfit: id };
      applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
      this.showToast(t.engine.outfitEquippedToast(label), 'mission');
      this.emitHud();
      return;
    }
    if (this.cash < spec.price) {
      this.audio.playEmptyClick();
      this.showToast(t.engine.insufficientFundsToast(spec.price), 'wanted');
      this.emitHud();
      return;
    }
    this.cash -= spec.price;
    this.ownedOutfits[id] = true;
    this.appearance = { ...this.appearance, outfit: id };
    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
    this.audio.playPurchase();
    this.showToast(t.engine.outfitBoughtToast(label), 'cash');
    this.emitHud();
  }

  public toggleSunglasses(): void {
    const t = getTranslations(this.language);
    this.audio.unlock();
    const next = !this.appearance.sunglasses;
    this.appearance = { ...this.appearance, sunglasses: next };
    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
    this.audio.playPurchase();
    this.showToast(next ? t.engine.sunglassesOnToast : t.engine.sunglassesOffToast, 'mission');
    this.emitHud();
  }

  public openBarberShop(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.phase = 'barber';
    this.clearAllInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public closeBarberShop(): void {
    if (this.phase !== 'barber') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.emitHud();
  }

  public buyOrEquipHairStyle(id: HairStyleId): void {
    const spec = HAIR_STYLE_SPECS[id];
    const t = getTranslations(this.language);
    this.audio.unlock();
    const label = t.barber.hairStyles[id];
    if (this.ownedHairStyles[id]) {
      this.appearance = { ...this.appearance, hairStyle: id };
      applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
      this.showToast(t.engine.hairEquippedToast(label), 'mission');
      this.emitHud();
      return;
    }
    if (this.cash < spec.price) {
      this.audio.playEmptyClick();
      this.showToast(t.engine.insufficientFundsToast(spec.price), 'wanted');
      this.emitHud();
      return;
    }
    this.cash -= spec.price;
    this.ownedHairStyles[id] = true;
    this.appearance = { ...this.appearance, hairStyle: id };
    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
    this.audio.playPurchase();
    this.showToast(t.engine.hairBoughtToast(label), 'cash');
    this.emitHud();
  }

  public buyOrEquipHairColor(id: HairColorId): void {
    const spec = HAIR_COLOR_SPECS[id];
    const t = getTranslations(this.language);
    this.audio.unlock();
    const label = t.barber.hairColors[id];
    if (this.ownedHairColors[id]) {
      this.appearance = { ...this.appearance, hairColor: id };
      applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
      this.showToast(t.engine.hairColorToast(label), 'mission');
      this.emitHud();
      return;
    }
    if (this.cash < spec.price) {
      this.audio.playEmptyClick();
      this.showToast(t.engine.insufficientFundsToast(spec.price), 'wanted');
      this.emitHud();
      return;
    }
    this.cash -= spec.price;
    this.ownedHairColors[id] = true;
    this.appearance = { ...this.appearance, hairColor: id };
    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
    this.audio.playPurchase();
    this.showToast(t.engine.hairColorToast(label), 'cash');
    this.emitHud();
  }

  public buyOrEquipBeardStyle(id: BeardStyleId): void {
    const spec = BEARD_STYLE_SPECS[id];
    const t = getTranslations(this.language);
    this.audio.unlock();
    const label = t.barber.beardStyles[id];
    if (this.ownedBeardStyles[id]) {
      this.appearance = { ...this.appearance, beardStyle: id };
      applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
      this.showToast(t.engine.beardEquippedToast(label), 'mission');
      this.emitHud();
      return;
    }
    if (this.cash < spec.price) {
      this.audio.playEmptyClick();
      this.showToast(t.engine.insufficientFundsToast(spec.price), 'wanted');
      this.emitHud();
      return;
    }
    this.cash -= spec.price;
    this.ownedBeardStyles[id] = true;
    this.appearance = { ...this.appearance, beardStyle: id };
    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
    this.audio.playPurchase();
    this.showToast(t.engine.beardBoughtToast(label), 'cash');
    this.emitHud();
  }

  public cycleCameraMode(): void {
    if (this.phase !== 'playing') return;
    this.cameraMode = ((this.cameraMode + 1) % 3) as 0 | 1 | 2;
    this.emitHud();
  }

  private getCameraModeLabel(): string {
    return getTranslations(this.language).cameraModes[this.cameraMode];
  }

  private resetGame(): void {
    this.deathAnimType = 'none';
    this.deathAnimTimer = 0;
    if (this.vignettePass) {
      this.vignettePass.uniforms.uSaturation.value = 1.12;
      this.vignettePass.uniforms.uVignetteDarkness.value = 0.28;
    }
    this.playerX = this.city.spawnPoints.player.x;
    this.playerZ = this.city.spawnPoints.player.z;
    this.playerY = this.getGroundHeight(this.playerX, this.playerZ) + 0.025;
    this.playerVy = 0;
    this.playerRotY = 0;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.set(0, 0, 0);

    this.health = 100;
    this.armor = 50;
    this.cash = 250;
    this.activeWeapon = 'pistol';
    this.lastFirearm = 'pistol';
    this.ownedWeapons = { unarmed: true, knife: false, pistol: true, smg: false, shotgun: false, rifle: false };
    this.magAmmo = { unarmed: 0, knife: 0, pistol: 12, smg: 0, shotgun: 0, rifle: 0 };
    this.ammo = { unarmed: 0, knife: 0, pistol: 60, smg: 0, shotgun: 0, rifle: 0 };
    this.reloading = false;
    this.reloadTimer = 0;
    this.meleeSwingTimer = 0;
    this.playerAnimSpeedBlend = 0;
    this.playerAimBlend = 0;
    this.playerLandTimer = 0;
    this.playerLandStrength = 0;
    this.playerRecoilTimer = 0;
    this.isSwimming = false;
    this.swimBlend = 0;
    this.swimPhase = 0;
    this.lastSwimStrokeCount = 0;
    if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
    this.aimToggled = false;
    this.virtualAim = false;
    this.isAiming = false;
    this.nearWeaponShop = false;
    this.nearClothingShop = false;
    this.nearBarberShop = false;
    this.appearance = {
      outfit: 'biker',
      sunglasses: true,
      hairStyle: 'pompadour',
      hairColor: 'black',
      beardStyle: 'stubble',
    };
    this.ownedOutfits = { biker: true, miami: false, tuxedo: false, street: false, tactical: false, gold: false };
    this.ownedHairStyles = { pompadour: true, buzz: false, fade: false, slick: false, afro: false, bald: false };
    this.ownedHairColors = { black: true, brown: false, blonde: false, red: false, silver: false, neon: false };
    this.ownedBeardStyles = { stubble: true, clean: false, goatee: false, full: false };
    applyPlayerAppearance(this.playerRig, this.appearance, this.textures);
    this.syncPlayerWeaponMesh();

    this.wantedStars = 0;
    this.wantedHeat = 0;
    this.wantedEvadeTimer = 0;
    this.wantedEvading = false;
    this.wasInAirport = false;
    this.airportAuthorizedEntry = false;
    this.bustedTimer = 0;
    this.roadblockTimer = 0;
    this.policeHeliRig.group.visible = false;
    this.policeHeliRig.spotTarget.visible = false;
    this.nitro = 100;
    this.cameraYaw = 0;
    this.cameraPitch = 0.3;
    this.cameraTargetYaw = 0;
    this.cameraTargetPitch = 0.3;
    this.manualLookTimer = 0;
    this.clearCutscene();
    this.activeMissionChoice = null;
    this.missionChoiceCallback = null;
    this.finaleApproach = 'none';
    this.finaleEnding = 'none';
    this.missionCompanionNpc = null;
    this.missionCompanionInCar = false;
    this.mission = {
      active: false,
      index: 0,
      totalMissions: TOTAL_MISSIONS,
      type: 'none',
      title: getTranslations(this.language).hud.freeRoamTitle,
      objective: getTranslations(this.language).hud.freeRoamObjective,
      timeLeft: 0,
      reward: 0,
    };
    this.missionTargetMesh.visible = false;
    this.missionVehicleId = null;
    this.missionStage = 0;
    this.missionCounter = 0;
    this.syncMissionStartPoint();
    this.missionBeaconMesh.visible = true;
    this.raceCheckpoints = [];
    this.raceCheckpointIdx = 0;
    this.missionBanner = null;
    this.missionBannerTimer = 0;
    this.weather = 'sunny';
    this.weatherTimer = 75;
    this.rainBlend = 0;
    this.fogBlend = 0;
    this.stats = { missionsCompleted: 0, vehiclesHijacked: 0, stuntCash: 0 };
    this.populateWorld();
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  private showToast(text: string, tone: HudSnapshot['toastTone'] = 'cash'): void {
    this.toastText = text;
    this.toastTone = tone;
    this.toastTimer = 3.2;
  }

  private showMissionBanner(
    title: string,
    subtitle: string,
    tone: 'passed' | 'failed' | 'brief',
    duration = 4.2,
  ): void {
    this.missionBanner = { title, subtitle, tone };
    this.missionBannerTimer = duration;
  }

  // Event Binding
  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('pagehide', this.onPageHideBound);
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDownBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenuBound);
    dom.addEventListener('touchstart', this.onTouchStartBound, { passive: false });
    dom.addEventListener('touchmove', this.onTouchMoveBound, { passive: false });
    dom.addEventListener('touchend', this.onTouchEndBound);
    dom.addEventListener('touchcancel', this.onTouchEndBound);
    dom.addEventListener('webglcontextlost', this.onWebglContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onWebglContextRestoredBound);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'Tab') {
      if (this.phase === 'playing' || this.phase === 'map') {
        this.toggleMap();
      }
      return;
    }

    if (code === 'Escape') {
      if (this.phase === 'map') {
        this.closeMap();
      } else if (this.phase === 'shop') {
        this.closeWeaponShop();
      } else if (this.phase === 'clothing') {
        this.closeClothingShop();
      } else if (this.phase === 'barber') {
        this.closeBarberShop();
      } else if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if ((this.phase === 'wasted' || this.phase === 'busted') && (code === 'Enter' || code === 'Space')) {
      this.continueAfterPenalty();
      return;
    }

    if (!this.held.has(code)) {
      this.justPressed.add(code);
    }
    this.held.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.held.delete(e.code);
  }

  private handleBlur(): void {
    this.clearAllInputs();
  }

  private handlePageHide(): void {
    this.clearAllInputs();
    this.audio.suspend();
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      this.clearAllInputs();
      this.audio.suspend();
      if (this.phase === 'playing') {
        this.pauseGame();
      }
    } else {
      this.lastTime = performance.now();
      this.audio.resume();
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.getTargetDpr(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(dpr);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.25)), Math.max(1, Math.floor(h * 0.25)));
    }
    if (this.vignettePass) {
      this.vignettePass.uniforms.uTexelSize.value.set(
        1 / Math.max(1, Math.floor(w * dpr)),
        1 / Math.max(1, Math.floor(h * dpr)),
      );
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    // Ignore synthetic mouse events fired right after touch interactions
    if (performance.now() - this.lastTouchTimestamp < 650) return;
    this.audio.unlock();
    this.lastMousePos.x = e.clientX;
    this.lastMousePos.y = e.clientY;
    if (e.button === 0) {
      this.leftMouseDown = true;
      if (!this.currentVehicle && !this.pointerLocked && this.renderer.domElement.requestPointerLock) {
        try {
          this.renderer.domElement.requestPointerLock();
        } catch {
          // Pointer lock optional
        }
      }
    } else if (e.button === 2 || e.button === 1) {
      this.rightMouseDown = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.leftMouseDown = false;
    if (e.button === 2 || e.button === 1) this.rightMouseDown = false;
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    const canDragLook = this.pointerLocked || this.rightMouseDown || (Boolean(this.currentVehicle) && this.leftMouseDown);
    if (!canDragLook) return;
    const dx = this.pointerLocked ? e.movementX : e.clientX - this.lastMousePos.x;
    const dy = this.pointerLocked ? e.movementY : e.clientY - this.lastMousePos.y;
    this.lastMousePos.x = e.clientX;
    this.lastMousePos.y = e.clientY;
    this.cameraTargetYaw -= dx * 0.0036 * this.mouseSensitivity;
    this.cameraTargetPitch = THREE.MathUtils.clamp(
      this.cameraTargetPitch + dy * 0.0028 * this.mouseSensitivity,
      -0.14,
      0.96,
    );
    this.manualLookTimer = 1.9;
  }

  private handleTouchStart(e: TouchEvent): void {
    this.lastTouchTimestamp = performance.now();
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.activeCameraTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.activeCameraTouchId = t.identifier;
      this.lastTouchPos.x = t.clientX;
      this.lastTouchPos.y = t.clientY;
    }
  }

  private handleTouchMove(e: TouchEvent): void {
    this.lastTouchTimestamp = performance.now();
    if (this.phase !== 'playing' || this.activeCameraTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeCameraTouchId) {
        e.preventDefault();
        const dx = t.clientX - this.lastTouchPos.x;
        const dy = t.clientY - this.lastTouchPos.y;
        this.lastTouchPos.x = t.clientX;
        this.lastTouchPos.y = t.clientY;
        this.cameraTargetYaw -= dx * 0.0062;
        this.cameraTargetPitch = THREE.MathUtils.clamp(this.cameraTargetPitch + dy * 0.0046, -0.14, 0.96);
        this.manualLookTimer = 1.9;
        break;
      }
    }
  }

  private handleTouchEnd(e: TouchEvent): void {
    this.lastTouchTimestamp = performance.now();
    if (this.activeCameraTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeCameraTouchId) {
        this.activeCameraTouchId = null;
        break;
      }
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.phase !== 'playing' || this.currentVehicle) return;
    const order = this.getAvailableWeaponOrder();
    const idx = Math.max(0, order.indexOf(this.activeWeapon));
    const next = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
    this.selectWeapon(order[next]);
  }

  // Main Loop
  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      try {
        this.update(dt);
        if (!this.webglContextLost) {
          if (this.composer && !this.isSoftwareGl) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.camera);
          }
        }
      } catch (err) {
        if (now - this.lastLoopErrorAt > 4000) {
          this.lastLoopErrorAt = now;
          console.error('Game loop frame recovered after error:', err);
        }
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private processDualSenseInput(dt: number): void {
    const gp = this.dualsense.poll();
    if (gp.connected !== this.prevGamepadConnected) {
      this.prevGamepadConnected = gp.connected;
      if (gp.connected) {
        this.showToast(getTranslations(this.language).engine.gamepadConnectedToast(gp.name), 'mission');
        this.triggerHaptic(0.35, 0.25, 110);
      } else {
        this.showToast(getTranslations(this.language).engine.gamepadDisconnectedToast, 'mission');
      }
      this.emitHud();
    }

    if (!gp.connected) return;

    const just = gp.justPressed;
    if (just.size > 0) {
      this.audio.unlock();
    }

    if (this.phase === 'title') {
      if (just.has('cross') || just.has('options')) {
        this.startGame();
      }
      return;
    }

    if (this.phase === 'map') {
      if (just.has('circle') || just.has('touchpad') || just.has('create') || just.has('options')) {
        this.closeMap();
      }
      return;
    }

    if (this.phase === 'shop') {
      if (just.has('circle') || just.has('options')) {
        this.closeWeaponShop();
      }
      return;
    }

    if (this.phase === 'clothing') {
      if (just.has('circle') || just.has('options')) {
        this.closeClothingShop();
      }
      return;
    }

    if (this.phase === 'barber') {
      if (just.has('circle') || just.has('options')) {
        this.closeBarberShop();
      }
      return;
    }

    if (this.phase === 'paused') {
      if (just.has('cross') || just.has('circle') || just.has('options')) {
        this.resumeGame();
      } else if (just.has('square')) {
        this.restartGame();
      }
      return;
    }

    if (this.phase === 'wasted' || this.phase === 'busted') {
      if (just.has('cross') || just.has('options')) {
        this.continueAfterPenalty();
      }
      return;
    }

    // Playing phase DualSense camera + action controls
    if (Math.abs(gp.rx) > 0.001 || Math.abs(gp.ry) > 0.001) {
      const yawSpeed = (this.isAiming ? 1.85 : 2.95) * this.mouseSensitivity;
      const pitchSpeed = (this.isAiming ? 1.3 : 2.05) * this.mouseSensitivity;
      this.cameraTargetYaw -= gp.rx * yawSpeed * dt;
      this.cameraTargetPitch = THREE.MathUtils.clamp(
        this.cameraTargetPitch + gp.ry * pitchSpeed * dt,
        -0.12,
        0.92,
      );
      this.manualLookTimer = 1.9;
    }

    if (just.has('options')) {
      this.pauseGame();
      return;
    }

    if (just.has('touchpad') || just.has('create')) {
      this.openMap();
      return;
    }

    if (just.has('triangle')) {
      this.triggerEnterExitVehicle();
    }

    if (just.has('r3') || just.has('dpadRight')) {
      this.cycleCameraMode();
      this.showToast(getTranslations(this.language).engine.cameraToast(this.getCameraModeLabel()), 'mission');
    }

    if (just.has('dpadLeft')) {
      this.cycleWeather();
    }

    if (just.has('dpadUp')) {
      if (!this.currentVehicle && this.nearWeaponShop) {
        this.openWeaponShop();
        return;
      } else if (!this.currentVehicle && this.nearClothingShop) {
        this.openClothingShop();
        return;
      } else if (!this.currentVehicle && this.nearBarberShop) {
        this.openBarberShop();
        return;
      }
    }

    if (this.currentVehicle) {
      if (just.has('l1')) {
        this.audio.playHorn();
      }
      if (just.has('dpadDown')) {
        this.toggleRadarZoom();
      }
    } else {
      if (just.has('r1')) {
        this.cycleWeapon();
      }
      if (just.has('l1')) {
        this.toggleHolster();
      }
      if (just.has('square')) {
        this.reloadWeapon();
      }
      if (just.has('dpadDown')) {
        this.dropCurrentWeapon();
      }
      if (just.has('circle')) {
        if (this.nearWeaponShop) {
          this.openWeaponShop();
          return;
        } else if (this.nearClothingShop) {
          this.openClothingShop();
          return;
        } else if (this.nearBarberShop) {
          this.openBarberShop();
          return;
        } else {
          this.toggleHolster();
        }
      }
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.processDualSenseInput(dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = '';
    }

    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) {
        this.missionBanner = null;
      }
    }

    // Animated sunset clouds & ocean wave shader / normal scroll
    this.skyMat.uniforms.uTime.value = this.elapsed;
    this.textures.waterNormal.offset.x = (this.elapsed * 0.015) % 1;
    this.textures.waterNormal.offset.y = (this.elapsed * 0.01) % 1;
    const waterMat = this.city.waterMesh.material as THREE.MeshPhysicalMaterial;
    waterMat.roughness = 0.032 + Math.sin(this.elapsed * 1.4) * 0.012 + this.rainBlend * 0.045;
    const wUniforms = waterMat.userData.shader?.uniforms;
    if (wUniforms) {
      if (wUniforms.uTime) wUniforms.uTime.value = this.elapsed;
      if (wUniforms.uRainIntensity) wUniforms.uRainIntensity.value = this.rainBlend;
      const activeBoat =
        this.currentVehicle && this.isWatercraft(this.currentVehicle.type) ? this.currentVehicle : null;
      if (activeBoat && wUniforms.uBoatPos && wUniforms.uBoatDir) {
        const fwdX = Math.sin(activeBoat.rotY);
        const fwdZ = Math.cos(activeBoat.rotY);
        const wakeShift = activeBoat.type === 'ship' ? 12.0 : 0;
        const speedNorm = Math.min(1, Math.abs(activeBoat.speed) / (activeBoat.type === 'ship' ? 14 : 28));
        wUniforms.uBoatPos.value.set(
          activeBoat.x - fwdX * wakeShift,
          activeBoat.z - fwdZ * wakeShift,
          speedNorm,
          1.0,
        );
        wUniforms.uBoatDir.value.set(fwdX, fwdZ);
      } else if (wUniforms.uBoatPos) {
        wUniforms.uBoatPos.value.w = 0.0;
      }
    }
    for (const wf of this.city.waterfallShaders) {
      wf.uniforms.uTime.value = this.elapsed;
    }
    for (const g of this.city.teleferikGondolas) {
      const t = 0.5 + 0.5 * Math.sin(this.elapsed * 0.16 + g.phaseOffset * Math.PI * 2);
      g.group.position.lerpVectors(g.start, g.end, t);
    }
    for (let i = 0; i < this.city.flags.length; i++) {
      this.city.flags[i].rotation.y = Math.sin(this.elapsed * 4.2 + i * 1.1) * 0.18;
    }

    // Weather & dynamic Antalya time-of-day atmospheric transitions
    this.updateAtmosphere(dt);

    // Spin mission & shop coronas, ATC airport radar & bob floating chevron arrow
    this.city.atcRadar.rotation.y += dt * 0.9;
    this.missionBeaconMesh.rotation.y += dt * 1.4;
    this.shopBeaconMesh.rotation.y += dt * 1.6;
    this.clothingBeaconMesh.rotation.y += dt * 1.6;
    this.barberBeaconMesh.rotation.y += dt * 1.6;
    if (this.missionTargetMesh.visible) {
      this.missionTargetMesh.rotation.y += dt * 2.0;
      const arrow = this.missionTargetMesh.children[2];
      if (arrow) arrow.position.y = 3.8 + Math.sin(this.elapsed * 4.2) * 0.35;
    }

    // Title Screen live cinematic city pan
    if (this.phase === 'title') {
      this.updateTrafficAndPeds(dt, false);
      const orbitAng = this.elapsed * 0.14;
      const camX = Math.cos(orbitAng) * 95;
      const camZ = Math.sin(orbitAng) * 95;
      this.camera.position.set(camX, 38 + Math.sin(this.elapsed * 0.3) * 5, camZ);
      this.camera.lookAt(-20, 6, -15);
      this.audio.updateContinuous(false, 0, false, 0, this.elapsed, true, 0);
      this.justPressed.clear();
      return;
    }

    if (this.phase === 'map') {
      this.audio.updateContinuous(false, 0, false, 0, this.elapsed, true, 0);
      this.drawMinimap();
      this.drawFullMap();
      this.justPressed.clear();
      return;
    }

    if (
      this.phase === 'paused' ||
      this.phase === 'shop' ||
      this.phase === 'clothing' ||
      this.phase === 'barber' ||
      this.phase === 'wasted' ||
      this.phase === 'busted'
    ) {
      this.audio.updateContinuous(false, 0, false, 0, this.elapsed, true, 0);
      this.justPressed.clear();
      return;
    }

    // Dramatic 3D Wasted / Busted death & arrest slow-motion animation before modal
    if (this.deathAnimType !== 'none') {
      this.deathAnimTimer += dt;
      const p = Math.min(1, this.deathAnimTimer / this.deathDuration);
      if (this.vignettePass) {
        this.vignettePass.uniforms.uSaturation.value = THREE.MathUtils.lerp(1.12, 0.16, p);
        this.vignettePass.uniforms.uVignetteDarkness.value = THREE.MathUtils.lerp(0.28, 0.68, p);
      }

      const slowDt = dt * 0.34;
      this.updateVehicles(slowDt);
      this.updateTrafficAndPeds(slowDt, true);
      this.updateParticles(slowDt);
      this.updateTracers(slowDt);

      // Animate Frank's collapse ('wasted') or kneeling arrest ('busted') when visible on foot
      if (!this.currentVehicle) {
        const groundY = this.getGroundHeight(this.playerX, this.playerZ);
        if (this.playerY > groundY + 0.05) {
          this.playerVy -= 20 * slowDt;
          this.playerY = Math.max(groundY, this.playerY + this.playerVy * slowDt);
        } else {
          this.playerY = groundY;
        }
        this.playerRig.group.visible = true;
        if (this.deathAnimType === 'wasted') {
          const ease = 1 - Math.pow(1 - Math.min(1, p * 1.45), 3);
          this.playerRig.group.rotation.set(-ease * (Math.PI * 0.48), this.playerRotY, 0);
          this.playerRig.group.position.set(this.playerX, this.playerY + THREE.MathUtils.lerp(0.025, 0.24, ease), this.playerZ);
          this.playerRig.torsoGroup.position.y = 0.95;
          this.playerRig.torsoGroup.rotation.set(0, 0, 0);
          this.playerRig.leftArm.rotation.set(-ease * 0.2, 0, -ease * 0.68);
          this.playerRig.rightArm.rotation.set(-ease * 0.2, 0, ease * 0.68);
          this.playerRig.leftLeg.rotation.set(ease * 0.12, 0, -ease * 0.22);
          this.playerRig.rightLeg.rotation.set(ease * 0.12, 0, ease * 0.22);
          this.playerRig.leftKnee.rotation.x = ease * 0.22;
          this.playerRig.rightKnee.rotation.x = ease * 0.22;
          if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.x = ease * 0.28;
          if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.x = ease * 0.28;
          if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.set(0, 0, 0);
        } else {
          const ease = 1 - Math.pow(1 - Math.min(1, p * 1.65), 2);
          this.playerRig.group.rotation.set(0, this.playerRotY, 0);
          this.playerRig.group.position.set(this.playerX, groundY + 0.025, this.playerZ);
          this.playerRig.torsoGroup.position.y = THREE.MathUtils.lerp(0.95, 0.56, ease);
          this.playerRig.torsoGroup.rotation.set(ease * 0.08, 0, 0);
          this.playerRig.headGroup.rotation.set(ease * 0.32, 0, 0);
          this.playerRig.leftKnee.rotation.x = ease * 1.52;
          this.playerRig.rightKnee.rotation.x = ease * 1.52;
          if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.x = ease * 0.45;
          if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.x = ease * 0.45;
          if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.set(0, 0, 0);
          this.playerRig.leftLeg.rotation.set(-ease * 0.32, 0, -ease * 0.12);
          this.playerRig.rightLeg.rotation.set(-ease * 0.32, 0, ease * 0.12);
          this.playerRig.leftArm.rotation.set(-ease * Math.PI * 0.86, 0, -ease * 0.28);
          this.playerRig.rightArm.rotation.set(-ease * Math.PI * 0.86, 0, ease * 0.28);
          this.playerRig.leftElbow.rotation.x = -ease * 0.42;
          this.playerRig.rightElbow.rotation.x = -ease * 0.42;
        }
      }

      this.updateCamera(dt);
      this.audio.updateContinuous(false, 0, false, 0, this.elapsed, true, this.rainBlend);
      this.justPressed.clear();
      if (this.deathAnimTimer >= this.deathDuration) {
        this.phase = this.deathAnimType;
        this.deathAnimType = 'none';
        this.emitHud();
      }
      return;
    }

    // Brief simulation hitstop on explosions
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.25);
      this.justPressed.clear();
      return;
    }

    // Cinematic 3D Mission Cutscene playback (letterbox + camera choreography + dialogue)
    if (this.cutsceneActive) {
      if (this.justPressed.has('Space') || this.justPressed.has('Enter')) {
        this.skipCutscene();
      } else {
        this.updateCutscene(dt);
        this.updateVehicles(dt * 0.45);
        this.updateParticles(dt * 0.45);
        this.updateCamera(dt);
        this.audio.updateContinuous(false, 0, false, 0, this.elapsed, true, this.rainBlend);
        this.justPressed.clear();
        this.virtualJumpQueued = false;
        this.hudSyncAccum += dt;
        if (this.hudSyncAccum >= 0.08) {
          this.hudSyncAccum = 0;
          this.emitHud();
        }
        return;
      }
    }

    // GTA 5 Style Mission Decision Overlay (pauses simulation timers safely until player selects an option)
    if (this.activeMissionChoice) {
      const opts = this.activeMissionChoice.options;
      if ((this.justPressed.has('Digit1') || this.justPressed.has('KeyA')) && opts[0]) {
        this.selectMissionChoice(opts[0].id);
      } else if ((this.justPressed.has('Digit2') || this.justPressed.has('KeyB')) && opts[1]) {
        this.selectMissionChoice(opts[1].id);
      } else if ((this.justPressed.has('Digit3') || this.justPressed.has('KeyC')) && opts[2]) {
        this.selectMissionChoice(opts[2].id);
      }
      this.updateParticles(dt * 0.3);
      this.updateCamera(dt);
      this.audio.updateContinuous(false, 0, false, 0, this.elapsed, true, this.rainBlend);
      this.justPressed.clear();
      this.virtualJumpQueued = false;
      return;
    }

    this.handlePlayingActions();
    this.updatePlayer(dt);
    this.updateVehicles(dt);
    this.updateTrafficAndPeds(dt, true);
    this.updatePoliceSystem(dt);
    this.updateAirportSecurity(dt);
    this.updateMissionSystem(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateTracers(dt);
    this.updateOnlineMultiplayer(dt);
    this.updateCamera(dt);
    this.updateContextualPrompt();
    this.minimapAccum += dt;
    if (this.minimapAccum >= 0.08) {
      this.minimapAccum = 0;
      this.drawMinimap();
    }

    // Update sun/moon shadow camera target shifted ahead of the camera view (texel-snapped to active shadowMapSize)
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    this.camera.getWorldDirection(_v1);
    const hLen = Math.hypot(_v1.x, _v1.z) || 1;
    const fwdShift = Math.min(13, this.activeShadowHalfExtent * 0.24);
    const shadowTexel = (this.activeShadowHalfExtent * 2) / this.activeShadowMapSize;
    const spx = Math.round((px + (_v1.x / hLen) * fwdShift) / shadowTexel) * shadowTexel;
    const spz = Math.round((pz + (_v1.z / hLen) * fwdShift) / shadowTexel) * shadowTexel;
    this.dirLight.target.position.set(spx, py, spz);
    this.dirLight.position.set(
      spx + _activeCelestialVec.x * 115,
      py + Math.max(24, _activeCelestialVec.y * 115),
      spz + _activeCelestialVec.z * 115,
    );

    // Dynamic vehicle front headlight SpotLight illuminating asphalt & facades at dusk/night/rain
    const veh = this.currentVehicle;
    const headlightActive =
      this.phase === 'playing' &&
      veh !== null &&
      (this.nightFactor > 0.28 || this.twilightFactor > 0.42 || this.rainBlend > 0.35 || this.fogBlend > 0.35);
    if (headlightActive && veh) {
      const sinR = Math.sin(veh.rotY);
      const cosR = Math.cos(veh.rotY);
      const fwdOffset = veh.rig.halfLength * 0.88;
      this.playerHeadlight.position.set(veh.x + sinR * fwdOffset, veh.y + 0.92, veh.z + cosR * fwdOffset);
      this.playerHeadlight.target.position.set(veh.x + sinR * (fwdOffset + 24), veh.y - 0.5, veh.z + cosR * (fwdOffset + 24));
      this.playerHeadlight.target.updateMatrixWorld();
      const hlPow = Math.max(this.nightFactor, this.twilightFactor * 0.55, this.rainBlend * 0.5, this.fogBlend * 0.55);
      this.playerHeadlight.intensity = 26 + 38 * hlPow;
    } else {
      this.playerHeadlight.intensity = 0;
    }

    // Decay muzzle light & flash
    if (this.muzzleLight.intensity > 0) {
      this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 28);
    }

    // Continuous Web Audio engine, aircraft turbine, ocean surf, rain, night breeze, heli rotor & sirens
    const inVeh = Boolean(this.currentVehicle);
    const speedNorm = inVeh ? Math.min(1, Math.abs(this.currentVehicle!.speed) / 42) : 0;
    const gpState = this.dualsense.state;
    const drifting =
      inVeh &&
      (this.held.has('Space') || this.virtualBrake || gpState.held.has('square') || gpState.held.has('r1')) &&
      Math.abs(this.currentVehicle!.speed) > 10;
    const siren = this.wantedStars > 0 ? (this.wantedEvading ? 0.35 : 0.95) : 0;
    const coastFactor = THREE.MathUtils.clamp(1 - Math.max(0, px + 110) / 150, 0, 1);
    const heliFactor = this.policeHeliRig.group.visible
      ? THREE.MathUtils.clamp(1 - Math.hypot(this.heliPos.x - px, this.heliPos.z - pz) / 110, 0, 1)
      : 0;
    this.audio.updateContinuous(inVeh, speedNorm, drifting, siren, this.elapsed, false, this.rainBlend, {
      vehicleType: this.currentVehicle?.type,
      coastFactor,
      nightFactor: this.nightFactor,
      heliFactor,
    });

    this.justPressed.clear();
    this.virtualJumpQueued = false;

    const hasActiveSpeech = this.npcs.some((n) => (n.speechTimer ?? 0) > 0);
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= (hasActiveSpeech ? 0.033 : 0.1)) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private handlePlayingActions(): void {
    // Weapon switching, holster, drop, reload, aim toggle
    if (!this.currentVehicle) {
      if (this.justPressed.has('Digit0') || this.justPressed.has('KeyX')) this.toggleHolster();
      if (this.justPressed.has('Digit1')) this.selectWeapon('knife');
      if (this.justPressed.has('Digit2')) this.selectWeapon('pistol');
      if (this.justPressed.has('Digit3')) this.selectWeapon('smg');
      if (this.justPressed.has('Digit4')) this.selectWeapon('shotgun');
      if (this.justPressed.has('Digit5')) this.selectWeapon('rifle');
      if (this.justPressed.has('KeyR')) this.reloadWeapon();
      if (this.justPressed.has('KeyG')) this.dropCurrentWeapon();
      if (this.justPressed.has('KeyV')) {
        this.aimToggled = !this.aimToggled;
      }
      if (this.justPressed.has('KeyB')) {
        if (this.nearWeaponShop) {
          this.openWeaponShop();
          return;
        }
        if (this.nearClothingShop) {
          this.openClothingShop();
          return;
        }
        if (this.nearBarberShop) {
          this.openBarberShop();
          return;
        }
      }
    }

    // Horn inside vehicle
    if (this.currentVehicle && this.justPressed.has('KeyH')) {
      this.audio.playHorn();
      const cv = this.currentVehicle;
      this.alertPedestriansToHorn(cv.x, cv.z, Math.sin(cv.rotY), Math.cos(cv.rotY));
      this.alertTrafficToPlayerHorn(cv.x, cv.z);
    }

    // Camera mode cycling [C], weather cycle [T] & time-of-day cycle [N]
    if (this.justPressed.has('KeyC')) {
      this.cycleCameraMode();
      this.showToast(getTranslations(this.language).engine.cameraToast(this.getCameraModeLabel()), 'mission');
    }
    if (this.justPressed.has('KeyT')) {
      this.cycleWeather();
    }
    if (this.justPressed.has('KeyN')) {
      this.cycleTimeOfDay();
    }

    // Enter / Exit Vehicle [F]
    if (this.justPressed.has('KeyF')) {
      if (this.currentVehicle) {
        this.exitCurrentVehicle();
      } else {
        this.tryEnterNearestVehicle();
      }
    }

    // Pay 'n' Spray activation if near garage
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const distGarage = Math.hypot(px - this.city.payNSprayPos.x, pz - this.city.payNSprayPos.z);
    if (distGarage < 9 && this.cash >= 200 && (this.wantedStars > 0 || (this.currentVehicle && this.currentVehicle.hp < this.currentVehicle.maxHp))) {
      this.cash -= 200;
      this.wantedStars = 0;
      this.wantedEvading = false;
      this.wantedEvadeTimer = 0;
      if (this.currentVehicle) {
        this.currentVehicle.hp = this.currentVehicle.maxHp;
        this.resetVehicleDamageVisuals(this.currentVehicle);
        const newCol = CAR_PALETTE[Math.floor(Math.random() * CAR_PALETTE.length)];
        if (this.currentVehicle.type !== 'police') {
          (this.currentVehicle.rig.bodyMesh.material as THREE.MeshPhysicalMaterial).color.setHex(newCol);
          this.currentVehicle.rig.baseColor.setHex(newCol);
        }
      }
      this.audio.playPickup(true);
      this.showToast(getTranslations(this.language).engine.sprayToast, 'mission');
    }
  }

  private getVehicleEntryDist(v: VehicleEntity): { dist: number; maxRange: number; score: number } | null {
    if (this.isWatercraft(v.type)) {
      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      const rightX = Math.cos(v.rotY);
      const rightZ = -Math.sin(v.rotY);
      const dx = this.playerX - v.x;
      const dz = this.playerZ - v.z;
      const localX = dx * rightX + dz * rightZ;
      const localZ = dx * fwdX + dz * fwdZ;
      const cx = THREE.MathUtils.clamp(localX, -v.rig.halfWidth, v.rig.halfWidth);
      const cz = THREE.MathUtils.clamp(localZ, -v.rig.halfLength, v.rig.halfLength);
      const edgeDist = Math.hypot(localX - cx, localZ - cz);
      const maxVert = v.type === 'ship' ? 11.4 : 4.2;
      if (Math.abs(this.playerY - v.y) > maxVert) return null;
      return { dist: edgeDist, maxRange: 4.4, score: edgeDist };
    }
    const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
    const isPlane = v.type === 'jet' || v.type === 'airliner';
    const maxRange = v.type === 'airliner' ? 9.5 : v.type === 'jet' ? 7.8 : 5.0;
    const score = isPlane ? Math.max(0, d - (maxRange - 5.0)) : d;
    return { dist: d, maxRange, score };
  }

  private tryEnterNearestVehicle(): void {
    let best: VehicleEntity | null = null;
    let bestScore = 5.0;
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      const entry = this.getVehicleEntryDist(v);
      if (entry && entry.dist < entry.maxRange && entry.score < bestScore) {
        bestScore = entry.score;
        best = v;
      }
    }
    if (!best) return;

    const isBoat = this.isWatercraft(best.type);
    if (isBoat) {
      this.audio.playSplash(0.5);
    } else {
      this.audio.playDoorSlam();
    }
    this.isSwimming = false;
    this.swimBlend = 0;
    if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
    this.syncPlayerWeaponMesh();
    this.virtualFire = false;
    this.virtualSprint = false;
    this.currentVehicle = best;
    this.standingOnVehicle = null;
    best.moveYaw = best.rotY;
    // Immediately align camera behind vehicle for effortless driving / flying / sailing
    this.cameraTargetYaw = best.rotY + Math.PI;
    if (best.type === 'jet' || best.type === 'airliner') {
      this.cameraTargetPitch = 0.24;
    } else if (isBoat) {
      this.cameraTargetPitch = best.type === 'ship' ? 0.28 : 0.21;
    }
    this.manualLookTimer = 0;
    if (best.rig.headlightCone) best.rig.headlightCone.visible = true;
    this.playerRig.group.visible =
      best.type === 'motorcycle' ||
      best.type === 'speedboat' ||
      best.type === 'yacht' ||
      best.type === 'gulet';
    this.playerRig.group.rotation.order = 'YXZ';

    if (best.hasDriver) {
      best.hasDriver = false;
      best.aiRole = 'none';
      if (best.rig.driverGroup) best.rig.driverGroup.visible = false;
      // Eject fleeing NPC driver or uniformed officer beside vehicle
      const sideX = best.x - Math.cos(best.rotY) * (best.rig.halfWidth + 1.2);
      const sideZ = best.z + Math.sin(best.rotY) * (best.rig.halfWidth + 1.2);
      if (best.type === 'police') {
        const ejectedCop = this.spawnNpc('police', 0x1f355c, sideX, sideZ);
        ejectedCop.policeMode = 'chase';
        ejectedCop.shootCooldown = 0.7;
      } else {
        const ejected = this.spawnNpc('pedestrian', 0xf4a261, sideX, sideZ);
        ejected.fleeTimer = 6;
      }
      this.stats.vehiclesHijacked++;
      if (best.type === 'police') {
        this.addWantedHeat(0, 'Polis Aracı Kaçırıldı!', 48);
      } else {
        this.addWantedHeat(0, 'Araç Gaspı!', 18);
      }
    } else if (best.type === 'police') {
      this.addWantedHeat(0, 'Polis Aracına Girildi!', 32);
    }

    // Check if hijacked mission target car (Mission 2 GT-X or Mission 5 Convoy SUV)
    if (this.mission.active && (this.mission.type === 'hijack' || this.mission.type === 'convoy') && best.id === this.missionVehicleId) {
      best.aiRole = 'none';
      this.missionStage = 2;
      this.mission.stageLabel = 'Aşama 2/2';
      this.mission.objective = 'Polisten sıyrıl (veya Boyahaneye B gir) ve aracı Konyaaltı İskelesine ulaştır!';
      this.missionTargetPos.copy(this.city.spawnPoints.deliveryTargets[0]);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
      this.missionTargetMesh.visible = true;
      const heatTarget = this.mission.type === 'convoy' ? 3 : 2;
      if (this.wantedStars < heatTarget) {
        this.addWantedHeat(heatTarget - this.wantedStars, this.mission.type === 'convoy' ? 'Konvoy Alarmı!' : 'GT-X Alarmı!');
      }
      this.showToast('Araç ele geçirildi! İskele teslimat noktasına sür.', 'mission');
    } else if (
      this.mission.active &&
      this.mission.type === 'romance' &&
      this.missionStage === 1 &&
      !isBoat &&
      best.type !== 'jet' &&
      best.type !== 'airliner' &&
      this.missionCompanionNpc &&
      Math.hypot(best.x - this.missionCompanionNpc.x, best.z - this.missionCompanionNpc.z) < 16
    ) {
      this.advanceRomancePickup();
    } else if (this.mission.active && this.mission.type === 'airport' && this.missionStage === 1 && best.id === this.missionVehicleId) {
      best.aiRole = 'none';
      this.missionStage = 2;
      this.mission.stageLabel = 'Aşama 2/2';
      this.mission.objective = 'Özel jetle kalkış yap, 60m üzerine çık ve açık Akdeniz semalarına (-X) uç!';
      this.missionTargetPos.set(-240, 0.1, 480);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
      this.missionTargetMesh.visible = true;
      if (this.wantedStars < 4) {
        this.addWantedHeat(4 - this.wantedStars, 'VIP Jet Kaçırıldı!');
      }
      this.showToast('4★ Havalimanı Alarmı! Pistten kalk ve Akdeniz açıklarına yüksel!', 'wanted');
    } else if (
      this.mission.active &&
      this.mission.type === 'finale' &&
      this.missionStage === 1 &&
      this.finaleApproach === 'subtle' &&
      best.id === this.missionVehicleId
    ) {
      this.advanceFinaleToSafehouse(best);
    }
    this.emitHud();
  }

  private exitCurrentVehicle(): void {
    const v = this.currentVehicle;
    if (!v) return;
    const isBoat = this.isWatercraft(v.type);
    if (!isBoat) this.audio.playDoorSlam();
    const cosR = Math.cos(v.rotY);
    const sinR = Math.sin(v.rotY);

    if (v.type === 'ship' && this.getGroundHeight(v.x, v.z) < -0.65) {
      // Disembark from the enclosed Cargo Ship bridge onto the open bow forecastle deck
      const deckLocalZ = 14.2;
      this.playerX = v.x + sinR * deckLocalZ;
      this.playerZ = v.z + cosR * deckLocalZ;
      this.playerY = v.y + 3.625;
      this.playerVy = 0;
      this.playerRotY = v.rotY;
      this.standingOnVehicle = v;
      this.isSwimming = false;
      this.swimBlend = 0;
      if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
      this.syncPlayerWeaponMesh();
      this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.group.rotation.set(0, this.playerRotY, 0);
      this.playerRig.leftLeg.rotation.set(0, 0, 0);
      this.playerRig.rightLeg.rotation.set(0, 0, 0);
      this.playerRig.leftArm.rotation.set(0, 0, 0);
      this.playerRig.rightArm.rotation.set(0, 0, 0);
      if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.set(0, 0, 0);
      if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.set(0, 0, 0);
      if (this.playerRig.leftHand) this.playerRig.leftHand.rotation.set(0, 0, 0);
      if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.set(0, 0, 0);
      this.playerRig.headGroup.rotation.set(0, 0, 0);
      this.playerRig.torsoGroup.rotation.set(0, 0, 0);
      this.playerRig.group.visible = true;
      this.playerAnimSpeedBlend = 0;
      this.playerAimBlend = 0;
      this.playerLandTimer = 0;
      this.playerRecoilTimer = 0;
      this.virtualGas = false;
      this.virtualReverse = false;
      this.virtualBrake = false;
      this.virtualSprint = false;
      this.virtualClimb = false;
      this.virtualDive = false;
      if (v.rig.headlightCone) v.rig.headlightCone.visible = false;
      this.currentVehicle = null;
      this.emitHud();
      return;
    }

    const exitDist =
      v.type === 'airliner'
        ? 4.4
        : v.type === 'jet'
          ? 3.2
          : isBoat
            ? v.rig.halfWidth + 1.35
            : v.type === 'motorcycle'
              ? 1.35
              : 2.15;
    const leftX = v.x - cosR * exitDist;
    const leftZ = v.z + sinR * exitDist;
    let spawnX = leftX;
    let spawnZ = leftZ;
    let blockedLeft = false;
    this.resolveCircleWorldCollisionAtHeight(leftX, v.y, leftZ, 0.52, (nx, nz, hit) => {
      if (hit) blockedLeft = true;
      spawnX = nx;
      spawnZ = nz;
    });
    if (blockedLeft) {
      const rightX = v.x + cosR * exitDist;
      const rightZ = v.z - sinR * exitDist;
      this.resolveCircleWorldCollisionAtHeight(rightX, v.y, rightZ, 0.52, (nx, nz) => {
        spawnX = nx;
        spawnZ = nz;
      });
    }
    this.resolveCircleAgainstVehicles(spawnX, v.y + 0.025, spawnZ, 0.52, null, (nx, nz) => {
      spawnX = nx;
      spawnZ = nz;
    });
    this.playerX = spawnX;
    this.playerZ = spawnZ;
    const spawnGround = this.getGroundHeight(spawnX, spawnZ);
    if (isBoat && spawnGround < -0.68) {
      this.isSwimming = true;
      this.swimBlend = 0;
      this.playerY = -0.88;
      this.playerVy = 0;
      if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = false;
      this.syncPlayerWeaponMesh();
      this.audio.playSplash(0.75);
      this.spawnParticles(spawnX, -0.1, spawnZ, 10, 0xcbe8ff, 3.6, 0.4);
    } else {
      this.isSwimming = false;
      this.swimBlend = 0;
      if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
      this.syncPlayerWeaponMesh();
      this.playerY = Math.max(spawnGround + 0.025, v.y + 0.025);
      this.playerVy = 0;
    }
    this.playerRotY = v.rotY;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.set(0, this.playerRotY, 0);
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    this.playerRig.leftArm.rotation.set(0, 0, 0);
    this.playerRig.rightArm.rotation.set(0, 0, 0);
    if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.set(0, 0, 0);
    if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.set(0, 0, 0);
    if (this.playerRig.leftHand) this.playerRig.leftHand.rotation.set(0, 0, 0);
    if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.set(0, 0, 0);
    this.playerRig.headGroup.rotation.set(0, 0, 0);
    this.playerRig.torsoGroup.rotation.set(0, 0, 0);
    this.playerRig.group.visible = true;
    this.playerAnimSpeedBlend = 0;
    this.playerAimBlend = 0;
    this.playerLandTimer = 0;
    this.playerRecoilTimer = 0;
    this.virtualGas = false;
    this.virtualReverse = false;
    this.virtualBrake = false;
    this.virtualSprint = false;
    this.virtualClimb = false;
    this.virtualDive = false;
    if (v.rig.headlightCone) v.rig.headlightCone.visible = false;
    this.currentVehicle = null;
    this.emitHud();
  }

  private updatePlayer(dt: number): void {
    // Camera yaw keyboard rotation fallback (Q / E)
    if (this.held.has('KeyQ')) {
      this.cameraTargetYaw += 2.4 * dt;
      this.manualLookTimer = 1.9;
    }
    if (this.held.has('KeyE')) {
      this.cameraTargetYaw -= 2.4 * dt;
      this.manualLookTimer = 1.9;
    }

    if (this.currentVehicle) return;

    // On-foot movement relative to cameraYaw (keyboard + virtual joystick + DualSense left stick)
    const gp = this.dualsense.state;
    let moveFwd = this.virtualMoveY - gp.ly;
    let moveRight = this.virtualMoveX + gp.lx;
    if (this.held.has('KeyW') || this.held.has('ArrowUp')) moveFwd += 1;
    if (this.held.has('KeyS') || this.held.has('ArrowDown')) moveFwd -= 1;
    if (this.held.has('KeyD') || this.held.has('ArrowRight')) moveRight += 1;
    if (this.held.has('KeyA') || this.held.has('ArrowLeft')) moveRight -= 1;

    const fwdX = -Math.sin(this.cameraYaw);
    const fwdZ = -Math.cos(this.cameraYaw);
    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);

    let dx = fwdX * moveFwd + rightX * moveRight;
    let dz = fwdZ * moveFwd + rightZ * moveRight;
    const len = Math.hypot(dx, dz);
    const analogStrength = Math.min(1, Math.hypot(moveRight, moveFwd));
    const sprinting =
      this.held.has('ShiftLeft') || this.held.has('ShiftRight') || this.virtualSprint || gp.held.has('l3');
    const baseSpeed = this.isSwimming ? (sprinting ? 7.2 : 4.4) : (sprinting ? 10.2 : 6.2);
    const moveSpeed = baseSpeed * (len > 0.01 ? Math.max(0.35, analogStrength) : 1);

    if (len > 0.01) {
      dx /= len;
      dz /= len;
      const curGround = this.getGroundHeight(this.playerX, this.playerZ);
      const nextX = this.playerX + dx * moveSpeed * dt;
      const nextZ = this.playerZ + dz * moveSpeed * dt;
      const nextGround = this.getGroundHeight(nextX, nextZ);
      // Gentle speed moderation on steep mountain climbs without blocking ascent
      const slopeRise = Math.max(0, nextGround - curGround);
      const climbScale = !this.isSwimming && slopeRise > 0.02 ? Math.max(0.62, 1 - slopeRise * 1.4) : 1;

      this.playerX += dx * moveSpeed * climbScale * dt;
      this.playerZ += dz * moveSpeed * climbScale * dt;
      if (this.isSwimming) {
        this.swimPhase += dt * (sprinting ? 9.6 : 6.4);
      } else {
        this.playerWalkPhase += dt * (sprinting ? 15 : 10);
      }
      this.playerMoveSpeed = moveSpeed * climbScale;
    } else {
      if (this.isSwimming) {
        this.swimPhase += dt * 2.2;
      } else {
        this.playerWalkPhase = 0;
        this.lastWalkStepCount = 0;
      }
      this.playerMoveSpeed = 0;
    }

    // Solid building & vehicle OBB collision (runs even when idle so moving cars never pass through Frank)
    this.resolveCircleAgainstVehicles(this.playerX, this.playerY, this.playerZ, 0.52, null, (nx, nz, hit, hitVeh) => {
      this.playerX = nx;
      this.playerZ = nz;
      if (hit && hitVeh && Math.abs(hitVeh.speed) > 6.5) {
        const impactSpd = Math.abs(hitVeh.speed);
        const knockDirX = Math.sin(hitVeh.moveYaw);
        const knockDirZ = Math.cos(hitVeh.moveYaw);
        this.playerX += knockDirX * Math.min(1.4, impactSpd * 0.08);
        this.playerZ += knockDirZ * Math.min(1.4, impactSpd * 0.08);
        if (this.playerHitFlash <= 0) {
          this.damagePlayer(Math.min(26, Math.round(impactSpd * 1.15)));
          this.playerVy = Math.max(this.playerVy, 3.2);
        }
      }
    });
    // Solid Player-vs-NPC separation so Frank cannot walk through pedestrians, security guards, or gangsters
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.dead || n.knockdownTimer > 0 || n.gettingUpTimer > 0) continue;
      if (Math.abs(n.y - this.playerY) > 1.65) continue;
      const dxN = this.playerX - n.x;
      const dzN = this.playerZ - n.z;
      const minSep = 0.84;
      const distSq = dxN * dxN + dzN * dzN;
      if (distSq < minSep * minSep) {
        const dist = Math.sqrt(distSq);
        const nxN = dist > 0.001 ? dxN / dist : 1;
        const nzN = dist > 0.001 ? dzN / dist : 0;
        const push = minSep - dist;
        this.playerX += nxN * push * 0.68;
        this.playerZ += nzN * push * 0.68;
        n.x -= nxN * push * 0.32;
        n.z -= nzN * push * 0.32;
        this.resolveCircleWorldCollisionAtHeight(n.x, n.y, n.z, 0.45, (rnx, rnz) => {
          n.x = rnx;
          n.z = rnz;
        });
      }
    }
    this.resolveCircleWorldCollisionAtHeight(this.playerX, this.playerY, this.playerZ, 0.5, (nx, nz) => {
      this.playerX = nx;
      this.playerZ = nz;
    });

    // Playable world bounds (includes Mediterranean Sea out to x=-460 & Mount Solaris slopes)
    const bounds = this.city.playableBounds;
    this.playerX = THREE.MathUtils.clamp(this.playerX, bounds.minX, bounds.maxX);
    this.playerZ = THREE.MathUtils.clamp(this.playerZ, bounds.minZ, bounds.maxZ);

    // Terrain, pier, vehicle-roof elevation & Mediterranean swimming physics
    const WATER_SURFACE_Y = -0.22;
    const surfaceInfo = this.getGroundHeightWithVehicles(this.playerX, this.playerY, this.playerZ);
    const groundY = surfaceInfo.height + 0.025;
    const inDeepWaterZone = !surfaceInfo.vehicle && surfaceInfo.height < WATER_SURFACE_Y - 0.48;

    if (!this.isSwimming && inDeepWaterZone && this.playerY <= WATER_SURFACE_Y - 0.12) {
      this.isSwimming = true;
      this.standingOnVehicle = null;
      this.reloading = false;
      this.reloadTimer = 0;
      this.aimToggled = false;
      this.virtualAim = false;
      this.isAiming = false;
      this.lastSwimStrokeCount = Math.floor(this.swimPhase / Math.PI);
      if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = false;
      this.syncPlayerWeaponMesh();
      this.audio.playSplash(Math.min(1.2, 0.55 + Math.max(0, -this.playerVy) * 0.08));
      this.spawnParticles(this.playerX, WATER_SURFACE_Y + 0.1, this.playerZ, 12, 0xcbe8ff, 4.2, 0.45);
      this.playerVy *= 0.2;
    } else if (this.isSwimming && !inDeepWaterZone) {
      this.isSwimming = false;
      this.swimBlend = 0;
      this.playerY = Math.max(this.playerY, groundY);
      this.playerVy = 0;
      this.playerRig.group.rotation.x = 0;
      this.playerRig.group.rotation.z = 0;
      if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
      this.syncPlayerWeaponMesh();
    }

    const grounded = !this.isSwimming && this.playerY <= groundY + 0.14;
    this.standingOnVehicle = grounded ? surfaceInfo.vehicle : null;

    if (grounded && len > 0.01) {
      const stepCount = Math.floor(this.playerWalkPhase / Math.PI);
      if (stepCount > this.lastWalkStepCount) {
        this.lastWalkStepCount = stepCount;
        const stepSurface =
          this.playerX < -130 ? 'sand' : groundY > 0.65 && !surfaceInfo.vehicle ? 'mountain' : 'road';
        this.audio.playFootstep(stepSurface, sprinting);
      }
    }

    const jumpTriggered =
      this.justPressed.has('Space') || this.virtualJumpQueued || gp.justPressed.has('cross');

    if (this.isSwimming) {
      if (len > 0.01) {
        const strokeCount = Math.floor(this.swimPhase / Math.PI);
        if (strokeCount > this.lastSwimStrokeCount) {
          this.lastSwimStrokeCount = strokeCount;
          this.audio.playSplash(sprinting ? 0.55 : 0.34);
          this.spawnParticles(
            this.playerX + Math.sin(this.playerRotY) * 0.45,
            WATER_SURFACE_Y + 0.08,
            this.playerZ + Math.cos(this.playerRotY) * 0.45,
            3,
            0xdff5ff,
            2.4,
            0.35,
          );
        }
      }
      if (jumpTriggered) {
        // Climb/vault onto nearby boat deck, pier, marina, rock, or beach when pressing Space in water
        let nearbyBoat: VehicleEntity | null = null;
        let nearBoatDist = 2.8;
        for (const bv of this.vehicles) {
          if (bv.exploded || !this.isWatercraft(bv.type)) continue;
          const bEntry = this.getVehicleEntryDist(bv);
          if (bEntry && bEntry.dist < nearBoatDist) {
            nearBoatDist = bEntry.dist;
            nearbyBoat = bv;
          }
        }
        if (nearbyBoat) {
          this.playerVy = nearbyBoat.type === 'ship' ? 9.8 : 7.8;
          const bToX = nearbyBoat.x - this.playerX;
          const bToZ = nearbyBoat.z - this.playerZ;
          const bLen = Math.hypot(bToX, bToZ) || 1;
          this.playerX += (bToX / bLen) * 1.1;
          this.playerZ += (bToZ / bLen) * 1.1;
        } else {
          this.playerVy = 6.2;
        }
        this.isSwimming = false;
        this.swimBlend = 0;
        this.playerRig.group.rotation.x = 0;
        this.playerRig.group.rotation.z = 0;
        if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = true;
        this.syncPlayerWeaponMesh();
        this.audio.playSplash(0.6);
      } else {
        this.swimBlend = THREE.MathUtils.damp(this.swimBlend, len > 0.01 ? 1 : 0, 7.5, dt);
        const waveBob = Math.sin(this.elapsed * 2.8) * 0.04;
        const targetFloatY = THREE.MathUtils.lerp(WATER_SURFACE_Y - 1.04, WATER_SURFACE_Y - 0.34, this.swimBlend);
        this.playerY = THREE.MathUtils.damp(this.playerY, targetFloatY + waveBob, 7.5, dt);
        this.playerVy = 0;
      }
    } else {
      if (jumpTriggered && grounded) {
        this.playerVy = 8.4;
        this.standingOnVehicle = null;
        this.audio.playJump();
        // Mantle helper: jumping right beside a vehicle nudges Frank upward onto the hood/roof cleanly
        let mantleVeh: VehicleEntity | null = null;
        let mantleDist = 1.65;
        for (const v of this.vehicles) {
          if (v.exploded) continue;
          const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ) - Math.max(v.rig.halfWidth, v.rig.halfLength * 0.65);
          if (d < mantleDist && Math.abs(this.playerY - v.y) < 1.2) {
            mantleDist = d;
            mantleVeh = v;
          }
        }
        if (mantleVeh) {
          this.playerVy = 8.9;
          const toVx = mantleVeh.x - this.playerX;
          const toVz = mantleVeh.z - this.playerZ;
          const toLen = Math.hypot(toVx, toVz) || 1;
          this.playerX += (toVx / toLen) * 0.36;
          this.playerZ += (toVz / toLen) * 0.36;
        }
      }
      this.playerVy -= 20 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= groundY) {
        const fallImpact = -this.playerVy;
        this.playerY = groundY;
        this.playerVy = 0;
        if (fallImpact > 2.6) {
          this.playerLandTimer = 0.24;
          this.playerLandStrength = Math.min(1, (fallImpact - 2.2) / 10);
          this.audio.playLand(this.playerLandStrength);
        }
        if (fallImpact > 13.5) {
          const fallDmg =
            fallImpact >= 21.5 ? this.health + this.armor + 100 : Math.round((fallImpact - 13.5) * 12.5);
          this.spawnParticles(this.playerX, this.playerY + 0.25, this.playerZ, 12, 0xb8a898, 5.5, 0.45);
          this.cameraShake = Math.max(this.cameraShake, Math.min(1.0, (fallImpact - 12) * 0.08));
          this.damagePlayer(fallDmg, true);
        }
      }
    }

    // Reload progression
    if (this.reloading && !this.isSwimming) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.reloadTimer = 0;
        if (this.activeWeapon !== 'unarmed') {
          const spec = WEAPON_SPECS[this.activeWeapon];
          const needed = spec.magSize - this.magAmmo[this.activeWeapon];
          const load = Math.min(needed, this.ammo[this.activeWeapon]);
          this.magAmmo[this.activeWeapon] += load;
          this.ammo[this.activeWeapon] -= load;
        }
      }
    }

    // Shooting / Punching / Knife Slash (disabled while swimming)
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
    const wantsFire =
      !this.isSwimming &&
      (this.leftMouseDown || this.held.has('KeyJ') || this.virtualFire || gp.r2 > 0.25 || gp.held.has('r2'));
    if (wantsFire || (this.isAiming && !this.isSwimming)) {
      this.playerRotY = Math.atan2(fwdX, fwdZ);
    } else if (len > 0.01) {
      const targetRot = Math.atan2(dx, dz);
      this.playerRotY = this.lerpAngle(this.playerRotY, targetRot, 1 - Math.exp((this.isSwimming ? -8 : -14) * dt));
    }
    if (wantsFire && this.fireCooldown <= 0) {
      this.firePlayerWeapon(fwdX, fwdZ);
    }

    // Procedural 3-segment limb, swim crawl, jump/land, 2-handed weapon, recoil, reload, and idle animations
    this.playerLandTimer = Math.max(0, this.playerLandTimer - dt);
    this.playerRecoilTimer = Math.max(0, this.playerRecoilTimer - dt);

    if (this.isSwimming) {
      const sb = this.swimBlend;
      const stroke = this.swimPhase;
      const crawlL = Math.cos(stroke);
      const crawlR = -Math.cos(stroke);
      const kickL = Math.sin(stroke * 2.0);
      const treadScull = Math.sin(this.elapsed * 3.1);

      const treadArmX = -0.55 + treadScull * 0.24;
      const crawlArmLX = -Math.PI * 0.5 - crawlL * 1.15;
      const crawlArmRX = -Math.PI * 0.5 - crawlR * 1.15;

      this.playerRig.torsoGroup.position.y = 0.95;
      this.playerRig.torsoGroup.rotation.set(0, Math.sin(stroke) * 0.16 * sb, Math.sin(stroke) * 0.09 * sb);
      this.playerRig.headGroup.rotation.set(THREE.MathUtils.lerp(-0.08, -0.72, sb), Math.sin(stroke) * -0.1 * sb, 0);

      this.playerRig.leftLeg.rotation.set(
        THREE.MathUtils.lerp(-0.25 + treadScull * 0.22, kickL * 0.42, sb),
        0,
        -0.06,
      );
      this.playerRig.rightLeg.rotation.set(
        THREE.MathUtils.lerp(-0.25 - treadScull * 0.22, -kickL * 0.42, sb),
        0,
        0.06,
      );
      this.playerRig.leftKnee.rotation.x = THREE.MathUtils.lerp(0.65, 0.28 + Math.max(0, -kickL) * 0.35, sb);
      this.playerRig.rightKnee.rotation.x = THREE.MathUtils.lerp(0.65, 0.28 + Math.max(0, kickL) * 0.35, sb);
      if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.x = 0.38 * sb;
      if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.x = 0.38 * sb;

      this.playerRig.leftArm.rotation.set(
        THREE.MathUtils.lerp(treadArmX, crawlArmLX, sb),
        0,
        THREE.MathUtils.lerp(-0.42, -0.26 - Math.max(0, Math.sin(stroke)) * 0.22, sb),
      );
      this.playerRig.rightArm.rotation.set(
        THREE.MathUtils.lerp(treadArmX, crawlArmRX, sb),
        0,
        THREE.MathUtils.lerp(0.42, 0.26 + Math.max(0, -Math.sin(stroke)) * 0.22, sb),
      );
      this.playerRig.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.65, -0.35 - Math.max(0, Math.sin(stroke)) * 0.45, sb);
      this.playerRig.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.65, -0.35 - Math.max(0, -Math.sin(stroke)) * 0.45, sb);
      if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.x = 0;

      if (this.playerHitFlash > 0) {
        this.playerHitFlash -= dt;
        (this.playerRig.torsoMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
          this.playerHitFlash > 0 ? 0xff2222 : 0x000000,
        );
      }

      this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.group.rotation.set(
        THREE.MathUtils.lerp(0.16, 1.22, sb),
        this.playerRotY,
        Math.sin(stroke) * 0.12 * sb,
      );
      return;
    }

    const moving = len > 0.01;
    const isFirearm = this.activeWeapon !== 'unarmed' && this.activeWeapon !== 'knife';
    const twoHanded = this.activeWeapon === 'rifle' || this.activeWeapon === 'shotgun' || this.activeWeapon === 'smg';
    const targetSpeedBlend = moving ? (sprinting ? 1.0 : 0.58) : 0;
    this.playerAnimSpeedBlend = THREE.MathUtils.damp(this.playerAnimSpeedBlend, targetSpeedBlend, 12, dt);

    const targetAimBlend = (wantsFire || this.isAiming) && isFirearm && !this.reloading ? 1 : 0;
    this.playerAimBlend = THREE.MathUtils.damp(this.playerAimBlend, targetAimBlend, 14, dt);

    const heightAboveGround = Math.max(0, this.playerY - groundY);
    const airAlpha = grounded ? 0 : Math.min(1, heightAboveGround * 2.3 + Math.abs(this.playerVy) * 0.06);
    const landAlpha =
      this.playerLandTimer > 0
        ? Math.sin((this.playerLandTimer / 0.24) * Math.PI) * this.playerLandStrength
        : 0;

    const sb = this.playerAnimSpeedBlend;
    const swing = Math.sin(this.playerWalkPhase) * (0.28 + 0.6 * sb) * sb;
    const strideBob = Math.abs(Math.sin(this.playerWalkPhase)) * (0.016 + 0.014 * sb) * sb;
    const idleBreath = Math.sin(this.elapsed * 2.3);
    const idleWeightShift = (1 - sb) * (1 - airAlpha) * (1 - this.playerAimBlend);

    const walkKneeL = Math.max(0, Math.sin(this.playerWalkPhase + 0.85)) * (0.42 + 0.65 * sb) * sb + 0.04;
    const walkKneeR = Math.max(0, -Math.sin(this.playerWalkPhase + 0.85)) * (0.42 + 0.65 * sb) * sb + 0.04;
    const walkAnkleL = -Math.sin(this.playerWalkPhase + 0.35) * 0.36 * sb;
    const walkAnkleR = Math.sin(this.playerWalkPhase + 0.35) * 0.36 * sb;

    // Jump leg tuck & landing knee-absorb compression
    const legL = THREE.MathUtils.lerp(swing, -0.34, airAlpha) - landAlpha * 0.42;
    const legR = THREE.MathUtils.lerp(-swing, 0.24, airAlpha) - landAlpha * 0.36;
    const kneeL = THREE.MathUtils.lerp(walkKneeL, 0.62, airAlpha) + landAlpha * 0.72;
    const kneeR = THREE.MathUtils.lerp(walkKneeR, 0.28, airAlpha) + landAlpha * 0.66;
    const ankleL = THREE.MathUtils.lerp(walkAnkleL, 0.26, airAlpha) - landAlpha * 0.34;
    const ankleR = THREE.MathUtils.lerp(walkAnkleR, 0.22, airAlpha) - landAlpha * 0.32;

    const recDur = this.activeWeapon === 'shotgun' ? 0.18 : this.activeWeapon === 'rifle' ? 0.12 : 0.1;
    const rec = this.playerRecoilTimer > 0 ? Math.sin((this.playerRecoilTimer / recDur) * Math.PI) : 0;
    const recPow = this.activeWeapon === 'shotgun' ? 0.34 : this.activeWeapon === 'rifle' ? 0.18 : this.activeWeapon === 'smg' ? 0.12 : 0.2;
    const hitStagger = this.playerHitFlash > 0 ? Math.min(1, this.playerHitFlash / 0.18) : 0;

    let torsoY = 0.95 + idleBreath * 0.007 + strideBob - landAlpha * 0.14 + airAlpha * 0.03;
    let torsoRx =
      (0.03 + 0.13 * sb) * sb +
      idleBreath * 0.012 * idleWeightShift +
      landAlpha * 0.18 +
      THREE.MathUtils.clamp(-this.playerVy * 0.018, -0.14, 0.16) * airAlpha -
      hitStagger * 0.12;
    let torsoRy = -swing * 0.16 * (1 - this.playerAimBlend) - this.playerAimBlend * 0.18;
    const torsoRz =
      -Math.cos(this.playerWalkPhase) * 0.04 * sb +
      Math.sin(this.elapsed * 1.1) * 0.018 * idleWeightShift;

    let headRx = -this.playerAimBlend * 0.06 + idleBreath * 0.015 * idleWeightShift - hitStagger * 0.08 + landAlpha * 0.08;
    let headRy =
      swing * 0.1 * (1 - this.playerAimBlend) +
      this.playerAimBlend * 0.14 +
      (Math.sin(this.elapsed * 0.78) * 0.09 + Math.sin(this.elapsed * 0.31) * 0.05) * idleWeightShift;
    const headRz = Math.sin(this.elapsed * 0.65) * 0.025 * idleWeightShift;

    // Base walk/idle/jump arm swing
    let lArmX = THREE.MathUtils.lerp(-swing * 0.72 + idleBreath * 0.025, -0.45, airAlpha) - landAlpha * 0.32;
    let lArmZ = -0.34 * airAlpha - landAlpha * 0.14;
    let lElbowX = THREE.MathUtils.lerp(-0.16 - 0.34 * sb, -0.52, airAlpha) - landAlpha * 0.35;

    let rArmX = THREE.MathUtils.lerp(swing * 0.72 - idleBreath * 0.025, -0.24, airAlpha) - landAlpha * 0.32;
    let rArmZ = 0.34 * airAlpha + landAlpha * 0.14;
    let rElbowX = THREE.MathUtils.lerp(-0.16 - 0.34 * sb, -0.46, airAlpha) - landAlpha * 0.35;
    let rHandX = 0;

    if (this.reloading) {
      // 3-phase magazine eject -> fresh mag insertion -> bolt/slide rack
      const rp = 1 - Math.max(0, this.reloadTimer) / Math.max(0.1, this.reloadDuration);
      const insertWave = rp > 0.32 && rp < 0.76 ? Math.sin(((rp - 0.32) / 0.44) * Math.PI) : 0;
      const rackWave = rp >= 0.76 ? Math.sin(((rp - 0.76) / 0.24) * Math.PI) : 0;
      rArmX = -0.88 + rackWave * 0.12;
      rArmZ = -0.18;
      rElbowX = -1.02 - rackWave * 0.18;
      lArmX = -0.62 - insertWave * 0.46 - rackWave * 0.35;
      lArmZ = 0.24 + insertWave * 0.16;
      lElbowX = -0.82 - insertWave * 0.42 - rackWave * 0.35;
      headRx += 0.18 * Math.sin(rp * Math.PI);
    } else if (this.meleeSwingTimer > 0) {
      // Full athletic torso-twist punch / knife slash
      const mp = 1 - this.meleeSwingTimer / 0.22;
      const snap = Math.sin(mp * Math.PI);
      const isKnife = this.activeWeapon === 'knife';
      torsoRy += snap * (isKnife ? 0.56 : 0.48);
      torsoRx += snap * 0.16;
      torsoY -= snap * 0.04;
      rArmX = -Math.PI * (0.4 + snap * 0.24);
      rArmZ = isKnife ? -0.58 + mp * 1.18 : -0.16 + mp * 0.32;
      rElbowX = -0.18 - (1 - snap) * 0.35;
      rHandX = isKnife ? -0.35 + mp * 0.65 : 0;
      lArmX = -0.55;
      lArmZ = -0.12;
      lElbowX = -1.15;
    } else if (this.playerAimBlend > 0.02) {
      // Smoothly blended one-handed pistol brace or two-handed rifle/SMG/shotgun support grip + recoil kick
      const aimRightX = -Math.PI * 0.46 - rec * recPow;
      const aimRightZ = twoHanded ? -0.12 : -0.04;
      const aimRightElbow = -0.14 - rec * recPow * 0.55;
      rArmX = THREE.MathUtils.lerp(rArmX, aimRightX, this.playerAimBlend);
      rArmZ = THREE.MathUtils.lerp(rArmZ, aimRightZ, this.playerAimBlend);
      rElbowX = THREE.MathUtils.lerp(rElbowX, aimRightElbow, this.playerAimBlend);
      rHandX = -rec * recPow * 0.45 * this.playerAimBlend;

      const aimLeftX = (twoHanded ? -1.18 : -1.02) - rec * recPow * 0.65;
      const aimLeftZ = twoHanded ? 0.38 : 0.28;
      const aimLeftElbow = twoHanded ? -0.78 : -0.82;
      lArmX = THREE.MathUtils.lerp(lArmX, aimLeftX, this.playerAimBlend);
      lArmZ = THREE.MathUtils.lerp(lArmZ, aimLeftZ, this.playerAimBlend);
      lElbowX = THREE.MathUtils.lerp(lElbowX, aimLeftElbow, this.playerAimBlend);
      torsoRx -= rec * recPow * 0.22 * this.playerAimBlend;
    }

    this.playerRig.torsoGroup.position.y = torsoY;
    this.playerRig.torsoGroup.rotation.set(torsoRx, torsoRy, torsoRz);
    this.playerRig.headGroup.rotation.set(headRx, headRy, headRz);

    this.playerRig.leftLeg.rotation.x = legL;
    this.playerRig.rightLeg.rotation.x = legR;
    this.playerRig.leftKnee.rotation.x = kneeL;
    this.playerRig.rightKnee.rotation.x = kneeR;
    if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.x = ankleL;
    if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.x = ankleR;

    this.playerRig.leftArm.rotation.set(lArmX, 0, lArmZ);
    this.playerRig.leftElbow.rotation.x = lElbowX;
    this.playerRig.rightArm.rotation.set(rArmX, 0, rArmZ);
    this.playerRig.rightElbow.rotation.x = rElbowX;
    if (this.playerRig.rightHand) this.playerRig.rightHand.rotation.x = rHandX;

    if (this.playerHitFlash > 0) {
      this.playerHitFlash -= dt;
      (this.playerRig.torsoMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
        this.playerHitFlash > 0 ? 0xff2222 : 0x000000,
      );
    }

    if (this.playerRig.eyelids) {
      const tCycle = this.elapsed % 3.9;
      let blink = 0;
      if (tCycle < 0.14) {
        blink = Math.sin((tCycle / 0.14) * Math.PI);
      } else if (this.elapsed % 11.7 < 0.36 && tCycle >= 0.21 && tCycle < 0.34) {
        blink = Math.sin(((tCycle - 0.21) / 0.13) * Math.PI);
      }
      const lidRotX = blink * 0.42;
      for (let i = 0; i < this.playerRig.eyelids.length; i++) {
        this.playerRig.eyelids[i].rotation.x = lidRotX;
      }
    }

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.set(0, this.playerRotY, 0);
  }

  private firePlayerWeapon(fwdX: number, fwdZ: number): void {
    const w = this.activeWeapon;
    const spec = WEAPON_SPECS[w];

    // Unarmed punch (knocks surviving NPCs down!) & Combat Knife slash
    if (w === 'unarmed' || w === 'knife') {
      const isKnife = w === 'knife';
      this.fireCooldown = 1 / spec.fireRate;
      this.meleeSwingTimer = 0.22;
      if (isKnife) {
        this.audio.playKnifeSlash();
      } else {
        this.audio.playPunch();
      }
      this.cameraShake = Math.max(this.cameraShake, isKnife ? 0.1 : 0.08);
      this.triggerHaptic(isKnife ? 0.25 : 0.2, isKnife ? 0.18 : 0.14, 70);

      const hitX = this.playerX + Math.sin(this.playerRotY) * 1.45;
      const hitZ = this.playerZ + Math.cos(this.playerRotY) * 1.45;
      let hit = false;
      for (const n of this.npcs) {
        if (n.dead) continue;
        if (Math.hypot(n.x - hitX, n.z - hitZ) < 1.8) {
          this.damageNpc(
            n,
            spec.damage,
            Math.sin(this.playerRotY),
            Math.cos(this.playerRotY),
            !isKnife,
          );
          this.spawnParticles(n.x, n.y + 1.1, n.z, isKnife ? 8 : 5, 0xef476f, isKnife ? 5 : 4, 0.3);
          this.triggerHaptic(0.55, 0.45, 95);
          hit = true;
          break;
        }
      }
      this.alertPedestriansToDanger(this.playerX, this.playerZ, hit ? 15 : 10, 4.5, 0.45, 0.14);
      if (!hit) {
        for (const v of this.vehicles) {
          if (v.exploded) continue;
          if (Math.hypot(v.x - hitX, v.z - hitZ) < 2.6) {
            this.damageVehicle(v, isKnife ? 22 : 14, true);
            this.spawnParticles(hitX, this.playerY + 1.0, hitZ, 4, 0xffd166, 3, 0.22);
            break;
          }
        }
      }
      return;
    }

    if (this.reloading) return;

    if (this.magAmmo[w] <= 0) {
      if (this.ammo[w] > 0) {
        this.reloadWeapon();
      } else {
        this.fireCooldown = 0.35;
        this.audio.playEmptyClick();
        this.showToast(getTranslations(this.language).engine.outOfAmmoToast, 'wanted');
      }
      return;
    }

    this.magAmmo[w]--;
    this.fireCooldown = 1 / spec.fireRate;
    this.playerRecoilTimer = w === 'shotgun' ? 0.18 : w === 'rifle' ? 0.12 : 0.1;
    this.audio.playGunshot(w);
    this.cameraShake = Math.max(this.cameraShake, w === 'shotgun' ? 0.32 : w === 'rifle' ? 0.14 : 0.11);
    if (w === 'shotgun') {
      this.triggerHaptic(0.85, 0.78, 150);
    } else if (w === 'rifle') {
      this.triggerHaptic(0.48, 0.38, 85);
    } else if (w === 'smg') {
      this.triggerHaptic(0.28, 0.2, 55);
    } else {
      this.triggerHaptic(0.4, 0.3, 80);
    }

    const originX = this.playerX + Math.sin(this.playerRotY) * 0.72;
    const originY = this.playerY + 1.38;
    const originZ = this.playerZ + Math.cos(this.playerRotY) * 0.72;

    this.muzzleLight.position.set(originX, originY, originZ);
    this.muzzleLight.intensity = 6.5;

    // Holding, aiming, or firing warning shots alone never summons police; nearby pedestrians still panic & flee
    this.alertPedestriansToDanger(this.playerX, this.playerZ, 30, 6.5, 0.68, 0.22);
    this.alertTrafficToDanger(this.playerX, this.playerZ, 28);

    // Compute exact 3D camera-center target point so bullets land directly at the crosshair
    this.camera.getWorldPosition(_camWorldPos);
    this.camera.getWorldDirection(_aimDir);
    let camHitDist = spec.range + 12;
    for (const c of this.city.colliders) {
      const t = this.rayIntersectAABB2D(
        _camWorldPos.x,
        _camWorldPos.z,
        _aimDir.x,
        _aimDir.z,
        c.minX,
        c.maxX,
        c.minZ,
        c.maxZ,
        camHitDist,
      );
      if (t !== null && t > 2.5 && t < camHitDist && _camWorldPos.y + _aimDir.y * t < c.height + 1) {
        camHitDist = t;
      }
    }
    for (const n of this.npcs) {
      if (n.dead) continue;
      const t = this.rayIntersectSphere(
        _camWorldPos.x,
        _camWorldPos.y,
        _camWorldPos.z,
        _aimDir.x,
        _aimDir.y,
        _aimDir.z,
        n.x,
        n.y + 1.0,
        n.z,
        0.78,
      );
      if (t !== null && t > 2.2 && t < camHitDist) {
        camHitDist = t;
      }
    }
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      const hit = this.raycastVehicleMeshes(
        _camWorldPos.x,
        _camWorldPos.y,
        _camWorldPos.z,
        _aimDir.x,
        _aimDir.y,
        _aimDir.z,
        v,
        camHitDist,
      );
      if (hit && hit.distance > 2.5 && hit.distance < camHitDist) {
        camHitDist = hit.distance;
      }
    }
    if (_aimDir.y < -0.02) {
      const groundT = (0.12 - _camWorldPos.y) / _aimDir.y;
      if (groundT > 2.5 && groundT < camHitDist) camHitDist = groundT;
    }

    const aimPointX = _camWorldPos.x + _aimDir.x * camHitDist;
    const aimPointY = _camWorldPos.y + _aimDir.y * camHitDist;
    const aimPointZ = _camWorldPos.z + _aimDir.z * camHitDist;

    let baseDx = aimPointX - originX;
    let baseDy = aimPointY - originY;
    let baseDz = aimPointZ - originZ;
    const baseLen = Math.hypot(baseDx, baseDy, baseDz);
    if (baseLen > 0.2) {
      baseDx /= baseLen;
      baseDy /= baseLen;
      baseDz /= baseLen;
    } else {
      baseDx = fwdX;
      baseDy = 0;
      baseDz = fwdZ;
    }

    const effectiveSpread = spec.spread * (this.isAiming ? 0.32 : 1.0);
    for (let p = 0; p < spec.pellets; p++) {
      const spreadYaw = (Math.random() - 0.5) * effectiveSpread;
      const spreadPitch = (Math.random() - 0.5) * effectiveSpread * 0.55;
      const cosS = Math.cos(spreadYaw);
      const sinS = Math.sin(spreadYaw);
      const dirX = baseDx * cosS - baseDz * sinS;
      const dirZ = baseDx * sinS + baseDz * cosS;
      const dirY = baseDy + spreadPitch;

      this.castBullet(originX, originY, originZ, dirX, dirY, dirZ, spec.range, spec.damage, spec.color, true);
    }

    if (this.magAmmo[w] === 0 && this.ammo[w] > 0) {
      this.reloadWeapon();
    }
  }

  private castBullet(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    range: number,
    damage: number,
    colorHex: number,
    fromPlayer: boolean,
  ): void {
    const dLen = Math.hypot(dx, dy, dz) || 1;
    const ndx = dx / dLen;
    const ndy = dy / dLen;
    const ndz = dz / dLen;

    let bestT = range;
    let hitKind: 'none' | 'npc' | 'vehicle' | 'building' | 'player' | 'remote' = 'none';
    let hitNpc: NpcEntity | null = null;
    let hitVeh: VehicleEntity | null = null;
    let hitVehIntersect: THREE.Intersection | null = null;
    let hitRemote: RemotePlayerEntity | null = null;

    // Step along ray against colliders / actors (fast & zero-allocation)
    // 1. Check buildings
    for (const c of this.city.colliders) {
      const t = this.rayIntersectAABB2D(ox, oz, ndx, ndz, c.minX, c.maxX, c.minZ, c.maxZ, bestT);
      if (t !== null && t < bestT && oy + ndy * t < c.height + 1) {
        bestT = t;
        hitKind = 'building';
      }
    }

    // 2. Check NPCs & Online Remote Players
    if (fromPlayer) {
      for (const n of this.npcs) {
        if (n.dead) continue;
        const t = this.rayIntersectSphere(ox, oy, oz, ndx, ndy, ndz, n.x, n.y + 1.0, n.z, 0.72);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'npc';
          hitNpc = n;
        }
      }
      if (this.onlineStatus === 'connected') {
        for (const rp of this.remotePlayers.values()) {
          const r = rp.inVehicle ? 1.9 : 0.78;
          const t = this.rayIntersectSphere(ox, oy, oz, ndx, ndy, ndz, rp.x, rp.y + 1.0, rp.z, r);
          if (t !== null && t < bestT) {
            bestT = t;
            hitKind = 'remote';
            hitRemote = rp;
            hitNpc = null;
          }
        }
      }
    } else if (!this.currentVehicle) {
      // Enemy bullet vs Player on foot
      const t = this.rayIntersectSphere(ox, oy, oz, ndx, ndy, ndz, this.playerX, this.playerY + 1.0, this.playerZ, 0.7);
      if (t !== null && t < bestT) {
        bestT = t;
        hitKind = 'player';
      }
    }

    // 3. Check Vehicles (broadphase sphere -> exact 3D body/glass mesh raycast)
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      if (fromPlayer && v === this.currentVehicle) continue;
      const hit = this.raycastVehicleMeshes(ox, oy, oz, ndx, ndy, ndz, v, bestT);
      if (hit && hit.distance < bestT) {
        bestT = hit.distance;
        hitKind = 'vehicle';
        hitVeh = v;
        hitVehIntersect = hit;
        hitNpc = null;
        hitRemote = null;
      }
    }

    // 4. Check Mountain Terrain slopes outside flat city grid
    for (let t = 2; t < bestT; t += 2.5) {
      const rx = ox + ndx * t;
      const rz = oz + ndz * t;
      if (Math.abs(rx) > 144 || Math.abs(rz) > 144) {
        const gh = this.getGroundHeight(rx, rz);
        if (oy + ndy * t <= gh) {
          bestT = t;
          hitKind = 'building';
          hitNpc = null;
          hitVeh = null;
          hitVehIntersect = null;
          hitRemote = null;
          break;
        }
      }
    }

    const hx = ox + ndx * bestT;
    const hy = oy + ndy * bestT;
    const hz = oz + ndz * bestT;

    this.spawnTracer(ox, oy, oz, hx, hy, hz, colorHex);
    if (fromPlayer && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'shot',
          ox,
          oy,
          oz,
          hx,
          hy,
          hz,
          color: colorHex,
          weapon: this.activeWeapon,
        }),
      );
    }

    if (hitKind === 'building') {
      this.spawnParticles(hx, hy, hz, 4, 0xffd166, 4, 0.25);
    } else if (hitKind === 'npc' && hitNpc) {
      this.damageNpc(hitNpc, damage, ndx, ndz);
      this.spawnParticles(hx, hy, hz, 6, 0xef476f, 5, 0.32);
    } else if (hitKind === 'remote' && hitRemote) {
      this.spawnParticles(hx, hy, hz, 6, 0xef476f, 5, 0.32);
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'hit', targetId: hitRemote.id, damage: Math.round(damage * 0.75) }));
      }
    } else if (hitKind === 'vehicle' && hitVeh) {
      if (hitVehIntersect) {
        this.addVehicleBulletMark(hitVeh, hitVehIntersect, ndx, ndy, ndz, damage);
      }
      if (!fromPlayer && hitVeh === this.currentVehicle) {
        this.damagePlayer(damage * 0.28);
      }
      this.damageVehicle(hitVeh, damage * 0.85, fromPlayer);
      this.spawnParticles(hx, hy, hz, 5, 0xffbe0b, 6, 0.3);
    } else if (hitKind === 'player') {
      this.damagePlayer(damage);
      this.spawnParticles(hx, hy, hz, 4, 0xef476f, 4, 0.25);
    }
  }

  private raycastVehicleMeshes(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    v: VehicleEntity,
    maxDist: number,
  ): THREE.Intersection | null {
    // Fast broadphase check encompassing full vehicle length + corners (handles point-blank inside sphere)
    const broadRad = Math.max(3.1, v.rig.halfLength + 1.8);
    const broadCenterY = v.type === 'ship' ? v.y + 4.5 : v.y + 0.95;
    const rx = ox - v.x;
    const ry = oy - broadCenterY;
    const rz = oz - v.z;
    if (rx * rx + ry * ry + rz * rz > broadRad * broadRad) {
      const broad = this.rayIntersectSphere(ox, oy, oz, dx, dy, dz, v.x, broadCenterY, v.z, broadRad);
      if (broad === null || broad > maxDist) return null;
    }

    v.rig.group.updateMatrixWorld(true);
    _rayOrigin.set(ox, oy, oz);
    _rayDir.set(dx, dy, dz).normalize();
    _bulletRaycaster.set(_rayOrigin, _rayDir);
    _bulletRaycaster.near = 0.05;
    _bulletRaycaster.far = maxDist;
    const hits = _bulletRaycaster.intersectObjects(v.rig.hitMeshes, false);
    return hits.length > 0 ? hits[0] : null;
  }

  private addVehicleBulletMark(
    v: VehicleEntity,
    hit: THREE.Intersection,
    rayDx: number,
    rayDy: number,
    rayDz: number,
    damage: number,
  ): void {
    const isGlass = hit.object === v.rig.glassMesh;
    v.rig.group.worldToLocal(_hitLocalPos.copy(hit.point));

    if (hit.face) {
      _hitWorldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
    } else {
      _hitWorldNormal.set(hit.point.x - v.x, hit.point.y - (v.y + 0.75), hit.point.z - v.z).normalize();
    }
    if (_hitWorldNormal.x * rayDx + _hitWorldNormal.y * rayDy + _hitWorldNormal.z * rayDz > 0) {
      _hitWorldNormal.negate();
    }

    v.rig.group.getWorldQuaternion(_quatInv).invert();
    _hitLocalNormal.copy(_hitWorldNormal).applyQuaternion(_quatInv).normalize();
    _hitLocalPos.addScaledVector(_hitLocalNormal, 0.013);

    const mat = isGlass ? this.bulletGlassMat : this.bulletMetalMat;
    const maxMarks = 28;
    let decal: THREE.Mesh;
    if (v.bulletMarks.length < maxMarks) {
      decal = new THREE.Mesh(this.bulletHoleGeo, mat);
      decal.renderOrder = 2;
      v.bulletMarks.push(decal);
      v.rig.group.add(decal);
    } else {
      decal = v.bulletMarks[v.bulletMarkCursor % maxMarks];
      v.bulletMarkCursor = (v.bulletMarkCursor + 1) % maxMarks;
      if (decal.material !== mat) {
        decal.material = mat;
      }
      decal.visible = true;
    }

    _decalQuat.setFromUnitVectors(_zAxis, _hitLocalNormal);
    decal.position.copy(_hitLocalPos);
    decal.quaternion.copy(_decalQuat);
    decal.rotateZ(Math.random() * Math.PI * 2);
    const sizeScale = (isGlass ? 1.18 : 0.96) * (0.85 + Math.random() * 0.34) * (damage >= 32 ? 1.08 : 0.94);
    decal.scale.setScalar(sizeScale);
  }

  private damageNpc(npc: NpcEntity, dmg: number, kx: number, kz: number, knockdown = false): void {
    if (npc.isMissionAlly) return;
    npc.hp -= dmg;
    npc.hitFlash = 0.14;
    const pushScale = knockdown ? 0.95 : 0.45;
    npc.x += kx * pushScale;
    npc.z += kz * pushScale;
    this.resolveCircleWorldCollisionAtHeight(npc.x, npc.y, npc.z, 0.45, (nx, nz) => {
      npc.x = nx;
      npc.z = nz;
    });
    npc.y = this.getGroundHeight(npc.x, npc.z) + 0.025;

    if (npc.role === 'pedestrian') {
      npc.dangerX = this.playerX;
      npc.dangerZ = this.playerZ;
      npc.cowerTimer = 0;
      npc.pedReaction = 'flee';
      npc.fleeTimer = 8;
      this.addWantedHeat(0, 'Sivile Saldırı!', 10);
    } else if (npc.role === 'police') {
      this.addWantedHeat(0, 'Polise Ateş Açıldı!', 32);
    }
    this.alertPedestriansToDanger(npc.x, npc.z, 18, 6.0, 0.6, 0.2);

    if (npc.hp <= 0 && !npc.dead) {
      const wasKnockedDown = npc.knockdownTimer > 0 || npc.gettingUpTimer > 0;
      npc.dead = true;
      npc.knockdownTimer = 0;
      npc.gettingUpTimer = 0;
      npc.deadTimer = 3.5;
      npc.rig.group.rotation.x = wasKnockedDown ? -Math.PI / 2 : Math.PI / 2;
      npc.rig.group.position.set(npc.x, npc.y + 0.2, npc.z);
      this.spawnPickup('cash', npc.x, npc.z, npc.role === 'gang' ? 95 : 45);
      if (npc.role === 'gang' || npc.role === 'police') {
        this.spawnPickup('ammo', npc.x + 0.9, npc.z + 0.5, 24);
      }
      if (npc.role === 'pedestrian') {
        this.addWantedHeat(0, 'Sivil İhbarı!', 18);
      } else if (npc.role === 'police' && this.wantedStars < 2) {
        this.addWantedHeat(0, 'Memur Etkisiz Hale Getirildi!', 65);
      }
      if (npc.role === 'gang' && this.mission.active && this.mission.type === 'gang') {
        this.missionGangLeft = Math.max(0, this.missionGangLeft - 1);
        this.mission.progressText = `Kalan Hedef: ${this.missionGangLeft}`;
        if (this.missionGangLeft === 0 && this.missionStage === 1) {
          this.missionStage = 2;
          this.mission.stageLabel = 'Aşama 2/2';
          this.mission.progressText = 'Güvenli Eve Ulaş';
          const safehouse = new THREE.Vector3(90, 0.1, -120);
          this.missionTargetPos.copy(safehouse);
          this.missionTargetMesh.position.copy(safehouse);
          this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
          this.missionTargetMesh.visible = true;
          this.mission.objective = 'Bölge temizlendi! Polis geliyor — Güvenli Ev noktasına (Turkuaz) kaç!';
          this.addWantedHeat(Math.max(0, 2 - this.wantedStars), 'Çete Çatışması Bildirildi!');
          this.showToast('Çete dağıtıldı! Güvenli Eve kaç!', 'mission');
        }
      } else if (npc.role === 'gang' && this.mission.active && this.mission.type === 'finale') {
        this.missionGangLeft = Math.max(0, this.missionGangLeft - 1);
        if (this.missionStage === 1) {
          if (this.finaleApproach === 'subtle') {
            if (this.missionGangLeft === 0) {
              const goldVeh = this.vehicles.find((v) => v.id === this.missionVehicleId && !v.exploded);
              if (goldVeh) {
                this.mission.progressText = 'Altın SUV\'a Bin';
                this.mission.objective = 'Liman gözcüleri susturuldu! Şimdi zırhlı Altın SUV\'a (Turkuaz) binip kaç!';
              } else {
                this.advanceFinaleToSafehouse(null);
              }
            } else {
              this.mission.progressText = `Altın SUV'a Bin · Gözcü: ${this.missionGangLeft}`;
            }
          } else {
            this.mission.progressText = `Kalan Hedef: ${this.missionGangLeft}`;
            if (this.missionGangLeft === 0) {
              this.advanceFinaleToSafehouse(null);
            }
          }
        } else if (this.missionStage === 4) {
          this.mission.progressText = `Kalan Hedef: ${this.missionGangLeft}`;
          if (this.missionGangLeft === 0) {
            this.triggerFinaleEndingCutscene();
          }
        }
      }
    } else if (knockdown && !npc.dead) {
      npc.knockdownTimer = 2.6;
      npc.gettingUpTimer = 0;
      npc.panicTimer = 0;
    }
  }

  private damageVehicle(v: VehicleEntity, dmg: number, byPlayer: boolean): void {
    if (v.exploded) return;
    v.hp -= dmg;
    v.hitFlash = 0.12;
    if (v.hp <= 0) {
      this.explodeVehicle(v, byPlayer);
    }
  }

  private resetVehicleDamageVisuals(v: VehicleEntity): void {
    v.zoneDamage.front = 0;
    v.zoneDamage.rear = 0;
    v.zoneDamage.left = 0;
    v.zoneDamage.right = 0;

    if (v.rig.damageZones) {
      const zones: VehicleDamageZone[] = ['front', 'rear', 'left', 'right'];
      for (const z of zones) {
        for (const part of v.rig.damageZones[z]) {
          part.obj.position.copy(part.basePos);
          part.obj.rotation.copy(part.baseRot);
          part.obj.scale.copy(part.baseScale);
        }
      }
    }

    if (v.rig.headlights) {
      for (const hl of v.rig.headlights) {
        (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = 3.1;
      }
    }
    for (const bl of v.rig.brakeLights) {
      (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.85;
    }

    if (v.rig.frontSteerPivots.length >= 2) {
      v.rig.frontSteerPivots[0].rotation.z = 0;
      v.rig.frontSteerPivots[1].rotation.z = 0;
    }
    if (v.rig.wheels[2]?.parent) v.rig.wheels[2].parent.rotation.z = 0;
    if (v.rig.wheels[3]?.parent) v.rig.wheels[3].parent.rotation.z = 0;

    if (v.rig.baseBodyPositions) {
      const posAttr = v.rig.bodyMesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (posAttr && posAttr.array.length === v.rig.baseBodyPositions.length) {
        (posAttr.array as Float32Array).set(v.rig.baseBodyPositions);
        posAttr.needsUpdate = true;
        v.rig.bodyMesh.geometry.computeVertexNormals();
      }
    }
  }

  private updateVehicleDamageVisuals(v: VehicleEntity): void {
    const zd = v.zoneDamage;
    const zones = v.rig.damageZones;
    if (zones) {
      // Front parts deform inward (-Z), sag (-Y), and skew with heavy crash
      const f = zd.front;
      for (let i = 0; i < zones.front.length; i++) {
        const p = zones.front[i];
        p.obj.position.copy(p.basePos);
        p.obj.rotation.copy(p.baseRot);
        p.obj.scale.copy(p.baseScale);
        if (f <= 0.01) continue;
        const skew = (i % 2 === 0 ? 1 : -1) * f;
        if (p.kind === 'bumper') {
          p.obj.position.z -= f * 0.19;
          p.obj.position.y -= f * 0.09;
          p.obj.rotation.z += skew * 0.14;
          p.obj.rotation.x += f * 0.12;
          p.obj.scale.z *= 1 - f * 0.18;
        } else if (p.kind === 'hood') {
          p.obj.position.z -= f * 0.08;
          p.obj.position.y += f * 0.085;
          p.obj.rotation.x -= f * 0.24;
          p.obj.rotation.z += skew * 0.05;
        } else if (p.kind === 'light') {
          p.obj.position.z -= f * 0.09;
          p.obj.rotation.z += (p.basePos.x >= 0 ? -1 : 1) * f * 0.16;
        } else {
          p.obj.position.z -= f * 0.12;
          p.obj.position.y -= f * 0.045;
          p.obj.rotation.z += skew * 0.09;
        }
      }

      // Rear parts push forward (+Z), sag (-Y), and buckle upward for spoilers/trunk
      const r = zd.rear;
      for (let i = 0; i < zones.rear.length; i++) {
        const p = zones.rear[i];
        p.obj.position.copy(p.basePos);
        p.obj.rotation.copy(p.baseRot);
        p.obj.scale.copy(p.baseScale);
        if (r <= 0.01) continue;
        const skew = (i % 2 === 0 ? -1 : 1) * r;
        if (p.kind === 'bumper') {
          p.obj.position.z += r * 0.19;
          p.obj.position.y -= r * 0.085;
          p.obj.rotation.z += skew * 0.15;
          p.obj.rotation.x -= r * 0.11;
          p.obj.scale.z *= 1 - r * 0.16;
        } else if (p.kind === 'wing' || p.kind === 'trunk') {
          p.obj.position.z += r * 0.08;
          p.obj.position.y += r * 0.06;
          p.obj.rotation.x += r * 0.22;
          p.obj.rotation.z += skew * 0.11;
        } else {
          p.obj.position.z += r * 0.1;
          p.obj.position.y -= r * 0.04;
          p.obj.rotation.z += skew * 0.1;
        }
      }

      // Left (+X) and Right (-X) parts cave inward toward X=0 & droop
      (['left', 'right'] as const).forEach((side) => {
        const d = zd[side];
        const list = zones[side];
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          p.obj.position.copy(p.basePos);
          p.obj.rotation.copy(p.baseRot);
          p.obj.scale.copy(p.baseScale);
          if (d <= 0.01) continue;
          const inward = p.basePos.x >= 0 ? -1 : 1;
          if (p.kind === 'mirror') {
            p.obj.position.x += inward * d * 0.08;
            p.obj.position.y -= d * 0.09;
            p.obj.rotation.y += inward * d * 0.45;
            p.obj.rotation.z += inward * d * 0.4;
          } else {
            p.obj.position.x += inward * d * 0.12;
            p.obj.position.y -= d * 0.035;
            p.obj.rotation.z += inward * d * 0.12;
          }
        }
      });
    }

    // Wheel camber misalignment on heavily impacted sides
    if (v.rig.frontSteerPivots.length >= 2) {
      // [0] is x < 0 (right), [1] is x > 0 (left)
      v.rig.frontSteerPivots[0].rotation.z = -(zd.right * 0.16 + zd.front * 0.04);
      v.rig.frontSteerPivots[1].rotation.z = zd.left * 0.16 + zd.front * 0.04;
    }
    if (v.rig.wheels[2]?.parent) {
      v.rig.wheels[2].parent.rotation.z = -(zd.right * 0.14 + zd.rear * 0.04);
    }
    if (v.rig.wheels[3]?.parent) {
      v.rig.wheels[3].parent.rotation.z = zd.left * 0.14 + zd.rear * 0.04;
    }

    // Dim/shatter front headlights & rear taillights proportionally
    if (v.rig.headlights && v.rig.headlights.length > 0) {
      const f = zd.front;
      for (let i = 0; i < v.rig.headlights.length; i++) {
        const hl = v.rig.headlights[i];
        const sideFactor = hl.position.x > 0 ? zd.left * 0.35 : zd.right * 0.35;
        const dmgVal = Math.min(1, f + sideFactor);
        const mat = hl.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = dmgVal > 0.72 ? 0.12 : THREE.MathUtils.lerp(3.1, 0.75, dmgVal);
      }
    }
    if (v.rig.brakeLights.length > 0) {
      const r = zd.rear;
      for (let i = 0; i < v.rig.brakeLights.length; i++) {
        const bl = v.rig.brakeLights[i];
        const sideFactor = bl.position.x > 0 ? zd.left * 0.35 : zd.right * 0.35;
        const dmgVal = Math.min(1, r + sideFactor);
        const mat = bl.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = dmgVal > 0.74 ? 0.08 : THREE.MathUtils.lerp(0.9, 0.25, dmgVal);
      }
    }

    // Procedural sheet-metal vertex crumpling on primary car chassis from rest snapshot
    if (v.rig.baseBodyPositions) {
      const posAttr = v.rig.bodyMesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (posAttr && posAttr.array.length === v.rig.baseBodyPositions.length) {
        const arr = posAttr.array as Float32Array;
        const base = v.rig.baseBodyPositions;
        const hw = Math.max(0.5, v.rig.halfWidth);
        const hl = Math.max(1.2, v.rig.halfLength);
        for (let idx = 0; idx < base.length; idx += 3) {
          const bx = base[idx];
          const by = base[idx + 1];
          const bz = base[idx + 2];

          let dx = 0;
          let dy = 0;
          let dz = 0;

          if (zd.front > 0.02 && bz > 0.55) {
            const w = THREE.MathUtils.smoothstep(bz, 0.55, hl);
            const ripple = Math.sin(bx * 6.5 + bz * 4.2) * 0.045;
            dz -= zd.front * w * 0.22;
            dy += zd.front * w * (by > 0.55 ? 0.075 : -0.04) + zd.front * w * ripple;
            dx -= Math.sign(bx) * zd.front * w * 0.045;
          }
          if (zd.rear > 0.02 && bz < -0.55) {
            const w = THREE.MathUtils.smoothstep(-bz, 0.55, hl);
            const ripple = Math.cos(bx * 6.0 - bz * 4.5) * 0.045;
            dz += zd.rear * w * 0.22;
            dy += zd.rear * w * (by > 0.55 ? 0.065 : -0.04) + zd.rear * w * ripple;
            dx -= Math.sign(bx) * zd.rear * w * 0.045;
          }
          if (zd.left > 0.02 && bx > 0.28) {
            const w = THREE.MathUtils.smoothstep(bx, 0.28, hw);
            const ripple = Math.sin(bz * 4.8 + by * 7.2) * 0.035;
            dx -= zd.left * w * 0.16;
            dy -= zd.left * w * (0.025 + ripple * 0.4);
          }
          if (zd.right > 0.02 && bx < -0.28) {
            const w = THREE.MathUtils.smoothstep(-bx, 0.28, hw);
            const ripple = Math.cos(bz * 4.8 + by * 7.2) * 0.035;
            dx += zd.right * w * 0.16;
            dy -= zd.right * w * (0.025 + ripple * 0.4);
          }

          arr[idx] = bx + dx;
          arr[idx + 1] = by + dy;
          arr[idx + 2] = bz + dz;
        }
        posAttr.needsUpdate = true;
        v.rig.bodyMesh.geometry.computeVertexNormals();
      }
    }
  }

  private applyVehicleDirectionalDamage(
    v: VehicleEntity,
    impactDirWorldX: number,
    impactDirWorldZ: number,
    impactSpeed: number,
    byPlayer: boolean,
  ): void {
    if (v.exploded || impactSpeed < 7.0 || (v.crashDamageCooldown ?? 0) > 0) return;
    v.crashDamageCooldown = 0.2;

    const dirLen = Math.hypot(impactDirWorldX, impactDirWorldZ) || 1;
    const dx = impactDirWorldX / dirLen;
    const dz = impactDirWorldZ / dirLen;

    const sinR = Math.sin(v.rotY);
    const cosR = Math.cos(v.rotY);
    // Vehicle local axes: +Z is forward, +X is left (cosR, -sinR)
    const localZ = dx * sinR + dz * cosR;
    const localX = dx * cosR - dz * sinR;

    const absZRatio = Math.abs(localZ);
    const absXRatio = Math.abs(localX);
    let primaryZone: VehicleDamageZone;
    if (absZRatio >= absXRatio * 0.85) {
      primaryZone = localZ >= 0 ? 'front' : 'rear';
    } else {
      primaryZone = localX >= 0 ? 'left' : 'right';
    }

    const severity = THREE.MathUtils.clamp((impactSpeed - 6.5) / 28, 0.06, 1.0);
    const zoneGain = severity * (primaryZone === 'front' || primaryZone === 'rear' ? 0.36 : 0.3);
    v.zoneDamage[primaryZone] = Math.min(1, v.zoneDamage[primaryZone] + zoneGain);

    // Oblique corner impacts also crease the adjacent fender/side zone slightly
    if (absXRatio > 0.32 && absZRatio > 0.32) {
      const secondaryZone: VehicleDamageZone =
        primaryZone === 'front' || primaryZone === 'rear'
          ? localX >= 0
            ? 'left'
            : 'right'
          : localZ >= 0
            ? 'front'
            : 'rear';
      v.zoneDamage[secondaryZone] = Math.min(1, v.zoneDamage[secondaryZone] + zoneGain * 0.42);
    }

    // Zone-weighted structural HP damage (frontal/rear hits transfer more shock into engine/frame)
    const toughScale =
      v.type === 'suv' || v.type === 'police'
        ? 0.78
        : v.type === 'sports'
          ? 1.12
          : v.type === 'ship'
            ? 0.25
            : 1.0;
    const zoneMult = primaryZone === 'front' ? 1.18 : primaryZone === 'rear' ? 0.96 : 0.78;
    const hpDmg = (impactSpeed - 6.0) * 0.72 * zoneMult * toughScale;
    this.damageVehicle(v, Math.max(2, hpDmg), byPlayer);

    if (!v.exploded) {
      this.updateVehicleDamageVisuals(v);
    }

    // Sparks & paint chips right at the actual impacted bumper/fender point
    const hitLocalX = THREE.MathUtils.clamp(localX * v.rig.halfWidth * 1.15, -v.rig.halfWidth, v.rig.halfWidth);
    const hitLocalZ = THREE.MathUtils.clamp(localZ * v.rig.halfLength * 1.15, -v.rig.halfLength, v.rig.halfLength);
    const hitWorldX = v.x + cosR * hitLocalX + sinR * hitLocalZ;
    const hitWorldZ = v.z - sinR * hitLocalX + cosR * hitLocalZ;
    const sparkCount = Math.min(12, Math.max(4, Math.round(severity * 12)));
    this.spawnParticles(hitWorldX, v.y + 0.56, hitWorldZ, sparkCount, 0xffd166, 5.5 + severity * 4, 0.26);
    this.spawnParticles(
      hitWorldX,
      v.y + 0.62,
      hitWorldZ,
      Math.max(2, Math.round(sparkCount * 0.5)),
      v.rig.baseColor.getHex(),
      3.8,
      0.32,
    );

    if (v === this.currentVehicle && impactSpeed > 19) {
      this.damagePlayer(Math.min(10, Math.round((impactSpeed - 17) * 0.45)));
    }
  }

  private explodeVehicle(v: VehicleEntity, byPlayer: boolean): void {
    v.exploded = true;
    v.hasDriver = false;
    if (v.rig.driverGroup) v.rig.driverGroup.visible = false;
    v.explodeTimer = 14;
    v.speed = 0;
    v.vy = 5.5;
    (v.rig.bodyMesh.material as THREE.MeshPhysicalMaterial).color.setHex(0x1f2024);

    const isPlane = v.type === 'jet' || v.type === 'airliner';
    const isShip = v.type === 'ship';
    this.audio.playExplosion();
    this.hitstopTimer = isPlane || isShip ? 0.075 : 0.045; // crisp impact hitstop
    this.cameraShake = isShip ? 1.65 : isPlane ? 1.45 : 1.05;
    this.spawnParticles(v.x, v.y + (isShip ? 3.5 : 1.1), v.z, isPlane || isShip ? 42 : 28, 0xff6b35, isPlane || isShip ? 19 : 14, isPlane || isShip ? 1.05 : 0.85);
    this.spawnParticles(v.x, v.y + (isShip ? 4.2 : 1.5), v.z, isPlane || isShip ? 28 : 18, 0xffd166, isPlane || isShip ? 14 : 10, 0.75);
    this.spawnParticles(v.x, v.y + (isShip ? 4.8 : 1.8), v.z, isPlane || isShip ? 24 : 14, 0x2b2d42, isPlane || isShip ? 10 : 7, 1.35);
    this.alertPedestriansToDanger(v.x, v.z, 38, 8.0, 0.85, 0.28);
    this.alertTrafficToDanger(v.x, v.z, 34);

    if (byPlayer) {
      this.addWantedHeat(0, 'Araç İmha Edildi!', 28);
      if (v.aiRole === 'sabotageTarget' && this.mission.active && this.mission.type === 'sabotage') {
        this.missionSabotageLeft = Math.max(0, this.missionSabotageLeft - 1);
        this.mission.progressText = `Kalan Kaçakçı Aracı: ${this.missionSabotageLeft}`;
        const nextTarget = this.vehicles.find((veh) => veh.aiRole === 'sabotageTarget' && !veh.exploded);
        if (nextTarget) {
          this.missionTargetPos.set(nextTarget.x, 0.1, nextTarget.z);
          this.missionTargetMesh.position.copy(this.missionTargetPos);
        }
        if (this.missionSabotageLeft === 0) {
          this.completeMission();
        }
      }
    }

    if (this.currentVehicle === v) {
      this.exitCurrentVehicle();
      if (isPlane) {
        this.damagePlayer(this.health + this.armor + 100, true);
      } else {
        this.damagePlayer(55);
      }
    }

    // Blast nearby NPCs
    const blastRadius = isShip ? 18 : isPlane ? 13 : 8.5;
    for (const n of this.npcs) {
      if (!n.dead && Math.hypot(n.x - v.x, n.z - v.z) < blastRadius) {
        this.damageNpc(n, 140, (n.x - v.x) * 0.25, (n.z - v.z) * 0.25);
      }
    }
  }

  private triggerDeathSequence(kind: 'wasted' | 'busted'): void {
    if (this.phase !== 'playing' || this.deathAnimType !== 'none') return;
    this.deathAnimType = kind;
    this.deathAnimTimer = 0;
    this.deathOrbitYaw = this.cameraYaw;
    this.clearAllInputs();
    if (this.currentVehicle) {
      const groundH = this.getGroundHeight(this.currentVehicle.x, this.currentVehicle.z);
      if (kind === 'busted' || this.currentVehicle.y < groundH + 4) {
        this.exitCurrentVehicle();
      }
    }
    this.audio.playGameOverStinger();
    this.triggerHaptic(0.8, 1.0, 420);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  private damagePlayer(dmg: number, bypassArmor = false): void {
    if (this.phase !== 'playing' || this.deathAnimType !== 'none' || this.cutsceneActive) return;
    this.playerHitFlash = 0.18;
    this.cameraShake = Math.max(this.cameraShake, 0.28);
    this.audio.playImpact(0.6);
    this.triggerHaptic(0.55, Math.min(1, 0.35 + dmg * 0.02), 180);

    if (!bypassArmor && this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.7);
      this.armor -= absorbed;
      this.health -= dmg - absorbed;
    } else {
      this.health -= dmg;
    }

    if (this.health <= 0) {
      this.health = 0;
      this.triggerDeathSequence('wasted');
    }
  }

  private updateVehicles(dt: number): void {
    if (this.aiHornGlobalCooldown > 0) {
      this.aiHornGlobalCooldown = Math.max(0, this.aiHornGlobalCooldown - dt);
    }
    this.updateTrafficSignals();

    let nearestSirenDistSq = Infinity;
    let nearestSirenVeh: VehicleEntity | null = null;
    let nearestSirenFlash = false;
    const refX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const refZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const headlightsNeeded = this.nightFactor > 0.32 || this.rainBlend > 0.35 || this.fogBlend > 0.35;

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if ((v.crashDamageCooldown ?? 0) > 0) {
        v.crashDamageCooldown = Math.max(0, (v.crashDamageCooldown ?? 0) - dt);
      }

      // Hit flash visual
      if (v.hitFlash > 0) {
        v.hitFlash -= dt;
        (v.rig.bodyMesh.material as THREE.MeshPhysicalMaterial).emissive.setHex(
          v.hitFlash > 0 ? 0x552211 : 0x000000,
        );
      }

      if (v.exploded) {
        v.rig.group.visible = true;
        v.explodeTimer -= dt;
        v.vy -= 20 * dt;
        const wreckGround = Math.max(-0.2, this.getGroundHeight(v.x, v.z));
        v.y = Math.max(wreckGround, v.y + v.vy * dt);
        v.rig.group.position.set(v.x, v.y, v.z);
        if (Math.random() < 0.35) {
          this.spawnParticles(v.x, v.y + 1.0, v.z, 1, 0x3a3d46, 3, 0.9);
        }
        if (v.explodeTimer <= 0) {
          this.scene.remove(v.rig.group);
          this.vehicles.splice(i, 1);
        }
        continue;
      }

      const isPlayerCar = v === this.currentVehicle;
      const isPlane = v.type === 'jet' || v.type === 'airliner';
      const isBoat = this.isWatercraft(v.type);
      const distSqToPlayer = (v.x - refX) * (v.x - refX) + (v.z - refZ) * (v.z - refZ);
      const maxVisibleDistSq =
        isPlane || v.type === 'ship' ? 620 * 620 : isBoat ? 400 * 400 : 285 * 285;
      const shouldShow =
        isPlayerCar ||
        v.aiRole === 'police' ||
        v.aiRole === 'missionTarget' ||
        v.aiRole === 'convoy' ||
        v.aiRole === 'sabotageTarget' ||
        distSqToPlayer < maxVisibleDistSq;
      v.rig.group.visible = shouldShow;
      if (!shouldShow && v.aiRole === 'none') {
        continue;
      }

      // Damaged smoke (total HP or localized front engine / rear exhaust damage)
      if (shouldShow && distSqToPlayer < 160 * 160) {
        if (v.hp < v.maxHp * 0.4 && Math.random() < 0.25) {
          this.spawnParticles(
            v.x + Math.sin(v.rotY) * 1.4,
            v.y + 0.9,
            v.z + Math.cos(v.rotY) * 1.4,
            1,
            v.hp < v.maxHp * 0.18 ? 0xff6b35 : 0x495057,
            2.5,
            0.6,
          );
        } else if (v.zoneDamage.front > 0.48 && Math.random() < 0.18 * v.zoneDamage.front) {
          this.spawnParticles(
            v.x + Math.sin(v.rotY) * (v.rig.halfLength * 0.72),
            v.y + 0.92,
            v.z + Math.cos(v.rotY) * (v.rig.halfLength * 0.72),
            1,
            v.zoneDamage.front > 0.78 ? 0x6b7280 : 0xd1d5db,
            1.8,
            0.52,
          );
        }
        if (v.zoneDamage.rear > 0.55 && Math.random() < 0.16 * v.zoneDamage.rear) {
          this.spawnParticles(
            v.x - Math.sin(v.rotY) * (v.rig.halfLength * 0.88),
            v.y + 0.36,
            v.z - Math.cos(v.rotY) * (v.rig.halfLength * 0.88),
            1,
            0x4b5563,
            2.1,
            0.42,
          );
        }
      }

      // Flashing Police Sirens (emissive bars per car + 1 shared persistent PointLight on closest active cruiser)
      if (v.type === 'police' && v.rig.sirenRed && v.rig.sirenBlue) {
        const activeSiren = v.aiRole === 'police' && this.wantedStars > 0;
        if (activeSiren) {
          const flash = Math.sin(this.elapsed * 18) > 0;
          (v.rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 3.2 : 0.2;
          (v.rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 3.2;
          if (distSqToPlayer < nearestSirenDistSq) {
            nearestSirenDistSq = distSqToPlayer;
            nearestSirenVeh = v;
            nearestSirenFlash = flash;
          }
        } else {
          (v.rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2;
          (v.rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2;
        }
      }

      // Sync seated NPC driver visibility & head steering look
      if (v.rig.driverGroup) {
        v.rig.driverGroup.visible = !isPlayerCar && v.hasDriver;
        if (v.rig.driverGroup.visible && v.rig.driverHead) {
          v.rig.driverHead.rotation.y = v.steerAngle * 0.75;
        }
      }

      // Auto-headlights turn on for driven traffic & player vehicles at dusk/night, rain/fog, or horn flash (flickers if front smashed)
      if (v.rig.headlightCone) {
        const flashing = (v.trafficFlashTimer ?? 0) > 0;
        const frontBroken = v.zoneDamage.front > 0.85;
        const frontFlicker =
          v.zoneDamage.front > 0.5 && Math.sin(this.elapsed * 26 + v.id * 3.1) > 0.45 ? 0.35 : 1.0;
        const showLights = shouldShow && !frontBroken && (isPlayerCar || (v.hasDriver && (headlightsNeeded || flashing)));
        v.rig.headlightCone.visible = showLights;
        if (showLights) {
          const baseOp = (flashing ? 0.55 : 0.34) + this.nightFactor * 0.28 + this.rainBlend * 0.12 + this.fogBlend * 0.15;
          (v.rig.headlightCone.material as THREE.MeshBasicMaterial).opacity =
            baseOp * (1 - v.zoneDamage.front * 0.45) * frontFlicker;
        }
      }

      const prevVX = v.x;
      const prevVZ = v.z;
      const prevVRotY = v.rotY;

      if (isPlane) {
        if (isPlayerCar) {
          this.updatePlayerPlanePhysics(v, dt);
        } else {
          v.speed *= Math.exp(-2.8 * dt);
          v.throttle = Math.max(0, (v.throttle ?? 0) - dt * 1.4);
          v.pitchAngle = THREE.MathUtils.damp(v.pitchAngle ?? 0, 0, 4, dt);
          v.bankAngle = THREE.MathUtils.damp(v.bankAngle ?? 0, 0, 4, dt);
          if (Math.abs(v.speed) > 0.1) {
            v.x += Math.sin(v.rotY) * v.speed * dt;
            v.z += Math.cos(v.rotY) * v.speed * dt;
          }
          const gh = this.getGroundHeight(v.x, v.z);
          if (v.y > gh + 0.2) {
            v.vy -= 14 * dt;
            v.y = Math.max(gh, v.y + v.vy * dt);
          } else {
            v.y = gh;
            v.vy = 0;
          }
        }

        // Spin jet/airliner turbine fans and animate glowing afterburners
        const engSpeed = isPlayerCar ? Math.max(0.25, Math.abs(v.speed) / 48) : 0.08;
        if (v.rig.rotors) {
          const rDelta = dt * (6 + engSpeed * 38);
          v.rig.rotors.forEach((r) => (r.rotation.z += rDelta));
        }
        if (v.rig.afterburners) {
          const boostHeld =
            isPlayerCar &&
            (this.held.has('ShiftLeft') || this.held.has('ShiftRight') || this.virtualSprint) &&
            this.nitro > 1;
          const intensity = isPlayerCar ? (boostHeld ? 3.8 : Math.min(2.6, 0.35 + (v.throttle ?? 0) * 2.2)) : 0.05;
          const zScale = isPlayerCar ? (boostHeld ? 1.55 : 0.75 + (v.throttle ?? 0) * 0.65) : 0.45;
          v.rig.afterburners.forEach((ab) => {
            (ab.material as THREE.MeshStandardMaterial).emissiveIntensity = intensity;
            ab.scale.set(1, 1, zScale);
          });
        }

        v.x = THREE.MathUtils.clamp(v.x, -440, 440);
        v.z = THREE.MathUtils.clamp(v.z, -440, 740);
        if (!v.exploded) {
          const planeRad = v.type === 'airliner' ? 2.6 : 1.85;
          this.resolveCircleWorldCollisionAtHeight(v.x, v.y, v.z, planeRad, (nx, nz, hit) => {
            v.x = nx;
            v.z = nz;
            if (hit) {
              if (Math.abs(v.speed) > 18) {
                this.explodeVehicle(v, isPlayerCar);
              } else if (Math.abs(v.speed) > 6) {
                v.speed *= 0.45;
              }
            }
          });
        }

        v.wheelSpin += (v.speed * dt) / 0.38;
        v.rig.wheels.forEach((w) => (w.rotation.x = v.wheelSpin));
        v.rig.group.position.set(v.x, v.y, v.z);
        v.rig.group.rotation.set(-(v.pitchAngle ?? 0), v.rotY, v.bankAngle ?? 0);

        if (isPlayerCar && !v.exploded) {
          this.playerX = v.x;
          this.playerY = v.y + 0.8;
          this.playerZ = v.z;
        }
        continue;
      }

      if (isBoat) {
        if (isPlayerCar) {
          this.updatePlayerBoatPhysics(v, dt);
        } else {
          v.speed *= Math.exp(-1.55 * dt);
          if (Math.abs(v.speed) > 0.08) {
            const nx = v.x + Math.sin(v.moveYaw) * v.speed * dt;
            const nz = v.z + Math.cos(v.moveYaw) * v.speed * dt;
            this.applyMarineBoundsAndObstacles(v, nx, nz, false);
          }
          const swellAmp = v.type === 'ship' ? 0.16 : 0.095;
          v.y = -0.22 + Math.sin(this.elapsed * 1.42 + v.x * 0.085 + v.z * 0.065) * swellAmp;
          const idleRoll = Math.sin(this.elapsed * 1.18 + v.x * 0.07) * (v.type === 'ship' ? 0.014 : 0.035);
          const idlePitch = Math.cos(this.elapsed * 1.35 + v.z * 0.08) * (v.type === 'ship' ? 0.01 : 0.024);
          v.pitchAngle = THREE.MathUtils.damp(v.pitchAngle ?? 0, idlePitch, 3.2, dt);
          v.bankAngle = THREE.MathUtils.damp(v.bankAngle ?? 0, idleRoll, 3.2, dt);
        }

        // Spin propellers (Z-axis) or Ship marine radar scanner (Y-axis)
        if (v.rig.rotors) {
          if (v.type === 'ship') {
            v.rig.rotors.forEach((r) => (r.rotation.y += dt * (isPlayerCar ? 3.2 : 2.1)));
          } else {
            const rSpin = dt * (isPlayerCar ? 10 + Math.abs(v.speed) * 1.8 : Math.abs(v.speed) * 1.5);
            v.rig.rotors.forEach((r) => (r.rotation.z += rSpin));
          }
        }

        v.rig.group.position.set(v.x, v.y, v.z);
        v.rig.group.rotation.set(0, v.rotY, 0);
        if (v.rig.chassisGroup) {
          v.rig.chassisGroup.rotation.set(-(v.pitchAngle ?? 0), 0, v.bankAngle ?? 0);
        }

        // Carry Frank along smoothly when walking on a Cargo Ship or Yacht deck
        if (!this.currentVehicle && v === this.standingOnVehicle) {
          const dvx = v.x - prevVX;
          const dvz = v.z - prevVZ;
          const dRot = v.rotY - prevVRotY;
          const relX = this.playerX - prevVX;
          const relZ = this.playerZ - prevVZ;
          const cosD = Math.cos(-dRot);
          const sinD = Math.sin(-dRot);
          this.playerX = prevVX + (relX * cosD - relZ * sinD) + dvx;
          this.playerZ = prevVZ + (relX * sinD + relZ * cosD) + dvz;
          this.playerRotY += dRot;
          const surfInfo = this.getGroundHeightWithVehicles(this.playerX, this.playerY + 0.4, this.playerZ);
          if (surfInfo.vehicle === v) {
            this.playerY = surfInfo.height + 0.025;
          }
          this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
          this.playerRig.group.rotation.y = this.playerRotY;
        }

        if (isPlayerCar && !v.exploded) {
          this.playerX = v.x;
          this.playerY = v.y + (v.type === 'ship' ? 9.2 : v.type === 'yacht' ? 2.2 : 0.9);
          this.playerZ = v.z;
          if (v.type === 'speedboat' || v.type === 'yacht' || v.type === 'gulet') {
            const hx = v.type === 'speedboat' ? -0.38 : v.type === 'yacht' ? -0.32 : 0;
            const hy = v.type === 'speedboat' ? 0.34 : v.type === 'yacht' ? 2.08 : 1.02;
            const hz = v.type === 'speedboat' ? -0.38 : v.type === 'yacht' ? -0.25 : -2.95;
            const sinR = Math.sin(v.rotY);
            const cosR = Math.cos(v.rotY);
            const rightX = cosR;
            const rightZ = -sinR;
            this.playerRig.group.visible = true;
            this.playerRig.group.position.set(
              v.x + rightX * hx + sinR * hz,
              v.y + hy,
              v.z + rightZ * hx + cosR * hz,
            );
            this.playerRig.group.rotation.set(-(v.pitchAngle ?? 0) * 0.7, v.rotY, v.bankAngle ?? 0);
            const isSeated = v.type === 'speedboat';
            this.playerRig.torsoGroup.position.y = isSeated ? 0.86 : 0.95;
            this.playerRig.torsoGroup.rotation.set(0.14, 0, -(v.steerAngle ?? 0) * 0.12);
            this.playerRig.headGroup.rotation.set(-0.08, -(v.steerAngle ?? 0) * 0.35, 0);
            if (isSeated) {
              this.playerRig.leftLeg.rotation.set(-1.18, 0, -0.14);
              this.playerRig.rightLeg.rotation.set(-1.18, 0, 0.14);
              this.playerRig.leftKnee.rotation.x = 1.24;
              this.playerRig.rightKnee.rotation.x = 1.24;
            } else {
              this.playerRig.leftLeg.rotation.set(0.08, 0, -0.12);
              this.playerRig.rightLeg.rotation.set(-0.08, 0, 0.12);
              this.playerRig.leftKnee.rotation.x = 0.12;
              this.playerRig.rightKnee.rotation.x = 0.12;
            }
            if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.x = 0;
            if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.x = 0;
            this.playerRig.leftArm.rotation.set(-0.88 - (v.steerAngle ?? 0) * 0.25, 0, -0.14);
            this.playerRig.rightArm.rotation.set(-0.88 + (v.steerAngle ?? 0) * 0.25, 0, 0.14);
            this.playerRig.leftElbow.rotation.x = -0.35;
            this.playerRig.rightElbow.rotation.x = -0.35;
          }
        }
        continue;
      }

      if (isPlayerCar) {
        v.settledOnGround = false;
        this.updatePlayerCarPhysics(v, dt);
      } else if (v.aiRole === 'traffic' || v.aiRole === 'convoy') {
        v.settledOnGround = false;
        this.updateTrafficCarAI(v, dt);
        if (v.aiRole === 'convoy' && this.mission.active && this.mission.type === 'convoy') {
          this.missionTargetPos.set(v.x, 0.1, v.z);
          this.missionTargetMesh.position.copy(this.missionTargetPos);
        }
      } else if (v.aiRole === 'police') {
        v.settledOnGround = false;
        this.updatePoliceCarAI(v, dt);
      } else {
        if (
          v.settledOnGround &&
          Math.abs(v.speed) < 0.05 &&
          Math.abs(v.vy) < 0.05 &&
          Math.abs(v.suspVel) < 0.05 &&
          v !== this.standingOnVehicle
        ) {
          continue;
        }
        v.speed *= Math.exp(-3.5 * dt);
        if (Math.abs(v.speed) > 0.1) {
          v.settledOnGround = false;
          v.x += Math.sin(v.rotY) * v.speed * dt;
          v.z += Math.cos(v.rotY) * v.speed * dt;
        }
      }

      // World boundaries (allow driving onto Solaris Pier, Beach, Airport, Sea edge & Solaris Mountain slopes)
      const bounds = this.city.playableBounds;
      const minCarX = isPlayerCar ? -255 : Math.abs(v.z) < 5.2 ? -224 : -185;
      v.x = THREE.MathUtils.clamp(v.x, minCarX, bounds.maxX - 4);
      v.z = THREE.MathUtils.clamp(v.z, bounds.minZ + 4, bounds.maxZ - 4);
      const carWorldRadius = v.type === 'motorcycle' ? 0.68 : 1.5;
      this.resolveCircleWorldCollisionAtHeight(v.x, v.y, v.z, carWorldRadius, (nx, nz, hit) => {
        const pushX = nx - v.x;
        const pushZ = nz - v.z;
        v.x = nx;
        v.z = nz;
        if (hit && Math.abs(v.speed) > 4.5) {
          const hitSpeed = Math.abs(v.speed);
          if (isPlayerCar) {
            this.cameraShake = Math.max(this.cameraShake, Math.min(0.32, hitSpeed * 0.01));
            const impactForce = Math.min(1, hitSpeed / 34);
            this.audio.playImpact(impactForce);
            this.triggerHaptic(impactForce * 0.65, impactForce * 0.9, 170);
          }
          // Glancing rotational yaw kick + suspension compression jolt on impact
          const pushLen = Math.hypot(pushX, pushZ) || 1;
          const wallNx = pushX / pushLen;
          const wallNz = pushZ / pushLen;
          const sideDot = wallNx * Math.cos(v.rotY) - wallNz * Math.sin(v.rotY);
          v.rotY += sideDot * Math.min(0.18, hitSpeed * 0.0055);
          v.suspVel -= Math.min(2.4, hitSpeed * 0.085);
          v.bodyPitchVel += (v.speed >= 0 ? 1 : -1) * Math.min(2.8, hitSpeed * 0.11);
          if (hitSpeed > 7.5) {
            this.applyVehicleDirectionalDamage(v, -wallNx, -wallNz, hitSpeed, isPlayerCar);
          }
          // Dampen speed smoothly while sliding along walls — never invert forward speed into reverse!
          v.speed *= 0.62;
          v.moveYaw = this.lerpAngle(v.moveYaw, v.rotY, 0.55);
        }
      });

      // Ramp, Pier & Mountain Terrain Height Physics
      let rampHeight = this.getGroundHeight(v.x, v.z);
      for (const r of this.city.ramps) {
        const relX = v.x - r.x;
        const relZ = v.z - r.z;
        const along = relX * r.dirX + relZ * r.dirZ;
        const across = Math.abs(-relX * r.dirZ + relZ * r.dirX);
        if (across < r.width * 0.55 && along > -r.length * 0.5 && along < r.length * 0.52) {
          const t = (along + r.length * 0.5) / r.length;
          rampHeight = Math.max(rampHeight, t * r.height);
          if (t > 0.85 && Math.abs(v.speed) > 12 && v.vy < 4) {
            v.vy = Math.abs(v.speed) * 0.45;
          }
        }
      }

      if (v.y > rampHeight + 0.16 || v.vy > 0.2) {
        v.vy -= 18.5 * dt;
        v.y += v.vy * dt;
        v.airborneTime += dt;
        if (v.y <= rampHeight) {
          // Spring-damper landing compression shock
          const impactVy = v.vy;
          v.suspVel += Math.max(-4.2, impactVy * 0.34);
          v.bodyPitchVel += Math.max(-2.2, impactVy * 0.12);
          if (isPlayerCar && v.airborneTime > 0.65) {
            const bonus = Math.round(v.airborneTime * 150);
            this.cash += bonus;
            this.stats.stuntCash += bonus;
            this.audio.playPickup(true);
            this.triggerHaptic(0.5, 0.75, 220);
            this.showToast(getTranslations(this.language).engine.stuntBonusToast(bonus), 'stunt');
          }
          v.y = rampHeight;
          v.vy = 0;
          v.airborneTime = 0;
        }
      } else {
        v.y = rampHeight;
        v.airborneTime = 0;
      }

      // Stall & flood land vehicles that plunge into deep Mediterranean Sea water
      if (rampHeight < -0.78 && v.y <= -0.35) {
        if (Math.abs(v.speed) > 2.5) {
          this.spawnParticles(v.x, -0.1, v.z, 8, 0xcbe8ff, 4.5, 0.45);
        }
        v.speed *= Math.exp(-5.5 * dt);
        if (isPlayerCar) {
          this.audio.playSplash(0.95);
          this.exitCurrentVehicle();
          this.playerX = v.x;
          this.playerZ = v.z;
          this.playerY = -0.9;
          this.isSwimming = true;
          this.syncPlayerWeaponMesh();
          if (this.playerRig.shadowMesh) this.playerRig.shadowMesh.visible = false;
          this.showToast('Araç suya battı — yüzerek kıyıya çık!', 'wanted');
        }
      }

      // Spin wheels & steer front pivots
      if (Math.abs(v.speed) > 0.05) {
        v.wheelSpin += (v.speed * dt) / (v.type === 'motorcycle' ? 0.32 : 0.38);
        for (let wi = 0; wi < v.rig.wheels.length; wi++) {
          v.rig.wheels[wi].rotation.x = v.wheelSpin;
        }
      }
      for (let pi = 0; pi < v.rig.frontSteerPivots.length; pi++) {
        v.rig.frontSteerPivots[pi].rotation.y = v.steerAngle;
      }

      // Terrain slope + 4-corner wheel tracking + spring-damper weight transfer (only detailed near camera)
      const sinR = Math.sin(v.rotY);
      const cosR = Math.cos(v.rotY);
      const useDetailedSlope = isPlayerCar || distSqToPlayer < 130 * 130;
      const hFront = useDetailedSlope ? this.getGroundHeight(v.x + sinR * 1.4, v.z + cosR * 1.4) : rampHeight;
      const hRear = useDetailedSlope ? this.getGroundHeight(v.x - sinR * 1.4, v.z - cosR * 1.4) : rampHeight;
      const hLeft = useDetailedSlope ? this.getGroundHeight(v.x + cosR * 0.9, v.z - sinR * 0.9) : rampHeight;
      const hRight = useDetailedSlope ? this.getGroundHeight(v.x - cosR * 0.9, v.z + sinR * 0.9) : rampHeight;
      const groundedCar = v.y <= rampHeight + 0.18;
      let slopePitch = groundedCar ? -Math.atan2(hFront - hRear, 2.8) : THREE.MathUtils.clamp(-v.vy * 0.035, -0.35, 0.35);
      if (v.type === 'motorcycle' && groundedCar && v.speed > 14 && isPlayerCar && (this.held.has('ShiftLeft') || this.held.has('ShiftRight') || this.virtualSprint)) {
        slopePitch -= 0.16; // Subtle nitro wheelie lift
      }
      const slopeRoll = groundedCar ? Math.atan2(hLeft - hRight, 1.8) : 0;

      if (
        v.aiRole === 'none' &&
        !isPlayerCar &&
        groundedCar &&
        Math.abs(v.speed) < 0.05 &&
        Math.abs(v.vy) < 0.05 &&
        Math.abs(v.suspVel) < 0.05 &&
        Math.abs(v.bodyPitchVel) < 0.05 &&
        Math.abs(v.bodyRollVel) < 0.05
      ) {
        v.settledOnGround = true;
      }

      // Longitudinal acceleration (m/s^2) & lateral G-load drive real spring-damper pitch/roll
      const safeDt = Math.max(0.004, dt);
      const longAccel = THREE.MathUtils.clamp((v.speed - v.prevSpeed) / safeDt, -34, 28);
      v.prevSpeed = v.speed;
      const rawDiff = v.moveYaw - v.rotY;
      const slipAngle = Math.atan2(Math.sin(rawDiff), Math.cos(rawDiff));
      const lateralDrive = THREE.MathUtils.clamp(
        v.steerAngle * Math.abs(v.speed) * 0.095 + Math.sin(slipAngle) * Math.abs(v.speed) * 0.08,
        -1.6,
        1.6,
      );

      // Vertical spring-damper suspension heave
      const targetHeave = groundedCar ? 0 : 0.045;
      const heaveAcc = (targetHeave - v.suspY) * 95 - v.suspVel * 14;
      v.suspVel += heaveAcc * dt;
      v.suspY = THREE.MathUtils.clamp(v.suspY + v.suspVel * dt, -0.14, 0.1);

      // Pitch spring-damper (nose dive under braking, squat under launch/upshift)
      const targetPitch = groundedCar
        ? THREE.MathUtils.clamp(-longAccel * (v.type === 'motorcycle' ? 0.0048 : 0.0032), -0.095, 0.085)
        : 0;
      const pitchAcc = (targetPitch - v.bodyPitch) * 52 - v.bodyPitchVel * 11.5;
      v.bodyPitchVel += pitchAcc * dt;
      v.bodyPitch = THREE.MathUtils.clamp(v.bodyPitch + v.bodyPitchVel * dt, -0.12, 0.11);

      // Roll spring-damper (cars lean outward under cornering load; motorcycles lean sharply inward)
      const targetRoll =
        v.type === 'motorcycle'
          ? -v.steerAngle * Math.min(1, Math.abs(v.speed) / 14) * 0.52
          : groundedCar
            ? THREE.MathUtils.clamp(lateralDrive * (v.type === 'suv' ? 0.085 : 0.055), -0.12, 0.12)
            : 0;
      const rollAcc = (targetRoll - v.bodyRoll) * 56 - v.bodyRollVel * 12;
      v.bodyRollVel += rollAcc * dt;
      v.bodyRoll = THREE.MathUtils.clamp(v.bodyRoll + v.bodyRollVel * dt, -0.58, 0.58);

      v.rig.group.position.set(v.x, v.y, v.z);
      if (v.rig.chassisGroup && v.type !== 'motorcycle') {
        v.rig.group.rotation.set(slopePitch, v.rotY, slopeRoll);
        v.rig.chassisGroup.position.y = v.suspY;
        v.rig.chassisGroup.rotation.set(v.bodyPitch, 0, v.bodyRoll);
        // Subtle individual wheel corner terrain compliance
        if (groundedCar && v.rig.frontSteerPivots.length === 2) {
          const baseWY = v.type === 'suv' ? 0.425 : 0.38;
          const frontOff = THREE.MathUtils.clamp((hFront - rampHeight) * 0.35, -0.07, 0.07);
          const rearOff = THREE.MathUtils.clamp((hRear - rampHeight) * 0.35, -0.07, 0.07);
          v.rig.frontSteerPivots[0].position.y = baseWY + frontOff;
          v.rig.frontSteerPivots[1].position.y = baseWY + frontOff;
          // Rear wheels are direct children on steerPivot too
          v.rig.wheels[2]?.parent && (v.rig.wheels[2].parent.position.y = baseWY + rearOff);
          v.rig.wheels[3]?.parent && (v.rig.wheels[3].parent.position.y = baseWY + rearOff);
        }
      } else {
        v.rig.group.rotation.set(slopePitch + (v.type === 'motorcycle' ? v.bodyPitch * 0.65 : 0), v.rotY, slopeRoll + v.bodyRoll);
        if (v.rig.chassisGroup) {
          v.rig.chassisGroup.position.y = v.suspY * 0.8;
        }
      }

      // Emit asphalt tire skid marks during hard drifting, corner slip, or ABS threshold braking
      if (isPlayerCar && groundedCar && this.skidMarks.length > 0) {
        const speedAbs = Math.abs(v.speed);
        const handbrakeHeld =
          this.held.has('Space') || this.virtualBrake || this.dualsense.state.held.has('square') || this.dualsense.state.held.has('r1');
        const heavySlip = Math.abs(slipAngle) > 0.14 && speedAbs > 8.5;
        const hardBrake = longAccel < -19 && speedAbs > 10;
        if ((handbrakeHeld && speedAbs > 6.5) || heavySlip || hardBrake) {
          this.skidAccum += dt;
          if (this.skidAccum >= 0.024) {
            this.skidAccum = 0;
            const skidY = rampHeight + 0.028;
            if (v.type === 'motorcycle') {
              this.placeSkidMark(v.x - sinR * 0.72, skidY, v.z - cosR * 0.72, v.moveYaw, 0.65);
            } else {
              const rx = v.x - sinR * 1.42;
              const rz = v.z - cosR * 1.42;
              const trackW = v.rig.halfWidth - 0.14;
              this.placeSkidMark(rx - cosR * trackW, skidY, rz + sinR * trackW, v.moveYaw, 1.0);
              this.placeSkidMark(rx + cosR * trackW, skidY, rz - sinR * trackW, v.moveYaw, 1.0);
            }
          }
        }
      }

      // Carry Frank along smoothly when standing/surfing on top of a moving vehicle
      if (!this.currentVehicle && v === this.standingOnVehicle) {
        const dvx = v.x - prevVX;
        const dvz = v.z - prevVZ;
        const dRot = v.rotY - prevVRotY;
        const relX = this.playerX - prevVX;
        const relZ = this.playerZ - prevVZ;
        const cosD = Math.cos(-dRot);
        const sinD = Math.sin(-dRot);
        this.playerX = prevVX + (relX * cosD - relZ * sinD) + dvx;
        this.playerZ = prevVZ + (relX * sinD + relZ * cosD) + dvz;
        this.playerRotY += dRot;
        const surfInfo = this.getGroundHeightWithVehicles(this.playerX, this.playerY + 0.2, this.playerZ);
        if (surfInfo.vehicle === v) {
          this.playerY = surfInfo.height + 0.025;
        }
        this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.group.rotation.y = this.playerRotY;
      }

      if (isPlayerCar) {
        this.playerX = v.x;
        this.playerY = v.y + 0.5;
        this.playerZ = v.z;
        if (v.type === 'motorcycle') {
          const leanRoll = slopeRoll + v.bodyRoll;
          const speedTuck = Math.min(1, Math.abs(v.speed) / 36);
          const steerTurn = v.steerAngle;
          this.playerRig.group.visible = true;
          this.playerRig.group.position.set(v.x, v.y + 0.14 + v.suspY * 0.75, v.z);
          this.playerRig.group.rotation.set(slopePitch + v.bodyPitch * 0.65, v.rotY, leanRoll);
          this.playerRig.torsoGroup.position.y = 0.9 - speedTuck * 0.04;
          this.playerRig.torsoGroup.rotation.set(0.28 + speedTuck * 0.24, -steerTurn * 0.14, -steerTurn * 0.08);
          this.playerRig.headGroup.rotation.set(
            -0.2 - speedTuck * 0.14 + Math.sin(this.elapsed * 18) * 0.008 * speedTuck,
            -steerTurn * 0.34,
            0,
          );
          this.playerRig.leftLeg.rotation.set(-0.92, 0, -0.2);
          this.playerRig.rightLeg.rotation.set(-0.92, 0, 0.2);
          this.playerRig.leftKnee.rotation.x = 1.28;
          this.playerRig.rightKnee.rotation.x = 1.28;
          if (this.playerRig.leftAnkle) this.playerRig.leftAnkle.rotation.x = 0.18;
          if (this.playerRig.rightAnkle) this.playerRig.rightAnkle.rotation.x = 0.18;
          this.playerRig.leftArm.rotation.set(-0.95 - steerTurn * 0.26 - speedTuck * 0.12, 0, -0.14);
          this.playerRig.rightArm.rotation.set(-0.95 + steerTurn * 0.26 - speedTuck * 0.12, 0, 0.14);
          this.playerRig.leftElbow.rotation.x = -0.34 + steerTurn * 0.15;
          this.playerRig.rightElbow.rotation.x = -0.34 - steerTurn * 0.15;
        }
      }
    }

    if (nearestSirenVeh) {
      this.policeSirenLight.position.set(nearestSirenVeh.x, nearestSirenVeh.y + 1.85, nearestSirenVeh.z);
      this.policeSirenLight.color.setHex(nearestSirenFlash ? 0xff2244 : 0x2288ff);
      this.policeSirenLight.intensity = 5.5;
    } else {
      this.policeSirenLight.intensity = 0;
    }

    // Exact 2D OBB Vehicle-to-Vehicle SAT Collision Solver (2 passes with fast broadphase reject)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const a = this.vehicles[i];
        if (a.exploded) continue;
        const aStationary = !a.hasDriver && a !== this.currentVehicle && Math.abs(a.speed) < 0.08;
        const aPlane = a.type === 'jet' || a.type === 'airliner';
        for (let j = i + 1; j < this.vehicles.length; j++) {
          const b = this.vehicles[j];
          if (b.exploded) continue;
          if (aStationary && !b.hasDriver && b !== this.currentVehicle && Math.abs(b.speed) < 0.08) continue;
          const dxAB = a.x - b.x;
          const dzAB = a.z - b.z;
          const reachAB = a.rig.halfLength + b.rig.halfLength + 3.0;
          const maxDistSq = Math.max(aPlane || b.type === 'jet' || b.type === 'airliner' ? 280 : 42, reachAB * reachAB);
          if (dxAB * dxAB + dzAB * dzAB > maxDistSq) continue;
          if (Math.abs(a.y - b.y) > 3.5) continue;

          const res = this.testVehicleObbCollision(a, b);
          if (!res) continue;

          a.settledOnGround = false;
          b.settledOnGround = false;
          const { nx, nz, overlap } = res;
          const aStatic = !a.hasDriver && a !== this.currentVehicle && Math.abs(a.speed) < 0.6;
          const bStatic = !b.hasDriver && b !== this.currentVehicle && Math.abs(b.speed) < 0.6;
          const wA = aStatic && !bStatic ? 0.68 : bStatic && !aStatic ? 0.32 : 0.5;
          const wB = 1 - wA;

          a.x -= nx * overlap * wA;
          a.z -= nz * overlap * wA;
          b.x += nx * overlap * wB;
          b.z += nz * overlap * wB;

          if (pass === 0) {
            const vax = Math.sin(a.moveYaw) * a.speed;
            const vaz = Math.cos(a.moveYaw) * a.speed;
            const vbx = Math.sin(b.moveYaw) * b.speed;
            const vbz = Math.cos(b.moveYaw) * b.speed;
            const velAlongNormal = (vbx - vax) * nx + (vbz - vaz) * nz;

            if (velAlongNormal < -0.1) {
              const closingSpeed = -velAlongNormal;
              const impulse = (1 + 0.22) * closingSpeed;

              const newVax = vax - nx * impulse * wA;
              const newVaz = vaz - nz * impulse * wA;
              const newVbx = vbx + nx * impulse * wB;
              const newVbz = vbz + nz * impulse * wB;

              const aFwdDot = newVax * Math.sin(a.rotY) + newVaz * Math.cos(a.rotY);
              const bFwdDot = newVbx * Math.sin(b.rotY) + newVbz * Math.cos(b.rotY);
              a.speed = THREE.MathUtils.clamp(aFwdDot, -13, 42);
              b.speed = THREE.MathUtils.clamp(bFwdDot, -13, 42);
              a.moveYaw = this.lerpAngle(a.moveYaw, a.rotY, 0.55);
              b.moveYaw = this.lerpAngle(b.moveYaw, b.rotY, 0.55);

              if (a.aiRole === 'traffic' && closingSpeed > 4) {
                a.speed *= 0.45;
                if (b === this.currentVehicle && a.hasDriver) {
                  this.playTrafficHorn(a, 1.05);
                  if (closingSpeed > 9.5) a.trafficPanicTimer = Math.max(a.trafficPanicTimer ?? 0, 5.5);
                }
              }
              if (b.aiRole === 'traffic' && closingSpeed > 4) {
                b.speed *= 0.45;
                if (a === this.currentVehicle && b.hasDriver) {
                  this.playTrafficHorn(b, 1.05);
                  if (closingSpeed > 9.5) b.trafficPanicTimer = Math.max(b.trafficPanicTimer ?? 0, 5.5);
                }
              }
              // Rotational glancing yaw torque + suspension jolt on vehicle-to-vehicle collisions
              const yawTorque = Math.min(0.16, closingSpeed * 0.0045);
              const crossSpin = nx * Math.cos(a.rotY) - nz * Math.sin(a.rotY);
              a.rotY += crossSpin * yawTorque * wA;
              b.rotY -= crossSpin * yawTorque * wB;
              a.suspVel -= Math.min(2.6, closingSpeed * 0.075);
              b.suspVel -= Math.min(2.6, closingSpeed * 0.075);

              if (closingSpeed > 7.5) {
                this.applyVehicleDirectionalDamage(a, nx, nz, closingSpeed * (0.65 + wA * 0.5), b === this.currentVehicle);
                this.applyVehicleDirectionalDamage(b, -nx, -nz, closingSpeed * (0.65 + wB * 0.5), a === this.currentVehicle);
              }

              if (closingSpeed > 11) {
                if (a === this.currentVehicle || b === this.currentVehicle) {
                  const impactForce = Math.min(1, closingSpeed / 30);
                  this.audio.playImpact(impactForce);
                  this.cameraShake = Math.max(this.cameraShake, 0.24);
                  this.triggerHaptic(impactForce * 0.7, impactForce * 0.95, 200);
                  if (closingSpeed > 22 && (b.type === 'police' || a.type === 'police')) {
                    this.addWantedHeat(0, 'Polis Aracına Çarpıldı!', 22);
                  }
                  // Police PIT/ramming kick when pursued at 2+ stars
                  const rammer = a.aiRole === 'police' ? a : b.aiRole === 'police' ? b : null;
                  if (rammer && this.wantedStars >= 2 && (rammer.policeRamCooldown ?? 0) <= 0) {
                    rammer.policeRamCooldown = 1.4;
                    const sideSign = Math.sin(this.currentVehicle!.rotY - rammer.rotY) >= 0 ? 1 : -1;
                    this.currentVehicle!.rotY += sideSign * Math.min(0.24, closingSpeed * 0.009);
                    this.damagePlayer(Math.min(8, Math.round(closingSpeed * 0.28)));
                  }
                }
              } else if ((a === this.currentVehicle || b === this.currentVehicle) && closingSpeed > 4.2) {
                const lightForce = Math.min(0.45, closingSpeed / 24);
                this.audio.playImpact(lightForce);
                this.cameraShake = Math.max(this.cameraShake, 0.09);
                this.triggerHaptic(lightForce * 0.5, lightForce * 0.65, 110);
              }
            }
          }
        }
      }

      // Keep separated vehicles clear of building walls & sync final transforms
      for (const v of this.vehicles) {
        if (v.exploded) continue;
        if (!this.isWatercraft(v.type)) {
          const rad = v.type === 'airliner' ? 2.55 : v.type === 'jet' ? 1.8 : v.type === 'motorcycle' ? 0.65 : 1.48;
          this.resolveCircleWorldCollisionAtHeight(v.x, v.y, v.z, rad, (nx, nz) => {
            v.x = nx;
            v.z = nz;
          });
        }
        v.rig.group.position.x = v.x;
        v.rig.group.position.z = v.z;
        if (v === this.currentVehicle) {
          this.playerX = v.x;
          this.playerZ = v.z;
        }
      }
    }
  }

  private updatePlayerPlanePhysics(v: VehicleEntity, dt: number): void {
    const gp = this.dualsense.state;
    const isLiner = v.type === 'airliner';
    const keyAccel =
      (this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0) -
      (this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0);
    const pedalAccel = (this.virtualGas ? 1 : 0) - (this.virtualReverse ? 1 : 0);
    const triggerAccel = gp.r2 - gp.l2;
    const accelIn = THREE.MathUtils.clamp(keyAccel + pedalAccel + triggerAccel, -1, 1);

    const keySteer =
      (this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0) -
      (this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0);
    const steerRaw = THREE.MathUtils.clamp(keySteer - this.virtualMoveX - gp.lx, -1, 1);
    const steerIn = Math.abs(steerRaw) < 0.08 ? 0 : steerRaw;

    const climbIn =
      this.held.has('Space') || this.virtualClimb || gp.held.has('cross') || gp.held.has('r1') ? 1 : 0;
    const diveIn =
      this.held.has('ControlLeft') ||
      this.held.has('ControlRight') ||
      this.held.has('KeyZ') ||
      this.virtualDive ||
      gp.held.has('square') ||
      gp.held.has('l1')
        ? 1
        : 0;
    const pitchInput = climbIn - diveIn;

    const usingBoost =
      (this.held.has('ShiftLeft') ||
        this.held.has('ShiftRight') ||
        this.virtualSprint ||
        gp.held.has('l3')) &&
      this.nitro > 1 &&
      accelIn > 0;

    if (usingBoost) {
      this.nitro = Math.max(0, this.nitro - 22 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 14 * dt);
    }

    const groundH = this.getGroundHeight(v.x, v.z);
    const airborne = v.y > groundH + 0.4;
    const wasAirborne = v.y > groundH + 0.45;
    const maxSpeed = (isLiner ? 52 : 66) + (usingBoost ? (isLiner ? 14 : 22) : 0);
    const thrustAccel = (isLiner ? 15 : 22) + (usingBoost ? 14 : 0);

    if (accelIn > 0) {
      v.speed = Math.min(maxSpeed, v.speed + thrustAccel * accelIn * dt);
      v.throttle = THREE.MathUtils.damp(v.throttle ?? 0, 1, 4.5, dt);
    } else if (accelIn < 0) {
      if (airborne) {
        v.speed = Math.max(15, v.speed - (isLiner ? 16 : 20) * dt);
      } else if (v.speed > 1) {
        v.speed = Math.max(0, v.speed - 24 * dt);
      } else {
        v.speed = Math.max(-7, v.speed - 8 * dt);
      }
      v.throttle = THREE.MathUtils.damp(v.throttle ?? 0, 0.1, 4.5, dt);
    } else {
      v.speed *= Math.exp(-(airborne ? 0.24 : 0.95) * dt);
      v.throttle = THREE.MathUtils.damp(v.throttle ?? 0, airborne ? 0.45 : 0.12, 3.0, dt);
    }

    const takeoffSpeed = isLiner ? 20 : 16;
    const curPitch = v.pitchAngle ?? 0;
    const curBank = v.bankAngle ?? 0;

    if (airborne || (v.speed >= takeoffSpeed && pitchInput > 0) || v.speed >= takeoffSpeed + 18) {
      const minPitch = airborne ? -0.52 : 0;
      const targetPitch = THREE.MathUtils.clamp(curPitch + pitchInput * (isLiner ? 0.65 : 0.92) * dt, minPitch, 0.56);
      // Gently self-level pitch when no climb/dive input is held
      v.pitchAngle = pitchInput !== 0 ? targetPitch : THREE.MathUtils.damp(targetPitch, 0.02, 1.4, dt);
      const targetBank = -steerIn * (isLiner ? 0.4 : 0.66);
      v.bankAngle = THREE.MathUtils.damp(curBank, targetBank, 5.2, dt);
      v.rotY += steerIn * (isLiner ? 0.95 : 1.55) * dt;
    } else {
      v.pitchAngle = THREE.MathUtils.damp(curPitch, 0, 6.0, dt);
      v.bankAngle = THREE.MathUtils.damp(curBank, 0, 6.0, dt);
      const taxiAuth = Math.min(1, Math.abs(v.speed) / 4.5);
      const turnDir = v.speed >= -0.1 ? 1 : -1;
      v.rotY += steerIn * 1.45 * taxiAuth * turnDir * dt;
    }

    const pitch = v.pitchAngle ?? 0;
    const horizSpeed = Math.cos(pitch) * v.speed;
    v.moveYaw = v.rotY;
    v.x += Math.sin(v.rotY) * horizSpeed * dt;
    v.z += Math.cos(v.rotY) * horizSpeed * dt;

    let verticalVel = Math.sin(pitch) * v.speed;
    if (airborne && v.speed < takeoffSpeed) {
      verticalVel -= (takeoffSpeed - v.speed) * 0.75;
    }
    v.vy = verticalVel;
    v.y += v.vy * dt;

    // Ocean water crash
    if (v.x < -194 && v.y <= 0.65) {
      v.y = 0.25;
      this.explodeVehicle(v, true);
      return;
    }

    const newGround = this.getGroundHeight(v.x, v.z);
    if (v.y <= newGround) {
      const hardSink = -v.vy > 9.5;
      const steepPitch = Math.abs(v.pitchAngle ?? 0) > 0.34;
      const steepBank = Math.abs(v.bankAngle ?? 0) > 0.46;
      const roughMountainCrash = v.speed > 34 && newGround > 2.5;
      v.y = newGround;
      if (wasAirborne && (hardSink || steepPitch || steepBank || roughMountainCrash)) {
        this.explodeVehicle(v, true);
        return;
      }
      if (wasAirborne && Math.abs(v.speed) > 10) {
        this.spawnParticles(v.x, v.y + 0.25, v.z, 6, 0xd8dee9, 3.5, 0.35);
      }
      v.vy = 0;
      v.pitchAngle = Math.max(0, (v.pitchAngle ?? 0) * 0.3);
      v.bankAngle = (v.bankAngle ?? 0) * 0.4;
    } else if (v.y > 175) {
      v.y = 175;
      v.pitchAngle = Math.min(0, v.pitchAngle ?? 0);
    }
  }

  private applyMarineBoundsAndObstacles(
    v: VehicleEntity,
    nextX: number,
    nextZ: number,
    isPlayer: boolean,
  ): void {
    const bounds = this.city.playableBounds;
    let cx = THREE.MathUtils.clamp(nextX, bounds.minX + v.rig.halfWidth + 2, -196);
    let cz = THREE.MathUtils.clamp(nextZ, bounds.minZ + v.rig.halfWidth + 4, bounds.maxZ - v.rig.halfWidth - 4);
    const sinR = Math.sin(v.rotY);
    const cosR = Math.cos(v.rotY);
    const probeDist = Math.max(0, v.rig.halfLength - v.rig.halfWidth * 0.7);
    const probeRadius = Math.max(1.25, v.rig.halfWidth * 0.92);
    const maxSafeGround = v.type === 'ship' ? -1.05 : -0.58;
    let anyHit = false;

    const offsets = v.rig.halfLength > 5 ? [probeDist, 0, -probeDist] : [probeDist * 0.6, -probeDist * 0.6];
    for (let pi = 0; pi < offsets.length; pi++) {
      const off = offsets[pi];
      const px = cx + sinR * off;
      const pz = cz + cosR * off;
      this.resolveCircleWorldCollisionAtHeight(px, 0.4, pz, probeRadius, (rx, rz, hit) => {
        if (hit) {
          cx += rx - px;
          cz += rz - pz;
          anyHit = true;
        }
      });
      const probeX = cx + sinR * off;
      const probeZ = cz + cosR * off;
      const gH = this.getGroundHeight(probeX, probeZ);
      if (gH > maxSafeGround) {
        anyHit = true;
        // Push back offshore (-X) and away from piers/cliffs along the sea gradient
        const gEast = this.getGroundHeight(probeX + 1.2, probeZ);
        const gWest = this.getGroundHeight(probeX - 1.2, probeZ);
        const gSouth = this.getGroundHeight(probeX, probeZ + 1.2);
        const gNorth = this.getGroundHeight(probeX, probeZ - 1.2);
        let gradX = gEast - gWest;
        let gradZ = gSouth - gNorth;
        const gLen = Math.hypot(gradX, gradZ);
        if (gLen > 0.001) {
          gradX /= gLen;
          gradZ /= gLen;
        } else {
          gradX = 1;
          gradZ = 0;
        }
        const pushStep = v.type === 'ship' ? 0.65 : 0.42;
        cx -= gradX * pushStep;
        cz -= gradZ * pushStep;
        if (cx > -200 - v.rig.halfWidth * 0.4) {
          cx -= 0.35;
        }
      }
    }

    if (anyHit && Math.abs(v.speed) > 3.5) {
      if (isPlayer) {
        const force = Math.min(0.65, Math.abs(v.speed) / 28);
        this.cameraShake = Math.max(this.cameraShake, force * 0.25);
        this.audio.playImpact(force * 0.6);
      }
      v.speed *= 0.52;
    }

    v.x = cx;
    v.z = cz;
  }

  private updatePlayerBoatPhysics(v: VehicleEntity, dt: number): void {
    const gp = this.dualsense.state;
    const keyAccel =
      (this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0) -
      (this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0);
    const pedalAccel = (this.virtualGas ? 1 : 0) - (this.virtualReverse ? 1 : 0);
    const triggerAccel = gp.r2 - gp.l2;
    const stickAccel =
      this.virtualGas || this.virtualReverse
        ? 0
        : Math.abs(this.virtualMoveY) > 0.32
          ? this.virtualMoveY
          : 0;
    const accelIn = THREE.MathUtils.clamp(keyAccel + pedalAccel + stickAccel + triggerAccel, -1, 1);

    const keySteer =
      (this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0) -
      (this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0);
    const steerRaw = THREE.MathUtils.clamp(keySteer - this.virtualMoveX - gp.lx, -1, 1);
    const steerIn = Math.abs(steerRaw) < 0.08 ? 0 : steerRaw;

    const anchorBrake =
      this.held.has('Space') || this.virtualBrake || gp.held.has('square') || gp.held.has('r1');
    const usingNitro =
      (this.held.has('ShiftLeft') ||
        this.held.has('ShiftRight') ||
        this.virtualSprint ||
        gp.held.has('cross') ||
        gp.held.has('l3')) &&
      this.nitro > 1 &&
      accelIn > 0;

    if (usingNitro) {
      this.nitro = Math.max(0, this.nitro - 24 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 14 * dt);
    }

    const isShip = v.type === 'ship';
    const isGulet = v.type === 'gulet';
    const isYacht = v.type === 'yacht';
    const topSpeed =
      (isShip ? 16.5 : isGulet ? 19.5 : isYacht ? 26.5 : 35.5) +
      (usingNitro ? (isShip ? 4.0 : isGulet ? 5.5 : isYacht ? 7.5 : 10.0) : 0);
    const thrustAccel = (isShip ? 5.8 : isGulet ? 9.8 : isYacht ? 14.0 : 21.0) + (usingNitro ? 9.5 : 0);
    const turnRate = isShip ? 0.56 : isGulet ? 1.08 : isYacht ? 1.48 : 2.15;
    const revTop = isShip ? -6.2 : -9.0;

    if (anchorBrake) {
      v.speed *= Math.exp(-(isShip ? 2.1 : 3.8) * dt);
    } else if (accelIn > 0) {
      v.speed = Math.min(topSpeed, v.speed + thrustAccel * accelIn * dt);
    } else if (accelIn < 0) {
      if (v.speed > 0.5) {
        v.speed = Math.max(0, v.speed - thrustAccel * 1.45 * dt);
      } else {
        v.speed = Math.max(revTop, v.speed + thrustAccel * 0.72 * accelIn * dt);
      }
    } else {
      v.speed *= Math.exp(-(isShip ? 0.45 : 0.85) * dt);
    }

    const steerAuthority = Math.min(1, 0.22 + Math.abs(v.speed) / (isShip ? 6.0 : 4.2));
    const steerSign = v.speed >= -0.25 ? 1 : -1;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerIn * 0.65, 8, dt);
    v.rotY += steerIn * turnRate * steerAuthority * steerSign * dt;
    v.moveYaw = this.lerpAngle(v.moveYaw, v.rotY, 1 - Math.exp(-(isShip ? 2.4 : 4.5) * dt));

    const nextX = v.x + Math.sin(v.moveYaw) * v.speed * dt;
    const nextZ = v.z + Math.cos(v.moveYaw) * v.speed * dt;
    this.applyMarineBoundsAndObstacles(v, nextX, nextZ, true);

    const speedRatio = Math.min(1, Math.abs(v.speed) / Math.max(10, topSpeed));
    const swellAmp = isShip ? 0.16 : 0.11;
    const swell =
      Math.sin(this.elapsed * (1.45 + speedRatio * 1.2) + v.x * 0.08 + v.z * 0.06) * swellAmp;
    v.y = -0.22 + swell + speedRatio * (isShip ? 0.08 : 0.14);

    // Hydrodynamic trim pitch (bow lifts slightly on throttle) & inward turn bank
    const bowLift = (v.speed > 1 ? speedRatio * (isShip ? 0.025 : isGulet ? 0.045 : 0.085) : 0) + (accelIn > 0 ? 0.02 : accelIn < 0 ? -0.02 : 0);
    const wavePitch = Math.cos(this.elapsed * 1.55 + v.z * 0.07) * (isShip ? 0.01 : 0.022);
    const targetPitch = bowLift + wavePitch;
    const targetBank = -steerIn * speedRatio * (isShip ? 0.04 : isGulet ? 0.08 : 0.18);
    v.pitchAngle = THREE.MathUtils.damp(v.pitchAngle ?? 0, targetPitch, 5.5, dt);
    v.bankAngle = THREE.MathUtils.damp(v.bankAngle ?? 0, targetBank, 5.5, dt);

    // Frothy stern prop wash & bow spray particles
    if (Math.abs(v.speed) > 2.2 && Math.random() < (isShip ? 0.45 : 0.72)) {
      const sinR = Math.sin(v.rotY);
      const cosR = Math.cos(v.rotY);
      const sternDist = v.rig.halfLength * 0.96;
      const sx = v.x - sinR * sternDist + (Math.random() - 0.5) * v.rig.halfWidth * 0.7;
      const sz = v.z - cosR * sternDist + (Math.random() - 0.5) * v.rig.halfWidth * 0.7;
      this.spawnParticles(sx, -0.08, sz, isShip ? 2 : 1, 0xdff6ff, 3.2 + speedRatio * 3.8, 0.45);
      if (v.speed > 11 && !isShip && Math.random() < 0.5) {
        const bowX = v.x + sinR * (v.rig.halfLength * 0.72) + cosR * (Math.random() > 0.5 ? 1 : -1) * (v.rig.halfWidth * 0.7);
        const bowZ = v.z + cosR * (v.rig.halfLength * 0.72) - sinR * (Math.random() > 0.5 ? 1 : -1) * (v.rig.halfWidth * 0.7);
        this.spawnParticles(bowX, 0.05, bowZ, 1, 0xffffff, 4.2, 0.34);
      }
    }
  }

  private placeSkidMark(x: number, y: number, z: number, yaw: number, widthScale: number): void {
    if (this.skidMarks.length === 0) return;
    const mesh = this.skidMarks[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.skidMarks.length;
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, yaw, 0);
    mesh.scale.set(widthScale, 1, 1);
    mesh.visible = true;
  }

  private updatePlayerCarPhysics(v: VehicleEntity, dt: number): void {
    const gp = this.dualsense.state;
    const keyAccel = (this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0) -
      (this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0);
    const pedalAccel = (this.virtualGas ? 1 : 0) - (this.virtualReverse ? 1 : 0);
    const triggerAccel = gp.r2 - gp.l2;
    // Ignore slight accidental stick Y drift while mobile Gas pedal is held
    const stickAccel =
      this.virtualGas || this.virtualReverse
        ? 0
        : Math.abs(this.virtualMoveY) > 0.32
          ? this.virtualMoveY
          : 0;
    const accelIn = THREE.MathUtils.clamp(keyAccel + pedalAccel + stickAccel + triggerAccel, -1, 1);

    const keySteer = (this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0) -
      (this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0);
    const steerRaw = THREE.MathUtils.clamp(keySteer - this.virtualMoveX - gp.lx, -1, 1);
    const steerIn = Math.abs(steerRaw) < 0.08 ? 0 : steerRaw;

    const handbrake =
      this.held.has('Space') || this.virtualBrake || gp.held.has('square') || gp.held.has('r1');
    const usingNitro =
      (this.held.has('ShiftLeft') ||
        this.held.has('ShiftRight') ||
        this.virtualSprint ||
        gp.held.has('cross') ||
        gp.held.has('l3')) &&
      this.nitro > 1 &&
      accelIn > 0;

    if (usingNitro) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
      if (Math.random() < 0.7) {
        this.spawnParticles(
          v.x - Math.sin(v.rotY) * 2.4,
          v.y + 0.35,
          v.z - Math.cos(v.rotY) * 2.4,
          1,
          0x00f5d4,
          3.5,
          0.22,
        );
      }
    } else {
      this.nitro = Math.min(100, this.nitro + 14 * dt);
    }

    // Weather-dependent road grip, 6-speed gearbox torque curve & quadratic aero drag
    const dampness = Math.min(1, this.rainBlend + this.fogBlend * 0.38);
    const rainSlip = this.rainBlend;
    const baseTop = v.type === 'motorcycle' ? 36 : v.type === 'sports' ? 33 : v.type === 'muscle' ? 28.5 : 25;
    const baseAccel = v.type === 'motorcycle' ? 27 : v.type === 'sports' ? 22.5 : v.type === 'muscle' ? 19.5 : 17.5;
    const frontEnginePenalty = 1 - v.zoneDamage.front * 0.22;
    const frontAccelPenalty = 1 - v.zoneDamage.front * 0.18;
    const topSpeed =
      (baseTop + (usingNitro ? (v.type === 'motorcycle' ? 12 : 10) : 0)) * (1 - 0.04 * this.fogBlend) * frontEnginePenalty;
    const accelPower =
      (baseAccel + (usingNitro ? 16 : 0)) * (1 - 0.09 * rainSlip - 0.03 * this.fogBlend) * frontAccelPenalty;
    const brakeDecel = (v.type === 'motorcycle' ? 43 : 39) * (1 - 0.24 * rainSlip - 0.09 * this.fogBlend);

    // 6-speed automatic gearbox calculation + realistic upshift micro-dip & torque curve
    const absSpd = Math.abs(v.speed);
    const speedRatio = THREE.MathUtils.clamp(absSpd / Math.max(10, topSpeed), 0, 1.05);
    const gearThresholds = [0.17, 0.33, 0.51, 0.69, 0.85, 1.08];
    let targetGear = 6;
    for (let g = 0; g < gearThresholds.length; g++) {
      if (speedRatio <= gearThresholds[g]) {
        targetGear = g + 1;
        break;
      }
    }
    if (targetGear > v.gear && accelIn > 0.25 && v.speed > 4) {
      v.shiftDipTimer = 0.068;
      v.bodyPitchVel += 0.32;
      if (v.type === 'sports' || v.type === 'muscle' || v.type === 'motorcycle') {
        this.spawnParticles(
          v.x - Math.sin(v.rotY) * (v.type === 'motorcycle' ? 0.95 : 2.35),
          v.y + 0.34,
          v.z - Math.cos(v.rotY) * (v.type === 'motorcycle' ? 0.95 : 2.35),
          2,
          0xff9f1c,
          2.6,
          0.14,
        );
      }
    }
    v.gear = targetGear;
    if (v.shiftDipTimer > 0) {
      v.shiftDipTimer = Math.max(0, v.shiftDipTimer - dt);
    }

    const lowThreshold = targetGear === 1 ? 0 : gearThresholds[targetGear - 2];
    const highThreshold = gearThresholds[targetGear - 1];
    const gearSpan = Math.max(0.08, highThreshold - lowThreshold);
    const gearRpm = THREE.MathUtils.clamp((speedRatio - lowThreshold) / gearSpan, 0.25, 1.0);
    // Low gears launch harder; mid-high RPM pulls cleanly; higher gears settle toward aero drag limit
    const gearMulti = 1.24 - (targetGear - 1) * 0.085;
    const torqueCurve = (0.78 + 0.34 * Math.sin(gearRpm * Math.PI * 0.85)) * gearMulti;

    // Quadratic aerodynamic drag + rolling resistance
    const dragCoeff = v.type === 'suv' ? 0.0145 : v.type === 'sports' ? 0.0105 : 0.0125;
    const aeroDrag = dragCoeff * v.speed * absSpd + (absSpd > 0.2 ? Math.sign(v.speed) * (1.85 - 0.35 * rainSlip) : 0);

    if (handbrake) {
      v.speed *= Math.exp(-(3.8 - 0.95 * rainSlip) * dt);
      if (absSpd > 8 && Math.random() < 0.65) {
        this.spawnParticles(
          v.x - Math.sin(v.rotY) * 1.6,
          v.y + 0.14,
          v.z - Math.cos(v.rotY) * 1.6,
          1,
          rainSlip > 0.4 ? 0xbcd8ee : 0xbfc4cc,
          2,
          0.45,
        );
      }
    } else if (accelIn > 0) {
      const shiftFactor = v.shiftDipTimer > 0 ? 0.22 : 1.0;
      const driveForce = accelPower * accelIn * torqueCurve * shiftFactor;
      v.speed = Math.min(topSpeed, v.speed + (driveForce - Math.max(0, aeroDrag * 0.42)) * dt);
    } else if (accelIn < 0) {
      if (v.speed > 1) {
        v.speed = Math.max(0, v.speed - brakeDecel * dt);
      } else {
        v.speed = Math.max(-13, v.speed - 16 * dt);
      }
    } else {
      v.speed -= aeroDrag * dt;
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }

    // Wet road rear-tire spray mist during rain at cruising speeds
    if (rainSlip > 0.3 && Math.abs(v.speed) > 9 && Math.random() < 0.45 * rainSlip) {
      this.spawnParticles(
        v.x - Math.sin(v.rotY) * 1.7 + (Math.random() - 0.5) * 1.1,
        v.y + 0.12,
        v.z - Math.cos(v.rotY) * 1.7 + (Math.random() - 0.5) * 1.1,
        1,
        0xbad4ea,
        1.5,
        0.28,
      );
    }

    // Brake light emissive brightness
    const braking = accelIn < 0 || handbrake;
    v.rig.brakeLights.forEach((bl) => {
      (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = braking ? 2.6 : 0.45;
    });

    const targetSteer = steerIn * (0.42 / (1 + Math.abs(v.speed) * 0.018));
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 14, dt);

    // Speed-adaptive steering & weather traction (wet roads introduce cornering slip)
    const speedAbs = Math.abs(v.speed);
    const lowSpeedAuthority = speedAbs < 0.8 ? 0.35 : Math.min(1, speedAbs / 3.8);
    const highSpeedStability = 1 / (1 + speedAbs * 0.036);
    const turnDir = v.speed >= -0.2 ? 1 : -1;
    const driftBoost = handbrake ? 1.42 : 1.0;
    const weatherTurnScale = 1 - 0.1 * rainSlip - 0.04 * this.fogBlend;
    const turnAuthority = v.type === 'motorcycle' ? 3.25 : 2.55;
    const axlePullBias = (v.zoneDamage.left - v.zoneDamage.right) * 0.14;
    v.rotY +=
      (steerIn * turnAuthority + axlePullBias) *
      lowSpeedAuthority *
      highSpeedStability *
      turnDir *
      driftBoost *
      weatherTurnScale *
      dt;

    // Velocity heading tracks chassis heading crisply on dry asphalt and with progressive slip on wet roads/handbrake
    const lateralGripRate = handbrake ? 2.4 : THREE.MathUtils.lerp(14.5, 4.8, dampness);
    v.moveYaw = this.lerpAngle(v.moveYaw, v.rotY, 1 - Math.exp(-lateralGripRate * dt));

    v.x += Math.sin(v.moveYaw) * v.speed * dt;
    v.z += Math.cos(v.moveYaw) * v.speed * dt;
  }

  private getIntersectionSignalState(ix: number, iz: number, axis: 'ns' | 'ew'): 'green' | 'amber' | 'red' {
    const isEven = Math.abs(Math.round((ix + iz) / 60)) % 2 === 0;
    const t = (this.elapsed + (isEven ? 0 : 7.0)) % 14.0;
    if (axis === 'ns') {
      if (t < 5.5) return 'green';
      if (t < 7.0) return 'amber';
      return 'red';
    }
    if (t >= 7.0 && t < 12.5) return 'green';
    if (t >= 12.5) return 'amber';
    return 'red';
  }

  private applySignalMaterialState(mat: THREE.MeshStandardMaterial, state: 'green' | 'amber' | 'red'): void {
    if (state === 'green') {
      mat.color.setHex(0x2ec4b6);
      mat.emissive.setHex(0x00f5d4);
      mat.emissiveIntensity = 1.15;
    } else if (state === 'amber') {
      mat.color.setHex(0xfbbf24);
      mat.emissive.setHex(0xff9f1c);
      mat.emissiveIntensity = 1.25;
    } else {
      mat.color.setHex(0xff4d6d);
      mat.emissive.setHex(0xff2a55);
      mat.emissiveIntensity = 1.15;
    }
  }

  private updateTrafficSignals(): void {
    const mats = this.city.trafficSignalMats;
    this.applySignalMaterialState(mats.evenNS, this.getIntersectionSignalState(0, 0, 'ns'));
    this.applySignalMaterialState(mats.evenEW, this.getIntersectionSignalState(0, 0, 'ew'));
    this.applySignalMaterialState(mats.oddNS, this.getIntersectionSignalState(60, 0, 'ns'));
    this.applySignalMaterialState(mats.oddEW, this.getIntersectionSignalState(60, 0, 'ew'));
  }

  private playTrafficHorn(v: VehicleEntity, volumeBoost = 1): void {
    if (this.aiHornGlobalCooldown > 0) return;
    const refX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const refZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const dist = Math.hypot(v.x - refX, v.z - refZ);
    if (dist > 54) return;
    const atten = (1 - dist / 54) * 0.78 * volumeBoost;
    const pitch =
      v.type === 'motorcycle'
        ? 1.28
        : v.type === 'suv' || v.type === 'muscle'
          ? 0.82
          : v.type === 'sports'
            ? 1.08
            : 0.98;
    this.audio.playHorn(pitch, atten);
    this.aiHornGlobalCooldown = 0.42;
    v.trafficFlashTimer = 0.28;
    this.alertPedestriansToHorn(v.x, v.z, Math.sin(v.rotY), Math.cos(v.rotY));
  }

  private alertTrafficToDanger(dangerX: number, dangerZ: number, radius: number): void {
    for (const v of this.vehicles) {
      if (v.exploded || !v.hasDriver || v.aiRole !== 'traffic') continue;
      const d = Math.hypot(v.x - dangerX, v.z - dangerZ);
      if (d > radius) continue;
      v.trafficPanicTimer = Math.max(v.trafficPanicTimer ?? 0, 5.2 + Math.random() * 2.0);
      v.trafficWaitTimer = undefined;
      if (d < 24 && (!v.trafficHornCooldown || v.trafficHornCooldown <= 0)) {
        this.playTrafficHorn(v, 0.9);
        v.trafficHornCooldown = 2.4;
      }
    }
  }

  private alertTrafficToPlayerHorn(hx: number, hz: number): void {
    for (const v of this.vehicles) {
      if (v.exploded || !v.hasDriver || v.aiRole !== 'traffic') continue;
      if (v === this.currentVehicle) continue;
      const d = Math.hypot(v.x - hx, v.z - hz);
      if (d > 20) continue;
      if (!v.trafficHornCooldown || v.trafficHornCooldown <= 0) {
        this.playTrafficHorn(v, 0.72);
        v.trafficHornCooldown = 2.2;
      }
    }
  }

  private updateTrafficCarAI(v: VehicleEntity, dt: number): void {
    if (!v.hasDriver) {
      v.speed *= Math.exp(-3.5 * dt);
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, 0, 6, dt);
      return;
    }

    if (v.turnCooldown && v.turnCooldown > 0) {
      v.turnCooldown = Math.max(0, v.turnCooldown - dt);
    }
    if (v.trafficHornCooldown && v.trafficHornCooldown > 0) {
      v.trafficHornCooldown = Math.max(0, v.trafficHornCooldown - dt);
    }
    if (v.trafficFlashTimer && v.trafficFlashTimer > 0) {
      v.trafficFlashTimer = Math.max(0, v.trafficFlashTimer - dt);
    }
    if (v.trafficPanicTimer && v.trafficPanicTimer > 0) {
      v.trafficPanicTimer = Math.max(0, v.trafficPanicTimer - dt);
    }

    const panicked = (v.trafficPanicTimer ?? 0) > 0;
    const onExpressway = Math.abs(v.x) < 12 && v.z > 188;
    const isNS = Math.abs(v.trafficDirZ) >= Math.abs(v.trafficDirX);

    // 1. Check vehicles, player, and pedestrians ahead or rushing toward this AI car
    let blockedByTraffic = false;
    let blockedByPlayer = false;
    let playerOnFootBlocking = false;
    let blockedByPed = false;
    let emergencyYield = false;
    let bypassSteerOffset = 0;

    for (let i = 0; i < this.vehicles.length; i++) {
      const other = this.vehicles[i];
      if (other === v || other.exploded || Math.abs(other.y - v.y) > 1.9) continue;
      const dx = other.x - v.x;
      const dz = other.z - v.z;
      const along = dx * v.trafficDirX + dz * v.trafficDirZ;
      const lateralSigned = -dx * v.trafficDirZ + dz * v.trafficDirX;
      const lateral = Math.abs(lateralSigned);

      if (along > 0.4 && along < (panicked ? 6.2 : 9.4) && lateral < 2.35) {
        if (other === this.currentVehicle) {
          blockedByPlayer = true;
        } else {
          blockedByTraffic = true;
        }
      }

      // React realistically if the player car speeds toward this AI car from front or cross-lane
      if (!panicked && other === this.currentVehicle && Math.abs(other.speed) > 9.5) {
        const dist = Math.hypot(dx, dz);
        if (dist < 15.5) {
          const otherFwdX = Math.sin(other.moveYaw) * (other.speed >= 0 ? 1 : -1);
          const otherFwdZ = Math.cos(other.moveYaw) * (other.speed >= 0 ? 1 : -1);
          const closingDot = ((-dx / (dist || 1)) * otherFwdX + (-dz / (dist || 1)) * otherFwdZ);
          if (closingDot > 0.62) {
            emergencyYield = true;
            if (!v.trafficHornCooldown || v.trafficHornCooldown <= 0) {
              this.playTrafficHorn(v, 1.0);
              v.trafficHornCooldown = 1.9;
            }
          }
        }
      }
    }

    if (!this.currentVehicle && Math.abs(this.playerY - v.y) < 1.8) {
      const pdx = this.playerX - v.x;
      const pdz = this.playerZ - v.z;
      const along = pdx * v.trafficDirX + pdz * v.trafficDirZ;
      if (along > 0.6 && along < 8.4 && Math.abs(-pdx * v.trafficDirZ + pdz * v.trafficDirX) < 2.05) {
        blockedByPlayer = true;
        playerOnFootBlocking = true;
      }
    }

    if (!blockedByPlayer && !blockedByTraffic) {
      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (n.dead || Math.abs(n.y - v.y) > 1.8) continue;
        const ndx = n.x - v.x;
        const ndz = n.z - v.z;
        const along = ndx * v.trafficDirX + ndz * v.trafficDirZ;
        if (along > 0.6 && along < 7.2 && Math.abs(-ndx * v.trafficDirZ + ndz * v.trafficDirX) < 1.85) {
          blockedByPed = true;
          break;
        }
      }
    }

    // 2. Traffic Law Compliance: Stop Signs (-120/180 perimeter) & Cycling Signals (central grid)
    let waitingForLaw = false;
    if (!panicked && !onExpressway && v.aiRole === 'traffic') {
      const travelCoord = isNS ? v.z : v.x;
      const travelDir = isNS ? v.trafficDirZ : v.trafficDirX;
      const crossCoord = isNS ? v.x : v.z;
      const nearestCrossRoad = ROAD_COORDS.reduce((a, b) =>
        Math.abs(b - crossCoord) < Math.abs(a - crossCoord) ? b : a,
      );

      if (Math.abs(crossCoord - nearestCrossRoad) < 7.5) {
        // Find next intersection directly ahead along travel axis
        let aheadIntCoord: number | null = null;
        let distToIntCenter = Infinity;
        for (let ri = 0; ri < ROAD_COORDS.length; ri++) {
          const rc = ROAD_COORDS[ri];
          const signedAhead = (rc - travelCoord) * travelDir;
          if (signedAhead > 7.4 && signedAhead < 15.2 && signedAhead < distToIntCenter) {
            distToIntCenter = signedAhead;
            aheadIntCoord = rc;
          }
        }

        if (aheadIntCoord !== null) {
          const ix = isNS ? nearestCrossRoad : aheadIntCoord;
          const iz = isNS ? aheadIntCoord : nearestCrossRoad;
          const isStopSignInt = ix === -120 || ix === 180 || iz === -120 || iz === 180;

          if (isStopSignInt) {
            if (v.lastStopCoordX !== ix || v.lastStopCoordZ !== iz) {
              waitingForLaw = true;
              if (distToIntCenter <= 12.6 && Math.abs(v.speed) < 0.95) {
                if (v.trafficWaitTimer === undefined) {
                  v.trafficWaitTimer = 1.2 + (v.id % 3) * 0.35;
                } else {
                  v.trafficWaitTimer = Math.max(0, v.trafficWaitTimer - dt);
                }

                // Yield to any cross-traffic or player inside the intersection box before proceeding
                let crossBusy = false;
                for (let ci = 0; ci < this.vehicles.length; ci++) {
                  const cv = this.vehicles[ci];
                  if (cv === v || cv.exploded) continue;
                  if (Math.hypot(cv.x - ix, cv.z - iz) < 12.5) {
                    const crossDot = Math.abs(
                      Math.sin(cv.moveYaw) * v.trafficDirX + Math.cos(cv.moveYaw) * v.trafficDirZ,
                    );
                    if (crossDot < 0.55 || cv === this.currentVehicle) {
                      crossBusy = true;
                      break;
                    }
                  }
                }
                if (v.trafficWaitTimer <= 0 && !crossBusy) {
                  v.lastStopCoordX = ix;
                  v.lastStopCoordZ = iz;
                  v.trafficWaitTimer = undefined;
                  waitingForLaw = false;
                }
              }
            }
          } else {
            // Central Signalized Intersection
            const sig = this.getIntersectionSignalState(ix, iz, isNS ? 'ns' : 'ew');
            if (sig === 'red' || (sig === 'amber' && distToIntCenter > 8.8)) {
              waitingForLaw = true;
            } else {
              // Even on green, yield if cross-traffic or player car is still clearing the box
              for (let ci = 0; ci < this.vehicles.length; ci++) {
                const cv = this.vehicles[ci];
                if (cv === v || cv.exploded) continue;
                if (Math.hypot(cv.x - ix, cv.z - iz) < 8.5) {
                  const crossDot = Math.abs(
                    Math.sin(cv.moveYaw) * v.trafficDirX + Math.cos(cv.moveYaw) * v.trafficDirZ,
                  );
                  if (crossDot < 0.55) {
                    waitingForLaw = true;
                    break;
                  }
                }
              }
            }
          }
        }
      }

      // Reset stop-sign memory once safely past the intersection so future passes also stop
      if (v.lastStopCoordX !== undefined && v.lastStopCoordZ !== undefined) {
        if (Math.hypot(v.x - v.lastStopCoordX, v.z - v.lastStopCoordZ) > 16.5) {
          v.lastStopCoordX = undefined;
          v.lastStopCoordZ = undefined;
        }
      }
    }

    // 3. React to being blocked by the Player: honk, flash headlights, or cautiously creep around parked car
    let creepBypass = false;
    if (blockedByPlayer && !panicked) {
      v.trafficBlockedTimer = (v.trafficBlockedTimer ?? 0) + dt;
      if (v.trafficBlockedTimer > 0.55 && (!v.trafficHornCooldown || v.trafficHornCooldown <= 0)) {
        this.playTrafficHorn(v, 1.0);
        v.trafficHornCooldown = v.trafficBlockedTimer > 2.4 ? 2.1 + (v.id % 3) * 0.35 : 1.75;
      }
      if (
        v.trafficBlockedTimer > 2.8 &&
        !playerOnFootBlocking &&
        !waitingForLaw &&
        !blockedByPed &&
        this.currentVehicle &&
        Math.abs(this.currentVehicle.speed) < 1.25
      ) {
        creepBypass = true;
        bypassSteerOffset = -0.32;
      }
    } else {
      v.trafficBlockedTimer = Math.max(0, (v.trafficBlockedTimer ?? 0) - dt * 2);
    }

    // 4. Natural 90-degree intersection turns on downtown avenues (when not stopped for law/obstacle)
    if (!onExpressway && !waitingForLaw && (!v.turnCooldown || v.turnCooldown <= 0)) {
      let nearRoadX: number | null = null;
      let nearRoadZ: number | null = null;
      for (let ri = 0; ri < ROAD_COORDS.length; ri++) {
        const rc = ROAD_COORDS[ri];
        if (Math.abs(v.x - rc) < 3.6) nearRoadX = rc;
        if (Math.abs(v.z - rc) < 3.6) nearRoadZ = rc;
      }
      if (nearRoadX !== null && nearRoadZ !== null && Math.random() < 0.04) {
        const turnSign = Math.random() < 0.5 ? 1 : -1;
        const oldX = v.trafficDirX;
        const oldZ = v.trafficDirZ;
        const newDirX = oldZ * turnSign;
        const newDirZ = -oldX * turnSign;
        const laneOff = 3.8;
        if (Math.abs(newDirX) > 0.5) {
          v.z = nearRoadZ + (newDirX > 0 ? laneOff : -laneOff);
        } else {
          v.x = nearRoadX + (newDirZ > 0 ? laneOff : -laneOff);
        }
        v.trafficDirX = newDirX;
        v.trafficDirZ = newDirZ;
        v.turnCooldown = 4.5;
      }
    }

    const blocked =
      blockedByTraffic || blockedByPed || (blockedByPlayer && !creepBypass) || waitingForLaw || emergencyYield;
    const cruiseBase = (v.type === 'motorcycle' ? 11.4 : 9.2) + (v.id % 3) * 1.1;
    const targetSpeed = panicked ? 18.5 : creepBypass ? 4.4 : blocked ? 0 : cruiseBase;
    v.speed = THREE.MathUtils.damp(v.speed, targetSpeed, blocked ? 8.2 : panicked ? 4.2 : 2.1, dt);

    // Illuminate brake lights when stopped/decelerating; pulse headlight cone when honking
    const showBrakes = (blocked && Math.abs(v.speed) < cruiseBase * 0.85) || targetSpeed < v.speed - 1.2;
    for (let bi = 0; bi < v.rig.brakeLights.length; bi++) {
      (v.rig.brakeLights[bi].material as THREE.MeshStandardMaterial).emissiveIntensity = showBrakes ? 2.5 : 0.45;
    }
    if (v.rig.headlightCone && (v.trafficFlashTimer ?? 0) > 0) {
      v.rig.headlightCone.visible = true;
    }

    const targetYaw = Math.atan2(v.trafficDirX, v.trafficDirZ) + bypassSteerOffset + (emergencyYield ? -0.18 : 0);
    const yawDiff = Math.atan2(Math.sin(targetYaw - v.rotY), Math.cos(targetYaw - v.rotY));
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, THREE.MathUtils.clamp(yawDiff * 0.9, -0.36, 0.36), 8, dt);
    v.rotY = this.lerpAngle(v.rotY, targetYaw, 1 - Math.exp(-6.5 * dt));
    v.moveYaw = v.rotY;

    // Cruise along road and wrap/U-turn before outer limits or airport security checkpoint
    v.x += Math.sin(v.rotY) * v.speed * dt;
    v.z += Math.cos(v.rotY) * v.speed * dt;

    if (onExpressway) {
      if (v.z > 456 || v.z < 190) {
        v.trafficDirZ *= -1;
        v.x = v.trafficDirZ > 0 ? 4.2 : -4.2;
        v.z = THREE.MathUtils.clamp(v.z, 192, 454);
        v.rotY = Math.atan2(v.trafficDirX, v.trafficDirZ);
        v.moveYaw = v.rotY;
      }
    } else if (v.x > 188 || v.x < -128 || v.z > 188 || v.z < -128) {
      v.trafficDirX *= -1;
      v.trafficDirZ *= -1;
      v.x = THREE.MathUtils.clamp(v.x, -126, 186);
      v.z = THREE.MathUtils.clamp(v.z, -126, 186);
      v.rotY = Math.atan2(v.trafficDirX, v.trafficDirZ);
      v.moveYaw = v.rotY;
    }
  }

  private updatePoliceCarAI(v: VehicleEntity, dt: number): void {
    if (v.policeRamCooldown && v.policeRamCooldown > 0) {
      v.policeRamCooldown = Math.max(0, v.policeRamCooldown - dt);
    }

    if (this.wantedStars === 0) {
      v.speed *= Math.exp(-2.5 * dt);
      v.moveYaw = v.rotY;
      return;
    }

    const realPx = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const realPz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const hasVisualOrRadio =
      this.lastSightTimer < 2.5 ||
      Math.hypot(realPx - v.x, realPz - v.z) < 22 ||
      this.hasLineOfSight2D(v.x, v.z, realPx, realPz);
    const sweepAng = (v.id % 4) * (Math.PI * 0.5) + this.elapsed * 0.4;
    const tx = hasVisualOrRadio ? realPx : this.lastKnownPlayerX + Math.cos(sweepAng) * 12;
    const tz = hasVisualOrRadio ? realPz : this.lastKnownPlayerZ + Math.sin(sweepAng) * 12;
    const tvx =
      hasVisualOrRadio && this.currentVehicle ? Math.sin(this.currentVehicle.moveYaw) * this.currentVehicle.speed : 0;
    const tvz =
      hasVisualOrRadio && this.currentVehicle ? Math.cos(this.currentVehicle.moveYaw) * this.currentVehicle.speed : 0;

    const rawDx = tx - v.x;
    const rawDz = tz - v.z;
    const dist = Math.hypot(rawDx, rawDz);

    // Unstick recovery if wedged against buildings or traffic
    if (v.policeReverseTimer && v.policeReverseTimer > 0) {
      v.policeReverseTimer -= dt;
      v.speed = THREE.MathUtils.damp(v.speed, -8.5, 6, dt);
      const steerDir = v.id % 2 === 0 ? 1 : -1;
      v.rotY += steerDir * 1.9 * dt;
      v.steerAngle = steerDir * 0.38;
      v.moveYaw = v.rotY;
      v.x += Math.sin(v.rotY) * v.speed * dt;
      v.z += Math.cos(v.rotY) * v.speed * dt;
      return;
    }

    if (Math.abs(v.speed) < 1.3 && dist > 8.5 && v.hasDriver) {
      v.policeStuckTimer = (v.policeStuckTimer ?? 0) + dt;
      if (v.policeStuckTimer > 0.85) {
        v.policeReverseTimer = 0.85;
        v.policeStuckTimer = 0;
        return;
      }
    } else {
      v.policeStuckTimer = 0;
    }

    // Coordinated Pincer Lead Intercept + Separation from friendly cruisers
    const leadMult = v.id % 2 === 0 ? 1.15 : 0.45;
    const leadT = this.currentVehicle ? THREE.MathUtils.clamp((dist / 30) * leadMult, 0.1, 1.35) : 0.15;
    let aimX = tx + tvx * leadT;
    let aimZ = tz + tvz * leadT;
    if (this.currentVehicle && this.wantedStars >= 3 && dist < 20 && dist > 4.5) {
      const pRightX = Math.cos(this.currentVehicle.rotY);
      const pRightZ = -Math.sin(this.currentVehicle.rotY);
      const flank = v.id % 2 === 0 ? 2.2 : -2.2;
      aimX += pRightX * flank;
      aimZ += pRightZ * flank;
    }
    for (const other of this.vehicles) {
      if (other !== v && other.aiRole === 'police' && !other.exploded) {
        const sdx = v.x - other.x;
        const sdz = v.z - other.z;
        const sd = Math.hypot(sdx, sdz);
        if (sd > 0.1 && sd < 9.5) {
          const push = (9.5 - sd) * 0.8;
          aimX += (sdx / sd) * push;
          aimZ += (sdz / sd) * push;
        }
      }
    }

    let desiredRot = Math.atan2(aimX - v.x, aimZ - v.z);

    // Building lookahead avoidance so patrol cruisers steer smoothly around city blocks
    const probeDist = 6.8;
    const probeX = v.x + Math.sin(desiredRot) * probeDist;
    const probeZ = v.z + Math.cos(desiredRot) * probeDist;
    if (this.isPointNearBuilding(probeX, probeZ, 1.85)) {
      const leftRot = desiredRot + 0.88;
      const rightRot = desiredRot - 0.88;
      const leftBlocked = this.isPointNearBuilding(
        v.x + Math.sin(leftRot) * probeDist,
        v.z + Math.cos(leftRot) * probeDist,
        1.85,
      );
      const rightBlocked = this.isPointNearBuilding(
        v.x + Math.sin(rightRot) * probeDist,
        v.z + Math.cos(rightRot) * probeDist,
        1.85,
      );
      if (!leftBlocked && rightBlocked) {
        desiredRot = leftRot;
      } else if (!rightBlocked && leftBlocked) {
        desiredRot = rightRot;
      } else {
        desiredRot += v.id % 2 === 0 ? 1.05 : -1.05;
      }
    }

    const angleDiff = Math.atan2(Math.sin(desiredRot - v.rotY), Math.cos(desiredRot - v.rotY));
    v.steerAngle = THREE.MathUtils.clamp(angleDiff * 0.75, -0.4, 0.4);
    v.rotY = this.lerpAngle(v.rotY, desiredRot, 1 - Math.exp(-4.8 * dt));
    v.moveYaw = v.rotY;

    const playerCarSpeed = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
    const alignedForRam = Math.abs(angleDiff) < 0.42;
    let targetSpeed: number;

    if (this.currentVehicle) {
      // Aggressive vehicle pursuit & ramming escalation based on wantedStars
      const basePursuit = 19 + this.wantedStars * 2.3;
      const ramEligible = this.wantedStars >= 2 && alignedForRam && dist < 28 && dist > 3.2;
      if (this.wantedStars === 1 && playerCarSpeed < 2.8 && dist < 8.5) {
        targetSpeed = 0; // Box in & step out to arrest at 1★
      } else if (ramEligible) {
        targetSpeed = 24 + this.wantedStars * 2.4;
      } else if (dist > 14) {
        targetSpeed = basePursuit;
      } else {
        targetSpeed = this.wantedStars >= 2 ? 15 + this.wantedStars * 1.5 : 10;
      }
    } else {
      // Player is on foot: high-wanted cops may charge/ram into range, then brake & deploy officers
      if (this.wantedStars >= 3 && alignedForRam && dist > 9.5 && dist < 24 && this.playerMoveSpeed > 4.5) {
        targetSpeed = 20 + this.wantedStars * 1.6;
      } else if (dist > 14) {
        targetSpeed = 18 + this.wantedStars * 1.8;
      } else if (dist > 6.8) {
        targetSpeed = 9.5;
      } else {
        targetSpeed = 0;
      }
    }

    if (!v.hasDriver) {
      targetSpeed = 0;
    }

    v.speed = THREE.MathUtils.damp(v.speed, targetSpeed, targetSpeed > v.speed ? 3.8 : 6.2, dt);
    v.x += Math.sin(v.rotY) * v.speed * dt;
    v.z += Math.cos(v.rotY) * v.speed * dt;

    // Deploy officer(s) on foot when cruiser intercepts an on-foot or stopped-car player
    const shouldDeploy =
      v.hasDriver &&
      ((!this.currentVehicle &&
        (dist < 9.5 || (dist < 14 && (this.wantedStars <= 2 || Math.abs(v.speed) < 12)))) ||
        (this.currentVehicle && playerCarSpeed < 3.0 && dist < 10.5));
    if (shouldDeploy) {
      let footCops = 0;
      for (let ni = 0; ni < this.npcs.length; ni++) {
        const npc = this.npcs[ni];
        if (npc.role === 'police' && !npc.dead) footCops++;
      }
      const maxFootCops = Math.min(7, 1 + Math.ceil(this.wantedStars * 1.2));
      if (footCops < maxFootCops) {
        v.hasDriver = false;
        const sideX = v.x - Math.cos(v.rotY) * 2.1;
        const sideZ = v.z + Math.sin(v.rotY) * 2.1;
        const cop = this.spawnNpc('police', 0x1f355c, sideX, sideZ);
        cop.shootCooldown = this.wantedStars === 1 ? 1.5 : 0.65;
        cop.policeMode = 'chase';
        if (this.wantedStars >= 3 && footCops + 1 < maxFootCops) {
          const partner = this.spawnNpc(
            'police',
            0x182b4d,
            v.x + Math.cos(v.rotY) * 2.1,
            v.z - Math.sin(v.rotY) * 2.1,
          );
          partner.shootCooldown = 0.85;
          partner.policeMode = 'chase';
        }
      }
    }
  }

  private updateTrafficAndPeds(dt: number, checkRunOver: boolean): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    // Gun-aim threat check: when Frank aims a firearm on foot, pedestrians in line of sight panic & flee
    const playerAimingGun =
      !this.currentVehicle &&
      this.activeWeapon !== 'unarmed' &&
      this.activeWeapon !== 'knife' &&
      (this.isAiming || this.leftMouseDown || this.held.has('KeyJ') || this.virtualFire || this.dualsense.state.r2 > 0.25);
    let pFwdX = 0;
    let pFwdZ = 1;
    if (playerAimingGun) {
      this.camera.getWorldPosition(_camWorldPos);
      this.camera.getWorldDirection(_aimDir);
      pFwdX = Math.sin(this.playerRotY);
      pFwdZ = Math.cos(this.playerRotY);
    }

    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      if (n.dead) {
        n.deadTimer -= dt;
        if (n.deadTimer <= 0) {
          this.scene.remove(n.rig.group);
          this.npcs.splice(i, 1);
        }
        continue;
      }

      if (n.hitFlash > 0) {
        n.hitFlash -= dt;
        (n.rig.torsoMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
          n.hitFlash > 0 ? 0xff2222 : 0x000000,
        );
      }

      // Check vehicle run-over using accurate car OBB footprint
      if (checkRunOver && this.currentVehicle && Math.abs(this.currentVehicle.speed) > 7.2) {
        const cv = this.currentVehicle;
        if (Math.abs(n.y - cv.y) < 1.8) {
          const dx = n.x - cv.x;
          const dz = n.z - cv.z;
          const fwdX = Math.sin(cv.rotY);
          const fwdZ = Math.cos(cv.rotY);
          const rightX = Math.cos(cv.rotY);
          const rightZ = -Math.sin(cv.rotY);
          const localZ = dx * fwdX + dz * fwdZ;
          const localX = dx * rightX + dz * rightZ;
          if (Math.abs(localX) < cv.rig.halfWidth + 0.42 && Math.abs(localZ) < cv.rig.halfLength + 0.45) {
            this.damageNpc(n, 110, Math.sin(cv.moveYaw), Math.cos(cv.moveYaw));
            this.audio.playImpact(0.5);
            continue;
          }
        }
      }

      // Knockdown & Recovery State (punched NPCs fall to the ground and get back up if they survive)
      if (n.knockdownTimer > 0) {
        n.knockdownTimer -= dt;
        n.speed = 0;
        const fallT = 1 - Math.exp(-15 * dt);
        n.rig.group.rotation.x = THREE.MathUtils.lerp(n.rig.group.rotation.x, -Math.PI / 2, fallT);
        n.rig.group.position.set(n.x, THREE.MathUtils.lerp(n.rig.group.position.y, n.y + 0.16, fallT), n.z);
        n.rig.torsoGroup.rotation.x = 0;
        n.rig.leftArm.rotation.x = -0.35;
        n.rig.leftArm.rotation.z = -0.42;
        n.rig.leftElbow.rotation.x = -0.25;
        n.rig.rightArm.rotation.x = -0.35;
        n.rig.rightArm.rotation.z = 0.42;
        n.rig.rightElbow.rotation.x = -0.25;
        n.rig.leftLeg.rotation.x = 0.08;
        n.rig.rightLeg.rotation.x = -0.1;
        n.rig.leftKnee.rotation.x = 0.15;
        n.rig.rightKnee.rotation.x = 0.1;
        if (n.knockdownTimer <= 0) {
          n.knockdownTimer = 0;
          n.gettingUpTimer = 0.65;
        }
        continue;
      }

      if (n.gettingUpTimer > 0) {
        n.gettingUpTimer -= dt;
        n.speed = 0;
        const upAlpha = Math.min(1, 1 - n.gettingUpTimer / 0.65);
        n.rig.group.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2, 0, upAlpha);
        n.rig.group.position.set(n.x, THREE.MathUtils.lerp(n.y + 0.16, n.y, upAlpha), n.z);
        n.rig.torsoGroup.rotation.x = (1 - upAlpha) * 0.35;
        n.rig.leftArm.rotation.x = -(1 - upAlpha) * 0.8;
        n.rig.leftArm.rotation.z = 0;
        n.rig.rightArm.rotation.x = -(1 - upAlpha) * 0.8;
        n.rig.rightArm.rotation.z = 0;
        n.rig.leftKnee.rotation.x = (1 - upAlpha) * 0.7;
        n.rig.rightKnee.rotation.x = (1 - upAlpha) * 0.4;
        if (n.gettingUpTimer <= 0) {
          n.gettingUpTimer = 0;
          n.rig.group.rotation.x = 0;
          n.rig.group.position.set(n.x, n.y, n.z);
          if (n.role === 'pedestrian') {
            n.fleeTimer = Math.max(n.fleeTimer, 7.5);
          }
        }
        continue;
      }

      const distToPlayer = Math.hypot(px - n.x, pz - n.z);

      if (n.isMissionAlly) {
        if (this.missionCompanionInCar) {
          n.rig.group.visible = false;
          if (this.currentVehicle) {
            n.x = this.currentVehicle.x;
            n.y = this.currentVehicle.y;
            n.z = this.currentVehicle.z;
          }
          continue;
        }
        n.rig.group.visible = true;
        n.speed = 0;
        n.walkPhase = 0;
        n.rotY = Math.atan2(px - n.x, pz - n.z);
        n.rig.group.position.set(n.x, n.y, n.z);
        n.rig.group.rotation.set(0, n.rotY, 0);
        n.rig.leftArm.rotation.set(0, 0, 0);
        n.rig.rightArm.rotation.set(0, 0, 0);
        n.rig.leftLeg.rotation.set(0, 0, 0);
        n.rig.rightLeg.rotation.set(0, 0, 0);
        continue;
      }

      // Cull distant pedestrians from skeletal joint animation & rendering
      if (n.role === 'pedestrian' && distToPlayer > 165) {
        n.rig.group.visible = false;
        continue;
      }
      n.rig.group.visible = true;

      if (n.role === 'pedestrian') {
        if (playerAimingGun && distToPlayer < 30 && distToPlayer > 0.25) {
          const toNpcX = (n.x - this.playerX) / distToPlayer;
          const toNpcZ = (n.z - this.playerZ) / distToPlayer;
          const inForwardCone = distToPlayer < 14 && toNpcX * pFwdX + toNpcZ * pFwdZ > 0.9;
          const camHit = this.rayIntersectSphere(
            _camWorldPos.x,
            _camWorldPos.y,
            _camWorldPos.z,
            _aimDir.x,
            _aimDir.y,
            _aimDir.z,
            n.x,
            n.y + 1.0,
            n.z,
            2.35,
          );
          const inCamAim = camHit !== null && camHit < 36;
          if (inForwardCone || inCamAim) {
            let blockedByWall = false;
            for (const c of this.city.colliders) {
              if (
                this.rayIntersectAABB2D(
                  this.playerX,
                  this.playerZ,
                  toNpcX,
                  toNpcZ,
                  c.minX,
                  c.maxX,
                  c.minZ,
                  c.maxZ,
                  distToPlayer - 0.5,
                ) !== null
              ) {
                blockedByWall = true;
                break;
              }
            }
            if (!blockedByWall) {
              const wasCalm = n.fleeTimer <= 0.15 && n.panicTimer <= 0;
              n.dangerX = this.playerX;
              n.dangerZ = this.playerZ;
              if (wasCalm) {
                n.panicTimer = 0.72;
              }
              n.cowerTimer = 0;
              n.pedReaction = 'flee';
              n.fleeTimer = Math.max(n.fleeTimer, 6.5);
              if (wasCalm && distToPlayer < 18) {
                this.triggerNpcSpeech(n, 'panic', 'panic', true);
              }
            }
          }
        }

        if (n.panicTimer > 0) {
          n.panicTimer = Math.max(0, n.panicTimer - dt);
        }
        if (n.dodgeTimer && n.dodgeTimer > 0) {
          n.dodgeTimer = Math.max(0, n.dodgeTimer - dt);
        }
        if (n.pedWaitCooldown && n.pedWaitCooldown > 0) {
          n.pedWaitCooldown = Math.max(0, n.pedWaitCooldown - dt);
        }
        if (n.pedCrossCooldown && n.pedCrossCooldown > 0) {
          n.pedCrossCooldown = Math.max(0, n.pedCrossCooldown - dt);
        }

        // Vehicle proximity reaction: detect fast/approaching vehicles & dodge clear of lane
        let vehicleThreatTriggered = false;
        for (const veh of this.vehicles) {
          if (veh.exploded || this.isWatercraft(veh.type) || veh.type === 'jet' || veh.type === 'airliner') continue;
          const vSpd = Math.abs(veh.speed);
          if (vSpd < 1.6) continue;
          const vdx = n.x - veh.x;
          const vdz = n.z - veh.z;
          const vDistSq = vdx * vdx + vdz * vdz;
          if (vDistSq > 16 * 16) continue;

          const vDist = Math.sqrt(vDistSq);
          const fwdX = Math.sin(veh.moveYaw);
          const fwdZ = Math.cos(veh.moveYaw);
          const rightX = Math.cos(veh.moveYaw);
          const rightZ = -Math.sin(veh.moveYaw);
          const velSign = veh.speed >= 0 ? 1 : -1;
          const signedLocalZ = (vdx * fwdX + vdz * fwdZ) * velSign;
          const localX = vdx * rightX + vdz * rightZ;
          const lookAhead = Math.min(15.5, 4.2 + vSpd * 0.65);

          if (
            vSpd > 3.8 &&
            ((signedLocalZ > -0.6 && signedLocalZ < lookAhead && Math.abs(localX) < veh.rig.halfWidth + 1.85) ||
              vDist < 4.5)
          ) {
            const sideSign = Math.abs(localX) > 0.25 ? (localX >= 0 ? 1 : -1) : n.id % 2 === 0 ? 1 : -1;
            const escX = rightX * sideSign * 0.88 + fwdX * velSign * 0.32;
            const escZ = rightZ * sideSign * 0.88 + fwdZ * velSign * 0.32;
            const escLen = Math.hypot(escX, escZ) || 1;
            n.dirX = escX / escLen;
            n.dirZ = escZ / escLen;
            const wasDodging = n.pedReaction === 'dodge';
            n.dangerX = veh.x;
            n.dangerZ = veh.z;
            n.dodgeTimer = Math.max(n.dodgeTimer ?? 0, 0.72);
            n.fleeTimer = Math.max(n.fleeTimer, 2.8);
            if (n.panicTimer <= 0) n.panicTimer = 0.45;
            n.cowerTimer = 0;
            n.pedPauseTimer = 0;
            n.targetVehicleId = undefined;
            n.pedReaction = 'dodge';
            vehicleThreatTriggered = true;
            if (!wasDodging && veh === this.currentVehicle && distToPlayer < 16) {
              this.triggerNpcSpeech(n, 'traffic', 'traffic', true);
            }
            break;
          } else if (vDist < 5.2 && n.fleeTimer <= 0 && (!n.cowerTimer || n.cowerTimer <= 0)) {
            n.dangerX = veh.x;
            n.dangerZ = veh.z;
            n.pedReaction = 'alert';
            n.pedPauseTimer = Math.max(n.pedPauseTimer ?? 0, 0.45);
          }
        }

        if (n.cowerTimer && n.cowerTimer > 0) {
          n.cowerTimer = Math.max(0, n.cowerTimer - dt);
          n.speed = 0;
          n.pedReaction = 'cower';
          if (n.cowerTimer <= 0) {
            n.pedReaction = 'flee';
            n.fleeTimer = Math.max(n.fleeTimer, 4.5);
          }
        } else if (n.fleeTimer > 0) {
          n.targetVehicleId = undefined;
          n.fleeTimer -= dt;
          if (!vehicleThreatTriggered && (!n.dodgeTimer || n.dodgeTimer <= 0)) {
            const srcX = n.dangerX ?? px;
            const srcZ = n.dangerZ ?? pz;
            const fx = n.x - srcX;
            const fz = n.z - srcZ;
            const fl = Math.hypot(fx, fz) || 1;
            n.dirX = fx / fl;
            n.dirZ = fz / fl;
          }
          n.speed = (n.dodgeTimer && n.dodgeTimer > 0) ? 7.6 : n.panicTimer > 0 ? 7.4 : 6.7;
          if (n.fleeTimer <= 0) {
            n.fleeTimer = 0;
            n.pedReaction = 'none';
            n.dangerX = undefined;
            n.dangerZ = undefined;
          }
        } else {
          // Occasional pedestrian boards a nearby unoccupied parked car/bike (away from Frank) and drives into traffic
          let boarded = false;
          if (n.targetVehicleId !== undefined) {
            const tv = this.vehicles.find((veh) => veh.id === n.targetVehicleId);
            if (
              !tv ||
              tv.exploded ||
              tv.hasDriver ||
              tv === this.currentVehicle ||
              tv.aiRole !== 'none' ||
              tv.type === 'jet' ||
              tv.type === 'airliner' ||
              this.isWatercraft(tv.type) ||
              Math.hypot(tv.x - px, tv.z - pz) < 10
            ) {
              n.targetVehicleId = undefined;
            } else {
              const vx = tv.x - n.x;
              const vz = tv.z - n.z;
              const vDist = Math.hypot(vx, vz);
              if (vDist < 2.25) {
                tv.hasDriver = true;
                tv.aiRole = 'traffic';
                tv.settledOnGround = false;
                const nearestRcX = ROAD_COORDS.reduce((a, b) => (Math.abs(b - tv.x) < Math.abs(a - tv.x) ? b : a));
                const nearestRcZ = ROAD_COORDS.reduce((a, b) => (Math.abs(b - tv.z) < Math.abs(a - tv.z) ? b : a));
                if (Math.abs(tv.x - nearestRcX) <= Math.abs(tv.z - nearestRcZ)) {
                  const dir = tv.z > 0 ? -1 : 1;
                  tv.trafficDirX = 0;
                  tv.trafficDirZ = dir;
                } else {
                  const dir = tv.x > 0 ? -1 : 1;
                  tv.trafficDirX = dir;
                  tv.trafficDirZ = 0;
                }
                tv.rotY = Math.atan2(tv.trafficDirX, tv.trafficDirZ);
                tv.moveYaw = tv.rotY;
                tv.speed = 6.5;
                if (tv.rig.driverGroup) tv.rig.driverGroup.visible = true;
                if (distToPlayer < 24) this.audio.playDoorSlam();
                this.scene.remove(n.rig.group);
                this.npcs.splice(i, 1);
                boarded = true;
              } else {
                n.dirX = vx / vDist;
                n.dirZ = vz / vDist;
                n.speed = 3.0;
              }
            }
          } else if (distToPlayer > 16 && Math.random() < 0.0018) {
            let bestVeh: VehicleEntity | null = null;
            let bestDist = 14;
            for (const cand of this.vehicles) {
              if (
                cand.exploded ||
                cand.hasDriver ||
                cand === this.currentVehicle ||
                cand.aiRole !== 'none' ||
                cand.type === 'jet' ||
                cand.type === 'airliner' ||
                this.isWatercraft(cand.type) ||
                cand.type === 'police'
              ) {
                continue;
              }
              if (Math.hypot(cand.x - px, cand.z - pz) < 16) continue;
              const d = Math.hypot(cand.x - n.x, cand.z - n.z);
              if (d < bestDist) {
                bestDist = d;
                bestVeh = cand;
              }
            }
            if (bestVeh) {
              n.targetVehicleId = bestVeh.id;
            }
          }
          if (boarded) continue;

          if (n.targetVehicleId === undefined) {
            if (n.pedPauseTimer && n.pedPauseTimer > 0) {
              n.pedPauseTimer = Math.max(0, n.pedPauseTimer - dt);
              n.speed = 0;
              if (n.pedPauseTimer <= 0) {
                n.pedReaction = 'none';
                n.pedWaitCooldown = 4.5 + Math.random() * 4.0;
              }
            } else {
              n.pedReaction = 'none';
              const axis = n.pedAxis ?? 'z';
              let sign = n.pedSign ?? 1;
              const baseSpd = n.pedBaseSpeed ?? 2.35;
              n.speed = baseSpd;

              // Reverse politely before stepping into sea or out of city limits
              const aheadX = n.x + (axis === 'x' ? sign : 0) * 2.4;
              const aheadZ = n.z + (axis === 'z' ? sign : 0) * 2.4;
              if (
                aheadX < -152 ||
                aheadX > 205 ||
                aheadZ < -136 ||
                aheadZ > 515 ||
                this.getGroundHeight(aheadX, aheadZ) < 0.04
              ) {
                sign = (sign === 1 ? -1 : 1) as 1 | -1;
                n.pedSign = sign;
                n.pedCrossCooldown = 2.0;
              }

              // Structured Sidewalk Corner & Crosswalk Navigation
              const travelCoord = axis === 'z' ? n.z : n.x;
              const nearestCrossRoad = ROAD_COORDS.reduce((a, b) =>
                Math.abs(b - travelCoord) < Math.abs(a - travelCoord) ? b : a,
              );
              const distToCross = Math.abs(travelCoord - nearestCrossRoad);
              if (distToCross > 9.3 && distToCross < 11.1 && (!n.pedCrossCooldown || n.pedCrossCooldown <= 0)) {
                // Check whether a moving car is approaching the crosswalk before crossing
                let carComing = false;
                for (const cv of this.vehicles) {
                  if (cv.exploded || Math.abs(cv.speed) < 3.0) continue;
                  if (Math.hypot(cv.x - n.x, cv.z - n.z) < 17) {
                    const towardPed =
                      (n.x - cv.x) * Math.sin(cv.moveYaw) * (cv.speed >= 0 ? 1 : -1) +
                      (n.z - cv.z) * Math.cos(cv.moveYaw) * (cv.speed >= 0 ? 1 : -1);
                    if (towardPed > 0) {
                      carComing = true;
                      n.dangerX = cv.x;
                      n.dangerZ = cv.z;
                      break;
                    }
                  }
                }
                if (carComing) {
                  n.pedPauseTimer = 0.85 + Math.random() * 0.65;
                  n.pedReaction = 'alert';
                  n.speed = 0;
                } else {
                  n.pedCrossCooldown = 5.5;
                  const cornerRoll = Math.random();
                  if (cornerRoll < 0.42) {
                    n.pedAxis = axis === 'z' ? 'x' : 'z';
                    n.pedSign = Math.random() < 0.5 ? 1 : -1;
                  } else if (cornerRoll < 0.56 && (!n.pedWaitCooldown || n.pedWaitCooldown <= 0)) {
                    n.pedPauseTimer = 1.4 + Math.random() * 1.9;
                    n.speed = 0;
                  }
                }
              } else if (
                n.pedBehavior === 'stroller' &&
                (!n.pedWaitCooldown || n.pedWaitCooldown <= 0) &&
                Math.random() < 0.0025
              ) {
                n.pedPauseTimer = 1.6 + Math.random() * 2.2;
                n.speed = 0;
              }

              // Gently align toward current sidewalk lane offset (±10.2m from road centerline)
              const curAxis = n.pedAxis ?? 'z';
              const curSign = n.pedSign ?? 1;
              let steerX = curAxis === 'x' ? curSign : 0;
              let steerZ = curAxis === 'z' ? curSign : 0;
              if (n.pedBehavior !== 'plaza' && !(n.x < -130 && curAxis === 'z')) {
                const crossPos = curAxis === 'z' ? n.x : n.z;
                const nearestLaneRoad = ROAD_COORDS.reduce((a, b) =>
                  Math.abs(b - crossPos) < Math.abs(a - crossPos) ? b : a,
                );
                const targetLane = nearestLaneRoad + (crossPos >= nearestLaneRoad ? 10.2 : -10.2);
                const laneErr = THREE.MathUtils.clamp((targetLane - crossPos) * 0.28, -0.42, 0.42);
                if (curAxis === 'z') steerX = laneErr;
                else steerZ = laneErr;
              }
              const sLen = Math.hypot(steerX, steerZ) || 1;
              n.dirX = steerX / sLen;
              n.dirZ = steerZ / sLen;
            }
          }
        }
      } else if (n.role === 'police') {
        if (this.wantedStars <= 0) {
          n.policeMode = 'patrol';
          if (n.isAirportGuard && n.homeX !== undefined && n.homeZ !== undefined) {
            const hdx = n.homeX - n.x;
            const hdz = n.homeZ - n.z;
            const hDist = Math.hypot(hdx, hdz);
            if (hDist > 0.6) {
              n.dirX = hdx / hDist;
              n.dirZ = hdz / hDist;
              n.speed = 2.4;
            } else {
              n.speed = 0;
              n.rotY = n.homeRotY ?? Math.PI;
            }
          } else {
            n.speed = 1.8;
            if (Math.random() < 0.008) {
              const ang = Math.random() * Math.PI * 2;
              n.dirX = Math.sin(ang);
              n.dirZ = Math.cos(ang);
            }
          }
        } else if (distToPlayer < 82 && distToPlayer > 0.1) {
          const toPlayerX = (px - n.x) / distToPlayer;
          const toPlayerZ = (pz - n.z) / distToPlayer;
          const hasLos = this.hasLineOfSight2D(n.x, n.z, px, pz);
          const playerCarStopped = Boolean(this.currentVehicle && Math.abs(this.currentVehicle.speed) < 2.8);
          const arrestPush =
            this.wantedStars === 1 ||
            playerCarStopped ||
            (!this.currentVehicle && (this.health < 55 || this.playerMoveSpeed < 2.2));

          if (n.dodgeTimer && n.dodgeTimer > 0) {
            n.dodgeTimer = Math.max(0, n.dodgeTimer - dt);
          }

          // Combat aim-dodge: sidestep when Frank aims a gun directly at this officer
          if (
            playerAimingGun &&
            hasLos &&
            distToPlayer < 26 &&
            (!n.dodgeTimer || n.dodgeTimer <= 0) &&
            -toPlayerX * pFwdX - toPlayerZ * pFwdZ > 0.9
          ) {
            n.dodgeTimer = 0.68;
            n.dodgeDir = Math.random() > 0.5 ? 1 : -1;
          }

          // Tactical target: track live Frank on LOS or close alert, else investigate LKP sector
          const knowsPos = hasLos || distToPlayer < 14 || this.lastSightTimer < 2.4;
          const targetX = knowsPos
            ? px
            : this.lastKnownPlayerX + Math.sin((n.searchAngle ?? 0) + this.elapsed * 0.55) * 9;
          const targetZ = knowsPos
            ? pz
            : this.lastKnownPlayerZ + Math.cos((n.searchAngle ?? 0) + this.elapsed * 0.55) * 9;
          let moveAng = Math.atan2(targetX - n.x, targetZ - n.z);

          const role = n.policeRole ?? 'assault';
          if (n.dodgeTimer && n.dodgeTimer > 0.05) {
            // Lateral dodge step perpendicular to line of fire
            moveAng += (n.dodgeDir ?? 1) * (Math.PI * 0.48);
          } else if (role === 'flanker' && distToPlayer > 4.5 && distToPlayer < 26 && knowsPos) {
            // Flank wide around Frank's side to pinch escape routes
            moveAng += (n.id % 2 === 0 ? 1 : -1) * 0.58;
          } else if (role === 'suppressor' && n.hp < n.maxHp * 0.55 && hasLos && distToPlayer < 18) {
            // Low-HP suppressor seeks cover behind nearby vehicle
            let coverCar: VehicleEntity | null = null;
            let bestCov = 10;
            for (const cv of this.vehicles) {
              if (cv.exploded) continue;
              const dCov = Math.hypot(cv.x - n.x, cv.z - n.z);
              if (dCov < bestCov) {
                bestCov = dCov;
                coverCar = cv;
              }
            }
            if (coverCar) {
              const awayX = coverCar.x - (px - coverCar.x) * 0.25;
              const awayZ = coverCar.z - (pz - coverCar.z) * 0.25;
              moveAng = Math.atan2(awayX - n.x, awayZ - n.z);
            } else {
              moveAng += (n.id % 2 === 0 ? 1 : -1) * 1.15;
            }
          } else if (distToPlayer > 3.8 && distToPlayer < 18) {
            moveAng += ((n.id % 5) - 2) * 0.24;
          }

          // Steer smoothly around building corners when LOS is blocked
          const stepProbeX = n.x + Math.sin(moveAng) * 2.4;
          const stepProbeZ = n.z + Math.cos(moveAng) * 2.4;
          if (this.isPointNearBuilding(stepProbeX, stepProbeZ, 0.7)) {
            const altLeft = moveAng + 0.95;
            const altRight = moveAng - 0.95;
            const leftBlocked = this.isPointNearBuilding(
              n.x + Math.sin(altLeft) * 2.4,
              n.z + Math.cos(altLeft) * 2.4,
              0.7,
            );
            moveAng = !leftBlocked ? altLeft : altRight;
          }

          n.dirX = Math.sin(moveAng);
          n.dirZ = Math.cos(moveAng);

          const desiredStopDist = arrestPush ? 2.1 : role === 'suppressor' ? 12.5 : 8.0;
          const chaseSpeed = (n.dodgeTimer && n.dodgeTimer > 0.05 ? 7.2 : 5.9) + this.wantedStars * 0.42;
          if ((n.dodgeTimer && n.dodgeTimer > 0.05) || distToPlayer > desiredStopDist || !hasLos) {
            n.speed = chaseSpeed;
            n.policeMode = distToPlayer < 4.8 && arrestPush ? 'arrest' : 'chase';
          } else {
            n.speed = 0;
            n.policeMode = arrestPush ? 'arrest' : 'shoot';
          }

          // Keep minimal body separation when right next to on-foot Frank
          if (!this.currentVehicle && distToPlayer < 1.35) {
            const sep = (1.35 - distToPlayer) * 0.6;
            n.x -= toPlayerX * sep;
            n.z -= toPlayerZ * sep;
          }

          // Shoot at player when LOS is clear; at 1★ prioritize arrest unless Frank is armed & fleeing far
          n.shootCooldown -= dt;
          const playerArmedFleeing =
            !this.currentVehicle && this.activeWeapon !== 'unarmed' && distToPlayer > 9.5;
          const lethalAuth = this.wantedStars >= 2 || playerArmedFleeing;
          if (lethalAuth && hasLos && n.shootCooldown <= 0 && distToPlayer < 38 && !(arrestPush && distToPlayer < 3.6)) {
            const cadence = role === 'suppressor' ? 0.82 : 1.0;
            n.shootCooldown = Math.max(0.55, (1.28 - this.wantedStars * 0.14) * cadence);
            this.audio.playGunshot('pistol');
            const targetY = (this.currentVehicle ? this.currentVehicle.y + 0.85 : this.playerY + 1.0) - (n.y + 1.35);
            const dyAim = targetY / Math.max(1, distToPlayer);
            const spread = Math.max(0.05, 0.15 - this.wantedStars * 0.02);
            this.castBullet(
              n.x,
              n.y + 1.35,
              n.z,
              toPlayerX + (Math.random() - 0.5) * spread,
              dyAim + (Math.random() - 0.5) * 0.04,
              toPlayerZ + (Math.random() - 0.5) * spread,
              42,
              9 + this.wantedStars,
              0xff595e,
              false,
            );
            this.alertPedestriansToDanger(n.x, n.z, 24, 5.8, 0.55, 0.22);
            if (distToPlayer < 24 && Math.random() < 0.38) {
              this.triggerNpcSpeech(n, 'radio', 'policeCombat', false);
            }
          }
        } else {
          n.policeMode = 'chase';
          n.speed = 5.4;
          const ang = Math.atan2(this.lastKnownPlayerX - n.x, this.lastKnownPlayerZ - n.z);
          n.dirX = Math.sin(ang);
          n.dirZ = Math.cos(ang);
        }
      } else if (n.role === 'gang') {
        const engageRange = 34;
        if (distToPlayer < engageRange && distToPlayer > 0.1) {
          const tx = (px - n.x) / distToPlayer;
          const tz = (pz - n.z) / distToPlayer;
          n.dirX = tx;
          n.dirZ = tz;
          n.speed = distToPlayer > 11 ? 5.2 : 0;

          // Shoot at player (tracks elevation cleanly)
          n.shootCooldown -= dt;
          if (n.shootCooldown <= 0 && distToPlayer < 32 && this.hasLineOfSight2D(n.x, n.z, px, pz)) {
            n.shootCooldown = 1.45;
            this.audio.playGunshot('pistol');
            const targetY = (this.currentVehicle ? this.currentVehicle.y + 0.85 : this.playerY + 1.0) - (n.y + 1.35);
            const dyAim = targetY / Math.max(1, distToPlayer);
            this.castBullet(
              n.x,
              n.y + 1.35,
              n.z,
              tx + (Math.random() - 0.5) * 0.14,
              dyAim + (Math.random() - 0.5) * 0.04,
              tz + (Math.random() - 0.5) * 0.14,
              38,
              9,
              0xff595e,
              false,
            );
            this.alertPedestriansToDanger(n.x, n.z, 24, 5.8, 0.55, 0.22);
            if (distToPlayer < 24 && Math.random() < 0.42) {
              this.triggerNpcSpeech(n, 'combat', 'gang', false);
            }
          }
        } else {
          n.speed = 0;
        }
      }

      if (n.speed > 0.1) {
        n.x += n.dirX * n.speed * dt;
        n.z += n.dirZ * n.speed * dt;
        n.x = THREE.MathUtils.clamp(n.x, -155, 212);
        n.z = THREE.MathUtils.clamp(n.z, -140, this.city.playableBounds.maxZ - 8);
        n.y = this.getGroundHeight(n.x, n.z) + 0.025;
        n.rotY = Math.atan2(n.dirX, n.dirZ);
        n.walkPhase += dt * (n.speed * 2.2);
      } else {
        if (n.role === 'pedestrian') {
          if (n.pedReaction === 'alert' && n.dangerX !== undefined && n.dangerZ !== undefined) {
            n.rotY = Math.atan2(n.dangerX - n.x, n.dangerZ - n.z);
          } else {
            n.rotY = Math.atan2(n.dirX, n.dirZ);
          }
        } else {
          n.rotY =
            n.isAirportGuard && this.wantedStars <= 0 && distToPlayer > 22
              ? (n.homeRotY ?? Math.PI)
              : Math.atan2(px - n.x, pz - n.z);
        }
        n.walkPhase = 0;
      }

      // Soft NPC-vs-NPC crowd separation so pedestrians & officers do not pass straight through each other
      for (let j = i - 1; j >= 0; j--) {
        const otherNpc = this.npcs[j];
        if (otherNpc.dead || Math.abs(otherNpc.y - n.y) > 1.5) continue;
        const sdx = n.x - otherNpc.x;
        const sdz = n.z - otherNpc.z;
        const minNpcSep = 0.72;
        const dSq = sdx * sdx + sdz * sdz;
        if (dSq > 0.0001 && dSq < minNpcSep * minNpcSep) {
          const d = Math.sqrt(dSq);
          const push = (minNpcSep - d) * 0.5;
          const snx = sdx / d;
          const snz = sdz / d;
          n.x += snx * push;
          n.z += snz * push;
          otherNpc.x -= snx * push;
          otherNpc.z -= snz * push;
        }
      }

      // Solid NPC-vs-Vehicle & NPC-vs-World collision (runs even when standing so cars never clip through NPCs)
      this.resolveCircleAgainstVehicles(n.x, n.y, n.z, 0.48, null, (nx, nz, hit, hitVeh) => {
        n.x = nx;
        n.z = nz;
        if (hit && hitVeh) {
          if (Math.abs(hitVeh.speed) > 7.5 && hitVeh !== this.currentVehicle) {
            this.damageNpc(n, 75, Math.sin(hitVeh.moveYaw), Math.cos(hitVeh.moveYaw), true);
          } else if (n.speed > 0.1) {
            // Steer pedestrian smoothly around parked/stopped vehicles
            const rx = nx - hitVeh.x;
            const rz = nz - hitVeh.z;
            const rLen = Math.hypot(rx, rz) || 1;
            const tx = -rz / rLen;
            const tz = rx / rLen;
            const sign = tx * n.dirX + tz * n.dirZ >= 0 ? 1 : -1;
            n.dirX = THREE.MathUtils.lerp(n.dirX, tx * sign, 0.55);
            n.dirZ = THREE.MathUtils.lerp(n.dirZ, tz * sign, 0.55);
            const dLen = Math.hypot(n.dirX, n.dirZ) || 1;
            n.dirX /= dLen;
            n.dirZ /= dLen;
          }
        }
      });
      this.resolveCircleWorldCollisionAtHeight(n.x, n.y, n.z, 0.45, (nx, nz, hit) => {
        n.x = nx;
        n.z = nz;
        if (hit) {
          n.dirX *= -1;
          n.dirZ *= -1;
          if (n.role === 'pedestrian') {
            if (n.pedAxis === 'x') n.pedSign = (n.dirX >= 0 ? 1 : -1) as 1 | -1;
            else if (n.pedAxis === 'z') n.pedSign = (n.dirZ >= 0 ? 1 : -1) as 1 | -1;
          }
        }
      });
      n.y = this.getGroundHeight(n.x, n.z) + 0.025;

      if (distToPlayer > 78 && n.role === 'pedestrian') {
        n.rig.group.rotation.x = 0;
        n.rig.group.position.set(n.x, n.y, n.z);
        n.rig.group.rotation.y = n.rotY;
        continue;
      }

      const isCowering = n.role === 'pedestrian' && n.cowerTimer !== undefined && n.cowerTimer > 0;
      const npcMoving = !isCowering && n.speed > 0.1;
      const npcSprint = npcMoving && n.speed > 5.8;
      const swing = npcMoving ? Math.sin(n.walkPhase) * (npcSprint ? 0.78 : 0.56) : 0;
      const kneeBendL = isCowering
        ? 0.96
        : npcMoving
          ? Math.max(0, Math.sin(n.walkPhase + 0.8)) * (npcSprint ? 0.92 : 0.66)
          : 0.04;
      const kneeBendR = isCowering
        ? 0.96
        : npcMoving
          ? Math.max(0, -Math.sin(n.walkPhase + 0.8)) * (npcSprint ? 0.92 : 0.66)
          : 0.04;
      const npcBreath = Math.sin(this.elapsed * 2.2 + n.id);
      const npcBob = npcMoving ? Math.abs(Math.sin(n.walkPhase)) * (npcSprint ? 0.024 : 0.014) : 0;
      const npcHitStagger = n.hitFlash > 0 ? Math.min(1, n.hitFlash / 0.14) : 0;

      n.rig.torsoGroup.position.y = (isCowering ? 0.77 : 0.95) + npcBreath * 0.005 + npcBob;
      n.rig.torsoGroup.rotation.x = isCowering
        ? 0.48
        : (npcSprint ? 0.18 : n.speed > 3.5 ? 0.1 : npcMoving ? 0.04 : npcBreath * 0.01) - npcHitStagger * 0.18;
      n.rig.torsoGroup.rotation.y = npcMoving ? -swing * 0.13 : 0;
      n.rig.torsoGroup.rotation.z = npcMoving ? -Math.cos(n.walkPhase) * 0.032 : 0;

      if (isCowering) {
        n.rig.headGroup.rotation.y = Math.sin(this.elapsed * 6.5 + n.id) * 0.22;
        n.rig.headGroup.rotation.x = 0.28;
      } else if (n.fleeTimer > 0 && n.panicTimer <= 0 && n.role === 'pedestrian') {
        // Anxious over-the-shoulder check while sprinting away
        n.rig.headGroup.rotation.y = Math.sin(this.elapsed * 3.4 + n.id) * 0.44;
        n.rig.headGroup.rotation.x = -0.05;
      } else {
        n.rig.headGroup.rotation.y = npcMoving ? swing * 0.09 : Math.sin(this.elapsed * 0.8 + n.id) * 0.1;
        n.rig.headGroup.rotation.x = -npcHitStagger * 0.12;
      }

      n.rig.leftLeg.rotation.x = isCowering ? -0.48 : swing;
      n.rig.rightLeg.rotation.x = isCowering ? -0.48 : -swing;
      n.rig.leftKnee.rotation.x = kneeBendL;
      n.rig.rightKnee.rotation.x = kneeBendR;
      if (n.rig.leftAnkle) n.rig.leftAnkle.rotation.x = npcMoving ? -Math.sin(n.walkPhase + 0.35) * 0.32 : 0;
      if (n.rig.rightAnkle) n.rig.rightAnkle.rotation.x = npcMoving ? Math.sin(n.walkPhase + 0.35) * 0.32 : 0;

      if (isCowering) {
        // Defensive duck & shield head posture during nearby gunfire/explosions
        n.rig.leftArm.rotation.x = -2.05;
        n.rig.leftArm.rotation.z = -0.32;
        n.rig.leftElbow.rotation.x = -1.35;
        n.rig.rightArm.rotation.x = -2.05;
        n.rig.rightArm.rotation.z = 0.32;
        n.rig.rightElbow.rotation.x = -1.35;
      } else if (n.panicTimer > 0) {
        // Hands-up panic flinch before/while sprinting away
        n.rig.leftArm.rotation.x = -2.38 + Math.sin(this.elapsed * 14 + n.id) * 0.12;
        n.rig.leftArm.rotation.z = -0.24;
        n.rig.leftElbow.rotation.x = -0.45;
        n.rig.rightArm.rotation.x = -2.38 - Math.sin(this.elapsed * 14 + n.id) * 0.12;
        n.rig.rightArm.rotation.z = 0.24;
        n.rig.rightElbow.rotation.x = -0.45;
      } else {
        const aiming =
          (n.role === 'police' && this.wantedStars > 0 && (n.policeMode === 'shoot' || n.policeMode === 'arrest' || n.speed === 0)) ||
          (n.role === 'gang' && n.speed === 0);
        if (aiming) {
          n.rig.leftArm.rotation.x = -1.04;
          n.rig.leftArm.rotation.z = 0.26;
          n.rig.leftElbow.rotation.x = -0.78;
          n.rig.rightArm.rotation.x = -Math.PI * 0.44;
          n.rig.rightArm.rotation.z = 0;
          n.rig.rightElbow.rotation.x = -0.15;
        } else if (!npcMoving && (n.animVariant ?? 0) === 1 && n.role === 'pedestrian' && n.pedReaction !== 'alert') {
          // Natural wristwatch / phone glance gesture when standing still
          n.rig.leftArm.rotation.x = -0.72 + Math.sin(this.elapsed * 1.4 + n.id) * 0.05;
          n.rig.leftArm.rotation.z = 0.18;
          n.rig.leftElbow.rotation.x = -1.05;
          n.rig.rightArm.rotation.x = -npcBreath * 0.025;
          n.rig.rightArm.rotation.z = 0;
          n.rig.rightElbow.rotation.x = -0.16;
          n.rig.headGroup.rotation.x = 0.18;
        } else {
          n.rig.leftArm.rotation.x = npcMoving ? -swing * 0.72 : npcBreath * 0.025;
          n.rig.leftArm.rotation.z = 0;
          n.rig.leftElbow.rotation.x = npcMoving ? (npcSprint ? -0.78 : -0.35) : -0.14;
          n.rig.rightArm.rotation.x = npcMoving ? swing * 0.72 : -npcBreath * 0.025;
          n.rig.rightArm.rotation.z = 0;
          n.rig.rightElbow.rotation.x = npcMoving ? (npcSprint ? -0.78 : -0.35) : -0.14;
        }
      }

      n.rig.group.rotation.x = 0;
      n.rig.group.position.set(n.x, n.y, n.z);
      n.rig.group.rotation.y = n.rotY;
    }

    // Stream ambient pedestrian population around the player's current district
    this.updatePedestrianSpawner(dt, px, pz);
    this.updateAmbientDialogue(dt, px, pz);

    const trafficCount = this.vehicles.filter((v) => v.aiRole === 'traffic' && v.hasDriver && !v.exploded).length;
    if (trafficCount < 20 && Math.random() < 0.03) {
      const tTypes: VehicleType[] = ['taxi', 'muscle', 'suv', 'sports', 'motorcycle'];
      const vt = tTypes[Math.floor(Math.random() * tTypes.length)];
      const col =
        vt === 'taxi'
          ? 0xffbe0b
          : vt === 'motorcycle'
            ? 0xff2a55
            : CAR_PALETTE[Math.floor(Math.random() * CAR_PALETTE.length)];
      const alongZ = Math.random() < 0.5;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const roadLine = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
      const posAlong = -110 + Math.random() * 260;
      const vx = alongZ ? roadLine + dir * 3.8 : posAlong;
      const vz = alongZ ? posAlong : roadLine + dir * 3.8;
      if (Math.hypot(vx - px, vz - pz) > 48) {
        const rotY = alongZ ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        const nv = this.spawnVehicle(vt, col, vx, vz, rotY, 'traffic', true);
        nv.trafficDirX = alongZ ? 0 : dir;
        nv.trafficDirZ = alongZ ? dir : 0;
        nv.speed = 9.0;
      }
    }
  }

  private addWantedHeat(starsDelta: number, reason: string, heatDelta = 0): void {
    const prev = this.wantedStars;
    if (starsDelta > 0) {
      this.wantedStars = Math.min(5, this.wantedStars + starsDelta);
      this.wantedHeat = 0;
    } else if (heatDelta > 0) {
      this.wantedHeat += heatDelta;
      if (this.wantedHeat >= 100 && this.wantedStars < 5) {
        this.wantedHeat -= 100;
        this.wantedStars = Math.min(5, this.wantedStars + 1);
      }
    }
    this.wantedEvadeTimer = 0;
    this.wantedEvading = false;
    if (this.wantedStars > prev) {
      const tierLabel =
        this.wantedStars >= 5
          ? 'TAM KUŞATMA!'
          : this.wantedStars === 4
            ? 'HELİKOPTER & SWAT!'
            : this.wantedStars === 3
              ? 'YOL BARİKATLARI!'
              : '';
      this.showToast(`Aranma ${this.wantedStars}★ — ${reason} ${tierLabel}`.trim(), 'wanted');
    }
  }

  private updatePoliceSystem(dt: number): void {
    if (this.arrestToastCooldown > 0) {
      this.arrestToastCooldown = Math.max(0, this.arrestToastCooldown - dt);
    }

    if (this.wantedStars <= 0) {
      this.wantedHeat = Math.max(0, this.wantedHeat - dt * 18);
      this.wantedEvading = false;
      this.wantedEvadeTimer = 0;
      this.bustedTimer = 0;
      this.policeHeliRig.group.visible = false;
      this.policeHeliRig.spotTarget.visible = false;
      return;
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    // Count active police units & update Last-Known-Position (LKP) dispatch radio
    const policeCars = this.vehicles.filter((v) => v.aiRole === 'police' && !v.exploded);
    const policeCops = this.npcs.filter((n) => n.role === 'police' && !n.dead);

    let anySight = this.wantedStars >= 4; // Police helicopter tracks from overhead at 4+ stars
    if (!anySight) {
      for (const pc of policeCars) {
        const d = Math.hypot(pc.x - px, pc.z - pz);
        if (d < 56 && (d < 16 || this.hasLineOfSight2D(pc.x, pc.z, px, pz))) {
          anySight = true;
          break;
        }
      }
    }
    if (!anySight) {
      for (const cop of policeCops) {
        const d = Math.hypot(cop.x - px, cop.z - pz);
        if (d < 44 && (d < 12 || this.hasLineOfSight2D(cop.x, cop.z, px, pz))) {
          anySight = true;
          break;
        }
      }
    }
    if (anySight) {
      this.lastKnownPlayerX = px;
      this.lastKnownPlayerZ = pz;
      this.lastSightTimer = 0;
    } else {
      this.lastSightTimer += dt;
    }

    const desiredCars = Math.min(5, this.wantedStars);
    this.policeSpawnTimer -= dt;
    if (policeCars.length < desiredCars && this.policeSpawnTimer <= 0) {
      this.policeSpawnTimer = Math.max(3.2, 6.0 - this.wantedStars * 0.5);
      const angle = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(px + Math.cos(angle) * 76, -124, 184);
      const sz = THREE.MathUtils.clamp(pz + Math.sin(angle) * 76, -124, this.city.playableBounds.maxZ - 12);
      const vt: VehicleType = this.wantedStars >= 4 ? 'suv' : 'police';
      this.spawnVehicle(vt, 0x16213e, sx, sz, Math.atan2(px - sx, pz - sz), 'police', true);
    }

    // Also deploy foot police patrols nearby as wantedStars rises (especially when player is on foot or in narrow streets)
    const desiredFootCops = Math.min(6, this.wantedStars === 1 ? 2 : 1 + this.wantedStars);
    this.policeFootSpawnTimer -= dt;
    if (policeCops.length < desiredFootCops && this.policeFootSpawnTimer <= 0) {
      this.policeFootSpawnTimer = Math.max(2.8, 5.2 - this.wantedStars * 0.45);
      const ang = Math.random() * Math.PI * 2;
      const fx = THREE.MathUtils.clamp(px + Math.cos(ang) * 34, -135, 192);
      const fz = THREE.MathUtils.clamp(pz + Math.sin(ang) * 34, -135, this.city.playableBounds.maxZ - 12);
      if (!this.isPointNearBuilding(fx, fz, 1.0)) {
        const cop = this.spawnNpc('police', 0x1f355c, fx, fz);
        cop.policeMode = 'chase';
        cop.shootCooldown = this.wantedStars === 1 ? 1.4 : 0.75;
      }
    }

    // 3+ Stars: Deploy Police Roadblock ahead on Frank's nearest avenue
    this.roadblockTimer -= dt;
    if (this.wantedStars >= 3 && this.roadblockTimer <= 0 && policeCars.length < 6) {
      this.roadblockTimer = 22;
      const rbX = THREE.MathUtils.clamp(px + (Math.random() > 0.5 ? 58 : -58), -120, 180);
      const rbZ = ROAD_COORDS.reduce((a, b) => (Math.abs(b - pz) < Math.abs(a - pz) ? b : a));
      this.spawnVehicle('police', 0x16213e, rbX, rbZ - 2.6, Math.PI * 0.42, 'police', true);
      this.spawnVehicle('police', 0x16213e, rbX, rbZ + 2.6, -Math.PI * 0.42, 'police', true);
      const rbCop = this.spawnNpc('police', 0x1f355c, rbX + 2.5, rbZ);
      rbCop.shootCooldown = 0.6;
      rbCop.policeMode = 'chase';
      this.showToast('Dikkat Frank: İleride Polis Barikatı Kuruldu!', 'wanted');
    }

    // 4+ Stars: Police Pursuit Helicopter with spinning rotors & tracking searchlight
    if (this.wantedStars >= 4) {
      this.policeHeliRig.group.visible = true;
      this.policeHeliRig.spotTarget.visible = true;
      this.heliOrbitAngle += dt * 0.58;
      const targetHeliX = px + Math.cos(this.heliOrbitAngle) * 20;
      const targetHeliZ = pz + Math.sin(this.heliOrbitAngle) * 20;
      this.heliPos.x = THREE.MathUtils.damp(this.heliPos.x, targetHeliX, 2.2, dt);
      this.heliPos.z = THREE.MathUtils.damp(this.heliPos.z, targetHeliZ, 2.2, dt);
      this.heliPos.y = 32 + Math.sin(this.elapsed * 1.4) * 1.2;

      this.policeHeliRig.group.position.copy(this.heliPos);
      this.policeHeliRig.group.rotation.y = Math.atan2(px - this.heliPos.x, pz - this.heliPos.z);
      this.policeHeliRig.group.rotation.x = 0.14;
      this.policeHeliRig.mainRotor.rotation.y += dt * 28;
      this.policeHeliRig.tailRotor.rotation.x += dt * 34;

      const strobe = Math.sin(this.elapsed * 16) > 0;
      (this.policeHeliRig.beaconRed.material as THREE.MeshStandardMaterial).emissiveIntensity = strobe ? 3.5 : 0.2;
      (this.policeHeliRig.beaconBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = strobe ? 0.2 : 3.5;

      // Aim spotlight cone toward Frank
      this.policeHeliRig.spotTarget.position.set(px, 0.08, pz);
      this.policeHeliRig.searchlightCone.lookAt(px, 0, pz);
      this.policeHeliRig.searchlightCone.rotateX(-Math.PI / 2);
    } else {
      this.policeHeliRig.group.visible = false;
      this.policeHeliRig.spotTarget.visible = false;
    }

    let nearestCarDist = Infinity;
    for (const pc of policeCars) {
      nearestCarDist = Math.min(nearestCarDist, Math.hypot(pc.x - px, pc.z - pz));
    }
    let nearestCopDist = Infinity;
    let copsInArrestRange = 0;
    for (const cop of policeCops) {
      const d = Math.hypot(cop.x - px, cop.z - pz);
      nearestCopDist = Math.min(nearestCopDist, d);
      if (d < 4.2) copsInArrestRange++;
    }
    const nearestDist = Math.min(nearestCarDist, nearestCopDist);

    const evadeDuration = 5.0 + this.wantedStars * 0.9;
    const sightThreshold = this.wantedStars >= 4 ? 62 : 48;
    if (nearestDist > sightThreshold || (this.lastSightTimer > 4.0 && nearestDist > 26)) {
      this.wantedEvading = true;
      this.wantedEvadeTimer += dt * (this.lastSightTimer > 4.0 ? 1.25 : 1.0);
      if (this.wantedEvadeTimer >= evadeDuration) {
        this.wantedStars = 0;
        this.wantedHeat = 0;
        this.wantedEvading = false;
        this.wantedEvadeTimer = 0;
        this.showToast(getTranslations(this.language).engine.evadedToast(this.playerName), 'mission');
        for (const cop of policeCops) {
          if (cop.isAirportGuard) {
            cop.policeMode = 'patrol';
            cop.hp = cop.maxHp;
          } else {
            cop.dead = true;
          }
        }
      }
    } else {
      this.wantedEvading = false;
      this.wantedEvadeTimer = Math.max(0, this.wantedEvadeTimer - dt * 1.5);
    }

    // Active police arrest check (on foot when cornered/slow/low HP/1★ close contact, or in a stopped vehicle)
    const carSpeed = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
    const onFootArrestable =
      !this.currentVehicle &&
      nearestCopDist < 3.6 &&
      (this.playerMoveSpeed < 2.3 || this.health < 55 || (this.wantedStars === 1 && this.playerMoveSpeed < 4.6));
    const inCarArrestable =
      Boolean(this.currentVehicle) &&
      carSpeed < 2.2 &&
      (nearestCopDist < 4.2 || nearestCarDist < 5.0);

    if (onFootArrestable || inCarArrestable) {
      const arrestRate = 1 + Math.max(0, copsInArrestRange - 1) * 0.35;
      if (this.bustedTimer <= 0.05 && this.arrestToastCooldown <= 0) {
        this.arrestToastCooldown = 4.0;
        this.showToast(getTranslations(this.language).hud.bustedWarning, 'wanted');
      }
      this.bustedTimer += dt * arrestRate;
      if (this.bustedTimer >= 3.0) {
        this.triggerDeathSequence('busted');
      }
    } else {
      this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.8);
    }
  }

  private cleanupMissionEntities(): void {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.aiRole === 'missionTarget' || v.aiRole === 'convoy' || v.aiRole === 'sabotageTarget') {
        if (v === this.currentVehicle) {
          v.aiRole = 'none';
        } else {
          this.scene.remove(v.rig.group);
          this.vehicles.splice(i, 1);
        }
      }
    }
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      if (n.role === 'gang' || n.isMissionAlly) {
        this.scene.remove(n.rig.group);
        this.npcs.splice(i, 1);
      }
    }
    this.missionCompanionNpc = null;
    this.missionCompanionInCar = false;
    this.activeMissionChoice = null;
    this.missionChoiceCallback = null;
    this.finaleApproach = 'none';
    this.finaleEnding = 'none';
  }

  private startCutscene(title: string, beats: CutsceneBeat[], onComplete?: () => void): void {
    if (beats.length === 0) {
      onComplete?.();
      return;
    }
    this.clearAllInputs();
    this.aimToggled = false;
    this.isAiming = false;
    this.cutsceneActive = true;
    this.cutsceneTitle = title;
    this.cutsceneBeats = beats;
    this.cutsceneBeatIdx = 0;
    this.cutsceneBeatElapsed = 0;
    this.cutsceneOnComplete = onComplete ?? null;
    this.camCurrentPos.copy(beats[0].camFrom);
    this.camCurrentLook.copy(beats[0].lookFrom);
    this.emitHud();
  }

  private clearCutscene(): void {
    this.cutsceneActive = false;
    this.cutsceneTitle = '';
    this.cutsceneBeats = [];
    this.cutsceneBeatIdx = 0;
    this.cutsceneBeatElapsed = 0;
    this.cutsceneOnComplete = null;
  }

  private finishCutscene(): void {
    const cb = this.cutsceneOnComplete;
    this.clearCutscene();
    cb?.();
    this.emitHud();
  }

  private updateCutscene(dt: number): void {
    const beat = this.cutsceneBeats[this.cutsceneBeatIdx];
    if (!beat) {
      this.finishCutscene();
      return;
    }
    this.cutsceneBeatElapsed += dt;
    if (this.cutsceneBeatElapsed >= beat.duration) {
      this.cutsceneBeatIdx++;
      this.cutsceneBeatElapsed = 0;
      if (this.cutsceneBeatIdx >= this.cutsceneBeats.length) {
        this.finishCutscene();
      } else {
        this.emitHud();
      }
    }
  }

  public skipCutscene(): void {
    if (!this.cutsceneActive) return;
    this.justPressed.clear();
    this.finishCutscene();
  }

  private openMissionChoice(state: MissionChoiceState, onSelect: (optionId: string) => void): void {
    this.clearAllInputs();
    this.aimToggled = false;
    this.isAiming = false;
    this.activeMissionChoice = state;
    this.missionChoiceCallback = onSelect;
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public selectMissionChoice(optionId: string): void {
    if (!this.activeMissionChoice) return;
    const valid = this.activeMissionChoice.options.some((o) => o.id === optionId);
    if (!valid) return;
    const cb = this.missionChoiceCallback;
    this.activeMissionChoice = null;
    this.missionChoiceCallback = null;
    this.justPressed.clear();
    this.audio.playPickup(false);
    cb?.(optionId);
    this.emitHud();
  }

  private openFinaleApproachChoice(): void {
    this.openMissionChoice(
      {
        title: 'BÜYÜK FİNAL: YAKLAŞIM PLANI',
        subtitle:
          'Antalya Limanı kartel kasasına nasıl gireceksin? Tıpkı GTA V soygun panosundaki gibi yaklaşımın düşman sayısını ve polis alarmını belirler.',
        speaker: 'Marcus Vance · Soygun Planlama Panosu',
        options: [
          {
            id: 'subtle',
            keyLabel: 'A',
            title: 'Sessiz & Zekice (Sızma)',
            subtitle:
              'Arka kapıdan zırhlı Altın SUV\'a sız, sadece 4 gözcüyle uğraş ve aracı minimum 1★ polisle kaçır.',
            tag: 'GİZLİ SIZMA · 1★ RİSK',
            accent: 'emerald',
            rewardText: '$6.500 Pay',
          },
          {
            id: 'loud',
            keyLabel: 'B',
            title: 'Kaba Kuvvet (Ağır Baskın)',
            subtitle:
              'Ekstra zırh ve cephane desteğiyle limanı bas, 8 ağır muhafızı dağıt ve 3★ polis ablukasını yar!',
            tag: 'AĞIR ÇATIŞMA · 3★ RİSK',
            accent: 'crimson',
            rewardText: '$7.500 Pay',
          },
        ],
      },
      (choiceId) => {
        const zone = this.city.spawnPoints.gangZones[4];
        if (choiceId === 'subtle') {
          this.finaleApproach = 'subtle';
          this.missionStage = 1;
          this.mission.stageLabel = 'Plan A · Aşama 1/3';
          this.mission.reward = 6500;
          this.mission.timeLeft = 175;
          this.missionGangLeft = 4;
          for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2 + 0.4;
            this.spawnNpc('gang', 0x7f1d1d, zone.x + Math.cos(ang) * 11, zone.z + Math.sin(ang) * 11);
          }
          const goldVeh = this.spawnVehicle('suv', 0xd4af37, -52, 266, Math.PI, 'missionTarget', false);
          goldVeh.hp = 340;
          goldVeh.maxHp = 340;
          this.missionVehicleId = goldVeh.id;
          this.missionTargetPos.set(-52, 0.1, 266);
          this.missionTargetMesh.position.copy(this.missionTargetPos);
          this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
          this.missionTargetMesh.visible = true;
          this.mission.objective =
            'Plan A: Limandaki zırhlı Altın SUV\'a (Turkuaz) sızıp bin ve Güvenli Ev\'e sür!';
          this.mission.progressText = 'Altın SUV\'a Sız · 4 Gözcü';
          this.showMissionBanner('PLAN A: SESSİZ SIZMA', 'Zırhlı Altın SUV\'u sessizce limandan kaçır!', 'brief', 3.6);
        } else {
          this.finaleApproach = 'loud';
          this.missionStage = 1;
          this.mission.stageLabel = 'Plan B · Aşama 1/3';
          this.mission.reward = 7500;
          this.mission.timeLeft = 185;
          this.armor = Math.min(100, this.armor + 50);
          if (this.ownedWeapons.rifle) {
            this.ammo.rifle += 45;
          } else {
            this.ownedWeapons.smg = true;
            this.magAmmo.smg = 30;
            this.ammo.smg += 90;
            this.selectWeapon('smg');
          }
          this.missionGangLeft = 8;
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const g = this.spawnNpc('gang', 0x7f1d1d, zone.x + Math.cos(ang) * 9.5, zone.z + Math.sin(ang) * 9.5);
            if (i === 0) {
              g.hp = 220;
              g.maxHp = 220;
            }
          }
          this.spawnVehicle('sports', 0x111827, -50, 258, Math.PI, 'missionTarget', false);
          this.missionTargetPos.copy(zone);
          this.missionTargetMesh.position.copy(zone);
          this.setBeaconColor(this.missionTargetMesh, 0xff3d7f);
          this.missionTargetMesh.visible = true;
          this.mission.objective =
            'Plan B: +50 Zırh & Cephane alındı! Limandaki 8 kartel muhafızını temizle!';
          this.mission.progressText = 'Kalan Hedef: 8';
          this.showMissionBanner('PLAN B: KABA KUVVET', 'Limandaki 8 kartel muhafızını ağır ateşle ez!', 'brief', 3.6);
        }
      },
    );
  }

  private advanceFinaleToSafehouse(goldVeh: VehicleEntity | null): void {
    if (goldVeh) {
      goldVeh.aiRole = 'none';
    }
    this.missionStage = 2;
    const prefix = this.finaleApproach === 'subtle' ? 'Plan A' : 'Plan B';
    this.mission.stageLabel = `${prefix} · Aşama 2/3`;
    this.mission.progressText = 'Güvenli Ev\'e Ulaş';
    const safehouse = new THREE.Vector3(90, 0.1, -120);
    this.missionTargetPos.copy(safehouse);
    this.missionTargetMesh.position.copy(safehouse);
    this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
    this.missionTargetMesh.visible = true;
    const targetHeat = this.finaleApproach === 'subtle' ? 1 : 3;
    if (this.wantedStars < targetHeat) {
      this.addWantedHeat(
        targetHeat - this.wantedStars,
        this.finaleApproach === 'subtle' ? 'Altın Nakil Alarmı!' : 'Liman Baskını — 3★ Polis Alarmı!',
      );
    }
    this.mission.objective =
      this.finaleApproach === 'subtle'
        ? 'Altın SUV sende! Polisi atlatıp Güvenli Ev\'e (90, -120) sür!'
        : 'Liman temizlendi! 3★ Polis ablukasını yarıp Güvenli Ev\'e (90, -120) ulaş!';
    this.showToast('Altınlar güvende! Güvenli Ev\'e sür!', 'mission');
  }

  private openFinaleEndingChoice(): void {
    this.openMissionChoice(
      {
        title: 'SON KARAR: ANTALYA\'NIN KADERİ',
        subtitle:
          'Güvenli Ev\'de büyük hesaplaşma anı. GTA V finalindeki gibi bu hikayenin nasıl biteceğini kendi ellerinle seç!',
        speaker: 'Frank · Son Ultimatom',
        options: [
          {
            id: 'betrayRico',
            keyLabel: 'A',
            title: 'Rico\'yu Harca (İhanet)',
            subtitle:
              'Rico\'nun payını kendine al ve eski ortağını 3 korumasıyla birlikte Güvenli Ev önünde sustur.',
            tag: 'KARANLIK SON · +$4.000',
            accent: 'crimson',
            rewardText: '+$4.000 Ekstra',
          },
          {
            id: 'dealMarcus',
            keyLabel: 'B',
            title: 'Marcus\'u Sat (Anlaşma)',
            subtitle:
              'Kartelle gizli ateşkes imzalayıp polisi sıfırla, ardından Marcus ve 2 adamını ortadan kaldır.',
            tag: 'KİRLİ ANLAŞMA · +$5.000',
            accent: 'amber',
            rewardText: '+$5.000 Ekstra',
          },
          {
            id: 'thirdWay',
            keyLabel: 'C',
            title: 'Üçüncü Yol (Ölüm İsteği)',
            subtitle:
              'Kimseyi satma! Tam can & zırh yenilenmesiyle son 6 kişilik suikast timini dağıt ve Altın Takım\'ı aç!',
            tag: 'EFSANE SON · +$9.000',
            accent: 'emerald',
            rewardText: '+$9.000 Final',
          },
        ],
      },
      (choiceId) => {
        const safehouse = new THREE.Vector3(90, 0.1, -120);
        this.missionTargetPos.copy(safehouse);
        this.missionTargetMesh.position.copy(safehouse);
        this.setBeaconColor(this.missionTargetMesh, 0xff3d7f);
        this.missionTargetMesh.visible = true;
        this.missionStage = 4;

        // Clear lingering port enemies so only the finale showdown targets count
        for (let i = this.npcs.length - 1; i >= 0; i--) {
          if (this.npcs[i].role === 'gang') {
            this.scene.remove(this.npcs[i].rig.group);
            this.npcs.splice(i, 1);
          }
        }

        if (choiceId === 'betrayRico') {
          this.finaleEnding = 'betrayRico';
          this.mission.reward += 4000;
          this.mission.timeLeft = Math.max(this.mission.timeLeft, 95);
          this.mission.stageLabel = 'Seçenek A · İhanet';
          const spawns: [number, number][] = [
            [72, -120],
            [108, -120],
            [82, -134],
            [98, -134],
          ];
          this.missionGangLeft = spawns.length;
          spawns.forEach(([sx, sz], idx) => {
            const g = this.spawnNpc('gang', idx === 0 ? 0x9b2226 : 0x3b0d16, sx, sz);
            if (idx === 0) {
              g.hp = 240;
              g.maxHp = 240;
            }
          });
          this.mission.objective = 'Seçenek A: Rico "El Rey" ve 3 korumasını ortadan kaldır!';
          this.mission.progressText = 'Kalan Hedef: 4';
          this.showMissionBanner('SEÇENEK A: İHANET', 'Rico ve korumalarını Güvenli Ev önünde indir!', 'brief', 3.6);
        } else if (choiceId === 'dealMarcus') {
          this.finaleEnding = 'dealMarcus';
          this.mission.reward += 5000;
          this.mission.timeLeft = Math.max(this.mission.timeLeft, 95);
          this.clearPolicePursuit();
          this.mission.stageLabel = 'Seçenek B · Anlaşma';
          const spawns: [number, number][] = [
            [74, -120],
            [106, -120],
            [90, -136],
          ];
          this.missionGangLeft = spawns.length;
          spawns.forEach(([sx, sz], idx) => {
            const g = this.spawnNpc('gang', idx === 0 ? 0x1e293b : 0x334155, sx, sz);
            if (idx === 0) {
              g.hp = 260;
              g.maxHp = 260;
            }
          });
          this.mission.objective = 'Seçenek B: Polis sıfırlandı — Anlaşma için Marcus Vance ve 2 adamını sustur!';
          this.mission.progressText = 'Kalan Hedef: 3';
          this.showMissionBanner('SEÇENEK B: KİRLİ ANLAŞMA', 'Marcus Vance ve ekibini sustur, ganimeti kapat!', 'brief', 3.6);
        } else {
          this.finaleEnding = 'thirdWay';
          this.mission.reward += 9000;
          this.mission.timeLeft = Math.max(this.mission.timeLeft, 115);
          this.health = this.maxHealth;
          this.armor = 100;
          this.mission.stageLabel = 'Seçenek C · Üçüncü Yol';
          const spawns: [number, number][] = [
            [68, -120],
            [112, -120],
            [78, -134],
            [102, -134],
            [62, -128],
            [118, -128],
          ];
          this.missionGangLeft = spawns.length;
          spawns.forEach(([sx, sz], idx) => {
            const g = this.spawnNpc('gang', 0x111827, sx, sz);
            if (idx === 0) {
              g.hp = 230;
              g.maxHp = 230;
            }
          });
          this.mission.objective =
            'Seçenek C (Üçüncü Yol): Son 6 suikastçıyı temizle ve Antalya\'nın tartışmasız kralı ol!';
          this.mission.progressText = 'Kalan Hedef: 6';
          this.showMissionBanner('SEÇENEK C: ÜÇÜNCÜ YOL', 'Can & Zırh Full! Son suikast timini dağıt!', 'brief', 3.8);
        }
      },
    );
  }

  private triggerFinaleEndingCutscene(): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    this.missionTargetMesh.visible = false;
    this.clearPolicePursuit();
    if (this.currentVehicle) {
      this.currentVehicle.speed = 0;
    }

    if (this.finaleEnding === 'betrayRico') {
      this.startCutscene(
        'SEÇENEK A — TEK KRAL',
        [
          {
            duration: 3.6,
            speaker: 'Marcus Vance',
            line: 'Rico artık yok Frank... Soğukkanlı ve acımasızdın. Liman altınlarının kontrolü artık tamamen senin elinde.',
            camFrom: new THREE.Vector3(px + 10, py + 3.2, pz + 12),
            camTo: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
            lookFrom: new THREE.Vector3(px, py + 1.4, pz),
            lookTo: new THREE.Vector3(px, py + 1.5, pz),
          },
          {
            duration: 3.4,
            speaker: 'Frank',
            line: 'Bu şehirde iki patrona yer yoktu Marcus. Bedelini ödedik, şimdi yolumuza bakıyoruz.',
            camFrom: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
            camTo: new THREE.Vector3(px - 18, py + 14.0, pz + 24),
            lookFrom: new THREE.Vector3(px, py + 1.5, pz),
            lookTo: new THREE.Vector3(0, 4.0, 0),
          },
        ],
        () => this.completeMission(),
      );
    } else if (this.finaleEnding === 'dealMarcus') {
      this.startCutscene(
        'SEÇENEK B — KİRLİ ANLAŞMA',
        [
          {
            duration: 3.6,
            speaker: 'Rico "El Rey"',
            line: 'Doğru tarafı seçtin dostum. Polis dosyaları kapandı, kartel hisseleri hesabına aktı. Artık dokunulmazız.',
            camFrom: new THREE.Vector3(px + 10, py + 3.2, pz + 12),
            camTo: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
            lookFrom: new THREE.Vector3(px, py + 1.4, pz),
            lookTo: new THREE.Vector3(px, py + 1.5, pz),
          },
          {
            duration: 3.4,
            speaker: 'Frank',
            line: 'Büyük paralar büyük kararlar ister Rico. Antalya sahili artık yeni kurallarla dönecek.',
            camFrom: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
            camTo: new THREE.Vector3(px - 18, py + 14.0, pz + 24),
            lookFrom: new THREE.Vector3(px, py + 1.5, pz),
            lookTo: new THREE.Vector3(0, 4.0, 0),
          },
        ],
        () => this.completeMission(),
      );
    } else {
      this.ownedOutfits.gold = true;
      this.startCutscene(
        'SEÇENEK C — ÜÇÜNCÜ YOL: ANTALYA KRALI',
        [
          {
            duration: 3.7,
            speaker: 'Marcus Vance',
            line: 'İkimizi de satmadın ve bütün orduyu birlikte devirdik Frank! Bu gece Antalya tarihine altın harflerle yazıldı.',
            camFrom: new THREE.Vector3(px + 11, py + 3.4, pz + 12),
            camTo: new THREE.Vector3(px - 8, py + 2.9, pz + 11),
            lookFrom: new THREE.Vector3(px, py + 1.4, pz),
            lookTo: new THREE.Vector3(px, py + 1.5, pz),
          },
          {
            duration: 3.7,
            speaker: 'Frank',
            line: 'Sadakat her şeyden değerlidir Marcus. Altınlar da, şehir de artık bizim... Ama hikaye burada bitmiyor!',
            camFrom: new THREE.Vector3(px - 8, py + 2.9, pz + 11),
            camTo: new THREE.Vector3(px - 20, py + 16.0, pz + 26),
            lookFrom: new THREE.Vector3(px, py + 1.5, pz),
            lookTo: new THREE.Vector3(0, 5.0, 0),
          },
        ],
        () => {
          this.showToast('Üçüncü Yol Ödülü: Altın Takım Elbise Gardıropta Açıldı!', 'cash');
          this.completeMission();
        },
      );
    }
  }

  private advanceRomancePickup(): void {
    if (!this.mission.active || this.mission.type !== 'romance' || this.missionStage !== 1) return;
    this.missionCompanionInCar = true;
    if (this.missionCompanionNpc) {
      this.missionCompanionNpc.rig.group.visible = false;
    }
    this.missionStage = 2;
    this.mission.stageLabel = 'Aşama 2/2';
    this.missionTargetPos.set(126, 0.1, 30);
    this.missionTargetMesh.position.copy(this.missionTargetPos);
    this.setBeaconColor(this.missionTargetMesh, 0xff3d7f);
    this.missionTargetMesh.visible = true;
    this.mission.objective = 'Leyla araca bindi! Korumaları atlat ve Lara VIP Otel Suitine (Pembe İşaret) sür!';
    this.spawnNpc('gang', 0x2b2d42, -124, -36);
    this.spawnNpc('gang', 0x2b2d42, -116, -34);
    if (this.wantedStars < 1) {
      this.addWantedHeat(1, 'Kulüp Korumaları Peşinde!');
    }
    this.audio.playPickup(false);
    this.showToast('Leyla araca bindi! Tam gaz Lara VIP Suitine sür!', 'mission');
  }

  // Authentic Multi-Stage GTA Mission Campaign (Fixer Contacts, Street Race, Heists, Romance & Cutscenes)
  private startNextMission(): void {
    this.cleanupMissionEntities();
    this.missionCounter++;
    const idx = ((this.missionCounter - 1) % TOTAL_MISSIONS) + 1;
    this.missionBeaconMesh.visible = false;
    this.missionStage = 1;
    this.raceCheckpoints = [];
    this.raceCheckpointIdx = 0;

    if (idx === 1) {
      // Görev 1: Sıcak Teslimat (Rico) — 2 stages: Pick up stash on West Ave -> Outrun 1* cops to Pier
      const depot = new THREE.Vector3(-120, 0.1, -90);
      this.missionTargetPos.copy(depot);
      this.missionTargetMesh.position.copy(depot);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 1,
        totalMissions: TOTAL_MISSIONS,
        type: 'delivery',
        title: 'Sıcak Teslimat',
        contactName: 'Rico "El Rey"',
        stageLabel: 'Aşama 1/2',
        objective: 'Kuzeybatı Sahil Caddesindeki (Sarı İşaret) paketi al!',
        timeLeft: 75,
        reward: 650,
      };
      this.showMissionBanner('RİCO: SICAK TESLİMAT', 'Depodaki paketi al ve İskele teknesine ulaştır.', 'brief', 3.8);
    } else if (idx === 2) {
      // Görev 2: Turuncu GT-X (Elena Vega) — Guarded VIP sports car theft + opening cutscene
      const spawnSpot = this.city.spawnPoints.gangZones[1];
      const car = this.spawnVehicle('sports', 0xff5400, spawnSpot.x, spawnSpot.z, 0, 'missionTarget', false);
      this.missionVehicleId = car.id;
      this.spawnNpc('gang', 0x2b2d42, spawnSpot.x + 3.2, spawnSpot.z + 2.2);
      this.spawnNpc('gang', 0x2b2d42, spawnSpot.x - 3.2, spawnSpot.z - 2.2);
      this.missionTargetPos.set(spawnSpot.x, 0.1, spawnSpot.z);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 2,
        totalMissions: TOTAL_MISSIONS,
        type: 'hijack',
        title: 'Turuncu GT-X',
        contactName: 'Elena Vega',
        stageLabel: 'Aşama 1/2',
        objective: 'Korumalı Antalya GT-X aracını çal! (Hedef Sarı İşaret)',
        timeLeft: 95,
        reward: 950,
      };
      this.startCutscene(
        'TURUNCU GT-X',
        [
          {
            duration: 3.3,
            speaker: 'Elena Vega',
            line: 'Frank, hedefteki özel Turuncu GT-X otel önünde park halinde. Başında silahlı korumalar bekliyor.',
            camFrom: new THREE.Vector3(spawnSpot.x + 14, 5.2, spawnSpot.z + 15),
            camTo: new THREE.Vector3(spawnSpot.x - 10, 3.6, spawnSpot.z + 11),
            lookFrom: new THREE.Vector3(spawnSpot.x, 1.3, spawnSpot.z),
            lookTo: new THREE.Vector3(spawnSpot.x, 1.1, spawnSpot.z),
          },
          {
            duration: 3.0,
            speaker: 'Frank',
            line: 'Korumalar benim için sorun değil Elena. GT-X birkaç dakika içinde Konyaaltı İskelesinde olacak.',
            camFrom: new THREE.Vector3(this.playerX + 4.5, this.playerY + 2.5, this.playerZ + 4.5),
            camTo: new THREE.Vector3(this.playerX - 3.5, this.playerY + 2.1, this.playerZ + 4.0),
            lookFrom: new THREE.Vector3(this.playerX, this.playerY + 1.4, this.playerZ),
            lookTo: new THREE.Vector3(spawnSpot.x, 1.5, spawnSpot.z),
          },
        ],
        () => this.showMissionBanner('ELENA VEGA: TURUNCU GT-X', 'Otel önündeki korumaları aş ve GT-X\'i kaçır.', 'brief', 3.4),
      );
    } else if (idx === 3) {
      // Görev 3: Kızıl Sokak Baskını (Marcus Vance) — Eliminate 6 gangsters -> Escape 2* cops to Safehouse
      const zone = this.city.spawnPoints.gangZones[0];
      this.missionGangLeft = 6;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const g = this.spawnNpc('gang', 0x8f2436, zone.x + Math.cos(ang) * 7.5, zone.z + Math.sin(ang) * 7.5);
        if (i === 0) {
          g.hp = 175;
          g.maxHp = 175;
        }
      }
      this.missionTargetPos.copy(zone);
      this.missionTargetMesh.position.copy(zone);
      this.setBeaconColor(this.missionTargetMesh, 0xff3d7f);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 3,
        totalMissions: TOTAL_MISSIONS,
        type: 'gang',
        title: 'Kızıl Sokak Baskını',
        contactName: 'Marcus Vance',
        stageLabel: 'Aşama 1/2',
        objective: 'Sahildeki Vagos çetesini (Kırmızı İşaret) ve liderini yok et!',
        timeLeft: 105,
        reward: 1200,
        progressText: 'Kalan Hedef: 6',
      };
      this.showMissionBanner('MARCUS: KIZIL SOKAK BASKINI', 'Sahil çetesini temizle, sonra Güvenli Eve kaç.', 'brief', 3.8);
    } else if (idx === 4) {
      // Görev 4: Gece Yarısı Hızı (Elena Vega) — Classic GTA 6-Checkpoint Street Race!
      this.raceCheckpoints = [
        new THREE.Vector3(-120, 0.1, -60),
        new THREE.Vector3(0, 0.1, -60),
        new THREE.Vector3(60, 0.1, 0),
        new THREE.Vector3(0, 0.1, 60),
        new THREE.Vector3(-120, 0.1, 0),
        new THREE.Vector3(-218, 0.25, 0),
      ];
      this.raceCheckpointIdx = 0;
      this.missionTargetPos.copy(this.raceCheckpoints[0]);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 4,
        totalMissions: TOTAL_MISSIONS,
        type: 'race',
        title: 'Gece Yarısı Hızı',
        contactName: 'Elena Vega',
        stageLabel: 'Bölüm 1/6',
        objective: 'Bir araca atla ve ilk sokak yarış kontrol noktasına gir!',
        timeLeft: 95,
        reward: 1450,
        progressText: 'Kontrol Noktası: 0/6',
      };
      this.showMissionBanner('ELENA: GECE YARISI HIZI', '6 kontrol noktasını süre bitmeden arka arkaya geç!', 'brief', 3.8);
    } else if (idx === 5) {
      // Görev 5: Zırhlı Konvoy (Rico) — Hijack moving armored SUV -> 3* Escape to Pier
      const convoyCar = this.spawnVehicle('suv', 0x2b2d42, 60, -90, 0, 'convoy', true);
      convoyCar.trafficDirX = 0;
      convoyCar.trafficDirZ = 1;
      convoyCar.speed = 11.5;
      this.missionVehicleId = convoyCar.id;
      this.missionTargetPos.set(convoyCar.x, 0.1, convoyCar.z);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 5,
        totalMissions: TOTAL_MISSIONS,
        type: 'convoy',
        title: 'Zırhlı Konvoy Soygunu',
        contactName: 'Rico "El Rey"',
        stageLabel: 'Aşama 1/2',
        objective: 'Hareket halindeki zırhlı SUV konvoyunu durdur ve gasp et!',
        timeLeft: 100,
        reward: 1800,
      };
      this.showMissionBanner('RİCO: ZIRHLI KONVOY', 'Para taşıyan zırhlı SUV\'u kes, çal ve İskeleye götür.', 'brief', 3.8);
    } else if (idx === 6) {
      // Görev 6: Büyük Antalya Soygunu (Marcus & Elena) — 3-Stage Grand Heist + Opening Cutscene!
      const bankSpot = new THREE.Vector3(60, 0.1, 0);
      this.spawnNpc('gang', 0x1b263b, bankSpot.x + 3.5, bankSpot.z - 2.5);
      this.spawnNpc('gang', 0x1b263b, bankSpot.x - 3.5, bankSpot.z + 2.5);
      this.missionTargetPos.copy(bankSpot);
      this.missionTargetMesh.position.copy(bankSpot);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 6,
        totalMissions: TOTAL_MISSIONS,
        type: 'heist',
        title: 'Büyük Antalya Soygunu',
        contactName: 'Marcus & Elena',
        stageLabel: 'Aşama 1/3',
        objective: 'Merkez Banka kapısına (Sarı İşaret) git ve kasa girişini ele geçir!',
        timeLeft: 135,
        reward: 3500,
      };
      this.startCutscene(
        'BÜYÜK ANTALYA SOYGUNU',
        [
          {
            duration: 3.4,
            speaker: 'Marcus Vance',
            line: 'Merkez Banka kasası bugün ağzına kadar dolu Frank. Girişteki muhafızları indir ve içeri sız.',
            camFrom: new THREE.Vector3(bankSpot.x - 16, 8.5, bankSpot.z - 16),
            camTo: new THREE.Vector3(bankSpot.x + 12, 4.2, bankSpot.z + 12),
            lookFrom: new THREE.Vector3(bankSpot.x, 2.2, bankSpot.z),
            lookTo: new THREE.Vector3(bankSpot.x, 1.4, bankSpot.z),
          },
          {
            duration: 3.2,
            speaker: 'Elena Vega',
            line: 'Kasayı boşalttığın an 4★ polis takibi başlayacak. Boyahaneye uğrayıp İskele teknesine kaç!',
            camFrom: new THREE.Vector3(bankSpot.x + 12, 4.2, bankSpot.z + 12),
            camTo: new THREE.Vector3(bankSpot.x + 2, 16.0, bankSpot.z + 26),
            lookFrom: new THREE.Vector3(bankSpot.x, 1.4, bankSpot.z),
            lookTo: new THREE.Vector3(-40, 3.0, -10),
          },
        ],
        () => this.showMissionBanner('BÜYÜK ANTALYA SOYGUNU', 'Banka kasasını patlat, 4★ polisten sıyrıl ve İskele teknesine kaç!', 'brief', 3.8),
      );
    } else if (idx === 7) {
      // Görev 7: Lara Gece Randevusu (Leyla Nova) — ONLY romantic/nightlife story mission + Intro & Outro Cutscenes
      const cabrio = this.spawnVehicle('sports', 0xe11d48, -120, -14, 0, 'missionTarget', false);
      this.missionVehicleId = cabrio.id;
      const leyla = this.spawnNpc('pedestrian', 0xe11d48, -123.5, -18);
      leyla.isMissionAlly = true;
      leyla.speed = 0;
      this.missionCompanionNpc = leyla;
      this.missionCompanionInCar = false;
      this.missionTargetPos.set(-120, 0.1, -14);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xff3d7f);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 7,
        totalMissions: TOTAL_MISSIONS,
        type: 'romance',
        title: 'Lara Gece Randevusu',
        contactName: 'Leyla Nova',
        stageLabel: 'Aşama 1/2',
        objective: 'Kulüp önündeki kırmızı spor araca bin ve Leyla\'yı al!',
        timeLeft: 120,
        reward: 2400,
      };
      this.startCutscene(
        'LARA GECE RANDEVUSU',
        [
          {
            duration: 3.6,
            speaker: 'Leyla Nova',
            line: 'Sonunda kulüpten sıvışabildim Frank... Kıskanç korumalar peşime düşmeden beni Lara\'daki VIP suite götür.',
            camFrom: new THREE.Vector3(-116, 3.1, -13),
            camTo: new THREE.Vector3(-129, 2.3, -15),
            lookFrom: new THREE.Vector3(-123.5, 1.45, -18),
            lookTo: new THREE.Vector3(-123.5, 1.35, -18),
          },
          {
            duration: 3.4,
            speaker: 'Frank',
            line: 'Atla Leyla. Bu gece korumaları arkamızda bırakıp şehrin en özel manzarasına çıkıyoruz.',
            camFrom: new THREE.Vector3(-128, 2.5, -26),
            camTo: new THREE.Vector3(-115, 2.7, -21),
            lookFrom: new THREE.Vector3(-124, 1.3, -21),
            lookTo: new THREE.Vector3(-120, 1.1, -14),
          },
        ],
        () => this.showMissionBanner('LEYLA NOVA: LARA GECE RANDEVUSU', 'Kırmızı spor araca bin ve Leyla\'yı Lara VIP Suite ulaştır.', 'brief', 3.6),
      );
    } else if (idx === 8) {
      // Görev 8: Akdeniz Yat Baskını (Kaptan Bora) — Offshore speedboat smuggling heist + Opening Cutscene
      const boat = this.spawnVehicle('speedboat', 0xf8fafc, -210, -10, -Math.PI / 2, 'missionTarget', false);
      this.missionVehicleId = boat.id;
      const offshoreSpot = new THREE.Vector3(-320, 0.2, -92);
      this.missionTargetPos.copy(offshoreSpot);
      this.missionTargetMesh.position.copy(offshoreSpot);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 8,
        totalMissions: TOTAL_MISSIONS,
        type: 'yacht',
        title: 'Akdeniz Yat Baskını',
        contactName: 'Kaptan Bora',
        stageLabel: 'Aşama 1/2',
        objective: 'İskeledeki sürat teknesine bin ve açık denizdeki kaçakçı sandığını (Sarı) al!',
        timeLeft: 125,
        reward: 2800,
      };
      this.startCutscene(
        'AKDENİZ YAT BASKINI',
        [
          {
            duration: 3.4,
            speaker: 'Kaptan Bora',
            line: 'Açık denizdeki kaçakçı noktasına bırakılan değerli sandık seni bekliyor. İskeledeki sürat teknesini al!',
            camFrom: new THREE.Vector3(-194, 4.5, 6),
            camTo: new THREE.Vector3(-235, 6.2, -24),
            lookFrom: new THREE.Vector3(-210, 1.0, -10),
            lookTo: new THREE.Vector3(-320, 0.6, -92),
          },
          {
            duration: 3.2,
            speaker: 'Kaptan Bora',
            line: 'Sandığı kaptığın anda sahil güvenlik 2★ alarm verecek. Tam gaz Kaleiçi Yat Limanı\'na dön!',
            camFrom: new THREE.Vector3(-235, 6.2, -24),
            camTo: new THREE.Vector3(-206, 5.2, -55),
            lookFrom: new THREE.Vector3(-320, 0.6, -92),
            lookTo: new THREE.Vector3(-198, 1.2, -68),
          },
        ],
        () => this.showMissionBanner('KAPTAN BORA: AKDENİZ YAT BASKINI', 'Açık denizdeki paketi al ve Kaleiçi Yat Limanı\'na getir.', 'brief', 3.6),
      );
    } else if (idx === 9) {
      // Görev 9: Pistten Kaçış (Marcus Vance) — Airport Jet Escape + Intro & Outro Cutscenes
      const jet = this.spawnVehicle('jet', 0xf8fafc, 18, 558, -Math.PI / 2, 'missionTarget', false);
      this.missionVehicleId = jet.id;
      this.missionTargetPos.set(18, 0.1, 558);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 9,
        totalMissions: TOTAL_MISSIONS,
        type: 'airport',
        title: 'Pistten Kaçış',
        contactName: 'Marcus Vance',
        stageLabel: 'Aşama 1/2',
        objective: 'Havalimanı pistindeki beyaz özel jete (Sarı İşaret) bin!',
        timeLeft: 145,
        reward: 4500,
      };
      this.startCutscene(
        'PİSTTEN KAÇIŞ',
        [
          {
            duration: 3.5,
            speaker: 'Marcus Vance',
            line: 'Büyük hava operasyonu Frank! Antalya Havalimanı güvenlik kapısından geç ve pistteki VIP jeti ele geçir!',
            camFrom: new THREE.Vector3(-18, 8.5, 472),
            camTo: new THREE.Vector3(24, 9.5, 535),
            lookFrom: new THREE.Vector3(0, 2.5, 515),
            lookTo: new THREE.Vector3(18, 2.2, 558),
          },
          {
            duration: 3.3,
            speaker: 'Marcus Vance',
            line: 'Kokpite oturduğun an 4★ alarm çalacak. Havalan, 60m irtifaya çık ve Akdeniz üzerinde izini kaybettir!',
            camFrom: new THREE.Vector3(38, 6.2, 545),
            camTo: new THREE.Vector3(-12, 12.0, 582),
            lookFrom: new THREE.Vector3(18, 2.2, 558),
            lookTo: new THREE.Vector3(-85, 8.0, 540),
          },
        ],
        () => this.showMissionBanner('MARCUS VANCE: PİSTTEN KAÇIŞ', 'VIP jete bin, kalkış yap ve Akdeniz semalarında izini kaybettir!', 'brief', 3.8),
      );
    } else if (idx === 10) {
      // Görev 10: Toros Kaçakçı Araçları (Elena Vega) — Sabotage 3 guarded smuggling vehicles + Opening Cutscene
      const targets: { type: 'suv' | 'muscle'; color: number; x: number; z: number; rotY: number }[] = [
        { type: 'suv', color: 0x3f3f46, x: 120, z: -60, rotY: 0 },
        { type: 'muscle', color: 0x7f1d1d, x: 60, z: 120, rotY: Math.PI / 2 },
        { type: 'suv', color: 0x1e293b, x: -60, z: 280, rotY: Math.PI },
      ];
      targets.forEach((t) => {
        const veh = this.spawnVehicle(t.type, t.color, t.x, t.z, t.rotY, 'sabotageTarget', false);
        veh.hp = 110;
        veh.maxHp = 110;
        this.spawnNpc('gang', 0x3b1d2a, t.x + 3.2, t.z + 2.4);
      });
      this.missionSabotageLeft = targets.length;
      this.missionTargetPos.set(targets[0].x, 0.1, targets[0].z);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xff3d7f);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 10,
        totalMissions: TOTAL_MISSIONS,
        type: 'sabotage',
        title: 'Toros Kaçakçı Araçları',
        contactName: 'Elena Vega',
        stageLabel: 'Hedef 3 Araç',
        objective: 'Şehre dağılmış 3 kaçakçı aracını (Kırmızı İşaret) patlat!',
        timeLeft: 135,
        reward: 3200,
        progressText: 'Kalan Kaçakçı Aracı: 3',
      };
      this.startCutscene(
        'TOROS KAÇAKÇI ARAÇLARI',
        [
          {
            duration: 3.3,
            speaker: 'Elena Vega',
            line: 'Toros şebekesi şehre üç zırhlı sevkiyat aracı soktu Frank. Korumaları indir ve araçların üçünü de imha et.',
            camFrom: new THREE.Vector3(targets[0].x + 15, 5.5, targets[0].z + 16),
            camTo: new THREE.Vector3(targets[0].x - 11, 3.8, targets[0].z + 11),
            lookFrom: new THREE.Vector3(targets[0].x, 1.3, targets[0].z),
            lookTo: new THREE.Vector3(targets[0].x, 1.1, targets[0].z),
          },
          {
            duration: 3.1,
            speaker: 'Frank',
            line: 'İlk konvoy noktası haritada işaretli. Bu gece hurdadan başka bir şey kalmayacak Elena.',
            camFrom: new THREE.Vector3(this.playerX + 5.5, this.playerY + 2.6, this.playerZ + 5.5),
            camTo: new THREE.Vector3(this.playerX - 4.0, this.playerY + 2.2, this.playerZ + 4.5),
            lookFrom: new THREE.Vector3(this.playerX, this.playerY + 1.4, this.playerZ),
            lookTo: new THREE.Vector3(targets[0].x, 2.0, targets[0].z),
          },
        ],
        () => this.showMissionBanner('ELENA VEGA: TOROS KAÇAKÇILARI', '3 kaçakçı aracını patlat ve şebekenin sevkiyatını durdur!', 'brief', 3.6),
      );
    } else if (idx === 11) {
      // Görev 11: Tünektepe Dağ Rallisi (Kaptan Bora) — 5-Checkpoint Mount Solaris Uphill Rally + Opening Cutscene
      this.spawnVehicle('suv', 0x059669, 4, -124, Math.PI, 'none', false);
      const trailCoords: [number, number][] = [
        [0, -152],
        [24, -176],
        [30, -206],
        [10, -228],
        [-12, -238],
      ];
      this.raceCheckpoints = trailCoords.map(
        ([cx, cz]) => new THREE.Vector3(cx, this.getGroundHeight(cx, cz) + 0.15, cz),
      );
      this.raceCheckpointIdx = 0;
      this.missionTargetPos.copy(this.raceCheckpoints[0]);
      this.missionTargetMesh.position.copy(this.missionTargetPos);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = true;
      this.mission = {
        active: true,
        index: 11,
        totalMissions: TOTAL_MISSIONS,
        type: 'race',
        title: 'Tünektepe Dağ Rallisi',
        contactName: 'Kaptan Bora',
        stageLabel: 'Bölüm 1/5',
        objective: 'Yanındaki 4x4 SUV araca bin ve Tünektepe dağ kontrol noktalarına tırman!',
        timeLeft: 105,
        reward: 3600,
        progressText: 'Kontrol Noktası: 0/5',
      };
      const summitPt = this.raceCheckpoints[this.raceCheckpoints.length - 1];
      this.startCutscene(
        'TÜNEKTEPE DAĞ RALLİSİ',
        [
          {
            duration: 3.3,
            speaker: 'Kaptan Bora',
            line: 'Zirvedeki ekipmanları süre dolmadan yukarı taşımamız lazım Frank. Çıkışta senin için hazır bir 4x4 bıraktım!',
            camFrom: new THREE.Vector3(11, 3.8, -118),
            camTo: new THREE.Vector3(-4, 5.2, -138),
            lookFrom: new THREE.Vector3(4, 1.3, -124),
            lookTo: new THREE.Vector3(0, 6.0, -158),
          },
          {
            duration: 3.3,
            speaker: 'Kaptan Bora',
            line: 'Beş keskin virajı geçip Tünektepe zirvesine ulaş! Nitroya yüklen ama uçuruma dikkat et.',
            camFrom: new THREE.Vector3(28, 28, -184),
            camTo: new THREE.Vector3(6, summitPt.y + 12, -214),
            lookFrom: new THREE.Vector3(24, this.getGroundHeight(24, -176) + 2, -176),
            lookTo: new THREE.Vector3(summitPt.x, summitPt.y + 2.5, summitPt.z),
          },
        ],
        () => this.showMissionBanner('KAPTAN BORA: DAĞ RALLİSİ', '4x4 SUV ile 5 dağ kontrol noktasını geç ve zirveye çık!', 'brief', 3.6),
      );
    } else {
      // Görev 12: Antalya İmparatorluğu (GTA V Style Multi-Choice Finale — Approach Plan + Ending A/B/C)
      const zone = this.city.spawnPoints.gangZones[4];
      this.finaleApproach = 'none';
      this.finaleEnding = 'none';
      this.missionStage = 0;
      this.missionTargetPos.copy(zone);
      this.missionTargetMesh.position.copy(zone);
      this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
      this.missionTargetMesh.visible = false;
      this.mission = {
        active: true,
        index: 12,
        totalMissions: TOTAL_MISSIONS,
        type: 'finale',
        title: 'Antalya İmparatorluğu',
        contactName: 'Marcus & Rico',
        stageLabel: 'Planlama',
        objective: 'Soygun yaklaşımını seç: Gizli Sızma veya Kaba Kuvvet!',
        timeLeft: 185,
        reward: 6500,
        progressText: 'Plan Seçiliyor...',
      };
      this.startCutscene(
        'ANTALYA İMPARATORLUĞU — BÜYÜK FİNAL',
        [
          {
            duration: 3.4,
            speaker: 'Rico "El Rey"',
            line: 'Büyük gün geldi Frank! Kartelin zırhlı altın nakliyatı Güney Limanı\'na yanaştı.',
            camFrom: new THREE.Vector3(zone.x - 18, 7.5, zone.z - 18),
            camTo: new THREE.Vector3(zone.x + 15, 5.2, zone.z + 15),
            lookFrom: new THREE.Vector3(zone.x, 1.5, zone.z),
            lookTo: new THREE.Vector3(zone.x, 1.5, zone.z),
          },
          {
            duration: 3.4,
            speaker: 'Marcus Vance',
            line: 'İki planımız var: Ya arka kapıdan sessizce Altın SUV\'u çalarsın, ya da ağır ateşle limanı basarsın. Karar senin!',
            camFrom: new THREE.Vector3(zone.x + 15, 5.2, zone.z + 15),
            camTo: new THREE.Vector3(zone.x - 6, 15.0, zone.z + 26),
            lookFrom: new THREE.Vector3(zone.x, 1.5, zone.z),
            lookTo: new THREE.Vector3(90, 4.0, -120),
          },
        ],
        () => this.openFinaleApproachChoice(),
      );
    }
    this.audio.playPickup(false);
    this.emitHud();
  }

  private updateAirportSecurity(dt: number): void {
    const sec = this.city.airportSecurity;
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    // Smoothly articulate security checkpoint boom barriers (open when peaceful, closed during pursuit)
    const gateApproach = Math.abs(px) <= sec.gateHalfWidth + 4 && pz >= sec.gateZ - 26 && pz <= sec.gateZ + 14;
    const targetFactor = this.wantedStars > 0 ? 0.04 : gateApproach ? 1.12 : 0.96;
    const barrierRate = 1 - Math.exp(-7 * dt);
    for (let i = 0; i < sec.gateBarriers.length; i++) {
      const dir = i === 0 ? 1 : -1;
      const bar = sec.gateBarriers[i];
      bar.rotation.z = THREE.MathUtils.lerp(bar.rotation.z, dir * targetFactor, barrierRate);
    }

    if (this.phase !== 'playing' || this.deathAnimType !== 'none') return;

    // Legitimate ground-level entrance corridor through the guarded Expressway checkpoint
    const inMainGateCorridor =
      Math.abs(px) <= sec.gateHalfWidth - 0.25 &&
      pz >= sec.gateZ - 8 &&
      pz <= sec.gateZ + 7 &&
      py <= 3.8;

    if (inMainGateCorridor && this.wantedStars === 0) {
      this.airportAuthorizedEntry = true;
    }

    const inAirportZone =
      px >= sec.zoneMinX &&
      px <= sec.zoneMaxX &&
      pz >= sec.zoneMinZ &&
      pz <= sec.zoneMaxZ &&
      py <= 88;

    if (inAirportZone) {
      if (!this.wasInAirport && !this.airportAuthorizedEntry) {
        // Unauthorized perimeter/sea/air entry into Antalya Airport -> Immediate 4-star police response!
        const neededStars = Math.max(0, 4 - this.wantedStars);
        if (neededStars > 0) {
          this.addWantedHeat(neededStars, 'Havalimanına İzinsiz Giriş!', 0);
        } else {
          this.showToast('4★ Havalimanı Güvenlik Alarmı — İzinsiz Giriş!', 'wanted');
        }
        this.lastKnownPlayerX = px;
        this.lastKnownPlayerZ = pz;
        this.lastSightTimer = 0;

        // Deploy immediate interceptor SUV & patrol cruiser inside airport grounds
        const activeCopCars = this.vehicles.filter((v) => v.aiRole === 'police' && !v.exploded).length;
        if (activeCopCars < 2) {
          const spawnX1 = THREE.MathUtils.clamp(px + (px > 0 ? -42 : 42), -136, 136);
          const spawnZ1 = THREE.MathUtils.clamp(pz + (pz > 540 ? -36 : 36), 478, 594);
          this.spawnVehicle('suv', 0x16213e, spawnX1, spawnZ1, Math.atan2(px - spawnX1, pz - spawnZ1), 'police', true);
          const spawnX2 = THREE.MathUtils.clamp(px + (px > 0 ? -24 : 24), -136, 136);
          this.spawnVehicle('police', 0x16213e, spawnX2, 515, Math.atan2(px - spawnX2, pz - 515), 'police', true);
        }
      }
      this.wasInAirport = true;
    } else {
      this.wasInAirport = false;
      if (!inMainGateCorridor) {
        this.airportAuthorizedEntry = false;
      }
    }
  }

  private clearPolicePursuit(): void {
    this.wantedStars = 0;
    this.wantedHeat = 0;
    this.wantedEvading = false;
    this.wantedEvadeTimer = 0;
    this.bustedTimer = 0;
    this.arrestToastCooldown = 0;
    this.policeFootSpawnTimer = 0;
    this.playerMoveSpeed = 0;
    this.policeSpawnTimer = 0;
    this.roadblockTimer = 0;
    this.policeHeliRig.group.visible = false;
    this.policeHeliRig.spotTarget.visible = false;

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.aiRole === 'police') {
        if (v === this.currentVehicle) {
          v.aiRole = 'none';
        } else {
          this.scene.remove(v.rig.group);
          this.vehicles.splice(i, 1);
        }
      }
    }

    let livingGuards = 0;
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      if (n.role === 'police') {
        if (n.isAirportGuard && n.homeX !== undefined && n.homeZ !== undefined) {
          n.dead = false;
          n.deadTimer = 0;
          n.hp = n.maxHp;
          n.knockdownTimer = 0;
          n.gettingUpTimer = 0;
          n.x = n.homeX;
          n.z = n.homeZ;
          n.y = this.getGroundHeight(n.x, n.z) + 0.025;
          n.rotY = n.homeRotY ?? Math.PI;
          n.speed = 0;
          n.policeMode = 'patrol';
          n.rig.group.position.set(n.x, n.y, n.z);
          n.rig.group.rotation.set(0, n.rotY, 0);
          livingGuards++;
        } else {
          this.scene.remove(n.rig.group);
          this.npcs.splice(i, 1);
        }
      }
    }
    if (livingGuards < this.city.airportSecurity.guardSpawns.length) {
      for (const gs of this.city.airportSecurity.guardSpawns) {
        const exists = this.npcs.some(
          (n) => n.isAirportGuard && !n.dead && Math.hypot((n.homeX ?? n.x) - gs.x, (n.homeZ ?? n.z) - gs.z) < 0.5,
        );
        if (!exists) {
          const guard = this.spawnNpc('police', 0x162b4d, gs.x, gs.z);
          guard.isAirportGuard = true;
          guard.homeX = gs.x;
          guard.homeZ = gs.z;
          guard.homeRotY = gs.rotY;
          guard.rotY = gs.rotY;
          guard.speed = 0;
          guard.policeMode = 'patrol';
          guard.rig.group.rotation.y = gs.rotY;
        }
      }
    }
  }

  private syncMissionStartPoint(): void {
    const pts = this.city.missionStartPoints;
    const sp = pts[this.missionCounter % pts.length];
    this.city.missionHubPos.copy(sp.pos);
    if (this.missionBeaconMesh) {
      this.missionBeaconMesh.position.copy(sp.pos);
    }
  }

  private completeMission(): void {
    const reward = this.mission.reward;
    const completedTitle = this.mission.title;
    const completedIndex = this.mission.index;
    this.cash += reward;
    this.stats.missionsCompleted++;
    this.audio.playPickup(true);

    if (completedIndex === 1 || completedIndex >= 7) {
      this.clearPolicePursuit();
    }
    this.cleanupMissionEntities();

    this.showMissionBanner('GÖREV TAMAMLANDI', `${completedTitle}  +$${reward.toLocaleString('tr-TR')}`, 'passed', 4.5);
    this.showToast(
      completedIndex === 1 || completedIndex >= 7
        ? `Frank Görevi Tamamladı! +$${reward} — Polisler bölgeden ayrıldı!`
        : `Frank Görevi Tamamladı! +$${reward}`,
      'cash',
    );
    this.mission = {
      active: false,
      index: this.mission.index,
      totalMissions: TOTAL_MISSIONS,
      type: 'none',
      title: getTranslations(this.language).hud.freeRoamTitle,
      objective: getTranslations(this.language).hud.freeRoamObjective,
      timeLeft: 0,
      reward: 0,
    };
    this.missionTargetMesh.visible = false;
    this.syncMissionStartPoint();
    this.missionBeaconMesh.visible = true;
    this.missionVehicleId = null;
    this.missionStage = 0;
    this.raceCheckpoints = [];
    this.emitHud();
  }

  private updateMissionSystem(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    if (!this.mission.active) {
      const distHub = Math.hypot(px - this.city.missionHubPos.x, pz - this.city.missionHubPos.z);
      this.mission.distanceMeters = Math.round(distHub);
      if (distHub < 4.8) {
        this.startNextMission();
      }
      return;
    }

    this.mission.distanceMeters = Math.round(
      Math.hypot(px - this.missionTargetPos.x, pz - this.missionTargetPos.z),
    );
    this.mission.timeLeft -= dt;
    if (this.mission.timeLeft <= 0) {
      const failedTitle = this.mission.title;
      this.missionCounter = Math.max(0, this.missionCounter - 1);
      this.cleanupMissionEntities();
      this.mission = {
        active: false,
        index: this.mission.index,
        totalMissions: TOTAL_MISSIONS,
        type: 'none',
        title: 'Görev Başarısız',
        objective: 'Tekrar denemek için haritadaki [G] görev noktasına git',
        timeLeft: 0,
        reward: 0,
      };
      this.missionTargetMesh.visible = false;
      this.syncMissionStartPoint();
      this.missionBeaconMesh.visible = true;
      this.missionVehicleId = null;
      this.missionStage = 0;
      this.raceCheckpoints = [];
      this.showMissionBanner('GÖREV BAŞARISIZ', `${failedTitle} — Süre Doldu!`, 'failed', 4.0);
      this.showToast('Görev Başarısız — Süre Doldu!', 'wanted');
      return;
    }

    const dist = Math.hypot(px - this.missionTargetPos.x, pz - this.missionTargetPos.z);

    if (this.mission.type === 'delivery') {
      if (this.missionStage === 1 && dist < 5.5) {
        this.missionStage = 2;
        this.mission.stageLabel = 'Aşama 2/2';
        this.missionTargetPos.copy(this.city.spawnPoints.deliveryTargets[0]);
        this.missionTargetMesh.position.copy(this.missionTargetPos);
        this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
        this.mission.objective = 'Paket alındı! Polis takibe başladı — Konyaaltı İskelesine ulaştır!';
        this.addWantedHeat(Math.max(0, 1 - this.wantedStars), 'Kaçak Kargo İhbarı!');
        this.audio.playPickup(false);
        this.showToast('Paket alındı! İskele teknesine sür!', 'mission');
      } else if (this.missionStage === 2 && dist < 6.5) {
        this.completeMission();
      }
    } else if (this.mission.type === 'hijack' || this.mission.type === 'convoy') {
      if (
        this.missionStage === 2 &&
        this.currentVehicle &&
        this.currentVehicle.id === this.missionVehicleId &&
        dist < 6.8
      ) {
        this.completeMission();
      }
    } else if (this.mission.type === 'gang') {
      if (this.missionStage === 2 && dist < 6.5) {
        if (this.mission.index === 12) {
          this.missionTargetMesh.visible = false;
          this.clearPolicePursuit();
          if (this.currentVehicle) {
            this.currentVehicle.speed = 0;
          }
          this.startCutscene(
            'ANTALYA KRALI — FİNAL',
            [
              {
                duration: 3.5,
                speaker: 'Marcus Vance',
                line: 'Başardın Frank! Limandaki karteli silip süpürdün. Bugünden itibaren tüm Antalya sahili senin kontrolünde!',
                camFrom: new THREE.Vector3(px + 10, py + 3.2, pz + 12),
                camTo: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
                lookFrom: new THREE.Vector3(px, py + 1.4, pz),
                lookTo: new THREE.Vector3(px, py + 1.5, pz),
              },
              {
                duration: 3.5,
                speaker: 'Frank',
                line: 'Güzel bir yolculuktu Marcus. Ama hikaye burada bitmiyor... Sokaklar hâlâ bizim!',
                camFrom: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
                camTo: new THREE.Vector3(px - 18, py + 14.0, pz + 24),
                lookFrom: new THREE.Vector3(px, py + 1.5, pz),
                lookTo: new THREE.Vector3(0, 4.0, 0),
              },
            ],
            () => this.completeMission(),
          );
        } else {
          this.completeMission();
        }
      }
    } else if (this.mission.type === 'finale') {
      if (this.missionStage === 1 && this.finaleApproach === 'subtle') {
        if (this.currentVehicle?.id === this.missionVehicleId) {
          this.advanceFinaleToSafehouse(this.currentVehicle);
        } else if (this.missionVehicleId !== null) {
          const goldVeh = this.vehicles.find((v) => v.id === this.missionVehicleId);
          if ((!goldVeh || goldVeh.exploded) && this.missionGangLeft === 0) {
            this.advanceFinaleToSafehouse(null);
          }
        }
      } else if (this.missionStage === 2 && dist < 7.2) {
        this.missionStage = 3;
        this.missionTargetMesh.visible = false;
        this.clearPolicePursuit();
        if (this.currentVehicle) {
          this.currentVehicle.speed = 0;
        }
        this.startCutscene(
          'GÜVENLİ EV — SON HESAP',
          [
            {
              duration: 3.4,
              speaker: 'Marcus & Rico',
              line: 'Altınlar elimizde ama ortaklık masada çatırdıyor Frank... Bu şehirde kim kalacak, kim düşecek? Karar senin!',
              camFrom: new THREE.Vector3(px + 10, py + 3.2, pz + 12),
              camTo: new THREE.Vector3(px - 8, py + 2.8, pz + 11),
              lookFrom: new THREE.Vector3(px, py + 1.4, pz),
              lookTo: new THREE.Vector3(px, py + 1.5, pz),
            },
          ],
          () => this.openFinaleEndingChoice(),
        );
      }
    } else if (this.mission.type === 'race') {
      if (this.currentVehicle && dist < 7.8) {
        this.audio.playPickup(false);
        this.raceCheckpointIdx++;
        if (this.raceCheckpointIdx >= this.raceCheckpoints.length) {
          this.completeMission();
        } else {
          const nextPt = this.raceCheckpoints[this.raceCheckpointIdx];
          this.missionTargetPos.copy(nextPt);
          this.missionTargetMesh.position.copy(nextPt);
          const isFinal = this.raceCheckpointIdx === this.raceCheckpoints.length - 1;
          this.setBeaconColor(this.missionTargetMesh, isFinal ? 0x00f5d4 : 0xffbe0b);
          this.mission.stageLabel = `Bölüm ${this.raceCheckpointIdx + 1}/${this.raceCheckpoints.length}`;
          this.mission.progressText = `Kontrol Noktası: ${this.raceCheckpointIdx}/${this.raceCheckpoints.length}`;
          this.mission.objective = isFinal
            ? this.mission.index === 11
              ? 'Son tırmanış! Tünektepe zirve noktasına (Turkuaz) tam gaz çık!'
              : 'Son düzlük! Konyaaltı İskelesi bitiş çizgisine tam gaz bas!'
            : 'Bir sonraki parlak kontrol noktasına tam gaz sür!';
          this.mission.timeLeft += 8; // GTA checkpoint time bonus
          this.showToast(`Kontrol Noktası ${this.raceCheckpointIdx}/${this.raceCheckpoints.length} (+8sn)`, 'mission');
        }
      }
    } else if (this.mission.type === 'heist') {
      if (this.missionStage === 1 && dist < 5.5) {
        this.missionStage = 2;
        this.mission.stageLabel = 'Aşama 2/3';
        this.addWantedHeat(Math.max(0, 4 - this.wantedStars), 'Merkez Banka Soygunu!');
        this.missionTargetPos.copy(this.city.payNSprayPos);
        this.missionTargetMesh.position.copy(this.missionTargetPos);
        this.setBeaconColor(this.missionTargetMesh, 0xffbe0b);
        this.mission.objective = 'Kasa boşaltıldı! İstersen Boyahaneye (Sarı) gir veya İskele kaçışına yönel!';
        this.audio.playPickup(true);
        this.showToast('4★ Alarm! Boyahane yakınında izini kaybettir!', 'wanted');
      } else if (this.missionStage === 2) {
        // Advance to Final Pier Escape once player visits Pay'n'Spray area OR evades/gets near pier
        const distPier = Math.hypot(
          px - this.city.spawnPoints.deliveryTargets[0].x,
          pz - this.city.spawnPoints.deliveryTargets[0].z,
        );
        if (dist < 10 || this.wantedStars === 0 || distPier < 45) {
          this.missionStage = 3;
          this.mission.stageLabel = 'Aşama 3/3';
          this.missionTargetPos.copy(this.city.spawnPoints.deliveryTargets[0]);
          this.missionTargetMesh.position.copy(this.missionTargetPos);
          this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
          this.mission.objective = 'Son aşama: Konyaaltı İskelesi ucundaki kaçış teknesine ulaş!';
          this.showToast('İskeledeki kaçış teknesine bas!', 'mission');
        }
      } else if (this.missionStage === 3 && dist < 6.8) {
        this.completeMission();
      }
    } else if (this.mission.type === 'romance') {
      if (this.missionStage === 1 && this.currentVehicle && !this.isWatercraft(this.currentVehicle.type)) {
        const companion = this.missionCompanionNpc;
        if (companion && Math.hypot(px - companion.x, pz - companion.z) < 7.2) {
          this.advanceRomancePickup();
        }
      } else if (this.missionStage === 2 && dist < 7.4) {
        this.missionTargetMesh.visible = false;
        this.clearPolicePursuit();
        if (this.currentVehicle) {
          this.currentVehicle.speed = 0;
          this.exitCurrentVehicle();
        }
        this.playerX = 125;
        this.playerZ = 29;
        this.playerY = this.getGroundHeight(125, 29);
        this.playerRotY = Math.PI * 0.4;
        this.playerRig.group.position.set(125, this.playerY + 0.025, 29);
        this.playerRig.group.rotation.set(0, this.playerRotY, 0);
        this.health = this.maxHealth;
        if (this.missionCompanionNpc) {
          this.missionCompanionInCar = false;
          this.missionCompanionNpc.x = 126.8;
          this.missionCompanionNpc.z = 31.2;
          this.missionCompanionNpc.y = this.getGroundHeight(126.8, 31.2) + 0.025;
          this.missionCompanionNpc.rig.group.visible = true;
          this.missionCompanionNpc.rig.group.position.set(126.8, this.missionCompanionNpc.y, 31.2);
        }
        this.startCutscene(
          'LARA VIP SUİTİ',
          [
            {
              duration: 3.6,
              speaker: 'Leyla Nova',
              line: 'Korumaları da polisi de harika atlattın Frank... Suitin anahtarı bende, artık sadece ikimiz varız.',
              camFrom: new THREE.Vector3(120, 2.2, 26),
              camTo: new THREE.Vector3(122, 2.5, 35),
              lookFrom: new THREE.Vector3(126, 1.45, 30),
              lookTo: new THREE.Vector3(126, 1.5, 30),
            },
            {
              duration: 3.6,
              speaker: 'Frank',
              line: 'Kapıyı kilitle Leyla. Antalya gecesinin ışıkları altında uzun ve unutulmaz bir gece başlıyor.',
              camFrom: new THREE.Vector3(122, 2.5, 35),
              camTo: new THREE.Vector3(116, 14.0, 42),
              lookFrom: new THREE.Vector3(126, 1.5, 30),
              lookTo: new THREE.Vector3(144, 16.0, 26),
            },
          ],
          () => this.completeMission(),
        );
      }
    } else if (this.mission.type === 'yacht') {
      if (this.missionStage === 1 && dist < 11.5) {
        this.missionStage = 2;
        this.mission.stageLabel = 'Aşama 2/2';
        this.missionTargetPos.set(-198, 0.2, -68);
        this.missionTargetMesh.position.copy(this.missionTargetPos);
        this.setBeaconColor(this.missionTargetMesh, 0x00f5d4);
        this.mission.objective = 'Sandık alındı! Sahil Güvenlik peşinde — Kaleiçi Yat Limanı\'na (-198, -68) dön!';
        this.addWantedHeat(Math.max(0, 2 - this.wantedStars), 'Sahil Güvenlik Alarmı!');
        this.audio.playPickup(false);
        this.showToast('Kaçakçı sandığı alındı! Yat Limanı\'na tam gaz dön!', 'mission');
      } else if (this.missionStage === 2 && dist < 11.0) {
        this.completeMission();
      }
    } else if (this.mission.type === 'airport') {
      if (this.missionStage === 2 && this.currentVehicle?.id === this.missionVehicleId && px < -175 && py >= 60) {
        this.missionTargetMesh.visible = false;
        this.clearPolicePursuit();
        const jx = this.currentVehicle.x;
        const jy = this.currentVehicle.y;
        const jz = this.currentVehicle.z;
        this.startCutscene(
          'AKDENİZ SEMALARINDA ÖZGÜRLÜK',
          [
            {
              duration: 3.4,
              speaker: 'Marcus Vance',
              line: 'Radarların dışına çıktın! Tüm Antalya sokakları artık sadece senin adını konuşuyor, Frank.',
              camFrom: new THREE.Vector3(jx + 18, jy + 5.5, jz + 18),
              camTo: new THREE.Vector3(jx - 16, jy + 4.5, jz + 20),
              lookFrom: new THREE.Vector3(jx, jy + 1.2, jz),
              lookTo: new THREE.Vector3(jx, jy + 1.2, jz),
            },
            {
              duration: 3.4,
              speaker: 'Frank',
              line: 'Bu sadece başlangıç Marcus. Antalya semalarından selamlar!',
              camFrom: new THREE.Vector3(jx - 16, jy + 4.5, jz + 20),
              camTo: new THREE.Vector3(jx - 26, jy + 12.0, jz - 12),
              lookFrom: new THREE.Vector3(jx, jy + 1.2, jz),
              lookTo: new THREE.Vector3(jx - 30, jy, jz),
            },
          ],
          () => this.completeMission(),
        );
      }
    }
  }

  private updatePickups(dt: number): void {
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.kind === 'moneyBag') {
        p.mesh.position.y = -0.36 + Math.sin(this.elapsed * 2.2) * 0.08;
        p.mesh.rotation.y += dt * 0.42;
        p.mesh.rotation.z = Math.sin(this.elapsed * 1.7) * 0.09;
        p.mesh.rotation.x = Math.cos(this.elapsed * 1.4) * 0.06;
      } else {
        p.mesh.children[0].rotation.y += dt * 2.4;
        p.mesh.children[0].position.y = (p.kind === 'weaponDrop' ? 0.68 : 0.85) + Math.sin(this.elapsed * 3.5 + i) * 0.14;
      }

      if (p.pickupDelay && p.pickupDelay > 0) {
        p.pickupDelay -= dt;
        continue;
      }

      const pickupRange = p.kind === 'moneyBag' ? 3.2 : 2.2;
      const heightOk = p.kind === 'moneyBag' ? Math.abs(py - -0.22) < 2.8 : true;
      if (heightOk && Math.hypot(px - p.x, pz - p.z) < pickupRange) {
        if (p.kind === 'moneyBag') {
          this.cash += p.amount;
          this.audio.playPurchase();
          this.spawnParticles(p.x, 0.2, p.z, 18, 0x22c55e, 6.5, 0.7);
          this.showToast(`GİZLİ HAZİNE BULUNDU! +$${p.amount.toLocaleString('tr-TR')}`, 'cash');
        } else if (p.kind === 'weaponDrop' && p.weaponId) {
          if (this.currentVehicle) continue;
          const wid = p.weaponId;
          const spec = WEAPON_SPECS[wid];
          const wasOwned = this.ownedWeapons[wid];
          this.ownedWeapons[wid] = true;
          if (!wasOwned) {
            this.magAmmo[wid] = p.magRounds ?? spec.magSize;
            this.ammo[wid] += p.reserveRounds ?? 0;
            this.activeWeapon = wid;
            this.lastFirearm = wid;
            this.syncPlayerWeaponMesh();
          } else {
            this.ammo[wid] += (p.magRounds ?? 0) + (p.reserveRounds ?? 0);
          }
          this.showToast(`${spec.shortName} yerden alındı!`, 'mission');
        } else if (p.kind === 'cash') {
          this.cash += p.amount;
          this.showToast(`+$${p.amount} Nakit Toplandı`, 'cash');
        } else if (p.kind === 'health') {
          this.health = Math.min(this.maxHealth, this.health + p.amount);
          this.showToast(`+${p.amount} Can Yenilendi`, 'mission');
        } else if (p.kind === 'armor') {
          this.armor = Math.min(100, this.armor + p.amount);
          this.showToast(`+${p.amount} Çelik Yelek`, 'mission');
        } else if (p.kind === 'bribe') {
          if (this.wantedStars > 0) {
            this.wantedStars = Math.max(0, this.wantedStars - 1);
            this.wantedHeat = 0;
            this.showToast('Polis Rüşveti: Aranma Seviyesi -1★', 'mission');
          } else {
            this.cash += 150;
            this.showToast('+$150 Gizli Paket Bonusu', 'cash');
          }
        } else if (p.kind === 'ammo') {
          this.ammo.pistol += Math.round(p.amount * 0.5);
          if (this.ownedWeapons.smg) this.ammo.smg += p.amount;
          if (this.ownedWeapons.shotgun) this.ammo.shotgun += Math.max(6, Math.round(p.amount * 0.25));
          if (this.ownedWeapons.rifle) this.ammo.rifle += Math.round(p.amount * 0.75);
          this.showToast('Cephane Eklendi!', 'mission');
        }
        this.audio.playPickup(p.kind === 'cash' || p.kind === 'moneyBag');
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  // VFX Pools
  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number,
    life: number,
  ): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = life * (0.7 + Math.random() * 0.6);
      p.maxLife = p.life;
      p.startScale = 0.6 + Math.random() * 0.8;
      p.endScale = 0.08;
      p.gravity = 12;
      p.vx = (Math.random() - 0.5) * speed * 2;
      p.vy = Math.random() * speed * 1.2 + 1.5;
      p.vz = (Math.random() - 0.5) * speed * 2;
      p.mesh.position.set(x, y, z);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      const floorY = this.getGroundHeight(p.mesh.position.x, p.mesh.position.z) + 0.05;
      p.mesh.position.y = Math.max(floorY, p.mesh.position.y + p.vy * dt);
      const t = 1 - p.life / p.maxLife;
      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(s);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }
  }

  private spawnTracer(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: number,
  ): void {
    const dist = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    if (dist < 0.2) return;
    const geo = new THREE.CylinderGeometry(0.03, 0.03, dist, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    mesh.lookAt(x2, y2, z2);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.075 });
  }

  private updateTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.manualLookTimer > 0) {
      this.manualLookTimer = Math.max(0, this.manualLookTimer - dt);
    }

    // Smoothly damp yaw & pitch toward user's look target
    this.cameraYaw = this.lerpAngle(this.cameraYaw, this.cameraTargetYaw, 1 - Math.exp(-18 * dt));
    this.cameraPitch = THREE.MathUtils.damp(this.cameraPitch, this.cameraTargetPitch, 18, dt);

    const modeDistScale = this.cameraMode === 0 ? 1.0 : this.cameraMode === 1 ? 1.45 : 0.78;
    const modePitchBias = this.cameraMode === 2 ? -0.14 : 0;

    this.isAiming =
      !this.currentVehicle &&
      this.activeWeapon !== 'unarmed' &&
      this.activeWeapon !== 'knife' &&
      (this.rightMouseDown ||
        this.aimToggled ||
        this.virtualAim ||
        this.dualsense.state.l2 > 0.25 ||
        this.dualsense.state.held.has('l2'));

    if (this.cutsceneActive) {
      const beat = this.cutsceneBeats[this.cutsceneBeatIdx];
      if (beat) {
        const u = Math.min(1, this.cutsceneBeatElapsed / Math.max(0.2, beat.duration));
        const s = u * u * (3 - 2 * u);
        _v1.lerpVectors(beat.camFrom, beat.camTo, s);
        _v2.lerpVectors(beat.lookFrom, beat.lookTo, s);
        const minCutsceneY = Math.max(this.getGroundHeight(_v1.x, _v1.z) + 1.15, 1.0);
        if (_v1.y < minCutsceneY) _v1.y = minCutsceneY;
        this.camCurrentPos.copy(_v1);
        this.camCurrentLook.copy(_v2);
        this.camera.position.copy(_v1);
        this.camera.lookAt(_v2);
        if (Math.abs(this.camera.fov - 52) > 0.1) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 52, 8, dt);
          this.camera.updateProjectionMatrix();
        }
        return;
      }
    }

    if (this.deathAnimType !== 'none') {
      this.deathOrbitYaw += dt * 0.48;
      const p = Math.min(1, this.deathAnimTimer / this.deathDuration);
      const orbitDist = THREE.MathUtils.lerp(4.6, 8.2, p);
      const orbitHeight = THREE.MathUtils.lerp(2.2, 5.4, p);
      const focusX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
      const focusY = this.currentVehicle ? this.currentVehicle.y + 0.8 : this.playerY + 0.7;
      const focusZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
      _v2.set(focusX, focusY, focusZ);
      _v1.set(
        focusX + Math.sin(this.deathOrbitYaw) * orbitDist,
        focusY + orbitHeight,
        focusZ + Math.cos(this.deathOrbitYaw) * orbitDist,
      );
    } else if (this.currentVehicle) {
      const v = this.currentVehicle;
      const isPlane = v.type === 'jet' || v.type === 'airliner';
      const isBoat = this.isWatercraft(v.type);
      // Faster follow recovery while driving/flying/sailing so turning stays effortless
      if (this.manualLookTimer > 0 && Math.abs(v.speed) > 2) {
        this.manualLookTimer = Math.max(0, this.manualLookTimer - dt * 0.8);
      }
      if (this.manualLookTimer <= 0 && Math.abs(v.speed) > 0.6) {
        const behindYaw = v.rotY + Math.PI;
        this.cameraTargetYaw = this.lerpAngle(
          this.cameraTargetYaw,
          behindYaw,
          1 - Math.exp(-(isPlane ? 4.4 : isBoat ? 3.8 : 5.8) * dt),
        );
      }

      const baseDist =
        v.type === 'ship'
          ? 32.5
          : v.type === 'airliner'
            ? 23.5
            : v.type === 'gulet'
              ? 15.6
              : v.type === 'jet'
                ? 14.5
                : v.type === 'yacht'
                  ? 13.8
                  : v.type === 'speedboat'
                    ? 10.2
                    : 9.6;
      const dist = (baseDist + Math.min(4.2, Math.abs(v.speed) * 0.065)) * modeDistScale;
      const pitch = THREE.MathUtils.clamp(this.cameraPitch + modePitchBias, -0.06, 0.92);
      const horiz = Math.cos(pitch) * dist;
      const baseVert =
        v.type === 'ship' ? 8.2 : v.type === 'gulet' ? 3.2 : v.type === 'yacht' ? 2.9 : isPlane ? 2.8 : 1.85;
      const vert = baseVert + Math.sin(pitch) * dist;
      const lookAhead = v.type === 'ship' ? 9.0 : isPlane ? 4.5 : isBoat ? 3.2 : 2.2;
      const lookHeight = v.type === 'ship' ? 4.6 : v.type === 'gulet' || v.type === 'yacht' ? 2.1 : isPlane ? 1.8 : 1.55;

      _v2.set(
        v.x + Math.sin(v.rotY) * lookAhead,
        v.y + lookHeight,
        v.z + Math.cos(v.rotY) * lookAhead,
      );
      _v1.set(
        v.x + Math.sin(this.cameraYaw) * horiz,
        Math.max(0.75, v.y + vert),
        v.z + Math.cos(this.cameraYaw) * horiz,
      );

      // Speed FOV surge
      const targetFov = 60 + Math.min(18, Math.abs(v.speed) * (isPlane ? 0.25 : 0.34));
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    } else {
      const dist = this.isAiming ? 3.1 : 5.8 * modeDistScale;
      const pitch = THREE.MathUtils.clamp(this.cameraPitch + (this.isAiming ? 0 : modePitchBias), -0.14, 0.96);
      const horiz = Math.cos(pitch) * dist;
      const vert = (this.isAiming ? 1.72 : 1.65) + Math.sin(pitch) * dist;

      // Over-the-shoulder right offset when ADS aiming
      const shoulderOffset = this.isAiming ? 0.68 : 0.16;
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      _v2.set(
        this.playerX + rightX * shoulderOffset,
        this.playerY + (this.isAiming ? 1.64 : 1.55),
        this.playerZ + rightZ * shoulderOffset,
      );
      _v1.set(
        this.playerX + rightX * shoulderOffset + Math.sin(this.cameraYaw) * horiz,
        Math.max(0.72, this.playerY + vert),
        this.playerZ + rightZ * shoulderOffset + Math.cos(this.cameraYaw) * horiz,
      );

      const targetFov = this.isAiming ? 43 : 60;
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    // Prevent camera from clipping inside buildings when orbiting around
    const camRayX = _v1.x - _v2.x;
    const camRayZ = _v1.z - _v2.z;
    const camRayDist = Math.hypot(camRayX, camRayZ);
    if (camRayDist > 0.4) {
      const rdx = camRayX / camRayDist;
      const rdz = camRayZ / camRayDist;
      let nearestWall = camRayDist;
      for (const c of this.city.colliders) {
        if (_v1.y > c.height + 0.5) continue;
        const hitT = this.rayIntersectAABB2D(_v2.x, _v2.z, rdx, rdz, c.minX, c.maxX, c.minZ, c.maxZ, nearestWall);
        if (hitT !== null && hitT < nearestWall) {
          nearestWall = hitT;
        }
      }
      if (nearestWall < camRayDist) {
        const pull = Math.max(1.2, nearestWall - 0.55) / camRayDist;
        _v1.x = _v2.x + camRayX * pull;
        _v1.z = _v2.z + camRayZ * pull;
      }
    }

    // Prevent camera from clipping inside vehicles or buildings
    this.resolveCircleAgainstVehicles(_v1.x, _v1.y - 0.55, _v1.z, 0.65, this.currentVehicle, (nx, nz, hit, hitVeh) => {
      if (hit && hitVeh) {
        _v1.y = Math.max(_v1.y, hitVeh.y + 1.95);
        _v1.x = nx;
        _v1.z = nz;
      }
    });

    // Keep camera above mountain slopes, roofs & sea surface so it never clips underground or underwater
    const camGroundY = this.getGroundHeight(_v1.x, _v1.z);
    const minCamY = Math.max(camGroundY + 1.15, 0.72);
    if (_v1.y < minCamY) {
      _v1.y = minCamY;
    }

    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _v1.x, 14, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _v1.y, 14, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _v1.z, 14, dt);

    this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _v2.x, 16, dt);
    this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _v2.y, 16, dt);
    this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _v2.z, 16, dt);

    if (this.cameraShake > 0.005) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.6);
      const sx = (Math.random() - 0.5) * this.cameraShake;
      const sy = (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.set(this.camCurrentPos.x + sx, this.camCurrentPos.y + sy, this.camCurrentPos.z);
    } else {
      this.camera.position.copy(this.camCurrentPos);
    }
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateContextualPrompt(): void {
    const t = getTranslations(this.language);
    if (this.currentVehicle) {
      this.nearWeaponShop = false;
      this.nearClothingShop = false;
      this.nearBarberShop = false;
      const dGarage = Math.hypot(
        this.currentVehicle.x - this.city.payNSprayPos.x,
        this.currentVehicle.z - this.city.payNSprayPos.z,
      );
      if (dGarage < 12) {
        this.promptText = t.engine.sprayPrompt;
      } else {
        this.promptText = '';
      }
      return;
    }

    const dShop = Math.hypot(this.playerX - this.city.weaponShopPos.x, this.playerZ - this.city.weaponShopPos.z);
    const dClothing = Math.hypot(this.playerX - this.city.clothingShopPos.x, this.playerZ - this.city.clothingShopPos.z);
    const dBarber = Math.hypot(this.playerX - this.city.barberShopPos.x, this.playerZ - this.city.barberShopPos.z);
    this.nearWeaponShop = dShop < 5.5;
    this.nearClothingShop = dClothing < 5.5;
    this.nearBarberShop = dBarber < 5.5;

    let nearCar: VehicleEntity | null = null;
    let bestScore = 4.8;
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      const entry = this.getVehicleEntryDist(v);
      if (entry && entry.dist < entry.maxRange && entry.score < bestScore) {
        bestScore = entry.score;
        nearCar = v;
      }
    }
    if (this.nearWeaponShop) {
      this.promptText = t.engine.shopPrompt;
    } else if (this.nearClothingShop) {
      this.promptText = t.engine.clothingPrompt;
    } else if (this.nearBarberShop) {
      this.promptText = t.engine.barberPrompt;
    } else if (nearCar) {
      this.promptText = t.engine.enterCarPrompt(nearCar.label);
    } else {
      this.promptText = '';
    }
  }

  private ensureStaticMinimapCache(): HTMLCanvasElement {
    if (this.minimapStaticCanvas) return this.minimapStaticCanvas;
    const off = document.createElement('canvas');
    // Covers world X [-550..450] (1000m) and Z [-400..750] (1150m) at 1px = 1m
    off.width = 1000;
    off.height = 1150;
    const ctx = off.getContext('2d')!;
    const ox = 550;
    const oz = 400;

    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, off.width, off.height);

    // Mediterranean Turquoise Sea, Konyaaltı Beach & Falez Cliffs
    ctx.fillStyle = '#0d6e8a';
    ctx.fillRect(-720 + ox, -580 + oz, 524, 1420);
    ctx.fillStyle = '#d9b578';
    ctx.fillRect(-196 + ox, -210 + oz, 68, 840);
    ctx.fillStyle = '#8d806b';
    ctx.fillRect(-194 + ox, 127 + oz, 61, 76);
    ctx.fillStyle = '#0ea5a3';
    ctx.fillRect(-192 + ox, 159 + oz, 54, 12);
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(-193 + ox, 165 + oz, 7, 0, Math.PI * 2);
    ctx.fill();

    // Cam Piramit Park Lawn & Turquoise Pool
    ctx.fillStyle = '#2e6f40';
    ctx.beginPath();
    ctx.arc(-158 + ox, -148 + oz, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-165.5 + ox, -155.5 + oz, 15, 15);

    // Tarihi Kaleiçi Quarter
    ctx.fillStyle = '#a36d43';
    ctx.fillRect(-110 + ox, 10 + oz, 40, 40);

    // Mountain Foothills & Tünektepe Dirt Trail
    ctx.fillStyle = '#253229';
    for (const mp of this.city.mountainPeaks) {
      ctx.beginPath();
      ctx.arc(mp.x + ox, mp.z + oz, mp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#9a7d5c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    this.city.mountainTrail.forEach(([txp, tzp], idx) => {
      if (idx === 0) ctx.moveTo(txp + ox, tzp + oz);
      else ctx.lineTo(txp + ox, tzp + oz);
    });
    ctx.stroke();

    // Konyaaltı İskelesi & Kaleiçi Yat Limanı
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(-229 + ox, -6 + oz, 62, 12);
    ctx.fillRect(-214 + ox, -70 + oz, 44, 4);

    // Nostalji Tramvayı rail
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-128.4 + ox, -118 + oz);
    ctx.lineTo(-128.4 + ox, 118 + oz);
    ctx.stroke();

    // Industrial Port & Access Road
    ctx.fillStyle = '#242933';
    ctx.fillRect(-128 + ox, 214 + oz, 100, 138);
    ctx.fillStyle = '#31374a';
    ctx.fillRect(-67 + ox, 184 + oz, 14, 152);

    // Solaris Central Park & Reflecting Lake
    ctx.fillStyle = '#2b5e3b';
    ctx.fillRect(10 + ox, 130 + oz, 40, 40);
    ctx.fillStyle = '#1982a6';
    ctx.beginPath();
    ctx.arc(30 + ox, 150 + oz, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Solaris Airport Apron, Runway 09/27 & Airport Expressway
    ctx.fillStyle = '#252b38';
    ctx.fillRect(-146 + ox, 484 + oz, 292, 120);
    ctx.fillStyle = '#31374a';
    ctx.fillRect(-9 + ox, 184 + oz, 18, 304);
    ctx.fillStyle = '#171b24';
    ctx.fillRect(-138 + ox, 549 + oz, 276, 34);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(-132 + ox, 566 + oz);
    ctx.lineTo(132 + ox, 566 + oz);
    ctx.stroke();
    ctx.setLineDash([]);

    // Roads (5x5 Solaris Bay Grid [-120..180])
    ctx.fillStyle = '#31374a';
    for (const rx of ROAD_COORDS) {
      ctx.fillRect(rx - 8 + ox, -128 + oz, 16, 316);
    }
    for (const rz of ROAD_COORDS) {
      ctx.fillRect(-128 + ox, rz - 8 + oz, 316, 16);
    }

    // Subtle avenue lane dashes
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    for (const rx of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(rx + ox, -126 + oz);
      ctx.lineTo(rx + ox, 186 + oz);
      ctx.stroke();
    }
    for (const rz of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(-126 + ox, rz + oz);
      ctx.lineTo(186 + ox, rz + oz);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Buildings
    ctx.fillStyle = '#474f69';
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (const b of this.city.minimapBuildings) {
      if (b.round) {
        ctx.beginPath();
        ctx.arc(b.x + ox, b.z + oz, b.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const bx = b.x - b.w * 0.5 + ox;
        const bz = b.z - b.d * 0.5 + oz;
        ctx.fillRect(bx, bz, b.w, b.d);
        ctx.strokeRect(bx, bz, b.w, b.d);
      }
    }

    this.minimapStaticCanvas = off;
    return off;
  }

  // Minimap Canvas Renderer (Offscreen cached city layer + live dynamic blips)
  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size * 0.5;
    const scale = this.radarZoom === 'near' ? 0.92 : 0.44;
    const clampRadius = half - 13;

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const staticMap = this.ensureStaticMinimapCache();

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Dark urban base
    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(half, half);
    ctx.rotate(this.cameraYaw);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.drawImage(staticMap, -550 - px, -400 - pz);
    ctx.restore();

    // Secondary contract zones shown faintly when idle
    if (!this.mission.active) {
      ctx.fillStyle = 'rgba(255, 190, 11, 0.45)';
      for (const gz of this.city.spawnPoints.gangZones) {
        ctx.beginPath();
        ctx.arc((gz.x - px) * scale, (gz.z - pz) * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // GPS Route Line to active target (or Mission Hub when free-roam)
    const gpsTarget = this.mission.active ? this.missionTargetPos : this.city.missionHubPos;
    const tx = (gpsTarget.x - px) * scale;
    const tz = (gpsTarget.z - pz) * scale;
    ctx.strokeStyle = this.mission.active ? 'rgba(0, 245, 212, 0.72)' : 'rgba(255, 190, 11, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, tz);
    ctx.stroke();
    ctx.setLineDash([]);

    // Police Blips
    for (const v of this.vehicles) {
      if (v.aiRole === 'police' && !v.exploded) {
        const vx = (v.x - px) * scale;
        const vz = (v.z - pz) * scale;
        ctx.fillStyle = Math.sin(this.elapsed * 16) > 0 ? '#ff2a4b' : '#2494ff';
        ctx.beginPath();
        ctx.arc(vx, vz, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Police Helicopter Blip
    if (this.policeHeliRig.group.visible) {
      const hx = (this.heliPos.x - px) * scale;
      const hz = (this.heliPos.z - pz) * scale;
      ctx.strokeStyle = '#6ef3d6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hz, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Gang Blips
    for (const n of this.npcs) {
      if (!n.dead && n.role === 'gang') {
        const nx = (n.x - px) * scale;
        const nz = (n.z - pz) * scale;
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.arc(nx, nz, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Online Remote Player Blips
    for (const rp of this.remotePlayers.values()) {
      const rx = (rp.x - px) * scale;
      const rz = (rp.z - pz) * scale;
      ctx.fillStyle = `#${rp.color.toString(16).padStart(6, '0')}`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(rx, rz, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Subtle radar range ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Upright Edge-Clamped Landmark Icons (Always visible even across the city!)
    const cosY = Math.cos(this.cameraYaw);
    const sinY = Math.sin(this.cameraYaw);
    const drawLandmarkBadge = (
      wx: number,
      wz: number,
      label: string,
      bg: string,
      fg: string,
      isSquare: boolean,
      sizePx: number,
    ) => {
      const dx = (wx - px) * scale;
      const dz = (wz - pz) * scale;
      let sx = dx * cosY - dz * sinY;
      let sy = dx * sinY + dz * cosY;
      const distPx = Math.hypot(sx, sy);
      const clamped = distPx > clampRadius;
      if (clamped && distPx > 0.001) {
        sx = (sx / distPx) * clampRadius;
        sy = (sy / distPx) * clampRadius;
      }
      const bx = half + sx;
      const by = half + sy;

      // Rim directional arrow when marker is outside radar range
      if (clamped) {
        const ang = Math.atan2(sy, sx);
        const ax = half + Math.cos(ang) * (half - 4);
        const ay = half + Math.sin(ang) * (half - 4);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax - Math.cos(ang - 0.5) * 5, ay - Math.sin(ang - 0.5) * 5);
        ctx.lineTo(ax - Math.cos(ang + 0.5) * 5, ay - Math.sin(ang + 0.5) * 5);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = bg;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      if (isSquare) {
        const hs = sizePx;
        ctx.fillRect(bx - hs, by - hs, hs * 2, hs * 2);
        ctx.strokeRect(bx - hs, by - hs, hs * 2, hs * 2);
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, sizePx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = fg;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by + 0.5);
    };

    // Pay 'n' Spray (B)
    drawLandmarkBadge(this.city.payNSprayPos.x, this.city.payNSprayPos.z, 'B', '#2ec4b6', '#0c1b19', false, 6.5);
    // Solaris Arms Silahci (S)
    drawLandmarkBadge(this.city.weaponShopPos.x, this.city.weaponShopPos.z, 'S', '#ff4d6d', '#ffffff', true, 7);
    // Solaris Style Kiyafetci (K)
    drawLandmarkBadge(this.city.clothingShopPos.x, this.city.clothingShopPos.z, 'K', '#ff70a6', '#ffffff', true, 6.8);
    // Solaris Cuts Berber (T)
    drawLandmarkBadge(this.city.barberShopPos.x, this.city.barberShopPos.z, 'T', '#38bdf8', '#0c1b29', true, 6.8);
    // Solaris International Airport (A)
    drawLandmarkBadge(this.city.airportPos.x, this.city.airportPos.z, 'A', '#00f5d4', '#0b1c1a', true, 7);
    // Mission Hub (G) - always shown; if mission active, also show Active Target (*)
    drawLandmarkBadge(this.city.missionHubPos.x, this.city.missionHubPos.z, 'G', '#ffbe0b', '#141022', false, 7);
    if (this.mission.active) {
      drawLandmarkBadge(this.missionTargetPos.x, this.missionTargetPos.z, '★', '#00f5d4', '#0b1c1a', false, 7.5);
    }

    // Center Frank Triangle pointing forward
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#141022';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(half, half - 7);
    ctx.lineTo(half - 5, half + 5);
    ctx.lineTo(half, half + 2);
    ctx.lineTo(half + 5, half + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Full City Tactical Map Renderer (North-up)
  private drawFullMap(): void {
    const canvas = this.fullMapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Map world [-290 .. 340] X and [-310 .. 640] Z covering Lighthouse, Mountains, Port, Stadium & Far Airport
    const minX = -290;
    const maxX = 340;
    const minZ = -310;
    const maxZ = 640;
    const mapScale = Math.min(w / (maxX - minX), h / (maxZ - minZ));
    const offsetX = (w - (maxX - minX) * mapScale) * 0.5;
    const offsetY = (h - (maxZ - minZ) * mapScale) * 0.5;
    const toX = (wx: number) => offsetX + (wx - minX) * mapScale;
    const toY = (wz: number) => offsetY + (wz - minZ) * mapScale;

    // Background terrain
    ctx.fillStyle = '#161a24';
    ctx.fillRect(0, 0, w, h);

    // Mountain Ranges around North, East & South
    for (const mp of this.city.mountainPeaks) {
      const mx = toX(mp.x);
      const my = toY(mp.z);
      const mr = mp.r * mapScale;
      ctx.fillStyle = 'rgba(48, 66, 51, 0.72)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(98, 92, 95, 0.55)';
      ctx.beginPath();
      ctx.arc(mx, my, mr * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(154, 139, 130, 0.45)';
      ctx.beginPath();
      ctx.arc(mx, my, mr * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mount Solaris Dirt Road Trail up to the Summit
    ctx.strokeStyle = '#a88963';
    ctx.lineWidth = 3;
    ctx.beginPath();
    this.city.mountainTrail.forEach(([txp, tzp], idx) => {
      if (idx === 0) ctx.moveTo(toX(txp), toY(tzp));
      else ctx.lineTo(toX(txp), toY(tzp));
    });
    ctx.stroke();

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let gx = -280; gx <= 320; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(toX(gx), 0);
      ctx.lineTo(toX(gx), h);
      ctx.stroke();
    }
    for (let gz = -280; gz <= 620; gz += 40) {
      ctx.beginPath();
      ctx.moveTo(0, toY(gz));
      ctx.lineTo(w, toY(gz));
      ctx.stroke();
    }

    // Mediterranean Turquoise Sea (West x < -196) & Konyaaltı Beach (-196 .. -128)
    const oceanGrad = ctx.createLinearGradient(0, 0, toX(-196), 0);
    oceanGrad.addColorStop(0, '#0a4d68');
    oceanGrad.addColorStop(1, '#14859e');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, toX(-196), h);

    ctx.fillStyle = '#d9b578';
    ctx.fillRect(toX(-196), 0, 68 * mapScale, h);

    // Antalya Falezleri, Upper Düden River & Düden Şelalesi Cliffside (x=-194..-133, z=127..203)
    ctx.fillStyle = '#948670';
    ctx.fillRect(toX(-194), toY(127), 61 * mapScale, 76 * mapScale);
    ctx.fillStyle = '#0ea5a3';
    ctx.fillRect(toX(-192), toY(159), 54 * mapScale, 12 * mapScale);
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(toX(-193), toY(165), 6.5 * mapScale, 0, Math.PI * 2);
    ctx.fill();

    // Cam Piramit Park & Pool (-158, -148)
    ctx.fillStyle = '#2e6f40';
    ctx.beginPath();
    ctx.arc(toX(-158), toY(-148), 14.5 * mapScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(toX(-165.5), toY(-155.5), 15 * mapScale, 15 * mapScale);

    // Tarihi Kaleiçi Quarter (x=-110..-70, z=10..50)
    ctx.fillStyle = '#a36d43';
    ctx.fillRect(toX(-110), toY(10), 40 * mapScale, 40 * mapScale);

    // Mountain Range Title Label
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BEYDAĞLARI / TÜNEKTEPE', toX(-12), toY(-262));
    ctx.fillText('TOROS SIRADAĞLARI', toX(292), toY(-8));

    // Boardwalk, Marina, Nostalji Tram Rail & Konyaaltı Pier
    ctx.fillStyle = '#6f5c4d';
    ctx.fillRect(toX(-131), toY(-175), 5 * mapScale, 675 * mapScale);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(-128.4), toY(-118));
    ctx.lineTo(toX(-128.4), toY(118));
    ctx.stroke();
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(toX(-229), toY(-6), 62 * mapScale, 12 * mapScale);
    ctx.fillRect(toX(-214), toY(-70), 44 * mapScale, 4 * mapScale);

    // Industrial Port & Shipping Yard (South-West x=-128..-28, z=214..352)
    ctx.fillStyle = '#242933';
    ctx.fillRect(toX(-128), toY(214), 100 * mapScale, 138 * mapScale);
    ctx.fillStyle = '#2d3345';
    ctx.fillRect(toX(-67), toY(184), 14 * mapScale, 152 * mapScale);

    // Solaris Central Park & Reflecting Lake (cx=30, cz=150)
    ctx.fillStyle = '#2b5e3b';
    ctx.fillRect(toX(10), toY(130), 40 * mapScale, 40 * mapScale);
    ctx.fillStyle = '#1982a6';
    ctx.beginPath();
    ctx.arc(toX(30), toY(150), 8.5 * mapScale, 0, Math.PI * 2);
    ctx.fill();

    // Solaris Airport Expressway, Apron & Runway 09/27
    ctx.fillStyle = '#252b38';
    ctx.fillRect(toX(-146), toY(484), 292 * mapScale, 120 * mapScale);
    ctx.fillStyle = '#2d3345';
    ctx.fillRect(toX(-9), toY(184), 18 * mapScale, 304 * mapScale);
    ctx.fillStyle = '#141821';
    ctx.fillRect(toX(-138), toY(549), 276 * mapScale, 34 * mapScale);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(toX(-132), toY(566));
    ctx.lineTo(toX(132), toY(566));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 190, 11, 0.72)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RWY 09 / 27', toX(0), toY(595));

    // Roads (5x5 Solaris Bay Grid [-120..180])
    ctx.fillStyle = '#2d3345';
    for (const rx of ROAD_COORDS) {
      ctx.fillRect(toX(rx - 8), toY(-128), 16 * mapScale, 316 * mapScale);
    }
    for (const rz of ROAD_COORDS) {
      ctx.fillRect(toX(-128), toY(rz - 8), 316 * mapScale, 16 * mapScale);
    }

    // Road center stripes
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    for (const rx of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(toX(rx), toY(-126));
      ctx.lineTo(toX(rx), toY(186));
      ctx.stroke();
    }
    for (const rz of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(toX(-126), toY(rz));
      ctx.lineTo(toX(186), toY(rz));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // City Blocks / Buildings
    for (const b of this.city.minimapBuildings) {
      if (b.round) {
        ctx.fillStyle = '#4f5878';
        ctx.beginPath();
        ctx.arc(toX(b.x), toY(b.z), b.w * 0.48 * mapScale, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#3f4763';
        ctx.fillRect(toX(b.x - b.w * 0.5), toY(b.z - b.d * 0.5), b.w * mapScale, b.d * mapScale);
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(toX(b.x - b.w * 0.5), toY(b.z - b.d * 0.5), b.w * mapScale, b.d * mapScale);
      }
    }

    // Secondary contract zone pips
    ctx.fillStyle = 'rgba(255, 190, 11, 0.45)';
    for (const gz of this.city.spawnPoints.gangZones) {
      ctx.beginPath();
      ctx.arc(toX(gz.x), toY(gz.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active GPS route line from Frank
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const gpsTarget = this.mission.active ? this.missionTargetPos : this.city.missionHubPos;
    ctx.strokeStyle = this.mission.active ? '#00f5d4' : '#ffbe0b';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(toX(px), toY(pz));
    ctx.lineTo(toX(gpsTarget.x), toY(gpsTarget.z));
    ctx.stroke();
    ctx.setLineDash([]);

    // Police & Gang blips
    for (const v of this.vehicles) {
      if (v.aiRole === 'police' && !v.exploded) {
        ctx.fillStyle = '#3a86ff';
        ctx.beginPath();
        ctx.arc(toX(v.x), toY(v.z), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const n of this.npcs) {
      if (!n.dead && n.role === 'gang') {
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.arc(toX(n.x), toY(n.z), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const rp of this.remotePlayers.values()) {
      const rx = toX(rp.x);
      const ry = toY(rp.z);
      ctx.fillStyle = `#${rp.color.toString(16).padStart(6, '0')}`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(rp.name, rx, ry - 9);
    }

    // Labeled Landmark Helper
    const drawPin = (wx: number, wz: number, code: string, title: string, color: string, textDark: boolean) => {
      const x = toX(wx);
      const y = toY(wz);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = textDark ? '#141022' : '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, x, y + 0.5);

      ctx.font = 'bold 10px sans-serif';
      const tw = ctx.measureText(title).width + 10;
      ctx.fillStyle = 'rgba(14, 11, 24, 0.88)';
      ctx.fillRect(x - tw * 0.5, y + 12, tw, 15);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - tw * 0.5, y + 12, tw, 15);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, x, y + 20);
    };

    drawPin(-214, 0, 'İ', 'KONYAALTI İSKELESİ', '#3a86ff', false);
    drawPin(-210, -152, 'F', 'KALEİÇİ FENERİ', '#ffd166', true);
    drawPin(-192, 165, 'D', 'DÜDEN ŞELALESİ (FALEZ)', '#06b6d4', true);
    drawPin(-82, 39, 'H', 'HADRIAN KAPISI', '#d97706', false);
    drawPin(-12, -238, 'TF', 'TÜNEKTEPE TELEFERİK', '#ef4444', false);
    // Compact top-labeled badges to prevent overlap with adjacent full-map pins
    const drawTopBadge = (wx: number, wz: number, title: string, color: string) => {
      const bx = toX(wx);
      const by = toY(wz);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 9px sans-serif';
      const btw = ctx.measureText(title).width + 8;
      ctx.fillStyle = 'rgba(14, 11, 24, 0.88)';
      ctx.fillRect(bx - btw * 0.5, by - 24, btw, 14);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - btw * 0.5, by - 24, btw, 14);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, bx, by - 17);
    };
    drawTopBadge(-158, -148, 'CAM PİRAMİT', '#38bdf8');
    drawTopBadge(-176, 134, 'HIDIRLIK KULESİ', '#eab308');
    drawTopBadge(-102, 24, 'YİVLİ MİNARE', '#ea580c');
    drawPin(-78, 282, 'L', 'ANTALYA LİMANI', '#f97316', true);
    drawPin(30, 150, 'P', 'KARAALİOĞLU PARKI', '#2ec4b6', true);
    drawPin(150, 90, 'AR', 'ANTALYA ARENA', '#dc2626', false);
    drawPin(this.city.airportPos.x, this.city.airportPos.z, 'A', 'ANTALYA HAVALİMANI', '#00f5d4', true);
    drawPin(this.city.payNSprayPos.x, this.city.payNSprayPos.z, 'B', 'BOYAHANE', '#2ec4b6', true);
    drawPin(this.city.weaponShopPos.x, this.city.weaponShopPos.z, 'S', 'SİLAHÇI', '#ff4d6d', false);
    drawPin(this.city.clothingShopPos.x, this.city.clothingShopPos.z, 'K', 'KIYAFETÇİ', '#ff70a6', false);
    drawPin(this.city.barberShopPos.x, this.city.barberShopPos.z, 'T', 'BERBER', '#38bdf8', true);
    const nextStart = this.city.missionStartPoints[this.missionCounter % this.city.missionStartPoints.length];
    drawPin(
      this.city.missionHubPos.x,
      this.city.missionHubPos.z,
      'G',
      `GÖREV ${nextStart.index}: ${nextStart.label.toUpperCase()}`,
      '#ffbe0b',
      true,
    );
    // Saat Kulesi badge right above Cumhuriyet Meydanı Görev Merkezi without colliding
    {
      const skx = toX(-30);
      const sky = toY(-30);
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(skx, sky, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 9px sans-serif';
      const stw = ctx.measureText('SAAT KULESİ').width + 8;
      ctx.fillStyle = 'rgba(14, 11, 24, 0.88)';
      ctx.fillRect(skx - stw * 0.5, sky - 24, stw, 14);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1;
      ctx.strokeRect(skx - stw * 0.5, sky - 24, stw, 14);
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SAAT KULESİ', skx, sky - 17);
    }
    if (this.mission.active) {
      drawPin(this.missionTargetPos.x, this.missionTargetPos.z, '★', 'AKTİF HEDEF', '#00f5d4', true);
    }

    // Frank's oriented player marker
    const fx = toX(px);
    const fy = toY(pz);
    const rot = this.currentVehicle ? this.currentVehicle.rotY : this.playerRotY;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(-rot);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(-6, -6);
    ctx.lineTo(0, -3);
    ctx.lineTo(6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Geometry Collision Helpers
  private resolveCircleWorldCollision(
    x: number,
    z: number,
    radius: number,
    apply: (nx: number, nz: number, hit: boolean) => void,
  ): void {
    this.resolveCircleWorldCollisionAtHeight(x, 0.5, z, radius, apply);
  }

  private resolveCircleWorldCollisionAtHeight(
    x: number,
    y: number,
    z: number,
    radius: number,
    apply: (nx: number, nz: number, hit: boolean) => void,
  ): void {
    let cx = x;
    let cz = z;
    let hit = false;
    for (const c of this.city.colliders) {
      if (y > c.height + 0.35) continue;
      if (c.minY !== undefined && y + 1.65 < c.minY) continue;
      const closestX = THREE.MathUtils.clamp(cx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(cz, c.minZ, c.maxZ);
      const dx = cx - closestX;
      const dz = cz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          cx += (dx / dist) * push;
          cz += (dz / dist) * push;
        } else {
          cx += radius;
        }
      }
    }
    apply(cx, cz, hit);
  }

  private resolveCircleAgainstVehicles(
    x: number,
    y: number,
    z: number,
    radius: number,
    excludeVehicle: VehicleEntity | null,
    apply: (nx: number, nz: number, hit: boolean, hitVeh: VehicleEntity | null) => void,
  ): void {
    let cx = x;
    let cz = z;
    let hit = false;
    let hitVeh: VehicleEntity | null = null;

    for (const v of this.vehicles) {
      if (v === excludeVehicle) continue;

      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      const rightX = Math.cos(v.rotY);
      const rightZ = -Math.sin(v.rotY);

      const dx = cx - v.x;
      const dz = cz - v.z;
      const localX = dx * rightX + dz * rightZ;
      const localZ = dx * fwdX + dz * fwdZ;

      // Two-tier height pass-through: allows jumping onto hoods/trunks & boat decks while keeping hulls solid
      let clearanceY: number;
      if (this.isWatercraft(v.type)) {
        clearanceY =
          v.type === 'ship'
            ? 2.55
            : v.type === 'yacht'
              ? localZ < -4.95
                ? 0.2
                : 0.86
              : v.type === 'gulet'
                ? 0.86
                : 0.42;
      } else {
        const roofY = v.type === 'suv' ? 1.54 : v.type === 'sports' ? 1.2 : v.type === 'motorcycle' ? 0.96 : 1.29;
        const isHoodOrTrunk = v.type !== 'motorcycle' && Math.abs(localZ) >= v.rig.halfLength * 0.44;
        clearanceY = v.type === 'motorcycle' ? 0.56 : isHoodOrTrunk ? 0.48 : roofY - 0.36;
      }
      if (y > v.y + clearanceY || y < v.y - 1.5) continue;

      const hw = v.rig.halfWidth + 0.04;
      const hl = v.rig.halfLength + 0.06;

      const clampedX = THREE.MathUtils.clamp(localX, -hw, hw);
      const clampedZ = THREE.MathUtils.clamp(localZ, -hl, hl);
      const diffX = localX - clampedX;
      const diffZ = localZ - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq < radius * radius) {
        hit = true;
        hitVeh = v;
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          const nxL = diffX / dist;
          const nzL = diffZ / dist;
          cx += (nxL * rightX + nzL * fwdX) * push;
          cz += (nxL * rightZ + nzL * fwdZ) * push;
        } else {
          // Inside vehicle OBB: push out via nearest edge
          const penX = hw - Math.abs(localX);
          const penZ = hl - Math.abs(localZ);
          if (penX < penZ) {
            const signX = localX >= 0 ? 1 : -1;
            const push = penX + radius;
            cx += rightX * signX * push;
            cz += rightZ * signX * push;
          } else {
            const signZ = localZ >= 0 ? 1 : -1;
            const push = penZ + radius;
            cx += fwdX * signZ * push;
            cz += fwdZ * signZ * push;
          }
        }
      }
    }

    apply(cx, cz, hit, hitVeh);
  }

  private getGroundHeightWithVehicles(
    x: number,
    y: number,
    z: number,
  ): { height: number; vehicle: VehicleEntity | null } {
    let h = this.getGroundHeight(x, z);
    let topVeh: VehicleEntity | null = null;
    for (const r of this.city.ramps) {
      const relX = x - r.x;
      const relZ = z - r.z;
      const along = relX * r.dirX + relZ * r.dirZ;
      const across = Math.abs(-relX * r.dirZ + relZ * r.dirX);
      if (across < r.width * 0.5 && along > -r.length * 0.5 && along < r.length * 0.52) {
        const t = Math.min(1, (along + r.length * 0.5) / r.length);
        h = Math.max(h, 0.01 + t * r.height);
      }
    }
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      const isBoat = this.isWatercraft(v.type);
      if (y < v.y + (isBoat ? (v.type === 'ship' ? 0.5 : -0.15) : 0.34)) continue;
      const dx = x - v.x;
      const dz = z - v.z;
      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      const rightX = Math.cos(v.rotY);
      const rightZ = -Math.sin(v.rotY);
      const localX = dx * rightX + dz * rightZ;
      const localZ = dx * fwdX + dz * fwdZ;
      const hw = v.rig.halfWidth + 0.06;
      const hl = v.rig.halfLength + 0.06;
      if (Math.abs(localX) <= hw && Math.abs(localZ) <= hl) {
        let deckH: number;
        if (v.type === 'ship') {
          if (localZ <= -9.7 && localZ >= -17.3) {
            deckH =
              Math.abs(localX) <= 5.2 && localZ >= -15.0 && localZ <= -10.6
                ? 10.35
                : Math.abs(localX) <= 4.1 && localZ >= -16.4 && localZ <= -10.2
                  ? 8.45
                  : 6.05;
          } else if (
            Math.abs(localX) <= 1.8 &&
            ((localZ >= 3.8 && localZ <= 11.4) || (localZ >= -4.6 && localZ <= 3.0))
          ) {
            deckH = 8.18;
          } else if (
            Math.abs(localX) <= 3.9 &&
            ((localZ >= 3.8 && localZ <= 11.4) || (localZ >= -4.6 && localZ <= 3.0))
          ) {
            deckH = 5.48;
          } else if (Math.abs(localX) <= 4.2 && localZ >= 11.4 && localZ <= 17.6) {
            deckH = 3.6;
          } else {
            deckH = 2.87;
          }
        } else if (v.type === 'yacht') {
          if (localZ < -4.95) {
            deckH = 0.32;
          } else if (Math.abs(localX) <= 1.32 && localZ <= 1.15 && localZ >= -3.05) {
            deckH = 2.12;
          } else {
            deckH = 1.0;
          }
        } else if (v.type === 'gulet') {
          deckH = Math.abs(localX) <= 1.35 && localZ >= -2.15 && localZ <= 3.05 ? 1.86 : 1.01;
        } else if (v.type === 'speedboat') {
          deckH = 0.56;
        } else {
          const roofH = v.type === 'suv' ? 1.56 : v.type === 'sports' ? 1.22 : v.type === 'motorcycle' ? 0.88 : 1.3;
          deckH = v.type === 'motorcycle' ? 0.84 : Math.abs(localZ) < hl * 0.44 ? roofH : 0.84;
        }
        const stepMargin = isBoat ? 0.72 : 0.42;
        if (y >= v.y + deckH - stepMargin && v.y + deckH > h) {
          h = v.y + deckH;
          topVeh = v;
        }
      }
    }
    return { height: h, vehicle: topVeh };
  }

  private testVehicleObbCollision(
    a: VehicleEntity,
    b: VehicleEntity,
  ): { nx: number; nz: number; overlap: number } | null {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const ahl = a.rig.halfLength + 0.04;
    const ahw = a.rig.halfWidth + 0.03;
    const bhl = b.rig.halfLength + 0.04;
    const bhw = b.rig.halfWidth + 0.03;

    // Fast radial broadphase reject
    const maxReach = ahl + bhl + 0.8;
    if (dx * dx + dz * dz > maxReach * maxReach) return null;

    const afx = Math.sin(a.rotY);
    const afz = Math.cos(a.rotY);
    const arx = afz;
    const arz = -afx;

    const bfx = Math.sin(b.rotY);
    const bfz = Math.cos(b.rotY);
    const brx = bfz;
    const brz = -bfx;

    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNz = 0;

    // 4 SAT separating axes
    for (let k = 0; k < 4; k++) {
      const ux = k === 0 ? afx : k === 1 ? arx : k === 2 ? bfx : brx;
      const uz = k === 0 ? afz : k === 1 ? arz : k === 2 ? bfz : brz;

      const centerProj = Math.abs(dx * ux + dz * uz);
      const ra = Math.abs(afx * ux + afz * uz) * ahl + Math.abs(arx * ux + arz * uz) * ahw;
      const rb = Math.abs(bfx * ux + bfz * uz) * bhl + Math.abs(brx * ux + brz * uz) * bhw;
      const overlap = ra + rb - centerProj;
      if (overlap <= 0) return null;

      if (overlap < minOverlap) {
        minOverlap = overlap;
        const sign = dx * ux + dz * uz >= 0 ? 1 : -1;
        bestNx = ux * sign;
        bestNz = uz * sign;
      }
    }

    return { nx: bestNx, nz: bestNz, overlap: minOverlap };
  }

  private rayIntersectSphere(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    sx: number,
    sy: number,
    sz: number,
    r: number,
  ): number | null {
    const fx = ox - sx;
    const fy = oy - sy;
    const fz = oz - sz;
    const b = 2 * (fx * dx + fy * dy + fz * dz);
    const c = fx * fx + fy * fy + fz * fz - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) * 0.5;
    return t >= 0 ? t : null;
  }

  private rayIntersectAABB2D(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    maxT: number,
  ): number | null {
    const invX = dx !== 0 ? 1 / dx : 1e9;
    const invZ = dz !== 0 ? 1 / dz : 1e9;
    const t1 = (minX - ox) * invX;
    const t2 = (maxX - ox) * invX;
    const t3 = (minZ - oz) * invZ;
    const t4 = (maxZ - oz) * invZ;
    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
    if (tmax < 0 || tmin > tmax || tmin > maxT) return null;
    return tmin >= 0 ? tmin : null;
  }

  private isPointNearBuilding(x: number, z: number, pad = 1.6): boolean {
    for (const c of this.city.colliders) {
      if (c.minY !== undefined && c.minY > 2.2) continue;
      if (c.height < 0.6) continue;
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  private hasLineOfSight2D(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return true;
    const ndx = dx / dist;
    const ndz = dz / dist;
    const maxT = dist - 0.35;
    for (const c of this.city.colliders) {
      if (c.minY !== undefined && c.minY > 2.2) continue;
      if (c.height < 1.1) continue;
      if (this.rayIntersectAABB2D(ax, az, ndx, ndz, c.minX, c.maxX, c.minZ, c.maxZ, maxT) !== null) {
        return false;
      }
    }
    return true;
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private emitHud(): void {
    const evadeTotal = 5.0 + this.wantedStars * 0.9;
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const shopDistanceMeters = Math.round(
      Math.hypot(this.city.weaponShopPos.x - px, this.city.weaponShopPos.z - pz),
    );
    const clothingDistanceMeters = Math.round(
      Math.hypot(this.city.clothingShopPos.x - px, this.city.clothingShopPos.z - pz),
    );
    const barberDistanceMeters = Math.round(
      Math.hypot(this.city.barberShopPos.x - px, this.city.barberShopPos.z - pz),
    );
    const missionHubDistanceMeters = Math.round(
      Math.hypot(this.city.missionHubPos.x - px, this.city.missionHubPos.z - pz),
    );
    const airportDistanceMeters = Math.round(
      Math.hypot(this.city.airportPos.x - px, this.city.airportPos.z - pz),
    );
    const onlinePlayers: OnlinePlayerInfo[] = Array.from(this.remotePlayers.values()).map((rp) => ({
      id: rp.id,
      name: rp.name,
      color: rp.color,
      inVehicle: rp.inVehicle,
      wantedStars: rp.wantedStars,
    }));
    const npcBubbles: NpcSpeechBubble[] = [];
    if (this.phase === 'playing' && !this.cutsceneActive) {
      const camPos = this.camera.position;
      const candidates: Array<{ npc: NpcEntity; dist: number; xPct: number; yPct: number }> = [];
      for (const n of this.npcs) {
        if (n.dead || !n.rig.group.visible || !n.speechText || !n.speechTone || (n.speechTimer ?? 0) <= 0) {
          continue;
        }
        const dist = Math.hypot(n.x - px, n.z - pz);
        if (dist > 28) continue;
        const headY = n.y + (n.cowerTimer && n.cowerTimer > 0 ? 1.55 : 2.15);
        this._speechProjVec.set(n.x, headY, n.z).project(this.camera);
        if (Math.abs(this._speechProjVec.z) >= 1) continue;
        const xPct = (this._speechProjVec.x * 0.5 + 0.5) * 100;
        const yPct = (-this._speechProjVec.y * 0.5 + 0.5) * 100;
        if (xPct < 6 || xPct > 94 || yPct < 10 || yPct > 88) continue;
        candidates.push({ npc: n, dist, xPct, yPct });
      }
      candidates.sort((a, b) => a.dist - b.dist);
      for (const item of candidates.slice(0, 3)) {
        const { npc, xPct, yPct } = item;
        const timer = npc.speechTimer ?? 0;
        const dur = npc.speechDuration ?? 3.0;
        const elapsed = Math.max(0, dur - timer);
        const fadeIn = Math.min(1, elapsed / 0.22);
        const fadeOut = Math.min(1, timer / 0.45);
        const camDist = camPos.distanceTo(this._speechProjVec.set(npc.x, npc.y + 1.8, npc.z));
        const distFade = THREE.MathUtils.clamp(1 - (camDist - 20) / 10, 0.25, 1);
        const opacity = Number((fadeIn * fadeOut * distFade).toFixed(3));
        const scale = Number(THREE.MathUtils.clamp(1.06 - (camDist - 6) * 0.015, 0.78, 1.05).toFixed(3));
        if (opacity <= 0.03) continue;
        npcBubbles.push({
          id: npc.id,
          role: npc.role,
          tone: npc.speechTone!,
          text: npc.speechText!,
          xPct: Number(xPct.toFixed(2)),
          yPct: Number(yPct.toFixed(2)),
          opacity,
          scale,
        });
      }
    }

    const t = getTranslations(this.language);
    this.onHudUpdate({
      phase: this.phase,
      language: this.language,
      playerName: this.playerName,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      armor: Math.ceil(this.armor),
      cash: this.cash,
      wantedStars: this.wantedStars,
      wantedHeat: Math.min(100, Math.round(this.wantedHeat)),
      wantedEvading: this.wantedEvading,
      wantedEvadeProgress:
        this.wantedStars > 0 ? Math.min(100, Math.round((this.wantedEvadeTimer / evadeTotal) * 100)) : 0,
      bustedProgress: Math.min(100, Math.round((this.bustedTimer / 3.0) * 100)),
      weapon: this.activeWeapon,
      ownedWeapons: { ...this.ownedWeapons },
      magAmmo: { ...this.magAmmo },
      ammo: { ...this.ammo },
      reloading: this.reloading,
      reloadProgress:
        this.reloading && this.reloadDuration > 0
          ? Math.min(100, Math.round(((this.reloadDuration - this.reloadTimer) / this.reloadDuration) * 100))
          : 0,
      isAiming: this.isAiming,
      nearWeaponShop: this.nearWeaponShop,
      nearClothingShop: this.nearClothingShop,
      nearBarberShop: this.nearBarberShop,
      appearance: { ...this.appearance },
      ownedOutfits: { ...this.ownedOutfits },
      ownedHairStyles: { ...this.ownedHairStyles },
      ownedHairColors: { ...this.ownedHairColors },
      ownedBeardStyles: { ...this.ownedBeardStyles },
      inVehicle: Boolean(this.currentVehicle),
      inAircraft: Boolean(
        this.currentVehicle && (this.currentVehicle.type === 'jet' || this.currentVehicle.type === 'airliner'),
      ),
      altitudeMeters: this.currentVehicle ? Math.max(0, Math.round(this.currentVehicle.y)) : 0,
      deathSequence: this.deathAnimType,
      vehicleName: this.currentVehicle ? this.currentVehicle.label : '',
      vehicleHp: this.currentVehicle
        ? Math.ceil((this.currentVehicle.hp / this.currentVehicle.maxHp) * 100)
        : 0,
      vehicleZoneDamage: this.currentVehicle
        ? { ...this.currentVehicle.zoneDamage }
        : { front: 0, rear: 0, left: 0, right: 0 },
      vehicleSpeedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 4.2) : 0,
      nitro: Math.round(this.nitro),
      mission: { ...this.mission },
      promptText: this.promptText,
      toastText: this.toastText,
      toastTone: this.toastTone,
      scoreStats: { ...this.stats },
      pointerLocked: this.pointerLocked,
      muted: this.audio.isMuted(),
      cameraModeLabel: this.getCameraModeLabel(),
      radarZoom: this.radarZoom,
      weather: this.weather,
      weatherLabel: t.weather[this.weather],
      timeOfDay: this.getTimeOfDayPhase(),
      timeOfDayLabel: t.timeOfDay[this.getTimeOfDayPhase()],
      timeClockText: this.getTimeClockText(),
      graphicsQuality: this.graphicsQuality,
      mouseSensitivity: this.mouseSensitivity,
      gamepadConnected: this.dualsense.state.connected,
      gamepadName: this.dualsense.state.name,
      hapticsEnabled: this.hapticsEnabled,
      onlineStatus: this.onlineStatus,
      onlineRoom: this.onlineRoom,
      onlinePlayers,
      onlineChat: this.onlineChat,
      shopDistanceMeters,
      clothingDistanceMeters,
      barberDistanceMeters,
      missionHubDistanceMeters,
      airportDistanceMeters,
      missionBanner: this.missionBanner ? { ...this.missionBanner } : null,
      cutscene:
        this.cutsceneActive && this.cutsceneBeats[this.cutsceneBeatIdx]
          ? {
              title: this.cutsceneTitle,
              speaker: this.cutsceneBeats[this.cutsceneBeatIdx].speaker,
              line: this.cutsceneBeats[this.cutsceneBeatIdx].line,
              beatIndex: this.cutsceneBeatIdx,
              totalBeats: this.cutsceneBeats.length,
            }
          : null,
      missionChoice: this.activeMissionChoice,
      npcBubbles,
    });
  }

  private updateAtmosphere(dt: number): void {
    if (this.phase === 'playing') {
      this.timeProgress = (this.timeProgress + dt / 220) % 1;
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const idx = WEATHER_ORDER.indexOf(this.weather);
        this.weather = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
        this.weatherTimer = this.weather === 'sunny' ? 85 : 65;
        this.showToast(getTranslations(this.language).engine.weatherToasts[this.weather], 'mission');
      }
    } else if (this.phase === 'title') {
      this.timeProgress = (this.timeProgress + dt / 320) % 1;
    }

    const targetRain = this.weather === 'rainy' ? 1 : 0;
    const targetFog = this.weather === 'foggy' ? 1 : 0;
    this.rainBlend = THREE.MathUtils.damp(this.rainBlend, targetRain, 0.85, dt);
    this.fogBlend = THREE.MathUtils.damp(this.fogBlend, targetFog, 0.85, dt);

    const rb = this.rainBlend;
    const fb = this.fogBlend;
    const clearW = Math.max(0, 1 - rb - fb);
    const wSum = clearW + rb + fb || 1;
    const cw = clearW / wSum;
    const rw = rb / wSum;
    const fw = fb / wSum;

    // Sample Antalya 24-hour atmospheric keyframe curve
    const tDay = this.timeProgress;
    let kfA = TIME_KEYFRAMES[0];
    let kfB = TIME_KEYFRAMES[TIME_KEYFRAMES.length - 1];
    for (let k = 0; k < TIME_KEYFRAMES.length - 1; k++) {
      if (tDay >= TIME_KEYFRAMES[k].t && tDay <= TIME_KEYFRAMES[k + 1].t) {
        kfA = TIME_KEYFRAMES[k];
        kfB = TIME_KEYFRAMES[k + 1];
        break;
      }
    }
    const span = Math.max(0.0001, kfB.t - kfA.t);
    const alpha = THREE.MathUtils.smoothstep((tDay - kfA.t) / span, 0, 1);

    // Sun & Moon celestial orbital vectors (Sunrise East -> Noon High South -> Sunset West over Antalya Konyaaltı Sea)
    const sunAngle = (tDay - 0.25) * Math.PI * 2;
    _sunDirVec.set(Math.cos(sunAngle) * 0.84, Math.sin(sunAngle) * 0.86, -0.34).normalize();
    _moonDirVec.set(-_sunDirVec.x, Math.max(-0.22, -_sunDirVec.y * 0.85), 0.36).normalize();

    const sunElev = _sunDirVec.y;
    const nightFactor = THREE.MathUtils.smoothstep(0.1 - sunElev, 0, 0.26);
    const twilightFactor = Math.exp(-Math.pow((sunElev - 0.05) / 0.14, 2));
    this.nightFactor = nightFactor;
    this.twilightFactor = twilightFactor;

    if (nightFactor < 0.55) {
      _activeCelestialVec.copy(_sunDirVec);
      _activeCelestialVec.y = Math.max(0.22, _activeCelestialVec.y);
      _activeCelestialVec.normalize();
    } else {
      _activeCelestialVec.copy(_moonDirVec);
      _activeCelestialVec.y = Math.max(0.26, _activeCelestialVec.y);
      _activeCelestialVec.normalize();
    }

    // Blend clear time-of-day colors with weather overrides (keeping rainy/foggy readable at night)
    const nightDim = THREE.MathUtils.lerp(1.0, 0.48, nightFactor);
    const dayTopR = THREE.MathUtils.lerp(kfA.top.r, kfB.top.r, alpha);
    const dayTopG = THREE.MathUtils.lerp(kfA.top.g, kfB.top.g, alpha);
    const dayTopB = THREE.MathUtils.lerp(kfA.top.b, kfB.top.b, alpha);
    const dayMidR = THREE.MathUtils.lerp(kfA.mid.r, kfB.mid.r, alpha);
    const dayMidG = THREE.MathUtils.lerp(kfA.mid.g, kfB.mid.g, alpha);
    const dayMidB = THREE.MathUtils.lerp(kfA.mid.b, kfB.mid.b, alpha);
    const dayHorR = THREE.MathUtils.lerp(kfA.horizon.r, kfB.horizon.r, alpha);
    const dayHorG = THREE.MathUtils.lerp(kfA.horizon.g, kfB.horizon.g, alpha);
    const dayHorB = THREE.MathUtils.lerp(kfA.horizon.b, kfB.horizon.b, alpha);
    const dayFogR = THREE.MathUtils.lerp(kfA.fog.r, kfB.fog.r, alpha);
    const dayFogG = THREE.MathUtils.lerp(kfA.fog.g, kfB.fog.g, alpha);
    const dayFogB = THREE.MathUtils.lerp(kfA.fog.b, kfB.fog.b, alpha);
    const dayDirR = THREE.MathUtils.lerp(kfA.dir.r, kfB.dir.r, alpha);
    const dayDirG = THREE.MathUtils.lerp(kfA.dir.g, kfB.dir.g, alpha);
    const dayDirB = THREE.MathUtils.lerp(kfA.dir.b, kfB.dir.b, alpha);
    const dayHSkyR = THREE.MathUtils.lerp(kfA.hemiSky.r, kfB.hemiSky.r, alpha);
    const dayHSkyG = THREE.MathUtils.lerp(kfA.hemiSky.g, kfB.hemiSky.g, alpha);
    const dayHSkyB = THREE.MathUtils.lerp(kfA.hemiSky.b, kfB.hemiSky.b, alpha);
    const dayHGndR = THREE.MathUtils.lerp(kfA.hemiGnd.r, kfB.hemiGnd.r, alpha);
    const dayHGndG = THREE.MathUtils.lerp(kfA.hemiGnd.g, kfB.hemiGnd.g, alpha);
    const dayHGndB = THREE.MathUtils.lerp(kfA.hemiGnd.b, kfB.hemiGnd.b, alpha);

    _skyTop.setRGB(
      dayTopR * cw + RAINY_TOP.r * nightDim * rw + FOGGY_TOP.r * nightDim * fw,
      dayTopG * cw + RAINY_TOP.g * nightDim * rw + FOGGY_TOP.g * nightDim * fw,
      dayTopB * cw + RAINY_TOP.b * nightDim * rw + FOGGY_TOP.b * nightDim * fw,
    );
    _skyMid.setRGB(
      dayMidR * cw + RAINY_MID.r * nightDim * rw + FOGGY_MID.r * nightDim * fw,
      dayMidG * cw + RAINY_MID.g * nightDim * rw + FOGGY_MID.g * nightDim * fw,
      dayMidB * cw + RAINY_MID.b * nightDim * rw + FOGGY_MID.b * nightDim * fw,
    );
    _skyHorizon.setRGB(
      dayHorR * cw + RAINY_HORIZON.r * nightDim * rw + FOGGY_HORIZON.r * nightDim * fw,
      dayHorG * cw + RAINY_HORIZON.g * nightDim * rw + FOGGY_HORIZON.g * nightDim * fw,
      dayHorB * cw + RAINY_HORIZON.b * nightDim * rw + FOGGY_HORIZON.b * nightDim * fw,
    );

    this.skyMat.uniforms.topColor.value.copy(_skyTop);
    this.skyMat.uniforms.midColor.value.copy(_skyMid);
    this.skyMat.uniforms.horizonColor.value.copy(_skyHorizon);
    this.skyMat.uniforms.sunDir.value.copy(_sunDirVec);
    this.skyMat.uniforms.moonDir.value.copy(_moonDirVec);
    this.skyMat.uniforms.uOvercast.value = THREE.MathUtils.clamp(rw * 0.92 + fw * 0.78, 0, 1);
    this.skyMat.uniforms.uFogBlend.value = fw;
    this.skyMat.uniforms.uNightFactor.value = nightFactor;
    this.skyMat.uniforms.uTwilightFactor.value = twilightFactor * cw;

    // Scene Fog & Background
    _fogCol.setRGB(
      dayFogR * cw + RAINY_FOG.r * nightDim * rw + FOGGY_FOG.r * nightDim * fw,
      dayFogG * cw + RAINY_FOG.g * nightDim * rw + FOGGY_FOG.g * nightDim * fw,
      dayFogB * cw + RAINY_FOG.b * nightDim * rw + FOGGY_FOG.b * nightDim * fw,
    );
    const fogExp = this.scene.fog as THREE.FogExp2;
    fogExp.color.copy(_fogCol);
    const flightAlt = this.currentVehicle ? Math.max(0, this.currentVehicle.y) : 0;
    const altFogScale = flightAlt > 4 ? Math.max(0.42, 1 - flightAlt / 160) : 1;
    const baseNightFog = THREE.MathUtils.lerp(0.00135, 0.00145, nightFactor);
    fogExp.density = (baseNightFog * cw + 0.0066 * rw + 0.0145 * fw) * altFogScale;
    (this.scene.background as THREE.Color).copy(_fogCol);

    // Directional Sun/Moon, Hemisphere, Environment & Exposure
    const clearDirInt = THREE.MathUtils.lerp(kfA.dirInt, kfB.dirInt, alpha);
    const clearHemiInt = THREE.MathUtils.lerp(kfA.hemiInt, kfB.hemiInt, alpha);
    const clearRimInt = THREE.MathUtils.lerp(kfA.rimInt, kfB.rimInt, alpha);
    const clearExposure = THREE.MathUtils.lerp(kfA.exposure, kfB.exposure, alpha);
    const clearEnvInt = THREE.MathUtils.lerp(kfA.envInt, kfB.envInt, alpha);

    _dirCol.setRGB(
      dayDirR * cw + RAINY_DIR.r * nightDim * rw + FOGGY_DIR.r * nightDim * fw,
      dayDirG * cw + RAINY_DIR.g * nightDim * rw + FOGGY_DIR.g * nightDim * fw,
      dayDirB * cw + RAINY_DIR.b * nightDim * rw + FOGGY_DIR.b * nightDim * fw,
    );
    this.dirLight.color.copy(_dirCol);
    this.dirLight.intensity = clearDirInt * cw + (1.06 * rw + 0.96 * fw) * nightDim;

    _hemiSkyCol.setRGB(
      dayHSkyR * cw + RAINY_HEMI_SKY.r * nightDim * rw + FOGGY_HEMI_SKY.r * nightDim * fw,
      dayHSkyG * cw + RAINY_HEMI_SKY.g * nightDim * rw + FOGGY_HEMI_SKY.g * nightDim * fw,
      dayHSkyB * cw + RAINY_HEMI_SKY.b * nightDim * rw + FOGGY_HEMI_SKY.b * nightDim * fw,
    );
    _hemiGroundCol.setRGB(
      dayHGndR * cw + RAINY_HEMI_GND.r * nightDim * rw + FOGGY_HEMI_GND.r * nightDim * fw,
      dayHGndG * cw + RAINY_HEMI_GND.g * nightDim * rw + FOGGY_HEMI_GND.g * nightDim * fw,
      dayHGndB * cw + RAINY_HEMI_GND.b * nightDim * rw + FOGGY_HEMI_GND.b * nightDim * fw,
    );
    this.hemiLight.color.copy(_hemiSkyCol);
    this.hemiLight.groundColor.copy(_hemiGroundCol);
    this.hemiLight.intensity = clearHemiInt * cw + (0.84 * rw + 0.9 * fw) * nightDim;
    this.rimLight.color.setHex(0xffe7cf).lerp(_skyHorizon, 0.35);
    this.rimLight.intensity = clearRimInt * cw + (0.34 * rw + 0.26 * fw) * nightDim;
    this.scene.environmentIntensity = clearEnvInt * cw + (0.68 * rw + 0.62 * fw) * nightDim;
    this.renderer.toneMappingExposure =
      clearExposure * cw + (0.98 * rw + 0.95 * fw) * THREE.MathUtils.lerp(1.0, 0.94, nightFactor);

    // Swap pre-baked HDR environment cubemap so chrome, glass, water & clearcoat paint mirror the real sky phase
    const envKey: 'day' | 'twilight' | 'night' =
      nightFactor > 0.58 ? 'night' : twilightFactor * cw > 0.36 ? 'twilight' : 'day';
    if (this.activeEnvKey !== envKey) {
      this.activeEnvKey = envKey;
      this.scene.environment =
        envKey === 'night' ? this.envNightTex : envKey === 'twilight' ? this.envTwilightTex : this.envDayTex;
    }

    // Sync Antalya Mediterranean Sea shader sun/moon shimmer, sky Fresnel reflection & waterfall lighting
    const waterMat = this.city.waterMesh.material as THREE.MeshPhysicalMaterial;
    _waterCol.lerpColors(kfA.water, kfB.water, alpha);
    waterMat.color.copy(_waterCol);
    waterMat.envMapIntensity = THREE.MathUtils.lerp(kfA.waterEnv, kfB.waterEnv, alpha);
    const wUniforms = waterMat.userData.shader?.uniforms;
    if (wUniforms) {
      wUniforms.uSunDir?.value.copy(_activeCelestialVec);
      wUniforms.uSkyHorizonCol?.value.copy(_skyHorizon);
      wUniforms.uSkyTopCol?.value.copy(_skyTop);
      wUniforms.uSunColor?.value.copy(_dirCol);
      if (wUniforms.uNightFactor) wUniforms.uNightFactor.value = nightFactor;
    }
    const waterfallLight = THREE.MathUtils.lerp(1.0, 0.56, nightFactor) * (1.0 - rw * 0.22);
    for (let i = 0; i < this.city.waterfallShaders.length; i++) {
      const wfU = this.city.waterfallShaders[i].uniforms;
      if (wfU.uLightFactor) wfU.uLightFactor.value = waterfallLight;
    }

    // Dynamic Night City Illumination: Streetlamps, Halos, Lit Apartment Windows & Landmarks
    const lampAlpha = Math.max(nightFactor, twilightFactor * 0.62, rw * 0.35, fw * 0.28);
    this.city.lampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(0.12, 3.2, lampAlpha);
    this.city.lampHaloMat.opacity = THREE.MathUtils.lerp(0.02, 0.72, lampAlpha);
    this.city.lampPoolMat.opacity = THREE.MathUtils.lerp(0.0, 0.64, lampAlpha);

    // Position 4 pooled dynamic streetlamp PointLights at the nearest bulbs around player/camera
    const focusX = this.phase === 'title' ? this.camera.position.x : (this.currentVehicle ? this.currentVehicle.x : this.playerX);
    const focusZ = this.phase === 'title' ? this.camera.position.z : (this.currentVehicle ? this.currentVehicle.z : this.playerZ);
    if (lampAlpha > 0.08 && this.city.lampPositions.length > 0 && !this.isSoftwareGl) {
      const lamps = this.city.lampPositions;
      let d0 = 1e9, d1 = 1e9, d2 = 1e9, d3 = 1e9;
      let i0 = 0, i1 = 0, i2 = 0, i3 = 0;
      for (let i = 0; i < lamps.length; i++) {
        const dx = lamps[i].x - focusX;
        const dz = lamps[i].z - focusZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < d0) {
          d3 = d2; i3 = i2;
          d2 = d1; i2 = i1;
          d1 = d0; i1 = i0;
          d0 = dSq; i0 = i;
        } else if (dSq < d1) {
          d3 = d2; i3 = i2;
          d2 = d1; i2 = i1;
          d1 = dSq; i1 = i;
        } else if (dSq < d2) {
          d3 = d2; i3 = i2;
          d2 = dSq; i2 = i;
        } else if (dSq < d3) {
          d3 = dSq; i3 = i;
        }
      }
      const indices = [i0, i1, i2, i3];
      const lightPower = lampAlpha * 28;
      for (let k = 0; k < this.streetLights.length; k++) {
        const lp = lamps[indices[k]];
        this.streetLights[k].position.set(lp.x, 5.25, lp.z);
        this.streetLights[k].intensity = lightPower;
      }
    } else {
      for (let k = 0; k < this.streetLights.length; k++) {
        this.streetLights[k].intensity = 0;
      }
    }

    const windowGlow = THREE.MathUtils.lerp(0.14, 1.95, Math.max(nightFactor, twilightFactor * 0.55));
    for (let i = 0; i < this.city.facadeMats.length; i++) {
      this.city.facadeMats[i].emissiveIntensity = windowGlow;
    }
    const accentScale = THREE.MathUtils.lerp(0.75, 2.6, lampAlpha);
    for (let i = 0; i < this.city.nightAccentMats.length; i++) {
      this.city.nightAccentMats[i].emissiveIntensity = accentScale;
    }

    // Wet Asphalt mirror sheen during rain & slight dampness during fog
    const wetAmount = Math.max(rw, fw * 0.25);
    const roadRough = THREE.MathUtils.lerp(0.88, 0.18, wetAmount);
    const roadMetal = THREE.MathUtils.lerp(0.08, 0.38, wetAmount);
    const roadEnv = THREE.MathUtils.lerp(1.45, 2.35, wetAmount);
    for (const rMat of this.city.roadMaterials) {
      rMat.roughness = roadRough;
      rMat.metalness = roadMetal;
      rMat.envMapIntensity = roadEnv;
    }

    if (this.vignettePass && this.deathAnimType === 'none') {
      this.vignettePass.uniforms.uTwilightFactor.value = twilightFactor * cw;
      this.vignettePass.uniforms.uNightFactor.value = nightFactor;
      this.vignettePass.uniforms.uWetness.value = wetAmount;
    }

    // Update 3D Rain Streak Particles around active camera/player
    const rainActive = rb > 0.025;
    this.rainLines.visible = rainActive;
    if (rainActive) {
      (this.rainLines.material as THREE.LineBasicMaterial).opacity = rb * 0.48;
      const cx = this.phase === 'title' ? this.camera.position.x : (this.currentVehicle ? this.currentVehicle.x : this.playerX);
      const cy = this.phase === 'title' ? 14 : (this.currentVehicle ? this.currentVehicle.y : this.playerY);
      const cz = this.phase === 'title' ? this.camera.position.z : (this.currentVehicle ? this.currentVehicle.z : this.playerZ);

      const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const offs = this.rainOffsets;
      const count = offs.length / 3;
      const fallY = 38 * dt;
      const windX = 3.8 * dt;
      const windZ = 1.4 * dt;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        let ox = offs[i3] + windX;
        let oy = offs[i3 + 1] - fallY;
        let oz = offs[i3 + 2] + windZ;

        if (oy < -2) oy += 34;
        if (ox > 38) ox -= 76;
        else if (ox < -38) ox += 76;
        if (oz > 38) oz -= 76;
        else if (oz < -38) oz += 76;

        offs[i3] = ox;
        offs[i3 + 1] = oy;
        offs[i3 + 2] = oz;

        const wx = cx + ox;
        const wy = cy + oy;
        const wz = cz + oz;
        const idx = i * 6;
        arr[idx] = wx;
        arr[idx + 1] = wy;
        arr[idx + 2] = wz;
        arr[idx + 3] = wx - 0.13;
        arr[idx + 4] = wy + 1.25;
        arr[idx + 5] = wz - 0.05;
      }
      posAttr.needsUpdate = true;

      // Occasional tiny raindrop splash ripples near player on ground
      if (this.phase === 'playing' && Math.random() < 0.35 * rb) {
        const sx = cx + (Math.random() - 0.5) * 26;
        const sz = cz + (Math.random() - 0.5) * 26;
        const sy = this.getGroundHeight(sx, sz) + 0.06;
        this.spawnParticles(sx, sy, sz, 1, 0xcbe8ff, 1.2, 0.18);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.onlineDesired = false;
    this.clearWsTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.clearRemotePlayers();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.composer?.dispose();

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('pagehide', this.onPageHideBound);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDownBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.onContextMenuBound);
    dom.removeEventListener('touchstart', this.onTouchStartBound);
    dom.removeEventListener('touchmove', this.onTouchMoveBound);
    dom.removeEventListener('touchend', this.onTouchEndBound);
    dom.removeEventListener('touchcancel', this.onTouchEndBound);
    dom.removeEventListener('webglcontextlost', this.onWebglContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onWebglContextRestoredBound);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });

    this.bulletHoleGeo.dispose();
    this.bulletMetalMat?.dispose();
    this.bulletGlassMat?.dispose();
    this.envDayTex?.dispose();
    this.envTwilightTex?.dispose();
    this.envNightTex?.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
