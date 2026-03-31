// Tests for keccak256 against known vectors (verified with pycryptodome).

import { keccak256 } from "./keccak256.ts";

const hex = (b: Uint8Array) =>
  Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");

Deno.test("keccak256: standard test vectors", () => {
  // Empty input — the well-known Ethereum "empty hash"
  const empty = hex(keccak256(new Uint8Array(0)));
  if (empty !== "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470")
    throw new Error("empty: " + empty);

  // Single byte 0xff
  const ff = hex(keccak256(new Uint8Array([0xff])));
  if (ff !== "8b1a944cf13a9a1c08facb2c9e98623ef3254d2ddb48113885c3e8e97fec8db9")
    throw new Error("0xff: " + ff);

  // 32-byte big-endian uint256(1) — used as a storage slot key in Solidity
  const word = new Uint8Array(32);
  word[31] = 1;
  const wordHash = hex(keccak256(word));
  if (wordHash !== "b10e2d527612073b26eecdfd717e6a320cf44b4afac2b0732d9fcbe2b7fa0cf6")
    throw new Error("uint256(1): " + wordHash);

  // 4 bytes: 0xdeadbeef
  const deadbeef = hex(keccak256(new Uint8Array([0xde, 0xad, 0xbe, 0xef])));
  if (deadbeef !== "d4fd4e189132273036449fc9e11198c739161b4c0116a9a2dccdfa1c492006f1")
    throw new Error("0xdeadbeef: " + deadbeef);
});

Deno.test("keccak256: rate boundary padding (135 and 136 bytes)", () => {
  // 135 bytes = rate - 1: padding start and end overlap in a single byte (0x01 | 0x80 = 0x81)
  const hash135 = hex(keccak256(new Uint8Array(135)));
  if (hash135 !== "29e3704feeca7fb9ba229f0fa04d9b36449cf3ad6e1d85d9cfff3a10df9abc3e")
    throw new Error("135 zeros: " + hash135);

  // 136 bytes = exactly one full rate block: requires an extra padding block
  const hash136 = hex(keccak256(new Uint8Array(136)));
  if (hash136 !== "3a5912a7c5faa06ee4fe906253e339467a9ce87d533c65be3c15cb231cdb25f9")
    throw new Error("136 zeros: " + hash136);
});
