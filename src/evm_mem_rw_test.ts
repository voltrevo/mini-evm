// Tests for EVM memory read/write opcodes (evmMemRW).

import { type ExecutionContext, evmMemRW } from "./evm_mem_rw.ts";

function makeCtx(gas = 1000000n): ExecutionContext {
  return {
    stack: [], gas, ok: true,
    memory: [], calldata: new Uint8Array(0), code: new Uint8Array(0),
  };
}

Deno.test("evmMemRW: MSTORE/MLOAD/MSTORE8/MSIZE spec values and gas", () => {
  // MSTORE(0, 0x42): stores big-endian — byte 31 = 0x42, byte 0 = 0
  const ctxStore = makeCtx();
  ctxStore.stack.push(0x42n, 0n);
  evmMemRW(0x52, ctxStore);
  if (ctxStore.memory[31] !== 0x42) throw new Error("MSTORE: byte 31");
  if (ctxStore.memory[0] !== 0) throw new Error("MSTORE: byte 0 (MSB)");

  // MLOAD after MSTORE: round-trip preserves value
  const ctxLoad = makeCtx();
  ctxLoad.stack.push(0xffn, 0n);
  evmMemRW(0x52, ctxLoad);
  ctxLoad.stack.push(0n);
  evmMemRW(0x51, ctxLoad);
  if (ctxLoad.stack[0] !== 0xffn) throw new Error("MLOAD basic");

  // MLOAD at offset 1 after MSTORE(0, 0xff): reads shifted value
  const ctxUnaligned = makeCtx();
  ctxUnaligned.stack.push(0xffn, 0n);
  evmMemRW(0x52, ctxUnaligned);
  ctxUnaligned.stack.push(1n);
  evmMemRW(0x51, ctxUnaligned);
  if (ctxUnaligned.stack[0] !== 0xff00n) throw new Error("MLOAD unaligned: " + ctxUnaligned.stack[0]);

  // MSTORE8: stores only the low byte
  const ctxStore8 = makeCtx();
  ctxStore8.stack.push(0xabn, 0n);
  evmMemRW(0x53, ctxStore8);
  ctxStore8.stack.push(0n);
  evmMemRW(0x51, ctxStore8);
  if (ctxStore8.stack[0] !== (0xabn << 248n)) throw new Error("MSTORE8");

  // MSIZE: 0 before any memory access
  const ctxSizeInit = makeCtx();
  evmMemRW(0x59, ctxSizeInit);
  if (ctxSizeInit.stack[0] !== 0n) throw new Error("MSIZE initial = 0");

  // MSIZE after MSTORE(0, x): grows to 32 bytes (1 word)
  const ctxSizeGrow = makeCtx();
  ctxSizeGrow.stack.push(0x42n, 0n);
  evmMemRW(0x52, ctxSizeGrow);
  evmMemRW(0x59, ctxSizeGrow);
  if (ctxSizeGrow.stack[0] !== 32n) throw new Error("MSIZE after 1 word = 32");

  // MSIZE after MSTORE(32, x): grows to 64 bytes (2 words)
  const ctxSizeGrow2 = makeCtx();
  ctxSizeGrow2.stack.push(0x42n, 0x20n);
  evmMemRW(0x52, ctxSizeGrow2);
  evmMemRW(0x59, ctxSizeGrow2);
  if (ctxSizeGrow2.stack[0] !== 64n) throw new Error("MSIZE after 2 words = 64");

  // MSTORE at unaligned offset forces extra word: MSTORE(33, 1) → 3 words = 96
  const ctxExpand = makeCtx();
  ctxExpand.stack.push(1n, 33n);
  evmMemRW(0x52, ctxExpand);
  evmMemRW(0x59, ctxExpand);
  if (ctxExpand.stack[0] !== 96n) throw new Error("MSIZE expand: " + ctxExpand.stack[0]);

  // Gas: MSTORE(0, x) = 3 base + 3 expansion (1 word) = 6
  const ctxGas = makeCtx();
  ctxGas.stack.push(0x42n, 0n);
  const gasBefore = ctxGas.gas;
  evmMemRW(0x52, ctxGas);
  if (gasBefore - ctxGas.gas !== 6n) throw new Error("MSTORE gas: " + (gasBefore - ctxGas.gas));

  // MLOAD at same offset: 3 base, no new expansion
  ctxGas.stack.push(0n);
  const gasBeforeLoad = ctxGas.gas;
  evmMemRW(0x51, ctxGas);
  if (gasBeforeLoad - ctxGas.gas !== 3n) throw new Error("MLOAD gas: " + (gasBeforeLoad - ctxGas.gas));
});

Deno.test("evmMemRW: stack underflow, overflow, OOG, unrecognized", () => {
  // MLOAD with empty stack
  const ctxUnderflow = makeCtx();
  evmMemRW(0x51, ctxUnderflow);
  if (ctxUnderflow.ok) throw new Error("MLOAD underflow should fail");

  // MSTORE with only 1 item (needs 2)
  const ctxMstoreShort = makeCtx();
  ctxMstoreShort.stack.push(0n);
  evmMemRW(0x52, ctxMstoreShort);
  if (ctxMstoreShort.ok) throw new Error("MSTORE 1-item underflow");

  // OOG: MSTORE needs 3 base + 3 expansion = 6, only 5 available
  const ctxOog = makeCtx(5n);
  ctxOog.stack.push(0x42n, 0n);
  evmMemRW(0x52, ctxOog);
  if (ctxOog.ok) throw new Error("MSTORE OOG");

  // Expansion OOG: MLOAD base cost passes but expansion fails
  const ctxExpandOog = makeCtx(3n);
  ctxExpandOog.stack.push(0n);
  evmMemRW(0x51, ctxExpandOog);
  if (ctxExpandOog.ok) throw new Error("expansion OOG");

  // Stack overflow: 1024 items, MSIZE tries to push 1025th
  const ctxOverflow = makeCtx();
  for (let i = 0; i < 1024; i++) ctxOverflow.stack.push(0n);
  evmMemRW(0x59, ctxOverflow);
  if (ctxOverflow.ok) throw new Error("stack overflow");

  // Unrecognized opcode: returns false, doesn't modify state
  const ctxUnknown = makeCtx();
  const handled = evmMemRW(0x50, ctxUnknown);
  if (handled) throw new Error("unknown opcode should return false");
  if (!ctxUnknown.ok) throw new Error("unknown opcode should not affect ok");
});

Deno.test("evmMemRW: OOG in base gas deduction (gas < 3)", () => {
  // MSTORE base cost is 3; with only 2 gas, fails immediately
  const ctxMstore = makeCtx(2n);
  ctxMstore.stack.push(0x42n, 0n);
  evmMemRW(0x52, ctxMstore);
  if (ctxMstore.ok) throw new Error("MSTORE base OOG");

  const ctxMload = makeCtx(2n);
  ctxMload.stack.push(0n);
  evmMemRW(0x51, ctxMload);
  if (ctxMload.ok) throw new Error("MLOAD base OOG");

  const ctxMstore8 = makeCtx(2n);
  ctxMstore8.stack.push(0xffn, 0n);
  evmMemRW(0x53, ctxMstore8);
  if (ctxMstore8.ok) throw new Error("MSTORE8 base OOG");

  // MSIZE costs 2; with only 1 gas, fails
  const ctxMsize = makeCtx(1n);
  evmMemRW(0x59, ctxMsize);
  if (ctxMsize.ok) throw new Error("MSIZE OOG");
});
