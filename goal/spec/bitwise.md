## Bitwise opcodes

### AND (0x16)

`[§evm-and-basic-l2n66t0]` Stack: `[0xff, 0x0f]` -> `[0x0f]`.

### OR (0x17)

`[§evm-or-basic-m3o77u1]` Stack: `[0xf0, 0x0f]` -> `[0xff]`.

### XOR (0x18)

`[§evm-xor-basic-n4p88v2]` Stack: `[0xff, 0x0f]` -> `[0xf0]`.

### NOT (0x19)

Bitwise complement. `NOT(x) = 2^256 - 1 - x`.

`[§evm-not-zero-o5q99w3]` Stack: `[0]` -> `[2^256-1]`. (all bits set)

`[§evm-not-max-p6r00x4]` Stack: `[2^256-1]` -> `[0]`.

### BYTE (0x1a)

`BYTE(i, x)` extracts byte `i` from `x` (big-endian, 0 = most significant
byte). Returns 0 if `i >= 32`.

`[§evm-byte-msb-q7s11y5]` BYTE(31, 0xff): least significant byte of 0xff is
0xff. Result: `0xff`.

`[§evm-byte-high-r8t22z6]` BYTE(0, 0xff): most significant byte of 0xff (which
is a 256-bit value with 0xff in the low byte) is 0. Result: `0`.

`[§evm-byte-oob-s9u33a7]` BYTE(32, 0xff): out of bounds. Result: `0`.

### SHL (0x1b)

Shift left. `SHL(shift, value) = value << shift mod 2^256`. Shift >= 256
returns 0.

`[§evm-shl-basic-t0v44b8]` `PUSH1 7, PUSH1 1, SHL`: pops `1` (shift) then `7`
(value). `7 << 1 = 14`. Result: `14`.

`[§evm-shl-large-u1w55c9]` SHL(255, 1): `1 << 255 = 2^255`. Result: `2^255`.

`[§evm-shl-over-v2x66d0]` SHL(256, 1): shift >= 256, result is `0`.

### SHR (0x1c)

Logical shift right. `SHR(shift, value) = value >> shift`. Zero-fills from
the left.

`[§evm-shr-basic-w3y77e1]` SHR(1, 14): `14 >> 1 = 7`. Result: `7`.

`[§evm-shr-large-x4z88f2]` SHR(255, 2^255): `2^255 >> 255 = 1`. Result: `1`.

### SAR (0x1d)

Arithmetic shift right. Preserves sign bit (two's complement). If the value is
negative (bit 255 set), shifted-in bits are 1.

`[§evm-sar-pos-y5a99g3]` SAR(1, 4): `4 >> 1 = 2`. Result: `2`. (positive,
same as SHR)

`[§evm-sar-neg-z6b00h4]` SAR(4, 2^256-16): value is -16 in signed. -16 >> 4 =
-1 (sign-extended). Result: `2^256-1`.

`[§evm-sar-full-a7c11i5]` SAR(256, 2^256-1): shift by 256 of a negative value.
Result: `2^256-1` (all 1s — sign-extended).