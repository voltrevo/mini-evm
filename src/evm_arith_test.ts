// Tests for EVM arithmetic opcodes (evmArith).
// All expected values verified against Python3 / EVM spec.

import { type EC, evmArith } from "./evm_arith.ts";

const MOD_256 = 2n ** 256n;

/** Create an execution context with the given stack and plenty of gas. */
function makeCtx(stack: bigint[], gas = 1000n): EC {
  return { stack: [...stack], gas, ok: true };
}

/** Run an opcode and assert the top-of-stack result. */
function assertResult(op: number, stack: bigint[], expected: bigint, desc: string) {
  const ctx = makeCtx(stack);
  evmArith(op, ctx);
  if (!ctx.ok) throw new Error(desc + ": failed");
  const top = ctx.stack[ctx.stack.length - 1];
  if (top !== expected) throw new Error(desc + ": got " + top + " want " + expected);
}

Deno.test("evmArith: all opcodes (ADD through SIGNEXTEND)", () => {
  // ADD: unsigned addition, wrapping mod 2^256
  assertResult(0x01, [3n, 5n], 8n, "ADD basic");
  assertResult(0x01, [1n, MOD_256 - 1n], 0n, "ADD wrap");

  // SUB: a - b (top=a, second=b). Stack [3, 10] → pop a=10, b=3, 10-3=7
  assertResult(0x03, [3n, 10n], 7n, "SUB 10-3=7");
  assertResult(0x03, [1n, 0n], MOD_256 - 1n, "SUB 0-1 wraps");

  // MUL: unsigned multiplication, wrapping mod 2^256
  assertResult(0x02, [6n, 7n], 42n, "MUL 7*6");
  assertResult(0x02, [2n ** 128n, 2n ** 128n], 0n, "MUL overflow");

  // DIV: unsigned division, 0 if divisor is 0
  assertResult(0x04, [3n, 10n], 3n, "DIV 10/3");
  assertResult(0x04, [0n, 10n], 0n, "DIV by 0");

  // SDIV: signed division using two's complement
  assertResult(0x05, [3n, MOD_256 - 10n], MOD_256 - 3n, "SDIV -10/3=-3");
  assertResult(0x05, [MOD_256 - 1n, 2n ** 255n], 2n ** 255n, "SDIV MIN/-1=MIN");

  // MOD: unsigned modulo, 0 if divisor is 0
  assertResult(0x06, [3n, 10n], 1n, "MOD 10%3=1");
  assertResult(0x06, [0n, 10n], 0n, "MOD by 0");

  // SMOD: signed modulo — result takes sign of dividend
  assertResult(0x07, [3n, MOD_256 - 10n], MOD_256 - 1n, "SMOD -10%3=-1");

  // ADDMOD: (a + b) % N without intermediate overflow. N=0 → 0.
  assertResult(0x08, [8n, 10n, 10n], 4n, "ADDMOD 20%8=4");
  assertResult(0x08, [MOD_256 - 1n, 2n, MOD_256 - 1n], 2n, "ADDMOD big");

  // MULMOD: (a * b) % N without intermediate overflow. N=0 → 0.
  assertResult(0x09, [8n, 10n, 10n], 4n, "MULMOD 100%8=4");

  // EXP: base ** exp (mod 2^256). 0^0 = 1 per EVM spec.
  assertResult(0x0a, [10n, 2n], 1024n, "EXP 2^10");
  assertResult(0x0a, [0n, 0n], 1n, "EXP 0^0=1");
  assertResult(0x0a, [256n, 2n], 0n, "EXP 2^256=0 (wraps)");

  // SIGNEXTEND: extend sign bit at byte position b into higher bits
  assertResult(0x0b, [0xffn, 0n], MOD_256 - 1n, "SEXT(0,0xff) → -1");
  assertResult(0x0b, [0x7fn, 0n], 0x7fn, "SEXT(0,0x7f) → +127");
  assertResult(0x0b, [0x0180n, 1n], 0x0180n, "SEXT(1,0x0180) → no change");

  // Unknown opcode returns false without modifying state
  const ctx = makeCtx([]);
  if (evmArith(0x00, ctx)) throw new Error("should return false for unknown opcode");
});

Deno.test("evmArith: EXP gas = 10 + 50 * byteLen(exponent)", () => {
  const checkGas = (exp: bigint, base: bigint, expectedGas: bigint, desc: string) => {
    const initialGas = 10000n;
    const ctx: EC = { stack: [exp, base], gas: initialGas, ok: true };
    evmArith(0x0a, ctx);
    if (!ctx.ok) throw new Error(desc + ": failed");
    const gasUsed = initialGas - ctx.gas;
    if (gasUsed !== expectedGas) throw new Error(desc + ": gas used " + gasUsed + " want " + expectedGas);
  };

  checkGas(0n, 2n, 10n, "exp=0: no dynamic cost");
  checkGas(10n, 2n, 60n, "exp=10 (1 byte): 10+50=60");
  checkGas(255n, 3n, 60n, "exp=255 (1 byte): 10+50=60");
  checkGas(256n, 2n, 110n, "exp=256 (2 bytes): 10+100=110");
  checkGas(65535n, 2n, 110n, "exp=65535 (2 bytes): 10+100=110");

  // OOG: EXP with only 5 gas (needs at least 60 for exp=10)
  const oogCtx: EC = { stack: [10n, 2n], gas: 5n, ok: true };
  evmArith(0x0a, oogCtx);
  if (oogCtx.ok) throw new Error("should OOG");
});

Deno.test("evmArith: error cases (underflow, overflow, zero divisors)", () => {
  // Stack underflow: ADD needs 2 items, only 1 on stack
  const underflow = makeCtx([1n]);
  evmArith(0x01, underflow);
  if (underflow.ok) throw new Error("underflow should fail");

  // Stack overflow: 1026 items → pop 2 = 1024, push 1 → 1024 >= 1024 limit
  const overflow = makeCtx(new Array(1026).fill(0n));
  evmArith(0x01, overflow);
  if (overflow.ok) throw new Error("overflow should fail");

  // Zero divisors return 0 (not an error)
  const sdivZero = makeCtx([0n, 10n]);
  evmArith(0x05, sdivZero);
  if (sdivZero.stack[0] !== 0n) throw new Error("SDIV by 0 should return 0");

  const smodZero = makeCtx([0n, 10n]);
  evmArith(0x07, smodZero);
  if (smodZero.stack[0] !== 0n) throw new Error("SMOD by 0 should return 0");

  const addmodZero = makeCtx([0n, 10n, 10n]);
  evmArith(0x08, addmodZero);
  if (addmodZero.stack[0] !== 0n) throw new Error("ADDMOD N=0 should return 0");

  const mulmodZero = makeCtx([0n, 10n, 10n]);
  evmArith(0x09, mulmodZero);
  if (mulmodZero.stack[0] !== 0n) throw new Error("MULMOD N=0 should return 0");

  // SIGNEXTEND with b >= 31: value is returned unchanged
  const sext31 = makeCtx([0xffn, 31n]);
  evmArith(0x0b, sext31);
  if (sext31.stack[0] !== 0xffn) throw new Error("SEXT b=31 should not extend");

  const sext100 = makeCtx([MOD_256 - 1n, 100n]);
  evmArith(0x0b, sext100);
  if (sext100.stack[0] !== MOD_256 - 1n) throw new Error("SEXT b=100 should not extend");
});
