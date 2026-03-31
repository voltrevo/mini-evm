// Tests for evmMemRW: MSTORE/MLOAD/MSTORE8/MSIZE spec values and gas
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(): EC { return { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) }; }
export class Test {
  static name = "[§evm-mstore-basic-k7l22s6][§evm-mload-basic-l8m33t7][§evm-mload-unaligned-m9n44u8][§evm-mstore8-basic-n0o55v9][§evm-msize-init-o1p66w0][§evm-msize-grow-p2q77x1][§evm-msize-grow2-q3r88y2][§evm-mem-expand-r4s99z3][§evm-gas-memory-h6rq4d2] evmMemRW spec values";
  run(f: F): void {
    // §evm-mstore-basic: MSTORE(0, 0x42) -> mem[31]=0x42, mem[0]=0
    const ec1 = mk();
    ec1.s.push(0x42n); ec1.s.push(0n); f(0x52, ec1);
    if (ec1.mem[31] !== 0x42) throw new Error("mstore byte");
    if (ec1.mem[0] !== 0) throw new Error("mstore msb");
    // §evm-mload-basic: after MSTORE(0,0xff), MLOAD(0) = 0xff
    const ec2 = mk();
    ec2.s.push(0xffn); ec2.s.push(0n); f(0x52, ec2);
    ec2.s.push(0n); f(0x51, ec2);
    if (ec2.s[0] !== 0xffn) throw new Error("mload basic");
    // §evm-mload-unaligned: after MSTORE(0,0xff), MLOAD(1) = 0xff00
    const ec3 = mk();
    ec3.s.push(0xffn); ec3.s.push(0n); f(0x52, ec3);
    ec3.s.push(1n); f(0x51, ec3);
    if (ec3.s[0] !== 0xff00n) throw new Error("mload unaligned: " + ec3.s[0]);
    // §evm-mstore8-basic: MSTORE8(0,0xab), MLOAD(0) = 0xab<<248
    const ec4 = mk();
    ec4.s.push(0xabn); ec4.s.push(0n); f(0x53, ec4);
    ec4.s.push(0n); f(0x51, ec4);
    if (ec4.s[0] !== (0xabn << 248n)) throw new Error("mstore8");
    // §evm-msize-init: MSIZE before any access = 0
    const ec5 = mk(); f(0x59, ec5);
    if (ec5.s[0] !== 0n) throw new Error("msize init");
    // §evm-msize-grow: MSTORE(0,x), MSIZE = 32
    const ec6 = mk();
    ec6.s.push(0x42n); ec6.s.push(0n); f(0x52, ec6); f(0x59, ec6);
    if (ec6.s[0] !== 32n) throw new Error("msize grow");
    // §evm-msize-grow2: MSTORE(32,x), MSIZE = 64
    const ec7 = mk();
    ec7.s.push(0x42n); ec7.s.push(0x20n); f(0x52, ec7); f(0x59, ec7);
    if (ec7.s[0] !== 64n) throw new Error("msize grow2");
    // §evm-mem-expand: MSTORE(33,1), MSIZE = 96 (3 words)
    const ec8 = mk();
    ec8.s.push(1n); ec8.s.push(33n); f(0x52, ec8); f(0x59, ec8);
    if (ec8.s[0] !== 96n) throw new Error("mem expand r4s99z3: " + ec8.s[0]);
    // §evm-gas-memory: MSTORE(0, x) base 3 + expand 3 = 6
    const ec9 = mk();
    ec9.s.push(0x42n); ec9.s.push(0n); const g0 = ec9.g; f(0x52, ec9);
    if (g0 - ec9.g !== 6n) throw new Error("gas mstore: " + (g0 - ec9.g));
    // MLOAD at same offset: 3 base, no new expansion
    ec9.s.push(0n); const g1 = ec9.g; f(0x51, ec9);
    if (g1 - ec9.g !== 3n) throw new Error("gas mload: " + (g1 - ec9.g));
  }
}
