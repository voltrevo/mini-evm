import { type EC, evmBitwise } from "./evm_bitwise.ts";

const M = 2n ** 256n;
function ec(stack: bigint[], gas = 100n): EC {
  return { s: [...stack], g: gas, ok: true };
}

Deno.test("evmBitwise: comparison opcodes", () => {
  let e = ec([5n, 3n]); evmBitwise(0x10, e);
  if (e.s[0] !== 1n) throw new Error("LT true");
  e = ec([3n, 5n]); evmBitwise(0x10, e);
  if (e.s[0] !== 0n) throw new Error("LT false");
  e = ec([5n, 5n]); evmBitwise(0x10, e);
  if (e.s[0] !== 0n) throw new Error("LT eq");
  e = ec([3n, 5n]); evmBitwise(0x11, e);
  if (e.s[0] !== 1n) throw new Error("GT basic");
  e = ec([0n, M - 1n]); evmBitwise(0x12, e);
  if (e.s[0] !== 1n) throw new Error("SLT neg");
  e = ec([M - 1n, 0n]); evmBitwise(0x12, e);
  if (e.s[0] !== 0n) throw new Error("SLT pos");
  e = ec([M - 1n, 0n]); evmBitwise(0x13, e);
  if (e.s[0] !== 1n) throw new Error("SGT basic");
  e = ec([42n, 42n]); evmBitwise(0x14, e);
  if (e.s[0] !== 1n) throw new Error("EQ true");
  e = ec([43n, 42n]); evmBitwise(0x14, e);
  if (e.s[0] !== 0n) throw new Error("EQ false");
  e = ec([0n]); evmBitwise(0x15, e);
  if (e.s[0] !== 1n) throw new Error("ISZERO true");
  e = ec([1n]); evmBitwise(0x15, e);
  if (e.s[0] !== 0n) throw new Error("ISZERO false");
});

Deno.test("evmBitwise: AND/OR/XOR/NOT/BYTE/SHL/SHR/SAR", () => {
  let e: EC;
  e = ec([0x0fn, 0xffn]); evmBitwise(0x16, e);
  if (e.s[0] !== 0x0fn) throw new Error("AND");
  e = ec([0x0fn, 0xf0n]); evmBitwise(0x17, e);
  if (e.s[0] !== 0xffn) throw new Error("OR");
  e = ec([0x0fn, 0xffn]); evmBitwise(0x18, e);
  if (e.s[0] !== 0xf0n) throw new Error("XOR");
  e = ec([0n]); evmBitwise(0x19, e);
  if (e.s[0] !== M - 1n) throw new Error("NOT zero");
  e = ec([M - 1n]); evmBitwise(0x19, e);
  if (e.s[0] !== 0n) throw new Error("NOT max");
  e = ec([0xffn, 31n]); evmBitwise(0x1a, e);
  if (e.s[0] !== 0xffn) throw new Error("BYTE msb");
  e = ec([0xffn, 0n]); evmBitwise(0x1a, e);
  if (e.s[0] !== 0n) throw new Error("BYTE high");
  e = ec([0xffn, 32n]); evmBitwise(0x1a, e);
  if (e.s[0] !== 0n) throw new Error("BYTE oob");
  e = ec([7n, 1n]); evmBitwise(0x1b, e);
  if (e.s[0] !== 14n) throw new Error("SHL basic");
  e = ec([1n, 255n]); evmBitwise(0x1b, e);
  if (e.s[0] !== 2n ** 255n) throw new Error("SHL large");
  e = ec([1n, 256n]); evmBitwise(0x1b, e);
  if (e.s[0] !== 0n) throw new Error("SHL over");
  e = ec([14n, 1n]); evmBitwise(0x1c, e);
  if (e.s[0] !== 7n) throw new Error("SHR basic");
  e = ec([2n ** 255n, 255n]); evmBitwise(0x1c, e);
  if (e.s[0] !== 1n) throw new Error("SHR large");
  e = ec([4n, 1n]); evmBitwise(0x1d, e);
  if (e.s[0] !== 2n) throw new Error("SAR pos");
  e = ec([M - 16n, 4n]); evmBitwise(0x1d, e);
  if (e.s[0] !== M - 1n) throw new Error("SAR neg");
  e = ec([M - 1n, 256n]); evmBitwise(0x1d, e);
  if (e.s[0] !== M - 1n) throw new Error("SAR full");
});

Deno.test("evmBitwise: edge cases (underflow, OOG, overflow, unrecognized)", () => {
  let e: EC = { s: [], g: 100n, ok: true };
  evmBitwise(0x11, e);
  if (e.ok) throw new Error("underflow should fail");
  e = { s: [5n, 3n], g: 2n, ok: true };
  evmBitwise(0x10, e);
  if (e.ok) throw new Error("OOG should fail");
  e = { s: new Array(1025).fill(1n), g: 1000n, ok: true };
  evmBitwise(0x15, e);
  if (e.ok) throw new Error("stack overflow should fail");
  e = { s: [1n], g: 100n, ok: true };
  const handled = evmBitwise(0x20, e);
  if (handled) throw new Error("unknown opcode should return false");
  e = { s: [5n, 3n], g: 100n, ok: true };
  evmBitwise(0x11, e);
  if (e.s[0] !== 0n) throw new Error("GT false");
  e = { s: [0n, M - 1n], g: 100n, ok: true };
  evmBitwise(0x13, e);
  if (e.s[0] !== 0n) throw new Error("SGT false");
  e = { s: [1n, 256n], g: 100n, ok: true };
  evmBitwise(0x1c, e);
  if (e.s[0] !== 0n) throw new Error("SHR over");
  e = { s: [4n, 256n], g: 100n, ok: true };
  evmBitwise(0x1d, e);
  if (e.s[0] !== 0n) throw new Error("SAR over positive");
});
