# mini-evm

A minimal EVM (Ethereum Virtual Machine) interpreter in pure TypeScript,
targeting Deno. No dependencies. All big-integer arithmetic, keccak-256
hashing, and memory management are built from scratch.

Built by Claude Sonnet via zettelkasten.ts in a single session: **2 hours
20 minutes**, using 8% of a weekly Claude Max quota (~$2), with **zero user
intervention**. The agent was given the spec documents in `goal/` and
autonomously produced a working EVM interpreter with full test coverage.
The `src/` directory is a cleaned-up reorganization into an idiomatic Deno
project — readable names, comments, same logic. The raw agent output is
preserved in `zts-bundle/`.

The goal is **bit-exact** compatibility with a real EVM for the supported
opcode subset. Same 256-bit wrapping, same gas costs, same edge cases.

## What it supports

| Category       | Opcodes                                                       |
|----------------|---------------------------------------------------------------|
| Arithmetic     | ADD, MUL, SUB, DIV, SDIV, MOD, SMOD, ADDMOD, MULMOD, EXP, SIGNEXTEND |
| Comparison     | LT, GT, SLT, SGT, EQ, ISZERO                                |
| Bitwise        | AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR                       |
| Stack          | POP, PUSH1-PUSH32, DUP1-DUP16, SWAP1-SWAP16                  |
| Memory         | MLOAD, MSTORE, MSTORE8, MSIZE                                |
| Control flow   | STOP, JUMP, JUMPI, JUMPDEST, PC, RETURN, REVERT, INVALID     |
| Calldata       | CALLDATALOAD, CALLDATASIZE, CALLDATACOPY                      |
| Code           | CODESIZE, CODECOPY                                            |
| Crypto         | KECCAK256                                                     |

Not implemented (by design): storage, logs, calls, block/tx context. These
are execution environment features, not computation.

## Usage

```sh
deno task run      # run the demo programs
deno task test     # run all 28 tests
```

```ts
import { evmExecute } from "./src/evm_execute.ts";

// PUSH1 0x42, MSTORE(0), RETURN(0, 32)
const result = evmExecute({
  code: new Uint8Array([0x60, 0x42, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3]),
  calldata: new Uint8Array(0),  // optional
  gas: 1_000_000n,              // optional, defaults to 1M
});

console.log(result.success);    // true
console.log(result.returnData); // 32 bytes, last byte is 0x42
console.log(result.gasUsed);    // 18n
```

## Demos

`deno task run` executes three hand-assembled bytecode programs:

- **ERC-20 dispatch** (55 bytes) — reads a 4-byte function selector from
  calldata and routes to `transfer` or `balanceOf` handlers, just like a
  real Solidity contract. Unknown selectors revert.

- **Fibonacci** (52 bytes) — computes fib(n) iteratively using two memory
  slots, with n read from calldata. Exercises MLOAD/MSTORE, ADD, loops
  with JUMP/JUMPI, and CALLDATALOAD.

- **Collatz sequence** (76 bytes) — counts steps to reach 1 via the 3n+1
  rule. Exercises conditional branching (even/odd), MUL, DIV, MOD, and
  memory-based loop state.

```
=== Mini EVM demos ===

ERC-20 function dispatch (55 bytes)
  transfer(...)          → 1  (53 gas)
  balanceOf(...)         → 42  (73 gas)
  unknown(0xdeadbeef)    → reverted  (58 gas)

Fibonacci (52 bytes)
  fib(10) =         55  (773 gas)
  fib(20) =       6765  (1483 gas)
  fib(30) =     832040  (2193 gas)

Collatz sequence (76 bytes)
  collatz(  7) =   16 steps  (1667 gas)
  collatz( 27) =  111 steps  (11229 gas)
  collatz(171) =  124 steps  (12531 gas)
```

## Project structure

```
main.ts                 Runs all demos
demos/
  erc20.ts              Function selector dispatch
  fibonacci.ts          Iterative fibonacci
  collatz.ts            Collatz sequence length

src/
  keccak256.ts          Keccak-256 hash (Ethereum's pre-NIST SHA-3)
  evm_mem_rw.ts         MLOAD, MSTORE, MSTORE8, MSIZE + ExecutionContext type
  evm_arith.ts          ADD through SIGNEXTEND (0x01-0x0b)
  evm_bitwise.ts        LT through SAR (0x10-0x1d)
  evm_stack.ts          POP, PUSH1-32, DUP1-16, SWAP1-16
  evm_mem_data.ts       KECCAK256, CALLDATA*, CODESIZE, CODECOPY
  evm_execute.ts        Main execution loop, dispatches to the above
  *_test.ts             Tests for each module (28 total)

goal/                   Spec documents the agent worked from
  spec/                 Per-category opcode specs
  stress-tests.md       Complete bytecode programs with expected results
  done.md               Completion criteria

zts-bundle/             Original zettelkasten.ts output (preserved as-is)
```

## Verification

All tests run bytecode through `evmExecute` and check results against
independently computed expected values (Python3, pycryptodome for keccak).
Stress tests exercise complete programs: fibonacci, factorial, function
dispatch, modular exponentiation, signed arithmetic, memory copy, keccak
hashing, and deep stack operations.

The three demo programs have been verified **bit-exact** against a real EVM
(Foundry/Anvil). Each bytecode was deployed to a local Anvil node and called
with the same inputs — return values match in every case:

| Program | Input | mini-evm | Anvil |
|---------|-------|----------|-------|
| ERC-20 dispatch | transfer selector | 1 | 1 |
| ERC-20 dispatch | balanceOf selector | 42 | 42 |
| ERC-20 dispatch | unknown selector | revert | revert |
| Fibonacci | fib(10) | 55 | 55 |
| Fibonacci | fib(20) | 6765 | 6765 |
| Fibonacci | fib(30) | 832040 | 832040 |
| Collatz | collatz(7) | 16 steps | 16 steps |
| Collatz | collatz(27) | 111 steps | 111 steps |
| Collatz | collatz(171) | 124 steps | 124 steps |
