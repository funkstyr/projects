export type LeaderboardEntry = { agentSymbol: string; credits: number };

export function leaderboardLabel(entry: LeaderboardEntry): string {
  return `${entry.agentSymbol}: ${entry.credits.toLocaleString("en-US")}`;
}
