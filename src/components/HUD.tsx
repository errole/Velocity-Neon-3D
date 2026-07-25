import React from "react";
import { RacerTelemetry } from "../types";
import { Zap, Shield, Trophy, Flame, Disc, Radio, Target } from "lucide-react";

interface HUDProps {
  player: RacerTelemetry | null;
  opponents: RacerTelemetry[];
  notificationText: string | null;
  notificationColor: string;
  totalLaps: number;
  onTouchControl: (control: { up: boolean; down: boolean; left: boolean; right: boolean; boost: boolean; weapon: boolean }) => void;
}

export const HUD: React.FC<HUDProps> = ({
  player,
  opponents,
  notificationText,
  notificationColor,
  totalLaps,
  onTouchControl
}) => {
  if (!player) return null;

  const speedPercent = Math.min(100, Math.round((player.speed / player.maxSpeed) * 100));

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:p-6 text-white font-sans select-none overflow-hidden">
      {/* Top Bar: Position, Lap, Telemetry, Notification */}
      <div className="flex items-start justify-between w-full">
        {/* Position & Lap Display */}
        <div className="flex items-center gap-3 bg-slate-950/80 backdrop-blur-md border border-cyan-500/40 rounded-xl px-5 py-3 shadow-[0_0_20px_rgba(0,240,255,0.2)]">
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-yellow-400 animate-pulse" />
            <div className="flex flex-col">
              <span className="text-[10px] tracking-widest text-cyan-400 font-mono uppercase">Position</span>
              <span className="text-3xl font-black font-mono text-yellow-400">
                {player.position}
                <span className="text-sm font-normal text-slate-400">/6</span>
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800 my-auto" />

          <div className="flex flex-col">
            <span className="text-[10px] tracking-widest text-cyan-400 font-mono uppercase">Lap</span>
            <span className="text-2xl font-bold font-mono text-white">
              {player.lap}
              <span className="text-sm font-normal text-slate-400">/{totalLaps}</span>
            </span>
          </div>
        </div>

        {/* Center Live Notification Ticker */}
        {notificationText && (
          <div
            className="px-6 py-2 rounded-full backdrop-blur-md border border-white/20 font-black text-sm md:text-base tracking-wider uppercase animate-bounce shadow-lg"
            style={{ backgroundColor: `${notificationColor}22`, borderColor: notificationColor, color: notificationColor }}
          >
            {notificationText}
          </div>
        )}

        {/* Top Right: Lap Times & Weapon Pickup Slot */}
        <div className="flex items-center gap-3">
          {/* Active Weapon Inventory Slot */}
          <div className="bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-xl px-4 py-2 flex items-center gap-3">
            <div className="flex flex-col text-right">
              <span className="text-[10px] tracking-widest text-slate-400 font-mono uppercase">Weapon Bay</span>
              <span className="text-xs font-bold text-amber-400 uppercase font-mono">
                {player.weapon === "none" ? "EMPTY" : player.weapon.replace("_", " ")}
              </span>
            </div>
            <div className={`w-10 h-10 rounded-lg border flex items-center justify-center ${player.weapon !== "none" ? "border-amber-400 bg-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.5)]" : "border-slate-800 bg-slate-900"}`}>
              {player.weapon === "plasma_bolt" && <Target className="w-5 h-5 text-cyan-400" />}
              {player.weapon === "emp_shield" && <Shield className="w-5 h-5 text-emerald-400" />}
              {player.weapon === "turbo_boost" && <Zap className="w-5 h-5 text-fuchsia-400" />}
              {player.weapon === "none" && <Disc className="w-4 h-4 text-slate-600 animate-spin" />}
            </div>
          </div>
        </div>
      </div>

      {/* Center Reticle / Speed Streak Overlay */}
      {player.boosting && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-full h-full border-y-2 border-fuchsia-500/40 animate-ping opacity-30" />
          <span className="text-4xl md:text-6xl font-black font-mono text-fuchsia-400 tracking-widest animate-pulse drop-shadow-[0_0_25px_rgba(255,0,127,0.8)]">
            WARP VELOCITY
          </span>
        </div>
      )}

      {/* Bottom Bar: Speedometer, Shield Bar, Touch Controls */}
      <div className="flex flex-col md:flex-row items-end justify-between w-full gap-4">
        {/* Left Bottom: Shield Bar & Vehicle Health */}
        <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-2xl p-4 w-full md:w-80 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Shield className={`w-4 h-4 ${player.shield < 30 ? "text-red-500 animate-bounce" : "text-emerald-400"}`} />
              <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-300">Deflector Shield</span>
            </div>
            <span className={`text-xs font-mono font-bold ${player.shield < 30 ? "text-red-400" : "text-emerald-400"}`}>
              {player.shield}%
            </span>
          </div>

          <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800 p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                player.shield < 30
                  ? "bg-gradient-to-r from-red-600 to-amber-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]"
                  : "bg-gradient-to-r from-emerald-500 to-cyan-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
              }`}
              style={{ width: `${player.shield}%` }}
            />
          </div>

          {/* Mini Competitors Radar / Standings */}
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>TRACK RADAR</span>
            <span className="text-cyan-400 flex items-center gap-1">
              <Radio className="w-3 h-3 animate-pulse" /> 6 GRID SENSORS
            </span>
          </div>
        </div>

        {/* Right Bottom: High-Tech Digital Speedometer */}
        <div className="bg-slate-950/85 backdrop-blur-md border border-cyan-500/30 rounded-2xl p-5 flex flex-col items-end shadow-[0_0_30px_rgba(0,240,255,0.15)] min-w-[220px]">
          <div className="flex items-baseline gap-1">
            <span className="text-6xl font-black font-mono tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-blue-400 drop-shadow-[0_0_12px_rgba(0,200,255,0.6)]">
              {player.speed}
            </span>
            <span className="text-xs font-bold font-mono text-cyan-400 uppercase tracking-widest">KM/H</span>
          </div>

          {/* Speed Bar Meter */}
          <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800 mt-2">
            <div
              className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-150"
              style={{ width: `${speedPercent}%` }}
            />
          </div>

          <div className="flex items-center gap-2 mt-2 text-[10px] font-mono text-slate-400 uppercase tracking-widest">
            {player.boosting ? (
              <span className="text-fuchsia-400 font-bold flex items-center gap-1">
                <Flame className="w-3 h-3 animate-bounce" /> BOOST ACTIVE
              </span>
            ) : (
              <span>THRUSTER OUTPUT: {speedPercent}%</span>
            )}
          </div>
        </div>
      </div>

      {/* On-screen Touch Controls for Mobile / Pointer interaction */}
      <div className="pointer-events-auto md:hidden fixed bottom-20 left-4 right-4 flex justify-between items-end z-50">
        {/* Left Joystick Steering */}
        <div className="flex gap-2">
          <button
            onTouchStart={() => onTouchControl({ up: false, down: false, left: true, right: false, boost: false, weapon: false })}
            onTouchEnd={() => onTouchControl({ up: false, down: false, left: false, right: false, boost: false, weapon: false })}
            className="w-14 h-14 bg-cyan-950/80 border border-cyan-500/50 rounded-xl active:bg-cyan-500/40 text-cyan-400 font-bold text-lg flex items-center justify-center backdrop-blur-md"
          >
            ◀
          </button>
          <button
            onTouchStart={() => onTouchControl({ up: false, down: false, left: false, right: true, boost: false, weapon: false })}
            onTouchEnd={() => onTouchControl({ up: false, down: false, left: false, right: false, boost: false, weapon: false })}
            className="w-14 h-14 bg-cyan-950/80 border border-cyan-500/50 rounded-xl active:bg-cyan-500/40 text-cyan-400 font-bold text-lg flex items-center justify-center backdrop-blur-md"
          >
            ▶
          </button>
        </div>

        {/* Right Accelerate, Turbo & Weapon Buttons */}
        <div className="flex gap-2 items-center">
          <button
            onTouchStart={() => onTouchControl({ up: false, down: false, left: false, right: false, boost: false, weapon: true })}
            className="w-12 h-12 bg-amber-950/80 border border-amber-500/50 rounded-xl active:bg-amber-500/40 text-amber-400 font-bold text-xs flex items-center justify-center backdrop-blur-md"
          >
            USE
          </button>
          <button
            onTouchStart={() => onTouchControl({ up: false, down: false, left: false, right: false, boost: true, weapon: false })}
            className="w-12 h-12 bg-fuchsia-950/80 border border-fuchsia-500/50 rounded-xl active:bg-fuchsia-500/40 text-fuchsia-400 font-bold text-xs flex items-center justify-center backdrop-blur-md"
          >
            BOOST
          </button>
          <button
            onTouchStart={() => onTouchControl({ up: true, down: false, left: false, right: false, boost: false, weapon: false })}
            onTouchEnd={() => onTouchControl({ up: false, down: false, left: false, right: false, boost: false, weapon: false })}
            className="w-16 h-16 bg-cyan-500/80 border border-white rounded-2xl active:bg-cyan-400 text-slate-950 font-black text-sm flex items-center justify-center shadow-[0_0_20px_rgba(0,240,255,0.8)]"
          >
            GAS
          </button>
        </div>
      </div>
    </div>
  );
};
