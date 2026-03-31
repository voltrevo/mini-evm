// EVM stack opcodes: POP (0x50), PUSH1-32 (0x60-0x7f), DUP1-16 (0x80-0x8f),
// SWAP1-16 (0x90-0x9f). Takes current PC and bytecode; returns new PC, or
// false if opcode not in this group. Gas: PUSH/DUP/SWAP=3, POP=2.
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
export function evmStack(
  op: number,
  ec: EC,
  pc: number,
  c: Uint8Array,
): number | false {
  const push = (v: bigint) => {
    ec.s.length >= 1024 ? ec.ok = false : ec.s.push(v);
  };
  const g = (n: bigint) => {
    if ((ec.g -= n) < 0n) ec.ok = false;
  };
  if (op >= 0x60 && op <= 0x7f) {
    const n = op - 0x5f;
    g(3n);
    let v = 0n;
    for (let i = 0; i < n; i++) {
      v = v * 256n + BigInt(pc < c.length ? c[pc++] : (pc++, 0));
    }
    push(v);
    return pc;
  }
  if (op >= 0x80 && op <= 0x8f) {
    const n = op - 0x7f;
    g(3n);
    ec.s.length < n ? ec.ok = false : push(ec.s[ec.s.length - n]);
    return pc;
  }
  if (op >= 0x90 && op <= 0x9f) {
    const n = op - 0x8f;
    g(3n);
    if (ec.s.length <= n) {
      ec.ok = false;
      return pc;
    }
    const i = ec.s.length - 1, t = ec.s[i];
    ec.s[i] = ec.s[i - n];
    ec.s[i - n] = t;
    return pc;
  }
  if (op === 0x50) {
    g(2n);
    if (ec.s.length) ec.s.pop();
    else ec.ok = false;
    return pc;
  }
  return false;
}
