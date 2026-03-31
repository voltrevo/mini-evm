import { evmExecute } from "./src/evm_execute.ts";

// Demo: PUSH1 0x42, MSTORE(0), RETURN(0, 32)
const code = new Uint8Array([0x60, 0x42, 0x60, 0x00, 0x52, 0x60, 0x20, 0x60, 0x00, 0xf3]);
const result = evmExecute({ code });

console.log("success:", result.success);
console.log("returnData:", result.returnData);
console.log("gasUsed:", result.gasUsed);
