/*
 * Color Lines (1992, Gamos) exact game logic, ported from:
 * rembish/color-lines-game (core/ln_core.c), BSD 3-Clause License.
 */
import {
  realAdd,
  realSub,
  realMul,
  realDiv,
  realCmp,
  realFromLong,
  realRound,
  realConst,
} from './real48.js';

export const LN_SIZE = 9;
export const LN_COLOURS = 7;

export function lnRandom(g, n) {
  g.seed = (Math.imul(g.seed, 0x08088405) + 1) >>> 0;
  return n ? ((g.seed >>> 16) % n) : 0;
}

function nextColours(g) {
  g.nextCount = g.freeCells < 3 ? g.freeCells : 3;
  for (let i = 1; i <= g.nextCount; i++) {
    g.colour = lnRandom(g, 7) + 1;
    g.next[i] = g.colour;
  }
}

function freePosition(g) {
  let k = lnRandom(g, 80);
  for (;;) {
    g.lastX = (k % 9) + 1;
    g.lastY = Math.floor(k / 9) + 1;
    if (!g.board[g.lastX][g.lastY]) break;
    if (++k === 81) k = 0;
  }
}

function put(g) {
  g.board[g.lastX][g.lastY] = g.colour;
  g.balls++;
  g.freeCells--;
}

function placeNext(g, i) {
  freePosition(g);
  g.colour = g.next[i];
  put(g);
}

function placeRandom(g) {
  freePosition(g);
  g.colour = lnRandom(g, 7) + 1;
  put(g);
}

function checkLines(g, x, y) {
  const cx = [];
  const cy = [];
  g.lineCount = 0;
  for (let d = 0; d < 4; d++) {
    const lx = new Int32Array(LN_SIZE + 1);
    const ly = new Int32Array(LN_SIZE + 1);
    const c = new Int32Array(LN_SIZE + 1);
    for (let k = 1; k <= LN_SIZE; k++) {
      if (d === 0) {
        lx[k] = k; ly[k] = y;
      } else if (d === 1) {
        lx[k] = x; ly[k] = k;
      } else if (d === 2) {
        lx[k] = k; ly[k] = x + y - k;
      } else {
        lx[k] = k; ly[k] = k + (y - x);
      }
      c[k] = (ly[k] >= 1 && ly[k] <= LN_SIZE) ? g.board[lx[k]][ly[k]] : 0;
    }
    let run = 0;
    for (let k = 1; k <= LN_SIZE + 1; k++) {
      if (k <= LN_SIZE && c[k] === g.colour) {
        cx[g.lineCount + run] = lx[k];
        cy[g.lineCount + run] = ly[k];
        run++;
      } else {
        if (run > 4) g.lineCount += run;
        run = 0;
      }
    }
  }
  for (let i = 0; i < g.lineCount; i++) {
    if (g.board[cx[i]][cy[i]]) {
      g.board[cx[i]][cy[i]] = 0;
      g.freeCells++;
    }
  }
}

export function createGame(seed) {
  const g = {
    seed: seed >>> 0,
    board: Array.from({ length: LN_SIZE + 1 }, () => new Int16Array(LN_SIZE + 1)),
    freeCells: 81,
    balls: 0,
    score: 0,
    next: [0, 0, 0, 0],
    nextCount: 0,
    colour: 0,
    lastX: 0,
    lastY: 0,
    lineCount: 0,
  };
  nextColours(g);
  do {
    placeRandom(g);
    checkLines(g, g.lastX, g.lastY);
  } while (g.freeCells !== 76);
  return g;
}

export function cloneGame(g) {
  return {
    ...g,
    board: g.board.map((col) => new Int16Array(col)),
    next: [...g.next],
  };
}

export const lnGameOver = (g) => g.freeCells === 0;

const DX = [0, 0, -1, 1];
const DY = [-1, 1, 0, 0];

export function lnReachable(g, fx, fy, tx, ty) {
  if (fx < 1 || fx > 9 || fy < 1 || fy > 9 || tx < 1 || tx > 9 || ty < 1 || ty > 9) return false;
  if (!g.board[fx][fy] || g.board[tx][ty]) return false;
  const seen = Array.from({ length: LN_SIZE + 2 }, () => new Uint8Array(LN_SIZE + 2));
  const qx = new Int8Array(81);
  const qy = new Int8Array(81);
  let head = 0;
  let tail = 0;
  qx[tail] = fx; qy[tail++] = fy;
  seen[fx][fy] = 1;
  while (head < tail) {
    const x = qx[head];
    const y = qy[head++];
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 1 || nx > 9 || ny < 1 || ny > 9 || seen[nx][ny] || g.board[nx][ny]) continue;
      if (nx === tx && ny === ty) return true;
      seen[nx][ny] = 1;
      qx[tail] = nx; qy[tail++] = ny;
    }
  }
  return false;
}

export function lnFindPath(g, fx, fy, tx, ty) {
  if (!lnReachable(g, fx, fy, tx, ty)) return null;
  const px = Array.from({ length: 10 }, () => new Int8Array(10));
  const py = Array.from({ length: 10 }, () => new Int8Array(10));
  const seen = Array.from({ length: 10 }, () => new Uint8Array(10));
  const qx = new Int8Array(81);
  const qy = new Int8Array(81);
  let h = 0;
  let t = 0;
  qx[t] = fx; qy[t++] = fy;
  seen[fx][fy] = 1;
  while (h < t) {
    const x = qx[h];
    const y = qy[h++];
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 1 || nx > 9 || ny < 1 || ny > 9 || seen[nx][ny] || g.board[nx][ny]) continue;
      seen[nx][ny] = 1;
      px[nx][ny] = x;
      py[nx][ny] = y;
      qx[t] = nx; qy[t++] = ny;
      if (nx === tx && ny === ty) { h = t; break; }
    }
  }
  const rev = [];
  let x = tx;
  let y = ty;
  while (!(x === fx && y === fy) && rev.length < 81) {
    rev.push([x, y]);
    const ox = px[x][y];
    y = py[x][y];
    x = ox;
  }
  rev.push([fx, fy]);
  return rev.reverse();
}

const C_HUNDREDTH = realConst(0x717a, 0x0a3d, 0x23d7);
const C_DAY_SECS = realConst(0x0091, 0, 0x28c0);
const C_6000 = realConst(0x008d, 0, 0x3b80);
const C_02 = realConst(0xcd7e, 0xcccc, 0x4ccc);
const C_2 = realConst(0x0082, 0, 0);
const C_0 = realConst(0, 0, 0);

function secondsOf(t) {
  const whole = ((t.hour * 3600) + (t.minute * 60) + t.second) & 0xffff;
  const hundredths = realMul(realFromLong(t.hundredths), C_HUNDREDTH);
  return realAdd(realFromLong(whole), hundredths);
}

function elapsed(t0, t1) {
  const b = secondsOf(t0);
  const a = secondsOf(t1);
  if (realCmp(a, b) < 0) return realAdd(realSub(a, b), C_DAY_SECS);
  return realSub(a, b);
}

export function lnPoints(count, t0, t1) {
  const q = realDiv(elapsed(t0, t1), C_6000);
  const r = realMul(q, C_02);
  let f = realSub(C_2, r);
  if (realCmp(f, C_0) < 0) f = C_0;
  const k = (((count - 5) * (count - 5)) + 5) & 0xffff;
  const kSigned = k >= 0x8000 ? k - 0x10000 : k;
  return realRound(realMul(realFromLong(kSigned), f));
}

export function lnMove(g, fx, fy, tx, ty, t0, t1) {
  if (!lnReachable(g, fx, fy, tx, ty)) return false;
  g.colour = g.board[fx][fy];
  g.board[fx][fy] = 0;
  g.board[tx][ty] = g.colour;
  checkLines(g, tx, ty);
  if (g.lineCount < 5) {
    const n = g.nextCount;
    for (let i = 1; i <= n; i++) {
      if (g.freeCells !== 0) placeNext(g, i);
      checkLines(g, g.lastX, g.lastY);
    }
    nextColours(g);
  } else {
    g.score = (g.score + lnPoints(g.lineCount, t0, t1)) & 0xffff;
  }
  return true;
}

export function clockOfHundredths(c) {
  const day = 24 * 360000;
  c = ((c % day) + day) % day;
  return {
    hour: Math.floor(c / 360000),
    minute: Math.floor(c / 6000) % 60,
    second: Math.floor(c / 100) % 60,
    hundredths: c % 100,
  };
}

export function clockFromDate(d = new Date()) {
  return {
    hour: d.getHours(),
    minute: d.getMinutes(),
    second: d.getSeconds(),
    hundredths: Math.floor(d.getMilliseconds() / 10),
  };
}
