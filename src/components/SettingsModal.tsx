import React, { useState } from "react";
import { soundEngine } from "../services/soundEngine";
import { Volume2, VolumeX, Keyboard, Info, X } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const [musicVol, setMusicVol] = useState<number>(0.4);
  const [sfxVol, setSfxVol] = useState<number>(0.6);

  if (!isOpen) return null;

  const handleMusicChange = (val: number) => {
    setMusicVol(val);
    soundEngine.setMusicVolume(val);
  };

  const handleSfxChange = (val: number) => {
    setSfxVol(val);
    soundEngine.setSfxVolume(val);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl text-white font-sans">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
          <h3 className="font-black text-lg uppercase tracking-wider text-cyan-400 font-mono">
            System Settings & Controls
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Audio Sliders */}
          <div className="space-y-4">
            <h4 className="text-xs font-mono uppercase text-slate-400 tracking-wider flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-400" /> Audio Synthesizer Mix
            </h4>

            <div>
              <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                <span>Electro Synth Soundtrack</span>
                <span>{Math.round(musicVol * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={musicVol}
                onChange={(e) => handleMusicChange(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                <span>Thruster Engine SFX</span>
                <span>{Math.round(sfxVol * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={sfxVol}
                onChange={(e) => handleSfxChange(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Controls Guide */}
          <div>
            <h4 className="text-xs font-mono uppercase text-slate-400 tracking-wider flex items-center gap-2 mb-3">
              <Keyboard className="w-4 h-4 text-fuchsia-400" /> Pilot Flight Controls
            </h4>

            <div className="space-y-2 text-xs font-mono text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-400">Steer Left / Right:</span>
                <span className="font-bold text-cyan-400">A / D or ◀ / ▶</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Accelerate / Brake:</span>
                <span className="font-bold text-cyan-400">W / S or ▲ / ▼</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Turbo Overcharge:</span>
                <span className="font-bold text-fuchsia-400">SPACEBAR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Use Weapon Pickup:</span>
                <span className="font-bold text-amber-400">SHIFT or E</span>
              </div>
            </div>
          </div>

          {/* About / Inspiration info */}
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] font-mono text-slate-400 leading-relaxed">
            Inspired by classic anti-gravity legends: <span className="text-cyan-400">Star Wars Podracing</span>, <span className="text-blue-400">Star Trek Impulse Craft</span>, and <span className="text-fuchsia-400">WipEout</span>. Built with Three.js WebGL & Web Audio API.
          </div>
        </div>
      </div>
    </div>
  );
};
