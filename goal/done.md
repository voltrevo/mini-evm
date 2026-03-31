## Done when

Every tag (backtick-wrapped, starting with §) in this goal's files defines a
testable requirement. Each one must have a corresponding test verifying the
stated behavior.

The single entry point for testing is the `evmExecute` function. All tags must
be covered by tests reachable from this atom:

```
zts goal coverage mini-evm --entries <evmExecute-hash>
```

Do not add other atoms as entry points to inflate coverage.

### Verification approach

For each opcode, the test atom should:
1. Construct the minimal bytecode exercising that opcode
2. Call `evmExecute` with that bytecode (and calldata if needed)
3. Assert the expected stack state via returnData, or assert success/failure

For stress tests, verify the complete returnData against independently computed
expected values.

### Real EVM compatibility

The shadow interpreter must be **bit-exact** with real EVM behavior. Use
interactive testing (exploratory shell work) to validate against a real EVM
implementation. Run the same bytecode through the shadow interpreter and through
a real node or tool (e.g. Foundry `cast`, `evm` CLI, Python `pyevm`, or any
EVM you can run in the sandbox). Compare returnData, success/failure, and gas.
Any divergence is a bug. Document real-EVM validation results in goal comments.

### Dependencies

The corpus already has SHA-256 atoms. Keccak-256 uses a different sponge
construction (different padding, different constants) — it must be built from
scratch or use existing keccak atoms if available. Search the corpus first.