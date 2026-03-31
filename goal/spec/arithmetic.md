## Arithmetic opcodes

All arithmetic operates on 256-bit unsigned integers (0 to 2^256-1). Results
wrap mod 2^256 unless otherwise noted. Division by zero returns 0 (not a trap).

### ADD (0x01)

`a + b mod 2^256`

`[§evm-add-basic-p3kf7n2]` Stack: `[3, 5]` -> `[8]`.

`[§evm-add-wrap-j8mt4r6]` Stack: `[2^256-1, 1]` -> `[0]`. (overflow wraps)

### SUB (0x02)

`a - b mod 2^256`. First popped is `a`, second is `b`.

`[§evm-sub-basic-q4ng8s3]` Stack: `[10, 3]` -> `[7]`. Note: stack order is
`PUSH 3, PUSH 10, SUB` — SUB pops 10 first (a), then 3 (b), computes 10-3=7.

`[§evm-sub-wrap-k9pu5w7]` Stack: `[0, 1]` -> `[2^256-1]`. (underflow wraps)

### MUL (0x03)

`a * b mod 2^256`

`[§evm-mul-basic-r5oh9t4]` Stack: `[7, 6]` -> `[42]`.

`[§evm-mul-large-m2qv6x8]` Stack: `[2^128, 2^128]` -> `[0]`. (overflow wraps —
2^256 mod 2^256 = 0)

### DIV (0x04)

Unsigned integer division. `a / b`, truncated. Division by zero returns 0.

`[§evm-div-basic-s6pi0u5]` Stack: `[10, 3]` -> `[3]`. (10/3 truncated)

`[§evm-div-zero-n3rw7y9]` Stack: `[10, 0]` -> `[0]`. (division by zero = 0)

### SDIV (0x05)

Signed division. Operands interpreted as two's complement. Division by zero
returns 0. `SDIV(-2^255, -1) = -2^255` (special case: no positive
representation in 256-bit signed).

`[§evm-sdiv-basic-t7qj1v6]` SDIV of -10 by 3: stack `[2^256-10, 3]` ->
`[2^256-3]` (i.e. -3 in two's complement). Verified: -10/3 truncates toward
zero = -3.

`[§evm-sdiv-minmax-u8rk2w7]` SDIV of -2^255 by -1: result is -2^255 (two's
complement has no positive 2^255).

### MOD (0x06)

Unsigned modulo. `a % b`. If b is 0, returns 0.

`[§evm-mod-basic-v9sl3x8]` Stack: `[10, 3]` -> `[1]`.

`[§evm-mod-zero-o4tw8z0]` Stack: `[10, 0]` -> `[0]`.

### SMOD (0x07)

Signed modulo. Result takes the sign of the dividend (first operand). If b is
0, returns 0.

`[§evm-smod-neg-w0tm4y9]` SMOD of -10 by 3: result is -1 (2^256-1 in
unsigned). The sign of the result follows the dividend (-10 is negative).

### ADDMOD (0x08)

`(a + b) % N`. All three popped from stack. If N is 0, returns 0. The addition
does NOT wrap mod 2^256 before taking mod — this allows precise modular
arithmetic with values up to 2^257-2.

`[§evm-addmod-basic-x1un5z0]` Stack: `[10, 10, 8]` -> `[4]`. (10+10=20,
20%8=4)

`[§evm-addmod-big-p5vy9a1]` Stack: `[2^256-1, 2, 2^256-1]` -> `[2]`.
(2^256-1 + 2 = 2^256+1, mod 2^256-1 = 2). Without the unwrapped addition, this
would give the wrong result.

### MULMOD (0x09)

`(a * b) % N`. If N is 0, returns 0. The multiplication does NOT wrap mod 2^256
first.

`[§evm-mulmod-basic-y2vo6b2]` Stack: `[10, 10, 8]` -> `[4]`. (100%8=4)

### EXP (0x0a)

`a^b mod 2^256`. Gas cost is 10 + 50 * (byte length of exponent).

`[§evm-exp-basic-z3wp7c3]` Stack: `[2, 10]` -> `[1024]`.

`[§evm-exp-zero-q6xq0d4]` Stack: `[0, 0]` -> `[1]`. (0^0 = 1 by EVM
convention)

`[§evm-exp-large-r7yr1e5]` Stack: `[2, 256]` -> `[0]`. (2^256 mod 2^256 = 0)

### SIGNEXTEND (0x0b)

Sign-extend a value from a given byte width. `SIGNEXTEND(b, x)` extends the
sign bit at position `b*8+7` through all higher bits.

`[§evm-sext-basic-s8zs2f6]` SIGNEXTEND(0, 0xff): extends bit 7 of byte 0.
0xff has bit 7 set, so result is `2^256-1` (all 1s = -1 in signed).

`[§evm-sext-pos-t9at3g7]` SIGNEXTEND(0, 0x7f): bit 7 is 0, so result is
`0x7f` (127, unchanged).

`[§evm-sext-wide-u0bu4h8]` SIGNEXTEND(1, 0x0180): byte 1 is 0x01, bit 15 is
0, so result is `0x0180` (unchanged — sign bit is 0).