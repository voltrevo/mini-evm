## Memory opcodes

Memory is byte-addressable and grows in 32-byte words. Reads and writes are
always 32 bytes (MSTORE/MLOAD) or 1 byte (MSTORE8). All memory is initialized
to zero.

### MSTORE (0x52)

`MSTORE(offset, value)` — stores a 256-bit value at the given byte offset
(big-endian, 32 bytes).

`[§evm-mstore-basic-k7l22s6]` `PUSH1 0x42 PUSH1 0x00 MSTORE` stores 0x42 at
offset 0. Memory is now 32 bytes: 31 zero bytes followed by 0x42.

### MLOAD (0x51)

`MLOAD(offset)` — reads 32 bytes from memory at the given offset as a
big-endian 256-bit value.

`[§evm-mload-basic-l8m33t7]` After `PUSH1 0xff PUSH1 0x00 MSTORE`, executing
`PUSH1 0x00 MLOAD` pushes `0xff` onto the stack.

`[§evm-mload-unaligned-m9n44u8]` After storing 0xff at offset 0, executing
`PUSH1 0x01 MLOAD` reads 32 bytes starting at offset 1. This shifts the value
left by 8 bits: result is `0xff00` (the 0xff byte is now at position 30 of
the 32-byte read, and byte 32 is freshly expanded zero memory).

### MSTORE8 (0x53)

`MSTORE8(offset, value)` — stores the low byte of value at the given offset.

`[§evm-mstore8-basic-n0o55v9]` `PUSH1 0xab PUSH1 0x00 MSTORE8` stores 0xab at
byte 0. Then `PUSH1 0x00 MLOAD` returns a value with 0xab in the most
significant byte: `0xab << 248` (i.e. `0xab` followed by 31 zero bytes).

### MSIZE (0x59)

Returns the current memory size in bytes (always a multiple of 32).

`[§evm-msize-init-o1p66w0]` Before any memory access, MSIZE returns `0`.

`[§evm-msize-grow-p2q77x1]` After `PUSH1 0x42 PUSH1 0x00 MSTORE`, MSIZE
returns `32` (one word).

`[§evm-msize-grow2-q3r88y2]` After `PUSH1 0x42 PUSH1 0x20 MSTORE` (offset
0x20 = 32), MSIZE returns `64` (two words).

### Memory expansion

Accessing offset `N` means memory must cover bytes 0..N+31 (for MLOAD/MSTORE)
or 0..N (for MSTORE8). Memory grows to the next 32-byte boundary. Growth
is irreversible — memory never shrinks.

`[§evm-mem-expand-r4s99z3]` Storing at offset 33 (`PUSH1 0x01 PUSH1 0x21
MSTORE`) expands memory to 96 bytes (3 words: need bytes 33..64, so 3 words).
MSIZE returns `96`.