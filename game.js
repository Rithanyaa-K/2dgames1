"use strict";

(() => {
  const WORLD = {
    width: 1280,
    height: 720,
  };

  const PLAYER_BOUNDS = {
    minX: 28,
    maxX: WORLD.width - 28,
    minY: 68,
    maxY: WORLD.height - 18,
  };

  const LIGHT_PROXIMITY_RADIUS = 105;

  const LIGHT_PALETTES = {
    cyan: {
      core: "224, 252, 255",
      mid: "76, 232, 255",
      outer: "34, 211, 238",
      sparkle: "165, 248, 255",
    },
    blue: {
      core: "224, 240, 255",
      mid: "96, 165, 250",
      outer: "59, 130, 246",
      sparkle: "191, 219, 254",
    },
    gold: {
      core: "254, 249, 215",
      mid: "251, 191, 36",
      outer: "245, 158, 11",
      sparkle: "253, 230, 138",
    },
  };

  const KEY_TO_DIRECTION = {
    KeyW: "up",
    ArrowUp: "up",
    w: "up",
    arrowup: "up",
    KeyS: "down",
    ArrowDown: "down",
    s: "down",
    arrowdown: "down",
    KeyA: "left",
    ArrowLeft: "left",
    a: "left",
    arrowleft: "left",
    KeyD: "right",
    ArrowRight: "right",
    d: "right",
    arrowright: "right",
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startScreen = document.getElementById("startScreen");
  const startButton = document.getElementById("startButton");
  const gameHud = document.getElementById("gameHud");

  const state = {
    started: false,
    viewWidth: window.innerWidth,
    viewHeight: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    lastTimestamp: null,
    input: {
      activeKeys: new Map(),
    },
    player: {
      x: 310,
      y: 535,
      scale: 1,
      speed: 225,
      facing: "right",
      isMoving: false,
      walkCycle: 0,
      nearLightStrength: 0,
    },
    magicalLights: [],
    forest: null,
  };

  function createLightSparkles(count, seed) {
    return Array.from({ length: count }, (_, index) => ({
      angle: ((seed + index * 2.1) % (Math.PI * 2)),
      orbitRadius: 14 + (index % 3) * 7,
      orbitSpeed: (index % 2 === 0 ? 1 : -1) * (0.85 + (index % 3) * 0.35),
      size: 1.4 + (index % 2) * 0.8,
      twinklePhase: seed * 0.7 + index * 1.4,
    }));
  }

  function createMagicalLight(config, index) {
    return {
      id: index,
      baseX: config.x,
      baseY: config.y,
      x: config.x,
      y: config.y,
      colorKey: config.color,
      palette: LIGHT_PALETTES[config.color],
      radius: config.radius || 9,
      auraRadius: config.auraRadius || 64,
      floatRangeX: 12 + (index % 4) * 5,
      floatRangeY: 10 + (index % 3) * 5,
      floatSpeedX: 0.55 + (index % 5) * 0.12,
      floatSpeedY: 0.7 + (index % 4) * 0.13,
      pulseSpeed: 1.7 + (index % 3) * 0.45,
      fadeSpeed: 0.42 + (index % 4) * 0.09,
      phase: index * 1.37,
      opacity: 1,
      pulse: 1,
      proximity: 0,
      sparkles: createLightSparkles(5, index * 1.9),
    };
  }

  function createMagicalLights() {
    const lightSpecs = [
      { x: 435, y: 495, color: "cyan", radius: 9.5, auraRadius: 68 },
      { x: 215, y: 445, color: "gold", radius: 8.5, auraRadius: 62 },
      { x: 540, y: 585, color: "blue", radius: 9, auraRadius: 64 },
      { x: 675, y: 470, color: "cyan", radius: 10, auraRadius: 72 },
      { x: 790, y: 560, color: "gold", radius: 9, auraRadius: 66 },
      { x: 920, y: 440, color: "blue", radius: 9.5, auraRadius: 68 },
      { x: 1060, y: 515, color: "cyan", radius: 9, auraRadius: 64 },
      { x: 1135, y: 365, color: "gold", radius: 8.5, auraRadius: 62 },
      { x: 145, y: 290, color: "blue", radius: 8.5, auraRadius: 60 },
      { x: 380, y: 260, color: "cyan", radius: 9, auraRadius: 66 },
      { x: 620, y: 235, color: "gold", radius: 9.5, auraRadius: 68 },
      { x: 875, y: 285, color: "cyan", radius: 8.5, auraRadius: 62 },
    ];

    return lightSpecs.map((spec, index) => createMagicalLight(spec, index));
  }

  function updateMagicalLights(dt, timeSec) {
    const playerCenterX = state.player.x;
    const playerCenterY = state.player.y - 24;
    const smoothRate = Math.min(1, dt * 8);
    let maxProximity = 0;

    for (const light of state.magicalLights) {
      light.x =
        light.baseX +
        Math.sin(timeSec * light.floatSpeedX + light.phase) * light.floatRangeX;
      light.y =
        light.baseY +
        Math.cos(timeSec * light.floatSpeedY + light.phase * 1.2) * light.floatRangeY;

      light.pulse = 0.85 + Math.sin(timeSec * light.pulseSpeed + light.phase) * 0.2;
      const fadeWave = (Math.sin(timeSec * light.fadeSpeed + light.phase * 0.8) + 1) * 0.5;
      light.opacity = 0.35 + fadeWave * 0.65;

      for (const sparkle of light.sparkles) {
        sparkle.angle = (sparkle.angle + sparkle.orbitSpeed * dt) % (Math.PI * 2);
      }

      let targetProximity = 0;
      if (state.started) {
        const dx = playerCenterX - light.x;
        const dy = playerCenterY - light.y;
        const dist = Math.hypot(dx, dy);
        if (dist < LIGHT_PROXIMITY_RADIUS) {
          targetProximity = 1 - dist / LIGHT_PROXIMITY_RADIUS;
        }
      }

      light.proximity += (targetProximity - light.proximity) * smoothRate;
      if (light.proximity > maxProximity) {
        maxProximity = light.proximity;
      }
    }

    state.player.nearLightStrength +=
      (maxProximity - state.player.nearLightStrength) * smoothRate;
  }

  function drawMagicalLight(light, timeSec) {
    const { palette, x, y, radius, auraRadius, pulse, opacity, proximity } = light;
    const effectiveOpacity = Math.min(1, opacity + proximity * 0.45);
    const effectiveAura = auraRadius * pulse * (1 + proximity * 0.38);

    ctx.save();

    // Soft additive lighting effect on surrounding dark forest
    ctx.globalCompositeOperation = "lighter";

    const ambientGlow = ctx.createRadialGradient(x, y, 2, x, y, effectiveAura);
    ambientGlow.addColorStop(0, `rgba(${palette.core}, ${0.58 * effectiveOpacity})`);
    ambientGlow.addColorStop(0.28, `rgba(${palette.mid}, ${0.34 * effectiveOpacity})`);
    ambientGlow.addColorStop(0.65, `rgba(${palette.outer}, ${0.14 * effectiveOpacity})`);
    ambientGlow.addColorStop(1, `rgba(${palette.outer}, 0)`);
    ctx.fillStyle = ambientGlow;
    ctx.beginPath();
    ctx.arc(x, y, effectiveAura, 0, Math.PI * 2);
    ctx.fill();

    // Subtle ground illumination when floating near forest floor
    if (y > 430) {
      const groundAlpha = 0.14 * effectiveOpacity * (1 + proximity * 0.5);
      const groundGlow = ctx.createRadialGradient(x, y + 32, 4, x, y + 32, 48);
      groundGlow.addColorStop(0, `rgba(${palette.mid}, ${groundAlpha})`);
      groundGlow.addColorStop(1, `rgba(${palette.outer}, 0)`);
      ctx.fillStyle = groundGlow;
      ctx.beginPath();
      ctx.ellipse(x, y + 32, 48, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner glowing orb core
    const coreRadius = radius * (0.9 + pulse * 0.15) * (1 + proximity * 0.25);
    const coreGlow = ctx.createRadialGradient(x, y, 0.5, x, y, coreRadius * 1.8);
    coreGlow.addColorStop(0, `rgba(${palette.core}, ${0.95 * effectiveOpacity})`);
    coreGlow.addColorStop(0.55, `rgba(${palette.mid}, ${0.72 * effectiveOpacity})`);
    coreGlow.addColorStop(1, `rgba(${palette.outer}, 0)`);
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(x, y, coreRadius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting sparkling particles around the light
    for (const sparkle of light.sparkles) {
      const orbitDist = sparkle.orbitRadius * (1 + proximity * 0.35);
      const sx = x + Math.cos(sparkle.angle) * orbitDist;
      const sy = y + Math.sin(sparkle.angle) * orbitDist * 0.78;
      const twinkle =
        0.35 + (Math.sin(timeSec * 4.2 + sparkle.twinklePhase) + 1) * 0.325;
      const sparkleAlpha = twinkle * effectiveOpacity;

      ctx.fillStyle = `rgba(${palette.sparkle}, ${sparkleAlpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sparkle.size * (1 + proximity * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Proximity resonance ring when the player approaches the light
    if (proximity > 0.03) {
      const ringRadius = 18 + (1 - proximity) * 10 + Math.sin(timeSec * 5) * 2;
      ctx.strokeStyle = `rgba(${palette.core}, ${0.55 * proximity})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawMagicalLights(lights, timeSec) {
    for (const light of lights) {
      drawMagicalLight(light, timeSec);
    }
  }

  function createForestData() {
    const farTrees = [
      { x: 60, y: 470, height: 290, width: 120, layer: "far" },
      { x: 175, y: 465, height: 320, width: 135, layer: "far" },
      { x: 320, y: 460, height: 270, width: 110, layer: "far" },
      { x: 465, y: 455, height: 330, width: 140, layer: "far" },
      { x: 620, y: 458, height: 295, width: 125, layer: "far" },
      { x: 765, y: 462, height: 340, width: 145, layer: "far" },
      { x: 910, y: 458, height: 280, width: 118, layer: "far" },
      { x: 1055, y: 464, height: 325, width: 140, layer: "far" },
      { x: 1205, y: 472, height: 300, width: 130, layer: "far" },
    ];

    const midTrees = [
      { x: 115, y: 520, height: 360, width: 165, layer: "mid", hasVines: true },
      { x: 410, y: 490, height: 310, width: 140, layer: "mid", hasVines: false },
      { x: 690, y: 482, height: 330, width: 150, layer: "mid", hasVines: true },
      { x: 985, y: 498, height: 350, width: 160, layer: "mid", hasVines: false },
      { x: 1175, y: 530, height: 380, width: 175, layer: "mid", hasVines: true },
    ];

    const foreTrees = [
      { x: -10, y: 615, height: 470, width: 210, layer: "fore", hasVines: true },
      { x: 1285, y: 625, height: 485, width: 215, layer: "fore", hasVines: true },
    ];

    const bushes = [
      { x: 145, y: 565, radius: 42, tone: "#0e3124" },
      { x: 195, y: 575, radius: 32, tone: "#133d2d" },
      { x: 455, y: 510, radius: 34, tone: "#0c2b20" },
      { x: 545, y: 500, radius: 28, tone: "#12382a" },
      { x: 760, y: 508, radius: 36, tone: "#0e3124" },
      { x: 895, y: 525, radius: 40, tone: "#133d2d" },
      { x: 1060, y: 552, radius: 44, tone: "#0c2b20" },
      { x: 1125, y: 568, radius: 34, tone: "#154432" },
    ];

    const rocks = [
      { x: 185, y: 590, width: 78, height: 44, moss: true },
      { x: 430, y: 528, width: 56, height: 32, moss: true },
      { x: 815, y: 532, width: 68, height: 38, moss: true },
      { x: 1020, y: 582, width: 88, height: 48, moss: true },
      { x: 645, y: 628, width: 52, height: 28, moss: false },
    ];

    const mushroomClusters = [
      { x: 165, y: 604, count: 3, scale: 1 },
      { x: 465, y: 536, count: 2, scale: 0.85 },
      { x: 842, y: 544, count: 3, scale: 0.95 },
      { x: 1058, y: 596, count: 4, scale: 1.05 },
    ];

    const motes = Array.from({ length: 28 }, (_, index) => ({
      x: (index * 197) % WORLD.width,
      y: 120 + ((index * 131) % 480),
      radius: 1.4 + (index % 3) * 0.8,
      speed: 0.35 + (index % 5) * 0.14,
      phase: index * 0.8,
      drift: 8 + (index % 4) * 5,
    }));

    return {
      farTrees,
      midTrees,
      foreTrees,
      bushes,
      rocks,
      mushroomClusters,
      motes,
    };
  }

  function resizeCanvas() {
    state.viewWidth = window.innerWidth;
    state.viewHeight = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(state.viewWidth * state.dpr);
    canvas.height = Math.floor(state.viewHeight * state.dpr);
  }

  function getWorldTransform() {
    const scale = Math.min(
      state.viewWidth / WORLD.width,
      state.viewHeight / WORLD.height
    );
    const offsetX = (state.viewWidth - WORLD.width * scale) * 0.5;
    const offsetY = (state.viewHeight - WORLD.height * scale) * 0.5;
    return { scale, offsetX, offsetY };
  }

  function drawSkyAndMist(time) {
    const { viewWidth, viewHeight } = state;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, viewHeight);
    skyGrad.addColorStop(0, "#030b09");
    skyGrad.addColorStop(0.45, "#071d18");
    skyGrad.addColorStop(0.8, "#0b2922");
    skyGrad.addColorStop(1, "#05140f");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    // Moon and atmospheric cyan-blue glow
    const moonX = viewWidth * 0.78;
    const moonY = viewHeight * 0.18;
    const outerGlow = ctx.createRadialGradient(
      moonX,
      moonY,
      10,
      moonX,
      moonY,
      Math.max(viewWidth, viewHeight) * 0.34
    );
    outerGlow.addColorStop(0, "rgba(130, 238, 255, 0.28)");
    outerGlow.addColorStop(0.35, "rgba(45, 132, 196, 0.14)");
    outerGlow.addColorStop(1, "rgba(6, 26, 22, 0)");
    ctx.fillStyle = outerGlow;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    ctx.beginPath();
    ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(216, 249, 255, 0.85)";
    ctx.fill();

    // Soft light shafts through canopy
    ctx.save();
    const shimmer = 0.04 + Math.sin(time * 0.0008) * 0.012;
    const beams = [
      { x: viewWidth * 0.25, w: viewWidth * 0.12 },
      { x: viewWidth * 0.56, w: viewWidth * 0.15 },
      { x: viewWidth * 0.74, w: viewWidth * 0.11 },
    ];
    for (const beam of beams) {
      const beamGrad = ctx.createLinearGradient(beam.x, 0, beam.x - 80, viewHeight * 0.85);
      beamGrad.addColorStop(0, `rgba(92, 225, 255, ${shimmer})`);
      beamGrad.addColorStop(1, "rgba(92, 225, 255, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(beam.x, 0);
      ctx.lineTo(beam.x + beam.w, 0);
      ctx.lineTo(beam.x + beam.w - 130, viewHeight * 0.88);
      ctx.lineTo(beam.x - 160, viewHeight * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Horizon mist band
    const mistGrad = ctx.createLinearGradient(0, viewHeight * 0.5, 0, viewHeight);
    mistGrad.addColorStop(0, "rgba(25, 92, 96, 0)");
    mistGrad.addColorStop(0.45, "rgba(38, 134, 140, 0.15)");
    mistGrad.addColorStop(1, "rgba(6, 20, 15, 0.72)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, viewHeight * 0.5, viewWidth, viewHeight * 0.5);
  }

  function drawClearingGround() {
    // Full base forest floor so wide screens remain seamless
    const floorGrad = ctx.createLinearGradient(0, 455, 0, WORLD.height);
    floorGrad.addColorStop(0, "#0a2219");
    floorGrad.addColorStop(0.4, "#0d2b1f");
    floorGrad.addColorStop(1, "#05140e");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-500, 455, WORLD.width + 1000, WORLD.height - 455 + 400);

    // Subtle winding forest path / clearing from starting area toward depths
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(180, WORLD.height);
    ctx.bezierCurveTo(250, 610, 390, 560, 560, 535);
    ctx.bezierCurveTo(700, 515, 815, 490, 910, 462);
    ctx.lineTo(960, 462);
    ctx.bezierCurveTo(885, 505, 765, 535, 625, 575);
    ctx.bezierCurveTo(485, 615, 415, 665, 395, WORLD.height);
    ctx.closePath();

    const pathGrad = ctx.createLinearGradient(250, 720, 920, 462);
    pathGrad.addColorStop(0, "rgba(22, 58, 48, 0.85)");
    pathGrad.addColorStop(0.55, "rgba(26, 74, 68, 0.58)");
    pathGrad.addColorStop(1, "rgba(34, 102, 106, 0.22)");
    ctx.fillStyle = pathGrad;
    ctx.fill();
    ctx.restore();

    // Soft mossy clearing ring around player's starting position
    const padGrad = ctx.createRadialGradient(
      state.player.x,
      state.player.y + 12,
      10,
      state.player.x,
      state.player.y + 12,
      115
    );
    padGrad.addColorStop(0, "rgba(68, 214, 232, 0.16)");
    padGrad.addColorStop(0.55, "rgba(30, 105, 92, 0.12)");
    padGrad.addColorStop(1, "rgba(10, 34, 25, 0)");
    ctx.fillStyle = padGrad;
    ctx.beginPath();
    ctx.ellipse(state.player.x, state.player.y + 14, 115, 38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(tree) {
    const palette = {
      far: { trunk: "#071813", canopy: "#092119", rim: "rgba(74, 198, 216, 0.08)" },
      mid: { trunk: "#0a1c15", canopy: "#0d2b20", rim: "rgba(86, 224, 240, 0.15)" },
      fore: { trunk: "#05110c", canopy: "#071a13", rim: "rgba(76, 232, 255, 0.22)" },
    }[tree.layer];

    const trunkWidth = tree.width * 0.18;
    const trunkTop = tree.y - tree.height * 0.55;

    // Trunk
    ctx.fillStyle = palette.trunk;
    ctx.beginPath();
    ctx.moveTo(tree.x - trunkWidth * 0.7, tree.y);
    ctx.lineTo(tree.x - trunkWidth * 0.42, trunkTop);
    ctx.lineTo(tree.x + trunkWidth * 0.42, trunkTop);
    ctx.lineTo(tree.x + trunkWidth * 0.7, tree.y);
    ctx.closePath();
    ctx.fill();

    // Layered pine/enchanted canopy tiers
    const tiers = 3;
    for (let i = 0; i < tiers; i += 1) {
      const progress = i / (tiers - 1);
      const tierWidth = tree.width * (1 - progress * 0.34);
      const tierBaseY = tree.y - tree.height * (0.28 + i * 0.2);
      const tierPeakY = tierBaseY - tree.height * (0.34 - i * 0.03);

      ctx.fillStyle = palette.canopy;
      ctx.beginPath();
      ctx.moveTo(tree.x, tierPeakY);
      ctx.quadraticCurveTo(
        tree.x + tierWidth * 0.36,
        tierBaseY - 12,
        tree.x + tierWidth * 0.5,
        tierBaseY
      );
      ctx.quadraticCurveTo(
        tree.x,
        tierBaseY + 12,
        tree.x - tierWidth * 0.5,
        tierBaseY
      );
      ctx.quadraticCurveTo(
        tree.x - tierWidth * 0.36,
        tierBaseY - 12,
        tree.x,
        tierPeakY
      );
      ctx.fill();

      // Subtle moonlight cyan highlight on upper-right edge
      ctx.strokeStyle = palette.rim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tree.x, tierPeakY + 3);
      ctx.quadraticCurveTo(
        tree.x + tierWidth * 0.3,
        tierBaseY - 12,
        tree.x + tierWidth * 0.46,
        tierBaseY - 2
      );
      ctx.stroke();
    }

    // Hanging glowing moss strands on select trees
    if (tree.hasVines) {
      ctx.strokeStyle = "rgba(86, 232, 245, 0.24)";
      ctx.lineWidth = 1.5;
      for (let v = -1; v <= 1; v += 1) {
        const vx = tree.x + v * (tree.width * 0.18);
        const vy = tree.y - tree.height * 0.32;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.quadraticCurveTo(vx + v * 6, vy + 22, vx + v * 2, vy + 42);
        ctx.stroke();
      }
    }
  }

  function drawBush(bush) {
    const puffs = [
      { dx: -bush.radius * 0.55, dy: 4, r: bush.radius * 0.65 },
      { dx: 0, dy: -6, r: bush.radius * 0.82 },
      { dx: bush.radius * 0.55, dy: 5, r: bush.radius * 0.62 },
    ];

    for (const puff of puffs) {
      ctx.beginPath();
      ctx.arc(bush.x + puff.dx, bush.y + puff.dy, puff.r, Math.PI, 0);
      ctx.lineTo(bush.x + puff.dx + puff.r, bush.y + 12);
      ctx.lineTo(bush.x + puff.dx - puff.r, bush.y + 12);
      ctx.closePath();
      ctx.fillStyle = bush.tone;
      ctx.fill();
    }

    // Cool rim highlight on top curve
    ctx.strokeStyle = "rgba(88, 226, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bush.x, bush.y - 6, bush.radius * 0.8, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  function drawRock(rock) {
    const { x, y, width, height, moss } = rock;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - width * 0.5, y);
    ctx.lineTo(x - width * 0.38, y - height * 0.72);
    ctx.lineTo(x - width * 0.05, y - height);
    ctx.lineTo(x + width * 0.34, y - height * 0.78);
    ctx.lineTo(x + width * 0.5, y);
    ctx.closePath();

    const rockGrad = ctx.createLinearGradient(x, y - height, x, y);
    rockGrad.addColorStop(0, "#1c3336");
    rockGrad.addColorStop(1, "#0d1a1d");
    ctx.fillStyle = rockGrad;
    ctx.fill();

    // Moonlight edge on right facet
    ctx.strokeStyle = "rgba(116, 232, 255, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.05, y - height);
    ctx.lineTo(x + width * 0.34, y - height * 0.78);
    ctx.lineTo(x + width * 0.48, y - 2);
    ctx.stroke();

    if (moss) {
      ctx.fillStyle = "#164937";
      ctx.beginPath();
      ctx.ellipse(x - width * 0.12, y - height * 0.68, width * 0.22, height * 0.16, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGlowingMushrooms(cluster, time) {
    const pulse = 0.72 + Math.sin(time * 0.0025 + cluster.x) * 0.22;

    for (let i = 0; i < cluster.count; i += 1) {
      const mx = cluster.x + (i - (cluster.count - 1) * 0.5) * 12 * cluster.scale;
      const my = cluster.y + (i % 2) * 3;
      const stemH = (11 + (i % 2) * 4) * cluster.scale;
      const capR = (6 + (i % 2) * 2) * cluster.scale;

      // Soft cyan glow
      const glow = ctx.createRadialGradient(mx, my - stemH, 1, mx, my - stemH, capR * 3.4);
      glow.addColorStop(0, `rgba(82, 240, 255, ${0.32 * pulse})`);
      glow.addColorStop(1, "rgba(82, 240, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, my - stemH, capR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = "#7ccbc8";
      ctx.lineWidth = 2.2 * cluster.scale;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx, my - stemH);
      ctx.stroke();

      // Cap
      ctx.fillStyle = "#4ce8ff";
      ctx.beginPath();
      ctx.arc(mx, my - stemH, capR, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPlayer(player, time) {
    const stride = player.isMoving ? Math.sin(player.walkCycle) : 0;
    const bob = player.isMoving
      ? -Math.abs(Math.cos(player.walkCycle)) * 3.4
      : Math.sin(time * 0.003) * 2.2;
    const px = player.x;
    const py = player.y + bob;
    const isSideView = player.facing === "left" || player.facing === "right";
    const dirScale = player.facing === "left" ? -1 : 1;

    ctx.save();

    // Ground shadow
    const shadowScale = 1 - Math.abs(bob) * 0.03;
    ctx.fillStyle = "rgba(2, 8, 6, 0.55)";
    ctx.beginPath();
    ctx.ellipse(px, player.y + 14, 22 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle visibility aura around the explorer (boosts when near a magical light)
    const auraStrength = 1 + player.nearLightStrength * 0.55;
    const aura = ctx.createRadialGradient(px, py - 24, 6, px, py - 24, 68 * auraStrength);
    aura.addColorStop(0, `rgba(96, 238, 255, ${0.28 + player.nearLightStrength * 0.16})`);
    aura.addColorStop(0.55, `rgba(59, 130, 246, ${0.12 + player.nearLightStrength * 0.1})`);
    aura.addColorStop(1, "rgba(59, 130, 246, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(px, py - 24, 68 * auraStrength, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(px, py);
    if (isSideView) {
      ctx.scale(dirScale, 1);
    }

    // Boots / legs with walking stride
    const leftLegX = isSideView ? -8 + stride * 5.5 : -9;
    const rightLegX = isSideView ? 2 - stride * 5.5 : 2;
    const leftLegY = isSideView ? -4 + Math.max(0, -stride) * 2 : -4 + stride * 3;
    const rightLegY = isSideView ? -4 + Math.max(0, stride) * 2 : -4 - stride * 3;

    ctx.fillStyle = "#16242b";
    ctx.fillRect(leftLegX, leftLegY, 7, 14);
    ctx.fillRect(rightLegX, rightLegY, 7, 14);

    // Cloak body
    const cloakSway = isSideView ? stride * 1.8 : 0;
    const cloakGrad = ctx.createLinearGradient(0, -42, 0, 4);
    cloakGrad.addColorStop(0, "#1c4b5c");
    cloakGrad.addColorStop(1, "#0f2733");
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(-16 - cloakSway, 4);
    ctx.lineTo(-11, -34);
    ctx.lineTo(11, -34);
    ctx.lineTo(16 - cloakSway, 4);
    ctx.closePath();
    ctx.fill();

    // Glowing cyan cloak trim for crisp contrast
    ctx.strokeStyle = "#5eeeff";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Back cloak seam when facing up
    if (player.facing === "up") {
      ctx.strokeStyle = "rgba(94, 238, 255, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(0, 3);
      ctx.stroke();
    }

    // Scarf / collar
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.ellipse(0, -34, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head & hood
    ctx.fillStyle = "#183f4d";
    ctx.beginPath();
    ctx.arc(0, -46, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#74f3ff";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Facial details based on facing direction
    if (isSideView) {
      ctx.fillStyle = "#d9f4f2";
      ctx.beginPath();
      ctx.arc(2.5, -45.5, 6.8, -0.7, 1.3);
      ctx.fill();

      ctx.fillStyle = "#082028";
      ctx.beginPath();
      ctx.arc(5, -46, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (player.facing === "down") {
      ctx.fillStyle = "#d9f4f2";
      ctx.beginPath();
      ctx.arc(0, -45, 7, 0.15, Math.PI - 0.15);
      ctx.fill();

      ctx.fillStyle = "#082028";
      ctx.beginPath();
      ctx.arc(-2.6, -45.5, 1.35, 0, Math.PI * 2);
      ctx.arc(2.6, -45.5, 1.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Facing up: hood highlight
      ctx.strokeStyle = "rgba(116, 243, 255, 0.4)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -46, 7.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Held cyan lantern with subtle walk swing
    const lanternX = (isSideView ? 18 : 16) + stride * 2;
    const lanternY = -18 + Math.abs(stride) * 1.5;
    const lanternGlow = ctx.createRadialGradient(
      lanternX,
      lanternY,
      2,
      lanternX,
      lanternY,
      36
    );
    lanternGlow.addColorStop(0, "rgba(165, 251, 255, 0.85)");
    lanternGlow.addColorStop(0.4, "rgba(76, 232, 255, 0.34)");
    lanternGlow.addColorStop(1, "rgba(76, 232, 255, 0)");
    ctx.fillStyle = lanternGlow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 36, 0, Math.PI * 2);
    ctx.fill();

    // Arm & lantern frame
    ctx.strokeStyle = "#29697d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(9, -28);
    ctx.lineTo(lanternX, lanternY - 6);
    ctx.stroke();

    ctx.fillStyle = "#aef8ff";
    ctx.strokeStyle = "#1f3c47";
    ctx.lineWidth = 1.6;
    ctx.fillRect(lanternX - 4, lanternY - 5, 8, 10);
    ctx.strokeRect(lanternX - 4, lanternY - 5, 8, 10);

    ctx.restore();
  }

  function drawAmbientMotes(motes, time) {
    for (const mote of motes) {
      const floatY = ((mote.y - time * 0.014 * mote.speed) % 480 + 480) % 480 + 95;
      const floatX = mote.x + Math.sin(time * 0.0012 + mote.phase) * mote.drift;
      const alpha = 0.25 + (Math.sin(time * 0.0028 + mote.phase) + 1) * 0.28;

      const glow = ctx.createRadialGradient(
        floatX,
        floatY,
        0.4,
        floatX,
        floatY,
        mote.radius * 4.2
      );
      glow.addColorStop(0, `rgba(148, 249, 255, ${alpha})`);
      glow.addColorStop(1, "rgba(76, 232, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(floatX, floatY, mote.radius * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderScene(time) {
    const timeSec = time * 0.001;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    drawSkyAndMist(time);

    const { scale, offsetX, offsetY } = getWorldTransform();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    drawClearingGround();

    for (const tree of state.forest.farTrees) {
      drawTree(tree);
    }
    for (const tree of state.forest.midTrees) {
      drawTree(tree);
    }
    for (const bush of state.forest.bushes) {
      drawBush(bush);
    }
    for (const rock of state.forest.rocks) {
      drawRock(rock);
    }
    for (const cluster of state.forest.mushroomClusters) {
      drawGlowingMushrooms(cluster, time);
    }

    drawMagicalLights(state.magicalLights, timeSec);
    drawPlayer(state.player, time);

    for (const tree of state.forest.foreTrees) {
      drawTree(tree);
    }

    drawAmbientMotes(state.forest.motes, time);
    ctx.restore();
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function resolveDirection(event) {
    return KEY_TO_DIRECTION[event.code] || KEY_TO_DIRECTION[event.key.toLowerCase()] || null;
  }

  function handleKeyDown(event) {
    const direction = resolveDirection(event);
    if (!direction) {
      return;
    }

    if (event.key.startsWith("Arrow")) {
      event.preventDefault();
    }

    const token = event.code || event.key.toLowerCase();
    state.input.activeKeys.set(token, direction);
  }

  function handleKeyUp(event) {
    const token = event.code || event.key.toLowerCase();
    state.input.activeKeys.delete(token);

    const fallbackKey = event.key.toLowerCase();
    if (state.input.activeKeys.has(fallbackKey)) {
      state.input.activeKeys.delete(fallbackKey);
    }
  }

  function clearInputState() {
    state.input.activeKeys.clear();
    state.player.isMoving = false;
  }

  function getMovementVector() {
    const activeDirections = new Set(state.input.activeKeys.values());
    let moveX = (activeDirections.has("right") ? 1 : 0) - (activeDirections.has("left") ? 1 : 0);
    let moveY = (activeDirections.has("down") ? 1 : 0) - (activeDirections.has("up") ? 1 : 0);

    if (moveX !== 0 && moveY !== 0) {
      const diagonalScale = 1 / Math.SQRT2;
      moveX *= diagonalScale;
      moveY *= diagonalScale;
    }

    return { x: moveX, y: moveY };
  }

  function getNextFacing(moveX, moveY, currentFacing) {
    if (moveX < 0) {
      return "left";
    }
    if (moveX > 0) {
      return "right";
    }
    if (moveY < 0) {
      return "up";
    }
    if (moveY > 0) {
      return "down";
    }
    return currentFacing;
  }

  function updatePlayer(dt) {
    const { player } = state;

    if (!state.started) {
      player.isMoving = false;
      return;
    }

    const vector = getMovementVector();
    const isMoving = vector.x !== 0 || vector.y !== 0;

    if (!isMoving) {
      player.isMoving = false;
      return;
    }

    player.x = clamp(
      player.x + vector.x * player.speed * dt,
      PLAYER_BOUNDS.minX,
      PLAYER_BOUNDS.maxX
    );
    player.y = clamp(
      player.y + vector.y * player.speed * dt,
      PLAYER_BOUNDS.minY,
      PLAYER_BOUNDS.maxY
    );
    player.facing = getNextFacing(vector.x, vector.y, player.facing);
    player.isMoving = true;
    player.walkCycle = (player.walkCycle + dt * 11) % (Math.PI * 2);
  }

  function gameLoop(timestamp) {
    if (state.lastTimestamp === null) {
      state.lastTimestamp = timestamp;
    }
    const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.05);
    state.lastTimestamp = timestamp;

    updatePlayer(dt);
    updateMagicalLights(dt, timestamp * 0.001);
    renderScene(timestamp);
    window.requestAnimationFrame(gameLoop);
  }

  function startGame() {
    if (state.started) {
      return;
    }
    clearInputState();
    state.started = true;
    startScreen.classList.add("is-hidden");
    gameHud.classList.remove("is-hidden");
    startButton.blur();
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      clearInputState();
    }
  }

  function init() {
    state.forest = createForestData();
    state.magicalLights = createMagicalLights();
    resizeCanvas();

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clearInputState);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    startButton.addEventListener("click", startGame);

    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
