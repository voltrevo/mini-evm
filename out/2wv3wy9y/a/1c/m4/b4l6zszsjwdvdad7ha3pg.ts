// Edge cases: stack underflow, stack overflow, OOG, unrecognized opcode, false branches.
import { type EC } from "../../2c/o2/9d2hn7bitv935we51jbuf.ts";

export class Test {
  static name = "evmBitwise: edge cases (underflow, OOG, overflow, false branches, unrecognized)";
  run(evmBitwise: (op: number, ec: EC) => boolean): void {
    const M = 2n ** 256n;

    // Stack underflow: GT with empty stack
    let e: EC = { s: [], g: 100n, ok: true };
    evmBitwise(0x11, e);
    if (e.ok) throw new Error("underflow should fail");

    // OOG: LT with insufficient gas
    e = { s: [5n, 3n], g: 2n, ok: true };
    evmBitwise(0x10, e);
    if (e.ok) throw new Error("OOG should fail");

    // Stack overflow: ISZERO pops 1 then pushes 1; starting at 1025 elements
    // leaves 1024 before the push check, triggering the >= 1024 guard.
    e = { s: new Array(1025).fill(1n), g: 1000n, ok: true };
    evmBitwise(0x15, e);
    if (e.ok) throw new Error("stack overflow should fail");

    // Unrecognized opcode returns false
    e = { s: [1n], g: 100n, ok: true };
    const handled = evmBitwise(0x20, e);
    if (handled) throw new Error("unknown opcode should return false");

    // GT false branch: a < b -> 0
    e = { s: [5n, 3n], g: 100n, ok: true };
    evmBitwise(0x11, e); // GT: a=3 (pop), b=5 (pop) -> 3>5 = 0
    if (e.s[0] !== 0n) throw new Error("GT false");

    // SGT false branch: a=0, b=M-1 (-1) -> ts(0) > ts(M-1) = 0 > -1 = true, wait...
    // Let's do: a=M-1 (-1), b=0 -> ts(-1) > ts(0) = -1 > 0 = false
    e = { s: [0n, M-1n], g: 100n, ok: true };
    evmBitwise(0x13, e); // SGT: a=M-1 (pop), b=0 (pop) -> ts(-1) > ts(0) = false
    if (e.s[0] !== 0n) throw new Error("SGT false");

    // SHR(256, 1) = 0 (shift >= 256)
    e = { s: [1n, 256n], g: 100n, ok: true };
    evmBitwise(0x1c, e);
    if (e.s[0] !== 0n) throw new Error("SHR over");

    // SAR(256, positive) = 0 (shift >= 256, not negative)
    e = { s: [4n, 256n], g: 100n, ok: true };
    evmBitwise(0x1d, e);
    if (e.s[0] !== 0n) throw new Error("SAR over positive");
  }
}
