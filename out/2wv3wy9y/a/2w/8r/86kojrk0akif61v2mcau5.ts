// Tests for evmMemRW: OOG within g() helper (gas < base cost)
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(gas: bigint): EC { return { s: [], g: gas, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) }; }
export class Test {
  static name = "evmMemRW: OOG in base gas deduction (gas < 3)";
  run(f: F): void {
    // MSTORE base cost is 3; with only 2 gas, g(3n) itself causes OOG
    const ec1 = mk(2n); ec1.s.push(0x42n); ec1.s.push(0n); f(0x52, ec1);
    if (ec1.ok) throw new Error("mstore oog base gas");
    // MLOAD with 2 gas
    const ec2 = mk(2n); ec2.s.push(0n); f(0x51, ec2);
    if (ec2.ok) throw new Error("mload oog base gas");
    // MSTORE8 with 2 gas
    const ec3 = mk(2n); ec3.s.push(0xffn); ec3.s.push(0n); f(0x53, ec3);
    if (ec3.ok) throw new Error("mstore8 oog base gas");
    // MSIZE with 1 gas (costs 2)
    const ec4 = mk(1n); f(0x59, ec4);
    if (ec4.ok) throw new Error("msize oog");
  }
}
