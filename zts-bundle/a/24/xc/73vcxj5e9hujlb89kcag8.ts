// Tests for evmMemData: memory expansion OOG inside expand() helper
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
export class Test {
  static name = "evmMemData: memory expansion OOG (base cost passes, expansion fails)";
  run(f: F): void {
    // KECCAK256(0,1): base 30+6=36 gas, expansion 0->1 word costs 3. gas=36 passes base, fails expand
    const ec1: EC = { s: [], g: 36n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) };
    ec1.s.push(1n); ec1.s.push(0n); f(0x20, ec1);
    if (ec1.ok) throw new Error("keccak expand oog should fail");
    // CALLDATACOPY(0,0,1): base+copy = 3+3=6 gas, expansion 0->1 word costs 3. gas=6
    const ec2: EC = { s: [], g: 6n, ok: true, mem: [], cd: new Uint8Array([0xff]), code: new Uint8Array(0) };
    ec2.s.push(1n); ec2.s.push(0n); ec2.s.push(0n); f(0x37, ec2);
    if (ec2.ok) throw new Error("calldatacopy expand oog should fail");
    // CODECOPY(0,0,1): same gas pattern
    const ec3: EC = { s: [], g: 6n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array([0xbb]) };
    ec3.s.push(1n); ec3.s.push(0n); ec3.s.push(0n); f(0x39, ec3);
    if (ec3.ok) throw new Error("codecopy expand oog should fail");
  }
}
