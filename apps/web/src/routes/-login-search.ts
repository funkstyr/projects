export type LoginSearch = { redirect?: string };

// Same-origin path only. Rejects external URLs, protocol-relative paths
// (`//evil.com`, which the History API resolves to a remote origin), and
// the rarer `/\\evil.com` form some browsers also coerce. An unusable
// `redirect` is dropped rather than rejected, so a bad link still lands on
// the login page. Checked by hand, not with arktype, so the entry chunk
// (which holds every route's validateSearch) carries no validator runtime.
export function validateLoginSearch(search: { readonly redirect?: unknown }): LoginSearch {
  const { redirect } = search;

  if (redirect !== String(redirect)) {
    return {};
  }

  const sameOrigin =
    redirect.startsWith("/") && !redirect.startsWith("//") && !redirect.startsWith("/\\");

  return sameOrigin ? { redirect } : {};
}
