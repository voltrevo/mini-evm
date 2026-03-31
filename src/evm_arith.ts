// EVM arithmetic opcodes 0x01-0x0b (ADD..SIGNEXTEND). Returns false if not handled.
const M = 2n ** 256n;
const u = (x: bigint) => ((x % M) + M) % M;
const ts = (x: bigint) => x >= 2n ** 255n ? x - M : x;
export type EC = { s: bigint[]; g: bigint; ok: boolean };
export function evmArith(op: number, ec: EC): boolean {
  const pop = (): bigint => {
    if (!ec.s.length) {
      ec.ok = false;
      return 0n;
    }
    return ec.s.pop()!;
  };
  const push = (v: bigint) => {
    if (ec.s.length >= 1024) ec.ok = false;
    else ec.s.push(u(v));
  };
  const g = (n: bigint) => {
    if ((ec.g -= n) < 0n) ec.ok = false;
  };
  switch (op) {
    case 0x01:
      g(3n);
      push(pop() + pop());
      break;
    case 0x02:
      g(5n);
      push(pop() * pop());
      break;
    case 0x03: {
      g(3n);
      const a = pop(), b = pop();
      push(a - b);
      break;
    }
    case 0x04: {
      g(5n);
      const a = pop(), b = pop();
      push(b ? a / b : 0n);
      break;
    }
    case 0x05: {
      g(5n);
      const a = pop(), b = pop();
      push(b ? u(ts(a) / ts(b)) : 0n);
      break;
    }
    case 0x06: {
      g(5n);
      const a = pop(), b = pop();
      push(b ? a % b : 0n);
      break;
    }
    case 0x07: {
      g(5n);
      const a = pop(), b = pop();
      push(b ? u(ts(a) % ts(b)) : 0n);
      break;
    }
    case 0x08: {
      g(8n);
      const a = pop(), b = pop(), n = pop();
      push(n ? (a + b) % n : 0n);
      break;
    }
    case 0x09: {
      g(8n);
      const a = pop(), b = pop(), n = pop();
      push(n ? (a * b) % n : 0n);
      break;
    }
    case 0x0a: {
      g(10n);
      const a = pop(), b = pop();
      const bl = b ? BigInt(Math.ceil(b.toString(16).length / 2)) : 0n;
      g(50n * bl);
      push(b ? u(a ** b) : 1n);
      break;
    }
    case 0x0b: {
      g(5n);
      const b = pop(), x = pop();
      if (b < 31n) {
        const bit = b * 8n + 7n, msk = (1n << bit) - 1n;
        push(x >> bit & 1n ? x | ~msk : x & msk);
      } else push(x);
      break;
    }
    default:
      return false;
  }
  return true;
}
