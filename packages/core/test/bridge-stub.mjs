// Test double for the virtual __mygo_bridge module.
// The full bridge method set, recording state and reset helpers are generated
// from schema/bridge.json by cmd/bridgegen into bridge-stub.generated.mjs;
// this barrel keeps the stable ./bridge-stub.mjs import path for core and
// mygoui-tsx unit tests.
export * from "./bridge-stub.generated.mjs";
