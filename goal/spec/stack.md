## Stack opcodes

### PUSHn (0x60 — 0x7f)

PUSH1 through PUSH32. Reads the next `n` bytes from the code as a big-endian
unsigned integer and pushes it onto the stack. PC advances by `1 + n`.

`[§evm-push1-basic-b8d22j6]` `PUSH1 0x42` (hex: `6042`): pushes `66` (0x42).

`[§evm-push2-basic-c9e33k7]` `PUSH2 0x01 0x00` (hex: `610100`): pushes `256`.

`[§evm-push32-basic-d0f44l8]` PUSH32 with 32 bytes of 0xff: pushes `2^256-1`.

`[§evm-push-pad-e1g55m9]` PUSH4 with bytes `0x00 0x00 0x01 0x00` (hex:
`6300000100`): pushes `256`. Leading zeros are part of the encoding.

### POP (0x50)

Removes the top stack element.

`[§evm-pop-basic-f2h66n0]` `PUSH1 0x01 PUSH1 0x02 POP` leaves `[1]` on stack.

### DUPn (0x80 — 0x8f)

DUP1 through DUP16. Duplicates the Nth stack element (1-indexed from top).

`[§evm-dup1-basic-g3i77o1]` `PUSH1 0x05 DUP1` leaves `[5, 5]` on stack.

`[§evm-dup2-basic-h4j88p2]` `PUSH1 0x01 PUSH1 0x02 DUP2` leaves `[1, 2, 1]`
on stack (DUP2 copies the second element).

### SWAPn (0x90 — 0x9f)

SWAP1 through SWAP16. Swaps the top element with the (N+1)th element.

`[§evm-swap1-basic-i5k99q3]` `PUSH1 0x01 PUSH1 0x02 SWAP1` leaves `[2, 1]`
on stack (swaps top two).

`[§evm-swap2-basic-j6l00r4]` `PUSH1 0x01 PUSH1 0x02 PUSH1 0x03 SWAP2` leaves
`[3, 2, 1]` -> `[1, 2, 3]` (swaps positions 1 and 3).