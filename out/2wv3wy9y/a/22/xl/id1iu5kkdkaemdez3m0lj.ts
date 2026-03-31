// Error/edge case tests for evmMemRW: stack underflow, overflow, OOG, unrecognized opcode
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(gas = 1000000n): EC { return { s: [], g: gas, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) }; }
export class Test {
  static name = "evmMemRW: stack underflow, overflow, OOG, unrecognized opcode";
  run(f: F): void {
    // Stack underflow: MLOAD with empty stack
    const ec1 = mk(); f(0x51, ec1);
    if (ec1.ok) throw new Error("underflow should fail");
    // Stack underflow: MSTORE with one item (needs 2)
    const ec2 = mk(); ec2.s.push(0n); f(0x52, ec2);
    if (ec2.ok) throw new Error("mstore 1-item underflow");
    // OOG: MSTORE with only 5 gas (needs 3 base + 3 expansion = 6)
    const ec3 = mk(5n); ec3.s.push(0x42n); ec3.s.push(0n); f(0x52, ec3);
    if (ec3.ok) throw new Error("oog mstore");
    // Memory expansion OOG: MLOAD at huge offset with only base gas available
    const ec4 = mk(3n); ec4.s.push(0n); f(0x51, ec4);
    if (ec4.ok) throw new Error("expansion oog");
    // Stack overflow: push 1024 items then MSIZE (pushes one more)
    const ec5 = mk();
    for (let i = 0; i < 1024; i++) ec5.s.push(0n);
    f(0x59, ec5); // MSIZE tries to push 1025th
    if (ec5.ok) throw new Error("stack overflow");
    // Unrecognized opcode: returns false, ok stays true
    const ec6 = mk(); const r = f(0x50, ec6); // POP is not in evmMemRW
    if (r) throw new Error("unknown opcode should return false");
    if (!ec6.ok) throw new Error("unknown opcode should not affect ok");
  }
}
