## Execution model

This is a **real EVM subset** — not an approximation. Every opcode must produce
the same result as Geth/Revm/evmone on the same input. The Yellow Paper and
EIPs are the authoritative spec; the examples below are illustrative. When in
doubt, test against a real EVM and match its behavior.

### Interface

The interpreter is a function:

```typescript
type EvmResult = {
  success: boolean;    // true = STOP/RETURN, false = REVERT/error
  returnData: Uint8Array;
  gasUsed: bigint;
};

function evmExecute(opts: {
  code: Uint8Array;
  calldata?: Uint8Array;
  gas?: bigint;          // default: 1_000_000n
}): EvmResult;
```

`[§evm-exec-basic-g7hk2m4]` Executing `PUSH1 0x42 PUSH1 0x00 MSTORE PUSH1 0x20
PUSH1 0x00 RETURN` (hex: `604260005260206000f3`) with empty calldata returns
`success: true` with 32-byte returnData where the last byte is `0x42`.

`[§evm-exec-empty-r3nj8w1]` Executing empty bytecode (`new Uint8Array(0)`)
returns `success: true`, empty returnData, gasUsed `0n`.

### Stack

The stack holds 256-bit unsigned integers (`bigint` values in 0..2^256-1). All
arithmetic wraps mod 2^256 unless otherwise specified. Maximum depth is 1024.

`[§evm-stack-overflow-k4px5t9]` Pushing to a stack that already has 1024
elements is a stack overflow error — execution halts with `success: false`.

`[§evm-stack-underflow-m8qr2v6]` Executing `POP` (0x50) on an empty stack is a
stack underflow error — execution halts with `success: false`.

### Memory

Byte-addressable, word-aligned reads/writes. Initially empty (zero-length).
Grows in 32-byte increments as needed. Reading/writing at offset N means memory
must be at least N+32 bytes. Memory contents default to zero.

Memory expansion costs gas (see gas section).

### Gas

Every opcode costs gas. If gas runs out mid-execution, the transaction halts
with `success: false`. Gas costs follow the Yellow Paper base costs:

| Group | Cost |
|-------|------|
| Zero (STOP, RETURN, REVERT) | 0 |
| Base (POP, PUSH, DUP, SWAP, PC, MSIZE, JUMPDEST) | 2 |
| Very low (ADD, SUB, LT, GT, SLT, SGT, EQ, ISZERO, AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR, CALLDATALOAD, CALLDATASIZE, CODESIZE) | 3 |
| Low (MUL, DIV, SDIV, MOD, SMOD, SIGNEXTEND) | 5 |
| Mid (ADDMOD, MULMOD, JUMP, JUMPI) | 8 |
| High (EXP base) | 10 |
| Memory (MSTORE, MLOAD, MSTORE8) | 3 + expansion |
| Copy (CALLDATACOPY, CODECOPY) | 3 + 3*ceil(size/32) + expansion |
| Keccak | 30 + 6*ceil(size/32) + expansion |

Memory expansion cost: when memory grows from `old` words to `new` words,
the additional cost is `(new^2/512 + 3*new) - (old^2/512 + 3*old)` where a
word is 32 bytes and division truncates.

`[§evm-gas-simple-v5nt3f8]` Executing `PUSH1 0x01 PUSH1 0x02 ADD POP STOP`
costs 3+3+3+2+0 = 11 gas.

`[§evm-gas-oog-w2kp7j3]` Executing `PUSH1 0x01 PUSH1 0x02 ADD` with gas
limit 5n halts with `success: false` (OOG on ADD — 3+3 for the two pushes
exhausts 6 of 5 available, actually OOG on second PUSH).

`[§evm-gas-memory-h6rq4d2]` Executing `PUSH1 0x42 PUSH1 0x00 MSTORE` expands
memory from 0 to 1 word (32 bytes). Memory expansion cost for 0->1 word is
`(1/512 + 3) - 0 = 3` (truncated: 1/512 = 0, so just 3). Total gas:
3 (PUSH) + 3 (PUSH) + 3 (MSTORE base) + 3 (expansion) = 12.

### Halting

Execution halts on:
- `STOP` — success, empty returnData
- `RETURN` — success, returnData from memory
- `REVERT` — failure, returnData from memory
- `INVALID` (0xfe) — failure, empty returnData, all gas consumed
- Out of gas — failure
- Stack overflow/underflow — failure
- Invalid jump destination — failure
- PC past end of code — implicit STOP

`[§evm-halt-stop-a9fj3k7]` `STOP` (0x00) returns success with empty
returnData.

`[§evm-halt-invalid-d4mn8p2]` `INVALID` (0xfe) returns `success: false` with
empty returnData. Gas used equals the full gas limit.

`[§evm-halt-pcend-e2rw5v8]` Executing `PUSH1 0x01` (no explicit STOP) —
PC advances past end of code, implicit STOP. Returns `success: true`, empty
returnData.