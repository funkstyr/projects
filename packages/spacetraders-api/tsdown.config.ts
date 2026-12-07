import { browserPreset } from "@projects/config/tsdown";

// The arktype error-body schema gets its own chunk (ADR 0013): the apps' precompile refuses
// reads like `path.to` in any compiled module that imports arktype, and the generated SDK has them.
export default browserPreset({
  outputOptions: {
    codeSplitting: {
      groups: [{ name: "error-body", test: /src[\\/]lib[\\/]error-body\.ts$/ }],
    },
  },
});
