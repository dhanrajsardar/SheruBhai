import * as THREE from 'three';

export interface ProceduralTextureSet {
  dollarBill: THREE.CanvasTexture;
  dollarStackTop: THREE.CanvasTexture;
  dollarStackSide: THREE.CanvasTexture;
  dollarBump: THREE.CanvasTexture;
  dollarCanopy: THREE.CanvasTexture;
  dollarRoad: THREE.CanvasTexture;
  royalCobblestone: THREE.CanvasTexture;
  whiteGoldMarble: THREE.CanvasTexture;
  darkVaultMarble: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  goldCoinSea: THREE.CanvasTexture;
  goldBullion: THREE.CanvasTexture;
  runwayTarmac: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  vaultCounterSign: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.generateMipmaps = true;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function drawSingleBill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  withStrap: boolean
): void {
  // Base authentic banknote paper tint
  ctx.fillStyle = '#cad8c3';
  ctx.fillRect(x, y, w, h);

  // Subtle engraving crosshatch lines
  ctx.strokeStyle = 'rgba(42, 72, 49, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 4; i < h; i += 6) {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + i);
    ctx.lineTo(x + w - 4, y + i);
    ctx.stroke();
  }

  // Outer sage-green ornate border
  const pad = Math.max(4, w * 0.035);
  ctx.strokeStyle = '#2c4c34';
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);

  ctx.strokeStyle = '#496e51';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + pad * 1.7, y + pad * 1.7, w - pad * 3.4, h - pad * 3.4);

  // Guilloche rosette left & right seals
  const cy = y + h * 0.5;
  ctx.strokeStyle = '#365b3f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x + w * 0.22, cy, h * 0.2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#2d6b47';
  ctx.beginPath();
  ctx.arc(x + w * 0.78, cy, h * 0.18, 0, Math.PI * 2);
  ctx.stroke();

  // Central oval portrait medallion silhouette
  ctx.fillStyle = '#dce6d5';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, cy, w * 0.15, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#26432e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Silhouette bust inside medallion
  ctx.fillStyle = '#3b5742';
  ctx.beginPath();
  ctx.arc(x + w * 0.5, cy - h * 0.08, h * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, cy + h * 0.17, w * 0.09, h * 0.12, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Ornate "100" corner numerals
  ctx.fillStyle = '#1f3a26';
  const fontSize = Math.max(11, Math.floor(h * 0.22));
  ctx.font = `bold ${fontSize}px Georgia, serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('100', x + pad * 2.1, y + pad * 1.8);
  ctx.textAlign = 'right';
  ctx.fillText('100', x + w - pad * 2.1, y + pad * 1.8);
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'left';
  ctx.fillText('100', x + pad * 2.1, y + h - pad * 1.6);
  ctx.textAlign = 'right';
  ctx.fillText('100', x + w - pad * 2.1, y + h - pad * 1.6);

  // Subtle top banner header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${Math.max(8, Math.floor(h * 0.095))}px Georgia, serif`;
  ctx.fillText('THE UNITED STATES OF AMERICA', x + w * 0.5, y + pad * 2.0);

  // Yellow $10,000 currency strap band matching Board 2 reference
  if (withStrap) {
    const bandW = w * 0.21;
    const bandX = x + w * 0.5 - bandW * 0.5;
    ctx.fillStyle = '#f5c842';
    ctx.fillRect(bandX, y, bandW, h);
    ctx.fillStyle = '#e1a825';
    ctx.fillRect(bandX, y, 3, h);
    ctx.fillRect(bandX + bandW - 3, y, 3, h);

    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#6b4208';
    ctx.font = `bold ${Math.max(10, Math.floor(bandW * 0.26))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$10,000', 0, 0);
    ctx.restore();
  }
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const disposables: THREE.Texture[] = [];

  // 1. Single fluttering $100 Bill (for Waterfall, Trees, Cash Rain)
  const billCanvas = document.createElement('canvas');
  billCanvas.width = 512;
  billCanvas.height = 256;
  const billCtx = billCanvas.getContext('2d')!;
  drawSingleBill(billCtx, 0, 0, 512, 256, false);
  const dollarBill = configureTexture(billCanvas, maxAnisotropy, true);
  disposables.push(dollarBill);

  // 2. Strapped $100 Bundle Top (2x2 interlocked strapped stacks)
  const stackTopCanvas = document.createElement('canvas');
  stackTopCanvas.width = 512;
  stackTopCanvas.height = 512;
  const stCtx = stackTopCanvas.getContext('2d')!;
  stCtx.fillStyle = '#1b2b1e';
  stCtx.fillRect(0, 0, 512, 512);
  const bw = 250;
  const bh = 122;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      drawSingleBill(stCtx, col * 256 + 3, row * 128 + 3, bw, bh, true);
    }
  }
  const dollarStackTop = configureTexture(stackTopCanvas, maxAnisotropy, true);
  disposables.push(dollarStackTop);

  // 3. Strapped $100 Stack Side (hundreds of stacked paper edges + yellow currency bands)
  const stackSideCanvas = document.createElement('canvas');
  stackSideCanvas.width = 512;
  stackSideCanvas.height = 512;
  const ssCtx = stackSideCanvas.getContext('2d')!;
  ssCtx.fillStyle = '#bcccb4';
  ssCtx.fillRect(0, 0, 512, 512);

  // Paper layers horizontal striations
  for (let y = 0; y < 512; y += 3) {
    const shade = y % 6 === 0 ? '#8ea289' : y % 9 === 0 ? '#d8e3d1' : '#a8ba9f';
    ssCtx.fillStyle = shade;
    ssCtx.fillRect(0, y, 512, 2);
  }
  // Stack vertical brick seams & yellow currency straps
  const cols = 2;
  const rows = 4;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    ssCtx.fillStyle = 'rgba(20, 35, 22, 0.65)';
    ssCtx.fillRect(0, r * cellH, 512, 3);
    for (let c = 0; c < cols; c++) {
      const bx = c * cellW;
      ssCtx.fillStyle = 'rgba(20, 35, 22, 0.55)';
      ssCtx.fillRect(bx, r * cellH, 3, cellH);

      // Bright yellow $10,000 paper strap band
      const strapW = cellW * 0.22;
      const sx = bx + cellW * 0.5 - strapW * 0.5;
      ssCtx.fillStyle = '#f4c53f';
      ssCtx.fillRect(sx, r * cellH + 3, strapW, cellH - 4);
      ssCtx.fillStyle = '#d39b1d';
      ssCtx.fillRect(sx, r * cellH + 3, 2, cellH - 4);
      ssCtx.fillRect(sx + strapW - 2, r * cellH + 3, 2, cellH - 4);

      ssCtx.fillStyle = '#6c4209';
      ssCtx.font = 'bold 14px monospace';
      ssCtx.textAlign = 'center';
      ssCtx.textBaseline = 'middle';
      ssCtx.fillText('$10,000', bx + cellW * 0.5, r * cellH + cellH * 0.5);
    }
  }
  const dollarStackSide = configureTexture(stackSideCanvas, maxAnisotropy, true);
  disposables.push(dollarStackSide);

  // 4. Dollar Stack Bump Map (grayscale micro-relief)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    bCtx.fillStyle = y % 6 === 0 ? '#454545' : '#c0c0c0';
    bCtx.fillRect(0, y, 256, 1.5);
  }
  bCtx.fillStyle = '#202020';
  for (let r = 0; r < 4; r++) bCtx.fillRect(0, r * 64, 256, 3);
  bCtx.fillRect(126, 0, 4, 256);
  const dollarBump = configureTexture(bumpCanvas, maxAnisotropy, false);
  disposables.push(dollarBump);

  // 5. Dollar-Paved Road Texture (interlocked $100 bundles + glowing golden dividers + gold curbs)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#213325';
  rCtx.fillRect(0, 0, 512, 512);

  // Draw strapped $100 bill road tiles
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const rx = 38 + col * 218;
      const ry = row * 128 + 4;
      drawSingleBill(rCtx, rx, ry, 212, 120, true);
    }
  }
  // Slightly darkened asphalt-green glaze so real supercars pop with high contrast
  rCtx.fillStyle = 'rgba(18, 30, 22, 0.28)';
  rCtx.fillRect(34, 0, 444, 512);

  // Solid 24K gold outer curbs
  rCtx.fillStyle = '#e8b93a';
  rCtx.fillRect(0, 0, 28, 512);
  rCtx.fillRect(484, 0, 28, 512);
  rCtx.fillStyle = '#fff0a8';
  rCtx.fillRect(22, 0, 6, 512);
  rCtx.fillRect(484, 0, 6, 512);

  // Glowing golden center dashed divider lines
  rCtx.fillStyle = '#ffd55a';
  for (let y = 16; y < 512; y += 96) {
    rCtx.fillRect(247, y, 6, 56);
    rCtx.fillRect(259, y, 6, 56);
  }
  const dollarRoad = configureTexture(roadCanvas, maxAnisotropy, true);
  disposables.push(dollarRoad);

  // 5b. Lush Densely-Shingled Overlapping $100 Bill Foliage Canopy Texture (exact Board 2 Dollar Tree!)
  const canopyCanvas = document.createElement('canvas');
  canopyCanvas.width = 512;
  canopyCanvas.height = 512;
  const cnCtx = canopyCanvas.getContext('2d')!;
  cnCtx.fillStyle = '#0e2918';
  cnCtx.fillRect(0, 0, 512, 512);
  // Subtle rich emerald leafy undergrowth wash so gaps between bills feel lush & organic
  const underGrad = cnCtx.createLinearGradient(0, 0, 0, 512);
  underGrad.addColorStop(0, '#1e4d2e');
  underGrad.addColorStop(0.55, '#133820');
  underGrad.addColorStop(1, '#0c2415');
  cnCtx.fillStyle = underGrad;
  cnCtx.fillRect(0, 0, 512, 512);
  // Layered shingled rows of hanging/fanned $100 bills (dense weeping cash canopy look)
  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 9; col++) {
      const idx = row * 11 + col;
      const jitterX = (((idx * 37) % 19) - 9) * 1.4;
      const jitterY = (((idx * 53) % 17) - 8) * 1.2;
      const bx = col * 62 + (row % 2) * 31 + jitterX;
      const by = row * 54 + jitterY;
      cnCtx.save();
      cnCtx.translate(bx + 32, by + 48);
      // Mostly hanging vertically/slightly fanned like Board 2 Dollar Tree fronds!
      const tilt = (((idx * 29) % 21) - 10) * 0.036;
      cnCtx.rotate(Math.PI * 0.5 + tilt);
      // Deep crisp drop shadow underneath each overlapping banknote for unmistakable depth
      cnCtx.fillStyle = 'rgba(7, 24, 13, 0.58)';
      cnCtx.fillRect(-52, -21, 108, 54);
      drawSingleBill(cnCtx, -54, -27, 108, 54, false);
      // Rich emerald-dollar tint glaze varying per bill so canopy reads lush green-currency
      cnCtx.fillStyle =
        (row + col) % 3 === 0
          ? 'rgba(34, 118, 66, 0.22)'
          : (row + col) % 3 === 1
            ? 'rgba(20, 88, 48, 0.16)'
            : 'rgba(255, 226, 135, 0.10)';
      cnCtx.fillRect(-54, -27, 108, 54);
      cnCtx.restore();
    }
  }
  const dollarCanopy = configureTexture(canopyCanvas, maxAnisotropy, true, 3, 2);
  disposables.push(dollarCanopy);

  // 5c. Royal Charcoal Cobblestone & Gold-Inlaid Luxury Driveway Texture (Board 1 & 3 contrast!)
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 512;
  cobbleCanvas.height = 512;
  const cbCtx = cobbleCanvas.getContext('2d')!;
  cbCtx.fillStyle = '#2c2925';
  cbCtx.fillRect(0, 0, 512, 512);
  const brickH = 32;
  const brickW = 64;
  for (let r = 0; r < 16; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c < 9; c++) {
      const bx = c * brickW + offset;
      const by = r * brickH;
      const tone = 72 + ((r * 17 + c * 31) & 15);
      cbCtx.fillStyle = `rgb(${tone + 6}, ${tone + 2}, ${tone - 3})`;
      cbCtx.fillRect(bx + 2, by + 2, brickW - 4, brickH - 4);
      cbCtx.strokeStyle = 'rgba(218, 174, 62, 0.14)';
      cbCtx.lineWidth = 1;
      cbCtx.strokeRect(bx + 2, by + 2, brickW - 4, brickH - 4);
    }
  }
  // Subtle golden paver trim cross
  cbCtx.strokeStyle = 'rgba(235, 190, 70, 0.45)';
  cbCtx.lineWidth = 4;
  cbCtx.strokeRect(4, 4, 504, 504);
  const royalCobblestone = configureTexture(cobbleCanvas, maxAnisotropy, true, 12, 12);
  disposables.push(royalCobblestone);

  // 6. White & Gold Veined Marble (Palace & Showroom — rich warm cream so it never blows out white)
  const wMarbleCanvas = document.createElement('canvas');
  wMarbleCanvas.width = 512;
  wMarbleCanvas.height = 512;
  const wmCtx = wMarbleCanvas.getContext('2d')!;
  wmCtx.fillStyle = '#dfd7c6';
  wmCtx.fillRect(0, 0, 512, 512);

  // Tile grid hairline gold trim
  wmCtx.strokeStyle = 'rgba(190, 145, 48, 0.55)';
  wmCtx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    wmCtx.beginPath();
    wmCtx.moveTo(i, 0);
    wmCtx.lineTo(i, 512);
    wmCtx.stroke();
    wmCtx.beginPath();
    wmCtx.moveTo(0, i);
    wmCtx.lineTo(512, i);
    wmCtx.stroke();
  }
  // Organic gold & warm grey marble veins
  for (let v = 0; v < 22; v++) {
    wmCtx.strokeStyle = v % 3 === 0 ? 'rgba(200, 152, 48, 0.42)' : 'rgba(135, 124, 108, 0.3)';
    wmCtx.lineWidth = v % 3 === 0 ? 2.4 : 1.5;
    wmCtx.beginPath();
    let vx = (v * 73) % 512;
    let vy = 0;
    wmCtx.moveTo(vx, vy);
    for (let step = 0; step < 12; step++) {
      vx += Math.sin(v * 1.9 + step * 0.7) * 34 + 14;
      vy += 45;
      wmCtx.lineTo(vx % 512, vy);
    }
    wmCtx.stroke();
  }
  const whiteGoldMarble = configureTexture(wMarbleCanvas, maxAnisotropy, true);
  disposables.push(whiteGoldMarble);

  // 7. Dark Obsidian & Gold Vault Marble
  const dMarbleCanvas = document.createElement('canvas');
  dMarbleCanvas.width = 512;
  dMarbleCanvas.height = 512;
  const dmCtx = dMarbleCanvas.getContext('2d')!;
  dmCtx.fillStyle = '#151311';
  dmCtx.fillRect(0, 0, 512, 512);
  dmCtx.strokeStyle = 'rgba(235, 188, 68, 0.45)';
  dmCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    dmCtx.beginPath();
    dmCtx.moveTo(i, 0);
    dmCtx.lineTo(i, 512);
    dmCtx.stroke();
    dmCtx.beginPath();
    dmCtx.moveTo(0, i);
    dmCtx.lineTo(512, i);
    dmCtx.stroke();
  }
  for (let v = 0; v < 20; v++) {
    dmCtx.strokeStyle = v % 2 === 0 ? 'rgba(245, 198, 76, 0.35)' : 'rgba(120, 102, 70, 0.2)';
    dmCtx.lineWidth = 1.6;
    dmCtx.beginPath();
    let vx = (v * 97) % 512;
    let vy = 0;
    dmCtx.moveTo(vx, vy);
    for (let step = 0; step < 10; step++) {
      vx += Math.cos(v + step * 0.8) * 40 + 10;
      vy += 52;
      dmCtx.lineTo(vx % 512, vy);
    }
    dmCtx.stroke();
  }
  const darkVaultMarble = configureTexture(dMarbleCanvas, maxAnisotropy, true);
  disposables.push(darkVaultMarble);

  // 8. Marble bump map
  const mBumpCanvas = document.createElement('canvas');
  mBumpCanvas.width = 256;
  mBumpCanvas.height = 256;
  const mbCtx = mBumpCanvas.getContext('2d')!;
  mbCtx.fillStyle = '#999999';
  mbCtx.fillRect(0, 0, 256, 256);
  mbCtx.strokeStyle = '#333333';
  mbCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    mbCtx.beginPath();
    mbCtx.moveTo(i, 0);
    mbCtx.lineTo(i, 256);
    mbCtx.stroke();
    mbCtx.beginPath();
    mbCtx.moveTo(0, i);
    mbCtx.lineTo(256, i);
    mbCtx.stroke();
  }
  const marbleBump = configureTexture(mBumpCanvas, maxAnisotropy, false);
  disposables.push(marbleBump);

  // 9. Sparkling Gold-Coin Ocean Texture (matching Board 3 Golden Cargo Ship sea!)
  const coinCanvas = document.createElement('canvas');
  coinCanvas.width = 512;
  coinCanvas.height = 512;
  const cCtx = coinCanvas.getContext('2d')!;
  const seaGrad = cCtx.createLinearGradient(0, 0, 512, 512);
  seaGrad.addColorStop(0, '#a66b14');
  seaGrad.addColorStop(0.5, '#d69722');
  seaGrad.addColorStop(1, '#8c530d');
  cCtx.fillStyle = seaGrad;
  cCtx.fillRect(0, 0, 512, 512);

  // Hundreds of overlapping sparkling gold coins
  for (let i = 0; i < 420; i++) {
    const cx = (i * 137.5) % 512;
    const cy = (i * 293.3) % 512;
    const rad = 7 + (i % 6);
    cCtx.fillStyle = i % 5 === 0 ? '#fff0a3' : i % 2 === 0 ? '#f3be3c' : '#c78319';
    cCtx.beginPath();
    cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.strokeStyle = '#754608';
    cCtx.lineWidth = 1.2;
    cCtx.stroke();
  }
  const goldCoinSea = configureTexture(coinCanvas, maxAnisotropy, true, 16, 16);
  disposables.push(goldCoinSea);

  // 10. Gold Bullion / Container Texture
  const bullionCanvas = document.createElement('canvas');
  bullionCanvas.width = 256;
  bullionCanvas.height = 256;
  const gCtx = bullionCanvas.getContext('2d')!;
  gCtx.fillStyle = '#e5b12d';
  gCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    gCtx.fillStyle = x % 32 === 0 ? '#f9d86c' : '#b78114';
    gCtx.fillRect(x, 0, 8, 256);
  }
  gCtx.strokeStyle = '#7a5205';
  gCtx.lineWidth = 6;
  gCtx.strokeRect(4, 4, 248, 248);
  const goldBullion = configureTexture(bullionCanvas, maxAnisotropy, true);
  disposables.push(goldBullion);

  // 11. Runway Tarmac Texture (Clean realistic dark asphalt for Private Jet runway)
  const tarmacCanvas = document.createElement('canvas');
  tarmacCanvas.width = 512;
  tarmacCanvas.height = 512;
  const tCtx = tarmacCanvas.getContext('2d')!;
  tCtx.fillStyle = '#26292e';
  tCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const tx = (i * 89) % 512;
    const ty = (i * 197) % 512;
    tCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    tCtx.fillRect(tx, ty, 3, 3);
  }
  tCtx.fillStyle = '#f8f5ec';
  tCtx.fillRect(16, 0, 10, 512);
  tCtx.fillRect(486, 0, 10, 512);
  for (let y = 20; y < 512; y += 96) {
    tCtx.fillRect(250, y, 12, 54);
  }
  const runwayTarmac = configureTexture(tarmacCanvas, maxAnisotropy, true);
  disposables.push(runwayTarmac);

  // 12. Soft Radial Contact Shadow Disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const radGrad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  radGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  radGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  radGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = radGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = configureTexture(shadowCanvas, maxAnisotropy, true);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(contactShadow);

  // 13. Trillion-Dollar Vault Holographic Wealth Counter Sign
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 256;
  const sgCtx = signCanvas.getContext('2d')!;
  sgCtx.fillStyle = '#0c0905';
  sgCtx.fillRect(0, 0, 1024, 256);
  sgCtx.strokeStyle = '#f5c64c';
  sgCtx.lineWidth = 8;
  sgCtx.strokeRect(10, 10, 1004, 236);
  sgCtx.fillStyle = '#f5c64c';
  sgCtx.font = 'bold 34px Cinzel, Georgia, serif';
  sgCtx.textAlign = 'center';
  sgCtx.fillText('SHERU BHAI TRILLION-DOLLAR RESERVE', 512, 74);
  sgCtx.fillStyle = '#fff5cc';
  sgCtx.font = 'bold 72px monospace';
  sgCtx.fillText('$1,000,000,000,000+', 512, 178);
  const vaultCounterSign = configureTexture(signCanvas, maxAnisotropy, true);
  vaultCounterSign.wrapS = THREE.ClampToEdgeWrapping;
  vaultCounterSign.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(vaultCounterSign);

  return {
    dollarBill,
    dollarStackTop,
    dollarStackSide,
    dollarBump,
    dollarCanopy,
    dollarRoad,
    royalCobblestone,
    whiteGoldMarble,
    darkVaultMarble,
    marbleBump,
    goldCoinSea,
    goldBullion,
    runwayTarmac,
    contactShadow,
    vaultCounterSign,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
