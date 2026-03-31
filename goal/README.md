# Mini EVM — Pure TypeScript EVM Interpreter

A minimal EVM interpreter built entirely as zts atoms. Executes EVM bytecode
with a 256-bit stack, linear byte-addressable memory, gas accounting, and
calldata. No runtime dependencies — all big-integer arithmetic, keccak256, and
memory management built from scratch or imported from existing corpus atoms.

The goal is a **bit-exact** subset of the real EVM — same opcodes, same
256-bit wrapping, same gas costs, same edge cases. Every opcode must produce
identical results to a real EVM (e.g. Geth, Foundry's `cast run`). No storage,
logs, calls to other contracts, or block context — those are execution
environment features, not computation.

## Spec

- [spec/model.md](spec/model.md) — execution model: stack, memory, gas, halting
- [spec/arithmetic.md](spec/arithmetic.md) — ADD, SUB, MUL, DIV, SDIV, MOD, SMOD, ADDMOD, MULMOD, EXP, SIGNEXTEND
- [spec/comparison.md](spec/comparison.md) — LT, GT, SLT, SGT, EQ, ISZERO
- [spec/bitwise.md](spec/bitwise.md) — AND, OR, XOR, NOT, BYTE, SHL, SHR, SAR
- [spec/stack.md](spec/stack.md) — PUSHn, POP, DUPn, SWAPn
- [spec/memory.md](spec/memory.md) — MLOAD, MSTORE, MSTORE8, MSIZE
- [spec/control.md](spec/control.md) — JUMP, JUMPI, JUMPDEST, PC, STOP, RETURN, REVERT, INVALID
- [spec/calldata.md](spec/calldata.md) — CALLDATALOAD, CALLDATASIZE, CALLDATACOPY
- [spec/keccak.md](spec/keccak.md) — KECCAK256 (SHA3 opcode)
- [spec/code.md](spec/code.md) — CODESIZE, CODECOPY

## Verification

- [stress-tests.md](stress-tests.md) — complete bytecode programs with expected results
- [done.md](done.md) — completion criteria

## Real EVM compatibility

This interpreter must match real EVM behavior exactly. Use interactive testing
against a real EVM to verify — run the same bytecode through the mini-evm
interpreter and through a real node (e.g. `cast run` with Foundry, or a Geth
debug trace), and compare returnData, gas used, and success/failure. Any
divergence is a bug in the mini-evm interpreter, not in the spec.