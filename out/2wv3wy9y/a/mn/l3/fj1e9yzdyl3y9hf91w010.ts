// Tests for keccak256: rate boundary (135, 136 bytes) — pycryptodome-verified
export class Test {
  static name = "keccak256: 135-byte and 136-byte inputs (rate boundary padding)";
  run(keccak256: (msg: Uint8Array) => Uint8Array): void {
    const hex = (b: Uint8Array) =>
      Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('');
    // 135 bytes of zeros (rate-1: padding start+end overlap in one byte)
    const m135 = hex(keccak256(new Uint8Array(135)));
    if (m135 !== "29e3704feeca7fb9ba229f0fa04d9b36449cf3ad6e1d85d9cfff3a10df9abc3e")
      throw new Error("135 zeros: " + m135);
    // 136 bytes of zeros (exactly one block: needs a second padding block)
    const m136 = hex(keccak256(new Uint8Array(136)));
    if (m136 !== "3a5912a7c5faa06ee4fe906253e339467a9ce87d533c65be3c15cb231cdb25f9")
      throw new Error("136 zeros: " + m136);
  }
}
