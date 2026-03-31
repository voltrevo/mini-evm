// EVM stack manipulation opcodes:
// POP (0x50), PUSH1-PUSH32 (0x60-0x7f), DUP1-DUP16 (0x80-0x8f),
// SWAP1-SWAP16 (0x90-0x9f).
//
// PUSHn reads n bytes from the bytecode starting at `pc` and pushes them as
// a big-endian uint256. If the bytecode is shorter than n bytes past pc, the
// missing bytes are treated as zero (right-padded).
//
// DUPn copies the nth stack element (1-indexed from top) to the top.
// SWAPn swaps the top element with the (n+1)th element.
//
// Gas: PUSH/DUP/SWAP = 3, POP = 2.
// Returns the new PC after consuming immediate bytes, or false if the opcode
// is not in this module's range.

import { type ExecutionContext } from "./evm_mem_rw.ts";

export function evmStack(
  op: number,
  ctx: ExecutionContext,
  pc: number,
  bytecode: Uint8Array,
): number | false {
  const push = (value: bigint) => {
    ctx.stack.length >= 1024 ? ctx.ok = false : ctx.stack.push(value);
  };

  const deductGas = (amount: bigint) => {
    if ((ctx.gas -= amount) < 0n) ctx.ok = false;
  };

  // PUSH1-PUSH32: read n immediate bytes from bytecode
  if (op >= 0x60 && op <= 0x7f) {
    const numBytes = op - 0x5f; // PUSH1 = 1, PUSH2 = 2, ..., PUSH32 = 32
    deductGas(3n);
    let value = 0n;
    for (let i = 0; i < numBytes; i++) {
      // Bytes past end of bytecode are implicitly zero
      value = value * 256n + BigInt(pc < bytecode.length ? bytecode[pc++] : (pc++, 0));
    }
    push(value);
    return pc;
  }

  // DUP1-DUP16: copy the nth element from top onto the stack
  if (op >= 0x80 && op <= 0x8f) {
    const depth = op - 0x7f; // DUP1 = 1, DUP2 = 2, ..., DUP16 = 16
    deductGas(3n);
    ctx.stack.length < depth
      ? ctx.ok = false
      : push(ctx.stack[ctx.stack.length - depth]);
    return pc;
  }

  // SWAP1-SWAP16: swap the top element with the (n+1)th element
  if (op >= 0x90 && op <= 0x9f) {
    const depth = op - 0x8f; // SWAP1 swaps top with 2nd, SWAP16 with 17th
    deductGas(3n);
    if (ctx.stack.length <= depth) {
      ctx.ok = false;
      return pc;
    }
    const topIdx = ctx.stack.length - 1;
    const swapIdx = topIdx - depth;
    const temp = ctx.stack[topIdx];
    ctx.stack[topIdx] = ctx.stack[swapIdx];
    ctx.stack[swapIdx] = temp;
    return pc;
  }

  // POP: remove top stack element
  if (op === 0x50) {
    deductGas(2n);
    if (ctx.stack.length) ctx.stack.pop();
    else ctx.ok = false;
    return pc;
  }

  return false;
}
