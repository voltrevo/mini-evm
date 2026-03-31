// Tests for evmArith: gas accounting (EXP gas = 10 + 50*byteLen(exp))
export class Test {
  static name = "evmArith: EXP gas = 10 + 50*byteLen(exp), python3-verified";
  run(evmArith: (op:number, ec:{s:bigint[];g:bigint;ok:boolean}) => boolean): void {
    const chkGas=(exp:bigint,a:bigint,expectedGas:bigint,desc:string)=>{
      const g0=10000n;
      const ec={s:[exp,a],g:g0,ok:true};
      evmArith(0x0a,ec);
      if(!ec.ok)throw new Error(desc+": err");
      const used=g0-ec.g;
      if(used!==expectedGas)throw new Error(desc+": gas used "+used+" want "+expectedGas);
    };
    // b=0: no extra gas, gas=10
    chkGas(0n,2n,10n,"EXP b=0 gas=10");
    // b=10 (0xa, 1 hex char, 1 byte): gas=10+50=60
    chkGas(10n,2n,60n,"EXP b=10 gas=60");
    // b=255 (0xff, 1 byte): gas=60
    chkGas(255n,3n,60n,"EXP b=255 gas=60");
    // b=256 (0x100, 2 bytes): gas=110
    chkGas(256n,2n,110n,"EXP b=256 gas=110");
    // b=65535 (0xffff, 2 bytes): gas=110
    chkGas(65535n,2n,110n,"EXP b=65535 gas=110");
    // OOG: EXP with only 5 gas (needs 60 for b=10)
    const e2={s:[10n,2n],g:5n,ok:true};evmArith(0x0a,e2);
    if(e2.ok)throw new Error("should OOG");
  }
}
