## Stress tests

Complete bytecode programs exercising multiple opcodes together. Each test
specifies the full hex bytecode, calldata (if any), and the expected result.

### Fibonacci(10)

Compute the 10th Fibonacci number iteratively using the stack.

```
Algorithm: a=0, b=1, loop 10 times: (a,b) = (b, a+b). Return a.
Uses DUP/SWAP for register shuffling.
```

`[§evm-stress-fib-r5s00a4]` Bytecode (hex):
```
6000                  // PUSH1 0 (a)
6001                  // PUSH1 1 (b)
                      // Stack: [b=1, a=0]
                      // Loop 10 times:
5b                    // JUMPDEST (loop top, offset 4)
8180                  // DUP2, DUP1 — stack: [b, b, a, ...]
                      // wait, let me think about this more carefully
```

Actually, let's specify this more carefully. The bytecode program computes
fib(10) = 55 and returns it as a 32-byte word.

The test atom should construct bytecode that:
1. Initializes a=0, b=1 on the stack
2. Loops 10 times: temp=b, b=a+b, a=temp
3. Stores `a` at memory offset 0 and returns 32 bytes

Expected: returnData is 32 bytes, value is 55 (0x37).

`success: true`, returnData last byte is `0x37` (55).

### Factorial via multiplication

Compute 5! = 120 using a loop with MUL.

`[§evm-stress-fact-s6t11b5]` Bytecode program that computes 5! = 120 and
returns it. Expected: returnData is 32 bytes encoding the value 120 (0x78).
`success: true`.

### Function selector dispatch

Simulates a Solidity-style function dispatcher. Reads the first 4 bytes of
calldata, compares against known selectors, and jumps to the matching handler.

`[§evm-stress-dispatch-t7u22c6]` Given calldata starting with `0xa9059cbb`
(transfer selector), the bytecode dispatches to the transfer handler which
returns `0x01` (success). Given calldata starting with `0x70a08231` (balanceOf
selector), it dispatches to balanceOf which returns `0x2a` (42). Given unknown
selector `0xdeadbeef`, it reverts.

This tests: CALLDATALOAD, SHR (to extract top 4 bytes), EQ, JUMPI, JUMP,
JUMPDEST, RETURN, REVERT.

### Memory copy loop

Copy 64 bytes from calldata to memory, then return them.

`[§evm-stress-memcpy-u8v33d7]` With 64 bytes of calldata (bytes 0x00 through
0x3f), execute CALLDATACOPY to copy all 64 bytes to memory at offset 0, then
RETURN 64 bytes. returnData must equal the calldata exactly.

### Modular exponentiation

Compute `base^exp mod modulus` using square-and-multiply. This exercises the
loop, conditional jumps, MULMOD, and bitwise operations.

`[§evm-stress-modexp-v9w44e8]` Compute `3^13 mod 100`:
- 3^13 = 1594323
- 1594323 mod 100 = 23

Bytecode returns 32 bytes encoding the value 23.

### Keccak of calldata

Read N bytes from calldata into memory, hash them, return the hash.

`[§evm-stress-kechash-w0x55f9]` With calldata `0xdeadbeef` (4 bytes): copy
calldata to memory, KECCAK256 over 4 bytes, store hash, return 32 bytes.

Expected hash (keccak256 of `0xdeadbeef`): verify independently. The test
atom should compute the expected hash using a keccak256 atom from the corpus
and compare.

### Counter with conditional

Increment a counter in memory, check a condition, and either continue or stop.

`[§evm-stress-counter-x1y66g0]` Bytecode that counts from 0 to 10 in memory
(MLOAD + ADD + MSTORE loop with JUMPI). After the loop, returns the final
count. Expected: returnData encodes value 10.

### Signed arithmetic

Test signed division and comparison together.

`[§evm-stress-signed-y2z77h1]` Compute `SDIV(-100, 7)` = -14 (truncated
toward zero), then check `SLT(result, 0)` = 1 (true, result is negative).
Return 32 bytes encoding `1`.

### Stack depth exercise

Push 16 values, use DUP16 and SWAP16, verify correctness.

`[§evm-stress-deep-z3a88i2]` Push values 1 through 16 onto the stack. DUP16
should duplicate the bottom value (1). SWAP16 should swap top with position 17.
After operations, return the value that was at the bottom. Expected: returnData
encodes value 1.