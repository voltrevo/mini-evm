## Comparison opcodes

All comparisons return 1 (true) or 0 (false) as a 256-bit value on the stack.

### LT (0x10)

Unsigned less-than. `a < b ? 1 : 0`.

`[§evm-lt-true-a1cv5i9]` Stack: `[3, 5]` -> `[1]`. (PUSH 5, PUSH 3 — pops 3
first as `a`, 5 as `b`, 3<5 = true)

`[§evm-lt-false-b2dw6j0]` Stack: `[5, 3]` -> `[0]`.

`[§evm-lt-eq-c3ex7k1]` Stack: `[5, 5]` -> `[0]`. (not strictly less)

### GT (0x11)

Unsigned greater-than.

`[§evm-gt-basic-d4fy8l2]` Stack: `[5, 3]` -> `[1]`.

### SLT (0x12)

Signed less-than. Operands as two's complement.

`[§evm-slt-neg-e5gz9m3]` Stack: `[2^256-1, 0]` -> `[1]`. (-1 < 0 signed)

`[§evm-slt-pos-f6h00n4]` Stack: `[0, 2^256-1]` -> `[0]`. (0 < -1 is false
signed)

### SGT (0x13)

Signed greater-than.

`[§evm-sgt-basic-g7i11o5]` Stack: `[0, 2^256-1]` -> `[1]`. (0 > -1 signed)

### EQ (0x14)

Equality.

`[§evm-eq-true-h8j22p6]` Stack: `[42, 42]` -> `[1]`.

`[§evm-eq-false-i9k33q7]` Stack: `[42, 43]` -> `[0]`.

### ISZERO (0x15)

`[§evm-iszero-true-j0l44r8]` Stack: `[0]` -> `[1]`.

`[§evm-iszero-false-k1m55s9]` Stack: `[1]` -> `[0]`.