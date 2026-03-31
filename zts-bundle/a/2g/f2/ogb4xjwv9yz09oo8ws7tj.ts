// Tests evmStack edge cases: OOG, underflow, overflow, PUSH padding.
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
export class Test {
  static name = "evmStack: OOG, underflow, overflow, PUSH padding edge cases";
  run(evmStack: (op: number, ec: EC, pc: number, c: Uint8Array) => number | false): void {
    const mkEC = (gas?: bigint): EC => ({ s: [], g: gas ?? 1000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) });
    // OOG: not enough gas for PUSH1
    const ec1 = mkEC(2n); // PUSH1 costs 3
    evmStack(0x60, ec1, 0, new Uint8Array([0x01]));
    if (ec1.ok) throw new Error("oog should fail");
    // PUSH with pc past end: reads 0
    const ec2 = mkEC();
    evmStack(0x60, ec2, 0, new Uint8Array(0)); // pc=0, code empty, reads 0
    if (ec2.s[0] !== 0n) throw new Error(`push-pad: ${ec2.s[0]}`);
    // DUP1 underflow: stack empty
    const ec3 = mkEC();
    evmStack(0x80, ec3, 0, new Uint8Array(0));
    if (ec3.ok) throw new Error("dup1 underflow");
    // SWAP1 underflow: only 1 item (need 2)
    const ec4 = mkEC(); ec4.s = [5n];
    evmStack(0x90, ec4, 0, new Uint8Array(0));
    if (ec4.ok) throw new Error("swap1 underflow");
    // Stack overflow: push 1024th item is fine, 1025th fails
    const ec5 = mkEC(100000n);
    for (let i = 0; i < 1024; i++) ec5.s.push(0n);
    evmStack(0x60, ec5, 0, new Uint8Array([0x01])); // 1025th push
    if (ec5.ok) throw new Error("stack overflow");
    // POP on empty: fails
    const ec6 = mkEC();
    evmStack(0x50, ec6, 0, new Uint8Array(0));
    if (ec6.ok) throw new Error("pop empty");
  }
}
