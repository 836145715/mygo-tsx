// Protocol and artifact metadata constants shared by the CLI build/dev paths.
export const PROTOCOL_VERSION = 1;
export const MIN_ENGINE_VERSION = "0.4.0";
// Default `dev` keeps emitting the legacy schema 1 Reload manifest; `dev --hmr`
// emits schema 2 events carrying HMR update payload/manifest fields.
export const DEV_BRIDGE_SCHEMA = 1;
export const DEV_BRIDGE_SCHEMA_HMR = 2;
