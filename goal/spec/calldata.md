## Calldata opcodes

Calldata is the read-only input byte array provided to the execution. It is
immutable — no opcode modifies it.

### CALLDATASIZE (0x36)

Pushes the length of calldata in bytes.

`[§evm-cdsize-empty-d6e11l5]` With empty calldata, CALLDATASIZE pushes `0`.

`[§evm-cdsize-data-e7f22m6]` With 36 bytes of calldata (typical: 4-byte
selector + 32-byte arg), CALLDATASIZE pushes `36`.

### CALLDATALOAD (0x35)

`CALLDATALOAD(offset)` — reads 32 bytes from calldata starting at offset, as a
big-endian 256-bit value. If offset + 32 exceeds calldata length, the missing
bytes are zero-padded on the right.

`[§evm-cdload-basic-f8g33n7]` With calldata
`0x0000000000000000000000000000000000000000000000000000000000000042` (32 bytes),
`PUSH1 0x00 CALLDATALOAD` pushes `0x42`.

`[§evm-cdload-pad-g9h44o8]` With calldata `0xaabb` (2 bytes),
`PUSH1 0x00 CALLDATALOAD` pushes
`0xaabb000000000000000000000000000000000000000000000000000000000000` (right-padded
with zeros to 32 bytes).

`[§evm-cdload-offset-h0i55p9]` With 64 bytes of calldata (first 32 bytes all
zero, next 32 bytes = `0x00...01`), `PUSH1 0x20 CALLDATALOAD` reads starting at
byte 32, pushing `1`.

`[§evm-cdload-selector-i1j66q0]` With calldata `0xa9059cbb` followed by 32 zero
bytes (36 bytes total — a transfer(address,uint256) call with zero args),
`PUSH1 0x00 CALLDATALOAD` pushes a value whose top 4 bytes are `0xa9059cbb`.
Specifically: `0xa9059cbb00000000000000000000000000000000000000000000000000000000...`
(right-padded to 32 bytes).

### CALLDATACOPY (0x37)

`CALLDATACOPY(destOffset, offset, size)` — copies `size` bytes from calldata
starting at `offset` into memory starting at `destOffset`. Bytes past the end
of calldata are zero.

`[§evm-cdcopy-basic-j2k77r1]` With calldata `0xdeadbeef` (4 bytes): execute
`PUSH1 0x04 PUSH1 0x00 PUSH1 0x00 CALLDATACOPY` (copy 4 bytes from calldata
offset 0 to memory offset 0). Then `PUSH1 0x00 MLOAD` reads 32 bytes from
memory: top 4 bytes are `0xdeadbeef`, rest are zero. The pushed value is
`0xdeadbeef` followed by 28 zero bytes = `0xdeadbeef << 224`.