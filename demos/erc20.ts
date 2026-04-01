// A miniature ERC-20-style contract: reads a 4-byte function selector from
// calldata, dispatches to the matching handler, and returns a result.
//
// This is how real Solidity contracts work: CALLDATALOAD the first word,
// shift right 224 bits to isolate the 4-byte selector, then compare against
// known selectors with EQ + JUMPI to dispatch.
//
// Supports:
//   transfer(address,uint256)  0xa9059cbb → returns 1 (true)
//   balanceOf(address)         0x70a08231 → returns 42
//   anything else              → reverts

import { evmExecute } from "../src/evm_execute.ts";

const bytecode = new Uint8Array([
  // --- Extract function selector ---
  0x60, 0x00,       // PUSH1 0x00          ; calldata offset
  0x35,             // CALLDATALOAD        ; load 32 bytes from calldata[0]
  0x60, 0xe0,       // PUSH1 0xe0 (224)    ; shift amount
  0x1c,             // SHR                 ; isolate top 4 bytes as selector

  // --- Check: transfer(address,uint256) = 0xa9059cbb ---
  0x80,             // DUP1                ; keep selector for next check
  0x63,             // PUSH4
    0xa9, 0x05, 0x9c, 0xbb,
  0x14,             // EQ                  ; selector == 0xa9059cbb?
  0x60, 0x1f,       // PUSH1 0x1f          ; jump dest: transfer handler
  0x57,             // JUMPI

  // --- Check: balanceOf(address) = 0x70a08231 ---
  0x80,             // DUP1                ; keep selector for fallback
  0x63,             // PUSH4
    0x70, 0xa0, 0x82, 0x31,
  0x14,             // EQ                  ; selector == 0x70a08231?
  0x60, 0x2b,       // PUSH1 0x2b          ; jump dest: balanceOf handler
  0x57,             // JUMPI

  // --- Fallback: unknown selector → revert ---
  0x60, 0x00,       // PUSH1 0x00
  0x60, 0x00,       // PUSH1 0x00
  0xfd,             // REVERT

  // --- transfer handler (offset 0x1f) ---
  0x5b,             // JUMPDEST
  0x50,             // POP                 ; discard selector
  0x60, 0x01,       // PUSH1 0x01          ; return value: 1 (true)
  0x60, 0x00,       // PUSH1 0x00
  0x52,             // MSTORE
  0x60, 0x20,       // PUSH1 0x20
  0x60, 0x00,       // PUSH1 0x00
  0xf3,             // RETURN

  // --- balanceOf handler (offset 0x2b) ---
  0x5b,             // JUMPDEST
  0x50,             // POP                 ; discard selector
  0x60, 0x2a,       // PUSH1 0x2a (42)     ; return value: 42
  0x60, 0x00,       // PUSH1 0x00
  0x52,             // MSTORE
  0x60, 0x20,       // PUSH1 0x20
  0x60, 0x00,       // PUSH1 0x00
  0xf3,             // RETURN
]);

function makeCalldata(selector: number[]) {
  return new Uint8Array([...selector, ...new Array(28).fill(0)]);
}

export function run() {
  console.log("ERC-20 function dispatch (%d bytes)", bytecode.length);
  console.log("Routes calldata selectors to handlers, just like Solidity\n");

  const calls: [string, number[], string][] = [
    ["transfer(...)", [0xa9, 0x05, 0x9c, 0xbb], "true"],
    ["balanceOf(...)", [0x70, 0xa0, 0x82, 0x31], "42"],
    ["unknown(0xdeadbeef)", [0xde, 0xad, 0xbe, 0xef], "revert"],
  ];

  for (const [name, sel] of calls) {
    const result = evmExecute({ code: bytecode, calldata: makeCalldata(sel) });
    if (result.success) {
      let v = 0n;
      for (const b of result.returnData) v = v * 256n + BigInt(b);
      console.log(`  ${name.padEnd(22)} → ${v}  (${result.gasUsed} gas)`);
    } else {
      console.log(`  ${name.padEnd(22)} → reverted  (${result.gasUsed} gas)`);
    }
  }
}
