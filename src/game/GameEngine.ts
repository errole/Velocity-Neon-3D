import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FilmPass } from "three/examples/jsm/postprocessing/FilmPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { RGBShiftShader } from "three/examples/jsm/shaders/RGBShiftShader.js";
import { RacerTelemetry, SpeedClass, WeaponType } from "../types";
import { soundEngine } from "../services/soundEngine";
import { HOVERCRAFTS } from "./hovercrafts";
import { TRACKS } from "./trackData";
import { TextureGenerator } from "./TextureGenerator";

export interface GameEngineCallbacks {
  onTelemetryUpdate: (player: RacerTelemetry, opponents: RacerTelemetry[]) => void;
  onLapComplete: (lap: number, lapTime: number) => void;
  onRaceFinish: (totalTime: number, bestLap: number, position: number) => void;
  onNotification: (text: string, color?: string) => void;
}

export class GameEngine {
  private container: HTMLDivElement;
  private callbacks: GameEngineCallbacks;

  // Three.js core
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private filmPass!: FilmPass;
  private rgbShiftPass!: ShaderPass;
  private clock = new THREE.Clock();
  private animFrameId: number | null = null;

  // Track & Spline
  private trackCurve!: THREE.CatmullRomCurve3;
  private trackFrames!: { tangents: THREE.Vector3[]; normals: THREE.Vector3[]; binormals: THREE.Vector3[] };
  private getTrackFrame(t: number) {
    t = (t % 1.0 + 1.0) % 1.0;
    const segments = this.trackFrames.tangents.length - 1;
    const fT = t * segments;
    const i = Math.floor(fT);
    const frac = fT - i;
    const nextI = (i + 1) % this.trackFrames.tangents.length;
    const tangent = new THREE.Vector3().copy(this.trackFrames.tangents[i]).lerp(this.trackFrames.tangents[nextI], frac).normalize();
    const normal = new THREE.Vector3().copy(this.trackFrames.normals[i]).lerp(this.trackFrames.normals[nextI], frac).normalize();
    const binormal = new THREE.Vector3().copy(this.trackFrames.binormals[i]).lerp(this.trackFrames.binormals[nextI], frac).normalize();
    return { tangent, normal, side: binormal };
  }
  private trackMesh!: THREE.Mesh;
  private trackWidth = 24;

  // Environment elements
  private speedPads: { position: THREE.Vector3; mesh: THREE.Mesh; progress: number }[] = [];
  private weaponPickups: { position: THREE.Vector3; mesh: THREE.Mesh; progress: number; active: boolean; respawnTimer: number }[] = [];
  private shieldPickups: { position: THREE.Vector3; mesh: THREE.Mesh; progress: number; active: boolean; respawnTimer: number }[] = [];
  private particleSystems: THREE.Points[] = [];
  private rotateables: THREE.Object3D[] = [];

  // Dynamic Reactive City Lighting
  private reactiveCityLights: {
    position: THREE.Vector3;
    meshMat: THREE.MeshStandardMaterial;
    pointLight?: THREE.PointLight;
    baseEmissiveIntensity: number;
    baseLightIntensity: number;
    baseColor: THREE.Color;
    overdriveColor: THREE.Color;
    currentEmissiveIntensity: number;
    currentLightIntensity: number;
  }[] = [];

  // Weather System
  private weatherType: "clear" | "neon_rain" | "dense_fog" | "thunderstorm" | "solar_flare" = "clear";
  private weatherIntensity = 0.0;
  private weatherTimer = 18;
  private lightningTimer = 4;
  private isLightningFlashing = false;
  private lightningFlashDuration = 0;
  private playerDriftVel = 0;
  private ambientLightRef!: THREE.AmbientLight;
  private dirLightRef!: THREE.DirectionalLight;
  private rainParticleSystem!: THREE.Points;
  private solarParticleSystem!: THREE.Points;
  private emberParticleSystem!: THREE.Points;

  // Track Hazards
  private empPylons: {
    progress: number;
    lateralOffset: number;
    pylonMesh: THREE.Group;
    fieldRingMesh: THREE.Mesh;
    pulseTimer: number;
    activePulse: boolean;
  }[] = [];
  private oilSlicks: {
    progress: number;
    lateralOffset: number;
    mesh: THREE.Mesh;
  }[] = [];
  private movingNeonObstacles: {
    progress: number;
    baseOffset: number;
    amplitude: number;
    speed: number;
    phase: number;
    group: THREE.Group;
    mesh: THREE.Mesh;
    light?: THREE.PointLight;
    currentOffset: number;
    lastHitTimer: number;
  }[] = [];
  private energyBarriers: {
    progress: number;
    archGroup: THREE.Group;
    laserWallMesh: THREE.Mesh;
    laserMat: THREE.MeshStandardMaterial;
    warningLights: THREE.Mesh[];
    active: boolean;
    timer: number;
    cycleDuration: number;
    activeDuration: number;
    lastHitTimer: number;
  }[] = [];
  private empDisruptedTimer = 0;
  private slickTractionTimer = 0;

  // Turbo Boost Visual Effects
  private boostTrailParticles!: THREE.Points;
  private boostTrailGeo!: THREE.BufferGeometry;
  private boostTrailPosAttr!: THREE.BufferAttribute;
  private boostTrailColorAttr!: THREE.BufferAttribute;
  private boostTrailPool: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    r: number;
    g: number;
    b: number;
  }[] = [];

  private speedLinesGroup!: THREE.Group;
  private speedLineMesh!: THREE.LineSegments;
  private speedLineGeo!: THREE.BufferGeometry;
  private speedLineMat!: THREE.LineBasicMaterial;
  private boostMotionBlurIntensity = 0;

  // Racer State
  private playerMesh!: THREE.Group;
  private playerLight!: THREE.PointLight;
  private playerCouplerLine?: THREE.Line;
  private playerThrusterGlow!: THREE.Mesh;

  private playerProgress = 0; // 0 to Laps
  private playerSpeed = 0; // units per second
  private playerHeading = 0; // angle
  private playerBank = 0; // roll angle
  private playerPitch = 0;
  private playerLateralOffset = 0; // distance from centerline (-width/2 to +width/2)
  
  private playerShield = 100;
  private playerLap = 1;
  private totalLaps = 3;
  private currentLapStartTime = 0;
  private raceStartTime = 0;
  private lapTimes: number[] = [];
  private bestLapTime: number | null = null;
  
  private playerWeapon: WeaponType = "none";
  private isBoosting = false;
  private boostTimer = 0;
  private scrapedWall = false;

  // Selected Craft & Track config
  private hovercraftId = "icarus_apex";
  private trackId = "neo_tokyo";
  private speedClass: SpeedClass = "Apex";
  private maxBaseSpeed = 380; // km/h equivalent scale
  private accelerationRate = 220;
  private handlingRate = 12;

  // AI Opponents
  private aiRacers: {
    id: string;
    name: string;
    hovercraftId: string;
    mesh: THREE.Group;
    progress: number;
    lateralOffset: number;
    speed: number;
    targetSpeed: number;
    lap: number;
    bestLapTime: number | null;
  }[] = [];

  // Input states
  private keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    weapon: false
  };

  // State flags
  private isRaceActive = false;
  private isRaceFinished = false;
  private countdownState: "3" | "2" | "1" | "GO!" | "FINISHED" | "READY" = "READY";

  constructor(container: HTMLDivElement, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
  }

  public init(hovercraftId: string, trackId: string, speedClass: SpeedClass) {
    this.hovercraftId = hovercraftId;
    this.trackId = trackId;
    this.speedClass = speedClass;

    // Set speed multipliers based on class
    const selectedCraft = HOVERCRAFTS.find((c) => c.id === hovercraftId) || HOVERCRAFTS[0];
    let classSpeedMult = 1.0;
    if (speedClass === "Novice") classSpeedMult = 0.8;
    if (speedClass === "Warp") classSpeedMult = 1.35;

    this.maxBaseSpeed = selectedCraft.topSpeed * classSpeedMult;
    this.accelerationRate = selectedCraft.acceleration * 28 * classSpeedMult;
    this.handlingRate = selectedCraft.handling * 1.6;

    this.initThree();
    this.buildTrack();
    this.buildEnvironment();
    this.buildPlayerHovercraft();
    this.buildAIRacers();
    this.setupListeners();

    // Enable AAA Shadows globally
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });

    // Resize handler
    this.handleResize();
    window.addEventListener("resize", this.handleResize);

    // Start render loop
    this.clock.start();
    this.loop();
  }

  private initThree() {
    this.scene = new THREE.Scene();
    const trackConfig = TRACKS.find((t) => t.id === this.trackId) || TRACKS[0];

    this.scene.background = new THREE.Color(trackConfig.skyColorHex);
    this.scene.fog = new THREE.FogExp2(trackConfig.fogColorHex, 0.002);

    this.camera = new THREE.PerspectiveCamera(65, this.container.clientWidth / this.container.clientHeight, 0.1, 1500);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    // Ambient & Directional Lights
    this.ambientLightRef = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(this.ambientLightRef);

    this.dirLightRef = new THREE.DirectionalLight(0xffffff, 1.2);
    this.dirLightRef.position.set(200, 400, 200);
    this.dirLightRef.castShadow = true;
    this.dirLightRef.shadow.mapSize.width = 4096;
    this.dirLightRef.shadow.mapSize.height = 4096;
    this.dirLightRef.shadow.camera.near = 0.5;
    this.dirLightRef.shadow.camera.far = 1500;
    const d = 250;
    this.dirLightRef.shadow.camera.left = -d;
    this.dirLightRef.shadow.camera.right = d;
    this.dirLightRef.shadow.camera.top = d;
    this.dirLightRef.shadow.camera.bottom = -d;
    this.dirLightRef.shadow.bias = -0.0002;
    this.scene.add(this.dirLightRef);

    this.scene.add(this.camera);

    // AAA Post-Processing Setup
    const renderScene = new RenderPass(this.scene, this.camera);
    
    // Resolution, strength, radius, threshold
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      1.0, // strength
      0.6, // wider radius
      0.65 // lower threshold for more glow
    );
    
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(renderScene);
    this.composer.addPass(this.bloomPass);
    
    // AAA Film Grain & Scanlines
    this.filmPass = new FilmPass(0.45, false); // reduced intensity slightly so it's not too noisy
    this.composer.addPass(this.filmPass);

    // RGB Shift (Chromatic Aberration) for high speeds
    this.rgbShiftPass = new ShaderPass(RGBShiftShader);
    this.rgbShiftPass.uniforms['amount'].value = 0.0015;
    this.composer.addPass(this.rgbShiftPass);

    // Add output pass for correct color space
    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    this.buildWeatherSystem();
    this.buildBoostVisualEffects();
  }

  private buildWeatherSystem() {
    // 1. Rain & Storm Particles
    const rainCount = 2000;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(rainCount * 3);

    for (let i = 0; i < rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 220;
      positions[i * 3 + 1] = Math.random() * 100;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 220;
    }

    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0x00f0ff,
      size: 1.4,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    this.rainParticleSystem = new THREE.Points(geo, mat);
    this.scene.add(this.rainParticleSystem);

    // 2. Solar Flare Plasma Dust Motes
    const solarCount = 1500;
    const solarGeo = new THREE.BufferGeometry();
    const solarPositions = new Float32Array(solarCount * 3);

    for (let i = 0; i < solarCount; i++) {
      solarPositions[i * 3] = (Math.random() - 0.5) * 180;
      solarPositions[i * 3 + 1] = (Math.random() - 0.5) * 80;
      solarPositions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }

    solarGeo.setAttribute("position", new THREE.BufferAttribute(solarPositions, 3));

    const solarMat = new THREE.PointsMaterial({
      color: 0xffaa00,
      size: 2.2,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.solarParticleSystem = new THREE.Points(solarGeo, solarMat);
    this.scene.add(this.solarParticleSystem);
  }

  private updateWeather(delta: number) {
    if (!this.scene) return;

    // 1. Weather timer & transitions
    this.weatherTimer -= delta;
    if (this.weatherTimer <= 0) {
      const weatherModes: ("clear" | "neon_rain" | "dense_fog" | "thunderstorm" | "solar_flare")[] = [
        "neon_rain",
        "thunderstorm",
        "dense_fog",
        "solar_flare",
        "clear",
      ];
      const available = weatherModes.filter((m) => m !== this.weatherType);
      this.weatherType = available[Math.floor(Math.random() * available.length)];
      this.weatherTimer = 16 + Math.random() * 12;

      // Telemetry notification
      if (this.weatherType === "neon_rain") {
        this.callbacks.onNotification("WEATHER: NEON DOWNPOUR (HYDROPLANING HAZARD)", "#00f0ff");
      } else if (this.weatherType === "dense_fog") {
        this.callbacks.onNotification("WEATHER: DENSE NEON FOG (LOW VISIBILITY)", "#f59e0b");
      } else if (this.weatherType === "thunderstorm") {
        this.callbacks.onNotification("WEATHER: NEON THUNDERSTORM ACTIVE (HIGH WINDS)", "#a855f7");
      } else if (this.weatherType === "solar_flare") {
        soundEngine.playSolarFlareSound();
        this.callbacks.onNotification("WEATHER: SOLAR FLARE SURGE (ELECTROMAGNETIC INTERFERENCE)", "#ff6b00");
      } else {
        this.callbacks.onNotification("WEATHER: CONDITIONS CLEARING", "#10b981");
      }
    }

    // 2. Smooth weather intensity target
    const targetInt = this.weatherType === "clear" ? 0.0 : 1.0;
    this.weatherIntensity = THREE.MathUtils.lerp(this.weatherIntensity, targetInt, delta * 0.8);

    // 3. Fog density & color modulation
    let targetFogDensity = 0.002;
    let targetFogColor = new THREE.Color(0x060913);

    if (this.weatherType === "neon_rain") {
      targetFogDensity = 0.0052;
      targetFogColor = new THREE.Color(0x082030);
    } else if (this.weatherType === "dense_fog") {
      targetFogDensity = 0.0092;
      targetFogColor = new THREE.Color(0x2a1f10);
    } else if (this.weatherType === "thunderstorm") {
      targetFogDensity = 0.0070;
      targetFogColor = new THREE.Color(0x1a0a2a);
    } else if (this.weatherType === "solar_flare") {
      targetFogDensity = 0.0062;
      targetFogColor = new THREE.Color(0x331a06);
    }

    if (this.scene.fog && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, targetFogDensity, delta * 1.5);
      this.scene.fog.color.lerp(targetFogColor, delta * 1.5);
    }

    // 4. Directional & Ambient Lighting during Weather Modes
    const now = performance.now() * 0.001;
    if (this.weatherType === "solar_flare" && this.dirLightRef && this.ambientLightRef) {
      const flareIntensity = 2.2 + Math.sin(now * 6.0) * 0.6;
      this.dirLightRef.intensity = THREE.MathUtils.lerp(this.dirLightRef.intensity, flareIntensity, delta * 2.0);
      this.dirLightRef.color.lerp(new THREE.Color(0xffaa22), delta * 2.0);
      this.ambientLightRef.intensity = THREE.MathUtils.lerp(this.ambientLightRef.intensity, 1.1, delta * 2.0);
    } else if (!this.isLightningFlashing && this.dirLightRef && this.ambientLightRef) {
      this.dirLightRef.intensity = THREE.MathUtils.lerp(this.dirLightRef.intensity, 1.2, delta * 1.5);
      this.dirLightRef.color.lerp(new THREE.Color(0xffffff), delta * 1.5);
      this.ambientLightRef.intensity = THREE.MathUtils.lerp(this.ambientLightRef.intensity, 0.6, delta * 1.5);
    }

    // 5. Rain Particles update
    if (this.rainParticleSystem && this.camera) {
      const mat = this.rainParticleSystem.material as THREE.PointsMaterial;
      if (this.weatherType === "neon_rain" || this.weatherType === "thunderstorm") {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.75 * this.weatherIntensity, delta * 2.0);
        if (this.weatherType === "thunderstorm") {
          mat.color.setHex(0xa855f7);
        } else {
          mat.color.setHex(0x00f0ff);
        }

        const posAttr = this.rainParticleSystem.geometry.attributes.position as THREE.BufferAttribute;
        const camPos = this.camera.position;

        for (let i = 0; i < posAttr.count; i++) {
          let px = posAttr.getX(i);
          let py = posAttr.getY(i);
          let pz = posAttr.getZ(i);

          py -= (320 + (i % 50) * 4) * delta;

          // Re-center rain particles around moving camera position
          if (py < camPos.y - 30) {
            py = camPos.y + 60 + Math.random() * 20;
            px = camPos.x + (Math.random() - 0.5) * 220;
            pz = camPos.z + (Math.random() - 0.5) * 220;
          }

          posAttr.setXYZ(i, px, py, pz);
        }
        posAttr.needsUpdate = true;
      } else {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.0, delta * 2.0);
      }
    }

    // 6. Solar Flare Plasma Particles update
    if (this.solarParticleSystem && this.camera) {
      const mat = this.solarParticleSystem.material as THREE.PointsMaterial;
      if (this.weatherType === "solar_flare") {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.85 * this.weatherIntensity, delta * 2.0);
        const posAttr = this.solarParticleSystem.geometry.attributes.position as THREE.BufferAttribute;
        const camPos = this.camera.position;

        for (let i = 0; i < posAttr.count; i++) {
          let px = posAttr.getX(i);
          let py = posAttr.getY(i);
          let pz = posAttr.getZ(i);

          // Swirling solar plasma motes
          px += Math.sin(now * 2.5 + i) * 10.0 * delta;
          py += Math.cos(now * 1.8 + i * 0.5) * 7.0 * delta;
          pz += Math.sin(now * 3.0 + i * 0.3) * 10.0 * delta;

          if (Math.abs(px - camPos.x) > 100 || Math.abs(py - camPos.y) > 50 || Math.abs(pz - camPos.z) > 100) {
            px = camPos.x + (Math.random() - 0.5) * 180;
            py = camPos.y + (Math.random() - 0.5) * 80;
            pz = camPos.z + (Math.random() - 0.5) * 180;
          }

          posAttr.setXYZ(i, px, py, pz);
        }
        posAttr.needsUpdate = true;
      } else {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.0, delta * 2.0);
      }
    }

    // 7. Thunderstorm Lightning Flashes
    if (this.weatherType === "thunderstorm" && this.weatherIntensity > 0.3) {
      this.lightningTimer -= delta;
      if (this.lightningTimer <= 0) {
        this.isLightningFlashing = true;
        this.lightningFlashDuration = 0.12;
        this.lightningTimer = 3.5 + Math.random() * 6.5;
        soundEngine.playThunderSound();
        this.callbacks.onNotification("⚡ THUNDERSTRIKE!", "#c084fc");
      }
    }

    if (this.isLightningFlashing && this.dirLightRef && this.ambientLightRef) {
      this.lightningFlashDuration -= delta;
      this.dirLightRef.intensity = 5.2;
      this.dirLightRef.color.setHex(Math.random() > 0.5 ? 0x00f0ff : 0xffffff);
      this.ambientLightRef.intensity = 2.0;

      if (this.lightningFlashDuration <= 0) {
        this.isLightningFlashing = false;
        this.dirLightRef.intensity = 1.2;
        this.dirLightRef.color.setHex(0xffffff);
        this.ambientLightRef.intensity = 0.6;
      }
    }
  }

  private buildBoostVisualEffects() {
    // 1. Screen-Space Motion Blur / Speed Lines attached to Camera
    this.speedLinesGroup = new THREE.Group();
    const lineCount = 140;
    const linePositions = new Float32Array(lineCount * 6);

    for (let i = 0; i < lineCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.5 + Math.random() * 16.5;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const zStart = -3 - Math.random() * 12;
      const zEnd = zStart - (10 + Math.random() * 16);

      linePositions[i * 6 + 0] = x;
      linePositions[i * 6 + 1] = y;
      linePositions[i * 6 + 2] = zStart;

      linePositions[i * 6 + 3] = x * 1.1;
      linePositions[i * 6 + 4] = y * 1.1;
      linePositions[i * 6 + 5] = zEnd;
    }

    this.speedLineGeo = new THREE.BufferGeometry();
    this.speedLineGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));

    this.speedLineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
    });

    this.speedLineMesh = new THREE.LineSegments(this.speedLineGeo, this.speedLineMat);
    this.speedLinesGroup.add(this.speedLineMesh);
    this.camera.add(this.speedLinesGroup);

    // 2. Exhaust Trail Particle System in World Space
    const maxParticles = 600;
    this.boostTrailGeo = new THREE.BufferGeometry();

    const positions = new Float32Array(maxParticles * 3);
    const colors = new Float32Array(maxParticles * 3);

    this.boostTrailPosAttr = new THREE.BufferAttribute(positions, 3);
    this.boostTrailColorAttr = new THREE.BufferAttribute(colors, 3);

    this.boostTrailGeo.setAttribute("position", this.boostTrailPosAttr);
    this.boostTrailGeo.setAttribute("color", this.boostTrailColorAttr);

    const trailMat = new THREE.PointsMaterial({
      size: 3.6,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.boostTrailParticles = new THREE.Points(this.boostTrailGeo, trailMat);
    this.scene.add(this.boostTrailParticles);
  }

  private updateBoostFX(delta: number) {
    if (!this.playerMesh || !this.camera) return;

    // 1. Motion Blur & Speed Lines Intensity Lerp
    const targetBlur = this.isBoosting ? 1.0 : 0.0;
    this.boostMotionBlurIntensity = THREE.MathUtils.lerp(
      this.boostMotionBlurIntensity,
      targetBlur,
      delta * 6.0
    );

    if (this.speedLineMat) {
      this.speedLineMat.opacity = 0.88 * this.boostMotionBlurIntensity;
    }

    // Animate speed lines zooming past camera
    if (this.speedLineGeo && this.boostMotionBlurIntensity > 0.02) {
      const posAttr = this.speedLineGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let z = posAttr.getZ(i);
        z -= (130 + (i % 25) * 12) * delta * (0.3 + this.boostMotionBlurIntensity * 1.4);
        if (z < -38) {
          z = -3 - Math.random() * 5;
        }
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    }

    // 2. Spawn Exhaust Trail Particles
    const normProg = this.playerProgress % 1.0;
    const playerPos = this.playerMesh.position.clone();
    const { tangent, normal, side } = this.getTrackFrame(normProg);

    // Spawn when boosting OR when accelerating strongly
    const spawnCount = this.isBoosting ? 8 : (this.keys.up ? 2 : 0);

    for (let s = 0; s < spawnCount; s++) {
      const isLeft = s % 2 === 0;
      const thrusterOffset = side.clone().multiplyScalar(isLeft ? -1.3 : 1.3);
      const spawnPos = playerPos.clone().sub(tangent.clone().multiplyScalar(3.2)).add(thrusterOffset);

      const speedMagnitude = this.isBoosting ? 95 : 45;
      const spreadX = (Math.random() - 0.5) * 8;
      const spreadY = (Math.random() - 0.5) * 8;
      const spreadZ = (Math.random() - 0.5) * 8;

      const vel = tangent.clone().multiplyScalar(-speedMagnitude).add(new THREE.Vector3(spreadX, spreadY, spreadZ));

      const maxLife = this.isBoosting ? 0.45 + Math.random() * 0.2 : 0.25;

      // Color selection: Electric Cyan -> Deep Cobalt Blue
      const r = this.isBoosting ? 0.0 : 0.1;
      const g = this.isBoosting ? 0.88 : 0.6;
      const b = 1.0;

      this.boostTrailPool.push({
        x: spawnPos.x,
        y: spawnPos.y,
        z: spawnPos.z,
        vx: vel.x,
        vy: vel.y,
        vz: vel.z,
        life: maxLife,
        maxLife,
        r,
        g,
        b,
      });
    }

    // Limit pool size to max 600 particles
    if (this.boostTrailPool.length > 600) {
      this.boostTrailPool.splice(0, this.boostTrailPool.length - 600);
    }

    // 3. Update active exhaust particles
    const posAttr = this.boostTrailPosAttr;
    const colorAttr = this.boostTrailColorAttr;
    let attrIdx = 0;

    for (let i = this.boostTrailPool.length - 1; i >= 0; i--) {
      const p = this.boostTrailPool[i];
      p.life -= delta;

      if (p.life <= 0) {
        this.boostTrailPool.splice(i, 1);
        continue;
      }

      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;

      const lifeRatio = p.life / p.maxLife;

      posAttr.setXYZ(attrIdx, p.x, p.y, p.z);
      // Fade out to dark blue/black as life decays
      colorAttr.setXYZ(attrIdx, p.r * lifeRatio, p.g * lifeRatio, p.b * lifeRatio);

      attrIdx++;
    }

    // Clear remaining slots in buffer
    for (let i = attrIdx; i < 600; i++) {
      posAttr.setXYZ(i, 0, 0, 0);
      colorAttr.setXYZ(i, 0, 0, 0);
    }

    posAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
  }

  private updateDynamicCityLighting(delta: number) {
    if (!this.playerMesh || this.reactiveCityLights.length === 0) return;

    const playerPos = this.playerMesh.position;
    const speedRatio = Math.max(0.1, this.playerSpeed / this.maxBaseSpeed);
    const isHighSpeed = this.playerSpeed > 80;
    const now = performance.now() * 0.001;

    for (let i = 0; i < this.reactiveCityLights.length; i++) {
      const item = this.reactiveCityLights[i];
      const dist = item.position.distanceTo(playerPos);
      const radius = 70.0; // Proximity distance threshold in world units

      let targetEmissive = item.baseEmissiveIntensity;
      let targetLight = item.baseLightIntensity;
      let colorMix = 0.0;

      if (dist < radius) {
        // Proximity ratio: 1.0 when right next to light, 0.0 at radius edge
        const proximity = 1.0 - dist / radius;

        // Speed multiplier: higher hovercar speeds trigger much more intense reactions
        const speedFactor = 0.9 + speedRatio * 1.8;

        // Electrical shockwave pulse & stroboscopic flicker when zipping past at high speed
        const flickerFreq = now * 45.0 + i * 4.3;
        const flickerNoise = (Math.sin(flickerFreq) + Math.cos(flickerFreq * 2.1)) * 0.4;
        const pulseEffect = isHighSpeed ? flickerNoise * speedRatio : Math.sin(now * 12.0 + i) * 0.15;

        // Calculate boosted emissive & point light intensity
        const boostAmount = proximity * proximity * speedFactor * 6.5; // Exponential curve for dramatic flash
        targetEmissive = item.baseEmissiveIntensity + boostAmount + pulseEffect * 2.0;
        targetLight = item.baseLightIntensity + boostAmount * 2.5 + pulseEffect * 3.5;

        colorMix = Math.min(1.0, proximity * speedRatio * 1.3);
      }

      // Fast surge upon approach, smooth gradual decay as hovercar speeds away
      const lerpSpeed = dist < radius ? 22.0 * delta : 7.0 * delta;
      item.currentEmissiveIntensity = THREE.MathUtils.lerp(item.currentEmissiveIntensity, targetEmissive, lerpSpeed);
      item.currentLightIntensity = THREE.MathUtils.lerp(item.currentLightIntensity, targetLight, lerpSpeed);

      item.meshMat.emissiveIntensity = item.currentEmissiveIntensity;
      if (item.pointLight) {
        item.pointLight.intensity = item.currentLightIntensity;
      }

      // Overdrive color transition towards bright electric white/cyan
      if (colorMix > 0.01) {
        const activeColor = item.baseColor.clone().lerp(item.overdriveColor, colorMix);
        item.meshMat.emissive.copy(activeColor);
        if (item.pointLight) {
          item.pointLight.color.copy(activeColor);
        }
      } else {
        item.meshMat.emissive.copy(item.baseColor);
        if (item.pointLight) {
          item.pointLight.color.copy(item.baseColor);
        }
      }
    }
  }

  private isNearTrack(posX: number, posZ: number, minDist: number): boolean {
    if (!this.trackCurve) return false;
    const sqMinDist = minDist * minDist;
    const samples = 600;
    for (let i = 0; i <= samples; i++) {
      const pt = this.trackCurve.getPointAt(i / samples);
      const dx = pt.x - posX;
      const dz = pt.z - posZ;
      if (dx * dx + dz * dz < sqMinDist) {
        return true;
      }
    }
    return false;
  }

  private buildTrack() {
    this.reactiveCityLights = [];
    // Generate closed circuit CatmullRom spline based on trackId with complex banking & verticality
    const points: THREE.Vector3[] = [];

    if (this.trackId === "neo_tokyo") {
      // Metropolis Loop with vertical climbs, skybridge drops & 60-degree banked curves
      points.push(
        new THREE.Vector3(0, 20, 0),
        new THREE.Vector3(300, 70, 250),   // High banked climb
        new THREE.Vector3(650, 140, 500),  // Skyscraper roof arch
        new THREE.Vector3(500, 20, 950),   // Downhill dive
        new THREE.Vector3(0, -20, 1150),   // Underground metro tunnel
        new THREE.Vector3(-450, 90, 850),  // Sharp banked S-bend
        new THREE.Vector3(-650, 150, 450), // Skybridge elevation
        new THREE.Vector3(-350, 40, 120)
      );
    } else if (this.trackId === "orion_ring") {
      // Sub-Orbital Station Loop with 360-degree vertical loop-de-loop
      points.push(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(350, 100, 250),
        new THREE.Vector3(600, 180, 500),
        new THREE.Vector3(650, 290, 700),  // Inverted top of 360-degree vertical loop
        new THREE.Vector3(600, 180, 900),  // Down loop exit
        new THREE.Vector3(200, -90, 1250), // Zero-G plunge
        new THREE.Vector3(-400, -160, 950),// Extreme banked orbital ring
        new THREE.Vector3(-700, 80, 450),
        new THREE.Vector3(-300, 0, 0)
      );
    } else {
      // Magma Outpost 9: Volcanic gorge with 150-unit plunge & tight rock arch chicanes
      points.push(
        new THREE.Vector3(0, 20, 0),
        new THREE.Vector3(250, -40, 300),  // Plunge into magma canyon
        new THREE.Vector3(550, 40, 450),   // Canyon wall banked curve
        new THREE.Vector3(700, 150, 800),  // High volcanic ridge
        new THREE.Vector3(350, -70, 1150), // Cavern plunge
        new THREE.Vector3(-250, -50, 1050),// Lava river chicane
        new THREE.Vector3(-550, 100, 650), // Rock spire arch climb
        new THREE.Vector3(-400, 20, 200)
      );
    }

    this.trackCurve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.3);
    this.trackFrames = this.trackCurve.computeFrenetFrames(1500, true);

    // Create ribbon extrusion for track surface
    const trackSamples = 450;
    const trackGeometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];

    const trackConfig = TRACKS.find((t) => t.id === this.trackId) || TRACKS[0];
    const trackTexture = TextureGenerator.getTrackTexture(trackConfig.accentNeonHex);
    trackTexture.repeat.set(1, 40);

    const trackBump = TextureGenerator.getTrackBumpMap();
    trackBump.repeat.set(1, 40);

    const trackMat = new THREE.MeshStandardMaterial({
      map: trackTexture,
      bumpMap: trackBump,
      bumpScale: 0.15,
      roughness: 0.15,
      metalness: 0.75,
    });

    for (let i = 0; i <= trackSamples; i++) {
      const t = i / trackSamples;
      const point = this.trackCurve.getPointAt(t);
      const { tangent, normal, side } = this.getTrackFrame(t);

      const halfW = this.trackWidth / 2;
      const leftPt = point.clone().add(side.clone().multiplyScalar(-halfW));
      const rightPt = point.clone().add(side.clone().multiplyScalar(halfW));

      positions.push(leftPt.x, leftPt.y, leftPt.z);
      positions.push(rightPt.x, rightPt.y, rightPt.z);

      uvs.push(0, t * 60);
      uvs.push(1, t * 60);

      normals.push(normal.x, normal.y, normal.z);
      normals.push(normal.x, normal.y, normal.z);
    }

    const indices: number[] = [];
    for (let i = 0; i < trackSamples; i++) {
      const idx = i * 2;
      indices.push(idx, idx + 1, idx + 2);
      indices.push(idx + 1, idx + 3, idx + 2);
    }

    trackGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    trackGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    trackGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    trackGeometry.setIndex(indices);

    this.trackMesh = new THREE.Mesh(trackGeometry, trackMat);
    this.scene.add(this.trackMesh);

    // Build Secondary Parallel / Elevated Split Branch Route
    this.buildSplitBranchRoute(trackConfig.accentNeonHex);

    // Center Mag-Lev Energy Channel
    this.buildCenterMagRail(trackConfig.accentNeonHex);

    // Side Guardrails with Glass Panels
    this.buildTrackRails(trackConfig.accentNeonHex);

    // Track Structural Supports & Pylons underneath
    this.buildTrackSupports(trackConfig.accentNeonHex);

    // Start / Finish Line 3D Gate Arch
    this.buildStartFinishArch(trackConfig.accentNeonHex);

    // Checkpoint Energy Arches
    this.buildCheckpointArches(trackConfig.accentNeonHex);

    // Place Speed Boost Pads, Shield Pickups, and Weapon Pickups along track
    this.buildTrackPickups(trackConfig.accentNeonHex);

    // Place Track Hazards (EMP Pylons, Oil Slicks / Plasma Residue)
    this.buildTrackHazards(trackConfig.accentNeonHex);

    // Build Dynamic Proximity Reactive Street Lamps along track perimeter
    this.buildStreetLamps(trackConfig.accentNeonHex);
  }

  private buildSplitBranchRoute(neonHex: string) {
    let splitPoints: THREE.Vector3[] = [];

    if (this.trackId === "neo_tokyo") {
      splitPoints = [
        this.trackCurve.getPointAt(0.35),
        new THREE.Vector3(250, 110, 1200),
        new THREE.Vector3(-200, 130, 1050),
        this.trackCurve.getPointAt(0.65),
      ];
    } else if (this.trackId === "orion_ring") {
      splitPoints = [
        this.trackCurve.getPointAt(0.25),
        new THREE.Vector3(400, 50, 700),
        new THREE.Vector3(100, -40, 1100),
        this.trackCurve.getPointAt(0.55),
      ];
    } else {
      splitPoints = [
        this.trackCurve.getPointAt(0.38),
        new THREE.Vector3(100, 160, 1200),
        new THREE.Vector3(-150, 120, 1100),
        this.trackCurve.getPointAt(0.62),
      ];
    }

    const splitCurve = new THREE.CatmullRomCurve3(splitPoints, false, "catmullrom", 0.3);
    const splitFrames = splitCurve.computeFrenetFrames(120, false);
    const samples = 120;
    const geo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];

    const splitMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonHex),
      emissive: new THREE.Color(neonHex),
      emissiveIntensity: 0.9,
      metalness: 0.8,
      roughness: 0.1,
    });

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const pt = splitCurve.getPointAt(t);
      
      const frameIdx = Math.min(i, splitFrames.tangents.length - 1);
      const tangent = splitFrames.tangents[frameIdx];
      const normal = splitFrames.normals[frameIdx];
      const side = splitFrames.binormals[frameIdx];

      const halfW = (this.trackWidth * 0.75) / 2;
      const leftPt = pt.clone().add(side.clone().multiplyScalar(-halfW));
      const rightPt = pt.clone().add(side.clone().multiplyScalar(halfW));

      pos.push(leftPt.x, leftPt.y, leftPt.z);
      pos.push(rightPt.x, rightPt.y, rightPt.z);

      uvs.push(0, t * 25);
      uvs.push(1, t * 25);

      normals.push(normal.x, normal.y, normal.z);
      normals.push(normal.x, normal.y, normal.z);
    }

    const indices: number[] = [];
    for (let i = 0; i < samples; i++) {
      const idx = i * 2;
      indices.push(idx, idx + 1, idx + 2);
      indices.push(idx + 1, idx + 3, idx + 2);
    }

    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, splitMat);
    this.scene.add(mesh);

    // Glowing Junction Portal Sign at Split Fork
    const forkArchGeo = new THREE.TorusGeometry(14, 1.2, 16, 32);
    const forkArchMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.5,
    });
    const forkArch = new THREE.Mesh(forkArchGeo, forkArchMat);
    forkArch.position.copy(splitPoints[0]);
    this.scene.add(forkArch);
  }

  private buildCenterMagRail(neonHex: string) {
    const samples = 350;
    const pos: number[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const pt = this.trackCurve.getPointAt(t).add(new THREE.Vector3(0, 0.1, 0));
      pos.push(pt.x, pt.y, pt.z);
    }
    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const railMat = new THREE.LineBasicMaterial({ color: new THREE.Color(neonHex), linewidth: 4 });
    const line = new THREE.Line(railGeo, railMat);
    this.scene.add(line);
  }

  private buildTrackRails(neonHex: string) {
    const railGeoLeft = new THREE.BufferGeometry();
    const railGeoRight = new THREE.BufferGeometry();
    const posLeft: number[] = [];
    const posRight: number[] = [];

    const samples = 350;
    const accentColor = new THREE.Color(neonHex);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.1 });
    const barrierMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.7,
    });

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const point = this.trackCurve.getPointAt(t);
      const { tangent, normal, side } = this.getTrackFrame(t);

      const halfW = this.trackWidth / 2 + 0.4;
      const leftPt = point.clone().add(side.clone().multiplyScalar(-halfW)).add(new THREE.Vector3(0, 1.2, 0));
      const rightPt = point.clone().add(side.clone().multiplyScalar(halfW)).add(new THREE.Vector3(0, 1.2, 0));

      posLeft.push(leftPt.x, leftPt.y, leftPt.z);
      posRight.push(rightPt.x, rightPt.y, rightPt.z);

      // Place 3D metallic barrier posts every 15 samples
      if (i % 15 === 0) {
        const postGeo = new THREE.BoxGeometry(0.4, 2.2, 0.4);
        const postL = new THREE.Mesh(postGeo, postMat);
        postL.position.copy(leftPt);
        const postR = new THREE.Mesh(postGeo, postMat);
        postR.position.copy(rightPt);
        this.scene.add(postL, postR);
      }
    }

    railGeoLeft.setAttribute("position", new THREE.Float32BufferAttribute(posLeft, 3));
    railGeoRight.setAttribute("position", new THREE.Float32BufferAttribute(posRight, 3));

    const leftLine = new THREE.Line(railGeoLeft, barrierMat as unknown as THREE.Material);
    const rightLine = new THREE.Line(railGeoRight, barrierMat as unknown as THREE.Material);

    this.scene.add(leftLine);
    this.scene.add(rightLine);
  }

  private buildTrackSupports(neonHex: string) {
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonHex),
      emissive: new THREE.Color(neonHex),
      emissiveIntensity: 1.2,
    });

    const samples = 40;
    for (let i = 0; i < samples; i++) {
      const t = i / samples;
      const pt = this.trackCurve.getPointAt(t);
      const tangent = this.trackCurve.getTangentAt(t).normalize();

      // Heavy 3D Pylon extending downwards
      const pylonHeight = Math.max(30, pt.y + 120);
      const pylonGeo = new THREE.CylinderGeometry(2.5, 4.0, pylonHeight, 12);
      const pylon = new THREE.Mesh(pylonGeo, pylonMat);
      pylon.position.set(pt.x, pt.y - pylonHeight / 2 - 2, pt.z);
      this.scene.add(pylon);

      // Magnetic Levitation Collar Ring
      const ringGeo = new THREE.TorusGeometry(this.trackWidth * 0.6, 0.8, 12, 24);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(pt).add(new THREE.Vector3(0, -1, 0));
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      this.scene.add(ring);
    }
  }

  private buildStartFinishArch(neonHex: string) {
    const pt = this.trackCurve.getPointAt(0);
    const { tangent, normal, side } = this.getTrackFrame(0);

    const gantryGroup = new THREE.Group();
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.1 });
    const neonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonHex),
      emissive: new THREE.Color(neonHex),
      emissiveIntensity: 2.0,
    });

    const halfW = this.trackWidth / 2 + 5;
    const postGeo = new THREE.CylinderGeometry(0.8, 1.0, 14, 16);
    const postL = new THREE.Mesh(postGeo, trussMat);
    postL.position.copy(side.clone().multiplyScalar(-halfW)).add(new THREE.Vector3(0, 7, 0));

    const postR = new THREE.Mesh(postGeo, trussMat);
    postR.position.copy(side.clone().multiplyScalar(halfW)).add(new THREE.Vector3(0, 7, 0));

    // Top Header Beam
    const headerGeo = new THREE.BoxGeometry(this.trackWidth + 12, 1.5, 1.5);
    const header = new THREE.Mesh(headerGeo, trussMat);
    header.position.set(0, 14, 0);

    // Glowing Sign Plate
    const signGeo = new THREE.BoxGeometry(this.trackWidth, 1.8, 0.3);
    const sign = new THREE.Mesh(signGeo, neonMat);
    sign.position.set(0, 14, 0.8);

    // Overhead Gantry Spotlight
    const gantryLight = new THREE.PointLight(new THREE.Color(neonHex), 3.5, 45);
    gantryLight.position.set(0, 14, 1.2);

    gantryGroup.add(postL, postR, header, sign, gantryLight);
    gantryGroup.position.copy(pt);
    gantryGroup.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), side);

    this.scene.add(gantryGroup);

    this.reactiveCityLights.push({
      position: pt.clone().add(new THREE.Vector3(0, 14, 0)),
      meshMat: neonMat,
      pointLight: gantryLight,
      baseEmissiveIntensity: 2.0,
      baseLightIntensity: 3.5,
      baseColor: new THREE.Color(neonHex),
      overdriveColor: new THREE.Color(0xffffff),
      currentEmissiveIntensity: 2.0,
      currentLightIntensity: 3.5,
    });
  }

  private buildCheckpointArches(neonHex: string) {
    const checkpointProgs = [0.25, 0.5, 0.75];

    for (const p of checkpointProgs) {
      const pt = this.trackCurve.getPointAt(p);
      const tangent = this.trackCurve.getTangentAt(p).normalize();

      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(neonHex),
        emissive: new THREE.Color(neonHex),
        emissiveIntensity: 1.8,
      });

      const archGeo = new THREE.TorusGeometry(this.trackWidth * 0.82, 0.6, 16, 32, Math.PI);
      const arch = new THREE.Mesh(archGeo, ringMat);
      arch.position.copy(pt);
      arch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);

      const archLight = new THREE.PointLight(new THREE.Color(neonHex), 3.0, 40);
      archLight.position.copy(pt).add(new THREE.Vector3(0, 5, 0));

      this.scene.add(arch, archLight);

      this.reactiveCityLights.push({
        position: pt.clone().add(new THREE.Vector3(0, 5, 0)),
        meshMat: ringMat,
        pointLight: archLight,
        baseEmissiveIntensity: 1.8,
        baseLightIntensity: 3.0,
        baseColor: new THREE.Color(neonHex),
        overdriveColor: new THREE.Color(0xffffff),
        currentEmissiveIntensity: 1.8,
        currentLightIntensity: 3.0,
      });
    }
  }

  private buildStreetLamps(neonHex: string) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.1 });
    const samples = 60;

    for (let i = 0; i < samples; i++) {
      const t = i / samples;
      const pt = this.trackCurve.getPointAt(t);
      const { tangent, normal, side } = this.getTrackFrame(t);

      // Alternate or twin street lamp posts on sides of track
      const offsets = i % 2 === 0 ? [-1, 1] : [-1];

      for (const s of offsets) {
        const halfW = this.trackWidth / 2 + 4.0;
        const polePos = pt.clone().add(side.clone().multiplyScalar(s * halfW));

        const lampGroup = new THREE.Group();

        // Metallic Lamp Post Column
        const poleGeo = new THREE.CylinderGeometry(0.35, 0.55, 12, 12);
        const poleMesh = new THREE.Mesh(poleGeo, poleMat);
        poleMesh.position.set(0, 6, 0);

        // Arm extension curving towards track
        const armGeo = new THREE.BoxGeometry(0.35, 0.35, 3.8);
        const armMesh = new THREE.Mesh(armGeo, poleMat);
        armMesh.position.set(0, 11.5, -s * 1.4);
        armMesh.rotation.x = (s * Math.PI) / 8;

        // Reactive LED Light Fixture
        const lampColorHex = i % 4 === 0 ? 0x00f0ff : i % 4 === 2 ? 0xff007f : neonHex;
        const lampColor = new THREE.Color(lampColorHex);
        const lampMat = new THREE.MeshStandardMaterial({
          color: lampColor,
          emissive: lampColor,
          emissiveIntensity: 1.5,
        });

        const fixtureGeo = new THREE.BoxGeometry(1.8, 0.45, 2.4);
        const fixtureMesh = new THREE.Mesh(fixtureGeo, lampMat);
        fixtureMesh.position.set(0, 11.5, -s * 2.8);

        // Point light illuminating track surface & passing hovercraft
        const pointLight = new THREE.PointLight(lampColor, 2.2, 35);
        pointLight.position.set(0, 10.8, -s * 2.8);

        lampGroup.add(poleMesh, armMesh, fixtureMesh, pointLight);
        lampGroup.position.copy(polePos);
        lampGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);

        this.scene.add(lampGroup);

        const worldFixturePos = polePos.clone().add(new THREE.Vector3(0, 11.5, 0));

        this.reactiveCityLights.push({
          position: worldFixturePos,
          meshMat: lampMat,
          pointLight,
          baseEmissiveIntensity: 1.5,
          baseLightIntensity: 2.2,
          baseColor: lampColor,
          overdriveColor: new THREE.Color(0xffffff),
          currentEmissiveIntensity: 1.5,
          currentLightIntensity: 2.2,
        });
      }
    }
  }

  private buildTrackPickups(neonHex: string) {
    const padBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });
    const padArrowMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.5,
    });
    const weaponCoreMat = new THREE.MeshStandardMaterial({ color: 0xffa500, emissive: 0xff8c00, emissiveIntensity: 2.0 });
    const weaponRingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.1 });
    const shieldCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 2.0,
      roughness: 0.1,
    });

    // Place 12 pickups/boost pads around track
    for (let i = 0; i < 12; i++) {
      const progress = (i + 0.5) / 12;
      const pt = this.trackCurve.getPointAt(progress);
      const { tangent, normal, side } = this.getTrackFrame(progress);

      if (i % 3 === 0) {
        // Speed Boost Pad: Raised 3D Chevron Metal Plate with Glowing Arrows
        const padGroup = new THREE.Group();
        const baseGeo = new THREE.BoxGeometry(9, 0.2, 7);
        const baseMesh = new THREE.Mesh(baseGeo, padBaseMat);

        const arrowGeo = new THREE.BoxGeometry(7, 0.3, 1.2);
        const arrow1 = new THREE.Mesh(arrowGeo, padArrowMat);
        arrow1.position.set(0, 0.1, -1.5);
        const arrow2 = new THREE.Mesh(arrowGeo, padArrowMat);
        arrow2.position.set(0, 0.1, 1.5);

        padGroup.add(baseMesh, arrow1, arrow2);
        padGroup.position.copy(pt).add(new THREE.Vector3(0, 0.1, 0));
        padGroup.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3().crossVectors(side, tangent).normalize()
        );

        this.scene.add(padGroup);
        this.speedPads.push({ position: padGroup.position, mesh: padGroup as unknown as THREE.Mesh, progress });
      } else if (i % 2 === 0) {
        // Weapon Pickup Item: Rotating Dodecahedron Canister + Orbiting Ring
        const itemGroup = new THREE.Group();
        const coreGeo = new THREE.DodecahedronGeometry(1.6);
        const coreMesh = new THREE.Mesh(coreGeo, weaponCoreMat);

        const ringGeo = new THREE.TorusGeometry(2.4, 0.2, 12, 24);
        const ringMesh = new THREE.Mesh(ringGeo, weaponRingMat);
        ringMesh.rotation.x = Math.PI / 3;

        itemGroup.add(coreMesh, ringMesh);
        const offset = (i % 4 === 0 ? -1 : 1) * 5;
        itemGroup.position.copy(pt).add(side.clone().multiplyScalar(offset)).add(new THREE.Vector3(0, 2.5, 0));

        this.scene.add(itemGroup);
        this.weaponPickups.push({
          position: itemGroup.position,
          mesh: itemGroup as unknown as THREE.Mesh,
          progress,
          active: true,
          respawnTimer: 0,
        });
      } else {
        // Shield Repair Cell: Octahedral Crystal + Floating Light Beacon
        const shieldGroup = new THREE.Group();
        const crystalGeo = new THREE.OctahedronGeometry(1.8);
        const crystalMesh = new THREE.Mesh(crystalGeo, shieldCrystalMat);

        shieldGroup.add(crystalMesh);
        const offset = (i % 4 === 0 ? 1 : -1) * 5;
        shieldGroup.position.copy(pt).add(side.clone().multiplyScalar(offset)).add(new THREE.Vector3(0, 2.5, 0));

        this.scene.add(shieldGroup);
        this.shieldPickups.push({
          position: shieldGroup.position,
          mesh: shieldGroup as unknown as THREE.Mesh,
          progress,
          active: true,
          respawnTimer: 0,
        });
      }
    }
  }

  private buildTrackHazards(neonHex: string) {
    this.empPylons = [];
    this.oilSlicks = [];
    this.movingNeonObstacles = [];
    this.energyBarriers = [];

    // --- A. EMP PYLONS (3 positions straddling track) ---
    const empProgs = [0.18, 0.48, 0.78];
    const empMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.9, roughness: 0.1 });
    const empCoreMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 2.8,
    });

    for (const p of empProgs) {
      const pt = this.trackCurve.getPointAt(p);
      const { tangent, normal, side } = this.getTrackFrame(p);

      const pylonGroup = new THREE.Group();

      // Twin gantry legs on either side of the track
      const legGeo = new THREE.CylinderGeometry(1.2, 1.8, 18, 12);
      const leftLeg = new THREE.Mesh(legGeo, empMat);
      leftLeg.position.copy(side.clone().multiplyScalar(-this.trackWidth * 0.82)).add(new THREE.Vector3(0, 9, 0));

      const rightLeg = new THREE.Mesh(legGeo, empMat);
      rightLeg.position.copy(side.clone().multiplyScalar(this.trackWidth * 0.82)).add(new THREE.Vector3(0, 9, 0));

      // Overhead EMP Emitter Ring
      const arcGeo = new THREE.TorusGeometry(this.trackWidth * 0.82, 0.8, 12, 24);
      const arcMesh = new THREE.Mesh(arcGeo, empCoreMat);
      arcMesh.position.set(0, 11, 0);

      // Core Power Orb
      const coreGeo = new THREE.IcosahedronGeometry(2.2, 2);
      const coreMesh = new THREE.Mesh(coreGeo, empCoreMat);
      coreMesh.position.set(0, 10, 0);

      pylonGroup.add(leftLeg, rightLeg, arcMesh, coreMesh);
      pylonGroup.position.copy(pt);
      pylonGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      this.scene.add(pylonGroup);

      // Expanding Shockwave Field Ring
      const pulseRingMat = new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 3.5,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      });

      const pulseGeo = new THREE.RingGeometry(1, 14, 32);
      const pulseMesh = new THREE.Mesh(pulseGeo, pulseRingMat);
      pulseMesh.rotation.x = -Math.PI / 2;
      pulseMesh.position.copy(pt).add(new THREE.Vector3(0, 0.5, 0));
      this.scene.add(pulseMesh);

      this.empPylons.push({
        progress: p,
        lateralOffset: 0,
        pylonMesh: pylonGroup,
        fieldRingMesh: pulseMesh,
        pulseTimer: Math.random() * 3.5,
        activePulse: false,
      });
    }

    // --- B. OIL SLICKS / PLASMA RESIDUE PATCHES (6 positions on track) ---
    const slickConfigs = [
      { progress: 0.12, offset: -6.0 },
      { progress: 0.28, offset: 5.5 },
      { progress: 0.42, offset: -2.0 },
      { progress: 0.58, offset: 7.0 },
      { progress: 0.72, offset: -5.0 },
      { progress: 0.88, offset: 3.5 },
    ];

    const slickMat = new THREE.MeshStandardMaterial({
      color: 0x090514,
      emissive: 0x3b0764,
      emissiveIntensity: 0.8,
      metalness: 0.95,
      roughness: 0.05,
      transparent: true,
      opacity: 0.88,
    });

    for (const slick of slickConfigs) {
      const pt = this.trackCurve.getPointAt(slick.progress);
      const { tangent, normal, side } = this.getTrackFrame(slick.progress);

      const slickGeo = new THREE.PlaneGeometry(8, 12);
      const slickMesh = new THREE.Mesh(slickGeo, slickMat);

      const pos = pt.clone().add(side.clone().multiplyScalar(slick.offset)).add(normal.clone().multiplyScalar(0.12));
      slickMesh.position.copy(pos);

      // Align slick flat with track surface
      const orient = new THREE.Matrix4().makeBasis(side, normal, tangent);
      slickMesh.rotation.setFromRotationMatrix(orient);
      slickMesh.rotateX(-Math.PI / 2);

      this.scene.add(slickMesh);

      this.oilSlicks.push({
        progress: slick.progress,
        lateralOffset: slick.offset,
        mesh: slickMesh,
      });
    }

    // --- C. DYNAMIC MOVING NEON OBSTACLES (6 positions sweeping laterally across track) ---
    const obstacleConfigs = [
      { progress: 0.08, amplitude: 7.5, speed: 1.8, phase: 0 },
      { progress: 0.22, amplitude: 8.0, speed: 2.2, phase: Math.PI * 0.5 },
      { progress: 0.38, amplitude: 6.5, speed: 1.5, phase: Math.PI * 0.25 },
      { progress: 0.54, amplitude: 8.5, speed: 2.5, phase: Math.PI * 0.75 },
      { progress: 0.68, amplitude: 7.0, speed: 2.0, phase: Math.PI * 1.2 },
      { progress: 0.84, amplitude: 8.0, speed: 1.6, phase: Math.PI * 1.5 },
    ];

    const obstacleMat = new THREE.MeshStandardMaterial({
      color: 0xff0055,
      emissive: 0xff0055,
      emissiveIntensity: 2.8,
      metalness: 0.8,
      roughness: 0.2,
    });

    const obstacleCoreMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 3.2,
      wireframe: true,
    });

    for (const config of obstacleConfigs) {
      const obstacleGroup = new THREE.Group();

      // Main glowing neon block
      const boxGeo = new THREE.BoxGeometry(4.2, 3.2, 2.8);
      const boxMesh = new THREE.Mesh(boxGeo, obstacleMat);

      // Wireframe aura outline
      const auraGeo = new THREE.BoxGeometry(4.6, 3.6, 3.2);
      const auraMesh = new THREE.Mesh(auraGeo, obstacleCoreMat);

      // Flashing Warning Beacons on Top
      const beaconGeo = new THREE.CylinderGeometry(0.3, 0.4, 1.2, 8);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xffa500,
        emissive: 0xff8c00,
        emissiveIntensity: 3.0,
      });
      const leftBeacon = new THREE.Mesh(beaconGeo, beaconMat);
      leftBeacon.position.set(-1.4, 2.0, 0);

      const rightBeacon = new THREE.Mesh(beaconGeo, beaconMat);
      rightBeacon.position.set(1.4, 2.0, 0);

      const pointLight = new THREE.PointLight(0xff0055, 2.5, 18);
      pointLight.position.set(0, 1.0, 0);

      obstacleGroup.add(boxMesh, auraMesh, leftBeacon, rightBeacon, pointLight);

      this.scene.add(obstacleGroup);

      this.movingNeonObstacles.push({
        progress: config.progress,
        baseOffset: 0,
        amplitude: config.amplitude,
        speed: config.speed,
        phase: config.phase,
        group: obstacleGroup,
        mesh: boxMesh,
        light: pointLight,
        currentOffset: 0,
        lastHitTimer: 0,
      });
    }

    // --- D. PULSING LASER ENERGY BARRIERS (3 overhead arches with toggling plasma gates) ---
    const barrierProgs = [0.32, 0.62, 0.92];

    const archMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.95,
      roughness: 0.1,
    });

    for (let bIdx = 0; bIdx < barrierProgs.length; bIdx++) {
      const p = barrierProgs[bIdx];
      const pt = this.trackCurve.getPointAt(p);
      const { tangent, side } = this.getTrackFrame(p);

      const archGroup = new THREE.Group();

      // Support Columns
      const colGeo = new THREE.BoxGeometry(2.0, 14, 2.4);
      const leftCol = new THREE.Mesh(colGeo, archMat);
      leftCol.position.copy(side.clone().multiplyScalar(-this.trackWidth * 0.75)).add(new THREE.Vector3(0, 7, 0));

      const rightCol = new THREE.Mesh(colGeo, archMat);
      rightCol.position.copy(side.clone().multiplyScalar(this.trackWidth * 0.75)).add(new THREE.Vector3(0, 7, 0));

      // Overhead Beam
      const beamGeo = new THREE.BoxGeometry(this.trackWidth * 1.55, 2.2, 2.4);
      const beamMesh = new THREE.Mesh(beamGeo, archMat);
      beamMesh.position.set(0, 13.5, 0);

      // Warning Strobe Lights on Arch
      const strobeMat = new THREE.MeshStandardMaterial({
        color: 0xff0000,
        emissive: 0xff0000,
        emissiveIntensity: 3.5,
      });
      const warningLights: THREE.Mesh[] = [];
      for (let s = -2; s <= 2; s++) {
        const strobeGeo = new THREE.SphereGeometry(0.6, 12, 12);
        const strobeMesh = new THREE.Mesh(strobeGeo, strobeMat);
        strobeMesh.position.set(s * (this.trackWidth * 0.28), 12.2, 0);
        archGroup.add(strobeMesh);
        warningLights.push(strobeMesh);
      }

      // Translucent Laser Energy Curtain
      const laserMat = new THREE.MeshStandardMaterial({
        color: 0xff0055,
        emissive: 0xff0055,
        emissiveIntensity: 4.0,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });

      const laserGeo = new THREE.PlaneGeometry(this.trackWidth * 1.4, 11);
      const laserWallMesh = new THREE.Mesh(laserGeo, laserMat);
      laserWallMesh.position.set(0, 6.2, 0);

      archGroup.add(leftCol, rightCol, beamMesh, laserWallMesh);
      archGroup.position.copy(pt);
      archGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);

      this.scene.add(archGroup);

      this.energyBarriers.push({
        progress: p,
        archGroup,
        laserWallMesh,
        laserMat,
        warningLights,
        active: true,
        timer: bIdx * 1.2,
        cycleDuration: 4.0,
        activeDuration: 2.5,
        lastHitTimer: 0,
      });
    }
  }

  private updateHazards(delta: number) {
    if (!this.isRaceActive) return;

    // Disruption and traction timers
    if (this.empDisruptedTimer > 0) {
      this.empDisruptedTimer -= delta;
    }
    if (this.slickTractionTimer > 0) {
      this.slickTractionTimer -= delta;
    }

    const playerNormProg = this.playerProgress % 1.0;

    // 1. EMP Pylons Pulsing & Collision
    for (const emp of this.empPylons) {
      emp.pulseTimer += delta;
      const cycle = emp.pulseTimer % 3.5;

      if (cycle < 0.8) {
        emp.activePulse = true;
        const progressInPulse = cycle / 0.8;
        emp.fieldRingMesh.scale.set(1 + progressInPulse * 2.5, 1 + progressInPulse * 2.5, 1);
        (emp.fieldRingMesh.material as THREE.MeshStandardMaterial).opacity = (1 - progressInPulse) * 0.9;
      } else {
        emp.activePulse = false;
        (emp.fieldRingMesh.material as THREE.MeshStandardMaterial).opacity = 0.0;
      }

      // Check player collision with EMP field
      if (emp.activePulse && Math.abs(playerNormProg - emp.progress) < 0.015) {
        if (this.empDisruptedTimer <= 0) {
          this.empDisruptedTimer = 4.5; // 4.5s weapons disabled
          this.playerShield = Math.max(0, this.playerShield - 12);
          soundEngine.playEmpSound();
          this.callbacks.onNotification("⚡ EMP PULSE HIT! WEAPONS DISRUPTED!", "#a855f7");
        }
      }

      // Check AI racers hit by EMP pulse
      for (const ai of this.aiRacers) {
        const aiNorm = ai.progress % 1.0;
        if (emp.activePulse && Math.abs(aiNorm - emp.progress) < 0.015) {
          ai.speed *= 0.72;
        }
      }
    }

    // 2. Oil Slicks / Hydroplane Slick Patches
    for (const slick of this.oilSlicks) {
      if (
        Math.abs(playerNormProg - slick.progress) < 0.012 &&
        Math.abs(this.playerLateralOffset - slick.lateralOffset) < 5.0
      ) {
        if (this.slickTractionTimer <= 0) {
          this.slickTractionTimer = 2.2;
          this.playerDriftVel += Math.random() > 0.5 ? 26 : -26;
          this.playerSpeed *= 0.82;
          soundEngine.playOilSlickSound();
          this.callbacks.onNotification("⚠️ OIL SLICK! TRACTION LOST!", "#f59e0b");
        }
      }

      // Check AI racers hitting oil slick
      for (const ai of this.aiRacers) {
        const aiNorm = ai.progress % 1.0;
        if (
          Math.abs(aiNorm - slick.progress) < 0.012 &&
          Math.abs(ai.lateralOffset - slick.lateralOffset) < 5.0
        ) {
          ai.lateralOffset += Math.random() > 0.5 ? 8 : -8;
          ai.speed *= 0.85;
        }
      }
    }

    // 3. Dynamic Moving Neon Obstacles
    for (const obs of this.movingNeonObstacles) {
      if (obs.lastHitTimer > 0) {
        obs.lastHitTimer -= delta;
      }

      // Calculate smooth dynamic sine wave position across track
      const time = performance.now() * 0.001;
      obs.currentOffset = obs.baseOffset + Math.sin(time * obs.speed + obs.phase) * obs.amplitude;

      const pt = this.trackCurve.getPointAt(obs.progress);
      const { tangent, normal, side } = this.getTrackFrame(obs.progress);

      const pos = pt
        .clone()
        .add(side.clone().multiplyScalar(obs.currentOffset))
        .add(normal.clone().multiplyScalar(1.8));

      obs.group.position.copy(pos);
      obs.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      obs.group.rotation.y += delta * 1.5;

      // Player Collision with Moving Neon Obstacle
      if (
        Math.abs(playerNormProg - obs.progress) < 0.013 &&
        Math.abs(this.playerLateralOffset - obs.currentOffset) < 4.2 &&
        obs.lastHitTimer <= 0
      ) {
        obs.lastHitTimer = 1.0;
        this.playerShield = Math.max(0, this.playerShield - 22);
        this.playerSpeed *= 0.60;
        this.playerDriftVel += this.playerLateralOffset > obs.currentOffset ? 28 : -28;

        soundEngine.playScrapeSound();
        this.callbacks.onNotification("💥 NEON OBSTACLE COLLISION! -22 SHIELD", "#ef4444");

        this.camera.position.x += (Math.random() - 0.5) * 2.5;
        this.camera.position.y += (Math.random() - 0.5) * 2.5;
      }

      // AI Racer Collisions
      for (const ai of this.aiRacers) {
        const aiNorm = ai.progress % 1.0;
        if (
          Math.abs(aiNorm - obs.progress) < 0.013 &&
          Math.abs(ai.lateralOffset - obs.currentOffset) < 4.2
        ) {
          ai.speed *= 0.70;
          ai.lateralOffset += ai.lateralOffset > obs.currentOffset ? 6 : -6;
        }
      }
    }

    // 4. Pulsing Laser Energy Barriers
    for (const barrier of this.energyBarriers) {
      if (barrier.lastHitTimer > 0) {
        barrier.lastHitTimer -= delta;
      }

      barrier.timer += delta;
      const cycleTime = barrier.timer % barrier.cycleDuration;
      barrier.active = cycleTime < barrier.activeDuration;

      // Animate material and warning lights
      if (barrier.active) {
        const pulse = 0.75 + Math.sin(performance.now() * 0.015) * 0.25;
        barrier.laserMat.opacity = pulse;
        barrier.laserMat.emissiveIntensity = 4.0;
        barrier.laserWallMesh.visible = true;

        for (const strobe of barrier.warningLights) {
          (strobe.material as THREE.MeshStandardMaterial).emissiveIntensity = 3.5;
        }
      } else {
        const timeUntilActive = barrier.cycleDuration - cycleTime;
        if (timeUntilActive < 0.6) {
          const warningFlash = Math.sin(performance.now() * 0.04) > 0;
          barrier.laserMat.opacity = warningFlash ? 0.3 : 0.05;
          barrier.laserWallMesh.visible = warningFlash;
          for (const strobe of barrier.warningLights) {
            (strobe.material as THREE.MeshStandardMaterial).emissiveIntensity = warningFlash ? 4.5 : 0.5;
          }
        } else {
          barrier.laserMat.opacity = 0.0;
          barrier.laserWallMesh.visible = false;
          for (const strobe of barrier.warningLights) {
            (strobe.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5;
          }
        }
      }

      // Player Collision with Active Energy Barrier
      if (
        barrier.active &&
        Math.abs(playerNormProg - barrier.progress) < 0.014 &&
        barrier.lastHitTimer <= 0
      ) {
        barrier.lastHitTimer = 1.2;
        this.playerShield = Math.max(0, this.playerShield - 25);
        this.playerSpeed *= 0.55;
        this.empDisruptedTimer = 2.0;

        soundEngine.playEmpSound();
        this.callbacks.onNotification("⚡ LASER ENERGY BARRIER IMPACT! -25 SHIELD", "#ff007f");

        this.camera.position.x += (Math.random() - 0.5) * 3.0;
        this.camera.position.y += (Math.random() - 0.5) * 3.0;
      }

      // AI Racer Collisions
      for (const ai of this.aiRacers) {
        const aiNorm = ai.progress % 1.0;
        if (barrier.active && Math.abs(aiNorm - barrier.progress) < 0.014) {
          ai.speed *= 0.65;
        }
      }
    }
  }

  private buildEnvironment() {
    const trackConfig = TRACKS.find((t) => t.id === this.trackId) || TRACKS[0];

    // AAA Gradient SkyDome
    const skyDomeGeo = new THREE.SphereGeometry(3500, 32, 32);
    const skyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(trackConfig.skyColorHex) },
        bottomColor: { value: new THREE.Color(trackConfig.fogColorHex) },
        offset: { value: 400 },
        exponent: { value: 0.6 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize( vWorldPosition + vec3(0.0, offset, 0.0) ).y;
          gl_FragColor = vec4( mix( bottomColor, topColor, max( pow( max( h, 0.0 ), exponent ), 0.0 ) ), 1.0 );
        }
      `,
      side: THREE.BackSide,
      fog: false
    });
    const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    this.scene.add(skyDome);

    // Cinematic AAA Global Sun
    const sunGeo = new THREE.SphereGeometry(450, 64, 64);
    const sunMat = new THREE.MeshBasicMaterial({ 
      color: 0xffedd5, 
      transparent: true,
      opacity: 0.7
    });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(3000, 4000, 3000); 
    this.scene.add(sun);

    const sunGlowGeo = new THREE.SphereGeometry(750, 64, 64);
    const sunGlowMat = new THREE.MeshBasicMaterial({ 
      color: 0xffa500, 
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide
    });
    const sunGlow = new THREE.Mesh(sunGlowGeo, sunGlowMat);
    sunGlow.position.copy(sun.position);
    this.scene.add(sunGlow);

    // Global AAA Starfield & Nebula Particles
    const starGeo = new THREE.BufferGeometry();
    const starCount = 4500;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const colorA = new THREE.Color(0x38bdf8);
    const colorB = new THREE.Color(0xa855f7);
    const colorC = new THREE.Color(0xffffff);

    for (let i = 0; i < starCount * 3; i += 3) {
      starPos[i] = (Math.random() - 0.5) * 3500;
      starPos[i + 1] = (Math.random() - 0.5) * 2000;
      starPos[i + 2] = (Math.random() - 0.5) * 3500;

      const randC = Math.random();
      const mixedColor = randC < 0.3 ? colorA : randC < 0.6 ? colorB : colorC;
      starColors[i] = mixedColor.r;
      starColors[i + 1] = mixedColor.g;
      starColors[i + 2] = mixedColor.b;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: 3.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    });
    const stars = new THREE.Points(starGeo, starMat);
    this.scene.add(stars);

    if (this.trackId === "neo_tokyo") {
      // Add glowing Grid Helper at the base of the city
      const grid = new THREE.GridHelper(3000, 100, 0x00f0ff, 0x0f172a);
      grid.position.y = -80;
      this.scene.add(grid);

      // Modern High-Detail Futuristic Skyscrapers, Skybridges & Holograms
      const buildingTex = TextureGenerator.getBuildingFacadeTexture("neon");
      const buildingMat = new THREE.MeshStandardMaterial({
        map: buildingTex,
        roughness: 0.15,
        metalness: 0.75,
      });
      const accentBuildingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.7 });

      const buildingPositions: THREE.Vector3[] = [];

      let placedBuildings = 0;
      let buildingAttempts = 0;

      while (placedBuildings < 80 && buildingAttempts < 500) {
        buildingAttempts++;
        const h = 100 + Math.random() * 280;
        const w = 35 + Math.random() * 45;

        const angle = Math.random() * Math.PI * 2;
        const dist = 140 + Math.random() * 700;
        const posX = Math.cos(angle) * dist;
        const posZ = Math.sin(angle) * dist;

        // Ensure skyscraper is at least 65 units away from track centerline so it never clips
        if (this.isNearTrack(posX, posZ, 65)) continue;

        // Architectural tiering (Stepped setback buildings)
        const towerGroup = new THREE.Group();
        const baseGeo = new THREE.BoxGeometry(w, h * 0.7, w);
        const baseMesh = new THREE.Mesh(baseGeo, buildingMat);
        baseMesh.position.y = h * 0.35;

        const topGeo = new THREE.BoxGeometry(w * 0.7, h * 0.3, w * 0.7);
        const topMesh = new THREE.Mesh(topGeo, accentBuildingMat);
        topMesh.position.y = h * 0.7 + h * 0.15;

        // Rooftop Spire Antenna
        const spireGeo = new THREE.CylinderGeometry(0.3, 0.8, 30, 8);
        const spireMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 });
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.y = h + 15;

        // Reactive Facade Neon Billboard Signage
        if (placedBuildings % 2 === 0) {
          const neonColorHex = placedBuildings % 4 === 0 ? 0x00f0ff : 0xff007f;
          const neonColor = new THREE.Color(neonColorHex);
          const facadeNeonMat = new THREE.MeshStandardMaterial({
            color: neonColor,
            emissive: neonColor,
            emissiveIntensity: 2.2,
          });

          const signGeo = new THREE.BoxGeometry(w * 0.8, 5, 1.2);
          const signMesh = new THREE.Mesh(signGeo, facadeNeonMat);
          signMesh.position.set(0, h * 0.45, w * 0.51);

          const signLight = new THREE.PointLight(neonColor, 3.0, 55);
          signLight.position.set(0, h * 0.45, w * 0.6);

          towerGroup.add(signMesh, signLight);

          const worldPos = new THREE.Vector3(posX, -40 + h * 0.45, posZ + w * 0.6);

          this.reactiveCityLights.push({
            position: worldPos,
            meshMat: facadeNeonMat,
            pointLight: signLight,
            baseEmissiveIntensity: 2.2,
            baseLightIntensity: 3.0,
            baseColor: neonColor,
            overdriveColor: new THREE.Color(0xffffff),
            currentEmissiveIntensity: 2.2,
            currentLightIntensity: 3.0,
          });
        }

        towerGroup.add(baseMesh, topMesh, spire);
        towerGroup.position.set(posX, -40, posZ);

        this.scene.add(towerGroup);
        buildingPositions.push(towerGroup.position.clone().add(new THREE.Vector3(0, h * 0.5, 0)));
        placedBuildings++;
      }

      // Skybridges connecting adjacent skyscrapers
      const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.1 });
      for (let i = 0; i < 20; i++) {
        const p1 = buildingPositions[i % buildingPositions.length];
        const p2 = buildingPositions[(i + 5) % buildingPositions.length];

        if (p1.distanceTo(p2) < 250) {
          const mid = p1.clone().add(p2).multiplyScalar(0.5);
          const bridgeLen = p1.distanceTo(p2);
          const bridgeGeo = new THREE.CylinderGeometry(1.2, 1.2, bridgeLen, 12);
          const bridge = new THREE.Mesh(bridgeGeo, bridgeMat);
          bridge.position.copy(mid);
          bridge.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
          this.scene.add(bridge);
        }
      }

      // Rotating Sky Neon Hologram Rings
      for (let i = 0; i < 8; i++) {
        const ringGeo = new THREE.TorusGeometry(85, 2.5, 16, 64);
        const ringMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x00f0ff : 0xff007f,
          emissive: i % 2 === 0 ? 0x00f0ff : 0xff007f,
          emissiveIntensity: 1.8,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set((i - 4) * 220, 160 + Math.random() * 80, i * 180);
        ring.rotation.x = Math.PI / 4;
        this.scene.add(ring);
        this.rotateables.push(ring);
      }
    } else if (this.trackId === "orion_ring") {
      // Orbital Habitat Megastructure Ring in Background
      const megaRingGeo = new THREE.TorusGeometry(850, 12, 16, 128);
      const megaRingMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0xa855f7,
        emissiveIntensity: 0.8,
        metalness: 0.9,
      });
      const megaRing = new THREE.Mesh(megaRingGeo, megaRingMat);
      megaRing.position.set(0, -100, 200);
      megaRing.rotation.x = Math.PI / 3;
      this.scene.add(megaRing);
      this.rotateables.push(megaRing);

      // Deep Space Nebula Glow Behind Planet
      const nebulaGeo = new THREE.SphereGeometry(1500, 32, 32);
      const nebulaMat = new THREE.MeshBasicMaterial({ 
        color: 0xa855f7, 
        transparent: true, 
        opacity: 0.08,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending
      });
      const nebula = new THREE.Mesh(nebulaGeo, nebulaMat);
      nebula.position.set(650, -380, -900);
      this.scene.add(nebula);

      // Detailed Planet Below with Planetary Ring System & Atmosphere Halo
      const planetGeo = new THREE.SphereGeometry(280, 48, 48);
      const planetMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6, metalness: 0.2 });
      const planet = new THREE.Mesh(planetGeo, planetMat);
      planet.position.set(650, -380, -900);

      // Planetary Ring Disk
      const planRingGeo = new THREE.RingGeometry(340, 520, 64);
      const planRingMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
      const planRing = new THREE.Mesh(planRingGeo, planRingMat);
      planRing.rotation.x = Math.PI / 2.5;
      planet.add(planRing);

            this.scene.add(planet);

      // Starfield Background
      const starGeo = new THREE.BufferGeometry();
      const starCount = 5000;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        starPos[i*3] = (Math.random() - 0.5) * 4000;
        starPos[i*3+1] = (Math.random() - 0.5) * 4000;
        starPos[i*3+2] = (Math.random() - 0.5) * 4000;
      }
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, transparent: true, opacity: 0.8 });
      const starField = new THREE.Points(starGeo, starMat);
      this.scene.add(starField);
    } else {
      // Magma Canyon: Stratified rock cliffs + glowing lava lake with floating ember particles
      const lavaTex = TextureGenerator.getLavaTexture();
      const lavaGeo = new THREE.PlaneGeometry(3500, 3500);
      const lavaMat = new THREE.MeshStandardMaterial({
        map: lavaTex,
        emissiveMap: lavaTex,
        emissive: 0xff3300,
        emissiveIntensity: 1.8,
        roughness: 0.6,
      });
      const lava = new THREE.Mesh(lavaGeo, lavaMat);
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = -90;
      this.scene.add(lava);

      // Faceted basalt rock spires
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
      const magmaVeinMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 2.0 });

      let placedRocks = 0;
      let rockAttempts = 0;

      while (placedRocks < 60 && rockAttempts < 500) {
        rockAttempts++;
        const radius = 28 + Math.random() * 35;
        const angle = Math.random() * Math.PI * 2;
        const dist = 120 + Math.random() * 750;
        const posX = Math.cos(angle) * dist;
        const posZ = Math.sin(angle) * dist;

        // Ensure rock spire is at least 60 units away from track centerline
        if (this.isNearTrack(posX, posZ, 60)) continue;

        const geo = new THREE.ConeGeometry(radius, 140 + Math.random() * 200, 7);
        const mesh = new THREE.Mesh(geo, rockMat);
        mesh.position.set(posX, 0, posZ);
        this.scene.add(mesh);

        // Magma veins running up rock face
        if (placedRocks % 3 === 0) {
          const veinGeo = new THREE.CylinderGeometry(0.4, 1.2, 90, 8);
          const vein = new THREE.Mesh(veinGeo, magmaVeinMat);
          vein.position.set(posX, 30, posZ);
          this.scene.add(vein);
        }
        placedRocks++;
      }
    }
  }

  private buildPlayerHovercraft() {
    this.playerMesh = this.createCraft3DMesh(this.hovercraftId);
    this.scene.add(this.playerMesh);

    // Ground light projection
    const craftConfig = HOVERCRAFTS.find((c) => c.id === this.hovercraftId) || HOVERCRAFTS[0];
    this.playerLight = new THREE.PointLight(new THREE.Color(craftConfig.glowHex), 8, 40);
    this.playerLight.position.set(0, -0.5, 0);
    // Player PointLight shadow can cause performance issues if not handled, but we are doing AAA
    this.playerLight.castShadow = true;
    this.playerLight.shadow.bias = -0.001;
    this.playerLight.shadow.mapSize.width = 512;
    this.playerLight.shadow.mapSize.height = 512;
    this.playerMesh.add(this.playerLight);

    // Initial position on start grid
    this.updateHovercraftTransform(this.playerMesh, 0, 0, 0, 0);
  }

  private buildAIRacers() {
    const aiNames = ["Anakin_Pod", "Feisar_AG", "Spock_Prime", "Vega_Phantom", "Kessel_Run"];
    const aiCrafts = ["solaris_pod", "icarus_apex", "enterprise_warp", "cyber_phantom", "icarus_apex"];

    for (let i = 0; i < 5; i++) {
      const cId = aiCrafts[i % aiCrafts.length];
      const mesh = this.createCraft3DMesh(cId);
      this.scene.add(mesh);

      // Stagger start grid offsets behind player
      const startProg = 1.0 - (i + 1) * 0.012;
      const latOffset = (i % 2 === 0 ? 1 : -1) * (4 + i * 2);

      this.aiRacers.push({
        id: `ai_${i}`,
        name: aiNames[i],
        hovercraftId: cId,
        mesh,
        progress: startProg,
        lateralOffset: latOffset,
        speed: 0,
        targetSpeed: this.maxBaseSpeed * (0.85 + Math.random() * 0.12),
        lap: 1,
        bestLapTime: null,
      });

      this.updateHovercraftTransform(mesh, startProg, latOffset, 0, 0);
    }
  }

  public createCraft3DMesh(hovercraftId: string): THREE.Group {
    const group = new THREE.Group();
    const craftConfig = HOVERCRAFTS.find((c) => c.id === hovercraftId) || HOVERCRAFTS[0];
    const mainColor = new THREE.Color(craftConfig.colorHex);
    const accentColor = new THREE.Color(craftConfig.accentHex);
    const glowColor = new THREE.Color(craftConfig.glowHex);

    const hullTex = TextureGenerator.getHullPanelTexture(craftConfig.colorHex, craftConfig.accentHex);
    const hullBumpTex = TextureGenerator.getHullBumpMap();
    hullBumpTex.wrapS = THREE.RepeatWrapping;
    hullBumpTex.wrapT = THREE.RepeatWrapping;
    hullBumpTex.repeat.set(2, 2);

    const carbonTex = TextureGenerator.getCarbonFiberTexture();

    const bodyMat = new THREE.MeshStandardMaterial({
      map: hullTex,
      bumpMap: hullBumpTex,
      bumpScale: 0.12,
      metalness: 0.95,
      roughness: 0.1,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      map: carbonTex,
      color: accentColor,
      metalness: 0.7,
      roughness: 0.3,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.95,
      roughness: 0.15,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.55,
      roughness: 0.05,
      metalness: 0.1,
      transmission: 0.85,
      ior: 1.5,
    });
    const hudMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.8,
      wireframe: true,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 2.2,
    });

    const fanRotators: THREE.Mesh[] = [];

    // Common Interior Pilot Cockpit Module for hyper-realism
    const cockpitGroup = new THREE.Group();
    const seatGeo = new THREE.BoxGeometry(0.7, 0.9, 0.7);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const seat = new THREE.Mesh(seatGeo, seatMat);
    seat.position.set(0, 0.2, -0.3);

    const pilotHeadGeo = new THREE.SphereGeometry(0.28, 16, 16);
    const pilotVisorMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.95, roughness: 0.05 });
    const pilotHead = new THREE.Mesh(pilotHeadGeo, pilotVisorMat);
    pilotHead.position.set(0, 0.75, -0.3);

    const hudScreenGeo = new THREE.PlaneGeometry(0.5, 0.3);
    const hudScreen = new THREE.Mesh(hudScreenGeo, hudMat);
    hudScreen.position.set(0, 0.55, 0.15);
    hudScreen.rotation.x = -Math.PI / 6;

    cockpitGroup.add(seat, pilotHead, hudScreen);

    if (hovercraftId === "solaris_pod") {
      // Solaris Pod-X: Podracer twin turbines + trailing cockpit pod
      const engGeo = new THREE.CylinderGeometry(1.3, 1.5, 6.5, 32);
      const cowlGeo = new THREE.CylinderGeometry(1.5, 1.3, 1.2, 32);

      // Left Engine
      const engLeft = new THREE.Mesh(engGeo, bodyMat);
      engLeft.rotation.x = Math.PI / 2;
      engLeft.position.set(-3.8, 0, 2);

      const cowlLeft = new THREE.Mesh(cowlGeo, accentMat);
      cowlLeft.rotation.x = Math.PI / 2;
      cowlLeft.position.set(-3.8, 0, 5.2);

      // Spinning 8-blade intake fan inside left engine
      const fanGroupLeft = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const fanBlade = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.3), darkMetalMat);
        fanBlade.rotation.z = (b * Math.PI) / 4;
        fanGroupLeft.add(fanBlade);
      }
      fanGroupLeft.position.set(-3.8, 0, 5.2);
      fanRotators.push(fanGroupLeft as any);

      // Right Engine
      const engRight = new THREE.Mesh(engGeo, bodyMat);
      engRight.rotation.x = Math.PI / 2;
      engRight.position.set(3.8, 0, 2);

      const cowlRight = new THREE.Mesh(cowlGeo, accentMat);
      cowlRight.rotation.x = Math.PI / 2;
      cowlRight.position.set(3.8, 0, 5.2);

      const fanGroupRight = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const fanBlade = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.3), darkMetalMat);
        fanBlade.rotation.z = (b * Math.PI) / 4;
        fanGroupRight.add(fanBlade);
      }
      fanGroupRight.position.set(3.8, 0, 5.2);
      fanRotators.push(fanGroupRight as any);

      // Front Glowing Magnetic Ring Emitting Needles
      const ringGeo = new THREE.TorusGeometry(1.4, 0.15, 16, 32);
      const ringLeft = new THREE.Mesh(ringGeo, glowMat);
      ringLeft.position.set(-3.8, 0, 5.8);

      const ringRight = new THREE.Mesh(ringGeo, glowMat);
      ringRight.position.set(3.8, 0, 5.8);

      // Rear Plasma Thrust Vectoring Nozzles
      const nozGeo = new THREE.CylinderGeometry(1.1, 1.3, 1.6, 24);
      const nozLeft = new THREE.Mesh(nozGeo, darkMetalMat);
      nozLeft.rotation.x = Math.PI / 2;
      nozLeft.position.set(-3.8, 0, -1.5);

      const nozRight = new THREE.Mesh(nozGeo, darkMetalMat);
      nozRight.rotation.x = Math.PI / 2;
      nozRight.position.set(3.8, 0, -1.5);

      // Plasma Flame Cones
      const flameGeo = new THREE.ConeGeometry(1.0, 3.8, 20);
      const flameLeft = new THREE.Mesh(flameGeo, glowMat);
      flameLeft.rotation.x = -Math.PI / 2;
      flameLeft.position.set(-3.8, 0, -3.4);

      const flameRight = new THREE.Mesh(flameGeo, glowMat);
      flameRight.rotation.x = -Math.PI / 2;
      flameRight.position.set(3.8, 0, -3.4);

      // Energy Coupler Lightning Beam between engines
      const beamGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-3.8, 0, 4.5),
        new THREE.Vector3(-1.8, 0.4, 4.8),
        new THREE.Vector3(0, 0.8, 4.5),
        new THREE.Vector3(1.8, 0.4, 4.8),
        new THREE.Vector3(3.8, 0, 4.5),
      ]);
      const beamMat = new THREE.LineBasicMaterial({ color: 0xffea00, linewidth: 6 });
      const beamLine = new THREE.Line(beamGeo, beamMat);

      // Braided Cables connecting engines to cockpit pod
      const cableGeoLeft = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-3.8, 0, 0),
        new THREE.Vector3(-1.8, 0.2, -2.5),
        new THREE.Vector3(-0.6, 0.3, -4.5),
      ]);
      const cableGeoRight = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(3.8, 0, 0),
        new THREE.Vector3(1.8, 0.2, -2.5),
        new THREE.Vector3(0.6, 0.3, -4.5),
      ]);
      const cableMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 3 });
      const cableLeft = new THREE.Line(cableGeoLeft, cableMat);
      const cableRight = new THREE.Line(cableGeoRight, cableMat);

      // Trailing Cockpit Pod
      const podGeo = new THREE.ConeGeometry(1.3, 4.8, 24);
      const podMesh = new THREE.Mesh(podGeo, accentMat);
      podMesh.rotation.x = -Math.PI / 2;
      podMesh.position.set(0, 0.3, -5.2);

      const podCockpit = cockpitGroup.clone();
      podCockpit.position.set(0, 0.1, -5.2);

      // Glass Canopy on Pod
      const podCanopyGeo = new THREE.SphereGeometry(0.85, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2);
      const podCanopy = new THREE.Mesh(podCanopyGeo, glassMat);
      podCanopy.position.set(0, 0.55, -5.5);
      podCanopy.rotation.x = Math.PI / 6;

      // Tail Stabilizers
      const tailFinGeo = new THREE.BoxGeometry(3.0, 0.15, 1.4);
      const tailFin = new THREE.Mesh(tailFinGeo, bodyMat);
      tailFin.position.set(0, 0.3, -6.8);

      group.add(
        engLeft, cowlLeft, fanGroupLeft, ringLeft, nozLeft, flameLeft,
        engRight, cowlRight, fanGroupRight, ringRight, nozRight, flameRight,
        beamLine, cableLeft, cableRight, podMesh, podCockpit, podCanopy, tailFin
      );
    } else if (hovercraftId === "enterprise_warp") {
      // Star Trek style saucer + dual warp nacelles + deflector dish
      // Primary Saucer Section with concentric hull plates
      const saucerGeo = new THREE.CylinderGeometry(2.9, 2.7, 0.55, 36);
      const saucer = new THREE.Mesh(saucerGeo, bodyMat);
      saucer.position.set(0, 0.1, 1.2);

      // Phaser array perimeter ring on saucer
      const phaserRingGeo = new THREE.TorusGeometry(2.6, 0.08, 12, 36);
      const phaserRing = new THREE.Mesh(phaserRingGeo, darkMetalMat);
      phaserRing.rotation.x = Math.PI / 2;
      phaserRing.position.set(0, 0.38, 1.2);

      // Top Bridge Dome & Glass Observation Skylight
      const bridgeGeo = new THREE.SphereGeometry(0.75, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const bridge = new THREE.Mesh(bridgeGeo, accentMat);
      bridge.position.set(0, 0.38, 1.2);

      const glassDomeGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.15, 24);
      const glassDome = new THREE.Mesh(glassDomeGeo, glassMat);
      glassDome.position.set(0, 0.45, 1.2);

      const bridgeCockpit = cockpitGroup.clone();
      bridgeCockpit.position.set(0, 0.2, 1.2);

      // Bottom Navigational Deflector Dish
      const deflectorGeo = new THREE.SphereGeometry(0.85, 20, 20);
      const deflectorMat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 2.2,
      });
      const deflector = new THREE.Mesh(deflectorGeo, deflectorMat);
      deflector.position.set(0, -0.25, 2.8);
      deflector.scale.set(1, 0.4, 0.6);

      // Swept Nacelle Pylon Wings
      const pylonGeo = new THREE.BoxGeometry(5.0, 0.22, 1.4);
      const pylon = new THREE.Mesh(pylonGeo, accentMat);
      pylon.position.set(0, 0.2, -1.2);
      pylon.rotation.x = -Math.PI / 12;

      // Warp Nacelles
      const nacGeo = new THREE.CylinderGeometry(0.68, 0.68, 5.8, 24);
      const nacLeft = new THREE.Mesh(nacGeo, darkMetalMat);
      nacLeft.rotation.x = Math.PI / 2;
      nacLeft.position.set(-2.6, 0.7, -2.2);

      const nacRight = new THREE.Mesh(nacGeo, darkMetalMat);
      nacRight.rotation.x = Math.PI / 2;
      nacRight.position.set(2.6, 0.7, -2.2);

      // Bussard Ramjets (Front Glowing Red Caps)
      const bussardGeo = new THREE.SphereGeometry(0.69, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2);
      const bussardMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 2.5,
      });
      const bussardLeft = new THREE.Mesh(bussardGeo, bussardMat);
      bussardLeft.rotation.x = -Math.PI / 2;
      bussardLeft.position.set(-2.6, 0.7, 0.65);

      const bussardRight = new THREE.Mesh(bussardGeo, bussardMat);
      bussardRight.rotation.x = -Math.PI / 2;
      bussardRight.position.set(2.6, 0.7, 0.65);

      // Translucent Blue Warp Plasma Coils
      const coilGeo = new THREE.BoxGeometry(0.28, 0.32, 4.4);
      const coilMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 2.2,
      });
      const coilLeft = new THREE.Mesh(coilGeo, coilMat);
      coilLeft.position.set(-2.6, 1.02, -2.2);

      const coilRight = new THREE.Mesh(coilGeo, coilMat);
      coilRight.position.set(2.6, 1.02, -2.2);

      // Impulse Thruster Cones
      const impulseGeo = new THREE.ConeGeometry(0.55, 2.8, 20);
      const impulseLeft = new THREE.Mesh(impulseGeo, glowMat);
      impulseLeft.rotation.x = -Math.PI / 2;
      impulseLeft.position.set(-2.6, 0.7, -5.3);

      const impulseRight = new THREE.Mesh(impulseGeo, glowMat);
      impulseRight.rotation.x = -Math.PI / 2;
      impulseRight.position.set(2.6, 0.7, -5.3);

      group.add(
        saucer, phaserRing, bridge, glassDome, bridgeCockpit, deflector, pylon,
        nacLeft, nacRight, bussardLeft, bussardRight, coilLeft, coilRight,
        impulseLeft, impulseRight
      );
    } else if (hovercraftId === "cyber_phantom") {
      // Cyber Phantom: Stealth angular faceted hypercraft
      const bodyGeo = new THREE.ConeGeometry(2.4, 7.8, 4);
      const bodyMesh = new THREE.Mesh(bodyGeo, darkMetalMat);
      bodyMesh.rotation.x = Math.PI / 2;
      bodyMesh.rotation.y = Math.PI / 4;
      bodyMesh.position.set(0, 0.2, 0);

      // Stealth Wing Structure
      const wingGeo = new THREE.BoxGeometry(6.0, 0.16, 3.0);
      const wingMesh = new THREE.Mesh(wingGeo, bodyMat);
      wingMesh.position.set(0, 0.1, -1.2);

      // Wingtip Neon Strips
      const stripGeo = new THREE.BoxGeometry(0.16, 0.22, 3.2);
      const stripLeft = new THREE.Mesh(stripGeo, glowMat);
      stripLeft.position.set(-3.0, 0.1, -1.2);

      const stripRight = new THREE.Mesh(stripGeo, glowMat);
      stripRight.position.set(3.0, 0.1, -1.2);

      // Tinted Inset Glass Canopy & Cockpit HUD
      const canopyGeo = new THREE.ConeGeometry(1.15, 4.0, 4);
      const canopy = new THREE.Mesh(canopyGeo, glassMat);
      canopy.rotation.x = Math.PI / 2;
      canopy.rotation.y = Math.PI / 4;
      canopy.position.set(0, 0.52, 0.8);

      const stealthCockpit = cockpitGroup.clone();
      stealthCockpit.position.set(0, 0.2, 0.5);

      // V-Tail Twin Stabilizers
      const vTailGeo = new THREE.BoxGeometry(0.14, 1.9, 1.9);
      const vTailLeft = new THREE.Mesh(vTailGeo, accentMat);
      vTailLeft.rotation.z = -Math.PI / 6;
      vTailLeft.position.set(-1.3, 1.05, -3.2);

      const vTailRight = new THREE.Mesh(vTailGeo, accentMat);
      vTailRight.rotation.z = Math.PI / 6;
      vTailRight.position.set(1.3, 1.05, -3.2);

      // Quad Vectoring Thrust Nozzles with Articulated Heat Shields
      for (let i = 0; i < 4; i++) {
        const nozGeo = new THREE.BoxGeometry(0.65, 0.65, 1.3);
        const noz = new THREE.Mesh(nozGeo, darkMetalMat);
        const ox = (i % 2 === 0 ? -1 : 1) * 0.72;
        const oy = i < 2 ? 0.52 : 0.02;
        noz.position.set(ox, oy, -3.8);

        const flameGeo = new THREE.ConeGeometry(0.38, 2.8, 16);
        const flame = new THREE.Mesh(flameGeo, glowMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(ox, oy, -5.1);

        group.add(noz, flame);
      }

      group.add(bodyMesh, wingMesh, stripLeft, stripRight, canopy, stealthCockpit, vTailLeft, vTailRight);
    } else {
      // Icarus AG-9: Classic WipEout dart racer with dual prongs
      // Nose Chassis with prongs
      const noseGeo = new THREE.ConeGeometry(1.65, 7.5, 20);
      const nose = new THREE.Mesh(noseGeo, bodyMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.2, 0.5);

      // Dual Forward Sensor/Cannon Prongs with cooling coils
      const prongGeo = new THREE.CylinderGeometry(0.16, 0.26, 3.5, 16);
      const prongLeft = new THREE.Mesh(prongGeo, darkMetalMat);
      prongLeft.rotation.x = Math.PI / 2;
      prongLeft.position.set(-0.92, 0.2, 3.4);

      const prongRight = new THREE.Mesh(prongGeo, darkMetalMat);
      prongRight.rotation.x = Math.PI / 2;
      prongRight.position.set(0.92, 0.2, 3.4);

      // Aerodynamic Glass Canopy & Cockpit Interior
      const canopyGeo = new THREE.SphereGeometry(0.95, 20, 20);
      const canopy = new THREE.Mesh(canopyGeo, glassMat);
      canopy.scale.set(0.8, 0.6, 2.0);
      canopy.position.set(0, 0.62, -0.2);

      const icarusCockpit = cockpitGroup.clone();
      icarusCockpit.position.set(0, 0.25, -0.2);

      // Delta Wings with Articulated Air Brakes
      const wingGeo = new THREE.BoxGeometry(6.4, 0.2, 2.8);
      const wings = new THREE.Mesh(wingGeo, accentMat);
      wings.position.set(0, 0.2, -1.5);

      // Wingtip Vertical Winglets
      const wingletGeo = new THREE.BoxGeometry(0.16, 1.3, 1.8);
      const wingletLeft = new THREE.Mesh(wingletGeo, bodyMat);
      wingletLeft.position.set(-3.2, 0.75, -1.5);

      const wingletRight = new THREE.Mesh(wingletGeo, bodyMat);
      wingletRight.position.set(3.2, 0.75, -1.5);

      // Neon Accent Trim along Chassis
      const trimGeo = new THREE.BoxGeometry(0.12, 0.12, 4.8);
      const trimLeft = new THREE.Mesh(trimGeo, glowMat);
      trimLeft.position.set(-0.95, 0.38, -0.5);

      const trimRight = new THREE.Mesh(trimGeo, glowMat);
      trimRight.position.set(0.95, 0.38, -0.5);

      // Main Central Thruster + Dual Side Exhausts
      const mainThrusterGeo = new THREE.CylinderGeometry(0.85, 1.05, 2.0, 20);
      const mainThruster = new THREE.Mesh(mainThrusterGeo, darkMetalMat);
      mainThruster.rotation.x = Math.PI / 2;
      mainThruster.position.set(0, 0.2, -3.9);

      const flameGeo = new THREE.ConeGeometry(0.85, 4.0, 20);
      const flame = new THREE.Mesh(flameGeo, glowMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(0, 0.2, -6.0);

      group.add(
        nose, prongLeft, prongRight, canopy, icarusCockpit, wings, wingletLeft, wingletRight,
        trimLeft, trimRight, mainThruster, flame
      );
    }

    // Ventral Anti-Gravity Levitation Field Pads on all crafts
    const repulsorGeo = new THREE.CylinderGeometry(0.6, 0.7, 0.2, 20);
    const repulsorRingGeo = new THREE.TorusGeometry(0.65, 0.08, 12, 24);

    const padOffsets = [
      [-1.3, -0.25, 1.2],
      [1.3, -0.25, 1.2],
      [-1.5, -0.25, -2.0],
      [1.5, -0.25, -2.0],
    ];

    for (const [px, py, pz] of padOffsets) {
      const pad = new THREE.Mesh(repulsorGeo, darkMetalMat);
      pad.position.set(px, py, pz);

      const ring = new THREE.Mesh(repulsorRingGeo, glowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, py - 0.08, pz);

      group.add(pad, ring);
    }

    group.userData.fanRotators = fanRotators;

    return group;
  }

  private setupListeners() {
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.resume();
      if (e.code === "KeyW" || e.code === "ArrowUp") this.keys.up = true;
      if (e.code === "KeyS" || e.code === "ArrowDown") this.keys.down = true;
      if (e.code === "KeyA" || e.code === "ArrowLeft") this.keys.left = true;
      if (e.code === "KeyD" || e.code === "ArrowRight") this.keys.right = true;
      if (e.code === "Space") {
        this.keys.boost = true;
        this.triggerTurboBoost();
      }
      if (e.code === "ShiftLeft" || e.code === "KeyE") {
        this.keys.weapon = true;
        this.useWeapon();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyW" || e.code === "ArrowUp") this.keys.up = false;
      if (e.code === "KeyS" || e.code === "ArrowDown") this.keys.down = false;
      if (e.code === "KeyA" || e.code === "ArrowLeft") this.keys.left = false;
      if (e.code === "KeyD" || e.code === "ArrowRight") this.keys.right = false;
      if (e.code === "Space") this.keys.boost = false;
      if (e.code === "ShiftLeft" || e.code === "KeyE") this.keys.weapon = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
  }

  public setTouchControls(input: { up: boolean; down: boolean; left: boolean; right: boolean; boost: boolean; weapon: boolean }) {
    soundEngine.resume();
    this.keys = { ...input };
    if (input.boost) this.triggerTurboBoost();
    if (input.weapon) this.useWeapon();
  }

  public startRace() {
    soundEngine.init();
    soundEngine.resume();
    soundEngine.startSynthMusic();

    this.playerProgress = 0;
    this.playerSpeed = 0;
    this.playerShield = 100;
    this.playerLap = 1;
    this.lapTimes = [];
    this.isRaceFinished = false;

    // Countdown 3, 2, 1, GO!
    this.countdownState = "3";
    soundEngine.playCountdownBeep(false);
    this.callbacks.onNotification("3", "#00f0ff");

    setTimeout(() => {
      this.countdownState = "2";
      soundEngine.playCountdownBeep(false);
      this.callbacks.onNotification("2", "#00f0ff");
    }, 1000);

    setTimeout(() => {
      this.countdownState = "1";
      soundEngine.playCountdownBeep(false);
      this.callbacks.onNotification("1", "#00f0ff");
    }, 2000);

    setTimeout(() => {
      this.countdownState = "GO!";
      soundEngine.playCountdownBeep(true);
      this.callbacks.onNotification("GO! BOOST ACCELERATION!", "#10b981");
      this.isRaceActive = true;
      this.raceStartTime = performance.now();
      this.currentLapStartTime = performance.now();
    }, 3000);
  }

  private triggerTurboBoost() {
    if (!this.isRaceActive || this.isBoosting) return;
    this.isBoosting = true;
    this.boostTimer = 2.5; // seconds
    soundEngine.playBoostSound();
    this.callbacks.onNotification("TURBO OVERCHARGE!", "#ff007f");
  }

  private useWeapon() {
    if (!this.isRaceActive || this.playerWeapon === "none") return;

    if (this.empDisruptedTimer > 0) {
      soundEngine.playScrapeSound();
      this.callbacks.onNotification("⚠️ WEAPONS OFFLINE (EMP DISRUPTED)", "#ef4444");
      return;
    }

    if (this.playerWeapon === "plasma_bolt") {
      soundEngine.playPlasmaLaser();
      this.callbacks.onNotification("PLASMA BOLT FIRED!", "#00f0ff");
      // Hit nearest AI racer ahead
      const aheadAI = this.aiRacers.find((ai) => ai.progress > this.playerProgress && ai.progress - this.playerProgress < 0.1);
      if (aheadAI) {
        aheadAI.speed *= 0.4; // AI slowdown
      }
    } else if (this.playerWeapon === "emp_shield") {
      soundEngine.playShieldRecharge();
      this.playerShield = Math.min(100, this.playerShield + 40);
      this.callbacks.onNotification("SHIELD RECHARGED +40%", "#10b981");
    } else if (this.playerWeapon === "turbo_boost") {
      this.triggerTurboBoost();
    }

    this.playerWeapon = "none";
  }

  private loop = () => {
    this.animFrameId = requestAnimationFrame(this.loop);
    const delta = Math.min(this.clock.getDelta(), 0.1);
    const time = performance.now() * 0.001;

    // Animate pickups & environment rotation
    for (const w of this.weaponPickups) {
      if (w.mesh && w.active) {
        w.mesh.rotation.y = time * 2.5;
        w.mesh.rotation.x = time * 1.2;
        w.mesh.position.y = w.position.y + Math.sin(time * 3.0) * 0.4;
      }
    }

    for (const s of this.shieldPickups) {
      if (s.mesh && s.active) {
        s.mesh.rotation.y = -time * 2.0;
        s.mesh.rotation.z = time * 1.5;
        s.mesh.position.y = s.position.y + Math.cos(time * 2.8) * 0.4;
      }
    }

    for (const obj of this.rotateables) {
      obj.rotation.y += 0.005;
    }

    // Animate turbine fan rotators in hovercrafts
    if (this.playerMesh && this.playerMesh.userData.fanRotators) {
      for (const fan of this.playerMesh.userData.fanRotators) {
        fan.rotation.z += 0.3 + (this.playerSpeed / this.maxBaseSpeed) * 0.6;
      }
    }
    for (const ai of this.aiRacers) {
      if (ai.mesh && ai.mesh.userData.fanRotators) {
        for (const fan of ai.mesh.userData.fanRotators) {
          fan.rotation.z += 0.4;
        }
      }
    }

    if (this.isRaceActive && !this.isRaceFinished) {
      this.updatePhysics(delta);
      this.checkRacerCollisions(delta);
      this.updateAI(delta);
      this.checkPickups();
    }

    this.updateWeather(delta);

    if (this.emberParticleSystem && this.trackId === "magma_canyon") {
      const posAttr = this.emberParticleSystem.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let py = posAttr.getY(i);
        py += delta * 15.0; // float up
        if (py > 500) {
          py = -100;
        }
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;
    }

    this.updateBoostFX(delta);
    this.updateDynamicCityLighting(delta);

    this.updateCamera();
    this.composer.render();
    this.dispatchTelemetry();
  };

  private updatePhysics(delta: number) {
    this.updateHazards(delta);

    // Top speed calculation
    let maxSpeed = this.maxBaseSpeed;
    if (this.isBoosting) {
      maxSpeed *= (this.weatherType === "solar_flare" ? 1.62 : 1.45);
      this.boostTimer -= delta;
      if (this.boostTimer <= 0) this.isBoosting = false;
    }

    if (this.weatherType === "dense_fog") {
      maxSpeed *= 0.94; // Atmospheric resistance in dense neon fog
    }

    // Acceleration & Braking
    if (this.keys.up) {
      this.playerSpeed += this.accelerationRate * delta;
    } else if (this.keys.down) {
      this.playerSpeed -= this.accelerationRate * 1.5 * delta;
    } else {
      // Natural drag
      this.playerSpeed -= 60 * delta;
    }

    // Solar flare electromagnetic engine power oscillation
    if (this.weatherType === "solar_flare" && this.weatherIntensity > 0.2) {
      const flareSurge = Math.sin(performance.now() * 0.009) * 18 * this.weatherIntensity;
      this.playerSpeed += flareSurge * delta;
    }

    this.playerSpeed = Math.max(0, Math.min(this.playerSpeed, maxSpeed));

    // Sound engine motor updates with speed and throttle telemetry
    const throttleRatio = this.keys.up ? 1.0 : (this.keys.down ? -0.5 : 0.0);
    soundEngine.updateEngineSound(this.playerSpeed / this.maxBaseSpeed, throttleRatio, this.isBoosting);

    // Procedural Soundscape: Synth Intensity & Reverb
    let closestAiDistSq = Infinity;
    if (this.playerMesh) {
      for (const ai of this.aiRacers) {
        if (ai.mesh) {
          const distSq = this.playerMesh.position.distanceToSquared(ai.mesh.position);
          if (distSq < closestAiDistSq) closestAiDistSq = distSq;
        }
      }
    }
    let proximityFactor = 0;
    if (closestAiDistSq < 15000) { // approx 122 units
       proximityFactor = Math.max(0, 1.0 - (Math.sqrt(closestAiDistSq) / 122));
    }
    soundEngine.updateMusicAndReverb(this.playerSpeed / this.maxBaseSpeed, proximityFactor);

    // Weather & Hazard Handling Impact Factor
    let slickFactor = 0;
    if (this.weatherType === "neon_rain") slickFactor = 0.65;
    else if (this.weatherType === "dense_fog") slickFactor = 0.35;
    else if (this.weatherType === "thunderstorm") slickFactor = 1.0;
    else if (this.weatherType === "solar_flare") slickFactor = 0.45;
    slickFactor *= this.weatherIntensity;

    if (this.slickTractionTimer > 0) {
      slickFactor = Math.max(slickFactor, 1.8);
    }

    // Steering & Hydroplaning drift
    let steerSpeed = (this.playerSpeed / this.maxBaseSpeed) * this.handlingRate;
    if (this.slickTractionTimer > 0) {
      steerSpeed *= 0.35; // Severe traction loss on oil slicks
    }
    steerSpeed *= 1.0 - 0.16 * Math.min(1.0, slickFactor);

    if (this.keys.left) {
      this.playerLateralOffset -= steerSpeed * 15 * delta;
      this.playerBank = THREE.MathUtils.lerp(this.playerBank, 0.45, delta * 8);
      if (slickFactor > 0.2) this.playerDriftVel = THREE.MathUtils.lerp(this.playerDriftVel, -14.0 * slickFactor, delta * 2.5);
    } else if (this.keys.right) {
      this.playerLateralOffset += steerSpeed * 15 * delta;
      this.playerBank = THREE.MathUtils.lerp(this.playerBank, -0.45, delta * 8);
      if (slickFactor > 0.2) this.playerDriftVel = THREE.MathUtils.lerp(this.playerDriftVel, 14.0 * slickFactor, delta * 2.5);
    } else {
      this.playerBank = THREE.MathUtils.lerp(this.playerBank, 0, delta * 8);
      this.playerDriftVel = THREE.MathUtils.lerp(this.playerDriftVel, 0, delta * 3.5);
    }

    // Apply lateral hydroplane drift & wind gusts in weather
    this.playerLateralOffset += this.playerDriftVel * delta;

    if (this.weatherType === "thunderstorm" && slickFactor > 0.3) {
      const windGust = Math.sin(performance.now() * 0.003) * 6.0 * delta * slickFactor;
      this.playerLateralOffset += windGust;
    }

    // Solar Flare Magnetic Jitter Feedback on steering/bank
    if (this.weatherType === "solar_flare" && this.weatherIntensity > 0.2) {
      const magJitter = (Math.sin(performance.now() * 0.018) + Math.cos(performance.now() * 0.035)) * 2.4 * delta * this.weatherIntensity;
      this.playerLateralOffset += magJitter;
      this.playerBank += Math.sin(performance.now() * 0.012) * 0.04 * this.weatherIntensity;
    }

    // Check Track Boundaries (Scraping walls)
    const maxHalfWidth = this.trackWidth / 2 - 2;
    if (Math.abs(this.playerLateralOffset) > maxHalfWidth) {
      this.playerLateralOffset = Math.sign(this.playerLateralOffset) * maxHalfWidth;
      this.playerSpeed *= 0.88;
      this.playerShield = Math.max(0, this.playerShield - 18 * delta);
      this.scrapedWall = true;
      soundEngine.playScrapeSound();

      if (this.playerShield <= 0) {
        this.callbacks.onNotification("CRITICAL SHIELD BREACH!", "#ef4444");
        this.playerSpeed *= 0.5;
        this.playerShield = 20;
      }
    } else {
      this.scrapedWall = false;
    }

    // Convert player speed to curve progress Delta
    const curveLength = this.trackCurve.getLength();
    const progressDelta = (this.playerSpeed * 0.28 * delta) / curveLength;
    this.playerProgress += progressDelta;

    // Lap progress tracking
    const currentLap = Math.floor(this.playerProgress) + 1;
    if (currentLap > this.playerLap && this.playerLap <= this.totalLaps) {
      const now = performance.now();
      const lapDuration = (now - this.currentLapStartTime) / 1000;
      this.lapTimes.push(lapDuration);

      if (!this.bestLapTime || lapDuration < this.bestLapTime) {
        this.bestLapTime = lapDuration;
      }

      this.callbacks.onLapComplete(this.playerLap, lapDuration);
      this.callbacks.onNotification(`LAP ${this.playerLap} COMPLETE: ${lapDuration.toFixed(2)}s`, "#00f0ff");

      this.playerLap = currentLap;
      this.currentLapStartTime = now;

      if (this.playerLap > this.totalLaps) {
        this.finishRace();
      }
    }

    // Hover float animation
    const floatOffset = Math.sin(performance.now() * 0.005) * 0.3;

    // Update Player Mesh Position
    this.updateHovercraftTransform(
      this.playerMesh,
      this.playerProgress % 1.0,
      this.playerLateralOffset,
      this.playerBank,
      floatOffset
    );
  }

  private updateAI(delta: number) {
    const maxHalfWidth = this.trackWidth / 2 - 2;

    for (const ai of this.aiRacers) {
      // Rubberbanding speed adjustment
      const distanceToPlayer = ai.progress - this.playerProgress;
      if (distanceToPlayer < -0.1) {
        ai.speed += 80 * delta; // Speed up if far behind
      } else if (distanceToPlayer > 0.1) {
        ai.speed -= 50 * delta; // Slow down slightly if far ahead
      } else {
        ai.speed = THREE.MathUtils.lerp(ai.speed, ai.targetSpeed, delta);
      }

      const curveLength = this.trackCurve.getLength();
      ai.progress += (ai.speed * 0.28 * delta) / curveLength;
      ai.lap = Math.floor(ai.progress) + 1;

      // Clamp AI lateral offset within track boundaries
      ai.lateralOffset = THREE.MathUtils.clamp(ai.lateralOffset, -maxHalfWidth + 2, maxHalfWidth - 2);

      // Slight sine wave weaving with matching subtle bank
      const weaveFreq = performance.now() * 0.002 + parseFloat(ai.id.split("_")[1]);
      const weave = Math.sin(weaveFreq) * 3.5;
      const aiBank = Math.cos(weaveFreq) * 0.12;

      this.updateHovercraftTransform(
        ai.mesh,
        ai.progress % 1.0,
        ai.lateralOffset + weave,
        aiBank,
        Math.sin(performance.now() * 0.004) * 0.2
      );
    }
  }

  private checkPickups() {
    const playerNormProg = this.playerProgress % 1.0;

    // Check speed boost pads
    for (const pad of this.speedPads) {
      if (Math.abs(playerNormProg - pad.progress) < 0.015 && Math.abs(this.playerLateralOffset) < 5) {
        this.triggerTurboBoost();
      }
    }

    // Check weapon pickups
    for (const w of this.weaponPickups) {
      if (w.active && Math.abs(playerNormProg - w.progress) < 0.015 && Math.abs(this.playerLateralOffset - 5) < 4) {
        w.active = false;
        w.mesh.visible = false;
        w.respawnTimer = 10; // 10 seconds respawn

        const weapons: WeaponType[] = ["plasma_bolt", "emp_shield", "turbo_boost"];
        this.playerWeapon = weapons[Math.floor(Math.random() * weapons.length)];
        soundEngine.playShieldRecharge();
        this.callbacks.onNotification(`PICKUP ACQUIRED: ${this.playerWeapon.toUpperCase()}`, "#f59e0b");
      } else if (!w.active) {
        w.respawnTimer -= 0.016;
        if (w.respawnTimer <= 0) {
          w.active = true;
          w.mesh.visible = true;
        }
      }
    }

    // Check shield pickups
    for (const s of this.shieldPickups) {
      if (s.active && Math.abs(playerNormProg - s.progress) < 0.015 && Math.abs(this.playerLateralOffset + 5) < 4) {
        s.active = false;
        s.mesh.visible = false;
        s.respawnTimer = 10;

        this.playerShield = Math.min(100, this.playerShield + 35);
        soundEngine.playShieldRecharge();
        this.callbacks.onNotification("REPAIR CELL +35% SHIELD", "#10b981");
      } else if (!s.active) {
        s.respawnTimer -= 0.016;
        if (s.respawnTimer <= 0) {
          s.active = true;
          s.mesh.visible = true;
        }
      }
    }
  }

  private checkRacerCollisions(delta: number) {
    if (!this.playerMesh) return;

    const playerPos = this.playerMesh.position;
    const collisionDist = 5.2; // Vehicle collision radius threshold
    const sqCollisionDist = collisionDist * collisionDist;

    // 1. Player vs AI Racers
    for (const ai of this.aiRacers) {
      if (!ai.mesh) continue;
      const aiPos = ai.mesh.position;
      const distSq = playerPos.distanceToSquared(aiPos);

      if (distSq < sqCollisionDist && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const overlap = collisionDist - dist;

        // Compute local track side vector
        const normProg = this.playerProgress % 1.0;
        const { tangent, normal, side } = this.getTrackFrame(normProg);

        // Vector from AI to Player
        const collisionDir = playerPos.clone().sub(aiPos).normalize();
        let pushLateral = collisionDir.dot(side);

        // Ensure a minimum bump sideways if directly head-on/behind
        if (Math.abs(pushLateral) < 0.2) {
          pushLateral = this.playerLateralOffset > ai.lateralOffset ? 1.0 : -1.0;
        }

        const pushAmount = Math.max(1.0, overlap) * 16.0 * delta;
        this.playerLateralOffset += pushLateral * pushAmount;
        ai.lateralOffset -= pushLateral * pushAmount;

        // Speed drop & momentum transfer
        this.playerSpeed *= 0.92;
        ai.speed *= 0.92;

        // Shield damage & Sound effect
        this.playerShield = Math.max(0, this.playerShield - 6.0 * delta);
        soundEngine.playScrapeSound();

        // Spark / Impact notification
        if (Math.random() < 0.15) {
          this.callbacks.onNotification("RACER COLLISION!", "#ef4444");
        }
      }
    }

    // 2. AI vs AI Racers
    for (let i = 0; i < this.aiRacers.length; i++) {
      for (let j = i + 1; j < this.aiRacers.length; j++) {
        const aiA = this.aiRacers[i];
        const aiB = this.aiRacers[j];
        if (!aiA.mesh || !aiB.mesh) continue;

        const distSq = aiA.mesh.position.distanceToSquared(aiB.mesh.position);
        if (distSq < sqCollisionDist && distSq > 0.001) {
          const dist = Math.sqrt(distSq);
          const overlap = collisionDist - dist;

          const normProg = aiA.progress % 1.0;
          const { tangent, normal, side } = this.getTrackFrame(normProg);

          const collisionDir = aiA.mesh.position.clone().sub(aiB.mesh.position).normalize();
          let pushLateral = collisionDir.dot(side);
          if (Math.abs(pushLateral) < 0.2) pushLateral = 1.0;

          const pushAmount = Math.max(1.0, overlap) * 12.0 * delta;
          aiA.lateralOffset += pushLateral * pushAmount;
          aiB.lateralOffset -= pushLateral * pushAmount;

          aiA.speed *= 0.94;
          aiB.speed *= 0.94;
        }
      }
    }
  }

  private updateHovercraftTransform(
    mesh: THREE.Group,
    progressNorm: number,
    lateralOffset: number,
    bankRoll: number,
    verticalFloat: number
  ) {
    const point = this.trackCurve.getPointAt(progressNorm);
    const { tangent, normal, side } = this.getTrackFrame(progressNorm);

    // Position offset from track centerline
    const pos = point.clone().add(side.clone().multiplyScalar(lateralOffset)).add(normal.clone().multiplyScalar(1.5 + verticalFloat));
    mesh.position.copy(pos);

    // Look orientation
    const targetLook = pos.clone().add(tangent);
    mesh.up.copy(normal);
    mesh.lookAt(targetLook);

    // Apply roll banking from steering
    mesh.rotateZ(bankRoll);
  }

  private updateCamera() {
    if (!this.playerMesh) return;

    const normProg = this.playerProgress % 1.0;
    const point = this.trackCurve.getPointAt(normProg);
    const { tangent, normal, side } = this.getTrackFrame(normProg);

    // Smooth camera lag behind player
    const camOffset = tangent.clone().multiplyScalar(-22).add(normal.clone().multiplyScalar(7)).add(side.clone().multiplyScalar(this.playerLateralOffset * 0.3));
    const targetCamPos = point.clone().add(camOffset);

    this.camera.position.lerp(targetCamPos, 0.15);
    const lookTarget = point.clone().add(side.clone().multiplyScalar(this.playerLateralOffset * 0.8)).add(normal.clone().multiplyScalar(2));
    this.camera.up.lerp(normal, 0.15);
    this.camera.lookAt(lookTarget);

    // Dynamic FOV warp during boost
    const targetFov = this.isBoosting ? 88 : 65;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 0.12);
    this.camera.updateProjectionMatrix();

    // Directional Light Follows Camera for high-res local shadows
    if (this.dirLightRef) {
      this.dirLightRef.position.copy(this.camera.position).add(new THREE.Vector3(100, 150, 100));
      this.dirLightRef.target.position.copy(this.camera.position);
      this.dirLightRef.target.updateMatrixWorld();
    }

    // High-speed motion vibration / camera shake during boost
    if (this.boostMotionBlurIntensity > 0.05) {
      const shakeAmt = 0.45 * this.boostMotionBlurIntensity;
      this.camera.position.x += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.z += (Math.random() - 0.5) * shakeAmt;
      
      // AAA Chromatic Aberration increase during high speeds/boost
      if (this.rgbShiftPass) {
        this.rgbShiftPass.uniforms['amount'].value = THREE.MathUtils.lerp(
          this.rgbShiftPass.uniforms['amount'].value, 
          0.008 + (0.015 * this.boostMotionBlurIntensity), 
          0.1
        );
      }
    } else {
      if (this.rgbShiftPass) {
        this.rgbShiftPass.uniforms['amount'].value = THREE.MathUtils.lerp(
          this.rgbShiftPass.uniforms['amount'].value, 
          0.0015, 
          0.1
        );
      }
    }
  }

  private finishRace() {
    this.isRaceFinished = true;
    this.isRaceActive = false;
    soundEngine.stopEngine();

    const totalTime = (performance.now() - this.raceStartTime) / 1000;
    const bestLap = this.bestLapTime || totalTime / 3;

    // Calculate Final Position
    const standings = [
      { id: "player", progress: this.playerProgress },
      ...this.aiRacers.map((ai) => ({ id: ai.id, progress: ai.progress }))
    ];
    standings.sort((a, b) => b.progress - a.progress);
    const playerRank = standings.findIndex((s) => s.id === "player") + 1;

    this.callbacks.onRaceFinish(totalTime, bestLap, playerRank);
  }

  private dispatchTelemetry() {
    // Compute positions ranking
    const standings = [
      { id: "player", progress: this.playerProgress },
      ...this.aiRacers.map((ai) => ({ id: ai.id, progress: ai.progress }))
    ];
    standings.sort((a, b) => b.progress - a.progress);

    const playerPos = standings.findIndex((s) => s.id === "player") + 1;
    const currentLapTime = this.isRaceActive ? (performance.now() - this.currentLapStartTime) / 1000 : 0;

    const playerTelem: RacerTelemetry = {
      id: "player",
      name: "PILOT_1",
      isPlayer: true,
      hovercraftId: this.hovercraftId,
      speed: Math.round(this.playerSpeed),
      maxSpeed: Math.round(this.maxBaseSpeed),
      shield: Math.round(this.playerShield),
      lap: Math.min(this.playerLap, this.totalLaps),
      progress: this.playerProgress,
      currentLapTime,
      bestLapTime: this.bestLapTime,
      position: playerPos,
      weapon: this.playerWeapon,
      boosting: this.isBoosting,
      scrapedWall: this.scrapedWall
    };

    const oppTelem: RacerTelemetry[] = this.aiRacers.map((ai) => {
      const pos = standings.findIndex((s) => s.id === ai.id) + 1;
      return {
        id: ai.id,
        name: ai.name,
        isPlayer: false,
        hovercraftId: ai.hovercraftId,
        speed: Math.round(ai.speed),
        maxSpeed: Math.round(ai.targetSpeed),
        shield: 100,
        lap: Math.min(ai.lap, this.totalLaps),
        progress: ai.progress,
        currentLapTime: 0,
        bestLapTime: ai.bestLapTime,
        position: pos,
        weapon: "none",
        boosting: false,
        scrapedWall: false
      };
    });

    this.callbacks.onTelemetryUpdate(playerTelem, oppTelem);
  }

  private handleResize = () => {
    if (!this.container || !this.renderer || !this.camera) return;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    if (this.composer) {
      this.composer.setSize(this.container.clientWidth, this.container.clientHeight);
    }
  };

  public destroy() {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    window.removeEventListener("resize", this.handleResize);
    soundEngine.stopSynthMusic();
    soundEngine.stopEngine();
    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
