// Tests for EVM data/hash opcodes (evmMemData).

import { type ExecutionContext } from "./evm_mem_rw.ts";
import { evmMemData } from "./evm_mem_data.ts";

function makeCtx(opts: { calldata?: Uint8Array; code?: Uint8Array; gas?: bigint } = {}): ExecutionContext {
  return {
    stack: [], gas: opts.gas ?? 1000000n, ok: true,
    memory: [], calldata: opts.calldata ?? new Uint8Array(0), code: opts.code ?? new Uint8Array(0),
  };
}

Deno.test("evmMemData: calldata opcodes (CALLDATASIZE/CALLDATALOAD/CALLDATACOPY)", () => {
  // CALLDATASIZE: empty calldata → 0
  const ctxEmpty = makeCtx();
  evmMemData(0x36, ctxEmpty);
  if (ctxEmpty.stack[0] !== 0n) throw new Error("CALLDATASIZE empty");

  // CALLDATASIZE: 36 bytes of calldata
  const ctx36 = makeCtx({ calldata: new Uint8Array(36) });
  evmMemData(0x36, ctx36);
  if (ctx36.stack[0] !== 36n) throw new Error("CALLDATASIZE 36");

  // CALLDATALOAD: 32-byte calldata with 0x42 in last byte
  const cd1 = new Uint8Array(32);
  cd1[31] = 0x42;
  const ctxLoad = makeCtx({ calldata: cd1 });
  ctxLoad.stack.push(0n);
  evmMemData(0x35, ctxLoad);
  if (ctxLoad.stack[0] !== 0x42n) throw new Error("CALLDATALOAD basic");

  // CALLDATALOAD with short calldata: pads with zeros on the right
  const ctxPad = makeCtx({ calldata: new Uint8Array([0xaa, 0xbb]) });
  ctxPad.stack.push(0n);
  evmMemData(0x35, ctxPad);
  if (ctxPad.stack[0] !== (0xaabbn << 240n)) throw new Error("CALLDATALOAD pad");

  // CALLDATALOAD at offset 32 from 64-byte calldata
  const cd2 = new Uint8Array(64);
  cd2[63] = 0x01;
  const ctxOffset = makeCtx({ calldata: cd2 });
  ctxOffset.stack.push(0x20n);
  evmMemData(0x35, ctxOffset);
  if (ctxOffset.stack[0] !== 1n) throw new Error("CALLDATALOAD offset");

  // CALLDATALOAD: extract function selector (top 4 bytes)
  const cd3 = new Uint8Array(36);
  cd3[0] = 0xa9; cd3[1] = 0x05; cd3[2] = 0x9c; cd3[3] = 0xbb;
  const ctxSelector = makeCtx({ calldata: cd3 });
  ctxSelector.stack.push(0n);
  evmMemData(0x35, ctxSelector);
  if ((ctxSelector.stack[0] >> 224n) !== 0xa9059cbbn) throw new Error("CALLDATALOAD selector");

  // CALLDATACOPY: copy 4 bytes of 0xdeadbeef to memory offset 0
  const ctxCopy = makeCtx({ calldata: new Uint8Array([0xde, 0xad, 0xbe, 0xef]) });
  ctxCopy.stack.push(4n, 0n, 0n); // size, srcOffset, destOffset
  evmMemData(0x37, ctxCopy);
  const top4 = ctxCopy.memory.slice(0, 4).reduce((a, b) => a * 256 + b, 0);
  if (top4 !== 0xdeadbeef) throw new Error("CALLDATACOPY value");
  if (!ctxCopy.memory.slice(4, 32).every((b) => b === 0)) throw new Error("CALLDATACOPY zeros");
});

Deno.test("evmMemData: code opcodes (CODESIZE/CODECOPY)", () => {
  // CODESIZE: 3-byte bytecode
  const ctxSize = makeCtx({ code: new Uint8Array([0x60, 0x00, 0x38]) });
  ctxSize.stack.push(0n);
  evmMemData(0x38, ctxSize);
  if (ctxSize.stack[ctxSize.stack.length - 1] !== 3n) throw new Error("CODESIZE");

  // CODECOPY: copy entire 12-byte bytecode to memory
  const bytecode = new Uint8Array([0x60, 0x0c, 0x60, 0x00, 0x60, 0x00, 0x39, 0x60, 0x00, 0x60, 0x0c, 0xf3]);
  const ctxCopySelf = makeCtx({ code: bytecode });
  ctxCopySelf.stack.push(12n, 0n, 0n); // size, srcOffset, destOffset
  evmMemData(0x39, ctxCopySelf);
  if (ctxCopySelf.memory.length < 12) throw new Error("CODECOPY mem size");
  for (let i = 0; i < 12; i++) {
    if (ctxCopySelf.memory[i] !== bytecode[i]) throw new Error("CODECOPY self at " + i);
  }

  // CODECOPY: partial copy — 2 bytes starting at offset 2
  const code3 = new Uint8Array([0x60, 0x02, 0x60, 0x02, 0x60, 0x00, 0x39, 0x60, 0x00, 0x60, 0x20, 0xf3]);
  const ctxPartial = makeCtx({ code: code3 });
  ctxPartial.stack.push(2n, 2n, 0n); // size=2, srcOffset=2, destOffset=0
  evmMemData(0x39, ctxPartial);
  if (ctxPartial.memory[0] !== 0x60) throw new Error("CODECOPY partial[0]");
  if (ctxPartial.memory[1] !== 0x02) throw new Error("CODECOPY partial[1]");
  if (!ctxPartial.memory.slice(2, 32).every((b) => b === 0)) throw new Error("CODECOPY partial zeros");
});

Deno.test("evmMemData: KECCAK256 spec vectors", () => {
  // KECCAK256 of empty region = well-known empty hash
  const ctxEmpty = makeCtx();
  ctxEmpty.stack.push(0n, 0n); // size=0, offset=0
  evmMemData(0x20, ctxEmpty);
  const emptyHash = 0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470n;
  if (ctxEmpty.stack[0] !== emptyHash) throw new Error("KECCAK256 empty");

  // KECCAK256 of single byte 0xff
  const ctxFf = makeCtx();
  ctxFf.memory = [0xff];
  while (ctxFf.memory.length < 32) ctxFf.memory.push(0);
  ctxFf.stack.push(1n, 0n); // size=1, offset=0
  evmMemData(0x20, ctxFf);
  const ffHash = 0x8b1a944cf13a9a1c08facb2c9e98623ef3254d2ddb48113885c3e8e97fec8db9n;
  if (ctxFf.stack[0] !== ffHash) throw new Error("KECCAK256 0xff");

  // KECCAK256 of uint256(1) — 32 bytes, last byte = 1
  const ctxWord = makeCtx();
  for (let i = 0; i < 31; i++) ctxWord.memory.push(0);
  ctxWord.memory.push(1);
  while (ctxWord.memory.length < 32) ctxWord.memory.push(0);
  ctxWord.stack.push(32n, 0n); // size=32, offset=0
  evmMemData(0x20, ctxWord);
  const wordHash = 0xb10e2d527612073b26eecdfd717e6a320cf44b4afac2b0732d9fcbe2b7fa0cf6n;
  if (ctxWord.stack[0] !== wordHash) throw new Error("KECCAK256 uint256(1)");

  // Gas: KECCAK256(0, 1) = 30 base + 6*ceil(1/32) = 36
  const ctxGas = makeCtx();
  ctxGas.memory = [0xff];
  while (ctxGas.memory.length < 32) ctxGas.memory.push(0);
  ctxGas.stack.push(1n, 0n);
  const gasBefore = ctxGas.gas;
  evmMemData(0x20, ctxGas);
  if (gasBefore - ctxGas.gas !== 36n) throw new Error("KECCAK256 gas: " + (gasBefore - ctxGas.gas));
});

Deno.test("evmMemData: memory expansion OOG", () => {
  // KECCAK256(0,1): base=36 passes, but expansion to 1 word costs 3 more → OOG
  const ctxKeccak: ExecutionContext = {
    stack: [1n, 0n], gas: 36n, ok: true,
    memory: [], calldata: new Uint8Array(0), code: new Uint8Array(0),
  };
  evmMemData(0x20, ctxKeccak);
  if (ctxKeccak.ok) throw new Error("KECCAK256 expansion OOG");

  // CALLDATACOPY(0,0,1): base+copy=6, expansion=3 → needs 9, only 6 available
  const ctxCdcopy: ExecutionContext = {
    stack: [1n, 0n, 0n], gas: 6n, ok: true,
    memory: [], calldata: new Uint8Array([0xff]), code: new Uint8Array(0),
  };
  evmMemData(0x37, ctxCdcopy);
  if (ctxCdcopy.ok) throw new Error("CALLDATACOPY expansion OOG");

  // CODECOPY(0,0,1): same gas pattern
  const ctxCodecopy: ExecutionContext = {
    stack: [1n, 0n, 0n], gas: 6n, ok: true,
    memory: [], calldata: new Uint8Array(0), code: new Uint8Array([0xbb]),
  };
  evmMemData(0x39, ctxCodecopy);
  if (ctxCodecopy.ok) throw new Error("CODECOPY expansion OOG");
});

Deno.test("evmMemData: error cases (underflow, overflow, OOG, out-of-bounds, unrecognized)", () => {
  // Stack underflow: CALLDATALOAD with empty stack
  const ctxUnderflow = makeCtx();
  evmMemData(0x35, ctxUnderflow);
  if (ctxUnderflow.ok) throw new Error("CALLDATALOAD underflow");

  // Stack underflow: CALLDATACOPY needs 3, only 2 provided
  const ctxCdcopyShort = makeCtx();
  ctxCdcopyShort.stack.push(0n, 0n);
  evmMemData(0x37, ctxCdcopyShort);
  if (ctxCdcopyShort.ok) throw new Error("CALLDATACOPY underflow");

  // OOG: CALLDATALOAD costs 3, only 2 available
  const ctxOog = makeCtx({ gas: 2n });
  ctxOog.stack.push(0n);
  evmMemData(0x35, ctxOog);
  if (ctxOog.ok) throw new Error("CALLDATALOAD OOG");

  // OOG: KECCAK256 base cost 30+6=36, only 20 available
  const ctxKeccakOog = makeCtx({ gas: 20n });
  ctxKeccakOog.stack.push(0n, 0n);
  evmMemData(0x20, ctxKeccakOog);
  if (ctxKeccakOog.ok) throw new Error("KECCAK256 OOG");

  // Stack overflow: 1024 items, CALLDATASIZE tries to push
  const ctxOverflow = makeCtx();
  for (let i = 0; i < 1024; i++) ctxOverflow.stack.push(0n);
  evmMemData(0x36, ctxOverflow);
  if (ctxOverflow.ok) throw new Error("CALLDATASIZE overflow");

  // KECCAK256 OOG: gas=35, needs 36 for base cost
  const ctxKeccakOog2 = makeCtx({ gas: 35n });
  ctxKeccakOog2.memory = [0xff];
  while (ctxKeccakOog2.memory.length < 32) ctxKeccakOog2.memory.push(0);
  ctxKeccakOog2.stack.push(1n, 0n);
  evmMemData(0x20, ctxKeccakOog2);
  if (ctxKeccakOog2.ok) throw new Error("KECCAK256 base OOG");

  // Out-of-bounds CALLDATACOPY: copy 4 bytes from 1-byte calldata — pad with zeros
  const ctxOobCd: ExecutionContext = {
    stack: [4n, 0n, 0n], gas: 1000000n, ok: true,
    memory: [], calldata: new Uint8Array([0xaa]), code: new Uint8Array(0),
  };
  evmMemData(0x37, ctxOobCd);
  if (ctxOobCd.memory[0] !== 0xaa) throw new Error("CALLDATACOPY bounds[0]");
  if (!ctxOobCd.memory.slice(1, 4).every((b) => b === 0)) throw new Error("CALLDATACOPY bounds zeros");

  // Out-of-bounds CODECOPY: same pattern
  const ctxOobCode: ExecutionContext = {
    stack: [4n, 0n, 0n], gas: 1000000n, ok: true,
    memory: [], calldata: new Uint8Array(0), code: new Uint8Array([0xbb]),
  };
  evmMemData(0x39, ctxOobCode);
  if (ctxOobCode.memory[0] !== 0xbb) throw new Error("CODECOPY bounds[0]");
  if (!ctxOobCode.memory.slice(1, 4).every((b) => b === 0)) throw new Error("CODECOPY bounds zeros");

  // Unrecognized opcode: returns false, doesn't modify state
  const ctxUnknown = makeCtx();
  const handled = evmMemData(0x50, ctxUnknown);
  if (handled) throw new Error("unknown should return false");
  if (!ctxUnknown.ok) throw new Error("unknown should not affect ok");
});
