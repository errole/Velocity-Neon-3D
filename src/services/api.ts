import { LeaderboardEntry, SpeedClass } from "../types";

const API_BASE = "";

export async function fetchLeaderboard(trackId?: string, speedClass?: SpeedClass): Promise<LeaderboardEntry[]> {
  try {
    const params = new URLSearchParams();
    if (trackId) params.append("trackId", trackId);
    if (speedClass) params.append("speedClass", speedClass);

    const res = await fetch(`${API_BASE}/api/leaderboard?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to fetch leaderboard");
    const data = await res.json();
    return data.records || [];
  } catch (error) {
    console.warn("Leaderboard API error, returning fallback local entries:", error);
    // Fallback stored in localStorage
    const local = localStorage.getItem("velocity_neon_records");
    if (local) {
      try {
        const parsed: LeaderboardEntry[] = JSON.parse(local);
        return parsed.filter(
          (e) => (!trackId || e.trackId === trackId) && (!speedClass || e.speedClass === speedClass)
        );
      } catch {
        // ignore
      }
    }
    return [];
  }
}

export async function submitRaceRecord(entry: {
  playerName: string;
  hovercraft: string;
  trackId: string;
  speedClass: SpeedClass;
  lapTime: number;
  totalTime: number;
  countryCode?: string;
}): Promise<{ success: boolean; rank?: number; record?: LeaderboardEntry }> {
  try {
    const res = await fetch(`${API_BASE}/api/leaderboard`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry)
    });
    if (!res.ok) throw new Error("Failed to submit score");
    const data = await res.json();

    // Also cache locally
    const existing = localStorage.getItem("velocity_neon_records");
    let records: LeaderboardEntry[] = [];
    if (existing) {
      try { records = JSON.parse(existing); } catch { records = []; }
    }
    if (data.record) {
      records.push(data.record);
      localStorage.setItem("velocity_neon_records", JSON.stringify(records));
    }

    return data;
  } catch (error) {
    console.warn("Submit record failed, saving to localStorage:", error);
    const localRecord: LeaderboardEntry = {
      id: "local_" + Date.now(),
      ...entry,
      timestamp: new Date().toISOString()
    };
    const existing = localStorage.getItem("velocity_neon_records");
    let records: LeaderboardEntry[] = [];
    if (existing) {
      try { records = JSON.parse(existing); } catch { records = []; }
    }
    records.push(localRecord);
    localStorage.setItem("velocity_neon_records", JSON.stringify(records));
    return { success: true, rank: 1, record: localRecord };
  }
}
