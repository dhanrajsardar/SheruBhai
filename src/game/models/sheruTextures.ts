import * as THREE from 'three';

export interface SheruTextureBundle {
  furMap: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  chestFurMap: THREE.CanvasTexture;
  chestFurBump: THREE.CanvasTexture;
  maneMap: THREE.CanvasTexture;
  maneBump: THREE.CanvasTexture;
  maneCardMap: THREE.CanvasTexture;
  maneCardAlpha: THREE.CanvasTexture;
  maneCardBump: THREE.CanvasTexture;
  faceMap: THREE.CanvasTexture;
  faceBump: THREE.CanvasTexture;
  suitMap: THREE.CanvasTexture;
  suitBump: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * High-craft procedural PBR Canvas texture suite tailored pixel-by-pixel
 * to the 5 Sheru Bhai 360-degree turnaround reference photographs:
 * 1. Body / Paw / Tail silky snowy-ivory directional fur + bump
 * 2. Bare muscular lion chest fur with sternum cleavage shading + bump
 * 3. Inner volumetric mane root-to-tip shading + bump
 * 4. Multi-tapered wispy alpha-cutout feathered lion mane hair cards (albedo + alpha + bump)
 * 5. 1024x1024 UV-aligned anatomical white lion face map (warm taupe nasal/orbital shading,
 *    feline tear-duct eyeliner lines, whisker follicle dots, radiating short fur strokes) + bump
 * 6. Tailored Italian ivory-cream fine worsted wool twill suiting + bump
 * 7. Hand-burnished cognac-to-espresso Oxford calfskin leather + stitched cap-toe detail + bump
 */
export function createSheruTextures(): SheruTextureBundle {
  // -------------------------------------------------------------------------
  // 1. WHITE LION PAW / TAIL / BODY FUR (Color + Bump)
  // -------------------------------------------------------------------------
  const [furC, fctx] = makeCanvas(512, 512);
  const [furBC, fbctx] = makeCanvas(512, 512);
  const randF = seededRand(101);

  fctx.fillStyle = '#ede8dc';
  fctx.fillRect(0, 0, 512, 512);
  fbctx.fillStyle = '#787878';
  fbctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4800; i++) {
    const x = randF() * 512;
    const y = randF() * 512;
    const len = 10 + randF() * 24;
    const sway = (randF() - 0.5) * 5;
    const shade = randF();
    fctx.strokeStyle =
      shade > 0.62
        ? 'rgba(253, 251, 246, 0.78)'
        : shade > 0.28
          ? 'rgba(226, 219, 206, 0.66)'
          : 'rgba(176, 166, 150, 0.52)';
    fctx.lineWidth = 0.7 + randF() * 1.25;
    fctx.beginPath();
    fctx.moveTo(x, y);
    fctx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
    fctx.stroke();

    const bVal = Math.floor(85 + shade * 160);
    fbctx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
    fbctx.lineWidth = 1.05;
    fbctx.beginPath();
    fbctx.moveTo(x, y);
    fbctx.lineTo(x + sway, y + len);
    fbctx.stroke();
  }

  // -------------------------------------------------------------------------
  // 2. BARE MUSCULAR LION CHEST FUR (Anatomical Pectoral Shading + Silky Fur)
  // -------------------------------------------------------------------------
  const [chestC, cctx] = makeCanvas(512, 512);
  const [chestBC, cbctx] = makeCanvas(512, 512);
  const randC = seededRand(155);

  cctx.fillStyle = '#ddd6c7';
  cctx.fillRect(0, 0, 512, 512);

  // Sculpted sternum cleft & muscular pectoral valley shadow (contrasts cleanly against crisp white lapels!)
  const sternumGrad = cctx.createLinearGradient(212, 0, 300, 0);
  sternumGrad.addColorStop(0.0, 'rgba(128, 118, 102, 0)');
  sternumGrad.addColorStop(0.5, 'rgba(112, 102, 88, 0.64)');
  sternumGrad.addColorStop(1.0, 'rgba(128, 118, 102, 0)');
  cctx.fillStyle = sternumGrad;
  cctx.fillRect(206, 95, 100, 340);

  // Pectoral top highlights & deep lower-pectoral contour shadow
  [-1, 1].forEach((side) => {
    const px = 256 + side * 86;
    const pecHi = cctx.createRadialGradient(px, 204, 12, px, 204, 96);
    pecHi.addColorStop(0, 'rgba(255, 253, 248, 0.72)');
    pecHi.addColorStop(1, 'rgba(255, 253, 248, 0)');
    cctx.fillStyle = pecHi;
    cctx.fillRect(0, 0, 512, 512);

    const pecUnder = cctx.createRadialGradient(px, 316, 12, px, 316, 86);
    pecUnder.addColorStop(0, 'rgba(116, 106, 92, 0.56)');
    pecUnder.addColorStop(1, 'rgba(116, 106, 92, 0)');
    cctx.fillStyle = pecUnder;
    cctx.fillRect(0, 0, 512, 512);
  });

  cbctx.fillStyle = '#7c7c7c';
  cbctx.fillRect(0, 0, 512, 512);

  // Downward-sweeping chest fur strokes curving slightly outward over pectorals
  for (let i = 0; i < 4400; i++) {
    const x = randC() * 512;
    const y = randC() * 512;
    const dirX = ((x - 256) / 256) * 8 + (randC() - 0.5) * 4;
    const len = 14 + randC() * 24;
    const b = randC();
    cctx.strokeStyle =
      b > 0.6
        ? 'rgba(255, 253, 248, 0.74)'
        : b > 0.28
          ? 'rgba(222, 215, 202, 0.62)'
          : 'rgba(164, 154, 138, 0.5)';
    cctx.lineWidth = 0.8 + randC() * 1.3;
    cctx.beginPath();
    cctx.moveTo(x, y);
    cctx.quadraticCurveTo(x + dirX * 0.5, y + len * 0.55, x + dirX, y + len);
    cctx.stroke();

    const bv = Math.floor(85 + b * 155);
    cbctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    cbctx.lineWidth = 1.1;
    cbctx.beginPath();
    cbctx.moveTo(x, y);
    cbctx.lineTo(x + dirX, y + len);
    cbctx.stroke();
  }

  // -------------------------------------------------------------------------
  // 3. VOLUMETRIC INNER MANE SHADING (Deep Warm-Silver Root -> Ivory Mid)
  // -------------------------------------------------------------------------
  const [maneC, mctx] = makeCanvas(512, 512);
  const [maneBC, mbctx] = makeCanvas(512, 512);
  const randM = seededRand(202);

  const maneGrad = mctx.createLinearGradient(0, 512, 0, 0);
  maneGrad.addColorStop(0.0, '#aba295');
  maneGrad.addColorStop(0.32, '#d5cfc2');
  maneGrad.addColorStop(0.72, '#ebe7de');
  maneGrad.addColorStop(1.0, '#faf8f3');
  mctx.fillStyle = maneGrad;
  mctx.fillRect(0, 0, 512, 512);

  mbctx.fillStyle = '#6c6c6c';
  mbctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1800; i++) {
    const x = randM() * 512;
    const yStart = 512 - randM() * 120;
    const yEnd = randM() * 70;
    const wave = (randM() - 0.5) * 30;
    const bright = randM();

    mctx.strokeStyle =
      bright > 0.62
        ? 'rgba(255, 254, 250, 0.64)'
        : bright > 0.28
          ? 'rgba(210, 203, 190, 0.54)'
          : 'rgba(138, 129, 116, 0.48)';
    mctx.lineWidth = 1.0 + randM() * 2.1;
    mctx.beginPath();
    mctx.moveTo(x, yStart);
    mctx.bezierCurveTo(
      x + wave,
      yStart * 0.68 + yEnd * 0.32,
      x - wave * 0.7,
      yStart * 0.32 + yEnd * 0.68,
      x + wave * 0.35,
      yEnd
    );
    mctx.stroke();

    const bv = Math.floor(45 + bright * 200);
    mbctx.strokeStyle = `rgba(${bv},${bv},${bv},0.78)`;
    mbctx.lineWidth = 1.4 + randM() * 1.8;
    mbctx.beginPath();
    mbctx.moveTo(x, yStart);
    mbctx.bezierCurveTo(
      x + wave,
      yStart * 0.68 + yEnd * 0.32,
      x - wave * 0.7,
      yStart * 0.32 + yEnd * 0.68,
      x + wave * 0.35,
      yEnd
    );
    mbctx.stroke();
  }

  // -------------------------------------------------------------------------
  // 4. FEATHERED ALPHA-CUTOUT LION MANE HAIR CARD (Albedo + Alpha + Bump)
  //    UV v=0 is ROOT (canvas bottom y=512), v=1 is FEATHERED TIP (canvas top y=0)
  // -------------------------------------------------------------------------
  const [cardC, cardCtx] = makeCanvas(512, 512);
  const [cardAC, cardACtx] = makeCanvas(512, 512);
  const [cardBC, cardBCtx] = makeCanvas(512, 512);
  const randCard = seededRand(277);

  // Fill color canvas with rich mane gradient so mipmaps/edge filtering never bleed black!
  const cardBgGrad = cardCtx.createLinearGradient(0, 512, 0, 0);
  cardBgGrad.addColorStop(0.0, '#b2a89a'); // shadowed taupe root
  cardBgGrad.addColorStop(0.26, '#d9d3c7'); // soft silver-cream lower shaft
  cardBgGrad.addColorStop(0.62, '#f1ede5'); // luminous snowy-ivory mid-lock
  cardBgGrad.addColorStop(1.0, '#ffffff'); // pure snow-white wispy tips
  cardCtx.fillStyle = cardBgGrad;
  cardCtx.fillRect(0, 0, 512, 512);

  cardACtx.fillStyle = '#000000';
  cardACtx.fillRect(0, 0, 512, 512);

  cardBCtx.fillStyle = '#707070';
  cardBCtx.fillRect(0, 0, 512, 512);

  // Sculpt 5 overlapping jagged feathered sub-locks forming an authentic wavy lion fur clump
  const subLocks = [
    { xRoot: 256, wRoot: 138, xTip: 254, yTip: 14, sway: 22 },
    { xRoot: 184, wRoot: 102, xTip: 148, yTip: 64, sway: -26 },
    { xRoot: 328, wRoot: 102, xTip: 364, yTip: 58, sway: 28 },
    { xRoot: 122, wRoot: 74, xTip: 76, yTip: 152, sway: -22 },
    { xRoot: 390, wRoot: 74, xTip: 438, yTip: 144, sway: 24 },
  ];

  // Solid tapered feathered alpha silhouette
  subLocks.forEach((sl) => {
    cardACtx.fillStyle = '#ffffff';
    cardACtx.beginPath();
    cardACtx.moveTo(sl.xRoot - sl.wRoot * 0.52, 512);
    cardACtx.bezierCurveTo(
      sl.xRoot - sl.wRoot * 0.46 + sl.sway * 0.3,
      360,
      sl.xTip - sl.wRoot * 0.22 - sl.sway * 0.35,
      sl.yTip + (512 - sl.yTip) * 0.36,
      sl.xTip,
      sl.yTip
    );
    cardACtx.bezierCurveTo(
      sl.xTip + sl.wRoot * 0.22 - sl.sway * 0.25,
      sl.yTip + (512 - sl.yTip) * 0.36,
      sl.xRoot + sl.wRoot * 0.46 + sl.sway * 0.3,
      360,
      sl.xRoot + sl.wRoot * 0.52,
      512
    );
    cardACtx.closePath();
    cardACtx.fill();
  });

  // Paint 1,500 individual fine silky hair strands across both alpha, albedo, and bump!
  for (let i = 0; i < 1500; i++) {
    const sl = subLocks[Math.floor(randCard() * subLocks.length)];
    const spread = (randCard() - 0.5) * sl.wRoot * 0.92;
    const x0 = sl.xRoot + spread;
    const y0 = 512 - randCard() * 48;
    const tipJitter = (randCard() - 0.5) * 26;
    const x1 = sl.xTip + spread * 0.16 + tipJitter;
    const y1 = Math.max(4, sl.yTip + randCard() * 95);
    const wave = sl.sway + (randCard() - 0.5) * 24;

    const cp1x = x0 + wave * 0.65;
    const cp1y = y0 * 0.66 + y1 * 0.34;
    const cp2x = x1 - wave * 0.45;
    const cp2y = y0 * 0.32 + y1 * 0.68;

    // Fine feathery hair wisps extending past silhouette edge in alpha mask
    cardACtx.strokeStyle = randCard() > 0.25 ? 'rgba(255,255,255,0.92)' : 'rgba(215,215,215,0.75)';
    cardACtx.lineWidth = 1.4 + randCard() * 2.4;
    cardACtx.beginPath();
    cardACtx.moveTo(x0, y0);
    cardACtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x1, y1);
    cardACtx.stroke();

    // Rich contrasting strand streaks in color & bump so every lock reads as real wild lion hair
    const tone = randCard();
    cardCtx.strokeStyle =
      tone > 0.56
        ? 'rgba(255, 254, 250, 0.8)'
        : tone > 0.28
          ? 'rgba(206, 198, 184, 0.68)'
          : 'rgba(104, 96, 85, 0.68)';
    cardCtx.lineWidth = 1.2 + randCard() * 2.4;
    cardCtx.beginPath();
    cardCtx.moveTo(x0, y0);
    cardCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x1, y1);
    cardCtx.stroke();

    const bv = Math.floor(32 + tone * 220);
    cardBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.9)`;
    cardBCtx.lineWidth = 1.5 + randCard() * 2.2;
    cardBCtx.beginPath();
    cardBCtx.moveTo(x0, y0);
    cardBCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x1, y1);
    cardBCtx.stroke();
  }

  // Carve deeper cool-taupe shadow valleys between the 5 sub-locks for shaggy photographic lion fur!
  for (let s = 0; s < 4; s++) {
    const gapX = [150, 218, 294, 362][s];
    const gGrad = cardCtx.createLinearGradient(gapX - 22, 0, gapX + 22, 0);
    gGrad.addColorStop(0, 'rgba(98,90,78,0)');
    gGrad.addColorStop(0.5, 'rgba(94,86,74,0.68)');
    gGrad.addColorStop(1, 'rgba(98,90,78,0)');
    cardCtx.fillStyle = gGrad;
    cardCtx.fillRect(gapX - 24, 60, 48, 452);
  }

  // -------------------------------------------------------------------------
  // 5. 1024x1024 UV-ALIGNED PHOTOREALISTIC WHITE LION FACE MAP + BUMP
  //    Matched mathematically to createSculptedLionHeadGeometry():
  //    u = 0.5 + az / (2 * PI)  [u=0.5 => x=512 is dead-center front nose bridge]
  //    v = (el + PI/2) / PI     [v=0 => y=1024 throat/chin, v=0.5 => y=512 mid-face, v=1 => y=0 crown]
  // -------------------------------------------------------------------------
  const [faceC, factx] = makeCanvas(1024, 1024);
  const [faceBC, fabctx] = makeCanvas(1024, 1024);
  const randFace = seededRand(303);

  // Warm creamy-champagne white lion pelt (contrasts naturally against pure snowy mane!)
  const faceBg = factx.createLinearGradient(0, 0, 0, 1024);
  faceBg.addColorStop(0.0, '#f2ede3'); // snowy upper crown
  faceBg.addColorStop(0.45, '#e2d7c4'); // warm champagne-ivory forehead/bridge
  faceBg.addColorStop(0.75, '#dad0be'); // creamy fawn cheeks/muzzle
  faceBg.addColorStop(1.0, '#cec2ae'); // throat shadow
  factx.fillStyle = faceBg;
  factx.fillRect(0, 0, 1024, 1024);

  fabctx.fillStyle = '#808080';
  fabctx.fillRect(0, 0, 1024, 1024);

  // Helper mapping spherical (az in radians, v in 0..1) -> 1024x1024 canvas pixels
  const uvPx = (az: number, v: number): [number, number] => [
    (0.5 + az / (Math.PI * 2)) * 1024,
    (1 - v) * 1024,
  ];

  // Warm sandy-taupe lion facial bone shading along cheeks & nasal bridge flanks
  [-1, 1].forEach((side) => {
    // Cheekbone & temporal warm taupe contour (exact match to sheru_bhai_b4bb545b.webp!)
    const [cx, cy] = uvPx(side * 0.52, 0.5);
    const cg = factx.createRadialGradient(cx, cy, 8, cx, cy, 94);
    cg.addColorStop(0.0, 'rgba(154, 136, 112, 0.64)');
    cg.addColorStop(0.65, 'rgba(174, 158, 134, 0.3)');
    cg.addColorStop(1.0, 'rgba(174, 158, 134, 0)');
    factx.fillStyle = cg;
    factx.fillRect(cx - 100, cy - 100, 200, 200);

    // Side-of-nose warm fawn shading
    const [nx, ny] = uvPx(side * 0.22, 0.46);
    const ng = factx.createRadialGradient(nx, ny, 4, nx, ny, 56);
    ng.addColorStop(0.0, 'rgba(150, 132, 108, 0.54)');
    ng.addColorStop(1.0, 'rgba(150, 132, 108, 0)');
    factx.fillStyle = ng;
    factx.fillRect(nx - 64, ny - 64, 128, 128);

    // Deep warm-brown orbital socket shadow around each eye
    const [ex, ey] = uvPx(side * 0.37, 0.578);
    const eg = factx.createRadialGradient(ex, ey, 6, ex, ey, 38);
    eg.addColorStop(0.0, 'rgba(48, 36, 28, 0.72)');
    eg.addColorStop(0.55, 'rgba(116, 98, 78, 0.42)');
    eg.addColorStop(1.0, 'rgba(116, 98, 78, 0)');
    factx.fillStyle = eg;
    factx.fillRect(ex - 44, ey - 44, 88, 88);

    // Iconic bright snow-white crescent under-eye & supraorbital brow highlight!
    const [ux, uy] = uvPx(side * 0.38, 0.53);
    const ug = factx.createRadialGradient(ux, uy, 3, ux, uy, 28);
    ug.addColorStop(0.0, 'rgba(255, 254, 250, 0.88)');
    ug.addColorStop(1.0, 'rgba(255, 254, 250, 0)');
    factx.fillStyle = ug;
    factx.fillRect(ux - 32, uy - 32, 64, 64);

    // Forehead brow highlight
    const [bx, by] = uvPx(side * 0.26, 0.64);
    const bg = factx.createRadialGradient(bx, by, 4, bx, by, 38);
    bg.addColorStop(0.0, 'rgba(255, 253, 248, 0.74)');
    bg.addColorStop(1.0, 'rgba(255, 253, 248, 0)');
    factx.fillStyle = bg;
    factx.fillRect(bx - 42, by - 42, 84, 84);

    // Subtle tear-duct dark brown eyeliner streak curving down-inward from inner eye corner!
    const [tx0, ty0] = uvPx(side * 0.26, 0.57);
    const [tx1, ty1] = uvPx(side * 0.17, 0.52);
    factx.strokeStyle = 'rgba(46, 35, 28, 0.64)';
    factx.lineWidth = 3.8;
    factx.lineCap = 'round';
    factx.beginPath();
    factx.moveTo(tx0, ty0);
    factx.quadraticCurveTo((tx0 + tx1) * 0.5 + side * 2, (ty0 + ty1) * 0.5, tx1, ty1);
    factx.stroke();

    // Bright snowy-white whisker pads
    const [wx, wy] = uvPx(side * 0.165, 0.35);
    const wg = factx.createRadialGradient(wx, wy, 4, wx, wy, 36);
    wg.addColorStop(0.0, 'rgba(254, 252, 246, 0.94)');
    wg.addColorStop(1.0, 'rgba(254, 252, 246, 0)');
    factx.fillStyle = wg;
    factx.fillRect(wx - 40, wy - 40, 80, 80);

    // Delicate dark feline whisker follicle spots (3 neat curved rows per pad)
    factx.fillStyle = 'rgba(62, 50, 42, 0.66)';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const [dx, dy] = uvPx(side * (0.11 + c * 0.045), 0.382 - r * 0.024 - c * 0.004);
        factx.beginPath();
        factx.ellipse(dx, dy, 2.0, 1.6, 0, 0, Math.PI * 2);
        factx.fill();
      }
    }
  });

  // Subtle vertical warm-ivory forehead ridge & center nasal bridge highlight
  const [nbTopX, nbTopY] = uvPx(0, 0.65);
  const [nbBotX, nbBotY] = uvPx(0, 0.42);
  const bridgeGrad = factx.createLinearGradient(nbTopX - 24, nbTopY, nbTopX + 24, nbTopY);
  bridgeGrad.addColorStop(0, 'rgba(255,253,248,0)');
  bridgeGrad.addColorStop(0.5, 'rgba(255,252,244,0.62)');
  bridgeGrad.addColorStop(1, 'rgba(255,253,248,0)');
  factx.fillStyle = bridgeGrad;
  factx.fillRect(nbTopX - 24, nbTopY, 48, nbBotY - nbTopY);

  // Subtle dark center forehead furrow line between the brows (gives regal lion scowl!)
  const [f0x, f0y] = uvPx(0, 0.665);
  const [f1x, f1y] = uvPx(0, 0.59);
  factx.strokeStyle = 'rgba(130, 114, 94, 0.48)';
  factx.lineWidth = 4;
  factx.beginPath();
  factx.moveTo(f0x, f0y);
  factx.lineTo(f1x, f1y);
  factx.stroke();

  // Bright pure snow-white furry lion chin highlight below lower lip
  const [chX, chY] = uvPx(0, 0.235);
  const chGrad = factx.createRadialGradient(chX, chY, 5, chX, chY, 44);
  chGrad.addColorStop(0, 'rgba(255, 254, 250, 0.94)');
  chGrad.addColorStop(1, 'rgba(255, 254, 250, 0)');
  factx.fillStyle = chGrad;
  factx.fillRect(chX - 48, chY - 48, 96, 96);

  // Dark mouth recess shading painted into the exact lip cleft UV region
  const [mX, mY] = uvPx(0, 0.295);
  factx.fillStyle = 'rgba(24, 16, 15, 0.85)';
  factx.beginPath();
  factx.ellipse(mX, mY, 34, 10, 0, 0, Math.PI * 2);
  factx.fill();

  // Paint 11,000 ultra-fine anatomical short directional facial fur strokes + bump!
  for (let i = 0; i < 11000; i++) {
    const x = randFace() * 1024;
    const y = randFace() * 1024;
    const dx = x - 512;
    const dy = y - 540; // radiates out from nasal bridge center
    const ang = Math.atan2(dy, dx) + (randFace() - 0.5) * 0.24;
    const len = 5 + randFace() * 12;
    const b = randFace();

    factx.strokeStyle =
      b > 0.55
        ? 'rgba(255, 253, 247, 0.44)'
        : b > 0.25
          ? 'rgba(220, 210, 194, 0.36)'
          : 'rgba(162, 148, 128, 0.28)';
    factx.lineWidth = 0.85 + randFace() * 0.7;
    factx.beginPath();
    factx.moveTo(x, y);
    factx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    factx.stroke();

    const bv = Math.floor(96 + b * 128);
    fabctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    fabctx.lineWidth = 0.9;
    fabctx.beginPath();
    fabctx.moveTo(x, y);
    fabctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    fabctx.stroke();
  }

  // -------------------------------------------------------------------------
  // 6. ITALIAN IVORY-CREAM FINE WORSTED WOOL SUIT FABRIC (Diagonal Twill)
  // -------------------------------------------------------------------------
  const [suitC, sctx] = makeCanvas(512, 512);
  const [suitBC, sbctx] = makeCanvas(512, 512);

  sctx.fillStyle = '#efeae0';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#808080';
  sbctx.fillRect(0, 0, 512, 512);

  for (let i = -512; i < 1024; i += 3) {
    sctx.strokeStyle = i % 6 === 0 ? 'rgba(255, 253, 248, 0.42)' : 'rgba(208, 200, 186, 0.28)';
    sctx.lineWidth = 1.0;
    sctx.beginPath();
    sctx.moveTo(i, 0);
    sctx.lineTo(i + 512, 512);
    sctx.stroke();

    sbctx.strokeStyle = i % 6 === 0 ? '#969696' : '#6e6e6e';
    sbctx.lineWidth = 1.0;
    sbctx.beginPath();
    sbctx.moveTo(i, 0);
    sbctx.lineTo(i + 512, 512);
    sbctx.stroke();
  }
  for (let y = 0; y < 512; y += 3) {
    sctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(186,178,164,0.08)';
    sctx.fillRect(0, y, 512, 1);
  }

  // -------------------------------------------------------------------------
  // 7. HAND-BURNISHED COGNAC OXFORD CALFSKIN LEATHER
  // -------------------------------------------------------------------------
  const [leathC, lctx] = makeCanvas(512, 512);
  const [leathBC, lbctx] = makeCanvas(512, 512);
  const randL = seededRand(505);

  const lGrad = lctx.createLinearGradient(0, 0, 0, 512);
  lGrad.addColorStop(0.0, '#8d4d23'); // warm sunlit cognac instep
  lGrad.addColorStop(0.55, '#683516'); // deep chestnut leather mid-vamp
  lGrad.addColorStop(1.0, '#3a1b0a'); // dark espresso hand-burnished toe
  lctx.fillStyle = lGrad;
  lctx.fillRect(0, 0, 512, 512);

  lbctx.fillStyle = '#808080';
  lbctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = randL() * 512;
    const y = randL() * 512;
    const r = 0.8 + randL() * 2.4;
    const v = randL();
    lctx.fillStyle = v > 0.5 ? 'rgba(168, 98, 48, 0.16)' : 'rgba(38, 16, 5, 0.2)';
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();

    const bv = Math.floor(110 + v * 36);
    lbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    lbctx.fillRect(x, y, 2, 2);
  }

  const furMap = finalizeTex(furC, true, 2, 2);
  const furBump = finalizeTex(furBC, false, 2, 2);
  const chestFurMap = finalizeTex(chestC, true, 1, 1, true);
  const chestFurBump = finalizeTex(chestBC, false, 1, 1, true);
  const maneMap = finalizeTex(maneC, true, 1, 1);
  const maneBump = finalizeTex(maneBC, false, 1, 1);
  const maneCardMap = finalizeTex(cardC, true, 1, 1, true);
  const maneCardAlpha = finalizeTex(cardAC, false, 1, 1, true);
  const maneCardBump = finalizeTex(cardBC, false, 1, 1, true);
  const faceMap = finalizeTex(faceC, true, 1, 1, true);
  const faceBump = finalizeTex(faceBC, false, 1, 1, true);
  const suitMap = finalizeTex(suitC, true, 3, 3);
  const suitBump = finalizeTex(suitBC, false, 3, 3);
  const leatherMap = finalizeTex(leathC, true, 1, 1);
  const leatherBump = finalizeTex(leathBC, false, 1, 1);

  return {
    furMap,
    furBump,
    chestFurMap,
    chestFurBump,
    maneMap,
    maneBump,
    maneCardMap,
    maneCardAlpha,
    maneCardBump,
    faceMap,
    faceBump,
    suitMap,
    suitBump,
    leatherMap,
    leatherBump,
    dispose() {
      furMap.dispose();
      furBump.dispose();
      chestFurMap.dispose();
      chestFurBump.dispose();
      maneMap.dispose();
      maneBump.dispose();
      maneCardMap.dispose();
      maneCardAlpha.dispose();
      maneCardBump.dispose();
      faceMap.dispose();
      faceBump.dispose();
      suitMap.dispose();
      suitBump.dispose();
      leatherMap.dispose();
      leatherBump.dispose();
    },
  };
}
