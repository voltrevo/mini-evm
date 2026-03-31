// Tests for evmArith: edge cases — underflow, overflow, zero divisors, SIGNEXTEND b>=31
export class Test {
  static name = "evmArith: stack under/overflow, SDIV/SMOD/ADDMOD/MULMOD by 0, SIGNEXTEND b>=31";
  run(evmArith: (op:number, ec:{s:bigint[];g:bigint;ok:boolean}) => boolean): void {
    // stack underflow on ADD (pops 2, only 1 on stack)
    const e1={s:[1n],g:1000n,ok:true};evmArith(0x01,e1);
    if(e1.ok)throw new Error("underflow should set ok=false");
    // Stack overflow: ADD pops 2 then pushes 1. Starting with 1026 elements:
    // after 2 pops: 1024, then push: 1024>=1024 -> overflow.
    const big = new Array(1026).fill(0n);
    const e2={s:big,g:1000n,ok:true};evmArith(0x01,e2); // ADD
    if(e2.ok)throw new Error("overflow should set ok=false");
    // SDIV by 0 = 0
    {const e={s:[0n,10n],g:1000n,ok:true};evmArith(0x05,e);if(e.s[0]!==0n)throw new Error("SDIV/0!=0");}
    // SMOD by 0 = 0
    {const e={s:[0n,10n],g:1000n,ok:true};evmArith(0x07,e);if(e.s[0]!==0n)throw new Error("SMOD/0!=0");}
    // ADDMOD N=0 = 0
    {const e={s:[0n,10n,10n],g:1000n,ok:true};evmArith(0x08,e);if(e.s[0]!==0n)throw new Error("ADDMOD N=0!=0");}
    // MULMOD N=0 = 0
    {const e={s:[0n,10n,10n],g:1000n,ok:true};evmArith(0x09,e);if(e.s[0]!==0n)throw new Error("MULMOD N=0!=0");}
    // SIGNEXTEND b>=31: no sign extension, return x unchanged
    const M=2n**256n;
    {const e={s:[0xffn,31n],g:1000n,ok:true};evmArith(0x0b,e);if(e.s[0]!==0xffn)throw new Error("SEXT b=31");}
    {const e={s:[M-1n,100n],g:1000n,ok:true};evmArith(0x0b,e);if(e.s[0]!==M-1n)throw new Error("SEXT b=100");}
  }
}
