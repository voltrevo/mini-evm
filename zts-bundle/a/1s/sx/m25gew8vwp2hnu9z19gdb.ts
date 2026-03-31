// Tests for AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR bitwise opcodes.
import { type EC } from "../../2c/o2/9d2hn7bitv935we51jbuf.ts";

function ec(stack: bigint[], gas = 100n): EC {
  return { s: [...stack], g: gas, ok: true };
}

export class Test {
  static name = "[§evm-and-basic-l2n66t0][§evm-or-basic-m3o77u1][§evm-xor-basic-n4p88v2][§evm-not-zero-o5q99w3][§evm-not-max-p6r00x4][§evm-byte-msb-q7s11y5][§evm-byte-high-r8t22z6][§evm-byte-oob-s9u33a7][§evm-shl-basic-t0v44b8][§evm-shl-large-u1w55c9][§evm-shl-over-v2x66d0][§evm-shr-basic-w3y77e1][§evm-shr-large-x4z88f2][§evm-sar-pos-y5a99g3][§evm-sar-neg-z6b00h4][§evm-sar-full-a7c11i5] bitwise opcodes";
  run(evmBitwise: (op: number, ec: EC) => boolean): void {
    const M = 2n ** 256n;
    let e: EC;
    // AND: 0xff & 0x0f = 0x0f
    e = ec([0x0fn, 0xffn]); evmBitwise(0x16, e);
    if (e.s[0] !== 0x0fn) throw new Error("AND");
    // OR: 0xf0 | 0x0f = 0xff
    e = ec([0x0fn, 0xf0n]); evmBitwise(0x17, e);
    if (e.s[0] !== 0xffn) throw new Error("OR");
    // XOR: 0xff ^ 0x0f = 0xf0
    e = ec([0x0fn, 0xffn]); evmBitwise(0x18, e);
    if (e.s[0] !== 0xf0n) throw new Error("XOR");
    // NOT: NOT(0) = M-1
    e = ec([0n]); evmBitwise(0x19, e);
    if (e.s[0] !== M-1n) throw new Error("NOT zero");
    // NOT: NOT(M-1) = 0
    e = ec([M-1n]); evmBitwise(0x19, e);
    if (e.s[0] !== 0n) throw new Error("NOT max");
    // BYTE(31, 0xff) = 0xff (least significant byte)
    e = ec([0xffn, 31n]); evmBitwise(0x1a, e);
    if (e.s[0] !== 0xffn) throw new Error("BYTE msb");
    // BYTE(0, 0xff) = 0 (most significant byte of uint256 with only low 0xff set)
    e = ec([0xffn, 0n]); evmBitwise(0x1a, e);
    if (e.s[0] !== 0n) throw new Error("BYTE high");
    // BYTE(32, 0xff) = 0 (out of bounds)
    e = ec([0xffn, 32n]); evmBitwise(0x1a, e);
    if (e.s[0] !== 0n) throw new Error("BYTE oob");
    // SHL(1, 7) = 14
    e = ec([7n, 1n]); evmBitwise(0x1b, e);
    if (e.s[0] !== 14n) throw new Error("SHL basic");
    // SHL(255, 1) = 2^255
    e = ec([1n, 255n]); evmBitwise(0x1b, e);
    if (e.s[0] !== 2n**255n) throw new Error("SHL large");
    // SHL(256, 1) = 0
    e = ec([1n, 256n]); evmBitwise(0x1b, e);
    if (e.s[0] !== 0n) throw new Error("SHL over");
    // SHR(1, 14) = 7
    e = ec([14n, 1n]); evmBitwise(0x1c, e);
    if (e.s[0] !== 7n) throw new Error("SHR basic");
    // SHR(255, 2^255) = 1
    e = ec([2n**255n, 255n]); evmBitwise(0x1c, e);
    if (e.s[0] !== 1n) throw new Error("SHR large");
    // SAR(1, 4) = 2 (positive)
    e = ec([4n, 1n]); evmBitwise(0x1d, e);
    if (e.s[0] !== 2n) throw new Error("SAR pos");
    // SAR(4, -16) = -1 = M-1
    e = ec([M-16n, 4n]); evmBitwise(0x1d, e);
    if (e.s[0] !== M-1n) throw new Error("SAR neg");
    // SAR(256, -1) = -1 = M-1
    e = ec([M-1n, 256n]); evmBitwise(0x1d, e);
    if (e.s[0] !== M-1n) throw new Error("SAR full");
  }
}
