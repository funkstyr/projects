// What a chat Room is called wherever it shows: its name, else the start of its slug.
export function roomName(room: { slug: string; name: string | null }): string {
  return room.name ?? `Room ${room.slug.slice(0, 6)}`;
}
