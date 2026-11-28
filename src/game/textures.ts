import * as THREE from 'three';

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface CityTextures {
  asphalt: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  intersection: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lampGlow: THREE.CanvasTexture;
  headlightGlow: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  facadeNormal: THREE.CanvasTexture;
  facadeRoughness: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  weaponShopSign: THREE.CanvasTexture;
  clothingShopSign: THREE.CanvasTexture;
  barberShopSign: THREE.CanvasTexture;
  airportSign: THREE.CanvasTexture;
  highwaySign: THREE.CanvasTexture;
  kiremitRoof: THREE.CanvasTexture;
  yivliBrick: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  antalyaMonument: THREE.CanvasTexture;
  turkishFlag: THREE.CanvasTexture;
  nostalgiaTram: THREE.CanvasTexture;
  hadrianInscription: THREE.CanvasTexture;
  rusticatedStone: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  facades: FacadeTextureSet[];
  charFaces: THREE.CanvasTexture[];
  charEyes: THREE.CanvasTexture[];
  faceNormal: THREE.CanvasTexture;
  faceRoughness: THREE.CanvasTexture;
  skinDetailMap: THREE.CanvasTexture;
  skinNormal: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  hairStrand: THREE.CanvasTexture;
  hairNormal: THREE.CanvasTexture;
  hairRoughness: THREE.CanvasTexture;
  denim: THREE.CanvasTexture;
  denimNormal: THREE.CanvasTexture;
  denimRoughness: THREE.CanvasTexture;
  leather: THREE.CanvasTexture;
  leatherNormal: THREE.CanvasTexture;
  leatherRoughness: THREE.CanvasTexture;
  fabric: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  fabricRoughness: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  bulletHoleMetal: THREE.CanvasTexture;
  bulletHoleGlass: THREE.CanvasTexture;
  taxiSign: THREE.CanvasTexture;
  policeHood: THREE.CanvasTexture;
  carPaintFlakeNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(4, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export function createCityTextures(maxAnisotropy: number): CityTextures {
  const created: THREE.Texture[] = [];

  // 1. Asphalt Road Tile (512x512 multi-tone stone aggregate, realistic tire tracks, crisp markings & drainage)
  const [roadCanvas, rCtx] = makeCanvas(512, 512);
  rCtx.fillStyle = '#1b1d25';
  rCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 18 + Math.floor(Math.random() * 34);
    const warmShift = i % 7 === 0 ? 4 : 0;
    rCtx.fillStyle = `rgb(${v + warmShift},${v + 2},${v + 6})`;
    rCtx.fillRect(x, y, i % 5 === 0 ? 2.0 : 1.4, 1.4);
  }
  // Smooth polished wheel ruts + subtle bitumen center stain
  const rutL = rCtx.createLinearGradient(78, 0, 178, 0);
  rutL.addColorStop(0, 'rgba(6,7,11,0)');
  rutL.addColorStop(0.5, 'rgba(6,7,11,0.38)');
  rutL.addColorStop(1, 'rgba(6,7,11,0)');
  rCtx.fillStyle = rutL;
  rCtx.fillRect(78, 0, 100, 512);

  const rutR = rCtx.createLinearGradient(334, 0, 434, 0);
  rutR.addColorStop(0, 'rgba(6,7,11,0)');
  rutR.addColorStop(0.5, 'rgba(6,7,11,0.38)');
  rutR.addColorStop(1, 'rgba(6,7,11,0)');
  rCtx.fillStyle = rutR;
  rCtx.fillRect(334, 0, 100, 512);

  // Tar-sealed asphalt cracks & cast-iron manhole cover
  rCtx.strokeStyle = 'rgba(8, 9, 13, 0.72)';
  rCtx.lineWidth = 1.8;
  rCtx.beginPath();
  rCtx.moveTo(136, 72);
  rCtx.lineTo(164, 184);
  rCtx.lineTo(150, 296);
  rCtx.lineTo(172, 360);
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.moveTo(356, 130);
  rCtx.lineTo(342, 224);
  rCtx.stroke();

  rCtx.fillStyle = '#15171d';
  rCtx.beginPath();
  rCtx.arc(384, 340, 14, 0, Math.PI * 2);
  rCtx.fill();
  rCtx.strokeStyle = '#3f4656';
  rCtx.lineWidth = 2.4;
  rCtx.stroke();

  // Crisp edge lines & slotted storm grates
  rCtx.fillStyle = '#e7ebf3';
  rCtx.fillRect(14, 0, 7, 512);
  rCtx.fillRect(491, 0, 7, 512);
  rCtx.fillStyle = '#101218';
  for (let gy = 48; gy < 512; gy += 192) {
    rCtx.fillRect(26, gy, 14, 28);
    rCtx.fillRect(472, gy, 14, 28);
    rCtx.fillStyle = '#2d323e';
    for (let s = 4; s < 26; s += 5) {
      rCtx.fillRect(28, gy + s, 10, 2);
      rCtx.fillRect(474, gy + s, 10, 2);
    }
    rCtx.fillStyle = '#101218';
  }

  // Double dashed amber center line with faint micro-aggregate wear
  rCtx.fillStyle = '#f5bc42';
  for (let y = 18; y < 512; y += 64) {
    rCtx.fillRect(247, y, 6, 36);
    rCtx.fillRect(259, y, 6, 36);
  }
  rCtx.fillStyle = 'rgba(20, 22, 28, 0.14)';
  for (let i = 0; i < 180; i++) {
    rCtx.fillRect(245 + Math.random() * 22, Math.random() * 512, 2, 2);
  }
  const asphalt = finalizeTexture(roadCanvas, maxAnisotropy, true);
  created.push(asphalt);

  // 1b. Asphalt Roughness Map (512x512 linear: tire groove sheen & natural puddle reflection pools)
  const [roughCanvas, roughCtx] = makeCanvas(512, 512);
  roughCtx.fillStyle = 'rgb(208,208,208)';
  roughCtx.fillRect(0, 0, 512, 512);
  roughCtx.fillStyle = 'rgba(112,112,112,0.52)';
  roughCtx.fillRect(90, 0, 76, 512);
  roughCtx.fillRect(346, 0, 76, 512);
  for (let i = 0; i < 52; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 22 + Math.random() * 56;
    const rg = roughCtx.createRadialGradient(px, py, 4, px, py, rad);
    rg.addColorStop(0, 'rgba(34,34,34,0.86)');
    rg.addColorStop(0.55, 'rgba(104,104,104,0.45)');
    rg.addColorStop(1, 'rgba(208,208,208,0)');
    roughCtx.fillStyle = rg;
    roughCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  const asphaltRoughness = finalizeTexture(roughCanvas, maxAnisotropy, false);
  created.push(asphaltRoughness);

  // 1c. Asphalt Normal Map (512x512 crisp aggregate micro-relief + wheel rut slope)
  const [normCanvas, normCtx] = makeCanvas(512, 512);
  const imgData = normCtx.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) {
    const nx = 128 + (Math.random() - 0.5) * 62;
    const ny = 128 + (Math.random() - 0.5) * 62;
    imgData.data[i * 4] = nx;
    imgData.data[i * 4 + 1] = ny;
    imgData.data[i * 4 + 2] = 238;
    imgData.data[i * 4 + 3] = 255;
  }
  normCtx.putImageData(imgData, 0, 0);
  const asphaltNormal = finalizeTexture(normCanvas, maxAnisotropy, false, 3, 3);
  created.push(asphaltNormal);

  // 2. Intersection Tile with Crisp Crosswalks & Stop Bars
  const [intCanvas, iCtx] = makeCanvas(512, 512);
  iCtx.fillStyle = '#1a1c24';
  iCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 18 + Math.floor(Math.random() * 30);
    iCtx.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
    iCtx.fillRect(x, y, 1.8, 1.8);
  }
  iCtx.fillStyle = '#eef1f6';
  for (let k = 48; k < 464; k += 44) {
    iCtx.fillRect(k, 16, 24, 52);
    iCtx.fillRect(k, 444, 24, 52);
    iCtx.fillRect(16, k, 52, 24);
    iCtx.fillRect(444, k, 52, 24);
  }
  const intersection = finalizeTexture(intCanvas, maxAnisotropy, true);
  created.push(intersection);

  // 3. Antalya Travertine & Limestone Sidewalk Paving Tile (512x512 multi-tone slabs & bevels)
  const [swCanvas, sCtx] = makeCanvas(512, 512);
  sCtx.fillStyle = '#aca194';
  sCtx.fillRect(0, 0, 512, 512);
  const tileStep = 128;
  for (let ty = 0; ty < 512; ty += tileStep) {
    for (let tx = 0; tx < 512; tx += tileStep) {
      const tint = Math.floor((Math.random() - 0.5) * 20);
      sCtx.fillStyle = `rgb(${172 + tint},${162 + tint},${148 + tint})`;
      sCtx.fillRect(tx + 2, ty + 2, tileStep - 4, tileStep - 4);
      sCtx.fillStyle = 'rgba(255,250,240,0.16)';
      sCtx.fillRect(tx + 3, ty + 3, tileStep - 6, 3);
      sCtx.fillRect(tx + 3, ty + 3, 3, tileStep - 6);
      sCtx.fillStyle = 'rgba(42,35,28,0.10)';
      sCtx.fillRect(tx + 3, ty + tileStep - 6, tileStep - 6, 3);
    }
  }
  for (let i = 0; i < 12000; i++) {
    const v = 132 + Math.floor(Math.random() * 52);
    sCtx.fillStyle = `rgba(${v},${v - 6},${v - 12},0.34)`;
    sCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  sCtx.strokeStyle = 'rgba(40, 35, 32, 0.52)';
  sCtx.lineWidth = 4;
  for (let p = 0; p <= 512; p += tileStep) {
    sCtx.beginPath();
    sCtx.moveTo(p, 0);
    sCtx.lineTo(p, 512);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, p);
    sCtx.lineTo(512, p);
    sCtx.stroke();
  }
  const sidewalk = finalizeTexture(swCanvas, maxAnisotropy, true, 6, 6);
  created.push(sidewalk);

  // 3b. Sidewalk Paver Normal Map (512x512 chamfered joint bevels + natural travertine micro-grain)
  const [swnCanvas, swnCtx] = makeCanvas(512, 512);
  const swnImg = swnCtx.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) {
    swnImg.data[i * 4] = 128 + Math.round((Math.random() - 0.5) * 20);
    swnImg.data[i * 4 + 1] = 128 + Math.round((Math.random() - 0.5) * 20);
    swnImg.data[i * 4 + 2] = 246;
    swnImg.data[i * 4 + 3] = 255;
  }
  swnCtx.putImageData(swnImg, 0, 0);
  for (let p = 0; p < 512; p += 128) {
    swnCtx.fillStyle = 'rgb(78,128,234)';
    swnCtx.fillRect(p, 0, 4, 512);
    swnCtx.fillStyle = 'rgb(178,128,234)';
    swnCtx.fillRect(p + 4, 0, 4, 512);
    swnCtx.fillStyle = 'rgb(128,78,234)';
    swnCtx.fillRect(0, p, 512, 4);
    swnCtx.fillStyle = 'rgb(128,178,234)';
    swnCtx.fillRect(0, p + 4, 512, 4);
  }
  const sidewalkNormal = finalizeTexture(swnCanvas, maxAnisotropy, false, 6, 6);
  created.push(sidewalkNormal);

  // 4. Konyaaltı Beach Sand & Smooth Mediterranean Pebbles Texture
  const [sandCanvas, sandCtx] = makeCanvas(512, 512);
  sandCtx.fillStyle = '#dec9a4';
  sandCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) {
    const wave = Math.sin((y / 512) * Math.PI * 14) * 0.5 + 0.5;
    sandCtx.fillStyle = `rgba(182, 156, 118, ${0.06 + wave * 0.06})`;
    sandCtx.fillRect(0, y, 512, 3);
  }
  for (let i = 0; i < 12000; i++) {
    const r = 198 + Math.floor(Math.random() * 38);
    const g = 178 + Math.floor(Math.random() * 36);
    const b = 142 + Math.floor(Math.random() * 34);
    sandCtx.fillStyle = `rgb(${r},${g},${b})`;
    sandCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Smooth Konyaaltı coastal pebbles
  for (let i = 0; i < 650; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const tone = 135 + Math.floor(Math.random() * 78);
    sandCtx.fillStyle = `rgba(${tone},${tone - 4},${tone - 10},0.48)`;
    sandCtx.beginPath();
    sandCtx.ellipse(px, py, 2 + Math.random() * 2.5, 1.5 + Math.random() * 2, Math.random() * Math.PI, 0, Math.PI * 2);
    sandCtx.fill();
  }
  const sand = finalizeTexture(sandCanvas, maxAnisotropy, true, 8, 16);
  created.push(sand);

  // 5. Multi-Octave Water Ripple Normal Map (512x512 linear)
  const [wNormCanvas, wnCtx] = makeCanvas(512, 512);
  const wData = wnCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = (x / 512) * Math.PI * 2;
      const v = (y / 512) * Math.PI * 2;
      const gx =
        Math.cos(u * 3 + Math.sin(v * 2) * 0.85) * 0.44 +
        Math.cos(u * 6 - v * 4 + 0.7) * 0.3 +
        Math.cos(u * 11 + v * 7 - 0.4) * 0.18 +
        Math.cos(u * 19 - v * 15) * 0.1 +
        Math.sin(u * 31 + v * 23) * 0.05;
      const gy =
        Math.sin(v * 4 + Math.cos(u * 3) * 0.85) * 0.44 +
        Math.sin(v * 7 + u * 5 - 0.5) * 0.3 +
        Math.sin(v * 12 - u * 9 + 0.6) * 0.18 +
        Math.sin(v * 21 + u * 17) * 0.1 +
        Math.cos(v * 33 - u * 21) * 0.05;
      const idx = (y * 512 + x) * 4;
      wData.data[idx] = THREE.MathUtils.clamp(Math.round(128 + gx * 42), 48, 208);
      wData.data[idx + 1] = THREE.MathUtils.clamp(Math.round(128 + gy * 42), 48, 208);
      wData.data[idx + 2] = 246;
      wData.data[idx + 3] = 255;
    }
  }
  wnCtx.putImageData(wData, 0, 0);
  const waterNormal = finalizeTexture(wNormCanvas, maxAnisotropy, false, 18, 32);
  created.push(waterNormal);

  // 6. Contact Shadow Radial Texture
  const [shCanvas, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(6, 5, 12, 0.82)');
  grad.addColorStop(0.55, 'rgba(6, 5, 12, 0.38)');
  grad.addColorStop(1, 'rgba(6, 5, 12, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  created.push(contactShadow);

  // 7. Streetlamp Warm Ground Glow Texture
  const [lgCanvas, lgCtx] = makeCanvas(128, 128);
  const lgGrad = lgCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  lgGrad.addColorStop(0, 'rgba(255, 224, 150, 0.65)');
  lgGrad.addColorStop(0.35, 'rgba(255, 185, 95, 0.28)');
  lgGrad.addColorStop(0.75, 'rgba(255, 150, 65, 0.08)');
  lgGrad.addColorStop(1, 'rgba(255, 140, 60, 0)');
  lgCtx.fillStyle = lgGrad;
  lgCtx.fillRect(0, 0, 128, 128);
  const lampGlow = new THREE.CanvasTexture(lgCanvas);
  lampGlow.colorSpace = THREE.SRGBColorSpace;
  lampGlow.needsUpdate = true;
  created.push(lampGlow);

  // 8. Vehicle Headlight Cone Ground Glow Texture
  const [hlCanvas, hlCtx] = makeCanvas(128, 256);
  const hlGrad = hlCtx.createLinearGradient(0, 256, 0, 0);
  hlGrad.addColorStop(0, 'rgba(255, 244, 208, 0.65)');
  hlGrad.addColorStop(0.55, 'rgba(255, 230, 175, 0.24)');
  hlGrad.addColorStop(1, 'rgba(255, 220, 150, 0)');
  hlCtx.fillStyle = hlGrad;
  hlCtx.beginPath();
  hlCtx.moveTo(46, 256);
  hlCtx.lineTo(82, 256);
  hlCtx.lineTo(124, 0);
  hlCtx.lineTo(4, 0);
  hlCtx.closePath();
  hlCtx.fill();
  const headlightGlow = new THREE.CanvasTexture(hlCanvas);
  headlightGlow.colorSpace = THREE.SRGBColorSpace;
  headlightGlow.needsUpdate = true;
  created.push(headlightGlow);

  // 9. Antalya Mediterranean Building Facades (Cream Stucco, Lara Turquoise Glass, Kaleiçi Stone & Travertine)
  const facadeConfigs = [
    { wall: '#f3ece0', trim: '#d66843', winLit: '#ffe3a3', winDark: '#365473', neon: '#f97316' },
    { wall: '#e5eef5', trim: '#0ea5e9', winLit: '#fff1ba', winDark: '#194a6e', neon: '#00b4d8' },
    { wall: '#ead7bd', trim: '#8c5339', winLit: '#ffd58c', winDark: '#3d302a', neon: '#ffbe0b' },
    { wall: '#dfd3c1', trim: '#b8563a', winLit: '#ffe6ad', winDark: '#2c4257', neon: '#e63946' },
  ];

  const facades: FacadeTextureSet[] = facadeConfigs.map((cfg) => {
    const [fc, ctx] = makeCanvas(512, 512);
    const [ec, eCtx] = makeCanvas(512, 512);

    ctx.fillStyle = cfg.wall;
    ctx.fillRect(0, 0, 512, 512);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, 512, 512);

    // Fine architectural stone/concrete micro-texture
    for (let i = 0; i < 5500; i++) {
      const gx = Math.random() * 512;
      const gy = Math.random() * 448;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Architectural pilasters, cornice ledges & brushed metal spandrel bands
    for (let x = 0; x < 512; x += 128) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 8, 448);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 8, 0, 2, 448);
    }
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y, 512, 5);
      ctx.fillStyle = cfg.trim;
      ctx.fillRect(0, y + 5, 512, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, y + 9, 512, 1.5);
    }

    // Window grid (8 cols x 7 upper floors) with depth-shaded room interiors & specular reflections
    const cols = 8;
    const rows = 7;
    const padX = 18;
    const padY = 12;
    const cellW = 512 / cols;
    const cellH = 448 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * cellW + padX * 0.6;
        const wy = r * cellH + padY;
        const ww = cellW - padX * 1.2;
        const wh = cellH - padY * 1.8;

        ctx.fillStyle = 'rgba(12, 14, 24, 0.8)';
        ctx.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);

        const isLit = Math.random() > 0.38;
        if (isLit) {
          const wGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          wGrad.addColorStop(0, cfg.winLit);
          wGrad.addColorStop(0.55, '#eb9f58');
          wGrad.addColorStop(1, '#78442f');
          ctx.fillStyle = wGrad;
        } else {
          const dGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          dGrad.addColorStop(0, '#4d648d');
          dGrad.addColorStop(0.45, '#2b3954');
          dGrad.addColorStop(1, cfg.winDark);
          ctx.fillStyle = dGrad;
        }
        ctx.fillRect(wx, wy, ww, wh);

        // Window mullion, Mediterranean balcony railing & horizontal blinds
        ctx.fillStyle = 'rgba(18, 20, 30, 0.5)';
        ctx.fillRect(wx, wy + wh * 0.48, ww, 2);
        ctx.fillRect(wx + ww * 0.49, wy, 1.5, wh);
        // Mediterranean balcony balustrade across lower third of apartment windows
        ctx.fillStyle = 'rgba(240, 234, 224, 0.72)';
        ctx.fillRect(wx - 1.5, wy + wh * 0.72, ww + 3, 2.2);
        for (let bx = 3; bx < ww - 2; bx += 5) {
          ctx.fillRect(wx + bx, wy + wh * 0.72, 1.4, wh * 0.28);
        }
        if (isLit && Math.random() > 0.45) {
          ctx.fillStyle = 'rgba(20, 16, 26, 0.28)';
          ctx.fillRect(wx, wy, ww, wh * 0.3);
        }

        // Diagonal sunset sky glare streak across glass
        ctx.fillStyle = 'rgba(255, 224, 195, 0.24)';
        ctx.beginPath();
        ctx.moveTo(wx + 2, wy + 2);
        ctx.lineTo(wx + ww * 0.48, wy + 2);
        ctx.lineTo(wx + ww * 0.22, wy + wh - 2);
        ctx.lineTo(wx + 2, wy + wh - 2);
        ctx.closePath();
        ctx.fill();

        if (isLit) {
          const eGrad = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
          eGrad.addColorStop(0, cfg.winLit);
          eGrad.addColorStop(1, '#8c4c22');
          eCtx.fillStyle = eGrad;
          eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
      }
    }

    // Ground floor storefront & glowing neon fascia
    ctx.fillStyle = '#141722';
    ctx.fillRect(0, 448, 512, 64);
    ctx.fillStyle = cfg.neon;
    ctx.fillRect(14, 446, 484, 7);
    const shopGrad = ctx.createLinearGradient(0, 464, 0, 500);
    shopGrad.addColorStop(0, '#ffe3a3');
    shopGrad.addColorStop(1, '#cf7d3e');
    ctx.fillStyle = shopGrad;
    ctx.fillRect(36, 464, 180, 36);
    ctx.fillRect(296, 464, 180, 36);

    eCtx.fillStyle = cfg.neon;
    eCtx.fillRect(14, 446, 484, 7);
    eCtx.fillStyle = '#ffcf70';
    eCtx.fillRect(36, 464, 180, 36);
    eCtx.fillRect(296, 464, 180, 36);

    const map = finalizeTexture(fc, maxAnisotropy, true);
    const emissiveMap = finalizeTexture(ec, maxAnisotropy, true);
    created.push(map, emissiveMap);
    return { map, emissiveMap };
  });

  // 10. Architectural Facade Relief Normal Map (recessed window frames & spandrel ledges)
  const [fnCanvas, fnCtx] = makeCanvas(512, 512);
  fnCtx.fillStyle = 'rgb(128,128,255)';
  fnCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    fnCtx.fillStyle = 'rgb(128,185,238)';
    fnCtx.fillRect(0, y, 512, 5);
    fnCtx.fillStyle = 'rgb(128,76,238)';
    fnCtx.fillRect(0, y + 6, 512, 4);
  }
  const fCellW = 512 / 8;
  const fCellH = 448 / 7;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 8; c++) {
      const wx = c * fCellW + 11;
      const wy = r * fCellH + 12;
      const ww = fCellW - 22;
      const wh = fCellH - 22;
      fnCtx.strokeStyle = 'rgb(88,88,242)';
      fnCtx.lineWidth = 3.5;
      fnCtx.strokeRect(wx, wy, ww, wh);
    }
  }
  const facadeNormal = finalizeTexture(fnCanvas, maxAnisotropy, false);
  created.push(facadeNormal);

  // 10b. Architectural Facade Roughness Map (matte walls vs mirror-like architectural glazing)
  const [frCanvas, frCtx] = makeCanvas(512, 512);
  frCtx.fillStyle = 'rgb(232,232,232)';
  frCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 8; c++) {
      const wx = c * fCellW + 11;
      const wy = r * fCellH + 12;
      const ww = fCellW - 22;
      const wh = fCellH - 22;
      frCtx.fillStyle = 'rgb(26,26,26)';
      frCtx.fillRect(wx, wy, ww, wh);
    }
  }
  frCtx.fillStyle = 'rgb(32,32,32)';
  frCtx.fillRect(36, 464, 180, 36);
  frCtx.fillRect(296, 464, 180, 36);
  const facadeRoughness = finalizeTexture(frCanvas, maxAnisotropy, false);
  created.push(facadeRoughness);

  // 10c. Mountain Rock & Soil Detail Albedo + Normal Maps (512x512 crisp mineral & rock strata)
  const [tmCanvas, tmCtx] = makeCanvas(512, 512);
  tmCtx.fillStyle = '#dcdad5';
  tmCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const shade = 172 + Math.floor(Math.random() * 76);
    tmCtx.fillStyle = `rgb(${shade},${shade - 2},${shade - 5})`;
    tmCtx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 2, 2);
  }
  tmCtx.strokeStyle = 'rgba(85, 78, 72, 0.28)';
  tmCtx.lineWidth = 1.8;
  for (let s = 0; s < 42; s++) {
    const y0 = Math.random() * 512;
    tmCtx.beginPath();
    tmCtx.moveTo(0, y0);
    tmCtx.lineTo(512, y0 + (Math.random() - 0.5) * 48);
    tmCtx.stroke();
  }
  const terrainMap = finalizeTexture(tmCanvas, maxAnisotropy, true, 24, 24);
  created.push(terrainMap);

  const [tnCanvas, tnCtx] = makeCanvas(256, 256);
  const tnImg = tnCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const gx = Math.cos(u * 5 + Math.sin(v * 4)) * 0.65 + Math.cos(u * 13) * 0.25 + (Math.random() - 0.5) * 0.45;
      const gy = Math.sin(v * 6 + Math.cos(u * 3)) * 0.65 + Math.sin(v * 14) * 0.25 + (Math.random() - 0.5) * 0.45;
      const idx = (y * 256 + x) * 4;
      tnImg.data[idx] = Math.round(128 + gx * 52);
      tnImg.data[idx + 1] = Math.round(128 + gy * 52);
      tnImg.data[idx + 2] = 234;
      tnImg.data[idx + 3] = 255;
    }
  }
  tnCtx.putImageData(tnImg, 0, 0);
  const terrainNormal = finalizeTexture(tnCanvas, maxAnisotropy, false, 24, 24);
  created.push(terrainNormal);

  // 11. Weapon Shop Storefront Neon Sign ("ANTALYA ARMS // SİLAHÇI")
  const [wsCanvas, wsCtx] = makeCanvas(512, 128);
  wsCtx.fillStyle = '#140c16';
  wsCtx.fillRect(0, 0, 512, 128);
  wsCtx.strokeStyle = '#ff4d6d';
  wsCtx.lineWidth = 6;
  wsCtx.strokeRect(6, 6, 500, 116);
  wsCtx.fillStyle = '#ffbe0b';
  wsCtx.font = 'bold 42px sans-serif';
  wsCtx.textAlign = 'center';
  wsCtx.fillText('ANTALYA ARMS', 256, 62);
  wsCtx.fillStyle = '#ff6b6b';
  wsCtx.font = 'bold 26px sans-serif';
  wsCtx.fillText('SİLAH & CEPHANE MAĞAZASI', 256, 102);
  const weaponShopSign = finalizeTexture(wsCanvas, maxAnisotropy, true);
  created.push(weaponShopSign);

  // 11b. Clothing Store Storefront Neon Sign ("ANTALYA STYLE // KIYAFET & MODA")
  const [csCanvas, csCtx] = makeCanvas(512, 128);
  csCtx.fillStyle = '#190b1e';
  csCtx.fillRect(0, 0, 512, 128);
  csCtx.strokeStyle = '#ff70a6';
  csCtx.lineWidth = 6;
  csCtx.strokeRect(6, 6, 500, 116);
  csCtx.fillStyle = '#ffd166';
  csCtx.font = 'bold 40px sans-serif';
  csCtx.textAlign = 'center';
  csCtx.fillText('ANTALYA STYLE', 256, 62);
  csCtx.fillStyle = '#ff85b3';
  csCtx.font = 'bold 25px sans-serif';
  csCtx.fillText('KIYAFET & MODA BUTİĞİ', 256, 102);
  const clothingShopSign = finalizeTexture(csCanvas, maxAnisotropy, true);
  created.push(clothingShopSign);

  // 11c. Barber Shop Storefront Neon Sign ("ANTALYA CUTS // BERBER & TIRAŞ")
  const [bsCanvas, bsCtx] = makeCanvas(512, 128);
  bsCtx.fillStyle = '#0c1626';
  bsCtx.fillRect(0, 0, 512, 128);
  bsCtx.strokeStyle = '#38bdf8';
  bsCtx.lineWidth = 6;
  bsCtx.strokeRect(6, 6, 500, 116);
  bsCtx.fillStyle = '#f8fafc';
  bsCtx.font = 'bold 40px sans-serif';
  bsCtx.textAlign = 'center';
  bsCtx.fillText('ANTALYA CUTS', 256, 62);
  bsCtx.fillStyle = '#38bdf8';
  bsCtx.font = 'bold 25px sans-serif';
  bsCtx.fillText('BERBER & TIRAŞ SALONU', 256, 102);
  const barberShopSign = finalizeTexture(bsCanvas, maxAnisotropy, true);
  created.push(barberShopSign);

  // 11d. Antalya International Airport Terminal Sign
  const [apCanvas, apCtx] = makeCanvas(1024, 160);
  apCtx.fillStyle = '#0c1626';
  apCtx.fillRect(0, 0, 1024, 160);
  apCtx.strokeStyle = '#00f5d4';
  apCtx.lineWidth = 6;
  apCtx.strokeRect(8, 8, 1008, 144);
  apCtx.fillStyle = '#f8fafc';
  apCtx.font = 'bold 48px sans-serif';
  apCtx.textAlign = 'center';
  apCtx.fillText('ANTALYA INTL AIRPORT', 512, 76);
  apCtx.fillStyle = '#ffbe0b';
  apCtx.font = 'bold 28px sans-serif';
  apCtx.fillText('TERMINAL 1  •  PIST 09 / 27  •  ULUSLARARASI HAVALIMANI', 512, 126);
  const airportSign = finalizeTexture(apCanvas, maxAnisotropy, true);
  created.push(airportSign);

  // 11d-2. Antalya Highway Overhead Gantry Sign
  const [hwCanvas, hwCtx] = makeCanvas(512, 128);
  hwCtx.fillStyle = '#0c6b58';
  hwCtx.fillRect(0, 0, 512, 128);
  hwCtx.strokeStyle = '#f8fafc';
  hwCtx.lineWidth = 6;
  hwCtx.strokeRect(8, 8, 496, 112);
  hwCtx.fillStyle = '#ffffff';
  hwCtx.font = 'bold 34px sans-serif';
  hwCtx.textAlign = 'center';
  hwCtx.fillText('ANTALYA HAVALIMANI  ✈', 256, 58);
  hwCtx.fillStyle = '#fde68a';
  hwCtx.font = 'bold 22px sans-serif';
  hwCtx.fillText('KONYAALTI  •  LARA  •  KALEİÇİ', 256, 98);
  const highwaySign = finalizeTexture(hwCanvas, maxAnisotropy, true);
  created.push(highwaySign);

  // 11d-3. Terracotta Kiremit Roof Tile Texture (Kaleiçi & Antalya Apartments)
  const [krCanvas, krCtx] = makeCanvas(256, 256);
  krCtx.fillStyle = '#b4492d';
  krCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    krCtx.fillStyle = 'rgba(65, 20, 12, 0.35)';
    krCtx.fillRect(0, y + 20, 256, 4);
    for (let x = 0; x < 256; x += 22) {
      const shade = Math.floor((Math.random() - 0.5) * 26);
      krCtx.fillStyle = `rgb(${182 + shade}, ${76 + Math.floor(shade * 0.5)}, ${46 + Math.floor(shade * 0.4)})`;
      krCtx.fillRect(x + 2, y + 1, 18, 19);
      krCtx.fillStyle = 'rgba(255, 195, 150, 0.16)';
      krCtx.fillRect(x + 4, y + 2, 4, 17);
    }
  }
  const kiremitRoof = finalizeTexture(krCanvas, maxAnisotropy, true, 3, 3);
  created.push(kiremitRoof);

  // 11d-4. Seljuk Yivli Minare Terracotta Brick & Turquoise Çini Band Texture
  const [ybCanvas, ybCtx] = makeCanvas(256, 256);
  ybCtx.fillStyle = '#b85d38';
  ybCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 256; row += 12) {
    const offset = (row / 12) % 2 === 0 ? 0 : 14;
    for (let col = -16; col < 256; col += 28) {
      const tone = Math.floor((Math.random() - 0.5) * 28);
      ybCtx.fillStyle = `rgb(${182 + tone},${94 + Math.floor(tone * 0.6)},${56 + Math.floor(tone * 0.4)})`;
      ybCtx.fillRect(col + offset + 1, row + 1, 25, 9);
    }
  }
  // Ornate Seljuk turquoise ceramic mosaic collar near top
  ybCtx.fillStyle = '#0ea5a3';
  ybCtx.fillRect(0, 14, 256, 24);
  ybCtx.fillStyle = '#1e3a8a';
  for (let x = 8; x < 256; x += 24) {
    ybCtx.beginPath();
    ybCtx.moveTo(x, 18);
    ybCtx.lineTo(x + 8, 26);
    ybCtx.lineTo(x, 34);
    ybCtx.lineTo(x - 8, 26);
    ybCtx.closePath();
    ybCtx.fill();
  }
  const yivliBrick = finalizeTexture(ybCanvas, maxAnisotropy, true, 2, 3);
  created.push(yivliBrick);

  // 11d-5. Antalya Saat Kulesi Clock Dial
  const [ckCanvas, ckCtx] = makeCanvas(256, 256);
  ckCtx.fillStyle = '#cfc5b4';
  ckCtx.fillRect(0, 0, 256, 256);
  ckCtx.fillStyle = '#f8f5ee';
  ckCtx.beginPath();
  ckCtx.arc(128, 128, 108, 0, Math.PI * 2);
  ckCtx.fill();
  ckCtx.strokeStyle = '#3c342e';
  ckCtx.lineWidth = 10;
  ckCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ckCtx.strokeStyle = '#1f1b18';
    ckCtx.lineWidth = i % 3 === 0 ? 6 : 3;
    ckCtx.beginPath();
    ckCtx.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
    ckCtx.lineTo(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98);
    ckCtx.stroke();
  }
  ckCtx.strokeStyle = '#111827';
  ckCtx.lineCap = 'round';
  ckCtx.lineWidth = 8;
  ckCtx.beginPath();
  ckCtx.moveTo(128, 128);
  ckCtx.lineTo(128 + 46, 128 - 28);
  ckCtx.stroke();
  ckCtx.lineWidth = 5;
  ckCtx.beginPath();
  ckCtx.moveTo(128, 128);
  ckCtx.lineTo(128 - 18, 128 - 72);
  ckCtx.stroke();
  ckCtx.fillStyle = '#b45309';
  ckCtx.beginPath();
  ckCtx.arc(128, 128, 8, 0, Math.PI * 2);
  ckCtx.fill();
  const clockFace = finalizeTexture(ckCanvas, maxAnisotropy, true);
  created.push(clockFace);

  // 11d-6. "I ❤ ANTALYA" Waterfront Monument Sign
  const [amCanvas, amCtx] = makeCanvas(512, 128);
  amCtx.fillStyle = '#f8fafc';
  amCtx.fillRect(0, 0, 512, 128);
  amCtx.fillStyle = '#0ea5e9';
  amCtx.fillRect(0, 106, 512, 22);
  amCtx.fillStyle = '#0f172a';
  amCtx.font = 'bold 62px sans-serif';
  amCtx.textAlign = 'center';
  amCtx.fillText('I     ANTALYA', 256, 84);
  amCtx.fillStyle = '#e11d48';
  amCtx.beginPath();
  amCtx.arc(107, 50, 15, 0, Math.PI * 2);
  amCtx.arc(133, 50, 15, 0, Math.PI * 2);
  amCtx.moveTo(93, 56);
  amCtx.lineTo(120, 88);
  amCtx.lineTo(147, 56);
  amCtx.fill();
  const antalyaMonument = finalizeTexture(amCanvas, maxAnisotropy, true);
  created.push(antalyaMonument);

  // 11d-7. Turkish Flag (Ay-Yıldız)
  const [tfCanvas, tfCtx] = makeCanvas(256, 160);
  tfCtx.fillStyle = '#e30a17';
  tfCtx.fillRect(0, 0, 256, 160);
  tfCtx.fillStyle = '#ffffff';
  tfCtx.beginPath();
  tfCtx.arc(96, 80, 38, 0, Math.PI * 2);
  tfCtx.fill();
  tfCtx.fillStyle = '#e30a17';
  tfCtx.beginPath();
  tfCtx.arc(106, 80, 30, 0, Math.PI * 2);
  tfCtx.fill();
  tfCtx.fillStyle = '#ffffff';
  tfCtx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? 17 : 7;
    const sx = 148 + Math.cos(a) * rad;
    const sy = 80 + Math.sin(a) * rad;
    if (i === 0) tfCtx.moveTo(sx, sy);
    else tfCtx.lineTo(sx, sy);
  }
  tfCtx.closePath();
  tfCtx.fill();
  const turkishFlag = finalizeTexture(tfCanvas, maxAnisotropy, true);
  created.push(turkishFlag);

  // 11d-8. Antalya Nostalji Tramvayı Livery Texture
  const [ntCanvas, ntCtx] = makeCanvas(512, 160);
  ntCtx.fillStyle = '#f6efe2';
  ntCtx.fillRect(0, 0, 512, 160);
  ntCtx.fillStyle = '#c81e2b';
  ntCtx.fillRect(0, 90, 512, 70);
  ntCtx.fillStyle = '#f59e0b';
  ntCtx.fillRect(0, 85, 512, 6);
  ntCtx.fillStyle = '#1e293b';
  for (let wx = 32; wx < 470; wx += 88) {
    ntCtx.fillRect(wx, 20, 64, 52);
    ntCtx.fillStyle = '#93c5fd';
    ntCtx.fillRect(wx + 4, 24, 56, 44);
    ntCtx.fillStyle = '#1e293b';
  }
  ntCtx.fillStyle = '#ffffff';
  ntCtx.font = 'bold 24px sans-serif';
  ntCtx.textAlign = 'center';
  ntCtx.fillText('ANTALYA NOSTALJİ TRAMVAYI', 256, 132);
  const nostalgiaTram = finalizeTexture(ntCanvas, maxAnisotropy, true);
  created.push(nostalgiaTram);

  // 11d-9. Hadrian's Gate Roman Marble Frieze Inscription Plaque
  const [hiCanvas, hiCtx] = makeCanvas(512, 96);
  hiCtx.fillStyle = '#e6dccb';
  hiCtx.fillRect(0, 0, 512, 96);
  hiCtx.strokeStyle = '#9c8a72';
  hiCtx.lineWidth = 4;
  hiCtx.strokeRect(6, 6, 500, 84);
  hiCtx.fillStyle = '#4a3d2d';
  hiCtx.font = 'bold 26px serif';
  hiCtx.textAlign = 'center';
  hiCtx.fillText('IMP · CAESAR · HADRIANUS · AD 130', 256, 46);
  hiCtx.fillStyle = '#735e46';
  hiCtx.font = 'bold 18px serif';
  hiCtx.fillText('ÜÇKAPILAR  •  ANTALYA KALEİÇİ', 256, 74);
  const hadrianInscription = finalizeTexture(hiCanvas, maxAnisotropy, true);
  created.push(hadrianInscription);

  // 11d-10. Antalya Travertine & Roman/Seljuk Ashlar Stone Masonry Texture
  const [rsCanvas, rsCtx] = makeCanvas(256, 256);
  rsCtx.fillStyle = '#c8b9a2';
  rsCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 256; row += 32) {
    const offset = (row / 32) % 2 === 0 ? 0 : 32;
    for (let col = -32; col < 256; col += 64) {
      const shade = Math.floor((Math.random() - 0.5) * 24);
      rsCtx.fillStyle = `rgb(${202 + shade},${186 + shade},${161 + shade})`;
      rsCtx.fillRect(col + offset + 2, row + 2, 60, 28);
      rsCtx.fillStyle = 'rgba(255,250,240,0.16)';
      rsCtx.fillRect(col + offset + 2, row + 2, 60, 3);
      rsCtx.fillStyle = 'rgba(72,60,46,0.22)';
      rsCtx.fillRect(col + offset + 2, row + 28, 60, 2);
    }
  }
  const rusticatedStone = finalizeTexture(rsCanvas, maxAnisotropy, true, 3, 2);
  created.push(rusticatedStone);

  // 11e. Runway 09 / 27 Asphalt Texture with Piano Keys, Numbers & Centerline
  const [rwCanvas, rwCtx] = makeCanvas(2048, 512);
  rwCtx.fillStyle = '#1f232b';
  rwCtx.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 18000; i++) {
    const rx = Math.random() * 2048;
    const ry = Math.random() * 512;
    rwCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    rwCtx.fillRect(rx, ry, 2, 2);
  }
  // Tire rubber skid zones near both touchdown zones
  rwCtx.fillStyle = 'rgba(10, 12, 16, 0.42)';
  rwCtx.fillRect(190, 156, 320, 200);
  rwCtx.fillRect(1538, 156, 320, 200);
  // Crisp white edge lines
  rwCtx.fillStyle = '#e2e8f0';
  rwCtx.fillRect(18, 24, 2012, 12);
  rwCtx.fillRect(18, 476, 2012, 12);
  // Threshold piano keys (both ends)
  for (let k = 0; k < 8; k++) {
    const ky = 56 + k * 52;
    rwCtx.fillRect(36, ky, 92, 26);
    rwCtx.fillRect(1920, ky, 92, 26);
  }
  // Runway numbers 09 (West) and 27 (East)
  rwCtx.save();
  rwCtx.translate(215, 256);
  rwCtx.rotate(Math.PI / 2);
  rwCtx.fillStyle = '#f1f5f9';
  rwCtx.font = 'bold 92px monospace';
  rwCtx.textAlign = 'center';
  rwCtx.textBaseline = 'middle';
  rwCtx.fillText('09', 0, 0);
  rwCtx.restore();
  rwCtx.save();
  rwCtx.translate(1833, 256);
  rwCtx.rotate(-Math.PI / 2);
  rwCtx.fillStyle = '#f1f5f9';
  rwCtx.font = 'bold 92px monospace';
  rwCtx.textAlign = 'center';
  rwCtx.textBaseline = 'middle';
  rwCtx.fillText('27', 0, 0);
  rwCtx.restore();
  // Touchdown bars & dashed centerline
  rwCtx.fillStyle = '#f1f5f9';
  rwCtx.fillRect(340, 146, 86, 22);
  rwCtx.fillRect(340, 344, 86, 22);
  rwCtx.fillRect(1622, 146, 86, 22);
  rwCtx.fillRect(1622, 344, 86, 22);
  for (let cx = 310; cx <= 1700; cx += 92) {
    rwCtx.fillRect(cx, 248, 54, 16);
  }
  const runway = finalizeTexture(rwCanvas, maxAnisotropy, true);
  created.push(runway);

  // 12. Ultra-Crisp 1024x1024 Photorealistic Human Skin & Facial Maps (pixel-aligned to real-proportioned 3D charHeadGeo UV)
  const projHeadUV = (px: number, py: number, pz: number, size = 1024): { x: number; y: number } => {
    const x0 = px / 0.086;
    const y0 = Math.max(-1, Math.min(1, py / 0.118));
    const z0 = pz / 0.104;
    const theta = Math.atan2(x0, z0);
    const s = theta / Math.PI;
    const g = Math.sign(s) * (1.65 * Math.abs(s) - 0.65 * s * s);
    const u = 0.5 + 0.5 * g;
    const v = 0.5 + Math.asin(y0) / Math.PI;
    return { x: u * size, y: (1 - v) * size };
  };

  const facePalettes = [
    { rgb: [222, 169, 134], skin: '#dea986', highlight: '#f3cdb4', shade: '#9e6243', warm: '#c46352', eye: '#4a3525', irisOuter: '#1f150e', hair: '#181311', lip: '#a25b52', stubble: true, freckles: false, mole: [0.032, -0.021] as [number, number] },
    { rgb: [210, 152, 114], skin: '#d29872', highlight: '#eab998', shade: '#8f573a', warm: '#b85c4b', eye: '#34648f', irisOuter: '#183450', hair: '#251913', lip: '#935249', stubble: true, freckles: false, mole: [-0.034, -0.011] as [number, number] },
    { rgb: [158, 105, 72], skin: '#9e6948', highlight: '#bc8663', shade: '#683c23', warm: '#8d4938', eye: '#352216', irisOuter: '#180e08', hair: '#141215', lip: '#74423b', stubble: false, freckles: false, mole: [0.027, -0.034] as [number, number] },
    { rgb: [233, 188, 162], skin: '#e9bca2', highlight: '#fbdecb', shade: '#b57e61', warm: '#cf7462', eye: '#467856', irisOuter: '#203f2b', hair: '#4a3122', lip: '#ad655e', stubble: false, freckles: true, mole: [-0.026, -0.024] as [number, number] },
    { rgb: [215, 160, 123], skin: '#d7a07b', highlight: '#efc4a6', shade: '#975e3f', warm: '#bf6552', eye: '#664a2b', irisOuter: '#312111', hair: '#1d1613', lip: '#96534b', stubble: false, freckles: false, mole: [0.037, -0.006] as [number, number] },
    { rgb: [235, 193, 169], skin: '#ebc1a9', highlight: '#fce4d5', shade: '#b98367', warm: '#d17b68', eye: '#4a769c', irisOuter: '#22405c', hair: '#69472c', lip: '#b26b62', stubble: true, freckles: true, mole: [-0.031, 0.005] as [number, number] },
    { rgb: [194, 141, 108], skin: '#c28d6c', highlight: '#ddac8c', shade: '#814e34', warm: '#ab5645', eye: '#57422a', irisOuter: '#291d11', hair: '#2e2725', lip: '#8a4c45', stubble: true, freckles: false, mole: [0.024, -0.014] as [number, number] },
    { rgb: [122, 79, 55], skin: '#7a4f37', highlight: '#98694e', shade: '#4c2b1a', warm: '#6e372a', eye: '#291a11', irisOuter: '#120a06', hair: '#111013', lip: '#5d322c', stubble: false, freckles: false, mole: [-0.029, -0.019] as [number, number] },
  ];

  const ptCenter = projHeadUV(0, 0.003, 0.104);
  const ptFore = projHeadUV(0, 0.068, 0.085);
  const ptNoseTip = projHeadUV(0, -0.014, 0.104);
  const ptNostrilL = projHeadUV(-0.007, -0.021, 0.102);
  const ptNostrilR = projHeadUV(0.007, -0.021, 0.102);
  const ptLipC = projHeadUV(0, -0.045, 0.095);
  const ptLipL = projHeadUV(-0.018, -0.044, 0.092);
  const ptLipR = projHeadUV(0.018, -0.044, 0.092);
  const ptChin = projHeadUV(0, -0.081, 0.072);
  const ptCheekL = projHeadUV(-0.040, -0.010, 0.090);
  const ptCheekR = projHeadUV(0.040, -0.010, 0.090);
  const ptEyeL = projHeadUV(-0.0285, 0.012, 0.097);
  const ptEyeR = projHeadUV(0.0285, 0.012, 0.097);

  // Fast deterministic hash & smooth 2D fBm value-noise for native 1024x1024 dermal synthesis
  const fastHash2D = (ix: number, iy: number, seed: number): number => {
    let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const skinNoise2D = (x: number, y: number, seedOff: number): number => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = fastHash2D(ix, iy, seedOff);
    const b = fastHash2D(ix + 1, iy, seedOff);
    const c = fastHash2D(ix, iy + 1, seedOff);
    const d = fastHash2D(ix + 1, iy + 1, seedOff);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  // Precompute native 1024x1024 organic dermal melanin mottling, cellular pore field & Langer skin relief once
  const poreField1024 = new Float32Array(1024 * 1024);
  const macroDermal1024 = new Float32Array(1024 * 1024);
  const noseX1024 = ptNoseTip.x;
  const noseY1024 = ptNoseTip.y;
  const chinY1024 = ptChin.y;
  const foreY1024 = ptFore.y;

  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const idx = y * 1024 + x;
      const nMacro = skinNoise2D(x * 0.022, y * 0.022, 11) - 0.5;
      const nMid = skinNoise2D(x * 0.075, y * 0.075, 37) - 0.5;
      const nFine = skinNoise2D(x * 0.24, y * 0.24, 73) - 0.5;
      macroDermal1024[idx] = nMacro * 0.65 + nMid * 0.35;

      // Organic cellular pore dimples (concentrated in T-zone, nose, inner cheeks & chin) + diagonal Langer tension lines
      const poreCellA = skinNoise2D(x * 0.48 + nMid * 1.6, y * 0.48 + nMacro * 1.6, 101);
      const poreCellB = skinNoise2D(x * 0.85 - nFine * 0.9, y * 0.85 + nMid * 1.1, 149);
      const poreDip = Math.pow(Math.max(0, 0.58 - poreCellA) / 0.58, 1.7) * 0.72 + (poreCellB - 0.5) * 0.28;
      const langerLine = Math.sin((x * 0.16 + y * 0.09) + nMid * 2.8) * 0.16;

      const dNose = Math.hypot((x - noseX1024) * 1.04, y - noseY1024);
      const dChin = Math.hypot(x - noseX1024, y - chinY1024);
      const dFore = Math.hypot((x - noseX1024) * 0.7, y - foreY1024);
      const tZoneBoost =
        dNose < 135 ? 1.35 : dChin < 70 || dFore < 110 ? 1.1 : 0.72;
      poreField1024[idx] = (nFine * 0.22 - poreDip * 0.75 + langerLine) * tZoneBoost;
    }
  }

  const charFaces = facePalettes.map((fp, palIdx) => {
    // 1) Native 1024x1024 per-pixel dermal albedo synthesis (epidermal melanin, haemoglobin warmth & micro-pores)
    const [fc, fCtx] = makeCanvas(1024, 1024);
    const fImg = fCtx.createImageData(1024, 1024);
    const fd = fImg.data;
    const [br, bg, bb] = fp.rgb;
    const palShift = (palIdx * 131 + palIdx * 37 * 1024) & 1048575;
    const lipY1024 = ptLipC.y;

    for (let y = 0; y < 1024; y++) {
      const jawCool = y > lipY1024 + 8 ? Math.min(1, (y - lipY1024 - 8) / 145) : 0;
      for (let x = 0; x < 1024; x++) {
        const idx = y * 1024 + x;
        const sIdx = (idx + palShift) & 1048575;
        const macro = macroDermal1024[sIdx];
        const pore = poreField1024[idx];

        // Natural anatomical capillary flush across nose bridge, cheeks & forehead + cooler beard/jaw undertone
        const dxN = (x - noseX1024) / 184;
        const dyN = (y - noseY1024) / 152;
        const midFaceFlush = Math.exp(-(dxN * dxN + dyN * dyN));

        const r = br + macro * 18 + pore * 11 + midFaceFlush * 10 - jawCool * 6;
        const g = bg + macro * 13 + pore * 10 - midFaceFlush * 2 - jawCool * 4;
        const b = bb + macro * 10 + pore * 8 - midFaceFlush * 6 + jawCool * 2;

        const p4 = idx * 4;
        fd[p4] = Math.max(0, Math.min(255, Math.round(r)));
        fd[p4 + 1] = Math.max(0, Math.min(255, Math.round(g)));
        fd[p4 + 2] = Math.max(0, Math.min(255, Math.round(b)));
        fd[p4 + 3] = 255;
      }
    }
    fCtx.putImageData(fImg, 0, 0);

    let seed = 1337 + palIdx * 977;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Soft organic tonal vignette & subcutaneous depth around temples/jaw/neck
    const faceBaseGrad = fCtx.createRadialGradient(ptCenter.x, ptCenter.y, 70, ptCenter.x, ptCenter.y, 375);
    faceBaseGrad.addColorStop(0, fp.highlight);
    faceBaseGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
    faceBaseGrad.addColorStop(1, fp.shade);
    fCtx.globalAlpha = 0.22;
    fCtx.fillStyle = faceBaseGrad;
    fCtx.fillRect(0, 0, 1024, 1024);
    fCtx.globalAlpha = 1;

    // Natural skin imperfections: soft freckles + sun-kissed melanin speckles + unique beauty mark/mole
    if (fp.freckles) {
      for (let i = 0; i < 190; i++) {
        const fx = ptNoseTip.x + (rand() - 0.5) * 230;
        const fy = ptNoseTip.y - 24 + (rand() - 0.35) * 98;
        const fr = 1.0 + rand() * 1.8;
        const fg = fCtx.createRadialGradient(fx, fy, 0.2, fx, fy, fr);
        fg.addColorStop(0, `rgba(112, 58, 34, ${0.14 + rand() * 0.16})`);
        fg.addColorStop(1, 'rgba(112, 58, 34, 0)');
        fCtx.fillStyle = fg;
        fCtx.beginPath();
        fCtx.arc(fx, fy, fr, 0, Math.PI * 2);
        fCtx.fill();
      }
    }
    const molePt = projHeadUV(fp.mole[0], fp.mole[1], 0.095);
    const moleGrad = fCtx.createRadialGradient(molePt.x, molePt.y, 0.5, molePt.x, molePt.y, 3.4);
    moleGrad.addColorStop(0, 'rgba(54, 28, 20, 0.68)');
    moleGrad.addColorStop(1, 'rgba(54, 28, 20, 0)');
    fCtx.fillStyle = moleGrad;
    fCtx.beginPath();
    fCtx.arc(molePt.x, molePt.y, 3.4, 0, Math.PI * 2);
    fCtx.fill();

    // Soft organic hairline gradient at crown & nape
    const hairlineGrad = fCtx.createLinearGradient(0, 0, 0, 245);
    hairlineGrad.addColorStop(0, fp.hair);
    hairlineGrad.addColorStop(0.5, fp.hair);
    hairlineGrad.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.globalAlpha = 0.24;
    fCtx.fillStyle = hairlineGrad;
    fCtx.fillRect(0, 0, 1024, 245);
    fCtx.globalAlpha = 1;

    // Forehead specular warmth & subtle natural expression creases
    const foreGrad = fCtx.createRadialGradient(ptFore.x, ptFore.y + 32, 14, ptFore.x, ptFore.y + 32, 152);
    foreGrad.addColorStop(0, 'rgba(255, 242, 228, 0.17)');
    foreGrad.addColorStop(1, 'rgba(255, 242, 228, 0)');
    fCtx.fillStyle = foreGrad;
    fCtx.fillRect(ptFore.x - 160, ptFore.y - 90, 320, 220);

    fCtx.strokeStyle = fp.shade;
    fCtx.globalAlpha = 0.085;
    fCtx.lineWidth = 2.2;
    [ptFore.y + 20, ptFore.y + 38, ptFore.y + 54].forEach((fy) => {
      fCtx.beginPath();
      fCtx.moveTo(ptCenter.x - 76, fy);
      fCtx.quadraticCurveTo(ptCenter.x, fy - 5, ptCenter.x + 76, fy);
      fCtx.stroke();
    });
    [-7, 7].forEach((gx) => {
      fCtx.beginPath();
      fCtx.moveTo(ptCenter.x + gx, ptEyeL.y - 52);
      fCtx.lineTo(ptCenter.x + gx * 0.85, ptEyeL.y - 32);
      fCtx.stroke();
    });
    fCtx.globalAlpha = 1;

    // Cheekbone malar warmth & natural capillary flush
    [ptCheekL, ptCheekR].forEach((cpt) => {
      const blush = fCtx.createRadialGradient(cpt.x, cpt.y + 14, 12, cpt.x, cpt.y + 14, 90);
      blush.addColorStop(0, fp.warm);
      blush.addColorStop(0.55, 'rgba(186, 84, 68, 0.09)');
      blush.addColorStop(1, 'rgba(186, 84, 68, 0)');
      fCtx.globalAlpha = 0.25;
      fCtx.fillStyle = blush;
      fCtx.fillRect(cpt.x - 92, cpt.y - 76, 184, 184);

      const malar = fCtx.createRadialGradient(cpt.x, cpt.y - 10, 6, cpt.x, cpt.y - 10, 58);
      malar.addColorStop(0, fp.highlight);
      malar.addColorStop(1, 'rgba(255,255,255,0)');
      fCtx.globalAlpha = 0.28;
      fCtx.fillStyle = malar;
      fCtx.fillRect(cpt.x - 62, cpt.y - 70, 124, 124);
      fCtx.globalAlpha = 1;
    });

    // Subtle soft nasolabial fold shadow
    fCtx.strokeStyle = fp.shade;
    fCtx.globalAlpha = 0.15;
    fCtx.lineWidth = 4.6;
    [-1, 1].forEach((s) => {
      const pTop = projHeadUV(s * 0.013, -0.019, 0.101);
      const pMid = projHeadUV(s * 0.025, -0.038, 0.094);
      const pBot = projHeadUV(s * 0.028, -0.056, 0.088);
      fCtx.beginPath();
      fCtx.moveTo(pTop.x, pTop.y);
      fCtx.quadraticCurveTo(pMid.x, pMid.y, pBot.x, pBot.y);
      fCtx.stroke();
    });
    fCtx.globalAlpha = 1;

    // Jawline contour AO + organic oriented beard-follicle micro-hairs (zero boxy pixel dots)
    if (fp.stubble) {
      const jawGrad = fCtx.createRadialGradient(ptChin.x, ptChin.y - 26, 28, ptChin.x, ptChin.y - 22, 210);
      jawGrad.addColorStop(0, 'rgba(22, 16, 16, 0.20)');
      jawGrad.addColorStop(0.6, 'rgba(24, 18, 18, 0.11)');
      jawGrad.addColorStop(1, 'rgba(24, 18, 18, 0)');
      fCtx.fillStyle = jawGrad;
      fCtx.fillRect(300, ptLipC.y - 24, 424, 248);

      fCtx.strokeStyle = fp.hair;
      fCtx.lineCap = 'round';
      fCtx.lineWidth = 1.05;
      for (let i = 0; i < 4200; i++) {
        const sx = 326 + rand() * 372;
        const sy = ptLipC.y - 16 + rand() * 212;
        const dxCenter = sx - 512;
        const absDx = Math.abs(dxCenter);
        if (sy > ptLipC.y - 15 && sy < ptLipC.y + 18 && absDx < 52) continue;
        if (absDx > 128 && sy < ptLipC.y + 14) continue;
        const edgeFade = Math.max(0.06, 1 - absDx / 205);
        fCtx.globalAlpha = (0.14 + rand() * 0.2) * edgeFade;
        const tilt = dxCenter * 0.008 + (rand() - 0.5) * 0.35;
        fCtx.beginPath();
        fCtx.moveTo(sx, sy);
        fCtx.lineTo(sx + tilt, sy + 2.4 + rand() * 1.8);
        fCtx.stroke();
      }
      fCtx.globalAlpha = 1;
    }

    // Eye socket depth shadow, warm inner canthus, subtle lower-lid vascular tone, tear trough & feathered brow hair bed
    [ptEyeL, ptEyeR].forEach((ep, eyeIdx) => {
      const dirSign = eyeIdx === 0 ? -1 : 1;

      const sock = fCtx.createRadialGradient(ep.x, ep.y, 12, ep.x, ep.y, 64);
      sock.addColorStop(0, 'rgba(40, 20, 16, 0.5)');
      sock.addColorStop(0.55, 'rgba(82, 44, 34, 0.21)');
      sock.addColorStop(1, 'rgba(0,0,0,0)');
      fCtx.fillStyle = sock;
      fCtx.fillRect(ep.x - 66, ep.y - 56, 132, 112);

      // Subtle cool vascular undertone beneath lower eyelid
      const underEye = fCtx.createRadialGradient(ep.x, ep.y + 18, 4, ep.x, ep.y + 18, 34);
      underEye.addColorStop(0, 'rgba(72, 54, 78, 0.14)');
      underEye.addColorStop(1, 'rgba(72, 54, 78, 0)');
      fCtx.fillStyle = underEye;
      fCtx.fillRect(ep.x - 36, ep.y - 16, 72, 68);

      // Subtle pinkish warmth at inner tear duct corner
      const canthusX = ep.x - dirSign * 30;
      const canthusGrad = fCtx.createRadialGradient(canthusX, ep.y + 3, 2, canthusX, ep.y + 3, 18);
      canthusGrad.addColorStop(0, 'rgba(188, 92, 84, 0.36)');
      canthusGrad.addColorStop(1, 'rgba(188, 92, 84, 0)');
      fCtx.fillStyle = canthusGrad;
      fCtx.fillRect(canthusX - 20, ep.y - 18, 40, 40);

      // Soft under-eye tear trough & faint crow's feet
      fCtx.strokeStyle = fp.shade;
      fCtx.globalAlpha = 0.16;
      fCtx.lineWidth = 2.4;
      fCtx.beginPath();
      fCtx.arc(ep.x, ep.y + 6, 36, Math.PI * 0.18, Math.PI * 0.82);
      fCtx.stroke();

      fCtx.globalAlpha = 0.12;
      fCtx.lineWidth = 1.4;
      [-0.22, 0.0, 0.24].forEach((angOff) => {
        const sx = ep.x + dirSign * 34;
        const sy = ep.y + angOff * 20;
        fCtx.beginPath();
        fCtx.moveTo(sx, sy);
        fCtx.lineTo(sx + dirSign * 16, sy + angOff * 22);
        fCtx.stroke();
      });
      fCtx.globalAlpha = 1;

      // Multi-stroke feathered eyebrow bed aligned to supraorbital brow ridge (y ≈ 0.033..0.038)
      const browInner = projHeadUV(dirSign * 0.011, 0.033, 0.098);
      const browMid = projHeadUV(dirSign * 0.0285, 0.038, 0.095);
      const browOuter = projHeadUV(dirSign * 0.046, 0.0315, 0.084);

      fCtx.lineCap = 'round';
      fCtx.strokeStyle = fp.hair;
      fCtx.globalAlpha = 0.22;
      fCtx.lineWidth = 8.5;
      fCtx.beginPath();
      fCtx.moveTo(browInner.x, browInner.y);
      fCtx.quadraticCurveTo(browMid.x, browMid.y, browOuter.x, browOuter.y);
      fCtx.stroke();

      fCtx.lineWidth = 1.25;
      for (let h = 0; h < 96; h++) {
        const t = h / 95;
        const bx = (1 - t) * (1 - t) * browInner.x + 2 * (1 - t) * t * browMid.x + t * t * browOuter.x;
        const by = (1 - t) * (1 - t) * browInner.y + 2 * (1 - t) * t * browMid.y + t * t * browOuter.y;
        const taper = 1 - t * 0.48;
        fCtx.globalAlpha = 0.55 + (h % 3) * 0.12;
        fCtx.beginPath();
        fCtx.moveTo(bx, by + 4.8 * taper);
        fCtx.lineTo(bx + dirSign * (3.8 + (h % 2) * 1.4), by - 5.6 * taper);
        fCtx.stroke();
      }
      fCtx.globalAlpha = 1;
    });

    // Nose dorsum specular highlight, soft alar crease & shaded nostrils
    const noseSpan = Math.abs(ptNostrilR.x - ptNostrilL.x);
    const noseBridgeGrad = fCtx.createLinearGradient(ptNoseTip.x - noseSpan, ptEyeL.y, ptNoseTip.x + noseSpan, ptEyeL.y);
    noseBridgeGrad.addColorStop(0, 'rgba(0,0,0,0.09)');
    noseBridgeGrad.addColorStop(0.5, 'rgba(255,244,234,0.19)');
    noseBridgeGrad.addColorStop(1, 'rgba(0,0,0,0.09)');
    fCtx.fillStyle = noseBridgeGrad;
    fCtx.fillRect(ptNoseTip.x - noseSpan * 0.9, ptEyeL.y - 10, noseSpan * 1.8, ptNoseTip.y - ptEyeL.y + 20);

    const noseTipGlow = fCtx.createRadialGradient(ptNoseTip.x, ptNoseTip.y, 3, ptNoseTip.x, ptNoseTip.y, 20);
    noseTipGlow.addColorStop(0, fp.highlight);
    noseTipGlow.addColorStop(1, 'rgba(255,255,255,0)');
    fCtx.globalAlpha = 0.35;
    fCtx.fillStyle = noseTipGlow;
    fCtx.fillRect(ptNoseTip.x - 22, ptNoseTip.y - 22, 44, 44);
    fCtx.globalAlpha = 1;

    // Soft-edged natural nostrils
    [ptNostrilL, ptNostrilR].forEach((np) => {
      const nosGrad = fCtx.createRadialGradient(np.x, np.y, 1, np.x, np.y, 8);
      nosGrad.addColorStop(0, 'rgba(28, 12, 8, 0.74)');
      nosGrad.addColorStop(1, 'rgba(28, 12, 8, 0)');
      fCtx.fillStyle = nosGrad;
      fCtx.beginPath();
      fCtx.arc(np.x, np.y, 8, 0, Math.PI * 2);
      fCtx.fill();
    });

    // Soft philtrum dimple shading
    const philGrad = fCtx.createRadialGradient(ptCenter.x, (ptNoseTip.y + ptLipC.y) * 0.5, 2, ptCenter.x, (ptNoseTip.y + ptLipC.y) * 0.5, 16);
    philGrad.addColorStop(0, fp.shade);
    philGrad.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.globalAlpha = 0.16;
    fCtx.fillStyle = philGrad;
    fCtx.fillRect(ptCenter.x - 16, ptNoseTip.y + 4, 32, ptLipC.y - ptNoseTip.y);
    fCtx.globalAlpha = 1;

    // Soft-Blended Cupid's-Bow Natural Lips (feathered epidermal edge, fine vertical creases, subtle oral parting shadow)
    const lipW = Math.abs(ptLipR.x - ptLipL.x) * 0.54;
    fCtx.save();
    fCtx.shadowColor = fp.lip;
    fCtx.shadowBlur = 5;
    fCtx.fillStyle = fp.lip;
    fCtx.globalAlpha = 0.84;
    fCtx.beginPath();
    fCtx.moveTo(ptLipL.x, ptLipC.y);
    fCtx.quadraticCurveTo(ptCenter.x - lipW * 0.45, ptLipC.y - 14, ptCenter.x - 5, ptLipC.y - 9);
    fCtx.quadraticCurveTo(ptCenter.x, ptLipC.y - 7, ptCenter.x + 5, ptLipC.y - 9);
    fCtx.quadraticCurveTo(ptCenter.x + lipW * 0.45, ptLipC.y - 14, ptLipR.x, ptLipC.y);
    fCtx.quadraticCurveTo(ptCenter.x, ptLipC.y + 21, ptLipL.x, ptLipC.y);
    fCtx.fill();
    fCtx.shadowBlur = 0;
    fCtx.clip();

    // Subtle vertical lip texture creases
    fCtx.strokeStyle = 'rgba(62, 18, 15, 0.22)';
    fCtx.lineWidth = 1.05;
    for (let lx = ptLipL.x + 4; lx <= ptLipR.x - 4; lx += 3.6) {
      fCtx.beginPath();
      fCtx.moveTo(lx, ptLipC.y - 11);
      fCtx.lineTo(lx + (lx - ptCenter.x) * 0.05, ptLipC.y + 17);
      fCtx.stroke();
    }
    fCtx.restore();

    // Soft moist lower lip highlight
    const lipShine = fCtx.createRadialGradient(ptCenter.x, ptLipC.y + 8, 2, ptCenter.x, ptLipC.y + 8, lipW * 0.55);
    lipShine.addColorStop(0, 'rgba(255, 234, 226, 0.28)');
    lipShine.addColorStop(1, 'rgba(255, 234, 226, 0)');
    fCtx.fillStyle = lipShine;
    fCtx.fillRect(ptLipL.x, ptLipC.y - 2, lipW * 2.2, 22);

    // Natural tapered oral parting shadow (stronger at center & corners, soft feather)
    const mouthLineGrad = fCtx.createLinearGradient(ptLipL.x, ptLipC.y, ptLipR.x, ptLipC.y);
    mouthLineGrad.addColorStop(0, 'rgba(38, 12, 10, 0.28)');
    mouthLineGrad.addColorStop(0.5, 'rgba(38, 12, 10, 0.76)');
    mouthLineGrad.addColorStop(1, 'rgba(38, 12, 10, 0.28)');
    fCtx.strokeStyle = mouthLineGrad;
    fCtx.lineWidth = 2.4;
    fCtx.beginPath();
    fCtx.moveTo(ptLipL.x + 2, ptLipC.y);
    fCtx.quadraticCurveTo(ptCenter.x, ptLipC.y + 2.5, ptLipR.x - 2, ptLipC.y);
    fCtx.stroke();

    // Soft mentolabial shadow below lower lip
    const chinShade = fCtx.createRadialGradient(ptCenter.x, ptLipC.y + 22, 2, ptCenter.x, ptLipC.y + 22, lipW * 0.7);
    chinShade.addColorStop(0, fp.shade);
    chinShade.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.globalAlpha = 0.24;
    fCtx.fillStyle = chinShade;
    fCtx.fillRect(ptLipL.x - 10, ptLipC.y + 12, lipW * 2.4, 24);
    fCtx.globalAlpha = 1;

    const tex = finalizeTexture(fc, maxAnisotropy, true);
    created.push(tex);
    return tex;
  });

  // 12a-eye. High-Resolution 512x512 3D Eyeball Iris & Sclera Textures (2:1 equirectangular aspect compensation for round irises)
  const charEyes = facePalettes.map((fp) => {
    const [ec, eCtx] = makeCanvas(512, 512);
    const scleraBg = eCtx.createRadialGradient(256, 256, 24, 256, 256, 175);
    scleraBg.addColorStop(0, '#f7f4ee');
    scleraBg.addColorStop(0.55, '#ece6dc');
    scleraBg.addColorStop(1, '#c8b4ab');
    eCtx.fillStyle = scleraBg;
    eCtx.fillRect(0, 0, 512, 512);

    // Subtle scleral micro-capillaries
    eCtx.strokeStyle = 'rgba(182, 74, 68, 0.22)';
    eCtx.lineWidth = 1.2;
    for (let v = 0; v < 14; v++) {
      const side = v % 2 === 0 ? -1 : 1;
      const yOff = ((v / 13) - 0.5) * 92;
      eCtx.beginPath();
      eCtx.moveTo(256 + side * 124, 256 + yOff);
      eCtx.quadraticCurveTo(256 + side * 78, 256 + yOff * 0.7 + ((v % 3) - 1) * 8, 256 + side * 40, 256 + yOff * 0.45);
      eCtx.stroke();
    }

    // 1:2 equirectangular-compensated round iris (rx = 34, ry = 68)
    eCtx.save();
    eCtx.translate(256, 256);
    eCtx.scale(0.5, 1.0);

    const irisGrad = eCtx.createRadialGradient(0, 0, 14, 0, 0, 68);
    irisGrad.addColorStop(0, '#8a6b40');
    irisGrad.addColorStop(0.28, fp.eye);
    irisGrad.addColorStop(0.82, fp.irisOuter);
    irisGrad.addColorStop(1, '#090c12');
    eCtx.fillStyle = irisGrad;
    eCtx.beginPath();
    eCtx.arc(0, 0, 68, 0, Math.PI * 2);
    eCtx.fill();

    // Rich radial iris stroma fibers & crypts
    for (let a = 0; a < 96; a++) {
      const ang = (a / 96) * Math.PI * 2 + (a % 3) * 0.022;
      eCtx.strokeStyle = a % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(10,14,22,0.34)';
      eCtx.lineWidth = a % 4 === 0 ? 2.1 : 1.1;
      eCtx.beginPath();
      eCtx.moveTo(Math.cos(ang) * 24, Math.sin(ang) * 24);
      eCtx.lineTo(Math.cos(ang) * 63, Math.sin(ang) * 63);
      eCtx.stroke();
    }

    // Crisp outer limbal ring
    eCtx.strokeStyle = 'rgba(6, 8, 12, 0.9)';
    eCtx.lineWidth = 7;
    eCtx.beginPath();
    eCtx.arc(0, 0, 65, 0, Math.PI * 2);
    eCtx.stroke();

    // Crisp deep black pupil
    eCtx.fillStyle = '#040508';
    eCtx.beginPath();
    eCtx.arc(0, 0, 25, 0, Math.PI * 2);
    eCtx.fill();

    // Subtle inner collarette ring around pupil
    eCtx.strokeStyle = 'rgba(218, 168, 108, 0.36)';
    eCtx.lineWidth = 2.4;
    eCtx.beginPath();
    eCtx.arc(0, 0, 32, 0, Math.PI * 2);
    eCtx.stroke();

    eCtx.restore();

    // Subtle upper-eyelid ambient shadow gradient on upper sclera/iris
    const upperLidShadow = eCtx.createLinearGradient(0, 180, 0, 248);
    upperLidShadow.addColorStop(0, 'rgba(18, 10, 8, 0.48)');
    upperLidShadow.addColorStop(1, 'rgba(18, 10, 8, 0)');
    eCtx.fillStyle = upperLidShadow;
    eCtx.fillRect(180, 180, 152, 68);

    const eyeTex = finalizeTexture(ec, maxAnisotropy, true);
    created.push(eyeTex);
    return eyeTex;
  });

  // 12a. Native 1024x1024 Organic Facial Pore + Micro-Wrinkle Normal Map & Calibrated Sebum Roughness Map
  const [faceRC, faceRCtx] = makeCanvas(1024, 1024);
  const frImg = faceRCtx.createImageData(1024, 1024);
  const frd = frImg.data;
  const [faceNC, faceNCtx] = makeCanvas(1024, 1024);
  const fh = new Float32Array(1024 * 1024);
  const browInnerL = projHeadUV(-0.011, 0.033, 0.098);
  const browOuterL = projHeadUV(-0.046, 0.0315, 0.084);
  const browInnerR = projHeadUV(0.011, 0.033, 0.098);
  const browOuterR = projHeadUV(0.046, 0.0315, 0.084);
  const lipSpanX = Math.abs(ptLipR.x - ptLipL.x) * 0.54;

  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const idx = y * 1024 + x;
      const poreH = poreField1024[idx];
      let h = poreH * 0.92;

      // Subtle forehead expression lines + vertical lip creases + crow's feet micro-relief
      if (Math.abs(x - ptFore.x) < 82 && y > ptFore.y - 12 && y < ptFore.y + 52) {
        h += Math.sin((y - ptFore.y) * 0.34) * 0.14;
      }
      const ldx = (x - ptLipC.x) / lipSpanX;
      const ldy = (y - ptLipC.y) / 14;
      const lipMask = ldx * ldx + ldy * ldy;
      if (lipMask < 1.0) {
        h += Math.sin(x * 0.92) * 0.24 * (1 - lipMask);
      }
      const dEyeL = Math.hypot(x - (ptEyeL.x - 34), y - ptEyeL.y);
      const dEyeR = Math.hypot(x - (ptEyeR.x + 34), y - ptEyeR.y);
      if (dEyeL < 24 || dEyeR < 24) {
        h += Math.sin(y * 0.45) * 0.14;
      }
      // Slight hair micro-relief along eyebrow arches
      if (
        y > Math.min(browInnerL.y, browOuterL.y) - 9 &&
        y < Math.max(browInnerL.y, browOuterL.y) + 9 &&
        ((x >= browOuterL.x && x <= browInnerL.x) || (x >= browInnerR.x && x <= browOuterR.x))
      ) {
        h += Math.sin(x * 1.35 + y * 0.6) * 0.18;
      }
      fh[idx] = h;

      // Calibrated PBR facial roughness: shiny T-zone/nose tip/lips (~0.24-0.36) vs matte pores/cheeks (~0.50-0.68)
      const dFore = Math.hypot((x - ptFore.x) * 0.85, y - (ptFore.y + 24));
      const dNose = Math.hypot(x - ptNoseTip.x, y - ptNoseTip.y);
      const tZoneGloss = Math.exp(-(dFore * dFore) / (135 * 135)) * 0.14 + Math.exp(-(dNose * dNose) / (52 * 52)) * 0.22;
      const lipGloss = lipMask < 1.0 ? (1 - lipMask) * 0.28 : 0;
      const rVal = Math.max(
        52,
        Math.min(188, Math.round((0.53 - tZoneGloss - lipGloss - poreH * 0.16) * 255)),
      );
      const p4 = idx * 4;
      frd[p4] = rVal;
      frd[p4 + 1] = rVal;
      frd[p4 + 2] = rVal;
      frd[p4 + 3] = 255;
    }
  }
  faceRCtx.putImageData(frImg, 0, 0);
  const faceRoughness = finalizeTexture(faceRC, maxAnisotropy, false);
  created.push(faceRoughness);

  const fnImg = faceNCtx.createImageData(1024, 1024);
  const fnData = fnImg.data;
  for (let y = 0; y < 1024; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(1023, y + 1);
    for (let x = 0; x < 1024; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(1023, x + 1);
      const gx = (fh[y * 1024 + xp] - fh[y * 1024 + xm]) * 2.15;
      const gy = (fh[yp * 1024 + x] - fh[ym * 1024 + x]) * 2.15;
      const invLen = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const idx = (y * 1024 + x) * 4;
      fnData[idx] = Math.max(0, Math.min(255, Math.round((-gx * invLen * 0.5 + 0.5) * 255)));
      fnData[idx + 1] = Math.max(0, Math.min(255, Math.round((-gy * invLen * 0.5 + 0.5) * 255)));
      fnData[idx + 2] = Math.max(0, Math.min(255, Math.round((invLen * 0.5 + 0.5) * 255)));
      fnData[idx + 3] = 255;
    }
  }
  faceNCtx.putImageData(fnImg, 0, 0);
  const faceNormal = finalizeTexture(faceNC, maxAnisotropy, false);
  created.push(faceNormal);

  // 12b. Seamless 512x512 Body/Neck/Eyelid/Hand Skin Detail Albedo, Organic Pore Normal & Roughness Maps
  const [sdC, sdCtx] = makeCanvas(512, 512);
  const sdImg = sdCtx.createImageData(512, 512);
  const sdData = sdImg.data;
  const [snC, snCtx] = makeCanvas(512, 512);
  const snImg = snCtx.createImageData(512, 512);
  const snData = snImg.data;
  const [srC, srCtx] = makeCanvas(512, 512);
  const srImg = srCtx.createImageData(512, 512);
  const srData = srImg.data;
  const skinH = new Float32Array(512 * 512);

  // Tileable periodic value-noise helper for seamless 512x512 body skin
  const tileNoise = (x: number, y: number, period: number, seed: number): number => {
    const fx = (x / 512) * period;
    const fy = (y / 512) * period;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);
    const ix0 = ((ix % period) + period) % period;
    const ix1 = (ix0 + 1) % period;
    const iy0 = ((iy % period) + period) % period;
    const iy1 = (iy0 + 1) % period;
    const a = fastHash2D(ix0, iy0, seed);
    const b = fastHash2D(ix1, iy0, seed);
    const c = fastHash2D(ix0, iy1, seed);
    const d = fastHash2D(ix1, iy1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = y * 512 + x;
      const macro = tileNoise(x, y, 8, 211) - 0.5;
      const mid = tileNoise(x, y, 24, 241) - 0.5;
      const poreCell = tileNoise(x, y, 96, 277);
      const fine = tileNoise(x, y, 160, 313) - 0.5;
      const crease = Math.sin((x * 2 + y) * ((Math.PI * 2) / 512) * 14 + mid * 2.4) * 0.14;
      const poreDip = Math.pow(Math.max(0, 0.56 - poreCell) / 0.56, 1.8) * 0.68;
      const h = fine * 0.22 - poreDip + crease + mid * 0.16;
      skinH[idx] = h;

      // White-balanced dermal albedo variation (multiplied by skinBase in MeshPhysicalMaterial)
      const p4 = idx * 4;
      sdData[p4] = Math.max(210, Math.min(255, Math.round(244 + macro * 18 + mid * 10 + h * 14)));
      sdData[p4 + 1] = Math.max(204, Math.min(255, Math.round(238 + macro * 13 + mid * 8 + h * 13)));
      sdData[p4 + 2] = Math.max(198, Math.min(255, Math.round(234 + macro * 11 + mid * 8 + h * 11)));
      sdData[p4 + 3] = 255;
    }
  }
  for (let y = 0; y < 512; y++) {
    const ym = (y + 511) & 511;
    const yp = (y + 1) & 511;
    for (let x = 0; x < 512; x++) {
      const xm = (x + 511) & 511;
      const xp = (x + 1) & 511;
      const gx = (skinH[y * 512 + xp] - skinH[y * 512 + xm]) * 1.45;
      const gy = (skinH[yp * 512 + x] - skinH[ym * 512 + x]) * 1.45;
      const invLen = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const idx = (y * 512 + x) * 4;
      snData[idx] = Math.max(0, Math.min(255, Math.round((-gx * invLen * 0.5 + 0.5) * 255)));
      snData[idx + 1] = Math.max(0, Math.min(255, Math.round((-gy * invLen * 0.5 + 0.5) * 255)));
      snData[idx + 2] = Math.max(0, Math.min(255, Math.round((invLen * 0.5 + 0.5) * 255)));
      snData[idx + 3] = 255;

      const rVal = Math.max(104, Math.min(182, Math.round(138 - skinH[y * 512 + x] * 42)));
      srData[idx] = rVal;
      srData[idx + 1] = rVal;
      srData[idx + 2] = rVal;
      srData[idx + 3] = 255;
    }
  }
  sdCtx.putImageData(sdImg, 0, 0);
  snCtx.putImageData(snImg, 0, 0);
  srCtx.putImageData(srImg, 0, 0);
  const skinDetailMap = finalizeTexture(sdC, maxAnisotropy, true, 3, 3);
  const skinNormal = finalizeTexture(snC, maxAnisotropy, false, 3, 3);
  const skinRoughness = finalizeTexture(srC, maxAnisotropy, false, 3, 3);
  created.push(skinDetailMap, skinNormal, skinRoughness);

  // 12c. True 2D Multi-Layered Hair Strand Albedo, Normal & Roughness Maps (512x512 fibrous strands + wavy locks)
  const [hsC, hsCtx] = makeCanvas(512, 512);
  const hsImg = hsCtx.createImageData(512, 512);
  const hsData = hsImg.data;
  const [hnC, hnCtx] = makeCanvas(512, 512);
  const [hrC, hrCtx] = makeCanvas(512, 512);
  const hrImg = hrCtx.createImageData(512, 512);
  const hrData = hrImg.data;
  const hairH = new Float32Array(512 * 512);

  for (let y = 0; y < 512; y++) {
    const vNorm = y / 512;
    const rootTipShade = 0.86 + Math.sin(vNorm * Math.PI) * 0.14;
    for (let x = 0; x < 512; x++) {
      const wave = Math.sin(y * 0.036 + x * 0.025) * 4.5 + (tileNoise(x, y, 16, 401) - 0.5) * 3.2;
      const sx = x + wave;
      const lock = Math.sin(sx * 0.18) * 0.42 + Math.sin(sx * 0.52 + y * 0.015) * 0.34;
      const fineFiber = Math.sin(sx * 1.9 + tileNoise(x, y, 32, 419) * 2.2) * 0.36;
      const microStrand = tileNoise(Math.round(sx) & 511, y, 128, 433) - 0.5;
      const h = lock * 0.65 + fineFiber * 0.45 + microStrand * 0.3;
      const idx = y * 512 + x;
      hairH[idx] = h;

      const luma = Math.max(122, Math.min(255, Math.round((214 + h * 44) * rootTipShade)));
      const p4 = idx * 4;
      hsData[p4] = luma;
      hsData[p4 + 1] = luma;
      hsData[p4 + 2] = Math.min(255, Math.round(luma * 1.01));
      hsData[p4 + 3] = 255;

      const rVal = Math.max(76, Math.min(168, Math.round(112 - h * 34)));
      hrData[p4] = rVal;
      hrData[p4 + 1] = rVal;
      hrData[p4 + 2] = rVal;
      hrData[p4 + 3] = 255;
    }
  }
  hsCtx.putImageData(hsImg, 0, 0);
  hrCtx.putImageData(hrImg, 0, 0);
  const hnImg = hnCtx.createImageData(512, 512);
  const hnData = hnImg.data;
  for (let y = 0; y < 512; y++) {
    const ym = (y + 511) & 511;
    const yp = (y + 1) & 511;
    for (let x = 0; x < 512; x++) {
      const xm = (x + 511) & 511;
      const xp = (x + 1) & 511;
      const gx = (hairH[y * 512 + xp] - hairH[y * 512 + xm]) * 1.9;
      const gy = (hairH[yp * 512 + x] - hairH[ym * 512 + x]) * 0.65;
      const invLen = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const idx = (y * 512 + x) * 4;
      hnData[idx] = Math.max(0, Math.min(255, Math.round((-gx * invLen * 0.5 + 0.5) * 255)));
      hnData[idx + 1] = Math.max(0, Math.min(255, Math.round((-gy * invLen * 0.5 + 0.5) * 255)));
      hnData[idx + 2] = Math.max(0, Math.min(255, Math.round((invLen * 0.5 + 0.5) * 255)));
      hnData[idx + 3] = 255;
    }
  }
  hnCtx.putImageData(hnImg, 0, 0);
  const hairStrand = finalizeTexture(hsC, maxAnisotropy, true, 4, 2);
  const hairNormal = finalizeTexture(hnC, maxAnisotropy, false, 4, 2);
  const hairRoughness = finalizeTexture(hrC, maxAnisotropy, false, 4, 2);
  created.push(hairStrand, hairNormal, hairRoughness);

  // Helper to convert a canvas grayscale height source into a crisp tileable tangent-space normal map
  const canvasToNormalMap = (srcCanvas: HTMLCanvasElement, strength: number, rx: number, ry: number): THREE.CanvasTexture => {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const srcData = srcCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
    const [nc, nCtx] = makeCanvas(w, h);
    const out = nCtx.createImageData(w, h);
    const od = out.data;
    for (let y = 0; y < h; y++) {
      const ym = (y + h - 1) % h;
      const yp = (y + 1) % h;
      for (let x = 0; x < w; x++) {
        const xm = (x + w - 1) % w;
        const xp = (x + 1) % w;
        const gx = ((srcData[(y * w + xp) * 4] - srcData[(y * w + xm) * 4]) / 255) * strength;
        const gy = ((srcData[(yp * w + x) * 4] - srcData[(ym * w + x) * 4]) / 255) * strength;
        const invLen = 1 / Math.sqrt(gx * gx + gy * gy + 1);
        const idx = (y * w + x) * 4;
        od[idx] = Math.max(0, Math.min(255, Math.round((-gx * invLen * 0.5 + 0.5) * 255)));
        od[idx + 1] = Math.max(0, Math.min(255, Math.round((-gy * invLen * 0.5 + 0.5) * 255)));
        od[idx + 2] = Math.max(0, Math.min(255, Math.round((invLen * 0.5 + 0.5) * 255)));
        od[idx + 3] = 255;
      }
    }
    nCtx.putImageData(out, 0, 0);
    return finalizeTexture(nc, maxAnisotropy, false, rx, ry);
  };

  // 13. High-Definition 512x512 Denim Twill, Pebble Leather & Cotton Jersey Albedo + Normal + Roughness Maps
  const [denimC, denimCtx] = makeCanvas(512, 512);
  const [denimRC, denimRCtx] = makeCanvas(512, 512);
  const denImg = denimCtx.createImageData(512, 512);
  const denRImg = denimRCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const twill = ((x + y * 2) & 7) < 5 ? 1 : -1;
      const slub = (tileNoise(x, y, 24, 501) - 0.5) * 22 + (tileNoise(x, y, 96, 509) - 0.5) * 14;
      const v = Math.max(150, Math.min(250, Math.round(212 + twill * 16 + slub)));
      const rv = Math.max(168, Math.min(242, Math.round(212 - twill * 14 - slub * 0.5)));
      const p4 = (y * 512 + x) * 4;
      denImg.data[p4] = v;
      denImg.data[p4 + 1] = v;
      denImg.data[p4 + 2] = Math.min(255, v + 6);
      denImg.data[p4 + 3] = 255;
      denRImg.data[p4] = rv;
      denRImg.data[p4 + 1] = rv;
      denRImg.data[p4 + 2] = rv;
      denRImg.data[p4 + 3] = 255;
    }
  }
  denimCtx.putImageData(denImg, 0, 0);
  denimRCtx.putImageData(denRImg, 0, 0);
  const denim = finalizeTexture(denimC, maxAnisotropy, true, 4, 4);
  const denimNormal = canvasToNormalMap(denimC, 3.6, 4, 4);
  const denimRoughness = finalizeTexture(denimRC, maxAnisotropy, false, 4, 4);
  created.push(denim, denimNormal, denimRoughness);

  // Full-grain pebble leather (Voronoi pebble cells + natural crease wear)
  const [leatherC, leatherCtx] = makeCanvas(512, 512);
  const [leatherRC, leatherRCtx] = makeCanvas(512, 512);
  const leaImg = leatherCtx.createImageData(512, 512);
  const leaRImg = leatherRCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const gx = (x / 512) * 48;
      const gy = (y / 512) * 48;
      const cx = Math.floor(gx);
      const cy = Math.floor(gy);
      let d1 = 9;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = ((cx + ox) % 48 + 48) % 48;
          const ny = ((cy + oy) % 48 + 48) % 48;
          const px = cx + ox + 0.15 + fastHash2D(nx, ny, 613) * 0.7;
          const py = cy + oy + 0.15 + fastHash2D(nx, ny, 631) * 0.7;
          const d = (gx - px) * (gx - px) + (gy - py) * (gy - py);
          if (d < d1) d1 = d;
        }
      }
      const pebble = Math.max(0, 1 - Math.sqrt(d1) * 1.45);
      const crease = Math.sin((x * 0.04 + y * 0.02) + (tileNoise(x, y, 10, 647) - 0.5) * 4.5) * 0.5;
      const grain = (tileNoise(x, y, 64, 661) - 0.5) * 14;
      const hVal = Math.max(125, Math.min(248, Math.round(188 + pebble * 42 + crease * 14 + grain)));
      const rVal = Math.max(66, Math.min(168, Math.round(124 - pebble * 36 - crease * 10)));
      const p4 = (y * 512 + x) * 4;
      leaImg.data[p4] = hVal;
      leaImg.data[p4 + 1] = hVal;
      leaImg.data[p4 + 2] = hVal;
      leaImg.data[p4 + 3] = 255;
      leaRImg.data[p4] = rVal;
      leaRImg.data[p4 + 1] = rVal;
      leaRImg.data[p4 + 2] = rVal;
      leaRImg.data[p4 + 3] = 255;
    }
  }
  leatherCtx.putImageData(leaImg, 0, 0);
  leatherRCtx.putImageData(leaRImg, 0, 0);
  const leather = finalizeTexture(leatherC, maxAnisotropy, true, 3, 3);
  const leatherNormal = canvasToNormalMap(leatherC, 4.2, 3, 3);
  const leatherRoughness = finalizeTexture(leatherRC, maxAnisotropy, false, 3, 3);
  created.push(leather, leatherNormal, leatherRoughness);

  // Fine cotton jersey knit fabric
  const [fabricC, fabricCtx] = makeCanvas(512, 512);
  const [fabricRC, fabricRCtx] = makeCanvas(512, 512);
  const fabImg = fabricCtx.createImageData(512, 512);
  const fabRImg = fabricRCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const knit = Math.sin(x * ((Math.PI * 2) / 6)) * Math.cos(y * ((Math.PI * 2) / 8) + Math.abs((x % 6) - 3) * 0.6);
      const fuzz = (tileNoise(x, y, 72, 701) - 0.5) * 18 + (tileNoise(x, y, 20, 719) - 0.5) * 12;
      const v = Math.max(176, Math.min(252, Math.round(224 + knit * 14 + fuzz)));
      const rv = Math.max(174, Math.min(242, Math.round(212 - knit * 10 - fuzz * 0.4)));
      const p4 = (y * 512 + x) * 4;
      fabImg.data[p4] = v;
      fabImg.data[p4 + 1] = v;
      fabImg.data[p4 + 2] = v;
      fabImg.data[p4 + 3] = 255;
      fabRImg.data[p4] = rv;
      fabRImg.data[p4 + 1] = rv;
      fabRImg.data[p4 + 2] = rv;
      fabRImg.data[p4 + 3] = 255;
    }
  }
  fabricCtx.putImageData(fabImg, 0, 0);
  fabricRCtx.putImageData(fabRImg, 0, 0);
  const fabric = finalizeTexture(fabricC, maxAnisotropy, true, 5, 5);
  const fabricNormal = canvasToNormalMap(fabricC, 3.2, 5, 5);
  const fabricRoughness = finalizeTexture(fabricRC, maxAnisotropy, false, 5, 5);
  created.push(fabric, fabricNormal, fabricRoughness);

  // 14. Vehicle Tire Tread & Solaris Bay License Plate Textures
  const [treadC, treadCtx] = makeCanvas(128, 128);
  treadCtx.fillStyle = '#181a1f';
  treadCtx.fillRect(0, 0, 128, 128);
  treadCtx.fillStyle = '#252830';
  for (let y = 0; y < 128; y += 16) {
    treadCtx.fillRect(8, y + 2, 34, 10);
    treadCtx.fillRect(86, y + 2, 34, 10);
    treadCtx.fillRect(46, y + 8, 36, 10);
  }
  const tireTread = finalizeTexture(treadC, maxAnisotropy, true, 4, 1);
  created.push(tireTread);

  const [plateC, plateCtx] = makeCanvas(256, 96);
  plateCtx.fillStyle = '#f3f5f8';
  plateCtx.fillRect(0, 0, 256, 96);
  plateCtx.fillStyle = '#1b5fd9';
  plateCtx.fillRect(0, 0, 256, 22);
  plateCtx.strokeStyle = '#1a202c';
  plateCtx.lineWidth = 5;
  plateCtx.strokeRect(3, 3, 250, 90);
  plateCtx.fillStyle = '#ffd166';
  plateCtx.font = 'bold 13px sans-serif';
  plateCtx.textAlign = 'center';
  plateCtx.fillText('TR • ANTALYA', 128, 16);
  plateCtx.fillStyle = '#141923';
  plateCtx.font = 'bold 36px monospace';
  plateCtx.fillText('07 ANT 305', 128, 70);
  const licensePlate = finalizeTexture(plateC, maxAnisotropy, true);
  created.push(licensePlate);

  // 15. Vehicle Bullet Impact Decals (Metal Crater + Soot Ring, and Frosted Shattered Glass Spiderweb)
  const [bhmC, bhmCtx] = makeCanvas(128, 128);
  bhmCtx.clearRect(0, 0, 128, 128);
  const sootGrad = bhmCtx.createRadialGradient(64, 64, 10, 64, 64, 58);
  sootGrad.addColorStop(0, 'rgba(12, 12, 16, 0.86)');
  sootGrad.addColorStop(0.45, 'rgba(24, 24, 28, 0.56)');
  sootGrad.addColorStop(0.8, 'rgba(35, 32, 34, 0.16)');
  sootGrad.addColorStop(1, 'rgba(20, 20, 24, 0)');
  bhmCtx.fillStyle = sootGrad;
  bhmCtx.beginPath();
  bhmCtx.arc(64, 64, 58, 0, Math.PI * 2);
  bhmCtx.fill();

  // Torn metallic rim petals + subtle specular highlight around dent
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.15;
    const r1 = 15;
    const r2 = 24 + (i % 3) * 5;
    bhmCtx.strokeStyle = i % 2 === 0 ? 'rgba(175, 186, 204, 0.72)' : 'rgba(92, 98, 112, 0.65)';
    bhmCtx.lineWidth = 2.4;
    bhmCtx.beginPath();
    bhmCtx.moveTo(64 + Math.cos(a) * r1, 64 + Math.sin(a) * r1);
    bhmCtx.lineTo(64 + Math.cos(a + 0.08) * r2, 64 + Math.sin(a + 0.08) * r2);
    bhmCtx.stroke();
  }
  bhmCtx.strokeStyle = 'rgba(195, 205, 220, 0.55)';
  bhmCtx.lineWidth = 2.2;
  bhmCtx.beginPath();
  bhmCtx.arc(64, 64, 18, -0.4, Math.PI * 0.9);
  bhmCtx.stroke();

  bhmCtx.fillStyle = '#050608';
  bhmCtx.beginPath();
  bhmCtx.arc(64, 64, 14.5, 0, Math.PI * 2);
  bhmCtx.fill();

  const bulletHoleMetal = new THREE.CanvasTexture(bhmC);
  bulletHoleMetal.colorSpace = THREE.SRGBColorSpace;
  bulletHoleMetal.anisotropy = maxAnisotropy;
  bulletHoleMetal.needsUpdate = true;
  created.push(bulletHoleMetal);

  const [bhgC, bhgCtx] = makeCanvas(128, 128);
  bhgCtx.clearRect(0, 0, 128, 128);
  const frostGrad = bhgCtx.createRadialGradient(64, 64, 8, 64, 64, 52);
  frostGrad.addColorStop(0, 'rgba(220, 238, 255, 0.62)');
  frostGrad.addColorStop(0.55, 'rgba(205, 228, 248, 0.25)');
  frostGrad.addColorStop(1, 'rgba(205, 228, 248, 0)');
  bhgCtx.fillStyle = frostGrad;
  bhgCtx.beginPath();
  bhgCtx.arc(64, 64, 52, 0, Math.PI * 2);
  bhgCtx.fill();

  // Concentric shattered glass rings
  [18, 30, 42].forEach((rad, idx) => {
    bhgCtx.strokeStyle = idx === 0 ? 'rgba(245, 250, 255, 0.9)' : 'rgba(220, 238, 255, 0.65)';
    bhgCtx.lineWidth = idx === 0 ? 1.8 : 1.2;
    bhgCtx.beginPath();
    bhgCtx.arc(64, 64, rad, 0, Math.PI * 2);
    bhgCtx.stroke();
  });

  // Radial spiderweb fracture rays
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.11;
    const len = 34 + (i % 4) * 7;
    const midX = 64 + Math.cos(a + 0.08) * (len * 0.55);
    const midY = 64 + Math.sin(a + 0.08) * (len * 0.55);
    bhgCtx.strokeStyle = 'rgba(242, 250, 255, 0.88)';
    bhgCtx.lineWidth = i % 2 === 0 ? 1.7 : 1.1;
    bhgCtx.beginPath();
    bhgCtx.moveTo(64 + Math.cos(a) * 10, 64 + Math.sin(a) * 10);
    bhgCtx.lineTo(midX, midY);
    bhgCtx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    bhgCtx.stroke();
  }

  bhgCtx.fillStyle = 'rgba(8, 12, 20, 0.92)';
  bhgCtx.beginPath();
  bhgCtx.arc(64, 64, 11.5, 0, Math.PI * 2);
  bhgCtx.fill();

  const bulletHoleGlass = new THREE.CanvasTexture(bhgC);
  bulletHoleGlass.colorSpace = THREE.SRGBColorSpace;
  bulletHoleGlass.anisotropy = maxAnisotropy;
  bulletHoleGlass.needsUpdate = true;
  created.push(bulletHoleGlass);

  // 28. Turkish Illuminated TAKSİ Roof Beacon Texture
  const [txC, txCtx] = makeCanvas(256, 96);
  txCtx.fillStyle = '#fbbf24';
  txCtx.fillRect(0, 0, 256, 96);
  txCtx.fillStyle = '#0f172a';
  txCtx.fillRect(0, 0, 256, 12);
  txCtx.fillRect(0, 84, 256, 12);
  for (let i = 0; i < 16; i++) {
    if (i % 2 === 0) {
      txCtx.fillRect(i * 16, 12, 16, 8);
      txCtx.fillRect(i * 16 + 8, 76, 16, 8);
    }
  }
  txCtx.fillStyle = '#0f172a';
  txCtx.font = '900 50px sans-serif';
  txCtx.textAlign = 'center';
  txCtx.textBaseline = 'middle';
  txCtx.fillText('TAKSİ', 128, 50);
  const taxiSign = finalizeTexture(txC, maxAnisotropy, true, 1, 1);
  created.push(taxiSign);

  // 29. Turkish Emniyet POLİS 155 Livery Emblem Texture
  const [plC, plCtx] = makeCanvas(256, 128);
  plCtx.fillStyle = '#f8fafc';
  plCtx.fillRect(0, 0, 256, 128);
  plCtx.fillStyle = '#0c2340';
  plCtx.fillRect(0, 0, 256, 26);
  plCtx.fillRect(0, 102, 256, 26);
  // Crisp cyan-blue reflective checker stripe along edge
  plCtx.fillStyle = '#38bdf8';
  for (let i = 0; i < 16; i++) {
    if (i % 2 === 0) plCtx.fillRect(i * 16, 20, 16, 6);
    else plCtx.fillRect(i * 16, 102, 16, 6);
  }
  plCtx.fillStyle = '#0c2340';
  plCtx.font = '900 54px sans-serif';
  plCtx.textAlign = 'center';
  plCtx.textBaseline = 'middle';
  plCtx.fillText('POLİS', 128, 58);
  plCtx.fillStyle = '#dc2626';
  plCtx.font = '900 22px sans-serif';
  plCtx.fillText('ANTALYA • 155', 128, 92);
  const policeHood = finalizeTexture(plC, maxAnisotropy, true, 1, 1);
  created.push(policeHood);

  // 30. Metallic Car Paint Micro-Flake Normal Map (Linear / NoColorSpace)
  const [flC, flCtx] = makeCanvas(256, 256);
  const flImg = flCtx.createImageData(256, 256);
  const flData = flImg.data;
  for (let i = 0; i < flData.length; i += 4) {
    const nx = 128 + Math.round((Math.random() - 0.5) * 38);
    const ny = 128 + Math.round((Math.random() - 0.5) * 38);
    flData[i] = nx;
    flData[i + 1] = ny;
    flData[i + 2] = 250;
    flData[i + 3] = 255;
  }
  flCtx.putImageData(flImg, 0, 0);
  const carPaintFlakeNormal = finalizeTexture(flC, maxAnisotropy, false, 6, 6);
  created.push(carPaintFlakeNormal);

  return {
    asphalt,
    asphaltRoughness,
    asphaltNormal,
    intersection,
    sidewalk,
    sidewalkNormal,
    sand,
    contactShadow,
    lampGlow,
    headlightGlow,
    waterNormal,
    facadeNormal,
    facadeRoughness,
    terrainMap,
    terrainNormal,
    weaponShopSign,
    clothingShopSign,
    barberShopSign,
    airportSign,
    highwaySign,
    kiremitRoof,
    yivliBrick,
    clockFace,
    antalyaMonument,
    turkishFlag,
    nostalgiaTram,
    hadrianInscription,
    rusticatedStone,
    runway,
    facades,
    charFaces,
    charEyes,
    faceNormal,
    faceRoughness,
    skinDetailMap,
    skinNormal,
    skinRoughness,
    hairStrand,
    hairNormal,
    hairRoughness,
    denim,
    denimNormal,
    denimRoughness,
    leather,
    leatherNormal,
    leatherRoughness,
    fabric,
    fabricNormal,
    fabricRoughness,
    tireTread,
    licensePlate,
    bulletHoleMetal,
    bulletHoleGlass,
    taxiSign,
    policeHood,
    carPaintFlakeNormal,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
