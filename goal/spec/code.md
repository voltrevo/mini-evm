## Code introspection opcodes

### CODESIZE (0x38)

Pushes the length of the executing bytecode in bytes.

`[§evm-codesize-basic-n6o11v5]` Bytecode (hex): `600038` (`PUSH1 0x00`,
`CODESIZE`). Stack after CODESIZE: `[3, 0]` (code is 3 bytes, the pushed 0x00
is beneath).

### CODECOPY (0x39)

`CODECOPY(destOffset, offset, size)` — copies `size` bytes of the executing
bytecode starting at `offset` into memory at `destOffset`. Bytes past the end
of the code are zero.

`[§evm-codecopy-self-o7p22w6]` Bytecode (hex): `600c60006000396000600cf3`
(12 bytes). Breakdown:
- `600c` PUSH1 12 (size — the full bytecode length)
- `6000` PUSH1 0 (code offset)
- `6000` PUSH1 0 (memory dest offset)
- `39` CODECOPY (copies the 12-byte bytecode to memory at 0)
- `6000` PUSH1 0 (return offset)
- `600c` PUSH1 12 (return size)
- `f3` RETURN

returnData must equal the bytecode itself:
`[0x60, 0x0c, 0x60, 0x00, 0x60, 0x00, 0x39, 0x60, 0x00, 0x60, 0x0c, 0xf3]`.

`[§evm-codecopy-partial-p8q33x7]` Bytecode (hex): `600260016000396000600cf3`
plus padding to 12 bytes. Actually simpler: use a fixed bytecode and copy a
subset. Bytecode (hex): `600260026000396000602000` (11 bytes + STOP):
- `6002` PUSH1 2 (size — copy 2 bytes)
- `6002` PUSH1 2 (code offset — skip the first PUSH1 instruction)
- `6000` PUSH1 0 (dest offset)
- `39` CODECOPY
- `6000` PUSH1 0
- `6020` PUSH1 32
- `f3` RETURN

The 2 bytes starting at code offset 2 are `60 02` (the second PUSH1
instruction). returnData is 32 bytes with `0x60` at byte 0 and `0x02` at byte
1, rest zeros.