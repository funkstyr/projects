// The web apps' two public vars, checked by hand: this module is in every web app's entry chunk,
// and a schema library (zod, t3-env) would cost more bytes than the checks themselves.

type ImportMetaEnvRecord = Readonly<Record<string, string | boolean | undefined>>;

export type WebEnv = {
  readonly VITE_SERVER_URL: string;
  // When set, tic-tac-toe and Royalty Rooms connect here (the Cloudflare rooms-worker) as
  // signed-out guests, instead of to `VITE_SERVER_URL` with a session.
  readonly VITE_ROOM_HOST: string | undefined;
};

const DEFAULT_SERVER_URL = "http://localhost:3000";

// An empty string counts as unset; anything else set must parse as a URL, kept as written.
function optionalUrl(raw: ImportMetaEnvRecord, name: keyof WebEnv): string | undefined {
  const value = raw[name];

  if (value === undefined || value === "") {
    return undefined;
  }

  if (value === true || value === false || !URL.canParse(value)) {
    throw new Error(`Invalid environment variable ${name}: expected a URL`);
  }

  return value;
}

export function parseWebEnv(raw: ImportMetaEnvRecord): WebEnv {
  return {
    VITE_SERVER_URL: optionalUrl(raw, "VITE_SERVER_URL") ?? DEFAULT_SERVER_URL,
    VITE_ROOM_HOST: optionalUrl(raw, "VITE_ROOM_HOST"),
  };
}

// SAFETY: this module is only consumed by Vite-bundled apps, where Vite defines `import.meta.env`
// as a flat object of string/boolean values (`VITE_*` vars plus MODE/DEV/PROD/SSR). This package
// has no `vite/client` types to describe that, so the shape is stated here.
export const env: WebEnv = parseWebEnv(
  (import.meta as ImportMeta & { env: ImportMetaEnvRecord }).env,
);
