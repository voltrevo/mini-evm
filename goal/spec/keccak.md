## KECCAK256 (0x20)

`KECCAK256(offset, size)` — computes the Keccak-256 hash of memory[offset..offset+size]
and pushes the 32-byte result as a 256-bit value.

This is the SHA3 opcode (opcode 0x20) in the EVM. Despite the EVM name "SHA3",
it computes Keccak-256 (pre-NIST standardization), not NIST SHA-3.

The implementation must use a keccak256 atom from the corpus (or build one).
The corpus already has SHA-256; keccak256 uses a different permutation and
padding.

### Gas

Base cost: 30. Plus 6 per 32-byte word (rounded up): `30 + 6 * ceil(size/32)`.
Plus memory expansion cost if needed.

### Examples

`[§evm-keccak-empty-k3l88s2]` `KECCAK256(0, 0)` — hash of empty input.
Expected: `0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470`.

This is the well-known "empty keccak" used throughout Ethereum (e.g.
`keccak256("")` in Solidity, the empty account codehash).

`[§evm-keccak-ff-l4m99t3]` Store `0xff` at memory byte 0 (via MSTORE8), then
`KECCAK256(0, 1)` — hash of single byte 0xff.
Expected: `0x8b1a944cf13a9a1c08facb2c9e98623ef3254d2ddb48113885c3e8e97fec8db9`.

Verified with: `keccak256(bytes([0xff]))` via pycryptodome.

`[§evm-keccak-word-m5n00u4]` Store `0x01` at memory offset 0 (via `PUSH1 0x01
PUSH1 0x00 MSTORE` — this writes 32 bytes with 0x01 as the last byte), then
`KECCAK256(0, 32)` — hash of a 32-byte word containing the value 1.
Expected: `0xb10e2d527612073b26eecdfd717e6a320cf44b4afac2b0732d9fcbe2b7fa0cf6`.

Verified with: `keccak256(uint256(1))` in Solidity — this is `keccak256` of the
big-endian encoding of 1 (31 zero bytes + 0x01).