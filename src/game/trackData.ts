import { TrackConfig } from "../types";

export const TRACKS: TrackConfig[] = [
  {
    id: "neo_tokyo",
    name: "Neo Tokyo Circuit",
    location: "Sector 7 Metropolis",
    description: "Slick asphalt elevated magnet track threading between glowing neon skyscrapers and holographic advertisements.",
    difficulty: "Easy",
    laps: 3,
    environment: "cyberpunk_city",
    skyColorHex: "#1a1025",
    fogColorHex: "#2d1b4e",
    trackColorHex: "#1e293b",
    accentNeonHex: "#00f0ff"
  },
  {
    id: "orion_ring",
    name: "Orion Orbital Ring",
    location: "Sub-Orbital Station Alpha",
    description: "Zero-G magnetic tube circuit floating high above planet Earth with cosmic starfields and energy containment rings.",
    difficulty: "Medium",
    laps: 3,
    environment: "orbital_space",
    skyColorHex: "#0a1128",
    fogColorHex: "#161b40",
    trackColorHex: "#0f172a",
    accentNeonHex: "#a855f7"
  },
  {
    id: "magma_canyon",
    name: "Magma Outpost 9",
    location: "Volcanic Ridge Outpost",
    description: "Treacherous high-speed gorge carved through glowing magma rivers and narrow cavern rock arches.",
    difficulty: "Hard",
    laps: 3,
    environment: "magma_canyon",
    skyColorHex: "#3d1414",
    fogColorHex: "#5c2018",
    trackColorHex: "#3f1c1c",
    accentNeonHex: "#f97316"
  }
];
