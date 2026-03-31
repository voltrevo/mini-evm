import { evmArith } from "./evm_arith.ts";

const M = 2n ** 256n;

Deno.test("evmArith: ADD/SUB/MUL/DIV/SDIV/MOD/SMOD/ADDMOD/MULMOD/EXP/SIGNEXTEND", () => {
  type EC = { s: bigint[]; g: bigint; ok: boolean };
  const ec = (stack: bigint[]): EC => ({ s: [...stack], g: 1000n, ok: true });
  const top = (e: EC) => e.s[e.s.length - 1];
  const chk = (op: number, stack: bigint[], expected: bigint, desc: string) => {
    const e = ec(stack);
    evmArith(op, e);
    if (!e.ok) throw new Error(desc + ": err");
    if (top(e) !== expected) throw new Error(desc + ": got " + top(e) + " want " + expected);
  };
  chk(0x01, [3n, 5n], 8n, "ADD basic");
  chk(0x01, [1n, M - 1n], 0n, "ADD wrap");
  chk(0x03, [3n, 10n], 7n, "SUB 10-3=7");
  chk(0x03, [1n, 0n], M - 1n, "SUB 0-1 wraps");
  chk(0x02, [6n, 7n], 42n, "MUL 7*6");
  chk(0x02, [2n ** 128n, 2n ** 128n], 0n, "MUL overflow");
  chk(0x04, [3n, 10n], 3n, "DIV 10/3");
  chk(0x04, [0n, 10n], 0n, "DIV by 0");
  chk(0x05, [3n, M - 10n], M - 3n, "SDIV -10/3=-3");
  chk(0x05, [M - 1n, 2n ** 255n], 2n ** 255n, "SDIV MIN/-1=MIN");
  chk(0x06, [3n, 10n], 1n, "MOD 10%3=1");
  chk(0x06, [0n, 10n], 0n, "MOD by 0");
  chk(0x07, [3n, M - 10n], M - 1n, "SMOD -10%3=-1");
  chk(0x08, [8n, 10n, 10n], 4n, "ADDMOD 20%8=4");
  chk(0x08, [M - 1n, 2n, M - 1n], 2n, "ADDMOD big");
  chk(0x09, [8n, 10n, 10n], 4n, "MULMOD 100%8=4");
  chk(0x0a, [10n, 2n], 1024n, "EXP 2^10");
  chk(0x0a, [0n, 0n], 1n, "EXP 0^0=1");
  chk(0x0a, [256n, 2n], 0n, "EXP 2^256=0");
  chk(0x0b, [0xffn, 0n], M - 1n, "SEXT(0,0xff)");
  chk(0x0b, [0x7fn, 0n], 0x7fn, "SEXT(0,0x7f)");
  chk(0x0b, [0x0180n, 1n], 0x0180n, "SEXT(1,0x0180)");
  const e2 = ec([]);
  const r = evmArith(0x00, e2);
  if (r) throw new Error("should return false for STOP");
});

Deno.test("evmArith: EXP gas = 10 + 50*byteLen(exp)", () => {
  const chkGas = (exp: bigint, a: bigint, expectedGas: bigint, desc: string) => {
    const g0 = 10000n;
    const ec = { s: [exp, a], g: g0, ok: true };
    evmArith(0x0a, ec);
    if (!ec.ok) throw new Error(desc + ": err");
    const used = g0 - ec.g;
    if (used !== expectedGas) throw new Error(desc + ": gas used " + used + " want " + expectedGas);
  };
  chkGas(0n, 2n, 10n, "EXP b=0 gas=10");
  chkGas(10n, 2n, 60n, "EXP b=10 gas=60");
  chkGas(255n, 3n, 60n, "EXP b=255 gas=60");
  chkGas(256n, 2n, 110n, "EXP b=256 gas=110");
  chkGas(65535n, 2n, 110n, "EXP b=65535 gas=110");
  const e2 = { s: [10n, 2n], g: 5n, ok: true };
  evmArith(0x0a, e2);
  if (e2.ok) throw new Error("should OOG");
});

Deno.test("evmArith: stack under/overflow, zero divisors, SIGNEXTEND b>=31", () => {
  const e1 = { s: [1n], g: 1000n, ok: true };
  evmArith(0x01, e1);
  if (e1.ok) throw new Error("underflow should set ok=false");
  const big = new Array(1026).fill(0n);
  const e2 = { s: big, g: 1000n, ok: true };
  evmArith(0x01, e2);
  if (e2.ok) throw new Error("overflow should set ok=false");
  { const e = { s: [0n, 10n], g: 1000n, ok: true }; evmArith(0x05, e); if (e.s[0] !== 0n) throw new Error("SDIV/0!=0"); }
  { const e = { s: [0n, 10n], g: 1000n, ok: true }; evmArith(0x07, e); if (e.s[0] !== 0n) throw new Error("SMOD/0!=0"); }
  { const e = { s: [0n, 10n, 10n], g: 1000n, ok: true }; evmArith(0x08, e); if (e.s[0] !== 0n) throw new Error("ADDMOD N=0!=0"); }
  { const e = { s: [0n, 10n, 10n], g: 1000n, ok: true }; evmArith(0x09, e); if (e.s[0] !== 0n) throw new Error("MULMOD N=0!=0"); }
  { const e = { s: [0xffn, 31n], g: 1000n, ok: true }; evmArith(0x0b, e); if (e.s[0] !== 0xffn) throw new Error("SEXT b=31"); }
  { const e = { s: [M - 1n, 100n], g: 1000n, ok: true }; evmArith(0x0b, e); if (e.s[0] !== M - 1n) throw new Error("SEXT b=100"); }
});
