// Tests evmExecute stack opcode tags: PUSH1-32, POP, DUP1-2, SWAP1-2.
// Exercises opcodes via evmExecute using MSTORE+RETURN to inspect stack top.
export class Test {
  static name = "[§evm-push1-basic-b8d22j6][§evm-push2-basic-c9e33k7][§evm-push32-basic-d0f44l8][§evm-push-pad-e1g55m9][§evm-pop-basic-f2h66n0][§evm-dup1-basic-g3i77o1][§evm-dup2-basic-h4j88p2][§evm-swap1-basic-i5k99q3][§evm-swap2-basic-j6l00r4] evmExecute stack ops";
  run(evmExecute: (o: { code: Uint8Array; calldata?: Uint8Array; gas?: bigint }) => { success: boolean; returnData: Uint8Array; gasUsed: bigint }): void {
    // helper: run code, return last 32 bytes as bigint
    const ret32 = (code: Uint8Array): bigint => {
      const r = evmExecute({ code });
      if (!r.success) throw new Error("unexpected failure");
      let v = 0n;
      for (let i = 0; i < 32; i++) v = v * 256n + BigInt(r.returnData[i]);
      return v;
    };
    const store0ret = [0x60,0x00,0x52,0x60,0x20,0x60,0x00,0xf3]; // MSTORE 0 + RETURN 32
    // push1-basic: PUSH1 0x42 → 66
    if (ret32(new Uint8Array([0x60,0x42,...store0ret])) !== 66n) throw new Error("push1");
    // push2-basic: PUSH2 0x01 0x00 → 256
    if (ret32(new Uint8Array([0x61,0x01,0x00,...store0ret])) !== 256n) throw new Error("push2");
    // push32-basic: PUSH32 32×0xff → 2^256-1
    const code32 = new Uint8Array([0x7f,...Array(32).fill(0xff),...store0ret]);
    if (ret32(code32) !== (2n**256n-1n)) throw new Error("push32");
    // push-pad: PUSH4 0x00 0x00 0x01 0x00 → 256
    if (ret32(new Uint8Array([0x63,0x00,0x00,0x01,0x00,...store0ret])) !== 256n) throw new Error("push-pad");
    // pop-basic: PUSH1 1 PUSH1 2 POP → top=1
    if (ret32(new Uint8Array([0x60,0x01,0x60,0x02,0x50,...store0ret])) !== 1n) throw new Error("pop");
    // dup1-basic: PUSH1 5 DUP1 → top=5
    if (ret32(new Uint8Array([0x60,0x05,0x80,...store0ret])) !== 5n) throw new Error("dup1");
    // dup2-basic: PUSH1 1 PUSH1 2 DUP2 → top=1
    if (ret32(new Uint8Array([0x60,0x01,0x60,0x02,0x81,...store0ret])) !== 1n) throw new Error("dup2");
    // swap1-basic: PUSH1 1 PUSH1 2 SWAP1 → top=1
    if (ret32(new Uint8Array([0x60,0x01,0x60,0x02,0x90,...store0ret])) !== 1n) throw new Error("swap1");
    // swap2-basic: PUSH1 1 PUSH1 2 PUSH1 3 SWAP2 → top=1
    if (ret32(new Uint8Array([0x60,0x01,0x60,0x02,0x60,0x03,0x91,...store0ret])) !== 1n) throw new Error("swap2");
  }
}
