// Tests evmExecute: model tags (exec-basic, exec-empty, halt variants, gas tests,
// stack overflow/underflow).
import { type EvmResult } from "../../2w/v3/wy9ym0j9e8hpk6hrsw0i1.ts";
export class Test {
  static name = "[§evm-exec-basic-g7hk2m4][§evm-exec-empty-r3nj8w1][§evm-halt-stop-a9fj3k7][§evm-halt-invalid-d4mn8p2][§evm-halt-pcend-e2rw5v8][§evm-gas-simple-v5nt3f8][§evm-gas-oog-w2kp7j3][§evm-gas-memory-h6rq4d2][§evm-stack-overflow-k4px5t9][§evm-stack-underflow-m8qr2v6] evmExecute model tests";
  run(evmExecute: (o: { code: Uint8Array; calldata?: Uint8Array; gas?: bigint }) => EvmResult): void {
    // exec-basic: PUSH1 0x42 PUSH1 0x00 MSTORE PUSH1 0x20 PUSH1 0x00 RETURN
    const r1 = evmExecute({ code: new Uint8Array([0x60,0x42,0x60,0x00,0x52,0x60,0x20,0x60,0x00,0xf3]) });
    if (!r1.success) throw new Error("exec-basic: expected success");
    if (r1.returnData.length !== 32) throw new Error("exec-basic: expected 32 bytes");
    if (r1.returnData[31] !== 0x42) throw new Error("exec-basic: expected last byte 0x42");
    // exec-empty: empty bytecode
    const r2 = evmExecute({ code: new Uint8Array(0) });
    if (!r2.success || r2.returnData.length !== 0 || r2.gasUsed !== 0n) throw new Error("exec-empty");
    // halt-stop / stop-basic
    const r3 = evmExecute({ code: new Uint8Array([0x00]) });
    if (!r3.success || r3.returnData.length !== 0) throw new Error("halt-stop");
    // halt-invalid
    const r4 = evmExecute({ code: new Uint8Array([0xfe]), gas: 1000000n });
    if (r4.success || r4.gasUsed !== 1000000n) throw new Error("halt-invalid");
    // halt-pcend: PUSH1 0x01 no STOP
    const r5 = evmExecute({ code: new Uint8Array([0x60,0x01]) });
    if (!r5.success) throw new Error("halt-pcend");
    // gas-simple: PUSH1 PUSH1 ADD POP STOP = 3+3+3+2+0 = 11
    const r6 = evmExecute({ code: new Uint8Array([0x60,0x01,0x60,0x02,0x01,0x50,0x00]) });
    if (r6.gasUsed !== 11n) throw new Error(`gas-simple: ${r6.gasUsed}`);
    // gas-oog: 5n gas, OOG on second PUSH
    const r7 = evmExecute({ code: new Uint8Array([0x60,0x01,0x60,0x02,0x01]), gas: 5n });
    if (r7.success) throw new Error("gas-oog: expected failure");
    // gas-memory: PUSH1 0x42 PUSH1 0x00 MSTORE = 3+3+3+3(expand) = 12
    const r8 = evmExecute({ code: new Uint8Array([0x60,0x42,0x60,0x00,0x52]) });
    if (r8.gasUsed !== 12n) throw new Error(`gas-memory: ${r8.gasUsed}`);
    // stack-overflow: 1025 pushes
    const code9 = new Uint8Array(1025 * 2 + 1);
    for (let i = 0; i < 1025; i++) { code9[i*2] = 0x60; code9[i*2+1] = 0x01; }
    code9[1025*2] = 0x00;
    if (evmExecute({ code: code9 }).success) throw new Error("stack-overflow: expected failure");
    // stack-underflow: POP on empty
    if (evmExecute({ code: new Uint8Array([0x50]) }).success) throw new Error("stack-underflow: expected failure");
  }
}
