import React, { useState, useRef, useEffect } from "react";
import { GameEngine } from "./game/GameEngine";
import { RacerTelemetry, SpeedClass } from "./types";
import { HUD } from "./components/HUD";
import { CraftSelector } from "./components/CraftSelector";
import { LeaderboardModal } from "./components/LeaderboardModal";
import { FinishRaceModal } from "./components/FinishRaceModal";
import { SettingsModal } from "./components/SettingsModal";

export default function App() {
  const [gameState, setGameState] = useState<"menu" | "racing" | "finished">("menu");

  // Selection states
  const [selectedCraftId, setSelectedCraftId] = useState<string>("icarus_apex");
  const [selectedTrackId, setSelectedTrackId] = useState<string>("neo_tokyo");
  const [selectedSpeedClass, setSelectedSpeedClass] = useState<SpeedClass>("Apex");
  const [playerName, setPlayerName] = useState<string>("Pilot_Alpha");

  // Telemetry & Results
  const [playerTelemetry, setPlayerTelemetry] = useState<RacerTelemetry | null>(null);
  const [opponentTelemetry, setOpponentTelemetry] = useState<RacerTelemetry[]>([]);
  const [notification, setNotification] = useState<{ text: string; color: string } | null>(null);

  const [raceResults, setRaceResults] = useState<{
    totalTime: number;
    bestLap: number;
    position: number;
  }>({ totalTime: 0, bestLap: 0, position: 1 });

  // Modal States
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  // Engine Ref
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Clear notification timer helper
  const showNotification = (text: string, color = "#00f0ff") => {
    setNotification({ text, color });
    setTimeout(() => setNotification(null), 2500);
  };

  const handleStartRace = (
    craftId: string,
    trackId: string,
    speedClass: SpeedClass,
    name: string
  ) => {
    setSelectedCraftId(craftId);
    setSelectedTrackId(trackId);
    setSelectedSpeedClass(speedClass);
    setPlayerName(name || "Pilot_Alpha");
    setGameState("racing");
  };

  useEffect(() => {
    if (gameState === "racing" && canvasContainerRef.current) {
      // Initialize 3D Engine
      const engine = new GameEngine(canvasContainerRef.current, {
        onTelemetryUpdate: (player, opps) => {
          setPlayerTelemetry(player);
          setOpponentTelemetry(opps);
        },
        onLapComplete: (lap, time) => {
          showNotification(`LAP ${lap} CLEAR: ${time.toFixed(2)}s`, "#00f0ff");
        },
        onRaceFinish: (totalTime, bestLap, position) => {
          setRaceResults({ totalTime, bestLap, position });
          setGameState("finished");
        },
        onNotification: (text, color) => {
          showNotification(text, color);
        }
      });

      engine.init(selectedCraftId, selectedTrackId, selectedSpeedClass);
      engine.startRace();
      engineRef.current = engine;

      return () => {
        engine.destroy();
        engineRef.current = null;
      };
    }
  }, [gameState, selectedCraftId, selectedTrackId, selectedSpeedClass]);

  const handleRestartRace = () => {
    setGameState("menu");
    setTimeout(() => {
      setGameState("racing");
    }, 50);
  };

  const handleReturnHome = () => {
    if (engineRef.current) {
      engineRef.current.destroy();
      engineRef.current = null;
    }
    setGameState("menu");
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none">
      {/* 1. Menu State */}
      {gameState === "menu" && (
        <CraftSelector
          onStartRace={handleStartRace}
          onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      )}

      {/* 2. Racing / Finished WebGL Canvas Stage */}
      {(gameState === "racing" || gameState === "finished") && (
        <div className="relative w-full h-full">
          {/* 3D Canvas Mount */}
          <div ref={canvasContainerRef} className="w-full h-full" />

          {/* In-Game HUD */}
          <HUD
            player={playerTelemetry}
            opponents={opponentTelemetry}
            notificationText={notification?.text || null}
            notificationColor={notification?.color || "#00f0ff"}
            totalLaps={3}
            onTouchControl={(input) => {
              if (engineRef.current) engineRef.current.setTouchControls(input);
            }}
          />
        </div>
      )}

      {/* Finish Race Summary Modal */}
      <FinishRaceModal
        isOpen={gameState === "finished"}
        totalTime={raceResults.totalTime}
        bestLap={raceResults.bestLap}
        position={raceResults.position}
        hovercraftId={selectedCraftId}
        trackId={selectedTrackId}
        speedClass={selectedSpeedClass}
        playerName={playerName}
        onRestart={handleRestartRace}
        onHome={handleReturnHome}
        onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
      />

      {/* Global Leaderboard Modal */}
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        currentTrackId={selectedTrackId}
        currentSpeedClass={selectedSpeedClass}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
