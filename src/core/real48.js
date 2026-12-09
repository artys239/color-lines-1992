/*
 * Turbo Pascal 6-byte Real (Real48) arithmetic, ported bit-for-bit from:
 * rembish/color-lines-game (core/ln_real48.c), BSD 3-Clause License.
 */

const AL = (r) => r.ax & 0xff;
const AH = (r) => (r.ax >> 8) & 0xff;
const SET_AL = (r, v) => { r.ax = (r.ax & 0xff00) | (v & 0xff); };
const SET_AH = (r, v) => { r.ax = (r.ax & 0x00ff) | ((v & 0xff) << 8); };
const CL = (r) => r.cx & 0xff;
const CH = (r) => (r.cx >> 8) & 0xff;
const SET_CL = (r, v) => { r.cx = (r.cx & 0xff00) | (v & 0xff); };
const SET_CH = (r, v) => { r.cx = (r.cx & 0x00ff) | ((v & 0xff) << 8); };
const BL = (r) => r.bx & 0xff;
const BH = (r) => (r.bx >> 8) & 0xff;
const DL = (r) => r.dx & 0xff;
const DH = (r) => (r.dx >> 8) & 0xff;

function pack(r) {
  return [
    r.ax & 0xff, (r.ax >> 8) & 0xff,
    r.bx & 0xff, (r.bx >> 8) & 0xff,
    r.dx & 0xff, (r.dx >> 8) & 0xff,
  ];
}

function makeRegs(a, b) {
  return {
    ax: (a[0] | (a[1] << 8)) & 0xffff,
    bx: (a[2] | (a[3] << 8)) & 0xffff,
    dx: (a[4] | (a[5] << 8)) & 0xffff,
    cx: (b[0] | (b[1] << 8)) & 0xffff,
    si: (b[2] | (b[3] << 8)) & 0xffff,
    di: (b[4] | (b[5] << 8)) & 0xffff,
    bp: 0,
    cf: 0,
  };
}

function shr_dxbxah(r) {
  const c = r.dx & 1;
  r.dx = (r.dx >>> 1) & 0xffff;
  const c2 = r.bx & 1;
  r.bx = ((r.bx >>> 1) | (c << 15)) & 0xffff;
  const ah = AH(r);
  r.cf = ah & 1;
  SET_AH(r, (ah >>> 1) | (c2 << 7));
}

function rcr_dxbxah(r) {
  const c = r.cf ? 1 : 0;
  const c1 = r.dx & 1;
  r.dx = ((r.dx >>> 1) | (c << 15)) & 0xffff;
  const c2 = r.bx & 1;
  r.bx = ((r.bx >>> 1) | (c1 << 15)) & 0xffff;
  const ah = AH(r);
  r.cf = ah & 1;
  SET_AH(r, (ah >>> 1) | (c2 << 7));
}

function rcl_ahbxdx(r) {
  const c = r.cf ? 1 : 0;
  const ah = AH(r);
  const c1 = (ah >>> 7) & 1;
  SET_AH(r, (ah << 1) | c);
  const c2 = (r.bx >>> 15) & 1;
  r.bx = ((r.bx << 1) | c1) & 0xffff;
  r.cf = (r.dx >>> 15) & 1;
  r.dx = ((r.dx << 1) | c2) & 0xffff;
}

function add40(r) {
  const s = AH(r) + CH(r);
  SET_AH(r, s);
  const t = r.bx + r.si + (s >>> 8);
  r.bx = t & 0xffff;
  const u = r.dx + r.di + (t >>> 16);
  r.dx = u & 0xffff;
  r.cf = (u >>> 16) & 1;
}

function sub40(r) {
  const s = AH(r) - CH(r);
  SET_AH(r, s);
  const t = r.bx - r.si - (s < 0 ? 1 : 0);
  r.bx = t & 0xffff;
  const u = r.dx - r.di - (t < 0 ? 1 : 0);
  r.dx = u & 0xffff;
  r.cf = u < 0 ? 1 : 0;
}

function addRegs(r) {
  if (CL(r) === 0) return;
  if (AL(r) === 0) {
    r.ax = r.cx; r.bx = r.si; r.dx = r.di;
    return;
  }
  if (AL(r) > CL(r)) {
    let t;
    t = r.ax; r.ax = r.cx; r.cx = t;
    t = r.bx; r.bx = r.si; r.si = t;
    t = r.dx; r.dx = r.di; r.di = t;
  }
  const diff = (CL(r) - AL(r)) & 0xff;
  if (diff >= 0x28) {
    r.ax = r.cx; r.bx = r.si; r.dx = r.di;
    return;
  }
  SET_AL(r, CL(r));
  SET_CL(r, diff);
  const saved_bp = r.bp;
  const differ = ((r.di ^ r.dx) & 0x8000) !== 0;
  r.bp = r.di;
  r.dx = (r.dx | 0x8000) & 0xffff;
  r.di = (r.di | 0x8000) & 0xffff;
  while (CL(r) >= 0x10) {
    SET_AH(r, BH(r));
    r.bx = r.dx;
    r.dx = 0;
    SET_CL(r, CL(r) - 0x10);
  }
  if (CL(r) >= 8) {
    SET_AH(r, BL(r));
    r.bx = (BH(r) | (DL(r) << 8)) & 0xffff;
    r.dx = DH(r);
    SET_CL(r, CL(r) - 8);
  }
  for (let n = CL(r); n > 0; n--) shr_dxbxah(r);
  if (!differ) {
    add40(r);
    if (r.cf) {
      rcr_dxbxah(r);
      SET_AL(r, AL(r) + 1);
    }
  } else {
    const c = CH(r);
    SET_CH(r, AH(r));
    SET_AH(r, c);
    let t = r.si; r.si = r.bx; r.bx = t;
    t = r.di; r.di = r.dx; r.dx = t;
    sub40(r);
    if (r.cf) {
      r.bp = (r.bp ^ 0x8000) & 0xffff;
      SET_AH(r, (~AH(r)) & 0xff);
      r.bx = (~r.bx) & 0xffff;
      r.dx = (~r.dx) & 0xffff;
      const s = AH(r) + 1;
      SET_AH(r, s);
      const u = r.bx + (s >>> 8);
      r.bx = u & 0xffff;
      r.dx = (r.dx + (u >>> 16)) & 0xffff;
    }
    let zero = 0;
    for (let n = 5; DH(r) === 0;) {
      r.dx = ((DL(r) << 8) | BH(r)) & 0xffff;
      r.bx = ((BL(r) << 8) | AH(r)) & 0xffff;
      SET_AH(r, 0);
      if (AL(r) <= 8) {
        zero = 1;
        break;
      }
      SET_AL(r, AL(r) - 8);
      if (--n === 0) {
        zero = 1;
        break;
      }
    }
    while (!zero && !(DH(r) & 0x80)) {
      r.cf = 0;
      rcl_ahbxdx(r);
      SET_AL(r, AL(r) - 1);
      if (AL(r) === 0) zero = 1;
    }
    if (zero) {
      r.ax = r.bx = r.dx = 0;
      r.bp = saved_bp;
      return;
    }
  }
  r.dx = ((r.dx & 0x7fff) ^ (r.bp & 0x8000)) & 0xffff;
  r.bp = saved_bp;
}

function exponent(r, carry) {
  const al = AL(r) + 0x80;
  SET_AL(r, al);
  if (!carry) {
    if (!(al >>> 8)) {
      r.ax = r.bx = r.dx = 0;
      return 0;
    }
  }
  const sign = (~((r.di >>> 8) ^ DH(r))) & 0x80;
  SET_CL(r, sign);
  r.di = (r.di | 0x8000) & 0xffff;
  r.dx = (r.dx | 0x8000) & 0xffff;
  return 1;
}

function mulRegs(r) {
  if (CL(r) === 0) {
    r.ax = r.bx = r.dx = 0;
    return;
  }
  if (AL(r) === 0) return;
  const e = AL(r) + CL(r);
  SET_AL(r, e);
  if (!exponent(r, e >>> 8)) return;
  const stack = [
    CL(r), CH(r),
    r.si & 0xff, (r.si >>> 8) & 0xff,
    r.di & 0xff, (r.di >>> 8) & 0xff,
    AL(r), AH(r),
  ];
  SET_CH(r, AH(r));
  r.si = r.bx;
  r.di = r.dx;
  SET_AH(r, 0);
  r.bx = r.dx = 0;
  r.cf = 0;
  for (let k = 1; k <= 5; k++) {
    let m = stack[k];
    if (m === 0) {
      SET_AH(r, BL(r));
      r.bx = (BH(r) | (DL(r) << 8)) & 0xffff;
      r.dx = DH(r);
      continue;
    }
    r.cf = 0;
    for (let n = 0; n < 8; n++) {
      const bit = m & 1;
      m = (m >>> 1) | ((r.cf ? 1 : 0) << 7);
      r.cf = bit;
      if (bit) add40(r);
      rcr_dxbxah(r);
    }
    SET_CL(r, r.cf);
  }
  SET_AL(r, stack[6]);
  if (!(DH(r) & 0x80)) {
    r.cf = CL(r) & 1;
    rcl_ahbxdx(r);
    if (AL(r)) SET_AL(r, AL(r) - 1);
  }
  r.dx = (r.dx ^ ((stack[0] << 8) & 0xffff)) & 0xffff;
  if (AL(r) === 0) r.ax = r.bx = r.dx = 0;
}

function cmp40(r) {
  if (r.dx !== r.di) return r.dx < r.di;
  if (r.bx !== r.si) return r.bx < r.si;
  return AH(r) < CH(r);
}

function divideRegs(r) {
  if (AL(r) === 0) return;
  const borrow = AL(r) < CL(r);
  SET_AL(r, AL(r) - CL(r));
  if (!exponent(r, borrow ? 0 : 1)) return;
  const mem = [AL(r), AH(r), 0, 0, 0, 0];
  const sign = CL(r);
  let al = AL(r);
  let bp = 5;
  let cl = 8;

  let state = 'compare';
  while (state !== 'done') {
    if (state === 'compare') {
      if (cmp40(r)) r.cf = 1;
      else {
        sub40(r);
        r.cf = 0;
      }
      r.cf = r.cf ? 0 : 1;
      state = 'quotient_bit';
    } else if (state === 'quotient_bit') {
      al = ((al << 1) | (r.cf ? 1 : 0)) & 0xff;
      if (--cl === 0) state = 'store';
      else state = 'shift';
    } else if (state === 'shift') {
      r.cf = 0;
      rcl_ahbxdx(r);
      if (!r.cf) state = 'compare';
      else {
        sub40(r);
        r.cf = 1;
        state = 'quotient_bit';
      }
    } else if (state === 'store') {
      mem[bp] = al;
      cl = 8;
      if (--bp !== 0) state = 'shift';
      else state = 'done';
    }
  }

  r.cf = 0;
  rcl_ahbxdx(r);
  const extra = r.cf ? 1 : (!cmp40(r) ? 1 : 0);
  r.ax = (mem[0] | (mem[1] << 8)) & 0xffff;
  r.bx = (mem[2] | (mem[3] << 8)) & 0xffff;
  r.dx = (mem[4] | (mem[5] << 8)) & 0xffff;
  if (DH(r) & 0x80) {
    SET_AL(r, AL(r) + 1);
  } else {
    r.cf = extra;
    rcl_ahbxdx(r);
  }
  r.dx = (r.dx ^ ((sign << 8) & 0xffff)) & 0xffff;
  if (AL(r) === 0) r.ax = r.bx = r.dx = 0;
}

export function realAdd(a, b) {
  const r = makeRegs(a, b);
  addRegs(r);
  return pack(r);
}

export function realSub(a, b) {
  const r = makeRegs(a, b);
  r.di = (r.di ^ 0x8000) & 0xffff;
  addRegs(r);
  return pack(r);
}

export function realMul(a, b) {
  const r = makeRegs(a, b);
  mulRegs(r);
  return pack(r);
}

export function realDiv(a, b) {
  const r = makeRegs(a, b);
  divideRegs(r);
  return pack(r);
}

export function realCmp(a, b) {
  const r = makeRegs(a, b);
  if ((r.dx ^ r.di) & 0x8000) return (r.dx & 0x8000) ? -1 : 1;
  let c;
  if (AL(r) !== CL(r)) c = AL(r) < CL(r) ? -1 : 1;
  else if (AL(r) !== 0 && r.dx !== r.di) c = r.dx < r.di ? -1 : 1;
  else if (AL(r) !== 0 && r.bx !== r.si) c = r.bx < r.si ? -1 : 1;
  else if (AL(r) !== 0 && AH(r) !== CH(r)) c = AH(r) < CH(r) ? -1 : 1;
  else c = 0;
  return (r.dx & 0x8000) ? -c : c;
}

export function realFromLong(v) {
  v = v | 0;
  const r = { ax: v & 0xffff, bx: 0, cx: 0, dx: (v >>> 16) & 0xffff, si: 0, di: 0, bp: 0, cf: 0 };
  if (!(r.ax | r.dx)) return pack(r);
  const negative = (r.dx & 0x8000) !== 0;
  if (negative) {
    const u = (-v) >>> 0;
    r.ax = u & 0xffff;
    r.dx = (u >>> 16) & 0xffff;
  }
  r.bx = r.ax;
  r.ax = 0xa0;
  if (r.dx === 0) {
    r.dx = r.bx;
    r.bx = 0;
    r.ax = 0x90;
    if (DH(r) === 0) {
      r.dx = (r.dx << 8) & 0xffff;
      r.ax = 0x88;
    }
  }
  while (!(r.dx & 0x8000)) {
    SET_AL(r, AL(r) - 1);
    const c = (r.bx >>> 15) & 1;
    r.bx = (r.bx << 1) & 0xffff;
    r.dx = ((r.dx << 1) | c) & 0xffff;
  }
  if (!negative) r.dx &= 0x7fff;
  return pack(r);
}

function toLong(a, round) {
  const lo = a[0] | (a[1] << 8);
  const mid = a[2] | (a[3] << 8);
  let dx = a[4] | (a[5] << 8);
  let ax = mid;
  const e = lo & 0xff;
  if (e > 0x9f) return 0;
  let cl = 0x9f - e;
  if (cl > 0x1f) return 0;
  cl++;
  const negative = (dx & 0x8000) !== 0;
  dx = (dx | 0x8000) & 0xffff;
  if (cl >= 0x11) {
    ax = dx;
    dx = 0;
    cl -= 16;
  }
  if (cl >= 9) {
    ax = ((ax >>> 8) | ((dx & 0xff) << 8)) & 0xffff;
    dx = dx >>> 8;
    cl -= 8;
  }
  let carry = 0;
  for (; cl > 0; cl--) {
    carry = ax & 1;
    ax = ((ax >>> 1) | ((dx & 1) << 15)) & 0xffff;
    dx = dx >>> 1;
  }
  let v = ((dx << 16) | ax) >>> 0;
  if (carry && round) v = (v + 1) >>> 0;
  return negative ? (-(v | 0)) | 0 : (v | 0);
}

export const realRound = (a) => toLong(a, 1);
export const realTrunc = (a) => toLong(a, 0);
export const realConst = (cx, si, di) => [
  cx & 0xff, (cx >> 8) & 0xff,
  si & 0xff, (si >> 8) & 0xff,
  di & 0xff, (di >> 8) & 0xff,
];
