## Control flow opcodes

### STOP (0x00)

Halts execution. Returns success with empty returnData.

`[§evm-stop-basic-s5t00a4]` Executing `0x00` returns `success: true`, empty
returnData.

### JUMPDEST (0x5b)

Marks a valid jump destination. No stack effect. Costs 1 gas (but we use the
base cost of 2 for simplicity — see model.md gas table).

### JUMP (0x56)

Unconditional jump. Pops destination from stack. The destination must point to
a JUMPDEST instruction, otherwise execution fails.

`[§evm-jump-basic-t6u11b5]` Bytecode: `PUSH1 0x04 JUMP INVALID JUMPDEST STOP`
(hex: `600456fe5b00`). Jumps over the INVALID to the JUMPDEST at offset 4,
then hits STOP. Result: `success: true`.

`[§evm-jump-bad-u7v22c6]` Bytecode: `PUSH1 0x03 JUMP STOP` (hex: `60035600`).
Destination 3 is `0x00` (STOP), not JUMPDEST. Result: `success: false` (invalid
jump destination).

### JUMPI (0x57)

Conditional jump. Pops destination and condition. Jumps if condition is nonzero.

`[§evm-jumpi-taken-v8w33d7]` Bytecode (hex): `6001600757fefefe5b00`
(`PUSH1 0x01, PUSH1 0x07, JUMPI, INVALID, INVALID, INVALID, JUMPDEST, STOP`).
Offsets: 0=PUSH1, 2=PUSH1, 4=JUMPI, 5=INVALID, 6=INVALID, 7=JUMPDEST,
8=STOP. Condition is 1 (nonzero), jumps to offset 7 (JUMPDEST). Result:
`success: true`.

`[§evm-jumpi-skip-w9x44e8]` Bytecode (hex): `6000600757fefefe5b00` (same but
PUSH1 0x00 instead of 0x01). Condition is 0, falls through to INVALID at
offset 5. Result: `success: false`.

### PC (0x58)

Pushes the program counter (the offset of the PC instruction itself).

`[§evm-pc-basic-x0y55f9]` `PC STOP` (hex: `5800`): pushes `0`.

`[§evm-pc-offset-y1z66g0]` `PUSH1 0x00 POP PC STOP` (hex: `6000505800`): PC
is at offset 3, pushes `3`.

### RETURN (0xf3)

`RETURN(offset, size)` — halts with success, returns memory[offset..offset+size]
as returnData.

`[§evm-return-basic-z2a77h1]` `PUSH1 0x42 PUSH1 0x00 MSTORE PUSH1 0x20
PUSH1 0x00 RETURN` (hex: `604260005260206000f3`): returns 32 bytes, last byte
is 0x42. Same as the exec-basic test — verifying RETURN specifically.

`[§evm-return-partial-a3b88i2]` `PUSH1 0xab PUSH1 0x1f MSTORE8 PUSH1 0x01
PUSH1 0x1f RETURN`: stores 0xab at byte 31, returns 1 byte from offset 31.
returnData is `Uint8Array([0xab])`.

### REVERT (0xfd)

`REVERT(offset, size)` — halts with failure, returns memory[offset..offset+size]
as returnData. Unlike INVALID, remaining gas is NOT consumed.

`[§evm-revert-basic-b4c99j3]` `PUSH1 0x00 PUSH1 0x00 REVERT`
(hex: `60006000fd`): returns `success: false`, empty returnData (size 0).
Gas used is only what was consumed up to the REVERT (6 gas for two PUSHes).

### INVALID (0xfe)

Halts with failure. All remaining gas is consumed.

`[§evm-invalid-gas-c5d00k4]` Executing `INVALID` with gas limit 1000000n:
returns `success: false`, gasUsed is `1000000n`.