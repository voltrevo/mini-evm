// EVM memory read/write opcodes 0x51-0x53, 0x59:
// MLOAD, MSTORE, MSTORE8, MSIZE. Memory grows in 32-byte words.
// Gas: 3 base + memory expansion cost. MSIZE costs 2.
// Returns false if opcode not handled.
export type EC = {
  s: bigint[];
  g: bigint;
  ok: boolean;
  mem: number[];
  cd: Uint8Array;
  code: Uint8Array;
};
export function evmMemRW(op: number, ec: EC): boolean {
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
    case 0x51: { // MLOAD(offset)
      g(3n);
      const off = Number(pop());
      expand(off + 32);
      let v = 0n;
      for (let i = 0; i < 32; i++) v = v * 256n + BigInt(ec.mem[off + i]);
      push(v);
      break;
    }
    case 0x52: { // MSTORE(offset, value)
      g(3n);
      const off = Number(pop());
      let v = pop();
      expand(off + 32);
      for (let i = 31; i >= 0; i--, v >>= 8n) {
        ec.mem[off + i] = Number(v & 0xffn);
      }
      break;
    }
    case 0x53: { // MSTORE8(offset, value)
      g(3n);
      const off = Number(pop()), v = pop();
      expand(off + 1);
      ec.mem[off] = Number(v & 0xffn);
      break;
    }
    case 0x59:
      g(2n);
      push(BigInt(ec.mem.length));
      break; // MSIZE
    default:
      return false;
  }
  return true;
}
