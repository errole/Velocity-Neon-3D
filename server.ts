import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

interface LeaderboardRecord {
  id: string;
  playerName: string;
  hovercraft: string;
  trackId: string;
  speedClass: "Novice" | "Apex" | "Warp";
  lapTime: number; // in seconds
  totalTime: number; // in seconds
  timestamp: string;
  countryCode?: string;
}

// In-memory global leaderboard with initial top racer records
const leaderboard: LeaderboardRecord[] = [
  {
    id: "rec_1",
    playerName: "CyberGhost99",
    hovercraft: "icarus_apex",
    trackId: "neo_tokyo",
    speedClass: "Warp",
    lapTime: 28.42,
    totalTime: 86.15,
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    countryCode: "JP"
  },
  {
    id: "rec_2",
    playerName: "VaderSpeed",
    hovercraft: "solaris_pod",
    trackId: "neo_tokyo",
    speedClass: "Warp",
    lapTime: 29.10,
    totalTime: 88.40,
    timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
    countryCode: "US"
  },
  {
    id: "rec_3",
    playerName: "EnterpriseX",
    hovercraft: "enterprise_warp",
    trackId: "orion_ring",
    speedClass: "Apex",
    lapTime: 32.15,
    totalTime: 97.20,
    timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
    countryCode: "GB"
  },
  {
    id: "rec_4",
    playerName: "NeonRacer2099",
    hovercraft: "cyber_phantom",
    trackId: "magma_canyon",
    speedClass: "Apex",
    lapTime: 34.80,
    totalTime: 105.10,
    timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
    countryCode: "DE"
  },
  {
    id: "rec_5",
    playerName: "Skywalker_SE",
    hovercraft: "solaris_pod",
    trackId: "neo_tokyo",
    speedClass: "Novice",
    lapTime: 35.22,
    totalTime: 108.90,
    timestamp: new Date(Date.now() - 3600000 * 30).toISOString(),
    countryCode: "CA"
  }
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", game: "Velocity Neon 3D" });
  });

  // Get global leaderboards
  app.get("/api/leaderboard", (req, res) => {
    const { trackId, speedClass } = req.query;

    let filtered = [...leaderboard];
    if (trackId) {
      filtered = filtered.filter((r) => r.trackId === trackId);
    }
    if (speedClass) {
      filtered = filtered.filter((r) => r.speedClass === speedClass);
    }

    // Sort by best lap time (ascending)
    filtered.sort((a, b) => a.lapTime - b.lapTime);

    res.json({
      success: true,
      records: filtered.slice(0, 50)
    });
  });

  // Post a new race record
  app.post("/api/leaderboard", (req, res) => {
    const { playerName, hovercraft, trackId, speedClass, lapTime, totalTime, countryCode } = req.body;

    if (!playerName || !hovercraft || !trackId || !speedClass || !lapTime) {
      res.status(400).json({ error: "Missing required record parameters" });
      return;
    }

    const newRecord: LeaderboardRecord = {
      id: "rec_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      playerName: String(playerName).trim().slice(0, 20) || "Anonymous",
      hovercraft,
      trackId,
      speedClass,
      lapTime: Number(lapTime),
      totalTime: Number(totalTime || lapTime * 3),
      timestamp: new Date().toISOString(),
      countryCode: countryCode || "UN"
    };

    leaderboard.push(newRecord);

    // Keep top 200 overall
    if (leaderboard.length > 200) {
      leaderboard.sort((a, b) => a.lapTime - b.lapTime);
      leaderboard.pop();
    }

    res.json({
      success: true,
      record: newRecord,
      rank: leaderboard.filter((r) => r.trackId === trackId && r.speedClass === speedClass).sort((a, b) => a.lapTime - b.lapTime).findIndex((r) => r.id === newRecord.id) + 1
    });
  });

  // Vite middleware in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Velocity Neon 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
