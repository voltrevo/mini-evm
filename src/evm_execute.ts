// EVM main execution loop.
//
// Fetches opcodes one at a time, dispatching to specialized modules:
//   - Stack ops (PUSH/POP/DUP/SWAP): evm_stack.ts
//   - Arithmetic (ADD through SIGNEXTEND): evm_arith.ts
//   - Comparison/bitwise (LT through SAR): evm_bitwise.ts
//   - Memory read/write (MLOAD/MSTORE/MSIZE): evm_mem_rw.ts
//   - Data/hash (KECCAK256, CALLDATA*, CODE*): evm_mem_data.ts
//
// Control flow opcodes (STOP, JUMP, JUMPI, JUMPDEST, PC, RETURN, REVERT,
// INVALID) are handled inline in the main loop.
//
// Execution halts when:
//   - STOP/RETURN: success with optional return data
//   - REVERT: failure with optional return data
//   - INVALID (0xfe): failure, all gas consumed
//   - PC reaches end of bytecode: implicit STOP (success, no data)
//   - Out of gas or stack error: failure
//   - Unrecognized opcode: consumes all gas, halts with failure

import { evmArith } from "./evm_arith.ts";
import { evmBitwise } from "./evm_bitwise.ts";
import { type ExecutionContext, evmMemRW } from "./evm_mem_rw.ts";
import { evmMemData } from "./evm_mem_data.ts";
import { evmStack } from "./evm_stack.ts";

export type EvmResult = {
  success: boolean;
  returnData: Uint8Array;
  gasUsed: bigint;
};

/** Default gas limit if none specified. */
const DEFAULT_GAS = 1_000_000n;

export function evmExecute(opts: {
  code: Uint8Array;
  calldata?: Uint8Array;
  gas?: bigint;
}): EvmResult {
  const gasLimit = opts.gas ?? DEFAULT_GAS;

  const ctx: ExecutionContext = {
    stack: [],
    gas: gasLimit,
    ok: true,
    memory: [],
    calldata: opts.calldata ?? new Uint8Array(0),
    code: opts.code,
  };

  const bytecode = opts.code;

  const pop = (): bigint => {
    if (!ctx.stack.length) {
      ctx.ok = false;
      return 0n;
    }
    return ctx.stack.pop()!;
  };

  const deductGas = (amount: bigint) => {
    if ((ctx.gas -= amount) < 0n) ctx.ok = false;
  };

  const result = (success: boolean, returnData: Uint8Array): EvmResult => ({
    success,
    returnData,
    gasUsed: gasLimit - ctx.gas,
  });

  let pc = 0;

  while (ctx.ok) {
    // Implicit STOP: PC past end of bytecode
    if (pc >= bytecode.length) {
      return result(true, new Uint8Array(0));
    }

    const op = bytecode[pc++];

    // Try stack opcodes first (most frequent: PUSH is in nearly every program).
    // evmStack returns the new PC, or false if the opcode isn't a stack op.
    const newPc = evmStack(op, ctx, pc, bytecode);
    if (newPc !== false) {
      pc = newPc;
      continue;
    }

    // Try arithmetic, comparison/bitwise, memory, and data modules
    if (
      evmArith(op, ctx) || evmBitwise(op, ctx) || evmMemRW(op, ctx) ||
      evmMemData(op, ctx)
    ) continue;

    // Control flow opcodes handled inline
    switch (op) {
      case 0x00: // STOP: halt with success, no return data
        return result(true, new Uint8Array(0));

      case 0x56: { // JUMP: unconditional jump to destination
        deductGas(8n);
        const dest = Number(pop());
        if (!ctx.ok) break;
        // Destination must be a JUMPDEST (0x5b) instruction
        if (bytecode[dest] !== 0x5b) ctx.ok = false;
        else pc = dest;
        break;
      }

      case 0x57: { // JUMPI: conditional jump (jump if condition != 0)
        deductGas(8n);
        const dest = Number(pop());
        const condition = pop();
        if (!ctx.ok) break;
        if (condition !== 0n) {
          if (bytecode[dest] !== 0x5b) ctx.ok = false;
          else pc = dest;
        }
        break;
      }

      case 0x58: // PC: push the PC of this instruction (before increment)
        deductGas(2n);
        ctx.stack.push(BigInt(pc - 1));
        break;

      case 0x5b: // JUMPDEST: marks a valid jump destination (no-op otherwise)
        deductGas(1n);
        break;

      case 0xf3: { // RETURN: halt with success, return memory[offset..offset+size]
        const offset = Number(pop());
        const size = Number(pop());
        if (!ctx.ok) break;
        return result(true, new Uint8Array(ctx.memory.slice(offset, offset + size)));
      }

      case 0xfd: { // REVERT: halt with failure, return memory[offset..offset+size]
        const offset = Number(pop());
        const size = Number(pop());
        if (!ctx.ok) break;
        return result(false, new Uint8Array(ctx.memory.slice(offset, offset + size)));
      }

      case 0xfe: // INVALID: explicit invalid instruction, consumes ALL remaining gas
        return { success: false, returnData: new Uint8Array(0), gasUsed: gasLimit };

      default: // Unrecognized opcode: consume all gas and halt
        ctx.gas = 0n;
        ctx.ok = false;
    }
  }

  // Execution failed (OOG, stack error, bad jump, etc.)
  return { success: false, returnData: new Uint8Array(0), gasUsed: gasLimit - ctx.gas };
}
