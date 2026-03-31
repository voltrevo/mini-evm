// Keccak-256: Ethereum's hash (pre-NIST SHA-3, padding=0x01, rate=136 bytes)
const M64 = 0xFFFFFFFFFFFFFFFFn;
const rot = (x: bigint, n: bigint) => ((x << n) | (x >> (64n - n))) & M64;
const RC = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808An,
  0x8000000080008000n,
  0x000000000000808Bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008An,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000An,
  0x000000008000808Bn,
  0x800000000000008Bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800An,
  0x800000008000000An,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n,
];
const PI = [
  10,
  7,
  11,
  17,
  18,
  3,
  5,
  16,
  8,
  21,
  24,
  4,
  15,
  23,
  19,
  13,
  12,
  2,
  20,
  14,
  22,
  9,
  6,
  1,
];
const RHO = [
  1,
  3,
  6,
  10,
  15,
  21,
  28,
  36,
  45,
  55,
  2,
  14,
  27,
  41,
  56,
  8,
  25,
  43,
  62,
  18,
  39,
  61,
  20,
  44,
];
function keccakF(s: bigint[]) {
  for (let r = 0; r < 24; r++) {
    const C = [0, 1, 2, 3, 4].map((i) =>
      s[i] ^ s[i + 5] ^ s[i + 10] ^ s[i + 15] ^ s[i + 20]
    );
    const D = [0, 1, 2, 3, 4].map((i) =>
      C[(i + 4) % 5] ^ rot(C[(i + 1) % 5], 1n)
    );
    for (let i = 0; i < 25; i++) s[i] ^= D[i % 5];
    let l = s[1];
    for (let i = 0; i < 24; i++) {
      const t = PI[i], p = s[t];
      s[t] = rot(l, BigInt(RHO[i]));
      l = p;
    }
    for (let y = 0; y < 5; y++) {
      const t = [0, 1, 2, 3, 4].map((x) => s[y * 5 + x]);
      for (let x = 0; x < 5; x++) {
        s[y * 5 + x] = t[x] ^ (~t[(x + 1) % 5] & t[(x + 2) % 5]);
      }
    }
    s[0] ^= RC[r];
  }
}
export function keccak256(msg: Uint8Array): Uint8Array {
  const s = new Array(25).fill(0n);
  const R = 136;
  const p = new Uint8Array(Math.ceil((msg.length + 1) / R) * R);
  p.set(msg);
  p[msg.length] = 0x01;
  p[p.length - 1] |= 0x80;
  for (let i = 0; i < p.length; i += R) {
    for (let j = 0; j < R; j += 8) {
      let w = 0n;
      for (let k = 0; k < 8; k++) w |= BigInt(p[i + j + k]) << BigInt(k * 8);
      s[j >> 3] ^= w;
    }
    keccakF(s);
  }
  const o = new Uint8Array(32);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      o[i * 8 + j] = Number((s[i] >> BigInt(j * 8)) & 0xffn);
    }
  }
  return o;
}
