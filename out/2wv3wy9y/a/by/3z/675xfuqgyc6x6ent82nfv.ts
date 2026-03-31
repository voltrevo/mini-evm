// Tests for all comparison/bitwise opcodes with spec-defined values.
import { type EC } from "../../2c/o2/9d2hn7bitv935we51jbuf.ts";

function ec(stack: bigint[], gas = 100n): EC {
  return { s: [...stack], g: gas, ok: true };
}

export class Test {
  static name = "[§evm-lt-true-a1cv5i9][§evm-lt-false-b2dw6j0][§evm-lt-eq-c3ex7k1][§evm-gt-basic-d4fy8l2][§evm-slt-neg-e5gz9m3][§evm-slt-pos-f6h00n4][§evm-sgt-basic-g7i11o5][§evm-eq-true-h8j22p6][§evm-eq-false-i9k33q7][§evm-iszero-true-j0l44r8][§evm-iszero-false-k1m55s9] comparison opcodes";
  run(evmBitwise: (op: number, ec: EC) => boolean): void {
    const M = 2n ** 256n;
    // LT
    let e = ec([5n, 3n]); evmBitwise(0x10, e);
    if (e.s[0] !== 1n) throw new Error("LT true");
    e = ec([3n, 5n]); evmBitwise(0x10, e);
    if (e.s[0] !== 0n) throw new Error("LT false");
    e = ec([5n, 5n]); evmBitwise(0x10, e);
    if (e.s[0] !== 0n) throw new Error("LT eq");
    // GT
    e = ec([3n, 5n]); evmBitwise(0x11, e);
    if (e.s[0] !== 1n) throw new Error("GT basic");
    // SLT: -1 < 0 = true
    e = ec([0n, M-1n]); evmBitwise(0x12, e);
    if (e.s[0] !== 1n) throw new Error("SLT neg");
    // SLT: 0 < -1 = false
    e = ec([M-1n, 0n]); evmBitwise(0x12, e);
    if (e.s[0] !== 0n) throw new Error("SLT pos");
    // SGT: 0 > -1 = true
    e = ec([M-1n, 0n]); evmBitwise(0x13, e);
    if (e.s[0] !== 1n) throw new Error("SGT basic");
    // EQ
    e = ec([42n, 42n]); evmBitwise(0x14, e);
    if (e.s[0] !== 1n) throw new Error("EQ true");
    e = ec([43n, 42n]); evmBitwise(0x14, e);
    if (e.s[0] !== 0n) throw new Error("EQ false");
    // ISZERO
    e = ec([0n]); evmBitwise(0x15, e);
    if (e.s[0] !== 1n) throw new Error("ISZERO true");
    e = ec([1n]); evmBitwise(0x15, e);
    if (e.s[0] !== 0n) throw new Error("ISZERO false");
  }
}
