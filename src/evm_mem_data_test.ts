import { type EC } from "./evm_mem_rw.ts";
import { evmMemData } from "./evm_mem_data.ts";

function mk(opts: { cd?: Uint8Array; code?: Uint8Array; gas?: bigint } = {}): EC {
  return { s: [], g: opts.gas ?? 1000000n, ok: true, mem: [], cd: opts.cd ?? new Uint8Array(0), code: opts.code ?? new Uint8Array(0) };
}

Deno.test("evmMemData: calldata opcodes (CALLDATASIZE/CALLDATALOAD/CALLDATACOPY)", () => {
  const ec1 = mk(); evmMemData(0x36, ec1);
  if (ec1.s[0] !== 0n) throw new Error("cdsize empty");
  const ec2 = mk({ cd: new Uint8Array(36) }); evmMemData(0x36, ec2);
  if (ec2.s[0] !== 36n) throw new Error("cdsize data");
  const cd1 = new Uint8Array(32); cd1[31] = 0x42;
  const ec3 = mk({ cd: cd1 }); ec3.s.push(0n); evmMemData(0x35, ec3);
  if (ec3.s[0] !== 0x42n) throw new Error("cdload basic");
  const ec4 = mk({ cd: new Uint8Array([0xaa, 0xbb]) });
  ec4.s.push(0n); evmMemData(0x35, ec4);
  if (ec4.s[0] !== (0xaabbn << 240n)) throw new Error("cdload pad: 0x" + ec4.s[0].toString(16).slice(0, 8));
  const cd2 = new Uint8Array(64); cd2[63] = 0x01;
  const ec5 = mk({ cd: cd2 }); ec5.s.push(0x20n); evmMemData(0x35, ec5);
  if (ec5.s[0] !== 1n) throw new Error("cdload offset: " + ec5.s[0]);
  const cd3 = new Uint8Array(36); cd3[0] = 0xa9; cd3[1] = 0x05; cd3[2] = 0x9c; cd3[3] = 0xbb;
  const ec6 = mk({ cd: cd3 }); ec6.s.push(0n); evmMemData(0x35, ec6);
  if ((ec6.s[0] >> 224n) !== 0xa9059cbbn) throw new Error("cdload selector");
  const ec7 = mk({ cd: new Uint8Array([0xde, 0xad, 0xbe, 0xef]) });
  ec7.s.push(4n); ec7.s.push(0n); ec7.s.push(0n); evmMemData(0x37, ec7);
  const top4 = ec7.mem.slice(0, 4).reduce((a, b) => a * 256 + b, 0);
  if (top4 !== 0xdeadbeef) throw new Error("cdcopy val: 0x" + top4.toString(16));
  if (!ec7.mem.slice(4, 32).every((b) => b === 0)) throw new Error("cdcopy zeros");
});

Deno.test("evmMemData: code opcodes (CODESIZE/CODECOPY)", () => {
  const code1 = new Uint8Array([0x60, 0x00, 0x38]);
  const ec1 = mk({ code: code1 }); ec1.s.push(0n); evmMemData(0x38, ec1);
  if (ec1.s[ec1.s.length - 1] !== 3n) throw new Error("codesize: " + ec1.s[ec1.s.length - 1]);
  const code2 = new Uint8Array([0x60, 0x0c, 0x60, 0x00, 0x60, 0x00, 0x39, 0x60, 0x00, 0x60, 0x0c, 0xf3]);
  const ec2 = mk({ code: code2 });
  ec2.s.push(12n); ec2.s.push(0n); ec2.s.push(0n); evmMemData(0x39, ec2);
  if (ec2.mem.length < 12) throw new Error("codecopy mem size");
  for (let i = 0; i < 12; i++) if (ec2.mem[i] !== code2[i]) throw new Error("codecopy self at " + i);
  const code3 = new Uint8Array([0x60, 0x02, 0x60, 0x02, 0x60, 0x00, 0x39, 0x60, 0x00, 0x60, 0x20, 0xf3]);
  const ec3 = mk({ code: code3 });
  ec3.s.push(2n); ec3.s.push(2n); ec3.s.push(0n); evmMemData(0x39, ec3);
  if (ec3.mem[0] !== 0x60) throw new Error("codecopy partial[0]: 0x" + ec3.mem[0].toString(16));
  if (ec3.mem[1] !== 0x02) throw new Error("codecopy partial[1]: 0x" + ec3.mem[1].toString(16));
  if (!ec3.mem.slice(2, 32).every((b) => b === 0)) throw new Error("codecopy partial zeros");
});

Deno.test("evmMemData: KECCAK256 spec vectors", () => {
  const ec1 = mk();
  ec1.s.push(0n); ec1.s.push(0n);
  evmMemData(0x20, ec1);
  const emptyHash = 0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470n;
  if (ec1.s[0] !== emptyHash) throw new Error("keccak empty: 0x" + ec1.s[0].toString(16).slice(0, 16));
  const ec2 = mk(); ec2.mem = [0xff];
  while (ec2.mem.length < 32) ec2.mem.push(0);
  ec2.s.push(1n); ec2.s.push(0n);
  evmMemData(0x20, ec2);
  const ffHash = 0x8b1a944cf13a9a1c08facb2c9e98623ef3254d2ddb48113885c3e8e97fec8db9n;
  if (ec2.s[0] !== ffHash) throw new Error("keccak ff: 0x" + ec2.s[0].toString(16).slice(0, 16));
  const ec3 = mk();
  for (let i = 0; i < 31; i++) ec3.mem.push(0);
  ec3.mem.push(1);
  while (ec3.mem.length < 32) ec3.mem.push(0);
  ec3.s.push(32n); ec3.s.push(0n);
  evmMemData(0x20, ec3);
  const wordHash = 0xb10e2d527612073b26eecdfd717e6a320cf44b4afac2b0732d9fcbe2b7fa0cf6n;
  if (ec3.s[0] !== wordHash) throw new Error("keccak word: 0x" + ec3.s[0].toString(16).slice(0, 16));
  const ec4 = mk(); ec4.mem = [0xff]; while (ec4.mem.length < 32) ec4.mem.push(0);
  ec4.s.push(1n); ec4.s.push(0n); const g0 = ec4.g; evmMemData(0x20, ec4);
  if (g0 - ec4.g !== 36n) throw new Error("keccak gas: " + (g0 - ec4.g));
});

Deno.test("evmMemData: memory expansion OOG", () => {
  const ec1: EC = { s: [], g: 36n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) };
  ec1.s.push(1n); ec1.s.push(0n); evmMemData(0x20, ec1);
  if (ec1.ok) throw new Error("keccak expand oog should fail");
  const ec2: EC = { s: [], g: 6n, ok: true, mem: [], cd: new Uint8Array([0xff]), code: new Uint8Array(0) };
  ec2.s.push(1n); ec2.s.push(0n); ec2.s.push(0n); evmMemData(0x37, ec2);
  if (ec2.ok) throw new Error("calldatacopy expand oog should fail");
  const ec3: EC = { s: [], g: 6n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array([0xbb]) };
  ec3.s.push(1n); ec3.s.push(0n); ec3.s.push(0n); evmMemData(0x39, ec3);
  if (ec3.ok) throw new Error("codecopy expand oog should fail");
});

Deno.test("evmMemData: stack underflow, overflow, OOG, out-of-bounds copy, unrecognized", () => {
  const ec1 = mk(); evmMemData(0x35, ec1);
  if (ec1.ok) throw new Error("cdload underflow");
  const ec2 = mk(); ec2.s.push(0n); ec2.s.push(0n); evmMemData(0x37, ec2);
  if (ec2.ok) throw new Error("cdcopy underflow");
  const ec3 = mk({ gas: 2n }); ec3.s.push(0n); evmMemData(0x35, ec3);
  if (ec3.ok) throw new Error("cdload oog");
  const ec4 = mk({ gas: 20n }); ec4.s.push(0n); ec4.s.push(0n); evmMemData(0x20, ec4);
  if (ec4.ok) throw new Error("keccak oog");
  const ec5 = mk(); for (let i = 0; i < 1024; i++) ec5.s.push(0n);
  evmMemData(0x36, ec5); if (ec5.ok) throw new Error("cdsize overflow");
  const ec6 = mk({ gas: 35n }); ec6.mem = [0xff]; while (ec6.mem.length < 32) ec6.mem.push(0);
  ec6.s.push(1n); ec6.s.push(0n); evmMemData(0x20, ec6);
  if (ec6.ok) throw new Error("keccak oog2");
  const ec7: EC = { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array([0xaa]), code: new Uint8Array(0) };
  ec7.s.push(4n); ec7.s.push(0n); ec7.s.push(0n); evmMemData(0x37, ec7);
  if (ec7.mem[0] !== 0xaa) throw new Error("cdcopy bounds[0]");
  if (!ec7.mem.slice(1, 4).every((b) => b === 0)) throw new Error("cdcopy bounds zeros");
  const ec8: EC = { s: [], g: 1000000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array([0xbb]) };
  ec8.s.push(4n); ec8.s.push(0n); ec8.s.push(0n); evmMemData(0x39, ec8);
  if (ec8.mem[0] !== 0xbb) throw new Error("codecopy bounds[0]");
  if (!ec8.mem.slice(1, 4).every((b) => b === 0)) throw new Error("codecopy bounds zeros");
  const ec9 = mk(); const r = evmMemData(0x50, ec9);
  if (r) throw new Error("unknown returns false");
  if (!ec9.ok) throw new Error("unknown should not affect ok");
});
