import { BALL_COLORS, UI_COLORS } from './theme.js';

/**
 * Draw classic 3D beveled tile cell (DOS / Windows 3.1 style).
 */
export function drawCell(ctx, x, y, w, h, mode, opts = {}) {
  const isPixel = mode === 'pixel';
  const bevel = isPixel ? Math.max(2, Math.round(w * 0.08)) : Math.max(2, w * 0.085);

  // Outer tile face
  ctx.fillStyle = opts.hovered ? '#bdbdbd' : '#a8a8a8';
  ctx.fillRect(x, y, w, h);

  // Top & Left highlight
  ctx.fillStyle = '#ececec';
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - bevel, y + bevel);
  ctx.lineTo(x + bevel, y + bevel);
  ctx.lineTo(x + bevel, y + h - bevel);
  ctx.closePath();
  ctx.fill();

  // Bottom & Right shadow
  ctx.fillStyle = '#5c5c5c';
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + bevel, y + h - bevel);
  ctx.lineTo(x + w - bevel, y + h - bevel);
  ctx.lineTo(x + w - bevel, y + bevel);
  ctx.closePath();
  ctx.fill();

  // Inner well
  if (!isPixel) {
    const grad = ctx.createLinearGradient(x + bevel, y + bevel, x + w - bevel, y + h - bevel);
    grad.addColorStop(0, opts.hovered ? '#b8b8b8' : '#adadad');
    grad.addColorStop(1, opts.hovered ? '#a4a4a4' : '#9b9b9b');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = opts.hovered ? '#b4b4b4' : '#a4a4a4';
  }
  ctx.fillRect(x + bevel, y + bevel, w - bevel * 2, h - bevel * 2);

  // Subtle grid border
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = isPixel ? 1 : Math.max(1, w * 0.025);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  // Optional reachable dot / path marker
  if (opts.pathDot) {
    ctx.fillStyle = isPixel ? '#ffff55' : 'rgba(255, 255, 110, 0.72)';
    const r = Math.max(2, Math.min(w, h) * 0.13);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.reachableHint) {
    ctx.fillStyle = isPixel ? 'rgba(255,255,85,0.45)' : 'rgba(255, 255, 130, 0.25)';
    const r = Math.max(1.5, Math.min(w, h) * 0.08);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw a colored ball in either HD-retro or Pixel-Art style.
 */
export function drawBall(ctx, colorIdx, cx, cy, rx, ry, mode, opts = {}) {
  const col = BALL_COLORS[colorIdx];
  if (!col) return;
  const scale = opts.scale ?? 1;
  const alpha = opts.alpha ?? 1;
  const squashY = opts.squashY ?? 1;
  const squashX = opts.squashX ?? 1;
  const dy = opts.dy ?? 0;

  if (scale <= 0.02 || alpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  if (mode === 'pixel') {
    drawPixelBall(ctx, col, cx, cy + dy, rx * scale * squashX, ry * scale * squashY, dy);
  } else {
    drawHdBall(ctx, col, cx, cy + dy, rx * scale * squashX, ry * scale * squashY, dy, cx, cy);
  }

  ctx.restore();
}

function drawHdBall(ctx, col, cx, cy, rx, ry, dy, baseX, baseY) {
  // Ground shadow
  const shadowScale = Math.max(0.55, 1 - Math.abs(dy) / (ry * 2.5));
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(baseX + rx * 0.08, baseY + ry * 0.88, rx * 0.85 * shadowScale, ry * 0.26 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main sphere body
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);

  const grad = ctx.createRadialGradient(-rx * 0.32, -rx * 0.35, rx * 0.08, 0, 0, rx * 1.05);
  grad.addColorStop(0, col.light);
  grad.addColorStop(0.28, col.mid);
  grad.addColorStop(0.74, col.base);
  grad.addColorStop(1, col.dark);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();

  // Rim highlight at bottom-right
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, rx * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.94, 0.3, Math.PI * 0.85);
  ctx.stroke();

  // Glossy specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.34, -rx * 0.36, rx * 0.24, rx * 0.14, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.arc(-rx * 0.38, -rx * 0.4, rx * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dark outline
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = Math.max(0.8, rx * 0.05);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawPixelBall(ctx, col, cx, cy, rx, ry, dy) {
  // Quantized pixel steps to recreate the authentic EGA sprite look
  const step = Math.max(1.5, Math.min(rx, ry) / 7);
  const cols = Math.round((rx * 2) / step);
  const rows = Math.round((ry * 2) / step);
  const startX = Math.round(cx - (cols * step) / 2);
  const startY = Math.round(cy - (rows * step) / 2);

  // Drop shadow on cell
  if (dy < 0) {
    ctx.fillStyle = '#383838';
    ctx.fillRect(Math.round(cx - rx * 0.65), Math.round(cy - dy + ry * 0.72), Math.round(rx * 1.3), Math.max(2, Math.round(step)));
  }

  for (let py = 0; py < rows; py++) {
    for (let px = 0; px < cols; px++) {
      const nx = ((px + 0.5) / cols) * 2 - 1;
      const ny = ((py + 0.5) / rows) * 2 - 1;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1.0) continue;

      let fill = col.pixel;
      const lightDist = (nx + 0.38) * (nx + 0.38) + (ny + 0.38) * (ny + 0.38);
      if (d2 > 0.76) {
        fill = col.pixelDk;
      } else if (lightDist < 0.07) {
        fill = '#ffffff';
      } else if (lightDist < 0.28) {
        fill = ((px + py) % 2 === 0) ? col.pixelHi : col.pixel;
      } else if (nx + ny > 0.55) {
        fill = ((px + py) % 2 === 0) ? col.pixelDk : col.pixel;
      }
      ctx.fillStyle = fill;
      ctx.fillRect(startX + px * step, startY + py * step, Math.ceil(step), Math.ceil(step));
    }
  }
}

/**
 * Draw cylindrical pedestal + King or Pretender character.
 * @param {CanvasRenderingContext2D} ctx
 * @param {'king'|'pretender'} who
 * @param {object} rect - { x, y, w, h } area for the character + pedestal
 * @param {number} pedestalRatio - 0..1 height of the cylinder
 * @param {string} mode - 'hd' | 'pixel'
 * @param {object} state - { hasCrown, sad, bouncePhase, label }
 */
export function drawMascotStage(ctx, who, rect, pedestalRatio, mode, state = {}) {
  const { x, y, w, h } = rect;
  const isPixel = mode === 'pixel';
  const labelH = Math.max(16, h * 0.11);
  const usableH = h - labelH;
  const charH = Math.min(w * 0.95, usableH * 0.42);
  const maxCylH = usableH - charH - 8;
  const minCylH = Math.max(18, usableH * 0.11);
  const cylH = minCylH + (maxCylH - minCylH) * Math.max(0, Math.min(1, pedestalRatio));

  const cx = x + w / 2;
  const baseBottomY = y + usableH - 4;
  const cylTopY = baseBottomY - cylH;
  const cylW = Math.min(w * 0.62, charH * 0.9);
  const cylRx = cylW / 2;
  const cylRy = Math.max(4, cylW * 0.14);

  ctx.save();

  // Pedestal base shadow
  ctx.fillStyle = '#404040';
  ctx.beginPath();
  ctx.ellipse(cx, baseBottomY + 1, cylRx * 1.15, cylRy * 1.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cylinder body
  if (isPixel) {
    // Classic EGA silver dithered column
    const left = Math.round(cx - cylRx);
    const width = Math.round(cylW);
    const top = Math.round(cylTopY);
    const height = Math.round(cylH);
    ctx.fillStyle = '#888888';
    ctx.fillRect(left, top, width, height);
    // Dithered highlights and shade bands
    const band1 = Math.round(width * 0.2);
    const band2 = Math.round(width * 0.45);
    const band3 = Math.round(width * 0.72);
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(left + band1, top, Math.max(3, band2 - band1), height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left + band1 + 2, top, Math.max(2, Math.round(width * 0.09)), height);
    ctx.fillStyle = '#484848';
    ctx.fillRect(left + band3, top, width - band3, height);
    // Pixel dither stripes
    ctx.fillStyle = '#c4c4c4';
    for (let py = top; py < top + height; py += 2) {
      ctx.fillRect(left + band2 + (py % 4 === 0 ? 0 : 2), py, 2, 1);
    }
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, top, cylRx, cylRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#bcbcbc';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, baseBottomY, cylRx, cylRy, 0, 0, Math.PI);
    ctx.fillStyle = '#686868';
    ctx.fill();
  } else {
    // Smooth metallic HD cylinder
    const colGrad = ctx.createLinearGradient(cx - cylRx, cylTopY, cx + cylRx, cylTopY);
    colGrad.addColorStop(0, '#5a5a60');
    colGrad.addColorStop(0.22, '#dcdce2');
    colGrad.addColorStop(0.36, '#ffffff');
    colGrad.addColorStop(0.58, '#a0a0a8');
    colGrad.addColorStop(0.88, '#4a4a50');
    colGrad.addColorStop(1, '#2c2c32');

    ctx.fillStyle = colGrad;
    ctx.beginPath();
    ctx.moveTo(cx - cylRx, cylTopY);
    ctx.lineTo(cx - cylRx, baseBottomY);
    ctx.ellipse(cx, baseBottomY, cylRx, cylRy, 0, Math.PI, 0, true);
    ctx.lineTo(cx + cylRx, cylTopY);
    ctx.closePath();
    ctx.fill();

    // Top cap
    const capGrad = ctx.createLinearGradient(cx - cylRx, cylTopY - cylRy, cx + cylRx, cylTopY + cylRy);
    capGrad.addColorStop(0, '#ededf2');
    capGrad.addColorStop(1, '#84848e');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cylTopY, cylRx, cylRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8d8e0';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Character bounce when victorious / transitioning
  const bounceY = state.bounceOffset || 0;
  const charCenterY = cylTopY - charH * 0.44 - bounceY;
  drawCharacterSprite(ctx, who, cx, charCenterY, charH * 0.46, mode, state);

  // Yellow caption below pedestal ("Король" / "Претендент")
  const label = state.label || (who === 'king' ? 'Король' : 'Претендент');
  const fontSize = Math.max(12, Math.round(Math.min(w * 0.145, labelH * 0.72)));
  ctx.font = isPixel ? `bold ${fontSize}px "Courier New", monospace` : `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000000';
  ctx.fillText(label, cx + 1.5, y + usableH + labelH * 0.52 + 1.5);
  ctx.fillStyle = UI_COLORS.goldText;
  ctx.fillText(label, cx, y + usableH + labelH * 0.52);

  ctx.restore();
}

function drawCharacterSprite(ctx, who, cx, cy, r, mode, state) {
  const isKing = who === 'king';
  const isPixel = mode === 'pixel';
  const bodyColor = isKing ? '#d81010' : '#c018d0';
  const bodyHi = isKing ? '#ff5050' : '#f258ff';
  const bodyDk = isKing ? '#6c0404' : '#5e0468';
  const capeColor = isKing ? '#b40a0a' : '#8a08a8';
  const capeTrim = '#f4d020';

  ctx.save();
  ctx.translate(cx, cy);

  // Shoes
  const shoeY = r * 0.92;
  ctx.fillStyle = isKing ? '#e81818' : '#b820d0';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = Math.max(1, r * 0.05);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.34, shoeY, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(side * r * 0.34 - r * 0.08, shoeY - r * 0.05, r * 0.07, r * 0.04);
    ctx.fillStyle = isKing ? '#e81818' : '#b820d0';
  }

  // Cape behind/around body
  ctx.fillStyle = capeColor;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, -r * 0.1);
  ctx.quadraticCurveTo(-r * 1.05, r * 0.5, -r * 0.78, r * 0.85);
  ctx.lineTo(r * 0.78, r * 0.85);
  ctx.quadraticCurveTo(r * 1.05, r * 0.5, r * 0.72, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = capeTrim;
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.stroke();

  // Round blob body
  if (isPixel) {
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.78, r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyHi;
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.15, r * 0.25, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const bGrad = ctx.createRadialGradient(-r * 0.26, -r * 0.24, r * 0.1, 0, r * 0.1, r * 0.88);
    bGrad.addColorStop(0, bodyHi);
    bGrad.addColorStop(0.55, bodyColor);
    bGrad.addColorStop(1, bodyDk);
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.78, r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ruby brooch on cape clasp
  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.arc(r * 0.24, r * 0.44, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff2244';
  ctx.beginPath();
  ctx.arc(r * 0.24, r * 0.44, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const eyeY = -r * 0.12;
  for (const side of [-1, 1]) {
    const ex = side * r * 0.18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, r * 0.13, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.stroke();

    // Pupil
    const lookX = isKing ? (state.sad ? 0.02 : 0.04) : -0.04;
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(ex + r * lookX, eyeY + (state.sad ? r * 0.04 : 0), r * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose
  ctx.fillStyle = isKing ? '#ff3838' : '#e442f0';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.08, r * 0.18, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#300';
  ctx.lineWidth = Math.max(0.8, r * 0.03);
  ctx.stroke();

  // Mouth (smile or sad)
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = Math.max(1.2, r * 0.05);
  ctx.beginPath();
  if (state.sad) {
    ctx.arc(0, r * 0.38, r * 0.18, Math.PI * 1.15, Math.PI * 1.85);
  } else {
    ctx.arc(0, r * 0.18, r * 0.19, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();

  // Weapon / Scepter
  if (isKing) {
    // Scepter in right hand
    const sx = r * 0.92;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(sx, r * 0.82);
    ctx.lineTo(sx, -r * 0.78);
    ctx.stroke();
    // Cross finial
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.2, -r * 0.62);
    ctx.lineTo(sx + r * 0.2, -r * 0.62);
    ctx.stroke();
    ctx.fillStyle = '#ff2233';
    ctx.beginPath();
    ctx.arc(sx, -r * 0.42, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    // Hand holding scepter
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(sx - r * 0.02, r * 0.22, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sword in left hand (facing King)
    const sx = -r * 0.92;
    // Blade
    ctx.fillStyle = '#e8eef5';
    ctx.strokeStyle = '#707880';
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.08, r * 0.05);
    ctx.lineTo(sx - r * 0.08, -r * 0.65);
    ctx.lineTo(sx, -r * 0.85);
    ctx.lineTo(sx + r * 0.08, -r * 0.65);
    ctx.lineTo(sx + r * 0.08, r * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold crossguard & hilt
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(sx - r * 0.2, r * 0.02, r * 0.4, r * 0.1);
    ctx.fillRect(sx - r * 0.05, r * 0.12, r * 0.1, r * 0.22);
    // Hand
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(sx + r * 0.02, r * 0.2, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crown (either on King or transferred to Pretender)
  if (state.hasCrown) {
    drawCrown(ctx, 0, -r * 0.62, r * 0.48, isPixel);
  } else if (!isKing) {
    // Pretender's little coiled antenna / hopeful pin before winning crown
    ctx.strokeStyle = '#d060ff';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, -r * 0.86);
    ctx.lineTo(r * 0.14, -r * 0.86);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, -r * 0.94);
    ctx.lineTo(r * 0.1, -r * 0.94);
    ctx.moveTo(0, -r * 1.04);
    ctx.lineTo(0, -r * 0.86);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCrown(ctx, x, y, size, isPixel) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = isPixel ? '#f4d018' : '#ffd828';
  ctx.strokeStyle = '#7c5200';
  ctx.lineWidth = Math.max(1, size * 0.07);

  ctx.beginPath();
  ctx.moveTo(-size * 0.72, 0);
  ctx.lineTo(-size * 0.82, -size * 0.68);
  ctx.lineTo(-size * 0.35, -size * 0.34);
  ctx.lineTo(0, -size * 0.78);
  ctx.lineTo(size * 0.35, -size * 0.34);
  ctx.lineTo(size * 0.82, -size * 0.68);
  ctx.lineTo(size * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jewels
  ctx.fillStyle = '#ff1838';
  ctx.beginPath();
  ctx.arc(0, -size * 0.25, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38d0ff';
  ctx.beginPath();
  ctx.arc(-size * 0.42, -size * 0.2, size * 0.08, 0, Math.PI * 2);
  ctx.arc(size * 0.42, -size * 0.2, size * 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
