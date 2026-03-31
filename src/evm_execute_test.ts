// Integration tests for evmExecute — the full EVM execution loop.
// These exercise opcodes end-to-end through bytecode programs rather than
// calling individual opcode modules directly.

import { evmExecute } from "./evm_execute.ts";
import { keccak256 } from "./keccak256.ts";

/** Parse a hex string into bytecode. */
const hex = (s: string) => new Uint8Array(s.match(/../g)!.map((x) => parseInt(x, 16)));

/** Run bytecode, assert success, return the top 32-byte return value as bigint. */
function runAndReturn(code: Uint8Array): bigint {
  const result = evmExecute({ code });
  if (!result.success) throw new Error("unexpected failure");
  let value = 0n;
  for (let i = 0; i < 32; i++) value = value * 256n + BigInt(result.returnData[i]);
  return value;
}

// Common bytecode suffix: MSTORE(0) then RETURN(0, 32) — stores stack top to
// memory and returns 32 bytes. Used to inspect the result of an opcode.
const STORE_AND_RETURN = [0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];

// Bytecode helpers for constructing test programs
const push1 = (v: number) => [0x60, v];
const push32 = (v: bigint) => {
  const bytes = [0x7f];
  for (let i = 31; i >= 0; i--) bytes.push(Number((v >> BigInt(i * 8)) & 0xffn));
  return bytes;
};

// ---------------------------------------------------------------------------
// Execution model
// ---------------------------------------------------------------------------

Deno.test("evmExecute: execution model (basic return, empty code, halting)", () => {
  // Basic: PUSH1 0x42, MSTORE(0), RETURN(0, 32)
  const basic = evmExecute({ code: new Uint8Array([0x60, 0x42, ...STORE_AND_RETURN]) });
  if (!basic.success) throw new Error("basic: expected success");
  if (basic.returnData.length !== 32) throw new Error("basic: expected 32 bytes");
  if (basic.returnData[31] !== 0x42) throw new Error("basic: expected 0x42");

  // Empty bytecode: implicit STOP, success, no return data, 0 gas used
  const empty = evmExecute({ code: new Uint8Array(0) });
  if (!empty.success || empty.returnData.length !== 0 || empty.gasUsed !== 0n)
    throw new Error("empty");

  // STOP opcode: success, no return data
  const stop = evmExecute({ code: new Uint8Array([0x00]) });
  if (!stop.success || stop.returnData.length !== 0) throw new Error("STOP");

  // INVALID (0xfe): failure, ALL gas consumed
  const invalid = evmExecute({ code: new Uint8Array([0xfe]), gas: 1000000n });
  if (invalid.success || invalid.gasUsed !== 1000000n) throw new Error("INVALID");

  // PC past end of bytecode: implicit STOP
  const pcEnd = evmExecute({ code: new Uint8Array([0x60, 0x01]) });
  if (!pcEnd.success) throw new Error("PC past end");
});

Deno.test("evmExecute: gas accounting", () => {
  // PUSH1 + PUSH1 + ADD + POP + STOP = 3+3+3+2+0 = 11 gas
  const simple = evmExecute({ code: new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x01, 0x50, 0x00]) });
  if (simple.gasUsed !== 11n) throw new Error(`simple gas: ${simple.gasUsed}`);

  // OOG: 5 gas, second PUSH1 needs 3 but only 2 remain
  const oog = evmExecute({ code: new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x01]), gas: 5n });
  if (oog.success) throw new Error("OOG: expected failure");

  // Memory gas: PUSH1 + PUSH1 + MSTORE = 3+3+3(base)+3(expand) = 12
  const memGas = evmExecute({ code: new Uint8Array([0x60, 0x42, 0x60, 0x00, 0x52]) });
  if (memGas.gasUsed !== 12n) throw new Error(`memory gas: ${memGas.gasUsed}`);
});

Deno.test("evmExecute: stack limits", () => {
  // Stack overflow: 1025 pushes (limit is 1024)
  const overflowCode = new Uint8Array(1025 * 2 + 1);
  for (let i = 0; i < 1025; i++) { overflowCode[i * 2] = 0x60; overflowCode[i * 2 + 1] = 0x01; }
  overflowCode[1025 * 2] = 0x00;
  if (evmExecute({ code: overflowCode }).success) throw new Error("overflow: expected failure");

  // Stack underflow: POP on empty stack
  if (evmExecute({ code: new Uint8Array([0x50]) }).success) throw new Error("underflow: expected failure");
});

// ---------------------------------------------------------------------------
// Control flow
// ---------------------------------------------------------------------------

Deno.test("evmExecute: control flow (STOP, JUMP, JUMPI, PC, RETURN, REVERT, INVALID)", () => {
  if (!evmExecute({ code: hex("00") }).success) throw new Error("STOP");

  // JUMP: PUSH1 4, JUMP → skips INVALID at offset 3, lands on JUMPDEST, STOP
  if (!evmExecute({ code: hex("600456fe5b00") }).success) throw new Error("JUMP basic");

  // JUMP to non-JUMPDEST: fails
  if (evmExecute({ code: hex("60035600") }).success) throw new Error("JUMP bad dest");

  // JUMPI taken: condition=1, dest=7 (JUMPDEST), skips two INVALIDs
  if (!evmExecute({ code: hex("6001600757fefe5b00") }).success) throw new Error("JUMPI taken");

  // JUMPI not taken: condition=0, falls through to INVALID
  if (evmExecute({ code: hex("6000600757fefe5b00") }).success) throw new Error("JUMPI skip");

  // PC: pushes the program counter of the PC instruction itself
  const pc0 = evmExecute({ code: new Uint8Array([0x58, ...STORE_AND_RETURN]) });
  if (pc0.returnData[31] !== 0) throw new Error(`PC at offset 0: ${pc0.returnData[31]}`);

  // PC at offset 3: PUSH1 0, POP, PC
  const pc3 = evmExecute({ code: new Uint8Array([0x60, 0x00, 0x50, 0x58, ...STORE_AND_RETURN]) });
  if (pc3.returnData[31] !== 3) throw new Error(`PC at offset 3: ${pc3.returnData[31]}`);

  // RETURN: success with 32 bytes of data
  const ret = evmExecute({ code: hex("604260005260206000f3") });
  if (!ret.success || ret.returnData[31] !== 0x42) throw new Error("RETURN basic");

  // RETURN partial: MSTORE8(31, 0xab) then RETURN(31, 1)
  const retPartial = evmExecute({
    code: new Uint8Array([0x60, 0xab, 0x60, 0x1f, 0x53, 0x60, 0x01, 0x60, 0x1f, 0xf3]),
  });
  if (!retPartial.success || retPartial.returnData.length !== 1 || retPartial.returnData[0] !== 0xab)
    throw new Error("RETURN partial");

  // REVERT: failure, returns no data, gas = 6 (two PUSH1s at 3 each)
  const rev = evmExecute({ code: hex("60006000fd") });
  if (rev.success || rev.returnData.length !== 0 || rev.gasUsed !== 6n) throw new Error("REVERT");

  // INVALID: all gas consumed
  if (evmExecute({ code: hex("fe"), gas: 1000000n }).gasUsed !== 1000000n)
    throw new Error("INVALID gas");
});

Deno.test("evmExecute: control flow edge cases", () => {
  const run = (c: number[], gas?: bigint) => evmExecute({ code: new Uint8Array(c), gas });

  // JUMP OOG: PUSH1=3 gas, JUMP=8 gas. With only 5: OOG on JUMP.
  if (run([0x60, 0x00, 0x56], 5n).success) throw new Error("JUMP OOG");

  // JUMP with empty stack
  if (run([0x56]).success) throw new Error("JUMP underflow");

  // JUMPI to non-JUMPDEST: condition=1, dest=0 (which is PUSH1, not JUMPDEST)
  if (run([0x60, 0x01, 0x60, 0x00, 0x57]).success) throw new Error("JUMPI bad dest");

  // JUMPI with empty stack
  if (run([0x57]).success) throw new Error("JUMPI underflow");

  // RETURN/REVERT with empty stack
  if (run([0xf3]).success) throw new Error("RETURN underflow");
  if (run([0xfd]).success) throw new Error("REVERT underflow");

  // Unrecognized opcode 0xf0: consumes all gas
  const unrecognized = run([0xf0], 1000n);
  if (unrecognized.success || unrecognized.gasUsed !== 1000n)
    throw new Error(`unrecognized: ${unrecognized.gasUsed}`);

  // PC costs 2 gas; with only 1 → OOG
  if (run([0x58], 1n).success) throw new Error("PC OOG");

  // JUMPDEST costs 1 gas; with 0 → OOG
  if (run([0x5b], 0n).success) throw new Error("JUMPDEST OOG");
});

// ---------------------------------------------------------------------------
// Stack opcodes via bytecode
// ---------------------------------------------------------------------------

Deno.test("evmExecute: stack ops (PUSH1-32, POP, DUP, SWAP)", () => {
  if (runAndReturn(new Uint8Array([0x60, 0x42, ...STORE_AND_RETURN])) !== 66n)
    throw new Error("PUSH1 0x42");

  if (runAndReturn(new Uint8Array([0x61, 0x01, 0x00, ...STORE_AND_RETURN])) !== 256n)
    throw new Error("PUSH2 0x0100");

  if (runAndReturn(new Uint8Array([0x7f, ...Array(32).fill(0xff), ...STORE_AND_RETURN])) !== (2n ** 256n - 1n))
    throw new Error("PUSH32 max");

  // PUSH4 with leading zeros: 0x00000100 = 256
  if (runAndReturn(new Uint8Array([0x63, 0x00, 0x00, 0x01, 0x00, ...STORE_AND_RETURN])) !== 256n)
    throw new Error("PUSH4 padded");

  // POP: PUSH1 1, PUSH1 2, POP → top = 1
  if (runAndReturn(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x50, ...STORE_AND_RETURN])) !== 1n)
    throw new Error("POP");

  // DUP1: PUSH1 5, DUP1 → top = 5
  if (runAndReturn(new Uint8Array([0x60, 0x05, 0x80, ...STORE_AND_RETURN])) !== 5n)
    throw new Error("DUP1");

  // DUP2: PUSH1 1, PUSH1 2, DUP2 → top = 1 (copies 2nd from top)
  if (runAndReturn(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x81, ...STORE_AND_RETURN])) !== 1n)
    throw new Error("DUP2");

  // SWAP1: PUSH1 1, PUSH1 2, SWAP1 → top = 1
  if (runAndReturn(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x90, ...STORE_AND_RETURN])) !== 1n)
    throw new Error("SWAP1");

  // SWAP2: PUSH1 1, PUSH1 2, PUSH1 3, SWAP2 → top = 1
  if (runAndReturn(new Uint8Array([0x60, 0x01, 0x60, 0x02, 0x60, 0x03, 0x91, ...STORE_AND_RETURN])) !== 1n)
    throw new Error("SWAP2");
});

// ---------------------------------------------------------------------------
// Arithmetic via bytecode
// ---------------------------------------------------------------------------

Deno.test("evmExecute: arithmetic (ADD/SUB/MUL/DIV/MOD/SDIV/SMOD)", () => {
  const MOD_256 = 2n ** 256n;
  const run = (code: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(code) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };
  const sr = STORE_AND_RETURN;

  if (run([...push1(5), ...push1(3), 0x01, ...sr]) !== 8n) throw new Error("ADD");
  if (run([...push1(1), ...push32(MOD_256 - 1n), 0x01, ...sr]) !== 0n) throw new Error("ADD wrap");
  if (run([...push1(3), ...push1(10), 0x03, ...sr]) !== 7n) throw new Error("SUB");
  if (run([...push1(1), ...push1(0), 0x03, ...sr]) !== MOD_256 - 1n) throw new Error("SUB wrap");
  if (run([...push1(6), ...push1(7), 0x02, ...sr]) !== 42n) throw new Error("MUL");
  if (run([...push32(2n ** 128n), ...push32(2n ** 128n), 0x02, ...sr]) !== 0n) throw new Error("MUL overflow");
  if (run([...push1(3), ...push1(10), 0x04, ...sr]) !== 3n) throw new Error("DIV");
  if (run([...push1(0), ...push1(10), 0x04, ...sr]) !== 0n) throw new Error("DIV by 0");
  if (run([...push1(3), ...push1(10), 0x06, ...sr]) !== 1n) throw new Error("MOD");
  if (run([...push1(0), ...push1(10), 0x06, ...sr]) !== 0n) throw new Error("MOD by 0");
  if (run([...push1(3), ...push32(MOD_256 - 10n), 0x05, ...sr]) !== MOD_256 - 3n) throw new Error("SDIV");
  if (run([...push32(MOD_256 - 1n), ...push32(2n ** 255n), 0x05, ...sr]) !== 2n ** 255n) throw new Error("SDIV min/-1");
  if (run([...push1(3), ...push32(MOD_256 - 10n), 0x07, ...sr]) !== MOD_256 - 1n) throw new Error("SMOD");
});

Deno.test("evmExecute: ADDMOD/MULMOD/EXP/SIGNEXTEND via bytecode", () => {
  const MOD_256 = 2n ** 256n;
  const run = (code: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(code) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };
  const sr = STORE_AND_RETURN;

  if (run([...push1(8), ...push1(10), ...push1(10), 0x08, ...sr]) !== 4n) throw new Error("ADDMOD");
  if (run([...push32(MOD_256 - 1n), ...push1(2), ...push32(MOD_256 - 1n), 0x08, ...sr]) !== 2n) throw new Error("ADDMOD big");
  if (run([...push1(8), ...push1(10), ...push1(10), 0x09, ...sr]) !== 4n) throw new Error("MULMOD");
  if (run([...push1(10), ...push1(2), 0x0a, ...sr]) !== 1024n) throw new Error("EXP 2^10");
  if (run([...push1(0), ...push1(0), 0x0a, ...sr]) !== 1n) throw new Error("EXP 0^0");
  if (run([...push1(0), 0x61, 0x01, 0x00, ...push1(2), 0x0a, ...sr]) !== 0n) throw new Error("EXP 2^256");
  if (run([...push1(0xff), ...push1(0), 0x0b, ...sr]) !== MOD_256 - 1n) throw new Error("SIGNEXTEND(0,0xff)");
  if (run([...push1(0x7f), ...push1(0), 0x0b, ...sr]) !== 0x7fn) throw new Error("SIGNEXTEND(0,0x7f)");
  if (run([0x61, 0x01, 0x80, ...push1(1), 0x0b, ...sr]) !== 0x0180n) throw new Error("SIGNEXTEND(1,0x0180)");
});

// ---------------------------------------------------------------------------
// Stress tests — complete bytecode programs
// ---------------------------------------------------------------------------

Deno.test("evmExecute: stress (factorial, counter, signed, memcpy, modexp)", () => {
  const MOD_256 = 2n ** 256n;
  const rv = (c: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(c) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };

  // 5! = 120: loop multiplying counter down from 5
  const factorial = [0x60, 0x01, 0x60, 0x00, 0x52, 0x60, 0x05, 0x5b, 0x80, 0x60, 0x00, 0x51, 0x02, 0x60, 0x00, 0x52, 0x60, 0x01, 0x90, 0x03, 0x80, 0x15, 0x60, 0x1c, 0x57, 0x60, 0x07, 0x56, 0x5b, 0x50, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(factorial) !== 120n) throw new Error("factorial");

  // Counter 0→10: loop incrementing until EQ 10
  const counter = [0x60, 0x00, 0x5b, 0x60, 0x01, 0x01, 0x80, 0x60, 0x0a, 0x14, 0x60, 0x10, 0x57, 0x60, 0x02, 0x56, 0x5b, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(counter) !== 10n) throw new Error("counter");

  // Signed: SDIV(-100, 7) = -14, SLT(-14, 0) = 1
  const neg100 = Array.from({ length: 32 }, (_, i) => Number(((MOD_256 - 100n) >> (BigInt((31 - i) * 8))) & 0xffn));
  const signed = [0x60, 0x07, 0x7f, ...neg100, 0x05, 0x60, 0x00, 0x90, 0x12, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(signed) !== 1n) throw new Error("signed");

  // Memcpy: CALLDATACOPY 64 bytes then RETURN them
  const memcpyCode = [0x60, 0x40, 0x60, 0x00, 0x60, 0x00, 0x37, 0x60, 0x40, 0x60, 0x00, 0xf3];
  const calldata = new Uint8Array(64);
  for (let i = 0; i < 64; i++) calldata[i] = i;
  const memcpyResult = evmExecute({ code: new Uint8Array(memcpyCode), calldata });
  if (!memcpyResult.success || memcpyResult.returnData.length !== 64 ||
      !memcpyResult.returnData.every((b, i) => b === i))
    throw new Error("memcpy");

  // Modular exponentiation: 3^13 mod 100 = 23
  const modexp = [0x60, 0x03, 0x60, 0x00, 0x52, 0x60, 0x0c, 0x5b, 0x60, 0x64, 0x60, 0x03, 0x60, 0x00, 0x51, 0x09, 0x60, 0x00, 0x52, 0x60, 0x01, 0x90, 0x03, 0x80, 0x15, 0x60, 0x1f, 0x57, 0x60, 0x07, 0x56, 0x5b, 0x50, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(modexp) !== 23n) throw new Error("modexp");
});

Deno.test("evmExecute: stress (fibonacci, dispatch, keccak, stack-deep)", () => {
  const rv = (c: number[]): bigint => {
    const r = evmExecute({ code: new Uint8Array(c) });
    if (!r.success) throw new Error("unexpected failure");
    let v = 0n; for (const b of r.returnData) v = v * 256n + BigInt(b); return v;
  };

  // Fibonacci: fib(10) = 55 using memory slots for a and b
  const fib = [0x60, 0x00, 0x60, 0x00, 0x52, 0x60, 0x01, 0x60, 0x20, 0x52, 0x60, 0x0a, 0x5b, 0x60, 0x00, 0x51, 0x60, 0x20, 0x51, 0x01, 0x60, 0x20, 0x51, 0x60, 0x00, 0x52, 0x60, 0x20, 0x52, 0x60, 0x01, 0x90, 0x03, 0x80, 0x15, 0x60, 0x29, 0x57, 0x60, 0x0c, 0x56, 0x5b, 0x50, 0x60, 0x20, 0x60, 0x00, 0xf3];
  if (rv(fib) !== 55n) throw new Error("fibonacci");

  // Stack-deep: push 1..16, DUP16 copies bottom value (1)
  const deep: number[] = [];
  for (let i = 1; i <= 16; i++) { deep.push(0x60, i); }
  deep.push(0x8f, ...STORE_AND_RETURN); // DUP16 then store+return
  if (rv(deep) !== 1n) throw new Error("DUP16 deep");

  // Dispatch: simulates Solidity function dispatch with selector matching
  const dispatch = [0x60, 0x00, 0x35, 0x60, 0xe0, 0x1c, 0x80, 0x63, 0xa9, 0x05, 0x9c, 0xbb, 0x14, 0x60, 0x1f, 0x57, 0x80, 0x63, 0x70, 0xa0, 0x82, 0x31, 0x14, 0x60, 0x2b, 0x57, 0x60, 0x00, 0x60, 0x00, 0xfd, 0x5b, 0x50, 0x60, 0x01, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3, 0x5b, 0x50, 0x60, 0x2a, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const makeCalldata = (sel: number[]) => new Uint8Array([...sel, ...new Array(28).fill(0)]);

  const transfer = evmExecute({ code: new Uint8Array(dispatch), calldata: makeCalldata([0xa9, 0x05, 0x9c, 0xbb]) });
  if (!transfer.success || transfer.returnData[31] !== 1) throw new Error("dispatch: transfer");

  const balanceOf = evmExecute({ code: new Uint8Array(dispatch), calldata: makeCalldata([0x70, 0xa0, 0x82, 0x31]) });
  if (!balanceOf.success || balanceOf.returnData[31] !== 0x2a) throw new Error("dispatch: balanceOf");

  const unknown = evmExecute({ code: new Uint8Array(dispatch), calldata: makeCalldata([0xde, 0xad, 0xbe, 0xef]) });
  if (unknown.success) throw new Error("dispatch: unknown selector should revert");

  // Keccak in bytecode: CALLDATACOPY 4 bytes, KECCAK256, return hash
  const keccakCode = [0x60, 0x04, 0x60, 0x00, 0x60, 0x00, 0x37, 0x60, 0x04, 0x60, 0x00, 0x20, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3];
  const deadbeef = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
  const kResult = evmExecute({ code: new Uint8Array(keccakCode), calldata: deadbeef });
  if (!kResult.success) throw new Error("keccak: execution failed");
  const expected = keccak256(deadbeef);
  if (!kResult.returnData.every((b, i) => b === expected[i])) throw new Error("keccak: hash mismatch");
});
