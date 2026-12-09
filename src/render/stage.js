import { drawBall, drawCell, drawMascotStage } from './art.js';
import { UI_COLORS } from './theme.js';

export class StageRenderer {
  constructor(canvas, previewCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.previewCanvas = previewCanvas;
    this.previewCtx = previewCanvas.getContext('2d');
    this.layout = {
      mode: 'landscape',
      boardX: 0,
      boardY: 0,
      cellW: 40,
      cellH: 40,
      boardW: 360,
      boardH: 360,
    };
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));

    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cssW = w;
    this.cssH = h;

    // Preview canvas
    const pRect = this.previewCanvas.getBoundingClientRect();
    const pw = Math.max(84, Math.round(pRect.width));
    const ph = Math.max(24, Math.round(pRect.height));
    if (this.previewCanvas.width !== Math.round(pw * dpr) || this.previewCanvas.height !== Math.round(ph * dpr)) {
      this.previewCanvas.width = Math.round(pw * dpr);
      this.previewCanvas.height = Math.round(ph * dpr);
    }
    this.previewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.previewW = pw;
    this.previewH = ph;
  }

  computeLayout(gfxMode) {
    const w = this.cssW;
    const h = this.cssH;
    const isPortrait = w < h * 1.12;

    if (!isPortrait) {
      // Classic desktop / landscape layout matching screenshot
      const sideRatio = w < 640 ? 0.2 : 0.235;
      const sideW = Math.floor(w * sideRatio);
      const maxBoardW = w - sideW * 2 - 16;
      const maxBoardH = h - 16;

      // In pixel mode keep classic slightly wide 34:27 aspect, in HD near-square 1:0.92
      const cellAspect = gfxMode === 'pixel' ? 27 / 34 : 0.94;
      let cellW = Math.floor(maxBoardW / 9);
      let cellH = Math.floor(cellW * cellAspect);
      if (cellH * 9 > maxBoardH) {
        cellH = Math.floor(maxBoardH / 9);
        cellW = Math.floor(cellH / cellAspect);
      }
      const boardW = cellW * 9;
      const boardH = cellH * 9;
      const boardX = Math.floor((w - boardW) / 2);
      const boardY = Math.floor((h - boardH) / 2);

      this.layout = {
        mode: 'landscape',
        boardX,
        boardY,
        cellW,
        cellH,
        boardW,
        boardH,
        kingRect: { x: 4, y: Math.max(4, boardY - 8), w: boardX - 10, h: Math.min(h - 8, boardH + 16) },
        pretenderRect: { x: boardX + boardW + 6, y: Math.max(4, boardY - 8), w: w - (boardX + boardW + 10), h: Math.min(h - 8, boardH + 16) },
      };
    } else {
      // Portrait mobile layout: mascots compactly above board, 9x9 board fills width
      const mascotBandH = Math.max(82, Math.min(130, Math.floor(h * 0.22)));
      const availH = h - mascotBandH - 12;
      const availW = w - 10;
      const cell = Math.floor(Math.min(availW / 9, availH / 9));
      const boardW = cell * 9;
      const boardH = cell * 9;
      const boardX = Math.floor((w - boardW) / 2);
      const boardY = mascotBandH + Math.floor((availH - boardH) / 2) + 4;
      const halfW = Math.floor(w * 0.44);

      this.layout = {
        mode: 'portrait',
        boardX,
        boardY,
        cellW: cell,
        cellH: cell,
        boardW,
        boardH,
        kingRect: { x: 6, y: 2, w: halfW, h: mascotBandH - 2 },
        pretenderRect: { x: w - halfW - 6, y: 2, w: halfW, h: mascotBandH - 2 },
      };
    }
    return this.layout;
  }

  cellFromPoint(px, py) {
    const { boardX, boardY, cellW, cellH, boardW, boardH } = this.layout;
    if (px < boardX || py < boardY || px >= boardX + boardW || py >= boardY + boardH) {
      return null;
    }
    const x = Math.floor((px - boardX) / cellW) + 1;
    const y = Math.floor((py - boardY) / cellH) + 1;
    if (x < 1 || x > 9 || y < 1 || y > 9) return null;
    return { x, y };
  }

  render(state, now) {
    this.resize();
    const { gfxMode, shownBoard, realBoard, anim, sel, hoverCell, cursor, showCursor, pathSet, reachableSet, pathHint, bestScore, score, crowned, crownAnim, nextColours, nextCount, nextHint } = state;
    const ctx = this.ctx;
    const isPixel = gfxMode === 'pixel';
    ctx.imageSmoothingEnabled = !isPixel;

    // Black stage background
    ctx.fillStyle = UI_COLORS.stageBg;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    const lay = this.computeLayout(gfxMode);

    // Mascots (King & Pretender)
    const targetSteps = bestScore > 0 ? Math.min(20, Math.floor((score * 20) / bestScore)) : 0;
    const kingRatio = crowned ? Math.max(0.1, 1 - Math.min(1, (score - bestScore) / Math.max(50, bestScore)) * 0.85) : 0.92;
    const pretenderRatio = crowned ? 0.96 : (targetSteps / 20) * 0.88;

    let kingBounce = 0;
    let pretenderBounce = 0;
    if (crownAnim && crownAnim.active) {
      const p = (now - crownAnim.start) / 1400;
      if (p < 1) {
        pretenderBounce = Math.abs(Math.sin(p * Math.PI * 3)) * 10;
      }
    }

    drawMascotStage(ctx, 'king', lay.kingRect, kingRatio, gfxMode, {
      hasCrown: !crowned,
      sad: crowned,
      bounceOffset: kingBounce,
      label: 'Король',
    });

    drawMascotStage(ctx, 'pretender', lay.pretenderRect, pretenderRatio, gfxMode, {
      hasCrown: crowned,
      sad: false,
      bounceOffset: pretenderBounce,
      label: 'Претендент',
    });

    // Portrait divider or subtle score crown flash
    if (lay.mode === 'portrait' && crowned) {
      ctx.fillStyle = UI_COLORS.goldText;
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👑', this.cssW / 2, lay.kingRect.y + lay.kingRect.h * 0.45);
    }

    // Board 3D outer frame
    const framePad = isPixel ? 3 : 5;
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(lay.boardX - framePad, lay.boardY - framePad, lay.boardW + framePad * 2, lay.boardH + framePad * 2);
    ctx.fillStyle = '#484848';
    ctx.fillRect(lay.boardX - 1, lay.boardY - 1, lay.boardW + 2, lay.boardH + 2);

    // Draw 9x9 cells and balls
    const activeBoard = anim.active ? shownBoard : realBoard;
    const rx = lay.cellW * 0.37;
    const ry = lay.cellH * 0.39;

    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        const cx = lay.boardX + (x - 1) * lay.cellW;
        const cy = lay.boardY + (y - 1) * lay.cellH;
        const key = `${x},${y}`;
        const isHover = hoverCell && hoverCell.x === x && hoverCell.y === y;
        const isPathDot = pathHint && pathSet && pathSet.has(key);
        const isReachable = pathHint && sel && !anim.active && reachableSet && reachableSet.has(key);

        drawCell(ctx, cx, cy, lay.cellW, lay.cellH, gfxMode, {
          hovered: isHover,
          pathDot: isPathDot,
          reachableHint: isReachable,
        });

        const color = activeBoard[x][y];
        if (color > 0) {
          let dy = 0;
          let squashX = 1;
          let squashY = 1;
          let scale = 1;
          let alpha = 1;

          if (sel && sel.x === x && sel.y === y && !anim.active) {
            if (isPixel) {
              const bounce = [0, 1, 2, 3, 3, 2, 1, 0];
              const step = bounce[Math.floor(now / 60) % 8];
              dy = -(step * lay.cellH) / 18;
              if (step === 0) { squashY = 0.88; squashX = 1.08; }
            } else {
              const phase = (now % 480) / 480;
              const s = Math.sin(phase * Math.PI);
              dy = -s * lay.cellH * 0.2;
              if (s < 0.12) { squashY = 0.88; squashX = 1.08; }
            }
          }

          drawBall(ctx, color, cx + lay.cellW / 2, cy + lay.cellH / 2, rx, ry, gfxMode, {
            dy,
            squashX,
            squashY,
            scale,
            alpha,
          });
        }

        const animProgress = Math.max(0, Math.min(1, anim.progress || 0));

        // Vanish animation (balls present in shownBoard, absent in realBoard)
        if (anim.type === 'vanish' && shownBoard[x][y] > 0 && realBoard[x][y] === 0) {
          const t = animProgress;
          const scale = isPixel ? (t < 0.5 ? 0.65 : 0.35) : Math.max(0.05, 1 - t);
          const alpha = isPixel ? 1 : Math.max(0, 1 - t * 0.9);
          drawBall(ctx, shownBoard[x][y], cx + lay.cellW / 2, cy + lay.cellH / 2, rx, ry, gfxMode, {
            scale,
            alpha,
          });
        }

        // Grow animation (balls absent in shownBoard, present in realBoard)
        if (anim.type === 'grow' && shownBoard[x][y] === 0 && realBoard[x][y] > 0) {
          const t = animProgress;
          let scale;
          if (isPixel) {
            scale = t < 0.33 ? 0.36 : t < 0.66 ? 0.66 : 1;
          } else {
            // Slight overshoot pop
            scale = t < 0.8 ? (t / 0.8) * 1.06 : 1.06 - ((t - 0.8) / 0.2) * 0.06;
          }
          drawBall(ctx, realBoard[x][y], cx + lay.cellW / 2, cy + lay.cellH / 2, rx, ry, gfxMode, {
            scale,
          });
        }
      }
    }

    // Moving ball along BFS path
    if (anim.type === 'move' && anim.path && anim.path.length > 0) {
      const p = Math.max(0, Math.min(1, anim.progress || 0));
      let bx, by;
      if (isPixel) {
        const idx = Math.max(0, Math.min(anim.path.length - 1, Math.floor(p * anim.path.length)));
        bx = lay.boardX + (anim.path[idx][0] - 0.5) * lay.cellW;
        by = lay.boardY + (anim.path[idx][1] - 0.5) * lay.cellH;
      } else {
        const totalSeg = Math.max(1, anim.path.length - 1);
        const f = Math.max(0, Math.min(totalSeg, p * totalSeg));
        const idx = Math.max(0, Math.min(totalSeg - 1, Math.floor(f)));
        const frac = f - idx;
        const p0 = anim.path[idx];
        const p1 = anim.path[Math.min(anim.path.length - 1, idx + 1)];
        const gx = p0[0] + (p1[0] - p0[0]) * frac;
        const gy = p0[1] + (p1[1] - p0[1]) * frac;
        bx = lay.boardX + (gx - 0.5) * lay.cellW;
        by = lay.boardY + (gy - 0.5) * lay.cellH;
      }
      drawBall(ctx, anim.colour, bx, by, rx, ry, gfxMode, {});
    }

    // Keyboard cursor
    if (showCursor && cursor) {
      ctx.strokeStyle = UI_COLORS.cursorYellow;
      ctx.lineWidth = isPixel ? 2 : 2.5;
      ctx.strokeRect(
        lay.boardX + (cursor.x - 1) * lay.cellW + 2,
        lay.boardY + (cursor.y - 1) * lay.cellH + 2,
        lay.cellW - 4,
        lay.cellH - 4
      );
    }

    // Render top "Next colors" preview strip
    this.renderPreview(gfxMode, nextColours, nextCount, nextHint);
  }

  renderPreview(gfxMode, nextColours, nextCount, nextHint) {
    const ctx = this.previewCtx;
    const w = this.previewW;
    const h = this.previewH;
    const isPixel = gfxMode === 'pixel';
    ctx.imageSmoothingEnabled = !isPixel;
    ctx.clearRect(0, 0, w, h);

    const cellW = w / 3;
    const cellH = h;
    const rx = cellW * 0.25;
    const ry = cellH * 0.28;

    for (let i = 1; i <= 3; i++) {
      const x = (i - 1) * cellW;
      drawCell(ctx, x, 0, cellW, cellH, gfxMode, {});
      if (nextHint && i <= nextCount && nextColours[i] > 0) {
        drawBall(ctx, nextColours[i], x + cellW / 2, cellH / 2, rx, ry, gfxMode, {});
      }
    }
  }
}
