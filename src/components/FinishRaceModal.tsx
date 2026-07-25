import React, { useState } from "react";
import { SpeedClass } from "../types";
import { submitRaceRecord } from "../services/api";
import confetti from "canvas-confetti";
import { Trophy, Clock, Zap, RotateCcw, Home, CheckCircle2, Globe } from "lucide-react";

interface FinishRaceModalProps {
  isOpen: boolean;
  totalTime: number;
  bestLap: number;
  position: number;
  hovercraftId: string;
  trackId: string;
  speedClass: SpeedClass;
  playerName: string;
  onRestart: () => void;
  onHome: () => void;
  onOpenLeaderboard: () => void;
}

export const FinishRaceModal: React.FC<FinishRaceModalProps> = ({
  isOpen,
  totalTime,
  bestLap,
  position,
  hovercraftId,
  trackId,
  speedClass,
  playerName,
  onRestart,
  onHome,
  onOpenLeaderboard
}) => {
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [rank, setRank] = useState<number | null>(null);

  React.useEffect(() => {
    if (isOpen && position === 1) {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });
    }
  }, [isOpen, position]);

  const handleSubmitScore = async () => {
    if (submitted || submitting) return;
    setSubmitting(true);
    try {
      const res = await submitRaceRecord({
        playerName,
        hovercraft: hovercraftId,
        trackId,
        speedClass,
        lapTime: bestLap,
        totalTime
      });
      setSubmitted(true);
      if (res.rank) setRank(res.rank);
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-lg">
      <div className="relative w-full max-w-lg bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 md:p-8 shadow-[0_0_60px_rgba(0,240,255,0.3)] text-white text-center font-sans">
        {/* Top Trophy Banner */}
        <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-fuchsia-500/20 border border-cyan-400 flex items-center justify-center text-yellow-400 shadow-[0_0_25px_rgba(250,204,21,0.4)]">
          <Trophy className="w-10 h-10 animate-bounce" />
        </div>

        <h2 className="text-2xl md:text-3xl font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-fuchsia-400">
          Race Finished!
        </h2>
        <p className="text-xs text-slate-400 font-mono mt-1 uppercase tracking-widest">
          Grand Prix Telemetry Finalized
        </p>

        {/* Position Badge */}
        <div className="my-6 py-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-around">
          <div>
            <span className="text-[10px] font-mono uppercase text-slate-400 block">Final Standing</span>
            <span className="text-3xl font-black font-mono text-yellow-400">
              #{position}
              <span className="text-xs text-slate-500 font-normal"> / 6</span>
            </span>
          </div>

          <div className="h-10 w-px bg-slate-800" />

          <div>
            <span className="text-[10px] font-mono uppercase text-slate-400 block">Fastest Lap</span>
            <span className="text-2xl font-black font-mono text-cyan-400">
              {bestLap.toFixed(2)}s
            </span>
          </div>

          <div className="h-10 w-px bg-slate-800" />

          <div>
            <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Race Time</span>
            <span className="text-xl font-bold font-mono text-slate-200">
              {totalTime.toFixed(2)}s
            </span>
          </div>
        </div>

        {/* Online Leaderboard Submit Action */}
        <div className="mb-6 p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
          <div className="text-left">
            <span className="text-xs font-mono font-bold text-slate-300 block">
              Pilot: <span className="text-cyan-400">{playerName}</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              Class: {speedClass} | {hovercraftId.replace("_", " ").toUpperCase()}
            </span>
          </div>

          {submitted ? (
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 rounded-xl">
              <CheckCircle2 className="w-4 h-4" />
              <span>Rank {rank ? `#${rank}` : "Saved"}</span>
            </div>
          ) : (
            <button
              onClick={handleSubmitScore}
              disabled={submitting}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-mono text-xs font-bold uppercase transition-all shadow-[0_0_15px_rgba(217,70,239,0.4)]"
            >
              <Globe className="w-4 h-4" />
              {submitting ? "Uploading..." : "Submit Record"}
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onRestart}
            className="py-3.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black font-mono text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,240,255,0.4)]"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Race
          </button>

          <button
            onClick={onHome}
            className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            Hangar Menu
          </button>
        </div>
      </div>
    </div>
  );
};
