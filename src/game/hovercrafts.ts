import { HovercraftConfig } from "../types";

export const HOVERCRAFTS: HovercraftConfig[] = [
  {
    id: "icarus_apex",
    name: "Icarus AG-9",
    inspiration: "WipEout Anti-Gravity",
    description: "Aerodynamic razor-wing anti-gravity racer engineered for intense cornering speed and rapid energy recovery.",
    topSpeed: 420,
    acceleration: 9,
    handling: 9,
    shieldCapacity: 7,
    colorHex: "#00f0ff",
    accentHex: "#ff007f",
    glowHex: "#00f0ff"
  },
  {
    id: "solaris_pod",
    name: "Solaris Pod-X",
    inspiration: "Star Wars Podracer",
    description: "Dual high-output turbine engines connected by a plasma energy coupler beam. Explosive thrust acceleration.",
    topSpeed: 450,
    acceleration: 10,
    handling: 6,
    shieldCapacity: 6,
    colorHex: "#ffaa00",
    accentHex: "#ff2200",
    glowHex: "#ffe600"
  },
  {
    id: "enterprise_warp",
    name: "Deflector-17",
    inspiration: "Star Trek Warp Nacelle",
    description: "Equipped with dual impulse nacelles and dynamic deflector shields. Highly stable hull with superior durability.",
    topSpeed: 400,
    acceleration: 7,
    handling: 8,
    shieldCapacity: 10,
    colorHex: "#e0f2fe",
    accentHex: "#3b82f6",
    glowHex: "#60a5fa"
  },
  {
    id: "cyber_phantom",
    name: "Phantom Neon",
    inspiration: "Cyberpunk Stealth",
    description: "Ultra-light dark matter hovercraft featuring responsive vector thrusting and extreme top speeds.",
    topSpeed: 480,
    acceleration: 8,
    handling: 7,
    shieldCapacity: 5,
    colorHex: "#a855f7",
    accentHex: "#ec4899",
    glowHex: "#d8b4fe"
  }
];
