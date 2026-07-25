import React, { useState, useEffect } from "react";
import { LeaderboardEntry, SpeedClass } from "../types";
import { fetchLeaderboard } from "../services/api";
import { TRACKS } from "../game/trackData";
import { Trophy, Globe, Zap, Clock, User, X, RefreshCw } from "lucide-react";

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTrackId?: string;
  currentSpeedClass?: SpeedClass;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  onClose,
  currentTrackId = "neo_tokyo",
  currentSpeedClass = "Apex"
}) => {
  const [selectedTrack, setSelectedTrack] = useState<string>(currentTrackId);
  const [selectedClass, setSelectedClass] = useState<SpeedClass>(currentSpeedClass);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchLeaderboard(selectedTrack, selectedClass);
      setEntries(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, selectedTrack, selectedClass]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-cyan-500/30 rounded-2xl shadow-[0_0_50px_rgba(0,240,255,0.2)] overflow-hidden flex flex-col max-h-[90vh] text-white">
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-400">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-fuchsia-400">
                Global Network Leaderboards
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                Verified Hall of Fame Pilots & Telemetry Records
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Controls */}
        <div className="p-4 border-b border-slate-800/80 bg-slate-950/30 flex flex-wrap items-center justify-between gap-4">
          {/* Track Selector Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            {TRACKS.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedTrack(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap ${
                  selectedTrack === t.id
                    ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_15px_rgba(0,240,255,0.5)]"
                    : "bg-slate-800/80 hover:bg-slate-800 text-slate-300"
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          {/* Speed Class Selector & Refresh Button */}
          <div className="flex items-center gap-2">
            {(["Novice", "Apex", "Warp"] as SpeedClass[]).map((sc) => (
              <button
                key={sc}
                onClick={() => setSelectedClass(sc)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase transition-all ${
                  selectedClass === sc
                    ? "bg-fuchsia-600 text-white font-bold shadow-[0_0_10px_rgba(217,70,239,0.5)]"
                    : "bg-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {sc}
              </button>
            ))}

            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors ml-2"
              title="Refresh Leaderboard"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-cyan-400" : ""}`} />
            </button>
          </div>
        </div>

        {/* Leaderboard Table Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
              <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
              <span className="text-xs font-mono tracking-widest uppercase">Fetching Global Grid Telemetry...</span>
            </div>
          ) : entries.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <Globe className="w-12 h-12 mx-auto mb-3 text-slate-600" />
              <p className="text-sm font-bold">No Records Logged Yet for this Class</p>
              <p className="text-xs text-slate-500 mt-1">Be the first pilot to establish a lap record!</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-12 px-4 py-2 text-[10px] font-mono text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <span className="col-span-1">Rank</span>
                <span className="col-span-4">Pilot Callsign</span>
                <span className="col-span-3">Craft</span>
                <span className="col-span-2 text-right">Best Lap</span>
                <span className="col-span-2 text-right">Total Time</span>
              </div>

              {entries.map((entry, idx) => {
                const rank = idx + 1;
                const isTop3 = rank <= 3;

                return (
                  <div
                    key={entry.id || idx}
                    className={`grid grid-cols-12 items-center px-4 py-3 rounded-xl border transition-all ${
                      rank === 1
                        ? "bg-gradient-to-r from-yellow-500/10 via-slate-900 to-slate-900 border-yellow-500/40 text-yellow-300"
                        : rank === 2
                        ? "bg-slate-900 border-slate-400/30 text-slate-200"
                        : rank === 3
                        ? "bg-slate-900 border-amber-700/30 text-amber-200"
                        : "bg-slate-950/50 border-slate-800/80 text-slate-300 hover:border-cyan-500/30"
                    }`}
                  >
                    {/* Rank Badge */}
                    <div className="col-span-1 font-black font-mono text-sm flex items-center gap-1">
                      {rank === 1 && <Trophy className="w-4 h-4 text-yellow-400" />}
                      {rank === 2 && <Trophy className="w-4 h-4 text-slate-300" />}
                      {rank === 3 && <Trophy className="w-4 h-4 text-amber-600" />}
                      <span>#{rank}</span>
                    </div>

                    {/* Pilot Name */}
                    <div className="col-span-4 flex items-center gap-2">
                      <User className="w-4 h-4 text-cyan-400" />
                      <span className="font-bold text-sm tracking-wide font-mono truncate">{entry.playerName}</span>
                      {entry.countryCode && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          {entry.countryCode}
                        </span>
                      )}
                    </div>

                    {/* Hovercraft */}
                    <div className="col-span-3 text-xs font-mono text-slate-400 truncate uppercase">
                      {entry.hovercraft.replace("_", " ")}
                    </div>

                    {/* Lap Time */}
                    <div className="col-span-2 text-right font-mono font-bold text-cyan-400 text-sm">
                      {entry.lapTime.toFixed(2)}s
                    </div>

                    {/* Total Time */}
                    <div className="col-span-2 text-right font-mono text-xs text-slate-400">
                      {entry.totalTime ? `${entry.totalTime.toFixed(2)}s` : "-"}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
