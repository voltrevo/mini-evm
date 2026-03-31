import { evmExecute, type EvmResult } from "./evm_execute.ts";
import { keccak256 } from "./keccak256.ts";

Deno.test("evmExecute: model tests (basic, empty, halt, gas, stack limits)", () => {
  const r1 = evmExecute({ code: new Uint8Array([0x60, 0x42, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3]) });
  if (!r1.success) throw new Error("exec-basic: expected success");
  if (r1.returnData.length !== 32) throw new Error("exec-basic: expected 32 bytes");
  if (r1.returnData[31] !== 0x42) throw new Error("exec-basic: expected last byte 0x42");
  const r2 = evmExecute({ code: new Uint8Array(0) });
  if (!r2.success || r2.returnData.length !== 0 || r2.gasUsed !== 0n) throw new Error("exec-empty");
  const r3 = evmExecute({ code: new Uint8Array([0x00]) });
  if (!r3.success || r3.returnData.length !== 0) throw new Error("halt-stop");
  const r4 = evmExecute({ code: new Uint8Array([0xfe]), gas: 1000000n });
  if (r4.success || r4.gasUsed !== 1000000n) throw new Error("halt-invalid");
  const r5 = evmExecute({ code: new Uint8Array([0x60, 0x01]) });
  if (!r5.success) throw new Error("halt-pcend");
  const r6 = evmExecute({ code: new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x01, 0x50, 0x00]) });
  if (r6.gasUsed !== 11n) throw new Error(`gas-simple: ${r6.gasUsed}`);
  const r7 = evmExecute({ code: new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x01]), gas: 5n });
  if (r7.success) throw new Error("gas-oog: expected failure");
  const r8 = evmExecute({ code: new Uint8Array([0x60, 0x42, 0x60, 0x00, 0x52]) });
  if (r8.gasUsed !== 12n) throw new Error(`gas-memory: ${r8.gasUsed}`);
  const code9 = new Uint8Array(1025 * 2 + 1);
  for (let i = 0; i < 1025; i++) { code9[i * 2] = 0x60; code9[i * 2 + 1] = 0x01; }
  code9[1025 * 2] = 0x00;
  if (evmExecute({ code: code9 }).success) throw new Error("stack-overflow: expected failure");
  if (evmExecute({ code: new Uint8Array([0x50]) }).success) throw new Error("stack-underflow: expected failure");
});

Deno.test("evmExecute: control flow (stop, jump, jumpi, pc, return, revert, invalid)", () => {
  const h = (s: string) => new Uint8Array(s.match(/../g)!.map((x) => parseInt(x, 16)));
  if (!evmExecute({ code: h("00") }).success) throw new Error("stop-basic");
  if (!evmExecute({ code: h("600456fe5b00") }).success) throw new Error("jump-basic");
  if (evmExecute({ code: h("60035600") }).success) throw new Error("jump-bad");
  if (!evmExecute({ code: h("6001600757fefe5b00") }).success) throw new Error("jumpi-taken");
  if (evmExecute({ code: h("6000600757fefe5b00") }).success) throw new Error("jumpi-skip");
  const rpc0 = evmExecute({ code: new Uint8Array([0x58, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3]) });
  if (rpc0.returnData[31] !== 0) throw new Error(`pc-basic: ${rpc0.returnData[31]}`);
  const rpc3 = evmExecute({ code: new Uint8Array([0x60, 0x00, 0x50, 0x58, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3]) });
  if (rpc3.returnData[31] !== 3) throw new Error(`pc-offset: ${rpc3.returnData[31]}`);
  const rret = evmExecute({ code: h("604260005260206000f3") });
  if (!rret.success || rret.returnData[31] !== 0x42) throw new Error("return-basic");
  const rpart = evmExecute({ code: new Uint8Array([0x60, 0xab, 0x60, 0x1f, 0x53, 0x60, 0x01, 0x60, 0x1f, 0xf3]) });
  if (!rpart.success || rpart.returnData.length !== 1 || rpart.returnData[0] !== 0xab) throw new Error("return-partial");
  const rrev = evmExecute({ code: h("60006000fd") });
  if (rrev.success || rrev.returnData.length !== 0 || rrev.gasUsed !== 6n) throw new Error("revert-basic");
  if (evmExecute({ code: h("fe"), gas: 1000000n }).gasUsed !== 1000000n) throw new Error("invalid-gas");
});

Deno.test("evmExecute: stack ops (PUSH1-32, POP, DUP, SWAP)", () => {
  const ret32 = (code: Uint8Array): bigint => {
    const r = evmExecute({ code });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n;
    for (let i = 0; i < 32; i++) v = v * 256n + BigInt(r.returnData[i]);
    return v;
  };
  const store0ret = [0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (ret32(new Uint8Array([0x60, 0x42, ...store0ret])) !== 66n) throw new Error("push1");
  if (ret32(new Uint8Array([0x61, 0x01, 0x00, ...store0ret])) !== 256n) throw new Error("push2");
  const code32 = new Uint8Array([0x7f, ...Array(32).fill(0xff), ...store0ret]);
  if (ret32(code32) !== (2n ** 256n - 1n)) throw new Error("push32");
  if (ret32(new Uint8Array([0x63, 0x00, 0x00, 0x01, 0x00, ...store0ret])) !== 256n) throw new Error("push-pad");
  if (ret32(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x50, ...store0ret])) !== 1n) throw new Error("pop");
  if (ret32(new Uint8Array([0x60, 0x05, 0x80, ...store0ret])) !== 5n) throw new Error("dup1");
  if (ret32(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x81, ...store0ret])) !== 1n) throw new Error("dup2");
  if (ret32(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x90, ...store0ret])) !== 1n) throw new Error("swap1");
  if (ret32(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x60, 0x03, 0x91, ...store0ret])) !== 1n) throw new Error("swap2");
});

Deno.test("evmExecute: arithmetic via bytecode (ADD/SUB/MUL/DIV/MOD/SDIV/SMOD)", () => {
  const M = 2n ** 256n;
  const sr = [0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const p1 = (v: number) => [0x60, v];
  const p32 = (v: bigint) => {
    const b = [0x7f]; for (let i = 31; i >= 0; i--) b.push(Number((v >> BigInt(i * 8)) & 0xffn)); return b;
  };
  const run = (code: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(code) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };
  if (run([...p1(5), ...p1(3), 0x01, ...sr]) !== 8n) throw new Error("add-basic");
  if (run([...p1(1), ...p32(M - 1n), 0x01, ...sr]) !== 0n) throw new Error("add-wrap");
  if (run([...p1(3), ...p1(10), 0x03, ...sr]) !== 7n) throw new Error("sub-basic");
  if (run([...p1(1), ...p1(0), 0x03, ...sr]) !== M - 1n) throw new Error("sub-wrap");
  if (run([...p1(6), ...p1(7), 0x02, ...sr]) !== 42n) throw new Error("mul-basic");
  if (run([...p32(2n ** 128n), ...p32(2n ** 128n), 0x02, ...sr]) !== 0n) throw new Error("mul-large");
  if (run([...p1(3), ...p1(10), 0x04, ...sr]) !== 3n) throw new Error("div-basic");
  if (run([...p1(0), ...p1(10), 0x04, ...sr]) !== 0n) throw new Error("div-zero");
  if (run([...p1(3), ...p1(10), 0x06, ...sr]) !== 1n) throw new Error("mod-basic");
  if (run([...p1(0), ...p1(10), 0x06, ...sr]) !== 0n) throw new Error("mod-zero");
  if (run([...p1(3), ...p32(M - 10n), 0x05, ...sr]) !== M - 3n) throw new Error("sdiv-basic");
  if (run([...p32(M - 1n), ...p32(2n ** 255n), 0x05, ...sr]) !== 2n ** 255n) throw new Error("sdiv-minmax");
  if (run([...p1(3), ...p32(M - 10n), 0x07, ...sr]) !== M - 1n) throw new Error("smod-neg");
});

Deno.test("evmExecute: ADDMOD/MULMOD/EXP/SIGNEXTEND via bytecode", () => {
  const M = 2n ** 256n;
  const sr = [0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const p1 = (v: number) => [0x60, v];
  const p32 = (v: bigint) => {
    const b = [0x7f]; for (let i = 31; i >= 0; i--) b.push(Number((v >> BigInt(i * 8)) & 0xffn)); return b;
  };
  const run = (code: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(code) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };
  if (run([...p1(8), ...p1(10), ...p1(10), 0x08, ...sr]) !== 4n) throw new Error("addmod-basic");
  if (run([...p32(M - 1n), ...p1(2), ...p32(M - 1n), 0x08, ...sr]) !== 2n) throw new Error("addmod-big");
  if (run([...p1(8), ...p1(10), ...p1(10), 0x09, ...sr]) !== 4n) throw new Error("mulmod-basic");
  if (run([...p1(10), ...p1(2), 0x0a, ...sr]) !== 1024n) throw new Error("exp-basic");
  if (run([...p1(0), ...p1(0), 0x0a, ...sr]) !== 1n) throw new Error("exp-zero");
  if (run([...p1(0), 0x61, 0x01, 0x00, ...p1(2), 0x0a, ...sr]) !== 0n) throw new Error("exp-large");
  if (run([...p1(0xff), ...p1(0), 0x0b, ...sr]) !== M - 1n) throw new Error("sext-basic");
  if (run([...p1(0x7f), ...p1(0), 0x0b, ...sr]) !== 0x7fn) throw new Error("sext-pos");
  if (run([0x61, 0x01, 0x80, ...p1(1), 0x0b, ...sr]) !== 0x0180n) throw new Error("sext-wide");
});

Deno.test("evmExecute: control flow edge cases (OOG, underflow, bad jumpi, invalid opcode)", () => {
  const run = (c: number[], gas?: bigint) => evmExecute({ code: new Uint8Array(c), gas });
  if (run([0x60, 0x00, 0x56], 5n).success) throw new Error("jump-oog");
  if (run([0x56]).success) throw new Error("jump-underflow");
  if (run([0x60, 0x01, 0x60, 0x00, 0x57]).success) throw new Error("jumpi-bad-dest");
  if (run([0x57]).success) throw new Error("jumpi-underflow");
  if (run([0xf3]).success) throw new Error("return-underflow");
  if (run([0xfd]).success) throw new Error("revert-underflow");
  const r = run([0xf0], 1000n);
  if (r.success || r.gasUsed !== 1000n) throw new Error(`unrecognized: ${r.gasUsed}`);
  if (run([0x58], 1n).success) throw new Error("pc-oog");
  if (run([0x5b], 0n).success) throw new Error("jumpdest-oog");
});

Deno.test("evmExecute: stress tests (factorial, counter, signed, memcpy, modexp)", () => {
  const rv = (c: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(c) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };
  const M = 2n ** 256n;
  const fact = [0x60, 0x01, 0x60, 0x00, 0x52, 0x60, 0x05, 0x5b, 0x80, 0x60, 0x00, 0x51, 0x02, 0x60, 0x00, 0x52, 0x60, 0x01, 0x90, 0x03, 0x80, 0x15, 0x60, 0x1c, 0x57, 0x60, 0x07, 0x56, 0x5b, 0x50, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(fact) !== 120n) throw new Error("factorial");
  const cnt = [0x60, 0x00, 0x5b, 0x60, 0x01, 0x01, 0x80, 0x60, 0x0a, 0x14, 0x60, 0x10, 0x57, 0x60, 0x02, 0x56, 0x5b, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(cnt) !== 10n) throw new Error("counter");
  const n100 = Array.from({ length: 32 }, (_, i) => Number(((M - 100n) >> (BigInt((31 - i) * 8))) & 0xffn));
  const sig = [0x60, 0x07, 0x7f, ...n100, 0x05, 0x60, 0x00, 0x90, 0x12, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(sig) !== 1n) throw new Error("signed");
  const mcp = [0x60, 0x40, 0x60, 0x00, 0x60, 0x00, 0x37, 0x60, 0x40, 0x60, 0x00, 0xf3];
  const cd = new Uint8Array(64); for (let i = 0; i < 64; i++) cd[i] = i;
  const mr = evmExecute({ code: new Uint8Array(mcp), calldata: cd });
  if (!mr.success || mr.returnData.length !== 64 || !mr.returnData.every((b, i) => b === i)) throw new Error("memcpy");
  const mex = [0x60, 0x03, 0x60, 0x00, 0x52, 0x60, 0x0c, 0x5b, 0x60, 0x64, 0x60, 0x03, 0x60, 0x00, 0x51, 0x09, 0x60, 0x00, 0x52, 0x60, 0x01, 0x90, 0x03, 0x80, 0x15, 0x60, 0x1f, 0x57, 0x60, 0x07, 0x56, 0x5b, 0x50, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(mex) !== 23n) throw new Error("modexp");
});

Deno.test("evmExecute: stress tests (fib, dispatch, keccak, stack-deep)", () => {
  const rv = (c: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(c) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };
  const fib = [0x60, 0x00, 0x60, 0x00, 0x52, 0x60, 0x01, 0x60, 0x20, 0x52, 0x60, 0x0a, 0x5b, 0x60, 0x00, 0x51, 0x60, 0x20, 0x51, 0x01, 0x60, 0x20, 0x51, 0x60, 0x00, 0x52, 0x60, 0x20, 0x52, 0x60, 0x01, 0x90, 0x03, 0x80, 0x15, 0x60, 0x29, 0x57, 0x60, 0x0c, 0x56, 0x5b, 0x50, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(fib) !== 55n) throw new Error("fib");
  const sr = [0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const deep: number[] = [];
  for (let i = 1; i <= 16; i++) { deep.push(0x60, i); }
  deep.push(0x8f, ...sr);
  if (rv(deep) !== 1n) throw new Error("deep-dup16");
  const disp = [0x60, 0x00, 0x35, 0x60, 0xe0, 0x1c, 0x80, 0x63, 0xa9, 0x05, 0x9c, 0xbb, 0x14, 0x60, 0x1f, 0x57, 0x80, 0x63, 0x70, 0xa0, 0x82, 0x31, 0x14, 0x60, 0x2b, 0x57, 0x60, 0x00, 0x60, 0x00, 0xfd, 0x5b, 0x50, 0x60, 0x01, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3, 0x5b, 0x50, 0x60, 0x2a, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const mkcd = (sel: number[]) => new Uint8Array([...sel, ...new Array(28).fill(0)]);
  const rt = evmExecute({ code: new Uint8Array(disp), calldata: mkcd([0xa9, 0x05, 0x9c, 0xbb]) });
  if (!rt.success || rt.returnData[31] !== 1) throw new Error("dispatch-transfer");
  const rb = evmExecute({ code: new Uint8Array(disp), calldata: mkcd([0x70, 0xa0, 0x82, 0x31]) });
  if (!rb.success || rb.returnData[31] !== 0x2a) throw new Error("dispatch-balanceof");
  const ru = evmExecute({ code: new Uint8Array(disp), calldata: mkcd([0xde, 0xad, 0xbe, 0xef]) });
  if (ru.success) throw new Error("dispatch-unknown");
  const kcode = [0x60, 0x04, 0x60, 0x00, 0x60, 0x00, 0x37, 0x60, 0x04, 0x60, 0x00, 0x20, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const deadbeef = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
  const rk = evmExecute({ code: new Uint8Array(kcode), calldata: deadbeef });
  if (!rk.success) throw new Error("keccak-run");
  const exp = keccak256(deadbeef);
  if (!rk.returnData.every((b, i) => b === exp[i])) throw new Error("keccak-hash");
});
