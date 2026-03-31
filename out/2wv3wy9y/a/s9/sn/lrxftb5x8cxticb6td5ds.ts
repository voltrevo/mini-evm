// EVM data/hash opcodes 0x20, 0x35-0x39:
// KECCAK256, CALLDATALOAD, CALLDATASIZE, CALLDATACOPY, CODESIZE, CODECOPY.
// Memory expansion charged on copies/hashes. Returns false if opcode not handled.
import { keccak256 } from "../../1g/to/tr6i6eojwop4twsfs4dtt.ts";
import { type EC } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
export function evmMemData(op: number, ec: EC): boolean {
  const pop = (): bigint => {
    if (!ec.s.length) {
      ec.ok = false;
      return 0n;
    }
    return ec.s.pop()!;
  };
  const push = (v: bigint) => {
    if (ec.s.length >= 1024) ec.ok = false;
    else ec.s.push(v);
  };
  const b2n = (b: Iterable<number>) => {
    let v = 0n;
    for (const x of b) v = v * 256n + BigInt(x);
    return v;
  };
  const mc = (w: number) => BigInt(Math.floor(w * w / 512) + 3 * w);
  const expand = (sz: number) => {
    const nw = Math.ceil(sz / 32), ow = Math.ceil(ec.mem.length / 32);
    if (nw > ow) {
      ec.g -= mc(nw) - mc(ow);
      if (ec.g < 0n) ec.ok = false;
      while (ec.mem.length < nw * 32) ec.mem.push(0);
    }
  };
  const g = (n: bigint) => {
    if ((ec.g -= n) < 0n) ec.ok = false;
  };
  switch (op) {
    case 0x20: { // KECCAK256(offset, size)
      const off = Number(pop()), sz = Number(pop());
      g(30n + 6n * BigInt(Math.ceil(sz / 32)));
      if (sz > 0) expand(off + sz);
      push(b2n(keccak256(new Uint8Array(ec.mem.slice(off, off + sz)))));
      break;
    }
    case 0x35: { // CALLDATALOAD(offset)
      g(3n);
      const off = Number(pop()), buf = new Uint8Array(32);
      for (let i = 0; i < 32; i++) {
        if (off + i < ec.cd.length) buf[i] = ec.cd[off + i];
      }
      push(b2n(buf));
      break;
    }
    case 0x36:
      g(3n);
      push(BigInt(ec.cd.length));
      break; // CALLDATASIZE
    case 0x37: { // CALLDATACOPY(destOffset, offset, size)
      const dst = Number(pop()), off = Number(pop()), sz = Number(pop());
      g(3n + 3n * BigInt(Math.ceil(sz / 32)));
      if (sz > 0) {
        expand(dst + sz);
        for (let i = 0; i < sz; i++) {
          ec.mem[dst + i] = off + i < ec.cd.length ? ec.cd[off + i] : 0;
        }
      }
      break;
    }
    case 0x38:
      g(3n);
      push(BigInt(ec.code.length));
      break; // CODESIZE
    case 0x39: { // CODECOPY(destOffset, offset, size)
      const dst = Number(pop()), off = Number(pop()), sz = Number(pop());
      g(3n + 3n * BigInt(Math.ceil(sz / 32)));
      if (sz > 0) {
        expand(dst + sz);
        for (let i = 0; i < sz; i++) {
          ec.mem[dst + i] = off + i < ec.code.length ? ec.code[off + i] : 0;
        }
      }
      break;
    }
    default:
      return false;
  }
  return true;
}
