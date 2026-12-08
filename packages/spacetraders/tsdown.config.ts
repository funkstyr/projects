import { browserPreset } from "@projects/config/tsdown";

// The modules that define arktype Types get their own chunk (ADR 0013): the apps' precompile
// refuses reads like `path.to` in any compiled module that imports arktype, and the one
// entry would otherwise bundle every screen beside the schemas.
export default browserPreset({
  outputOptions: {
    codeSplitting: {
      groups: [
        {
          name: "session-schemas",
          test: /src[\\/](session[\\/]session-store|market[\\/]price-book|survey[\\/]survey-store|galaxy[\\/]known-systems)\.ts$/,
        },
      ],
    },
  },
});
