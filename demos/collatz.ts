// Computes the Collatz (3n+1) sequence length.
//
// Starting from n (read from calldata[0]), counts steps until n reaches 1:
//   if n is even: n = n / 2
//   if n is odd:  n = 3*n + 1
//   steps++
//
// Uses memory: mem[0] = n, mem[32] = steps.
// The Collatz conjecture says this always terminates.

import { evmExecute } from "../src/evm_execute.ts";

const bytecode = new Uint8Array([
  // --- Load n from calldata[0], init steps = 0 ---
  0x60, 0x00, 0x35,               // CALLDATALOAD(0)
  0x60, 0xf8, 0x1c,               // SHR 248           ; n = first byte
  0x60, 0x00, 0x52,               // MSTORE(0, n)
  0x60, 0x00, 0x60, 0x20, 0x52,   // MSTORE(32, 0)    ; steps = 0

  // --- Loop top (offset 14) ---
  0x5b,                            // JUMPDEST

  // if n == 1, done
  0x60, 0x01,                      // PUSH1 1
  0x60, 0x00, 0x51,               // MLOAD(0)          ; n
  0x14,                            // EQ                 ; n == 1?
  0x60, 70,                        // PUSH1 done (70)
  0x57,                            // JUMPI

  // steps++
  0x60, 0x01,                      // PUSH1 1
  0x60, 0x20, 0x51,               // MLOAD(32)         ; steps
  0x01,                            // ADD
  0x60, 0x20, 0x52,               // MSTORE(32)        ; steps + 1

  // parity: n % 2
  0x60, 0x02,                      // PUSH1 2
  0x60, 0x00, 0x51,               // MLOAD(0)          ; n
  0x06,                            // MOD                ; n % 2
  0x60, 54,                        // PUSH1 odd (54)
  0x57,                            // JUMPI              ; jump if odd

  // --- Even: n = n / 2 ---
  0x60, 0x02,                      // PUSH1 2
  0x60, 0x00, 0x51,               // MLOAD(0)          ; n
  0x04,                            // DIV                ; n / 2
  0x60, 0x00, 0x52,               // MSTORE(0)
  0x60, 14, 0x56,                  // JUMP loop

  // --- Odd (offset 54): n = 3n + 1 ---
  0x5b,                            // JUMPDEST
  0x60, 0x03,                      // PUSH1 3
  0x60, 0x00, 0x51,               // MLOAD(0)          ; n
  0x02,                            // MUL                ; 3 * n
  0x60, 0x01,                      // PUSH1 1
  0x01,                            // ADD                ; 3n + 1
  0x60, 0x00, 0x52,               // MSTORE(0)
  0x60, 14, 0x56,                  // JUMP loop

  // --- Done (offset 70) ---
  0x5b,                            // JUMPDEST
  0x60, 0x20,                      // PUSH1 32
  0x60, 0x20,                      // PUSH1 32
  0xf3,                            // RETURN(32, 32)    ; return steps
]);

export function run() {
  console.log("Collatz sequence (%d bytes)", bytecode.length);
  console.log("Steps to reach 1 via the 3n+1 rule\n");

  for (const n of [1, 7, 27, 97, 171]) {
    const calldata = new Uint8Array(32);
    calldata[0] = n;
    const result = evmExecute({ code: bytecode, calldata });
    let v = 0n;
    for (const b of result.returnData) v = v * 256n + BigInt(b);
    console.log(`  collatz(${n.toString().padStart(3)}) = ${v.toString().padStart(4)} steps  (${result.gasUsed} gas)`);
  }
}
