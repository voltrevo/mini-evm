// Tests for evmArith: stack is [bottom,...,top], pop() returns last element
// All expected values verified against EVM spec and python3 arithmetic
export class Test {
  static name = "evmArith: ADD/SUB/MUL/DIV/SDIV/MOD/SMOD/ADDMOD/MULMOD/EXP/SIGNEXTEND";
  run(evmArith: (op:number, ec:{s:bigint[];g:bigint;ok:boolean}) => boolean): void {
    type EC={s:bigint[];g:bigint;ok:boolean};
    const M=2n**256n;
    // stack notation: [bottom, ..., top]. top is what's popped first.
    const ec=(stack:bigint[]):EC=>({s:[...stack],g:1000n,ok:true});
    const top=(e:EC)=>e.s[e.s.length-1];
    const chk=(op:number,stack:bigint[],expected:bigint,desc:string)=>{
      const e=ec(stack);evmArith(op,e);
      if(!e.ok)throw new Error(desc+": err");
      if(top(e)!==expected)throw new Error(desc+": got "+top(e)+" want "+expected);
    };
    // ADD: [3,5]->8, wrap: [2^256-1,1]->0
    chk(0x01,[3n,5n],8n,"ADD basic");
    chk(0x01,[1n,M-1n],0n,"ADD wrap");
    // SUB: [10,3]->7 (a=3 popped first, b=10), spec: top=3,second=10 -> wrong
    // spec: PUSH 3, PUSH 10, SUB -> pop a=10, pop b=3, a-b=7
    // So stack [bottom=3, top=10]: pop a=10, b=3, 10-3=7
    chk(0x03,[3n,10n],7n,"SUB 10-3=7");
    chk(0x03,[1n,0n],M-1n,"SUB 0-1 wraps");
    // MUL: [6,7]->42
    chk(0x02,[6n,7n],42n,"MUL 7*6");
    chk(0x02,[2n**128n,2n**128n],0n,"MUL overflow");
    // DIV: [3,10]->3 (a=10,b=3 -> 10/3=3)
    chk(0x04,[3n,10n],3n,"DIV 10/3");
    chk(0x04,[0n,10n],0n,"DIV by 0");
    // SDIV: -10/3 = -3. -10 as u256 = M-10. 3 on bottom, M-10 on top.
    chk(0x05,[3n,M-10n],M-3n,"SDIV -10/3=-3");
    // SDIV: -2^255 / -1 = -2^255 (special case, no overflow in u256 repr)
    chk(0x05,[M-1n,2n**255n],2n**255n,"SDIV MIN/-1=MIN");
    // MOD: [3,10]->1
    chk(0x06,[3n,10n],1n,"MOD 10%3=1");
    chk(0x06,[0n,10n],0n,"MOD by 0");
    // SMOD: -10%3=-1 in signed, result=-1=M-1. Stack: [3,M-10]
    chk(0x07,[3n,M-10n],M-1n,"SMOD -10%3=-1");
    // ADDMOD: (10+10)%8=4. Stack: [8,10,10] (8=bottom, 10=top=a)
    chk(0x08,[8n,10n,10n],4n,"ADDMOD 20%8=4");
    // ADDMOD big: (2^256-1+2)%(2^256-1)=2. Stack: [M-1,2,M-1]
    chk(0x08,[M-1n,2n,M-1n],2n,"ADDMOD big");
    // MULMOD: (10*10)%8=4
    chk(0x09,[8n,10n,10n],4n,"MULMOD 100%8=4");
    // EXP: 2^10=1024
    chk(0x0a,[10n,2n],1024n,"EXP 2^10");
    chk(0x0a,[0n,0n],1n,"EXP 0^0=1");
    chk(0x0a,[256n,2n],0n,"EXP 2^256=0");
    // SIGNEXTEND: pop b (byte width) first, then x (value). b on top, x second.
    // [x, b]: b on top (popped first), x second
    chk(0x0b,[0xffn,0n],M-1n,"SEXT(0,0xff)");
    chk(0x0b,[0x7fn,0n],0x7fn,"SEXT(0,0x7f)");
    chk(0x0b,[0x0180n,1n],0x0180n,"SEXT(1,0x0180)");
    // returns false for unknown ops
    const e2=ec([]);const r=evmArith(0x00,e2);if(r)throw new Error("should return false for STOP");
  }
}
