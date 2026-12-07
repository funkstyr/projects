import { browserPreset } from "@projects/config/tsdown";

// TODO(task 3): drop the override once src/sdk.ts and src/query.ts exist; the
// preset's top-level src/*.ts glob matches nothing until then.
export default browserPreset({ entry: ["src/gen/sdk.gen.ts"] });
