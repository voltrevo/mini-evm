// Error/edge case tests for evmMemData: stack errors, OOG, out-of-bounds copy, unrecognized
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(gas = 1000000n): EC { return { s: [], g: gas, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) }; }
export class Test {
  static name = "evmMemData: stack underflow, overflow, OOG, out-of-bounds copy, unrecognized opcode";
  run(f: F): void {
    // Stack underflow: CALLDATALOAD with empty stack
    const ec1 = mk(); f(0x35, ec1);
    if (ec1.ok) throw new Error("cdload underflow");
    // Stack underflow: CALLDATACOPY needs 3 items
    const ec2 = mk(); ec2.s.push(0n); ec2.s.push(0n); f(0x37, ec2);
    if (ec2.ok) throw new Error("cdcopy underflow");
    // OOG: CALLDATALOAD base cost 3, gas=2
    const ec3 = mk(2n); ec3.s.push(0n); f(0x35, ec3);
    if (ec3.ok) throw new Error("cdload oog");
    // OOG via g() for KECCAK256 base 30, gas=20
    const ec4 = mk(20n); ec4.s.push(0n); ec4.s.push(0n); f(0x20, ec4);
    if (ec4.ok) throw new Error("keccak oog");
    // Stack overflow: 1024 items, CALLDATASIZE tries to push
    const ec5 = mk(); for (let i = 0; i < 1024; i++) ec5.s.push(0n);
    f(0x36, ec5); if (ec5.ok) throw new Error("cdsize overflow");
    // Memory expansion OOG: KECCAK256(0,1) with gas=30+6=36 but only 35
    const ec6 = mk(35n); ec6.mem = [0xff]; while(ec6.mem.length<32) ec6.mem.push(0);
    ec6.s.push(1n); ec6.s.push(0n); f(0x20, ec6);
    if (ec6.ok) throw new Error("keccak oog2");
    // Out-of-bounds CALLDATACOPY: copy 4 bytes from cd=[0xaa] -- bytes past end are 0
    const ec7: EC = { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array([0xaa]), code: new Uint8Array(0) };
    ec7.s.push(4n); ec7.s.push(0n); ec7.s.push(0n); f(0x37, ec7);
    if (ec7.mem[0] !== 0xaa) throw new Error("cdcopy bounds[0]");
    if (!ec7.mem.slice(1,4).every(b=>b===0)) throw new Error("cdcopy bounds zeros");
    // Out-of-bounds CODECOPY: copy 4 bytes from code=[0xbb] -- rest zero
    const ec8: EC = { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array([0xbb]) };
    ec8.s.push(4n); ec8.s.push(0n); ec8.s.push(0n); f(0x39, ec8);
    if (ec8.mem[0] !== 0xbb) throw new Error("codecopy bounds[0]");
    if (!ec8.mem.slice(1,4).every(b=>b===0)) throw new Error("codecopy bounds zeros");
    // Unrecognized opcode returns false, ok stays true
    const ec9 = mk(); const r = f(0x50, ec9);
    if (r) throw new Error("unknown returns false");
    if (!ec9.ok) throw new Error("unknown should not affect ok");
  }
}
