import { run as erc20 } from "./demos/erc20.ts";
import { run as fibonacci } from "./demos/fibonacci.ts";
import { run as collatz } from "./demos/collatz.ts";

console.log("=== Mini EVM demos ===\n");

erc20();
console.log();
fibonacci();
console.log();
collatz();
