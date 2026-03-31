// Edge case tests for evmExecute: OOG on JUMP/PC/JUMPDEST, underflow on
// JUMP/JUMPI/RETURN/REVERT, JUMPI to invalid dest, unrecognized opcode.
export class Test {
  static name = "evmExecute: control flow edge cases (OOG, underflow, bad jumpi, invalid opcode)";
  run(evmExecute: (o: { code: Uint8Array; calldata?: Uint8Array; gas?: bigint }) => { success: boolean; returnData: Uint8Array; gasUsed: bigint }): void {
    const run = (c: number[], gas?: bigint) => evmExecute({ code: new Uint8Array(c), gas });
    // JUMP OOG: PUSH1 0, JUMP — gas 5n. PUSH1=3, JUMP=8, OOG on JUMP
    if (run([0x60,0x00,0x56], 5n).success) throw new Error("jump-oog");
    // JUMP underflow: JUMP with empty stack
    if (run([0x56]).success) throw new Error("jump-underflow");
    // JUMPI bad dest: push cnd=1 (bottom), push d=0 (top, code[0]=PUSH1≠JUMPDEST)
    // JUMPI pops d first (top), then cnd. cnd=1≠0, d=0, c[0]=0x60≠0x5b → fail
    if (run([0x60,0x01,0x60,0x00,0x57]).success) throw new Error("jumpi-bad-dest");
    // JUMPI underflow: JUMPI with empty stack
    if (run([0x57]).success) throw new Error("jumpi-underflow");
    // RETURN underflow: RETURN with empty stack
    if (run([0xf3]).success) throw new Error("return-underflow");
    // REVERT underflow: REVERT with empty stack
    if (run([0xfd]).success) throw new Error("revert-underflow");
    // Unrecognized opcode 0xf0: default case, consumes all gas
    const r = run([0xf0], 1000n);
    if (r.success || r.gasUsed !== 1000n) throw new Error(`unrecognized: ${r.gasUsed}`);
    // OOG on PC (costs 2): run with gas=1
    if (run([0x58], 1n).success) throw new Error("pc-oog");
    // OOG on JUMPDEST (costs 1): run with gas=0
    if (run([0x5b], 0n).success) throw new Error("jumpdest-oog");
  }
}
