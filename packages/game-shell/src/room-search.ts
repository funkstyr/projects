// A Room page's search. `?visibility=public` is set only by the guest
// opening a public Room; the rooms-worker ignores it once the Room exists,
// so a shared link carrying it changes nothing.
export type RoomSearch = { visibility?: "public" };

// Takes the raw search TanStack Router parsed from the URL. Checked by hand, not with arktype,
// so the app's entry chunk (which holds every route's validateSearch) carries no validator runtime.
export function validateRoomSearch(search: { readonly visibility?: unknown }): RoomSearch {
  return search["visibility"] === "public" ? { visibility: "public" } : {};
}
