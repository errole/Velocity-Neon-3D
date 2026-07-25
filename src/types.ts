export type SpeedClass = "Novice" | "Apex" | "Warp";

export interface HovercraftConfig {
  id: string;
  name: string;
  inspiration: string; // "WipEout", "Star Wars", "Star Trek", "Cyberpunk"
  description: string;
  topSpeed: number; // km/h base
  acceleration: number; // 0 - 10
  handling: number; // 0 - 10
  shieldCapacity: number; // 0 - 10
  colorHex: string;
  accentHex: string;
  glowHex: string;
}

export interface TrackConfig {
  id: string;
  name: string;
  location: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  laps: number;
  environment: "cyberpunk_city" | "orbital_space" | "magma_canyon";
  skyColorHex: string;
  fogColorHex: string;
  trackColorHex: string;
  accentNeonHex: string;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  hovercraft: string;
  trackId: string;
  speedClass: SpeedClass;
  lapTime: number;
  totalTime: number;
  timestamp: string;
  countryCode?: string;
}

export type WeaponType = "none" | "plasma_bolt" | "emp_shield" | "turbo_boost";

export interface RacerTelemetry {
  id: string;
  name: string;
  isPlayer: boolean;
  hovercraftId: string;
  speed: number; // current speed in km/h
  maxSpeed: number;
  shield: number; // 0 to 100
  lap: number;
  progress: number; // 0.0 to total Laps float
  currentLapTime: number;
  bestLapTime: number | null;
  position: number; // 1 to 6
  weapon: WeaponType;
  boosting: boolean;
  scrapedWall: boolean;
}

export interface RaceSettings {
  trackId: string;
  hovercraftId: string;
  speedClass: SpeedClass;
  opponentsCount: number;
  audioEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}
