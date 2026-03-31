// Tests arithmetic opcodes via evmExecute: ADD, SUB, MUL, DIV, MOD, SDIV, SMOD.
// Stack notation [a, b]: a=top. Tests via push-op-store-return pattern.
export class Test {
  static name = "[§evm-add-basic-p3kf7n2][§evm-add-wrap-j8mt4r6][§evm-sub-basic-q4ng8s3][§evm-sub-wrap-k9pu5w7][§evm-mul-basic-r5oh9t4][§evm-mul-large-m2qv6x8][§evm-div-basic-s6pi0u5][§evm-div-zero-n3rw7y9][§evm-mod-basic-v9sl3x8][§evm-mod-zero-o4tw8z0][§evm-sdiv-basic-t7qj1v6][§evm-sdiv-minmax-u8rk2w7][§evm-smod-neg-w0tm4y9] evmArith basic+signed";
  run(evmExecute: (o: { code: Uint8Array; calldata?: Uint8Array; gas?: bigint }) => { success: boolean; returnData: Uint8Array; gasUsed: bigint }): void {
    const M = 2n ** 256n;
    const sr = [0x60,0x00,0x52,0x60,0x20,0x60,0x00,0xf3]; // MSTORE0 RETURN32
    const p1 = (v: number) => [0x60, v]; // PUSH1
    const p32 = (v: bigint) => { // PUSH32
      const b = [0x7f]; for (let i=31;i>=0;i--) b.push(Number((v >> BigInt(i*8)) & 0xffn)); return b;
    };
    const run = (code: number[]): bigint => {
      const r = evmExecute({ code: new Uint8Array(code) });
      if (!r.success) throw new Error("unexpected failure");
      let v = 0n; for (const b of r.returnData) v = v*256n + BigInt(b); return v;
    };
    // add-basic: [3,5]->8. Push 5 (bottom), Push 3 (top), ADD
    if (run([...p1(5),...p1(3),0x01,...sr]) !== 8n) throw new Error("add-basic");
    // add-wrap: [2^256-1,1]->0
    if (run([...p1(1),...p32(M-1n),0x01,...sr]) !== 0n) throw new Error("add-wrap");
    // sub-basic: [10,3]->7. Push 3, push 10, SUB (a=10, b=3, 10-3=7)
    if (run([...p1(3),...p1(10),0x03,...sr]) !== 7n) throw new Error("sub-basic");
    // sub-wrap: [0,1]->2^256-1. Push 1, push 0, SUB (0-1 wraps)
    if (run([...p1(1),...p1(0),0x03,...sr]) !== M-1n) throw new Error("sub-wrap");
    // mul-basic: [7,6]->42. Push 6, push 7
    if (run([...p1(6),...p1(7),0x02,...sr]) !== 42n) throw new Error("mul-basic");
    // mul-large: [2^128,2^128]->0
    if (run([...p32(2n**128n),...p32(2n**128n),0x02,...sr]) !== 0n) throw new Error("mul-large");
    // div-basic: [10,3]->3. Push 3, push 10, DIV (10/3=3)
    if (run([...p1(3),...p1(10),0x04,...sr]) !== 3n) throw new Error("div-basic");
    // div-zero: [10,0]->0
    if (run([...p1(0),...p1(10),0x04,...sr]) !== 0n) throw new Error("div-zero");
    // mod-basic: [10,3]->1
    if (run([...p1(3),...p1(10),0x06,...sr]) !== 1n) throw new Error("mod-basic");
    // mod-zero: [10,0]->0
    if (run([...p1(0),...p1(10),0x06,...sr]) !== 0n) throw new Error("mod-zero");
    // sdiv-basic: [-10, 3]->-3. Push 3, push 2^256-10, SDIV
    if (run([...p1(3),...p32(M-10n),0x05,...sr]) !== M-3n) throw new Error("sdiv-basic");
    // sdiv-minmax: [-2^255, -1]->-2^255
    if (run([...p32(M-1n),...p32(2n**255n),0x05,...sr]) !== 2n**255n) throw new Error("sdiv-minmax");
    // smod-neg: [-10, 3]->-1 = 2^256-1
    if (run([...p1(3),...p32(M-10n),0x07,...sr]) !== M-1n) throw new Error("smod-neg");
  }
}
