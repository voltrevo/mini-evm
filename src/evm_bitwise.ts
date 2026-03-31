// EVM comparison and bitwise opcodes 0x10-0x1d:
// LT, GT, SLT, SGT, EQ, ISZERO, AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR.
//
// All opcodes cost 3 gas. Comparison opcodes push 1 (true) or 0 (false).
// Signed comparisons (SLT, SGT) interpret values as two's complement.
// Shift opcodes (SHL, SHR, SAR) return 0 for shifts >= 256 (except SAR of
// a negative value, which fills with 1s).
//
// Stack convention: last element is top. pop() returns the topmost value.
// Returns false if the opcode is not in this module's range.

/** 2^256 — the modulus for unsigned 256-bit arithmetic. */
const MOD_256 = 2n ** 256n;

export type EC = { stack: bigint[]; gas: bigint; ok: boolean };

export function evmBitwise(op: number, ctx: EC): boolean {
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

  const deductGas = () => {
    if ((ctx.gas -= 3n) < 0n) ctx.ok = false;
  };

  /** Interpret a uint256 as a signed two's complement value. */
  const toSigned = (x: bigint) => x >= 2n ** 255n ? x - MOD_256 : x;

  switch (op) {
    case 0x10: { // LT: unsigned a < b
      deductGas();
      const a = pop(), b = pop();
      push(a < b ? 1n : 0n);
      break;
    }
    case 0x11: { // GT: unsigned a > b
      deductGas();
      const a = pop(), b = pop();
      push(a > b ? 1n : 0n);
      break;
    }
    case 0x12: { // SLT: signed a < b
      deductGas();
      const a = pop(), b = pop();
      push(toSigned(a) < toSigned(b) ? 1n : 0n);
      break;
    }
    case 0x13: { // SGT: signed a > b
      deductGas();
      const a = pop(), b = pop();
      push(toSigned(a) > toSigned(b) ? 1n : 0n);
      break;
    }
    case 0x14: { // EQ: a == b
      deductGas();
      const a = pop(), b = pop();
      push(a === b ? 1n : 0n);
      break;
    }
    case 0x15: // ISZERO: a == 0
      deductGas();
      push(pop() === 0n ? 1n : 0n);
      break;

    case 0x16: { // AND: bitwise a & b
      deductGas();
      const a = pop(), b = pop();
      push(a & b);
      break;
    }
    case 0x17: { // OR: bitwise a | b
      deductGas();
      const a = pop(), b = pop();
      push(a | b);
      break;
    }
    case 0x18: { // XOR: bitwise a ^ b
      deductGas();
      const a = pop(), b = pop();
      push(a ^ b);
      break;
    }
    case 0x19: // NOT: bitwise complement (~a as uint256)
      deductGas();
      push(MOD_256 - 1n - pop());
      break;

    case 0x1a: { // BYTE: extract byte at position i from value x (big-endian)
      deductGas();
      const i = pop(), x = pop();
      // Byte 0 is the most significant byte; byte 31 is least significant
      push(i < 32n ? (x >> (248n - i * 8n)) & 0xffn : 0n);
      break;
    }

    case 0x1b: { // SHL: shift value left by shift bits (mod 2^256)
      deductGas();
      const shift = pop(), value = pop();
      push(shift < 256n ? (value << shift) & (MOD_256 - 1n) : 0n);
      break;
    }
    case 0x1c: { // SHR: logical shift right (zero-fill)
      deductGas();
      const shift = pop(), value = pop();
      push(shift < 256n ? value >> shift : 0n);
      break;
    }
    case 0x1d: { // SAR: arithmetic shift right (sign-extending)
      deductGas();
      const shift = pop(), value = pop();
      const isNegative = value >= 2n ** 255n;
      if (shift >= 256n) {
        // Full shift: result is all-ones (-1) if negative, else 0
        push(isNegative ? MOD_256 - 1n : 0n);
        break;
      }
      const shifted = value >> shift;
      // If negative, fill the vacated high bits with 1s
      push(isNegative ? shifted | ((MOD_256 - 1n) ^ ((MOD_256 - 1n) >> shift)) : shifted);
      break;
    }

    default:
      return false;
  }
  return true;
}
