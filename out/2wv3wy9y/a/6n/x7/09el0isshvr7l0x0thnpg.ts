// Tests for evmMemData KECCAK256 opcode using spec vectors
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(): EC { return { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) }; }
export class Test {
  static name = "[§evm-keccak-empty-k3l88s2][§evm-keccak-ff-l4m99t3][§evm-keccak-word-m5n00u4] evmMemData KECCAK256 spec vectors";
  run(f: F): void {
    // §evm-keccak-empty: KECCAK256(0, 0) = 0xc5d246...
    const ec1 = mk();
    ec1.s.push(0n); ec1.s.push(0n); // size=0 below, offset=0 on top
    f(0x20, ec1);
    const emptyHash = 0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470n;
    if (ec1.s[0] !== emptyHash) throw new Error("keccak empty: 0x" + ec1.s[0].toString(16).slice(0, 16));
    // §evm-keccak-ff: MSTORE8(0, 0xff) then KECCAK256(0, 1)
    // Need a mock that handles both MSTORE8 (0x53) and KECCAK256 (0x20)
    // We'll call evmMemRW-style: manually set mem[0] = 0xff
    const ec2 = mk(); ec2.mem = [0xff];
    while (ec2.mem.length < 32) ec2.mem.push(0);
    ec2.s.push(1n); // size
    ec2.s.push(0n); // offset (top)
    f(0x20, ec2);
    const ffHash = 0x8b1a944cf13a9a1c08facb2c9e98623ef3254d2ddb48113885c3e8e97fec8db9n;
    if (ec2.s[0] !== ffHash) throw new Error("keccak ff: 0x" + ec2.s[0].toString(16).slice(0, 16));
    // §evm-keccak-word: MSTORE(0, 1) -> 32 bytes with last byte=1, KECCAK256(0, 32)
    const ec3 = mk();
    for (let i = 0; i < 31; i++) ec3.mem.push(0);
    ec3.mem.push(1); // mem[31]=1, big-endian uint256(1)
    while (ec3.mem.length < 32) ec3.mem.push(0);
    ec3.s.push(32n); // size
    ec3.s.push(0n);  // offset (top)
    f(0x20, ec3);
    const wordHash = 0xb10e2d527612073b26eecdfd717e6a320cf44b4afac2b0732d9fcbe2b7fa0cf6n;
    if (ec3.s[0] !== wordHash) throw new Error("keccak word: 0x" + ec3.s[0].toString(16).slice(0, 16));
    // Gas for KECCAK256(0,1): 30 + 6*1 = 36
    const ec4 = mk(); ec4.mem = [0xff]; while (ec4.mem.length < 32) ec4.mem.push(0);
    ec4.s.push(1n); ec4.s.push(0n); const g0 = ec4.g; f(0x20, ec4);
    if (g0 - ec4.g !== 36n) throw new Error("keccak gas: " + (g0 - ec4.g));
  }
}
