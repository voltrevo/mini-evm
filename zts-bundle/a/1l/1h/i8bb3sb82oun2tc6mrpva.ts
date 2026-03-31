// Tests for evmMemData calldata opcodes: CALLDATASIZE, CALLDATALOAD, CALLDATACOPY
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(cd: Uint8Array): EC { return { s: [], g: 1000000n, ok: true, mem: [], cd, code: new Uint8Array(0) }; }
export class Test {
  static name = "[§evm-cdsize-empty-d6e11l5][§evm-cdsize-data-e7f22m6][§evm-cdload-basic-f8g33n7][§evm-cdload-pad-g9h44o8][§evm-cdload-offset-h0i55p9][§evm-cdload-selector-i1j66q0][§evm-cdcopy-basic-j2k77r1] evmMemData calldata spec";
  run(f: F): void {
    // §evm-cdsize-empty
    const ec1 = mk(new Uint8Array(0)); f(0x36, ec1);
    if (ec1.s[0] !== 0n) throw new Error("cdsize empty");
    // §evm-cdsize-data: 36 bytes
    const ec2 = mk(new Uint8Array(36)); f(0x36, ec2);
    if (ec2.s[0] !== 36n) throw new Error("cdsize data");
    // §evm-cdload-basic: 32-byte cd with 0x42 in last byte
    const cd1 = new Uint8Array(32); cd1[31] = 0x42;
    const ec3 = mk(cd1); ec3.s.push(0n); f(0x35, ec3);
    if (ec3.s[0] !== 0x42n) throw new Error("cdload basic");
    // §evm-cdload-pad: 2-byte 0xaabb, CALLDATALOAD(0) = 0xaabb<<240
    const ec4 = mk(new Uint8Array([0xaa, 0xbb]));
    ec4.s.push(0n); f(0x35, ec4);
    if (ec4.s[0] !== (0xaabbn << 240n)) throw new Error("cdload pad: 0x" + ec4.s[0].toString(16).slice(0,8));
    // §evm-cdload-offset: 64-byte cd, first 32 zero, cd[63]=1; CALLDATALOAD(32) = 1
    const cd2 = new Uint8Array(64); cd2[63] = 0x01;
    const ec5 = mk(cd2); ec5.s.push(0x20n); f(0x35, ec5);
    if (ec5.s[0] !== 1n) throw new Error("cdload offset: " + ec5.s[0]);
    // §evm-cdload-selector: 0xa9059cbb+32 zeros (36 bytes), CALLDATALOAD(0) top 4 bytes = 0xa9059cbb
    const cd3 = new Uint8Array(36); cd3[0]=0xa9; cd3[1]=0x05; cd3[2]=0x9c; cd3[3]=0xbb;
    const ec6 = mk(cd3); ec6.s.push(0n); f(0x35, ec6);
    if ((ec6.s[0] >> 224n) !== 0xa9059cbbn) throw new Error("cdload selector");
    // §evm-cdcopy-basic: 0xdeadbeef (4 bytes), CALLDATACOPY(dst=0,off=0,sz=4)
    const ec7 = mk(new Uint8Array([0xde,0xad,0xbe,0xef]));
    ec7.s.push(4n); ec7.s.push(0n); ec7.s.push(0n); f(0x37, ec7);
    const top4 = ec7.mem.slice(0,4).reduce((a,b)=>a*256+b,0);
    if (top4 !== 0xdeadbeef) throw new Error("cdcopy val: 0x"+top4.toString(16));
    if (!ec7.mem.slice(4,32).every(b=>b===0)) throw new Error("cdcopy zeros");
  }
}
