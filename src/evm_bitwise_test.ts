// Tests for EVM comparison and bitwise opcodes (evmBitwise).

import { type EC, evmBitwise } from "./evm_bitwise.ts";

const MOD_256 = 2n ** 256n;

function makeCtx(stack: bigint[], gas = 100n): EC {
  return { stack: [...stack], gas, ok: true };
}

Deno.test("evmBitwise: comparison opcodes (LT, GT, SLT, SGT, EQ, ISZERO)", () => {
  // LT: unsigned less-than. Stack [bottom, top]: pop a=top, b=bottom, push a < b.
  let ctx = makeCtx([5n, 3n]); evmBitwise(0x10, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("LT: 3 < 5 = true");

  ctx = makeCtx([3n, 5n]); evmBitwise(0x10, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("LT: 5 < 3 = false");

  ctx = makeCtx([5n, 5n]); evmBitwise(0x10, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("LT: 5 < 5 = false (not strict)");

  // GT: unsigned greater-than
  ctx = makeCtx([3n, 5n]); evmBitwise(0x11, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("GT: 5 > 3 = true");

  // SLT: signed less-than. M-1 is -1 in two's complement.
  ctx = makeCtx([0n, MOD_256 - 1n]); evmBitwise(0x12, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("SLT: -1 < 0 = true");

  ctx = makeCtx([MOD_256 - 1n, 0n]); evmBitwise(0x12, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("SLT: 0 < -1 = false");

  // SGT: signed greater-than
  ctx = makeCtx([MOD_256 - 1n, 0n]); evmBitwise(0x13, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("SGT: 0 > -1 = true");

  // EQ
  ctx = makeCtx([42n, 42n]); evmBitwise(0x14, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("EQ: 42 == 42");

  ctx = makeCtx([43n, 42n]); evmBitwise(0x14, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("EQ: 42 != 43");

  // ISZERO
  ctx = makeCtx([0n]); evmBitwise(0x15, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("ISZERO: 0 is zero");

  ctx = makeCtx([1n]); evmBitwise(0x15, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("ISZERO: 1 is not zero");
});

Deno.test("evmBitwise: bitwise ops (AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR)", () => {
  let ctx: EC;

  // AND/OR/XOR
  ctx = makeCtx([0x0fn, 0xffn]); evmBitwise(0x16, ctx);
  if (ctx.stack[0] !== 0x0fn) throw new Error("AND: 0xff & 0x0f = 0x0f");

  ctx = makeCtx([0x0fn, 0xf0n]); evmBitwise(0x17, ctx);
  if (ctx.stack[0] !== 0xffn) throw new Error("OR: 0xf0 | 0x0f = 0xff");

  ctx = makeCtx([0x0fn, 0xffn]); evmBitwise(0x18, ctx);
  if (ctx.stack[0] !== 0xf0n) throw new Error("XOR: 0xff ^ 0x0f = 0xf0");

  // NOT: bitwise complement as uint256
  ctx = makeCtx([0n]); evmBitwise(0x19, ctx);
  if (ctx.stack[0] !== MOD_256 - 1n) throw new Error("NOT(0) = 2^256 - 1");

  ctx = makeCtx([MOD_256 - 1n]); evmBitwise(0x19, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("NOT(max) = 0");

  // BYTE: extract byte at big-endian position. Byte 31 = least significant.
  ctx = makeCtx([0xffn, 31n]); evmBitwise(0x1a, ctx);
  if (ctx.stack[0] !== 0xffn) throw new Error("BYTE(31, 0xff) = 0xff");

  ctx = makeCtx([0xffn, 0n]); evmBitwise(0x1a, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("BYTE(0, 0xff) = 0 (MSB is zero)");

  ctx = makeCtx([0xffn, 32n]); evmBitwise(0x1a, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("BYTE(32, x) = 0 (out of bounds)");

  // SHL: shift left, truncated to 256 bits
  ctx = makeCtx([7n, 1n]); evmBitwise(0x1b, ctx);
  if (ctx.stack[0] !== 14n) throw new Error("SHL(1, 7) = 14");

  ctx = makeCtx([1n, 255n]); evmBitwise(0x1b, ctx);
  if (ctx.stack[0] !== 2n ** 255n) throw new Error("SHL(255, 1) = 2^255");

  ctx = makeCtx([1n, 256n]); evmBitwise(0x1b, ctx);
  if (ctx.stack[0] !== 0n) throw new Error("SHL(256, 1) = 0 (shifted out)");

  // SHR: logical shift right (zero-fill)
  ctx = makeCtx([14n, 1n]); evmBitwise(0x1c, ctx);
  if (ctx.stack[0] !== 7n) throw new Error("SHR(1, 14) = 7");

  ctx = makeCtx([2n ** 255n, 255n]); evmBitwise(0x1c, ctx);
  if (ctx.stack[0] !== 1n) throw new Error("SHR(255, 2^255) = 1");

  // SAR: arithmetic shift right (sign-extending for negative values)
  ctx = makeCtx([4n, 1n]); evmBitwise(0x1d, ctx);
  if (ctx.stack[0] !== 2n) throw new Error("SAR(1, 4) = 2 (positive)");

  ctx = makeCtx([MOD_256 - 16n, 4n]); evmBitwise(0x1d, ctx);
  if (ctx.stack[0] !== MOD_256 - 1n) throw new Error("SAR(4, -16) = -1");

  ctx = makeCtx([MOD_256 - 1n, 256n]); evmBitwise(0x1d, ctx);
  if (ctx.stack[0] !== MOD_256 - 1n) throw new Error("SAR(256, -1) = -1 (full shift)");
});

Deno.test("evmBitwise: edge cases (underflow, OOG, overflow, unrecognized)", () => {
  // Stack underflow: GT with empty stack
  const ctxUnderflow: EC = { stack: [], gas: 100n, ok: true };
  evmBitwise(0x11, ctxUnderflow);
  if (ctxUnderflow.ok) throw new Error("underflow should fail");

  // OOG: LT costs 3 gas, only 2 available
  const ctxOog: EC = { stack: [5n, 3n], gas: 2n, ok: true };
  evmBitwise(0x10, ctxOog);
  if (ctxOog.ok) throw new Error("OOG should fail");

  // Stack overflow: ISZERO pops 1 then pushes 1; 1025 items → pop leaves 1024 → push fails
  const ctxOverflow: EC = { stack: new Array(1025).fill(1n), gas: 1000n, ok: true };
  evmBitwise(0x15, ctxOverflow);
  if (ctxOverflow.ok) throw new Error("stack overflow should fail");

  // Unrecognized opcode returns false, doesn't modify ctx
  const ctxUnknown: EC = { stack: [1n], gas: 100n, ok: true };
  if (evmBitwise(0x20, ctxUnknown)) throw new Error("unknown opcode should return false");

  // GT false branch: a < b → 0
  const ctxGtFalse: EC = { stack: [5n, 3n], gas: 100n, ok: true };
  evmBitwise(0x11, ctxGtFalse);
  if (ctxGtFalse.stack[0] !== 0n) throw new Error("GT: 3 > 5 = false");

  // SGT false branch: -1 > 0 = false
  const ctxSgtFalse: EC = { stack: [0n, MOD_256 - 1n], gas: 100n, ok: true };
  evmBitwise(0x13, ctxSgtFalse);
  if (ctxSgtFalse.stack[0] !== 0n) throw new Error("SGT: -1 > 0 = false");

  // SHR/SAR with shift >= 256
  const ctxShrOver: EC = { stack: [1n, 256n], gas: 100n, ok: true };
  evmBitwise(0x1c, ctxShrOver);
  if (ctxShrOver.stack[0] !== 0n) throw new Error("SHR(256, 1) = 0");

  const ctxSarOver: EC = { stack: [4n, 256n], gas: 100n, ok: true };
  evmBitwise(0x1d, ctxSarOver);
  if (ctxSarOver.stack[0] !== 0n) throw new Error("SAR(256, +4) = 0");
});
