import React, { useState } from "react";
import { HovercraftConfig, SpeedClass, TrackConfig } from "../types";
import { HOVERCRAFTS } from "../game/hovercrafts";
import { TRACKS } from "../game/trackData";
import { Zap, Shield, Play, Trophy, Settings, Flame, Compass } from "lucide-react";

interface CraftSelectorProps {
  onStartRace: (hovercraftId: string, trackId: string, speedClass: SpeedClass, playerName: string) => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
}

export const CraftSelector: React.FC<CraftSelectorProps> = ({
  onStartRace,
  onOpenLeaderboard,
  onOpenSettings
}) => {
  const [selectedCraftId, setSelectedCraftId] = useState<string>("icarus_apex");
  const [selectedTrackId, setSelectedTrackId] = useState<string>("neo_tokyo");
  const [selectedClass, setSelectedClass] = useState<SpeedClass>("Apex");
  const [playerName, setPlayerName] = useState<string>(() => localStorage.getItem("velocity_neon_pilot") || "Pilot_Alpha");

  const handleNameChange = (val: string) => {
    setPlayerName(val);
    localStorage.setItem("velocity_neon_pilot", val);
  };

  const selectedCraft = HOVERCRAFTS.find((c) => c.id === selectedCraftId) || HOVERCRAFTS[0];
  const selectedTrack = TRACKS.find((t) => t.id === selectedTrackId) || TRACKS[0];

  return (
    <div className="relative min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 md:p-8 font-sans overflow-y-auto">
      {/* Background Neon Grid Ambience */}
      <div className="fixed inset-0 pointer-events-none opacity-20 bg-[radial-gradient(#00f0ff_1px,transparent_1px)] [background-size:24px_24px]" />

      {/* Top Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400 text-cyan-400 text-[10px] font-mono uppercase tracking-widest">
              V3.8 ANTI-GRAVITY SIMULATOR
            </span>
            <span className="px-2.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400 text-fuchsia-400 text-[10px] font-mono uppercase tracking-widest">
              WEBGL 3D
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-fuchsia-500">
            Velocity Neon 3D
          </h1>
        </div>

        {/* Top Right Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenLeaderboard}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-cyan-500/40 hover:border-cyan-400 text-cyan-400 hover:text-white transition-all shadow-[0_0_15px_rgba(0,240,255,0.2)] text-xs font-mono font-bold uppercase tracking-wider"
          >
            <Trophy className="w-4 h-4 text-yellow-400" />
            Global Hall of Fame
          </button>

          <button
            onClick={onOpenSettings}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors"
            title="Settings & Controls"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Garage & Circuit Selection Grid */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 my-8 flex-1">
        {/* Left Column: Hovercraft Hangar (7 cols) */}
        <div className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-mono uppercase tracking-widest text-cyan-400 mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4" /> 01. Select Hovercraft Class
            </h2>

            {/* Hovercraft Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {HOVERCRAFTS.map((craft) => {
                const isSelected = craft.id === selectedCraftId;
                return (
                  <div
                    key={craft.id}
                    onClick={() => setSelectedCraftId(craft.id)}
                    className={`cursor-pointer rounded-2xl p-5 border transition-all relative overflow-hidden ${
                      isSelected
                        ? "bg-slate-900 border-cyan-400 shadow-[0_0_25px_rgba(0,240,255,0.25)]"
                        : "bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/40"
                    }`}
                  >
                    {/* Top Row: Name + Inspiration Badge */}
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-black text-lg text-white font-mono">{craft.name}</h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-400 border border-slate-700 inline-block mt-1">
                          {craft.inspiration}
                        </span>
                      </div>
                      <div
                        className="w-4 h-4 rounded-full border-2 border-white/20"
                        style={{ backgroundColor: craft.colorHex }}
                      />
                    </div>

                    <p className="text-xs text-slate-400 my-3 leading-relaxed line-clamp-2">
                      {craft.description}
                    </p>

                    {/* Stat Progress Bars */}
                    <div className="space-y-1.5 mt-4 text-[10px] font-mono uppercase tracking-wider">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Max Velocity</span>
                        <span className="text-cyan-400 font-bold">{craft.topSpeed} KM/H</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 rounded-full"
                          style={{ width: `${(craft.topSpeed / 500) * 100}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-400">Handling / Banking</span>
                        <span className="text-fuchsia-400 font-bold">{craft.handling}/10</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-fuchsia-400 rounded-full"
                          style={{ width: `${(craft.handling / 10) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Track & Class Setup (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between shadow-2xl backdrop-blur-md">
          <div className="space-y-6">
            {/* Track Selector */}
            <div>
              <h2 className="text-sm font-mono uppercase tracking-widest text-fuchsia-400 mb-3 flex items-center gap-2">
                <Compass className="w-4 h-4" /> 02. Select Circuit
              </h2>

              <div className="space-y-3">
                {TRACKS.map((track) => {
                  const isSelected = track.id === selectedTrackId;
                  return (
                    <div
                      key={track.id}
                      onClick={() => setSelectedTrackId(track.id)}
                      className={`cursor-pointer rounded-xl p-4 border transition-all flex items-center justify-between ${
                        isSelected
                          ? "bg-slate-900 border-fuchsia-500 shadow-[0_0_20px_rgba(217,70,239,0.3)]"
                          : "bg-slate-950/50 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold font-mono text-sm text-white">{track.name}</h4>
                          <span
                            className={`text-[9px] font-mono px-2 py-0.5 rounded ${
                              track.difficulty === "Easy"
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                : track.difficulty === "Medium"
                                ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                                : "bg-red-500/20 text-red-400 border border-red-500/40"
                            }`}
                          >
                            {track.difficulty}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{track.location}</p>
                      </div>

                      <div
                        className="w-3 h-10 rounded-full border border-white/20"
                        style={{ backgroundColor: track.accentNeonHex }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Speed Class Selector */}
            <div>
              <h2 className="text-sm font-mono uppercase tracking-widest text-amber-400 mb-3 flex items-center gap-2">
                <Flame className="w-4 h-4" /> 03. Speed Class Tier
              </h2>

              <div className="grid grid-cols-3 gap-2">
                {(["Novice", "Apex", "Warp"] as SpeedClass[]).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => setSelectedClass(sc)}
                    className={`py-3 rounded-xl border text-xs font-mono font-bold uppercase transition-all ${
                      selectedClass === sc
                        ? "bg-amber-500/20 border-amber-400 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                        : "bg-slate-950/50 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            {/* Pilot Name Input */}
            <div>
              <label className="text-xs font-mono uppercase tracking-widest text-slate-400 block mb-2">
                Pilot Callsign (Leaderboard Handle)
              </label>
              <input
                type="text"
                maxLength={20}
                value={playerName}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-xl px-4 py-3 text-sm font-mono text-cyan-400 outline-none transition-colors"
                placeholder="Enter pilot callsign..."
              />
            </div>
          </div>

          {/* Launch Race Button */}
          <button
            onClick={() => onStartRace(selectedCraftId, selectedTrackId, selectedClass, playerName)}
            className="w-full mt-6 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-cyan-400 to-fuchsia-500 hover:from-cyan-400 hover:to-fuchsia-400 text-slate-950 font-black text-lg uppercase tracking-wider flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(0,240,255,0.6)] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Play className="w-6 h-6 fill-slate-950" />
            Launch Anti-Gravity Grid
          </button>
        </div>
      </div>
    </div>
  );
};
