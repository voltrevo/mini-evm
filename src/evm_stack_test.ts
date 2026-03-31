// Tests for EVM stack opcodes (evmStack).

import { type ExecutionContext } from "./evm_mem_rw.ts";
import { evmStack } from "./evm_stack.ts";

function makeCtx(gas?: bigint): ExecutionContext {
  return {
    stack: [], gas: gas ?? 1000n, ok: true,
    memory: [], calldata: new Uint8Array(0), code: new Uint8Array(0),
  };
}

Deno.test("evmStack: PUSH/POP/DUP/SWAP unit tests", () => {
  // PUSH1 0x42: reads one byte from bytecode, pushes 66n, advances PC by 1
  const ctxPush = makeCtx();
  const newPc = evmStack(0x60, ctxPush, 0, new Uint8Array([0x42]));
  if (newPc !== 1) throw new Error(`PUSH1 pc: ${newPc}`);
  if (ctxPush.stack[0] !== 66n) throw new Error(`PUSH1 value: ${ctxPush.stack[0]}`);
  if (ctxPush.gas !== 997n) throw new Error(`PUSH1 gas: ${ctxPush.gas}`); // 1000 - 3

  // POP: removes top element
  const ctxPop = makeCtx();
  ctxPop.stack = [5n, 7n];
  evmStack(0x50, ctxPop, 0, new Uint8Array(0));
  if (ctxPop.stack.length !== 1 || ctxPop.stack[0] !== 5n) throw new Error("POP");
  if (ctxPop.gas !== 998n) throw new Error(`POP gas: ${ctxPop.gas}`); // 1000 - 2

  // DUP1: duplicates the top element
  const ctxDup = makeCtx();
  ctxDup.stack = [3n];
  evmStack(0x80, ctxDup, 0, new Uint8Array(0));
  if (ctxDup.stack.length !== 2 || ctxDup.stack[1] !== 3n) throw new Error("DUP1");

  // SWAP1: swaps top two elements
  const ctxSwap = makeCtx();
  ctxSwap.stack = [1n, 2n];
  evmStack(0x90, ctxSwap, 0, new Uint8Array(0));
  if (ctxSwap.stack[0] !== 2n || ctxSwap.stack[1] !== 1n) throw new Error("SWAP1");

  // Unrecognized opcode returns false
  const ctxUnknown = makeCtx();
  if (evmStack(0x01, ctxUnknown, 0, new Uint8Array(0)) !== false) throw new Error("unrecognized");
});

Deno.test("evmStack: OOG, underflow, overflow, PUSH padding", () => {
  // OOG: PUSH1 costs 3 gas, only 2 available
  const ctxOog = makeCtx(2n);
  evmStack(0x60, ctxOog, 0, new Uint8Array([0x01]));
  if (ctxOog.ok) throw new Error("OOG should fail");

  // PUSH past end of bytecode: missing bytes read as 0
  const ctxPad = makeCtx();
  evmStack(0x60, ctxPad, 0, new Uint8Array(0));
  if (ctxPad.stack[0] !== 0n) throw new Error(`PUSH padding: ${ctxPad.stack[0]}`);

  // DUP1 underflow: stack is empty
  const ctxDupEmpty = makeCtx();
  evmStack(0x80, ctxDupEmpty, 0, new Uint8Array(0));
  if (ctxDupEmpty.ok) throw new Error("DUP1 underflow");

  // SWAP1 underflow: only 1 item (need at least 2)
  const ctxSwapShort = makeCtx();
  ctxSwapShort.stack = [5n];
  evmStack(0x90, ctxSwapShort, 0, new Uint8Array(0));
  if (ctxSwapShort.ok) throw new Error("SWAP1 underflow");

  // Stack overflow: 1024 items already, PUSH1 would make 1025
  const ctxOverflow = makeCtx(100000n);
  for (let i = 0; i < 1024; i++) ctxOverflow.stack.push(0n);
  evmStack(0x60, ctxOverflow, 0, new Uint8Array([0x01]));
  if (ctxOverflow.ok) throw new Error("stack overflow");

  // POP on empty stack
  const ctxPopEmpty = makeCtx();
  evmStack(0x50, ctxPopEmpty, 0, new Uint8Array(0));
  if (ctxPopEmpty.ok) throw new Error("POP empty");
});
