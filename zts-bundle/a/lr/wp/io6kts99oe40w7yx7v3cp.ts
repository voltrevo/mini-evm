// Tests evmExecute: control flow tags (stop, jump, jumpi, pc, return, revert, invalid).
// Note: §evm-jumpi-taken uses corrected hex (2 INVALIDs, JUMPDEST at offset 7)
// rather than spec's 3-INVALID hex which has a typo (offset 7 would be INVALID, not JUMPDEST).
export class Test {
  static name = "[§evm-stop-basic-s5t00a4][§evm-jump-basic-t6u11b5][§evm-jump-bad-u7v22c6][§evm-jumpi-taken-v8w33d7][§evm-jumpi-skip-w9x44e8][§evm-pc-basic-x0y55f9][§evm-pc-offset-y1z66g0][§evm-return-basic-z2a77h1][§evm-return-partial-a3b88i2][§evm-revert-basic-b4c99j3][§evm-invalid-gas-c5d00k4] evmExecute control flow";
  run(evmExecute: (o: { code: Uint8Array; calldata?: Uint8Array; gas?: bigint }) => { success: boolean; returnData: Uint8Array; gasUsed: bigint }): void {
    const h = (s: string) => new Uint8Array(s.match(/../g)!.map(x => parseInt(x, 16)));
    // stop-basic
    if (!evmExecute({ code: h("00") }).success) throw new Error("stop-basic");
    // jump-basic: 60 04 56 fe 5b 00
    if (!evmExecute({ code: h("600456fe5b00") }).success) throw new Error("jump-basic");
    // jump-bad: dest=3 is STOP not JUMPDEST
    if (evmExecute({ code: h("60035600") }).success) throw new Error("jump-bad");
    // jumpi-taken: PUSH1 1, PUSH1 7, JUMPI, INVALID, INVALID, JUMPDEST@7, STOP
    // hex: 60 01 60 07 57 fe fe 5b 00
    if (!evmExecute({ code: h("6001600757fefe5b00") }).success) throw new Error("jumpi-taken");
    // jumpi-skip: cond=0, falls through to INVALID at offset 5
    if (evmExecute({ code: h("6000600757fefe5b00") }).success) throw new Error("jumpi-skip");
    // pc-basic: PC opcode at offset 0 pushes 0
    const rpc0 = evmExecute({ code: new Uint8Array([0x58,0x60,0x00,0x52,0x60,0x20,0x60,0x00,0xf3]) });
    if (rpc0.returnData[31] !== 0) throw new Error(`pc-basic: ${rpc0.returnData[31]}`);
    // pc-offset: PUSH1 0x00 POP PC at offset 3
    const rpc3 = evmExecute({ code: new Uint8Array([0x60,0x00,0x50,0x58,0x60,0x00,0x52,0x60,0x20,0x60,0x00,0xf3]) });
    if (rpc3.returnData[31] !== 3) throw new Error(`pc-offset: ${rpc3.returnData[31]}`);
    // return-basic: last byte is 0x42
    const rret = evmExecute({ code: h("604260005260206000f3") });
    if (!rret.success || rret.returnData[31] !== 0x42) throw new Error("return-basic");
    // return-partial: store 0xab at byte 31, return 1 byte
    const rpart = evmExecute({ code: new Uint8Array([0x60,0xab,0x60,0x1f,0x53,0x60,0x01,0x60,0x1f,0xf3]) });
    if (!rpart.success || rpart.returnData.length !== 1 || rpart.returnData[0] !== 0xab) throw new Error("return-partial");
    // revert-basic: success=false, gasUsed=6 (2 pushes at 3 each)
    const rrev = evmExecute({ code: h("60006000fd") });
    if (rrev.success || rrev.returnData.length !== 0 || rrev.gasUsed !== 6n) throw new Error("revert-basic");
    // invalid-gas: all gas consumed
    if (evmExecute({ code: h("fe"), gas: 1000000n }).gasUsed !== 1000000n) throw new Error("invalid-gas");
  }
}
