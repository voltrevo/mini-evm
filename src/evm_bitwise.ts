// EVM comparison and bitwise opcodes 0x10-0x1d (LT, GT, SLT, SGT, EQ, ISZERO,
// AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR). Returns false if opcode not handled.
// All opcodes cost 3 gas. Stack: last element is top (Array.pop() = top).
export type EC = { s: bigint[]; g: bigint; ok: boolean };
export function evmBitwise(op: number, ec: EC): boolean {
  const M = 2n ** 256n;
  const pop = (): bigint => {
    if (!ec.s.length) {
      ec.ok = false;
      return 0n;
    }
    return ec.s.pop()!;
  };
  const push = (v: bigint) => {
    if (ec.s.length >= 1024) ec.ok = false;
    else ec.s.push(v);
  };
  const g = () => {
    if ((ec.g -= 3n) < 0n) ec.ok = false;
  };
  const ts = (x: bigint) => x >= 2n ** 255n ? x - M : x;
  switch (op) {
    case 0x10: {
      g();
      const a = pop(), b = pop();
      push(a < b ? 1n : 0n);
      break;
    }
    case 0x11: {
      g();
      const a = pop(), b = pop();
      push(a > b ? 1n : 0n);
      break;
    }
    case 0x12: {
      g();
      const a = pop(), b = pop();
      push(ts(a) < ts(b) ? 1n : 0n);
      break;
    }
    case 0x13: {
      g();
      const a = pop(), b = pop();
      push(ts(a) > ts(b) ? 1n : 0n);
      break;
    }
    case 0x14: {
      g();
      const a = pop(), b = pop();
      push(a === b ? 1n : 0n);
      break;
    }
    case 0x15: {
      g();
      push(pop() === 0n ? 1n : 0n);
      break;
    }
    case 0x16: {
      g();
      const a = pop(), b = pop();
      push(a & b);
      break;
    }
    case 0x17: {
      g();
      const a = pop(), b = pop();
      push(a | b);
      break;
    }
    case 0x18: {
      g();
      const a = pop(), b = pop();
      push(a ^ b);
      break;
    }
    case 0x19: {
      g();
      push(M - 1n - pop());
      break;
    }
    case 0x1a: {
      g();
      const i = pop(), x = pop();
      push(i < 32n ? (x >> (248n - i * 8n)) & 0xffn : 0n);
      break;
    }
    case 0x1b: {
      g();
      const s = pop(), v = pop();
      push(s < 256n ? (v << s) & (M - 1n) : 0n);
      break;
    }
    case 0x1c: {
      g();
      const s = pop(), v = pop();
      push(s < 256n ? v >> s : 0n);
      break;
    }
    case 0x1d: {
      g();
      const s = pop(), v = pop();
      const neg = v >= 2n ** 255n;
      if (s >= 256n) {
        push(neg ? M - 1n : 0n);
        break;
      }
      const r = v >> s;
      push(neg ? r | ((M - 1n) ^ ((M - 1n) >> s)) : r);
      break;
    }
    default:
      return false;
  }
  return true;
}
