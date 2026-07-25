import * as THREE from "three";

export class TextureGenerator {
  /**
   * Generates a high-detail procedural carbon fiber weave texture (512x512)
   */
  public static getCarbonFiberTexture(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    ctx.fillStyle = "#0c101d";
    ctx.fillRect(0, 0, 512, 512);

    const tileSize = 16;
    for (let x = 0; x < 512; x += tileSize) {
      for (let y = 0; y < 512; y += tileSize) {
        const isAlternate = (x / tileSize + y / tileSize) % 2 === 0;

        const grad = ctx.createLinearGradient(x, y, x + tileSize, y + tileSize);
        if (isAlternate) {
          grad.addColorStop(0, "#2a364d");
          grad.addColorStop(0.5, "#182235");
          grad.addColorStop(1, "#0a101d");
        } else {
          grad.addColorStop(0, "#151d2d");
          grad.addColorStop(0.5, "#3b4d66");
          grad.addColorStop(1, "#182235");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, tileSize, tileSize);

        // Micro weave thread highlights
        ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (isAlternate) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + tileSize, y + tileSize);
          ctx.moveTo(x + 4, y);
          ctx.lineTo(x + tileSize, y + tileSize - 4);
        } else {
          ctx.moveTo(x + tileSize, y);
          ctx.lineTo(x, y + tileSize);
          ctx.moveTo(x + tileSize - 4, y);
          ctx.lineTo(x, y + tileSize - 4);
        }
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(16, 16);
    return texture;
  }

  /**
   * Generates a high-resolution 2048x2048 sci-fi vehicle hull panel texture
   * with panel bevels, micro rivets, engraved seams, heat vents, technical markings, and racing decals
   */
  public static getHullPanelTexture(mainHex: string, accentHex: string): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 2048;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    // Base titanium hull background
    ctx.fillStyle = mainHex;
    ctx.fillRect(0, 0, 2048, 2048);

    // Fine brushed metal noise
    for (let i = 0; i < 60000; i++) {
      const rx = Math.random() * 2048;
      const ry = Math.random() * 2048;
      const alpha = Math.random() * 0.08;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(rx, ry, Math.random() * 12 + 2, 1.5);
    }

    // Grid panels layout (8x8)
    const panelCols = 8;
    const panelRows = 8;
    const colW = 2048 / panelCols;
    const rowH = 2048 / panelRows;

    ctx.lineWidth = 6;
    ctx.strokeStyle = "#04070e";

    for (let c = 0; c < panelCols; c++) {
      for (let r = 0; r < panelRows; r++) {
        const px = c * colW;
        const py = r * rowH;

        // Beveled panel lighting gradient
        const grad = ctx.createLinearGradient(px, py, px + colW, py + rowH);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.18)");
        grad.addColorStop(0.3, "rgba(255, 255, 255, 0.04)");
        grad.addColorStop(0.7, "rgba(0, 0, 0, 0.1)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0.45)");
        ctx.fillStyle = grad;
        ctx.fillRect(px + 4, py + 4, colW - 8, rowH - 8);

        // Engraved panel seam border
        ctx.strokeRect(px + 3, py + 3, colW - 6, rowH - 6);

        // Recessed panel corner screws / rivets
        ctx.fillStyle = "#cbd5e1";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;

        const rivetOffset = 18;
        const rivets = [
          [px + rivetOffset, py + rivetOffset],
          [px + colW - rivetOffset, py + rivetOffset],
          [px + rivetOffset, py + rowH - rivetOffset],
          [px + colW - rivetOffset, py + rowH - rivetOffset],
        ];

        for (const [rx, ry] of rivets) {
          ctx.beginPath();
          ctx.arc(rx, ry, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Screw slot detail
          ctx.strokeStyle = "#0f172a";
          ctx.beginPath();
          ctx.moveTo(rx - 3, ry);
          ctx.lineTo(rx + 3, ry);
          ctx.stroke();
        }

        // Heat vent louvers on alternate panels
        if ((c + r) % 3 === 0) {
          ctx.fillStyle = "#020617";
          for (let v = 0; v < 7; v++) {
            ctx.fillRect(px + 35, py + 40 + v * 22, colW - 70, 8);
            // Vent metallic edge highlight
            ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
            ctx.fillRect(px + 35, py + 40 + v * 22 + 8, colW - 70, 2);
            ctx.fillStyle = "#020617";
          }
        }

        // Technical specs & serial numbers
        if ((c + r) % 5 === 1) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
          ctx.font = "bold 18px monospace";
          ctx.fillText(`AG-CELL 0${c + 1}-${r + 1}`, px + 25, py + rowH - 25);
        }
      }
    }

    // High-visibility racing stripes & chevron graphics
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(240, 0);
    ctx.lineTo(2048, 1808);
    ctx.lineTo(2048, 2048);
    ctx.lineTo(1808, 2048);
    ctx.lineTo(0, 240);
    ctx.closePath();
    ctx.fill();

    // Secondary parallel accent line
    ctx.lineWidth = 14;
    ctx.strokeStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.lineTo(1728, 2048);
    ctx.stroke();

    // Caution hazard stripes
    ctx.fillStyle = "#eab308";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(800 + i * 40, 100);
      ctx.lineTo(820 + i * 40, 100);
      ctx.lineTo(760 + i * 40, 180);
      ctx.lineTo(740 + i * 40, 180);
      ctx.closePath();
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  /**
   * Generates a 1024x1024 grayscale Bump / Normal map for hull panels
   */
  public static getHullBumpMap(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    ctx.fillStyle = "#808080"; // Flat height
    ctx.fillRect(0, 0, 1024, 1024);

    const cols = 8;
    const rows = 8;
    const colW = 1024 / cols;
    const rowH = 1024 / rows;

    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const px = c * colW;
        const py = r * rowH;

        // Recessed panel seam (darker = lower depth)
        ctx.strokeStyle = "#101010";
        ctx.lineWidth = 4;
        ctx.strokeRect(px + 2, py + 2, colW - 4, rowH - 4);

        // Raised bevel edge (lighter = higher height)
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 5, py + 5, colW - 10, rowH - 10);

        // Recessed rivets (dots)
        ctx.fillStyle = "#e0e0e0";
        const rivets = [
          [px + 12, py + 12],
          [px + colW - 12, py + 12],
          [px + 12, py + rowH - 12],
          [px + colW - 12, py + rowH - 12],
        ];
        for (const [rx, ry] of rivets) {
          ctx.beginPath();
          ctx.arc(rx, ry, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Recessed vents
        if ((c + r) % 3 === 0) {
          ctx.fillStyle = "#202020";
          for (let v = 0; v < 7; v++) {
            ctx.fillRect(px + 20, py + 22 + v * 11, colW - 40, 4);
          }
        }
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  /**
   * Generates futuristic anti-gravity racing track surface texture (2048x2048)
   */
  public static getTrackTexture(neonHex: string): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 2048;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    // Deep dark composite track surface
    ctx.fillStyle = "#070b14";
    ctx.fillRect(0, 0, 2048, 2048);

    // High-resolution asphalt noise grain & tire friction wear
    for (let i = 0; i < 120000; i++) {
      const rx = Math.random() * 2048;
      const ry = Math.random() * 2048;
      const shade = Math.floor(15 + Math.random() * 35);
      ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 18})`;
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Racing line dark rubber tire wear down center
    const rubberGrad = ctx.createLinearGradient(0, 0, 2048, 0);
    rubberGrad.addColorStop(0, "rgba(0,0,0,0)");
    rubberGrad.addColorStop(0.3, "rgba(0,0,0,0.65)");
    rubberGrad.addColorStop(0.5, "rgba(0,0,0,0.85)");
    rubberGrad.addColorStop(0.7, "rgba(0,0,0,0.65)");
    rubberGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rubberGrad;
    ctx.fillRect(0, 0, 2048, 2048);

    // Hexagonal circuit grid overlay
    ctx.strokeStyle = "rgba(51, 65, 85, 0.22)";
    ctx.lineWidth = 1.5;
    const hexR = 48;
    for (let y = -hexR; y < 2048 + hexR; y += hexR * 1.5) {
      for (let x = -hexR; x < 2048 + hexR; x += hexR * 1.732) {
        ctx.beginPath();
        for (let a = 0; a < 6; a++) {
          const angle = (a * Math.PI) / 3;
          const hx = x + hexR * Math.cos(angle);
          const hy = y + hexR * Math.sin(angle);
          if (a === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Outer Edge Boundary Neon Glow Bars
    ctx.strokeStyle = neonHex;
    ctx.lineWidth = 36;
    ctx.shadowColor = neonHex;
    ctx.shadowBlur = 28;

    // Left outer border line
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 2048);
    ctx.stroke();

    // Right outer border line
    ctx.beginPath();
    ctx.moveTo(2048 - 64, 0);
    ctx.lineTo(2048 - 64, 2048);
    ctx.stroke();

    ctx.shadowBlur = 0;

    // Center Magnetic Power Channel Pad
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(1024 - 180, 0, 360, 2048);

    ctx.strokeStyle = neonHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(1024 - 180, 0, 360, 2048);

    // Glowing Speed Chevrons down magnetic conduit
    ctx.fillStyle = neonHex;
    ctx.shadowColor = neonHex;
    ctx.shadowBlur = 16;

    for (let y = 60; y < 2048; y += 256) {
      ctx.beginPath();
      ctx.moveTo(1024 - 100, y);
      ctx.lineTo(1024, y + 80);
      ctx.lineTo(1024 + 100, y);
      ctx.lineTo(1024 + 100, y + 50);
      ctx.lineTo(1024, y + 130);
      ctx.lineTo(1024 - 100, y + 50);
      ctx.closePath();
      ctx.fill();
    }

    ctx.shadowBlur = 0;

    // Checkered rumble strips on edges
    const stripWidth = 48;
    const blockH = 64;
    for (let y = 0; y < 2048; y += blockH) {
      const isAlt = (y / blockH) % 2 === 0;
      ctx.fillStyle = isAlt ? neonHex : "#020617";
      ctx.fillRect(0, y, stripWidth, blockH);
      ctx.fillRect(2048 - stripWidth, y, stripWidth, blockH);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  /**
   * Generates a 1024x1024 bump map for the track surface
   */
  public static getTrackBumpMap(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 1024, 1024);

    // Asphalt noise grain
    for (let i = 0; i < 40000; i++) {
      const rx = Math.random() * 1024;
      const ry = Math.random() * 1024;
      ctx.fillStyle = Math.random() > 0.5 ? "#a0a0a0" : "#606060";
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Center conduit groove
    ctx.fillStyle = "#404040";
    ctx.fillRect(512 - 90, 0, 180, 1024);

    // Raised rumble strips
    const blockH = 32;
    for (let y = 0; y < 1024; y += blockH) {
      const isAlt = (y / blockH) % 2 === 0;
      ctx.fillStyle = isAlt ? "#d0d0d0" : "#505050";
      ctx.fillRect(0, y, 24, blockH);
      ctx.fillRect(1024 - 24, y, 24, blockH);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  /**
   * Generates a detailed futuristic skyscraper facade texture (1024x2048)
   */
  public static getBuildingFacadeTexture(theme: "neon" | "orion" | "magma"): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 2048;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    // Dark architectural composite cladding
    const baseColor = theme === "magma" ? "#140e0b" : theme === "orion" ? "#070e20" : "#080c18";
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 1024, 2048);

    // Window Grid Parameters
    const cols = 32;
    const rows = 64;
    const winW = 1024 / cols;
    const winH = 2048 / rows;

    const winColors =
      theme === "magma"
        ? ["#f97316", "#ef4444", "#f59e0b", "#1c1917"]
        : theme === "orion"
        ? ["#38bdf8", "#818cf8", "#60a5fa", "#020617"]
        : ["#00f0ff", "#ff007f", "#38bdf8", "#020617"];

    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const isLit = Math.random() > 0.38;
        const color = isLit
          ? winColors[Math.floor(Math.random() * (winColors.length - 1))]
          : winColors[winColors.length - 1];

        ctx.fillStyle = color;
        ctx.fillRect(c * winW + 3, r * winH + 3, winW - 6, winH - 6);

        // Window depth gradient & interior office reflection
        if (isLit) {
          const winGrad = ctx.createLinearGradient(
            c * winW + 3,
            r * winH + 3,
            c * winW + winW - 3,
            r * winH + winH - 3
          );
          winGrad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
          winGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.0)");
          winGrad.addColorStop(1, "rgba(0, 0, 0, 0.35)");
          ctx.fillStyle = winGrad;
          ctx.fillRect(c * winW + 3, r * winH + 3, winW - 6, winH - 6);
        }
      }
    }

    // Heavy structural floor dividers
    ctx.fillStyle = "#1e293b";
    for (let r = 0; r < rows; r += 4) {
      ctx.fillRect(0, r * winH, 1024, 10);
    }

    // Vertical LED Light Tubes
    ctx.strokeStyle = theme === "magma" ? "#f97316" : theme === "orion" ? "#818cf8" : "#00f0ff";
    ctx.lineWidth = 5;
    for (let c = 0; c < cols; c += 4) {
      ctx.beginPath();
      ctx.moveTo(c * winW, 0);
      ctx.lineTo(c * winW, 2048);
      ctx.stroke();
    }

    // High-impact Holographic Signboard
    ctx.fillStyle = theme === "magma" ? "rgba(249, 115, 22, 0.3)" : "rgba(0, 240, 255, 0.3)";
    ctx.fillRect(128, 800, 768, 240);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.strokeRect(128, 800, 768, 240);

    ctx.fillStyle = "#ffffff";
    ctx.font = "black 56px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NEON VELOCITY", 512, 910);

    ctx.font = "bold 28px monospace";
    ctx.fillStyle = theme === "magma" ? "#ffedd5" : "#e0f2fe";
    ctx.fillText("ANTI-GRAVITY RACING LEAGUE", 512, 960);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  /**
   * Generates a 1024x1024 magma texture with glowing liquid fissures and rock crusts
   */
  public static getLavaTexture(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) return new THREE.CanvasTexture(canvas);

    // Crusty dark basalt base
    ctx.fillStyle = "#0c0504";
    ctx.fillRect(0, 0, 1024, 1024);

    // Basalt rock tile plates
    ctx.fillStyle = "#1a0f0a";
    for (let i = 0; i < 40; i++) {
      const bx = Math.random() * 1024;
      const by = Math.random() * 1024;
      const bw = 80 + Math.random() * 160;
      const bh = 80 + Math.random() * 160;
      ctx.fillRect(bx, by, bw, bh);
    }

    // Main glowing red/orange lava channels
    ctx.strokeStyle = "#ff3300";
    ctx.lineWidth = 24;
    ctx.shadowColor = "#ff2200";
    ctx.shadowBlur = 35;

    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      let x = Math.random() * 1024;
      let y = Math.random() * 1024;
      ctx.moveTo(x, y);

      for (let step = 0; step < 7; step++) {
        x += (Math.random() - 0.5) * 280;
        y += (Math.random() - 0.5) * 280;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Intense yellow/white scorching core fissures
    ctx.strokeStyle = "#ffeb3b";
    ctx.lineWidth = 8;
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 18;

    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      let x = Math.random() * 1024;
      let y = Math.random() * 1024;
      ctx.moveTo(x, y);

      for (let step = 0; step < 6; step++) {
        x += (Math.random() - 0.5) * 220;
        y += (Math.random() - 0.5) * 220;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(10, 10);
    return texture;
  }
}
