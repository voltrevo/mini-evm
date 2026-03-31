// Tests for evmMemData code opcodes: CODESIZE, CODECOPY
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
type F = (op: number, ec: EC) => boolean;
function mk(code: Uint8Array): EC { return { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array(0), code }; }
export class Test {
  static name = "[§evm-codesize-basic-n6o11v5][§evm-codecopy-self-o7p22w6][§evm-codecopy-partial-p8q33x7] evmMemData code spec";
  run(f: F): void {
    // §evm-codesize-basic: bytecode 600038 (3 bytes), push 0x00, CODESIZE -> stack=[0x00, 3]
    const code1 = new Uint8Array([0x60, 0x00, 0x38]);
    const ec1 = mk(code1); ec1.s.push(0n); f(0x38, ec1);
    if (ec1.s[ec1.s.length - 1] !== 3n) throw new Error("codesize: " + ec1.s[ec1.s.length - 1]);
    // §evm-codecopy-self: 12-byte bytecode, CODECOPY(dst=0, off=0, sz=12)
    const code2 = new Uint8Array([0x60,0x0c,0x60,0x00,0x60,0x00,0x39,0x60,0x00,0x60,0x0c,0xf3]);
    const ec2 = mk(code2);
    ec2.s.push(12n); ec2.s.push(0n); ec2.s.push(0n); f(0x39, ec2);
    if (ec2.mem.length < 12) throw new Error("codecopy mem size");
    for (let i = 0; i < 12; i++) if (ec2.mem[i] !== code2[i]) throw new Error("codecopy self at " + i);
    // §evm-codecopy-partial: copy 2 bytes from code offset 2
    // code3 first 4 bytes are [0x60,0x02,0x60,0x02,...], bytes at offset 2 are [0x60,0x02]
    const code3 = new Uint8Array([0x60,0x02,0x60,0x02,0x60,0x00,0x39,0x60,0x00,0x60,0x20,0xf3]);
    const ec3 = mk(code3);
    ec3.s.push(2n); ec3.s.push(2n); ec3.s.push(0n); f(0x39, ec3); // CODECOPY(dst=0, off=2, sz=2)
    if (ec3.mem[0] !== 0x60) throw new Error("codecopy partial[0]: 0x" + ec3.mem[0].toString(16));
    if (ec3.mem[1] !== 0x02) throw new Error("codecopy partial[1]: 0x" + ec3.mem[1].toString(16));
    if (!ec3.mem.slice(2, 32).every(b => b === 0)) throw new Error("codecopy partial zeros");
  }
}
