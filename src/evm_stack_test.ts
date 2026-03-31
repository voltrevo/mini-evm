import { type EC } from "./evm_mem_rw.ts";
import { evmStack } from "./evm_stack.ts";

function mkEC(gas?: bigint): EC {
  return { s: [], g: gas ?? 1000n, ok: true, mem: [], cd: new Uint8Array(0), code: new Uint8Array(0) };
}

Deno.test("evmStack: PUSH/POP/DUP/SWAP unit tests", () => {
  const ec1 = mkEC();
  const np1 = evmStack(0x60, ec1, 0, new Uint8Array([0x42]));
  if (np1 !== 1) throw new Error(`push1 pc: ${np1}`);
  if (ec1.s[0] !== 66n) throw new Error(`push1 val: ${ec1.s[0]}`);
  if (ec1.g !== 997n) throw new Error(`push1 gas: ${ec1.g}`);
  const ec2 = mkEC();
  ec2.s = [5n, 7n];
  evmStack(0x50, ec2, 0, new Uint8Array(0));
  if (ec2.s.length !== 1 || ec2.s[0] !== 5n) throw new Error("pop");
  if (ec2.g !== 998n) throw new Error(`pop gas: ${ec2.g}`);
  const ec3 = mkEC();
  ec3.s = [3n];
  evmStack(0x80, ec3, 0, new Uint8Array(0));
  if (ec3.s.length !== 2 || ec3.s[1] !== 3n) throw new Error("dup1");
  const ec4 = mkEC();
  ec4.s = [1n, 2n];
  evmStack(0x90, ec4, 0, new Uint8Array(0));
  if (ec4.s[0] !== 2n || ec4.s[1] !== 1n) throw new Error("swap1");
  const ec5 = mkEC();
  if (evmStack(0x01, ec5, 0, new Uint8Array(0)) !== false) throw new Error("unrecognized");
});

Deno.test("evmStack: OOG, underflow, overflow, PUSH padding edge cases", () => {
  const ec1 = mkEC(2n);
  evmStack(0x60, ec1, 0, new Uint8Array([0x01]));
  if (ec1.ok) throw new Error("oog should fail");
  const ec2 = mkEC();
  evmStack(0x60, ec2, 0, new Uint8Array(0));
  if (ec2.s[0] !== 0n) throw new Error(`push-pad: ${ec2.s[0]}`);
  const ec3 = mkEC();
  evmStack(0x80, ec3, 0, new Uint8Array(0));
  if (ec3.ok) throw new Error("dup1 underflow");
  const ec4 = mkEC();
  ec4.s = [5n];
  evmStack(0x90, ec4, 0, new Uint8Array(0));
  if (ec4.ok) throw new Error("swap1 underflow");
  const ec5 = mkEC(100000n);
  for (let i = 0; i < 1024; i++) ec5.s.push(0n);
  evmStack(0x60, ec5, 0, new Uint8Array([0x01]));
  if (ec5.ok) throw new Error("stack overflow");
  const ec6 = mkEC();
  evmStack(0x50, ec6, 0, new Uint8Array(0));
  if (ec6.ok) throw new Error("pop empty");
});
