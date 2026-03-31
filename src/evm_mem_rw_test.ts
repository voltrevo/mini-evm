import { type EC, evmMemRW } from "./evm_mem_rw.ts";

function mk(gas = 1000000n): EC {
  return { s: [], g: gas, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) };
}

Deno.test("evmMemRW: MSTORE/MLOAD/MSTORE8/MSIZE spec values and gas", () => {
  const ec1 = mk();
  ec1.s.push(0x42n); ec1.s.push(0n); evmMemRW(0x52, ec1);
  if (ec1.mem[31] !== 0x42) throw new Error("mstore byte");
  if (ec1.mem[0] !== 0) throw new Error("mstore msb");
  const ec2 = mk();
  ec2.s.push(0xffn); ec2.s.push(0n); evmMemRW(0x52, ec2);
  ec2.s.push(0n); evmMemRW(0x51, ec2);
  if (ec2.s[0] !== 0xffn) throw new Error("mload basic");
  const ec3 = mk();
  ec3.s.push(0xffn); ec3.s.push(0n); evmMemRW(0x52, ec3);
  ec3.s.push(1n); evmMemRW(0x51, ec3);
  if (ec3.s[0] !== 0xff00n) throw new Error("mload unaligned: " + ec3.s[0]);
  const ec4 = mk();
  ec4.s.push(0xabn); ec4.s.push(0n); evmMemRW(0x53, ec4);
  ec4.s.push(0n); evmMemRW(0x51, ec4);
  if (ec4.s[0] !== (0xabn << 248n)) throw new Error("mstore8");
  const ec5 = mk(); evmMemRW(0x59, ec5);
  if (ec5.s[0] !== 0n) throw new Error("msize init");
  const ec6 = mk();
  ec6.s.push(0x42n); ec6.s.push(0n); evmMemRW(0x52, ec6); evmMemRW(0x59, ec6);
  if (ec6.s[0] !== 32n) throw new Error("msize grow");
  const ec7 = mk();
  ec7.s.push(0x42n); ec7.s.push(0x20n); evmMemRW(0x52, ec7); evmMemRW(0x59, ec7);
  if (ec7.s[0] !== 64n) throw new Error("msize grow2");
  const ec8 = mk();
  ec8.s.push(1n); ec8.s.push(33n); evmMemRW(0x52, ec8); evmMemRW(0x59, ec8);
  if (ec8.s[0] !== 96n) throw new Error("mem expand: " + ec8.s[0]);
  const ec9 = mk();
  ec9.s.push(0x42n); ec9.s.push(0n); const g0 = ec9.g; evmMemRW(0x52, ec9);
  if (g0 - ec9.g !== 6n) throw new Error("gas mstore: " + (g0 - ec9.g));
  ec9.s.push(0n); const g1 = ec9.g; evmMemRW(0x51, ec9);
  if (g1 - ec9.g !== 3n) throw new Error("gas mload: " + (g1 - ec9.g));
});

Deno.test("evmMemRW: stack underflow, overflow, OOG, unrecognized opcode", () => {
  const ec1 = mk(); evmMemRW(0x51, ec1);
  if (ec1.ok) throw new Error("underflow should fail");
  const ec2 = mk(); ec2.s.push(0n); evmMemRW(0x52, ec2);
  if (ec2.ok) throw new Error("mstore 1-item underflow");
  const ec3 = mk(5n); ec3.s.push(0x42n); ec3.s.push(0n); evmMemRW(0x52, ec3);
  if (ec3.ok) throw new Error("oog mstore");
  const ec4 = mk(3n); ec4.s.push(0n); evmMemRW(0x51, ec4);
  if (ec4.ok) throw new Error("expansion oog");
  const ec5 = mk();
  for (let i = 0; i < 1024; i++) ec5.s.push(0n);
  evmMemRW(0x59, ec5);
  if (ec5.ok) throw new Error("stack overflow");
  const ec6 = mk(); const r = evmMemRW(0x50, ec6);
  if (r) throw new Error("unknown opcode should return false");
  if (!ec6.ok) throw new Error("unknown opcode should not affect ok");
});

Deno.test("evmMemRW: OOG in base gas deduction (gas < 3)", () => {
  const ec1 = mk(2n); ec1.s.push(0x42n); ec1.s.push(0n); evmMemRW(0x52, ec1);
  if (ec1.ok) throw new Error("mstore oog base gas");
  const ec2 = mk(2n); ec2.s.push(0n); evmMemRW(0x51, ec2);
  if (ec2.ok) throw new Error("mload oog base gas");
  const ec3 = mk(2n); ec3.s.push(0xffn); ec3.s.push(0n); evmMemRW(0x53, ec3);
  if (ec3.ok) throw new Error("mstore8 oog base gas");
  const ec4 = mk(1n); evmMemRW(0x59, ec4);
  if (ec4.ok) throw new Error("msize oog");
});
