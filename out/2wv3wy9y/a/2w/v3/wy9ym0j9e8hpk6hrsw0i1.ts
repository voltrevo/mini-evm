// EVM main execution loop. Dispatches all opcodes: delegates arithmetic
// (0x01-0x0b), bitwise (0x10-0x1d), memory (0x20,0x35-0x39,0x51-0x53,0x59),
// and stack (0x50,0x60-0x9f) to specialized atoms; handles STOP/JUMP/JUMPI/
// JUMPDEST/PC/RETURN/REVERT/INVALID inline. Default gas: 1_000_000.
import { evmArith } from "../../23/lt/bvtsa2co3lp25sof125mf.ts";
import { evmBitwise } from "../../2c/o2/9d2hn7bitv935we51jbuf.ts";
import { type EC, evmMemRW } from "../../13/10/tsalvsuux5pt28rtsbqod.ts";
import { evmMemData } from "../../s9/sn/lrxftb5x8cxticb6td5ds.ts";
import { evmStack } from "../../iy/j4/kuhpm20g5a90r9zh6jptq.ts";
export type EvmResult = {
  success: boolean;
  returnData: Uint8Array;
  gasUsed: bigint;
};
export function evmExecute(o: {
  code: Uint8Array;
  calldata?: Uint8Array;
  gas?: bigint;
}): EvmResult {
  const gl = o.gas ?? 1_000_000n;
  const ec: EC = {
    s: [],
    g: gl,
    ok: true,
    mem: [],
    cd: o.calldata ?? new Uint8Array(0),
    code: o.code,
  };
  const c = o.code;
  const pop = (): bigint => {
    if (!ec.s.length) {
      ec.ok = false;
      return 0n;
    }
    return ec.s.pop()!;
  };
  const g = (n: bigint) => {
    if ((ec.g -= n) < 0n) ec.ok = false;
  };
  let pc = 0;
  while (ec.ok) {
    if (pc >= c.length) {
      return {
        success: true,
        returnData: new Uint8Array(0),
        gasUsed: gl - ec.g,
      };
    }
    const op = c[pc++];
    const np = evmStack(op, ec, pc, c);
    if (np !== false) {
      pc = np;
      continue;
    }
    if (
      evmArith(op, ec) || evmBitwise(op, ec) || evmMemRW(op, ec) ||
      evmMemData(op, ec)
    ) continue;
    switch (op) {
      case 0x00:
        return {
          success: true,
          returnData: new Uint8Array(0),
          gasUsed: gl - ec.g,
        };
      case 0x56: {
        g(8n);
        const d = Number(pop());
        if (!ec.ok) break;
        if (c[d] !== 0x5b) ec.ok = false;
        else pc = d;
        break;
      }
      case 0x57: {
        g(8n);
        const d = Number(pop()), cnd = pop();
        if (!ec.ok) break;
        if (cnd !== 0n) {
          if (c[d] !== 0x5b) ec.ok = false;
          else pc = d;
        }
        break;
      }
      case 0x58:
        g(2n);
        ec.s.push(BigInt(pc - 1));
        break;
      case 0x5b:
        g(1n);
        break;
      case 0xf3: {
        const off = Number(pop()), sz = Number(pop());
        if (!ec.ok) break;
        return {
          success: true,
          returnData: new Uint8Array(ec.mem.slice(off, off + sz)),
          gasUsed: gl - ec.g,
        };
      }
      case 0xfd: {
        const off = Number(pop()), sz = Number(pop());
        if (!ec.ok) break;
        return {
          success: false,
          returnData: new Uint8Array(ec.mem.slice(off, off + sz)),
          gasUsed: gl - ec.g,
        };
      }
      case 0xfe:
        return { success: false, returnData: new Uint8Array(0), gasUsed: gl };
      default:
        ec.g = 0n;
        ec.ok = false;
    }
  }
  return { success: false, returnData: new Uint8Array(0), gasUsed: gl - ec.g };
}
