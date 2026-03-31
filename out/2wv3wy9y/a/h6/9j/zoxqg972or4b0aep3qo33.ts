// Tests for keccak256: verified against pycryptodome Crypto.Hash.keccak
export class Test {
  static name = "keccak256: empty, 0xff, uint256(1), 0xdeadbeef — all pycryptodome-verified";
  run(keccak256: (msg: Uint8Array) => Uint8Array): void {
    const hex = (b: Uint8Array) =>
      Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('');
    // empty → well-known ethereum empty hash
    const e = hex(keccak256(new Uint8Array(0)));
    if (e !== "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470")
      throw new Error("empty: " + e);
    // single byte 0xff
    const ff = hex(keccak256(new Uint8Array([0xff])));
    if (ff !== "8b1a944cf13a9a1c08facb2c9e98623ef3254d2ddb48113885c3e8e97fec8db9")
      throw new Error("0xff: " + ff);
    // 32-byte big-endian encoding of uint256(1)
    const w = new Uint8Array(32); w[31] = 1;
    const w1 = hex(keccak256(w));
    if (w1 !== "b10e2d527612073b26eecdfd717e6a320cf44b4afac2b0732d9fcbe2b7fa0cf6")
      throw new Error("uint256(1): " + w1);
    // 4 bytes 0xdeadbeef
    const db = hex(keccak256(new Uint8Array([0xde,0xad,0xbe,0xef])));
    if (db !== "d4fd4e189132273036449fc9e11198c739161b4c0116a9a2dccdfa1c492006f1")
      throw new Error("0xdeadbeef: " + db);
  }
}
