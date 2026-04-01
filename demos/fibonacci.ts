// Computes fib(n) iteratively using two memory slots:
//   mem[0]  = a (previous value)
//   mem[32] = b (current value)
//
// Each iteration: temp = a + b, a = b, b = temp.
// Input n is read from calldata[0] (first byte).
// Returns mem[0] = fib(n) after n iterations.

import { evmExecute } from "../src/evm_execute.ts";

const bytecode = new Uint8Array([
  // --- Initialize: a=0 at mem[0], b=1 at mem[32] ---
  0x60, 0x00, 0x60, 0x00, 0x52,   // MSTORE(0, 0)     ; a = 0
  0x60, 0x01, 0x60, 0x20, 0x52,   // MSTORE(32, 1)    ; b = 1

  // --- Load n from calldata[0] ---
  0x60, 0x00, 0x35,               // CALLDATALOAD(0)
  0x60, 0xf8, 0x1c,               // SHR 248           ; n = first byte

  // --- Loop top (offset 0x10 = 16) ---
  0x5b,                            // JUMPDEST

  // if n == 0, jump to done
  0x80,                            // DUP1              ; copy n
  0x15,                            // ISZERO
  0x60, 0x2d,                      // PUSH1 0x2d (45)   ; done offset
  0x57,                            // JUMPI

  // temp = a + b
  0x60, 0x00, 0x51,               // MLOAD(0)          ; a
  0x60, 0x20, 0x51,               // MLOAD(32)         ; b
  0x01,                            // ADD                ; a + b

  // a = b
  0x60, 0x20, 0x51,               // MLOAD(32)         ; b
  0x60, 0x00, 0x52,               // MSTORE(0)         ; a = old b

  // b = temp (a+b, still on stack from ADD)
  0x60, 0x20, 0x52,               // MSTORE(32)        ; b = a + b

  // n = n - 1
  0x60, 0x01,                      // PUSH1 1
  0x90,                            // SWAP1
  0x03,                            // SUB                ; n - 1

  // jump to loop top
  0x60, 0x10,                      // PUSH1 0x10 (16)
  0x56,                            // JUMP

  // --- Done (offset 0x2d = 45) ---
  0x5b,                            // JUMPDEST
  0x50,                            // POP                ; discard n (= 0)
  0x60, 0x20,                      // PUSH1 0x20 (32)
  0x60, 0x00,                      // PUSH1 0x00
  0xf3,                            // RETURN(0, 32)     ; return a = fib(n)
]);

export function run() {
  console.log("Fibonacci (%d bytes)", bytecode.length);
  console.log("Iterative fib(n) using two memory slots\n");

  for (const n of [1, 2, 5, 10, 20, 30]) {
    const calldata = new Uint8Array(32);
    calldata[0] = n;
    const result = evmExecute({ code: bytecode, calldata });
    let v = 0n;
    for (const b of result.returnData) v = v * 256n + BigInt(b);
    console.log(`  fib(${n.toString().padStart(2)}) = ${v.toString().padStart(10)}  (${result.gasUsed} gas)`);
  }
}
