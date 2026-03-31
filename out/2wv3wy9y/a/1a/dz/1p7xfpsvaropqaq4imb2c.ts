// Unit test for evmStack: verify PUSH1, POP, DUP1, SWAP1 directly.
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
export class Test {
  static name = "evmStack: PUSH/POP/DUP/SWAP unit tests";
  run(evmStack: (op: number, ec: EC, pc: number, c: Uint8Array) => number | false): void {
    const mkEC = (): EC => ({ s: [], g: 1000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) });
    // PUSH1 0x42 at pc=0: reads code[0]=0x42, pushes 66n, returns pc=1
    const ec1 = mkEC();
    const np1 = evmStack(0x60, ec1, 0, new Uint8Array([0x42]));
    if (np1 !== 1) throw new Error(`push1 pc: ${np1}`);
    if (ec1.s[0] !== 66n) throw new Error(`push1 val: ${ec1.s[0]}`);
    if (ec1.g !== 997n) throw new Error(`push1 gas: ${ec1.g}`); // 1000-3=997
    // POP: removes top
    const ec2 = mkEC(); ec2.s = [5n, 7n];
    evmStack(0x50, ec2, 0, new Uint8Array(0));
    if (ec2.s.length !== 1 || ec2.s[0] !== 5n) throw new Error("pop");
    if (ec2.g !== 998n) throw new Error(`pop gas: ${ec2.g}`); // 1000-2=998
    // DUP1: duplicates top
    const ec3 = mkEC(); ec3.s = [3n];
    evmStack(0x80, ec3, 0, new Uint8Array(0));
    if (ec3.s.length !== 2 || ec3.s[1] !== 3n) throw new Error("dup1");
    // SWAP1: swaps top two
    const ec4 = mkEC(); ec4.s = [1n, 2n];
    evmStack(0x90, ec4, 0, new Uint8Array(0));
    if (ec4.s[0] !== 2n || ec4.s[1] !== 1n) throw new Error("swap1");
    // unrecognized opcode returns false
    const ec5 = mkEC();
    if (evmStack(0x01, ec5, 0, new Uint8Array(0)) !== false) throw new Error("unrecognized");
  }
}
