// EVM data and hash opcodes:
// KECCAK256 (0x20), CALLDATALOAD (0x35), CALLDATASIZE (0x36),
// CALLDATACOPY (0x37), CODESIZE (0x38), CODECOPY (0x39).
//
// These opcodes interact with memory, calldata, and the executing bytecode.
// Copy opcodes (CALLDATACOPY, CODECOPY) charge 3 base + 3 per word copied,
// plus memory expansion if needed. KECCAK256 charges 30 base + 6 per word
// hashed, plus expansion. Bytes read past the end of calldata/code are zero.
//
// Returns false if the opcode is not in this module's range.

import { keccak256 } from "./keccak256.ts";
import { type ExecutionContext } from "./evm_mem_rw.ts";

export function evmMemData(op: number, ctx: ExecutionContext): boolean {
  const pop = (): bigint => {
    if (!ctx.stack.length) {
      ctx.ok = false;
      return 0n;
    }
    return ctx.stack.pop()!;
  };

  const push = (value: bigint) => {
    if (ctx.stack.length >= 1024) ctx.ok = false;
    else ctx.stack.push(value);
  };

  /** Convert a byte sequence to a big-endian uint256. */
  const bytesToBigInt = (bytes: Iterable<number>) => {
    let value = 0n;
    for (const b of bytes) value = value * 256n + BigInt(b);
    return value;
  };

  // Quadratic memory cost: words^2/512 + 3*words
  const memoryCost = (words: number) =>
    BigInt(Math.floor(words * words / 512) + 3 * words);

  // Expand memory if needed, charging gas for new words
  const expandMemory = (byteSize: number) => {
    const newWords = Math.ceil(byteSize / 32);
    const oldWords = Math.ceil(ctx.memory.length / 32);
    if (newWords > oldWords) {
      ctx.gas -= memoryCost(newWords) - memoryCost(oldWords);
      if (ctx.gas < 0n) ctx.ok = false;
      while (ctx.memory.length < newWords * 32) ctx.memory.push(0);
    }
  };

  const deductGas = (amount: bigint) => {
    if ((ctx.gas -= amount) < 0n) ctx.ok = false;
  };

  switch (op) {
    case 0x20: { // KECCAK256(offset, size): hash memory[offset..offset+size]
      const offset = Number(pop());
      const size = Number(pop());
      // Gas: 30 base + 6 per 32-byte word (rounded up)
      deductGas(30n + 6n * BigInt(Math.ceil(size / 32)));
      if (size > 0) expandMemory(offset + size);
      const hash = keccak256(new Uint8Array(ctx.memory.slice(offset, offset + size)));
      push(bytesToBigInt(hash));
      break;
    }

    case 0x35: { // CALLDATALOAD(offset): read 32 bytes from calldata as uint256
      deductGas(3n);
      const offset = Number(pop());
      const buf = new Uint8Array(32); // zero-initialized; bytes past end stay 0
      for (let i = 0; i < 32; i++) {
        if (offset + i < ctx.calldata.length) buf[i] = ctx.calldata[offset + i];
      }
      push(bytesToBigInt(buf));
      break;
    }

    case 0x36: // CALLDATASIZE: push the byte length of calldata
      deductGas(3n);
      push(BigInt(ctx.calldata.length));
      break;

    case 0x37: { // CALLDATACOPY(destOffset, offset, size): copy calldata to memory
      const destOffset = Number(pop());
      const srcOffset = Number(pop());
      const size = Number(pop());
      // Gas: 3 base + 3 per word copied
      deductGas(3n + 3n * BigInt(Math.ceil(size / 32)));
      if (size > 0) {
        expandMemory(destOffset + size);
        for (let i = 0; i < size; i++) {
          ctx.memory[destOffset + i] =
            srcOffset + i < ctx.calldata.length ? ctx.calldata[srcOffset + i] : 0;
        }
      }
      break;
    }

    case 0x38: // CODESIZE: push the byte length of the executing bytecode
      deductGas(3n);
      push(BigInt(ctx.code.length));
      break;

    case 0x39: { // CODECOPY(destOffset, offset, size): copy bytecode to memory
      const destOffset = Number(pop());
      const srcOffset = Number(pop());
      const size = Number(pop());
      // Gas: 3 base + 3 per word copied
      deductGas(3n + 3n * BigInt(Math.ceil(size / 32)));
      if (size > 0) {
        expandMemory(destOffset + size);
        for (let i = 0; i < size; i++) {
          ctx.memory[destOffset + i] =
            srcOffset + i < ctx.code.length ? ctx.code[srcOffset + i] : 0;
        }
      }
      break;
    }

    default:
      return false;
  }
  return true;
}
