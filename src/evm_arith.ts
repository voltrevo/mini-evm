// EVM arithmetic opcodes 0x01-0x0b:
// ADD, MUL, SUB, DIV, SDIV, MOD, SMOD, ADDMOD, MULMOD, EXP, SIGNEXTEND.
//
// All arithmetic wraps modulo 2^256 (unsigned). Signed opcodes (SDIV, SMOD,
// SIGNEXTEND) interpret values as two's complement: values >= 2^255 are negative.
//
// Gas costs: ADD/SUB = 3, MUL/DIV/SDIV/MOD/SMOD = 5, ADDMOD/MULMOD = 8,
// EXP = 10 + 50 * byte_length(exponent), SIGNEXTEND = 5.
//
// Returns false if the opcode is not in this module's range.

/** 2^256 — the modulus for unsigned 256-bit arithmetic. */
const MOD_256 = 2n ** 256n;

/** Wrap a bigint to unsigned 256-bit range [0, 2^256). */
const toUnsigned = (x: bigint) => ((x % MOD_256) + MOD_256) % MOD_256;

/** Interpret a uint256 as a signed two's complement value. */
const toSigned = (x: bigint) => x >= 2n ** 255n ? x - MOD_256 : x;

export type EC = { stack: bigint[]; gas: bigint; ok: boolean };

export function evmArith(op: number, ctx: EC): boolean {
  const pop = (): bigint => {
    if (!ctx.stack.length) {
      ctx.ok = false;
      return 0n;
    }
    return ctx.stack.pop()!;
  };

  /** Push a value, wrapping to uint256. Fails if stack would exceed 1024. */
  const push = (value: bigint) => {
    if (ctx.stack.length >= 1024) ctx.ok = false;
    else ctx.stack.push(toUnsigned(value));
  };

  const deductGas = (amount: bigint) => {
    if ((ctx.gas -= amount) < 0n) ctx.ok = false;
  };

  switch (op) {
    case 0x01: // ADD: a + b (mod 2^256)
      deductGas(3n);
      push(pop() + pop());
      break;

    case 0x02: // MUL: a * b (mod 2^256)
      deductGas(5n);
      push(pop() * pop());
      break;

    case 0x03: { // SUB: a - b (mod 2^256)
      deductGas(3n);
      const a = pop(), b = pop();
      push(a - b);
      break;
    }

    case 0x04: { // DIV: a / b (unsigned), 0 if b == 0
      deductGas(5n);
      const a = pop(), b = pop();
      push(b ? a / b : 0n);
      break;
    }

    case 0x05: { // SDIV: signed(a) / signed(b), 0 if b == 0
      deductGas(5n);
      const a = pop(), b = pop();
      push(b ? toUnsigned(toSigned(a) / toSigned(b)) : 0n);
      break;
    }

    case 0x06: { // MOD: a % b (unsigned), 0 if b == 0
      deductGas(5n);
      const a = pop(), b = pop();
      push(b ? a % b : 0n);
      break;
    }

    case 0x07: { // SMOD: signed(a) % signed(b), 0 if b == 0
      deductGas(5n);
      const a = pop(), b = pop();
      push(b ? toUnsigned(toSigned(a) % toSigned(b)) : 0n);
      break;
    }

    case 0x08: { // ADDMOD: (a + b) % N, 0 if N == 0. No intermediate overflow.
      deductGas(8n);
      const a = pop(), b = pop(), n = pop();
      push(n ? (a + b) % n : 0n);
      break;
    }

    case 0x09: { // MULMOD: (a * b) % N, 0 if N == 0. No intermediate overflow.
      deductGas(8n);
      const a = pop(), b = pop(), n = pop();
      push(n ? (a * b) % n : 0n);
      break;
    }

    case 0x0a: { // EXP: a ** b (mod 2^256). Gas = 10 + 50 * byte_length(b).
      deductGas(10n);
      const base = pop(), exp = pop();
      // Dynamic gas: 50 per byte of the exponent (0 bytes if exp == 0)
      const expByteLen = exp ? BigInt(Math.ceil(exp.toString(16).length / 2)) : 0n;
      deductGas(50n * expByteLen);
      push(exp ? toUnsigned(base ** exp) : 1n);
      break;
    }

    case 0x0b: { // SIGNEXTEND: extend the sign bit at byte position b into higher bits.
      deductGas(5n);
      const bytePos = pop(), value = pop();
      if (bytePos < 31n) {
        // The sign bit is at position (bytePos * 8 + 7)
        const signBit = bytePos * 8n + 7n;
        const lowMask = (1n << signBit) - 1n;
        // If sign bit is set, fill higher bits with 1s; otherwise clear them
        push(value >> signBit & 1n ? value | ~lowMask : value & lowMask);
      } else {
        // bytePos >= 31 means the full 256-bit value is already covered
        push(value);
      }
      break;
    }

    default:
      return false;
  }
  return true;
}
