// Tests ADDMOD, MULMOD, EXP, SIGNEXTEND via evmExecute.
export class Test {
  static name = "[§evm-addmod-basic-x1un5z0][§evm-addmod-big-p5vy9a1][§evm-mulmod-basic-y2vo6b2][§evm-exp-basic-z3wp7c3][§evm-exp-zero-q6xq0d4][§evm-exp-large-r7yr1e5][§evm-sext-basic-s8zs2f6][§evm-sext-pos-t9at3g7][§evm-sext-wide-u0bu4h8] evmArith addmod/mulmod/exp/sext";
  run(evmExecute: (o: { code: Uint8Array; calldata?: Uint8Array; gas?: bigint }) => { success: boolean; returnData: Uint8Array; gasUsed: bigint }): void {
    const M = 2n ** 256n;
    const sr = [0x60,0x00,0x52,0x60,0x20,0x60,0x00,0xf3]; // MSTORE0 RETURN32
    const p1 = (v: number) => [0x60, v];
    const p32 = (v: bigint) => {
      const b = [0x7f]; for (let i=31;i>=0;i--) b.push(Number((v >> BigInt(i*8)) & 0xffn)); return b;
    };
    const run = (code: number[]): bigint => {
      const r = evmExecute({ code: new Uint8Array(code) });
      if (!r.success) throw new Error("unexpected failure");
      let v = 0n; for (const b of r.returnData) v = v*256n + BigInt(b); return v;
    };
    // addmod-basic: [10,10,8]->4. Stack: push N=8, push b=10, push a=10, ADDMOD
    if (run([...p1(8),...p1(10),...p1(10),0x08,...sr]) !== 4n) throw new Error("addmod-basic");
    // addmod-big: [2^256-1, 2, 2^256-1]->2. Push N=2^256-1, b=2, a=2^256-1
    if (run([...p32(M-1n),...p1(2),...p32(M-1n),0x08,...sr]) !== 2n) throw new Error("addmod-big");
    // mulmod-basic: [10,10,8]->4
    if (run([...p1(8),...p1(10),...p1(10),0x09,...sr]) !== 4n) throw new Error("mulmod-basic");
    // exp-basic: [2,10]->1024. Push exp=10, push base=2
    if (run([...p1(10),...p1(2),0x0a,...sr]) !== 1024n) throw new Error("exp-basic");
    // exp-zero: [0,0]->1. Push exp=0, push base=0
    if (run([...p1(0),...p1(0),0x0a,...sr]) !== 1n) throw new Error("exp-zero");
    // exp-large: [2,256]->0. Push exp=256, push base=2
    if (run([...p1(0),0x61,0x01,0x00,...p1(2),0x0a,...sr]) !== 0n) throw new Error("exp-large");
    // sext-basic: SIGNEXTEND(0, 0xff)->2^256-1. Push x=0xff, push b=0
    if (run([...p1(0xff),...p1(0),0x0b,...sr]) !== M-1n) throw new Error("sext-basic");
    // sext-pos: SIGNEXTEND(0, 0x7f)->0x7f
    if (run([...p1(0x7f),...p1(0),0x0b,...sr]) !== 0x7fn) throw new Error("sext-pos");
    // sext-wide: SIGNEXTEND(1, 0x0180)->0x0180 (bit 15=0, no sign extension)
    if (run([0x61,0x01,0x80,...p1(1),0x0b,...sr]) !== 0x0180n) throw new Error("sext-wide");
  }
}
