// EVM memory read/write opcodes: MLOAD (0x51), MSTORE (0x52), MSTORE8 (0x53),
// MSIZE (0x59).
//
// EVM memory is a byte-addressable array that grows in 32-byte words.
// Accessing memory beyond its current size triggers expansion: the memory is
// zero-extended to the next 32-byte boundary, and the gas cost for the new
// words is charged. The cost formula is quadratic: cost(words) = words^2/512 + 3*words.
//
// MLOAD/MSTORE/MSTORE8 cost 3 gas base + expansion. MSIZE costs 2 gas.
// Returns false if the opcode is not in this module's range.

/**
 * Execution context shared across all opcode modules.
 * Passed by reference — each module mutates it in place.
 */
export type ExecutionContext = {
  stack: bigint[];
  gas: bigint;
  ok: boolean;
  memory: number[];
  calldata: Uint8Array;
  code: Uint8Array;
};

export function evmMemRW(op: number, ctx: ExecutionContext): boolean {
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

  // Quadratic memory cost: words^2/512 + 3*words
  const memoryCost = (words: number) =>
    BigInt(Math.floor(words * words / 512) + 3 * words);

  // Expand memory to cover at least `byteSize` bytes, charging gas for new words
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
    case 0x51: { // MLOAD: load 32 bytes from memory at offset
      deductGas(3n);
      const offset = Number(pop());
      expandMemory(offset + 32);
      let value = 0n;
      for (let i = 0; i < 32; i++) {
        value = value * 256n + BigInt(ctx.memory[offset + i]);
      }
      push(value);
      break;
    }
    case 0x52: { // MSTORE: store 32-byte big-endian value at offset
      deductGas(3n);
      const offset = Number(pop());
      let value = pop();
      expandMemory(offset + 32);
      for (let i = 31; i >= 0; i--, value >>= 8n) {
        ctx.memory[offset + i] = Number(value & 0xffn);
      }
      break;
    }
    case 0x53: { // MSTORE8: store single byte (low 8 bits of value) at offset
      deductGas(3n);
      const offset = Number(pop());
      const value = pop();
      expandMemory(offset + 1);
      ctx.memory[offset] = Number(value & 0xffn);
      break;
    }
    case 0x59: // MSIZE: push current memory size in bytes (always a multiple of 32)
      deductGas(2n);
      push(BigInt(ctx.memory.length));
      break;
    default:
      return false;
  }
  return true;
}
