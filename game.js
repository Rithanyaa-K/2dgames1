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

  const PLAYER_COLLISION_RADIUS = 15;

  const LIGHT_PROXIMITY_RADIUS = 105;
  const PATH_ACTIVATION_RADIUS = 54;
  const DESTINATION_RADIUS = 56;
  const PATH_CORRIDOR_RADIUS = 115;

  const RIVER_CENTER_BASE = 640;
  const RIVER_HALF_WIDTH = 270;
  const RIVER_MIN_Y = 205;
  const STONE_STAND_PADDING = 14;

  const LEVEL_CONFIGS = [
    {
      type: "path",
      name: "Level 1 — Twilight Trail",
      shortName: "Twilight Trail",
      startPoint: { x: 310, y: 535 },
      waypoints: [
        { x: 430, y: 520 },
        { x: 565, y: 565 },
        { x: 710, y: 485 },
        { x: 845, y: 540 },
        { x: 975, y: 420 },
        { x: 1055, y: 305 },
      ],
      destination: { x: 1120, y: 210 },
    },
    {
      type: "path",
      name: "Level 2 — Moonlit Canopy",
      shortName: "Moonlit Canopy",
      startPoint: { x: 180, y: 610 },
      waypoints: [
        { x: 290, y: 495 },
        { x: 445, y: 395 },
        { x: 620, y: 455 },
        { x: 760, y: 325 },
        { x: 935, y: 255 },
        { x: 1070, y: 355 },
      ],
      destination: { x: 1150, y: 195 },
    },
    {
      type: "river",
      name: "Level 3 — Enchanted River",
      shortName: "Enchanted River",
      startPoint: { x: 225, y: 470 },
      safeStones: [
        { x: 375, y: 470, radius: 38 },
        { x: 445, y: 430, radius: 36 },
        { x: 515, y: 475, radius: 36 },
        { x: 588, y: 425, radius: 36 },
        { x: 660, y: 468, radius: 36 },
        { x: 732, y: 418, radius: 36 },
        { x: 805, y: 462, radius: 36 },
        { x: 875, y: 448, radius: 38 },
      ],
      decoyStones: [
        { x: 425, y: 560, radius: 32 },
        { x: 505, y: 345, radius: 32 },
        { x: 595, y: 555, radius: 32 },
        { x: 675, y: 330, radius: 32 },
        { x: 755, y: 550, radius: 32 },
        { x: 835, y: 340, radius: 32 },
      ],
      destination: { x: 1095, y: 455 },
    },
  ];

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
  const riverStartButton = document.getElementById("riverStartButton");
  const gameHud = document.getElementById("gameHud");
  const hudLevelLabel = document.getElementById("hudLevelLabel");
  const hudProgressLabel = document.getElementById("hudProgressLabel");
  const hudRouteBadge = document.getElementById("hudRouteBadge");
  const hudRouteLabel = document.getElementById("hudRouteLabel");
  const completionScreen = document.getElementById("completionScreen");
  const completionEyebrow = document.getElementById("completionEyebrow");
  const completionTitle = document.getElementById("completionTitle");
  const completionMessage = document.getElementById("completionMessage");
  const unlockNotice = document.getElementById("unlockNotice");
  const nextLevelButton = document.getElementById("nextLevelButton");
  const replayButton = document.getElementById("replayButton");

  const state = {
    started: false,
    levelCompleted: false,
    levelIndex: 0,
    unlockedLevel: 0,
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
    obstacles: [],
    forestObstacles: [],
    riverObstacles: [],
    riverForest: null,
    river: null,
    navigation: null,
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

  function distanceToSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) {
      return Math.hypot(px - ax, py - ay);
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    const closestX = ax + t * abx;
    const closestY = ay + t * aby;
    return Math.hypot(px - closestX, py - closestY);
  }

  function getCurrentLevelConfig() {
    return LEVEL_CONFIGS[state.levelIndex] || LEVEL_CONFIGS[0];
  }

  function isRiverLevel() {
    return getCurrentLevelConfig().type === "river";
  }

  function getRiverBoundsAtY(y) {
    const curveOffset = Math.sin(y * 0.0085) * 32;
    const centerX = RIVER_CENTER_BASE + curveOffset;
    return {
      left: centerX - RIVER_HALF_WIDTH,
      right: centerX + RIVER_HALF_WIDTH,
    };
  }

  function isPointInRiver(x, y) {
    const bounds = getRiverBoundsAtY(y);
    return x >= bounds.left && x <= bounds.right;
  }

  function createRiverPuzzle(levelIndex) {
    const config = LEVEL_CONFIGS[levelIndex];
    const safeStones = config.safeStones.map((stone, index) => ({
      index,
      x: stone.x,
      y: stone.y,
      radius: stone.radius,
      kind: "safe",
      activated: false,
      glowProgress: 0,
      pulsePhase: index * 0.85,
    }));

    const decoyStones = config.decoyStones.map((stone, index) => ({
      index,
      x: stone.x,
      y: stone.y,
      radius: stone.radius,
      kind: "decoy",
      warningFlash: 0,
      wobbleTimer: 0,
      pulsePhase: index * 1.1,
    }));

    const surfaceRipples = Array.from({ length: 16 }, (_, index) => ({
      y: 220 + ((index * 53) % 470),
      offsetRatio: ((index * 37) % 100) / 100,
      phase: index * 0.9,
      speed: 0.45 + (index % 4) * 0.12,
      maxRadius: 16 + (index % 3) * 6,
    }));

    const splashDroplets = Array.from({ length: 14 }, (_, index) => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2 + (index % 3) * 1.1,
      alpha: 0,
    }));

    return {
      levelIndex,
      levelName: config.name,
      shortName: config.shortName,
      startPoint: { ...config.startPoint },
      safeStones,
      decoyStones,
      activeStoneIndex: 0,
      destination: {
        x: config.destination.x,
        y: config.destination.y,
        unlocked: false,
        unlockProgress: 0,
        warningFlash: 0,
      },
      surfaceRipples,
      splash: {
        active: false,
        x: 0,
        y: 0,
        timer: 0,
        duration: 0.65,
        reason: "water",
        droplets: splashDroplets,
      },
      warningTimer: 0,
      warningReason: "",
      respawnFlash: 0,
    };
  }

  function triggerWaterSplash(x, y, reason) {
    const river = state.river;
    if (!river || river.splash.active) {
      return;
    }

    const { splash } = river;
    splash.active = true;
    splash.x = x;
    splash.y = y;
    splash.timer = 0;
    splash.reason = reason;
    river.warningTimer = 1.8;
    river.warningReason = reason;
    clearInputState();

    const count = splash.droplets.length;
    for (let i = 0; i < count; i += 1) {
      const droplet = splash.droplets[i];
      const angle = (i / count) * Math.PI * 2;
      const speed = 55 + (i % 4) * 28;
      droplet.x = x;
      droplet.y = y;
      droplet.vx = Math.cos(angle) * speed;
      droplet.vy = Math.sin(angle) * speed * 0.6 - 55;
      droplet.alpha = 1;
    }

    updateHudStatus();
  }

  function checkSteppingStones(footX, footY) {
    const river = state.river;
    if (!river) {
      return { onSafeStone: false };
    }

    // 1. Check safe stepping stones first
    for (const stone of river.safeStones) {
      const dist = Math.hypot(footX - stone.x, footY - stone.y);
      if (dist <= stone.radius + STONE_STAND_PADDING) {
        if (stone.index === river.activeStoneIndex) {
          stone.activated = true;
          river.activeStoneIndex += 1;
          river.warningTimer = 0;
          if (river.activeStoneIndex >= river.safeStones.length) {
            river.destination.unlocked = true;
          }
        }
        return { onSafeStone: true };
      }
    }

    // 2. Check incorrect/decoy stones
    for (const decoy of river.decoyStones) {
      const dist = Math.hypot(footX - decoy.x, footY - decoy.y);
      if (dist <= decoy.radius + 8) {
        decoy.warningFlash = 1;
        decoy.wobbleTimer = 0.45;
        return { onSafeStone: false, hitDecoy: true };
      }
    }

    return { onSafeStone: false, hitDecoy: false };
  }

  function updateRiverPuzzle(dt) {
    const river = state.river;
    if (!river) {
      return;
    }

    const smoothRate = Math.min(1, dt * 6);
    for (const stone of river.safeStones) {
      const target = stone.activated ? 1 : 0;
      stone.glowProgress += (target - stone.glowProgress) * smoothRate;
    }
    for (const decoy of river.decoyStones) {
      decoy.warningFlash = Math.max(0, decoy.warningFlash - dt * 1.5);
      decoy.wobbleTimer = Math.max(0, decoy.wobbleTimer - dt);
    }

    const targetUnlock = river.destination.unlocked ? 1 : 0;
    river.destination.unlockProgress +=
      (targetUnlock - river.destination.unlockProgress) * smoothRate;
    river.destination.warningFlash = Math.max(0, river.destination.warningFlash - dt * 1.5);
    river.warningTimer = Math.max(0, river.warningTimer - dt);
    river.respawnFlash = Math.max(0, river.respawnFlash - dt * 1.6);

    if (river.splash.active) {
      river.splash.timer += dt;
      for (const droplet of river.splash.droplets) {
        droplet.x += droplet.vx * dt;
        droplet.y += droplet.vy * dt;
        droplet.vy += 210 * dt;
        droplet.alpha = Math.max(0, 1 - river.splash.timer / river.splash.duration);
      }

      if (river.splash.timer >= river.splash.duration) {
        river.splash.active = false;
        state.player.x = river.startPoint.x;
        state.player.y = river.startPoint.y;
        state.player.facing = "right";
        river.respawnFlash = 1;
        clearInputState();
        updateHudStatus();
      }
      return;
    }

    if (!state.started || state.levelCompleted) {
      return;
    }

    const footX = state.player.x;
    const footY = state.player.y + 6;
    const stoneStatus = checkSteppingStones(footX, footY);

    if (stoneStatus.hitDecoy) {
      triggerWaterSplash(footX, footY, "incorrect-stone");
      return;
    }

    const bounds = getRiverBoundsAtY(footY);
    if (!stoneStatus.onSafeStone && footX >= bounds.left && footX <= bounds.right) {
      triggerWaterSplash(footX, footY, "water");
      return;
    }

    // Prevent bypassing the stones onto the eastern bank before completing the sequence
    if (!river.destination.unlocked && footX > bounds.right) {
      state.player.x = river.startPoint.x;
      state.player.y = river.startPoint.y;
      river.warningTimer = 1.8;
      river.warningReason = "incomplete";
    }

    if (
      river.destination.unlocked &&
      Math.hypot(state.player.x - river.destination.x, state.player.y - river.destination.y) <=
        DESTINATION_RADIUS
    ) {
      completeCurrentLevel();
      return;
    }

    updateHudStatus();
  }

  function createNavigationPath(levelIndex) {
    const config = LEVEL_CONFIGS[levelIndex] || LEVEL_CONFIGS[0];
    if (config.type === "river") {
      return null;
    }
    const nodes = config.waypoints.map((point, index) => ({
      id: index,
      x: point.x,
      y: point.y,
      activated: false,
      activationProgress: 0,
      pulsePhase: index * 0.9,
      warningFlash: 0,
    }));

    return {
      levelIndex,
      levelName: config.name,
      shortName: config.shortName,
      startPoint: { ...config.startPoint },
      nodes,
      destination: {
        x: config.destination.x,
        y: config.destination.y,
        unlocked: false,
        unlockProgress: 0,
        warningFlash: 0,
      },
      activeIndex: 0,
      isOffPath: false,
      offPathIntensity: 0,
      wrongOrderTimer: 0,
      lockedDestinationTimer: 0,
      distanceToRoute: 0,
    };
  }

  function activateNavigationLight(index) {
    const nav = state.navigation;
    if (!nav || index !== nav.activeIndex || index >= nav.nodes.length) {
      return false;
    }

    nav.nodes[index].activated = true;
    nav.activeIndex += 1;
    nav.wrongOrderTimer = 0;

    if (nav.activeIndex >= nav.nodes.length) {
      nav.destination.unlocked = true;
      nav.lockedDestinationTimer = 0;
    }
    return true;
  }

  function getActiveTargetPoint(nav) {
    if (nav.activeIndex < nav.nodes.length) {
      return nav.nodes[nav.activeIndex];
    }
    return nav.destination;
  }

  function getActiveSegmentStart(nav) {
    if (nav.activeIndex === 0) {
      return nav.startPoint;
    }
    return nav.nodes[nav.activeIndex - 1];
  }

  function checkPathAlignment(playerX, playerY) {
    const nav = state.navigation;
    const segStart = getActiveSegmentStart(nav);
    const segEnd = getActiveTargetPoint(nav);

    let minDist = distanceToSegment(
      playerX,
      playerY,
      segStart.x,
      segStart.y,
      segEnd.x,
      segEnd.y
    );

    // Allow smooth corner transition near already-activated segments just behind the player
    if (nav.activeIndex > 0) {
      const prevStart = nav.activeIndex === 1 ? nav.startPoint : nav.nodes[nav.activeIndex - 2];
      const prevEnd = nav.nodes[nav.activeIndex - 1];
      const prevDist = distanceToSegment(
        playerX,
        playerY,
        prevStart.x,
        prevStart.y,
        prevEnd.x,
        prevEnd.y
      );
      minDist = Math.min(minDist, prevDist);
    }

    nav.distanceToRoute = minDist;
    nav.isOffPath = minDist > PATH_CORRIDOR_RADIUS;

    // Detect if player attempts to touch future lights out of sequence
    for (let i = nav.activeIndex + 1; i < nav.nodes.length; i += 1) {
      const futureNode = nav.nodes[i];
      if (Math.hypot(playerX - futureNode.x, playerY - futureNode.y) < PATH_ACTIVATION_RADIUS) {
        futureNode.warningFlash = 1;
        nav.wrongOrderTimer = 1.6;
      }
    }

    // Detect if player reaches destination before all sequence lights are activated
    if (!nav.destination.unlocked) {
      const destDist = Math.hypot(
        playerX - nav.destination.x,
        playerY - nav.destination.y
      );
      if (destDist < DESTINATION_RADIUS) {
        nav.destination.warningFlash = 1;
        nav.lockedDestinationTimer = 1.8;
      }
    }
  }

  function checkDestinationReached(playerX, playerY) {
    const nav = state.navigation;
    if (!nav || !nav.destination.unlocked) {
      return false;
    }
    const dist = Math.hypot(playerX - nav.destination.x, playerY - nav.destination.y);
    return dist <= DESTINATION_RADIUS;
  }

  const hudCache = {
    level: "",
    progress: "",
    routeText: "",
    routeMode: "",
  };

  function updateHudStatus() {
    if (isRiverLevel() && state.river) {
      const river = state.river;
      const levelText = river.levelName;
      const progressText = `Stones: ${river.activeStoneIndex} / ${river.safeStones.length}`;
      let routeMode = "normal";
      let routeText = `Step onto glowing stone ${river.activeStoneIndex + 1} of ${river.safeStones.length}`;

      if (state.levelCompleted) {
        routeMode = "is-ready";
        routeText = "River crossed!";
      } else if (river.splash.active || river.warningTimer > 0) {
        routeMode = "is-off-path";
        if (river.warningReason === "incorrect-stone") {
          routeText = "Unstable stone! Follow the magical cyan light";
        } else if (river.warningReason === "incomplete") {
          routeText = "Cross using all glowing stepping stones first";
        } else {
          routeText = "Fell into the river — progress preserved";
        }
      } else if (river.destination.unlocked) {
        routeMode = "is-ready";
        routeText = "River crossed — enter the glowing marker";
      }

      if (hudCache.level !== levelText) {
        hudLevelLabel.textContent = levelText;
        hudCache.level = levelText;
      }
      if (hudCache.progress !== progressText) {
        hudProgressLabel.textContent = progressText;
        hudCache.progress = progressText;
      }
      if (hudCache.routeText !== routeText) {
        hudRouteLabel.textContent = routeText;
        hudCache.routeText = routeText;
      }
      if (hudCache.routeMode !== routeMode) {
        hudRouteBadge.classList.remove("is-off-path", "is-ready");
        if (routeMode !== "normal") {
          hudRouteBadge.classList.add(routeMode);
        }
        hudCache.routeMode = routeMode;
      }
      return;
    }

    const nav = state.navigation;
    if (!nav) {
      return;
    }

    const levelText = nav.levelName;
    const progressText = `Lights: ${nav.activeIndex} / ${nav.nodes.length}`;
    let routeMode = "normal";
    let routeText = `Follow Light ${nav.activeIndex + 1} of ${nav.nodes.length}`;

    if (state.levelCompleted) {
      routeMode = "is-ready";
      routeText = "Destination reached!";
    } else if (nav.lockedDestinationTimer > 0) {
      routeMode = "is-off-path";
      routeText = `Activate all lights in order first (${nav.activeIndex}/${nav.nodes.length})`;
    } else if (nav.wrongOrderTimer > 0) {
      routeMode = "is-off-path";
      routeText = "Wrong sequence — follow the pulsing cyan light";
    } else if (nav.isOffPath) {
      routeMode = "is-off-path";
      routeText = "Off the path — follow the glowing guide";
    } else if (nav.destination.unlocked) {
      routeMode = "is-ready";
      routeText = "Path complete — enter the destination marker";
    }

    if (hudCache.level !== levelText) {
      hudLevelLabel.textContent = levelText;
      hudCache.level = levelText;
    }
    if (hudCache.progress !== progressText) {
      hudProgressLabel.textContent = progressText;
      hudCache.progress = progressText;
    }
    if (hudCache.routeText !== routeText) {
      hudRouteLabel.textContent = routeText;
      hudCache.routeText = routeText;
    }
    if (hudCache.routeMode !== routeMode) {
      hudRouteBadge.classList.remove("is-off-path", "is-ready");
      if (routeMode !== "normal") {
        hudRouteBadge.classList.add(routeMode);
      }
      hudCache.routeMode = routeMode;
    }
  }

  function completeCurrentLevel() {
    state.levelCompleted = true;
    clearInputState();

    const config = getCurrentLevelConfig();
    const hasNextLevel = state.levelIndex + 1 < LEVEL_CONFIGS.length;
    if (hasNextLevel) {
      state.unlockedLevel = Math.max(state.unlockedLevel, state.levelIndex + 1);
    }

    const nextConfig = hasNextLevel ? LEVEL_CONFIGS[state.levelIndex + 1] : null;
    completionEyebrow.textContent = config.name;

    if (config.type === "river") {
      completionTitle.textContent = "River Crossed!";
      completionMessage.textContent =
        "You followed the magical lights across every safe stepping stone and reached the eastern bank.";
      unlockNotice.textContent = "Next Area Unlocked: Hidden Cave Approach";
      unlockNotice.classList.remove("is-hidden");
      nextLevelButton.textContent = "Play From Level 1";
      nextLevelButton.dataset.action = "restart-all";
    } else {
      completionTitle.textContent = "Destination Reached";
      completionMessage.textContent = `You activated all ${state.navigation.nodes.length} magical lights along the route and reached the glowing marker.`;
      unlockNotice.textContent = `Next Area Unlocked: ${nextConfig.shortName}`;
      unlockNotice.classList.remove("is-hidden");
      nextLevelButton.textContent = `Play ${nextConfig.shortName}`;
      nextLevelButton.dataset.action = "next";
    }

    updateHudStatus();
    completionScreen.classList.remove("is-hidden");
  }

  function loadLevel(levelIndex) {
    const safeIndex = clamp(levelIndex, 0, LEVEL_CONFIGS.length - 1);
    state.levelIndex = safeIndex;
    state.levelCompleted = false;

    const config = LEVEL_CONFIGS[safeIndex];
    if (config.type === "river") {
      state.navigation = null;
      state.river = createRiverPuzzle(safeIndex);
      state.obstacles = state.riverObstacles;
      state.player.x = state.river.startPoint.x;
      state.player.y = state.river.startPoint.y;
    } else {
      state.river = null;
      state.navigation = createNavigationPath(safeIndex);
      state.obstacles = state.forestObstacles;
      state.player.x = state.navigation.startPoint.x;
      state.player.y = state.navigation.startPoint.y;
    }

    state.player.facing = "right";
    state.player.isMoving = false;
    state.player.walkCycle = 0;

    clearInputState();
    completionScreen.classList.add("is-hidden");
    updateHudStatus();
  }

  function updateNavigation(dt) {
    const nav = state.navigation;
    if (!nav) {
      return;
    }

    const smoothRate = Math.min(1, dt * 6);
    for (const node of nav.nodes) {
      const targetActivation = node.activated ? 1 : 0;
      node.activationProgress += (targetActivation - node.activationProgress) * smoothRate;
      node.warningFlash = Math.max(0, node.warningFlash - dt * 1.4);
    }

    const targetUnlock = nav.destination.unlocked ? 1 : 0;
    nav.destination.unlockProgress +=
      (targetUnlock - nav.destination.unlockProgress) * smoothRate;
    nav.destination.warningFlash = Math.max(0, nav.destination.warningFlash - dt * 1.4);
    nav.wrongOrderTimer = Math.max(0, nav.wrongOrderTimer - dt);
    nav.lockedDestinationTimer = Math.max(0, nav.lockedDestinationTimer - dt);

    if (!state.started || state.levelCompleted) {
      return;
    }

    const playerX = state.player.x;
    const playerY = state.player.y - 10;

    if (nav.activeIndex < nav.nodes.length) {
      const currentTarget = nav.nodes[nav.activeIndex];
      const dist = Math.hypot(playerX - currentTarget.x, playerY - currentTarget.y);
      if (dist <= PATH_ACTIVATION_RADIUS) {
        activateNavigationLight(nav.activeIndex);
      }
    }

    checkPathAlignment(playerX, playerY);

    const targetOffPath = nav.isOffPath ? 1 : 0;
    nav.offPathIntensity += (targetOffPath - nav.offPathIntensity) * smoothRate;

    if (checkDestinationReached(playerX, playerY)) {
      completeCurrentLevel();
      return;
    }

    updateHudStatus();
  }

  function drawPathSegment(ax, ay, bx, by, status, timeSec) {
    ctx.save();
    ctx.lineCap = "round";

    if (status === "completed") {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = "rgba(103, 243, 255, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    } else if (status === "active") {
      const pulse = 0.55 + Math.sin(timeSec * 3.8) * 0.25;
      ctx.strokeStyle = `rgba(59, 130, 246, ${0.26 * pulse})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = -timeSec * 36;
      ctx.strokeStyle = `rgba(94, 242, 255, ${0.88 * pulse + 0.1})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);

      // Traveling directional spark along active segment
      const flowT = (timeSec * 0.55) % 1;
      const fx = ax + (bx - ax) * flowT;
      const fy = ay + (by - ay) * flowT;
      const sparkGlow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 14);
      sparkGlow.addColorStop(0, "rgba(214, 252, 255, 0.95)");
      sparkGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = sparkGlow;
      ctx.beginPath();
      ctx.arc(fx, fy, 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.setLineDash([5, 11]);
      ctx.strokeStyle = "rgba(59, 130, 246, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  function drawNavigationNode(node, isActiveTarget, timeSec) {
    const { x, y, activationProgress, pulsePhase, warningFlash } = node;
    const pulse = 0.85 + Math.sin(timeSec * 3.4 + pulsePhase) * 0.15;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    if (activationProgress > 0.05) {
      const auraR = (38 + activationProgress * 16) * pulse;
      const glow = ctx.createRadialGradient(x, y, 2, x, y, auraR);
      glow.addColorStop(0, `rgba(224, 253, 255, ${0.95 * activationProgress})`);
      glow.addColorStop(0.35, `rgba(76, 232, 255, ${0.65 * activationProgress})`);
      glow.addColorStop(1, "rgba(59, 130, 246, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(165, 248, 255, ${0.7 * activationProgress})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isActiveTarget) {
      const targetAura = ctx.createRadialGradient(x, y, 3, x, y, 54 * pulse);
      targetAura.addColorStop(0, "rgba(224, 253, 255, 0.92)");
      targetAura.addColorStop(0.3, "rgba(56, 189, 248, 0.56)");
      targetAura.addColorStop(0.7, "rgba(37, 99, 235, 0.2)");
      targetAura.addColorStop(1, "rgba(37, 99, 235, 0)");
      ctx.fillStyle = targetAura;
      ctx.beginPath();
      ctx.arc(x, y, 54 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Expanding beacon ripple
      const rippleProgress = (timeSec * 0.9 + pulsePhase) % 1;
      const rippleRadius = 14 + rippleProgress * 28;
      ctx.strokeStyle = `rgba(116, 243, 255, ${(1 - rippleProgress) * 0.75})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, rippleRadius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!node.activated) {
      // Dormant upcoming node
      const dormantGlow = ctx.createRadialGradient(x, y, 1, x, y, 26);
      dormantGlow.addColorStop(0, "rgba(147, 197, 253, 0.45)");
      dormantGlow.addColorStop(1, "rgba(37, 99, 235, 0)");
      ctx.fillStyle = dormantGlow;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    if (warningFlash > 0.02) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.85 * warningFlash})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, 22 + (1 - warningFlash) * 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Core orb
    const coreR = isActiveTarget ? 10.5 * pulse : node.activated ? 9.5 : 6.5;
    ctx.fillStyle = node.activated
      ? "#d8fbff"
      : isActiveTarget
        ? "#93f3ff"
        : "rgba(96, 165, 250, 0.65)";
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawDestinationMarker(destination, timeSec) {
    if (!destination) {
      return;
    }

    const { x, y, unlocked, unlockProgress, warningFlash } = destination;
    const pulse = 0.88 + Math.sin(timeSec * 2.8) * 0.12;

    ctx.save();

    // Stone dais base
    ctx.fillStyle = "rgba(12, 30, 34, 0.9)";
    ctx.strokeStyle = unlocked
      ? "rgba(110, 244, 255, 0.72)"
      : "rgba(96, 165, 250, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 36, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.globalCompositeOperation = "lighter";

    const auraRadius = (42 + unlockProgress * 34) * pulse;
    const aura = ctx.createRadialGradient(x, y, 4, x, y, auraRadius);
    if (unlocked) {
      aura.addColorStop(0, "rgba(224, 254, 255, 0.95)");
      aura.addColorStop(0.35, "rgba(76, 232, 255, 0.52)");
      aura.addColorStop(0.75, "rgba(59, 130, 246, 0.2)");
      aura.addColorStop(1, "rgba(59, 130, 246, 0)");
    } else {
      aura.addColorStop(0, "rgba(147, 197, 253, 0.35)");
      aura.addColorStop(0.6, "rgba(37, 99, 235, 0.12)");
      aura.addColorStop(1, "rgba(37, 99, 235, 0)");
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating rune ring
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(timeSec * (unlocked ? 0.9 : 0.22));
    ctx.strokeStyle = unlocked
      ? "rgba(125, 249, 255, 0.85)"
      : "rgba(96, 165, 250, 0.35)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 26 + unlockProgress * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Vertical beacon shaft once unlocked
    if (unlockProgress > 0.05) {
      const beamGrad = ctx.createLinearGradient(x, y - 95, x, y + 10);
      beamGrad.addColorStop(0, "rgba(94, 242, 255, 0)");
      beamGrad.addColorStop(0.6, `rgba(94, 242, 255, ${0.26 * unlockProgress})`);
      beamGrad.addColorStop(1, `rgba(216, 253, 255, ${0.55 * unlockProgress})`);
      ctx.fillStyle = beamGrad;
      ctx.fillRect(x - 16, y - 95, 32, 105);
    }

    if (warningFlash > 0.02) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.85 * warningFlash})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, 36 + (1 - warningFlash) * 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center crystal diamond
    ctx.fillStyle = unlocked ? "#e0feff" : "rgba(147, 197, 253, 0.6)";
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(x, y + 14);
    ctx.lineTo(x - 9, y);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawNavigationPath(timeSec) {
    const nav = state.navigation;
    if (!nav) {
      return;
    }

    const points = [nav.startPoint, ...nav.nodes, nav.destination];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      let status = "upcoming";
      if (i < nav.activeIndex) {
        status = "completed";
      } else if (i === nav.activeIndex) {
        status = "active";
      }
      drawPathSegment(a.x, a.y, b.x, b.y, status, timeSec);
    }

    for (let i = 0; i < nav.nodes.length; i += 1) {
      drawNavigationNode(nav.nodes[i], i === nav.activeIndex, timeSec);
    }

    drawDestinationMarker(nav.destination, timeSec);
  }

  function getDirectionTarget() {
    if (isRiverLevel() && state.river) {
      const river = state.river;
      if (river.activeStoneIndex < river.safeStones.length) {
        return {
          point: river.safeStones[river.activeStoneIndex],
          isOffPath: river.warningTimer > 0,
          offPathIntensity: river.warningTimer > 0 ? 1 : 0,
        };
      }
      return {
        point: river.destination,
        isOffPath: false,
        offPathIntensity: 0,
      };
    }

    const nav = state.navigation;
    if (!nav) {
      return null;
    }
    return {
      point: getActiveTargetPoint(nav),
      isOffPath: nav.offPathIntensity > 0.25,
      offPathIntensity: nav.offPathIntensity,
    };
  }

  function drawDirectionIndicator(timeSec) {
    if (!state.started || state.levelCompleted) {
      return;
    }
    if (state.river && state.river.splash.active) {
      return;
    }

    const targetInfo = getDirectionTarget();
    if (!targetInfo) {
      return;
    }

    const target = targetInfo.point;
    const px = state.player.x;
    const py = state.player.y - 16;
    const dx = target.x - px;
    const dy = target.y - py;
    const dist = Math.hypot(dx, dy);
    if (dist < 42) {
      return;
    }

    const angle = Math.atan2(dy, dx);
    const indicatorDist = 42 + Math.sin(timeSec * 4) * 2.5;
    const ix = px + Math.cos(angle) * indicatorDist;
    const iy = py + Math.sin(angle) * indicatorDist;
    const offPath = targetInfo.isOffPath;

    ctx.save();

    // Off-path gentle warning ring around explorer
    if (offPath) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 * targetInfo.offPathIntensity})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(px, py + 8, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.translate(ix, iy);
    ctx.rotate(angle);

    ctx.fillStyle = offPath
      ? "rgba(253, 224, 71, 0.92)"
      : "rgba(116, 243, 255, 0.88)";
    ctx.strokeStyle = offPath
      ? "rgba(245, 158, 11, 0.7)"
      : "rgba(56, 189, 248, 0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, -5.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function createForestData() {
    const farTrees = [
      { x: 60, y: 470, height: 290, width: 120, layer: "far", variant: "pine", swayPhase: 0.2, swayAmount: 1.4 },
      { x: 175, y: 465, height: 320, width: 135, layer: "far", variant: "pine", swayPhase: 1.1, swayAmount: 1.6 },
      { x: 320, y: 460, height: 270, width: 110, layer: "far", variant: "ancient", swayPhase: 2.0, swayAmount: 1.1 },
      { x: 465, y: 455, height: 330, width: 140, layer: "far", variant: "pine", swayPhase: 2.9, swayAmount: 1.5 },
      { x: 620, y: 458, height: 295, width: 125, layer: "far", variant: "willow", swayPhase: 3.7, swayAmount: 1.8 },
      { x: 765, y: 462, height: 340, width: 145, layer: "far", variant: "pine", swayPhase: 4.5, swayAmount: 1.5 },
      { x: 910, y: 458, height: 280, width: 118, layer: "far", variant: "ancient", swayPhase: 5.2, swayAmount: 1.2 },
      { x: 1055, y: 464, height: 325, width: 140, layer: "far", variant: "pine", swayPhase: 0.7, swayAmount: 1.6 },
      { x: 1205, y: 472, height: 300, width: 130, layer: "far", variant: "willow", swayPhase: 1.9, swayAmount: 1.7 },
    ];

    const midTrees = [
      { x: 95, y: 495, height: 340, width: 155, layer: "mid", variant: "pine", hasVines: true, swayPhase: 0.4, swayAmount: 2.4 },
      { x: 255, y: 310, height: 270, width: 135, layer: "mid", variant: "ancient", hasVines: false, swayPhase: 1.3, swayAmount: 1.8 },
      { x: 405, y: 215, height: 260, width: 130, layer: "mid", variant: "willow", hasVines: true, swayPhase: 2.1, swayAmount: 2.8 },
      { x: 545, y: 275, height: 280, width: 145, layer: "mid", variant: "pine", hasVines: false, swayPhase: 3.0, swayAmount: 2.2 },
      { x: 750, y: 180, height: 250, width: 130, layer: "mid", variant: "ancient", hasVines: true, swayPhase: 3.8, swayAmount: 1.9 },
      { x: 965, y: 150, height: 245, width: 135, layer: "mid", variant: "willow", hasVines: true, swayPhase: 4.6, swayAmount: 2.7 },
      { x: 645, y: 660, height: 290, width: 145, layer: "mid", variant: "ancient", hasVines: true, swayPhase: 5.4, swayAmount: 2.0 },
      { x: 1015, y: 550, height: 320, width: 155, layer: "mid", variant: "pine", hasVines: false, swayPhase: 0.9, swayAmount: 2.3 },
      { x: 1185, y: 475, height: 350, width: 165, layer: "mid", variant: "willow", hasVines: true, swayPhase: 1.7, swayAmount: 2.6 },
    ];

    const foreTrees = [
      { x: -10, y: 615, height: 470, width: 210, layer: "fore", variant: "pine", hasVines: true, swayPhase: 0.6, swayAmount: 3.0 },
      { x: 1285, y: 625, height: 485, width: 215, layer: "fore", variant: "willow", hasVines: true, swayPhase: 2.4, swayAmount: 3.2 },
    ];

    const bushes = [
      { x: 110, y: 565, radius: 36, tone: "#0e3124", berries: true },
      { x: 225, y: 655, radius: 32, tone: "#133d2d", berries: false },
      { x: 470, y: 645, radius: 34, tone: "#0c2b20", berries: true },
      { x: 565, y: 345, radius: 30, tone: "#12382a", berries: true },
      { x: 790, y: 645, radius: 35, tone: "#0e3124", berries: false },
      { x: 865, y: 380, radius: 30, tone: "#154432", berries: true },
      { x: 925, y: 615, radius: 38, tone: "#133d2d", berries: true },
      { x: 1110, y: 605, radius: 40, tone: "#0c2b20", berries: false },
    ];

    const rocks = [
      { x: 95, y: 655, width: 76, height: 42, moss: true },
      { x: 345, y: 645, width: 64, height: 36, moss: true },
      { x: 335, y: 385, width: 62, height: 34, moss: true },
      { x: 525, y: 205, width: 58, height: 34, moss: true },
      { x: 830, y: 215, width: 66, height: 36, moss: false },
      { x: 1055, y: 645, width: 84, height: 46, moss: true },
    ];

    const fallenLogs = [
      { x1: 165, y1: 395, x2: 265, y2: 375, thickness: 24, moss: true },
      { x1: 585, y1: 625, x2: 695, y2: 600, thickness: 26, moss: true },
      { x1: 865, y1: 425, x2: 925, y2: 360, thickness: 22, moss: true },
      { x1: 1120, y1: 495, x2: 1215, y2: 520, thickness: 24, moss: false },
    ];

    const plants = [
      { x: 145, y: 525, blades: 5, scale: 1.0, phase: 0.4 },
      { x: 255, y: 605, blades: 4, scale: 0.9, phase: 1.2 },
      { x: 390, y: 590, blades: 5, scale: 1.05, phase: 2.1 },
      { x: 515, y: 410, blades: 4, scale: 0.85, phase: 2.8 },
      { x: 635, y: 345, blades: 5, scale: 0.95, phase: 3.5 },
      { x: 755, y: 585, blades: 5, scale: 1.1, phase: 4.2 },
      { x: 965, y: 520, blades: 4, scale: 0.9, phase: 5.0 },
      { x: 1140, y: 385, blades: 5, scale: 1.0, phase: 0.9 },
    ];

    const glowingFlowers = [
      { x: 138, y: 582, color: "cyan", scale: 1.0, phase: 0.3 },
      { x: 295, y: 625, color: "blue", scale: 0.9, phase: 1.1 },
      { x: 485, y: 618, color: "cyan", scale: 1.05, phase: 1.9 },
      { x: 588, y: 356, color: "blue", scale: 0.85, phase: 2.6 },
      { x: 725, y: 610, color: "cyan", scale: 1.0, phase: 3.4 },
      { x: 892, y: 392, color: "blue", scale: 0.9, phase: 4.1 },
      { x: 1020, y: 620, color: "cyan", scale: 1.1, phase: 4.9 },
      { x: 1190, y: 445, color: "blue", scale: 0.95, phase: 5.6 },
    ];

    const mushroomClusters = [
      { x: 165, y: 604, count: 3, scale: 1 },
      { x: 465, y: 662, count: 2, scale: 0.85 },
      { x: 842, y: 650, count: 3, scale: 0.95 },
      { x: 1058, y: 596, count: 4, scale: 1.05 },
    ];

    const motes = Array.from({ length: 34 }, (_, index) => ({
      x: (index * 197) % WORLD.width,
      y: 110 + ((index * 131) % 520),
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
      fallenLogs,
      plants,
      glowingFlowers,
      mushroomClusters,
      motes,
    };
  }

  function createRiverbankForestData() {
    const farTrees = [
      { x: 75, y: 210, height: 210, width: 105, layer: "far", variant: "pine", swayPhase: 0.4, swayAmount: 1.2 },
      { x: 225, y: 205, height: 220, width: 110, layer: "far", variant: "willow", swayPhase: 1.2, swayAmount: 1.4 },
      { x: 1020, y: 205, height: 215, width: 108, layer: "far", variant: "ancient", swayPhase: 2.3, swayAmount: 1.1 },
      { x: 1175, y: 212, height: 225, width: 115, layer: "far", variant: "pine", swayPhase: 3.1, swayAmount: 1.3 },
    ];

    const midTrees = [
      { x: 85, y: 315, height: 280, width: 140, layer: "mid", variant: "pine", hasVines: true, swayPhase: 0.5, swayAmount: 2.2 },
      { x: 110, y: 625, height: 310, width: 150, layer: "mid", variant: "willow", hasVines: true, swayPhase: 1.4, swayAmount: 2.5 },
      { x: 255, y: 255, height: 245, width: 125, layer: "mid", variant: "ancient", hasVines: false, swayPhase: 2.2, swayAmount: 1.8 },
      { x: 1045, y: 260, height: 255, width: 130, layer: "mid", variant: "ancient", hasVines: true, swayPhase: 3.0, swayAmount: 1.9 },
      { x: 1180, y: 340, height: 295, width: 145, layer: "mid", variant: "pine", hasVines: false, swayPhase: 3.9, swayAmount: 2.3 },
      { x: 1165, y: 620, height: 315, width: 155, layer: "mid", variant: "willow", hasVines: true, swayPhase: 4.6, swayAmount: 2.6 },
    ];

    const foreTrees = [
      { x: -10, y: 615, height: 470, width: 210, layer: "fore", variant: "pine", hasVines: true, swayPhase: 0.6, swayAmount: 3.0 },
      { x: 1285, y: 625, height: 485, width: 215, layer: "fore", variant: "willow", hasVines: true, swayPhase: 2.4, swayAmount: 3.2 },
    ];

    const bushes = [
      { x: 105, y: 420, radius: 34, tone: "#0e3124", berries: true },
      { x: 165, y: 645, radius: 34, tone: "#133d2d", berries: false },
      { x: 1020, y: 615, radius: 36, tone: "#0c2b20", berries: true },
      { x: 1190, y: 505, radius: 34, tone: "#154432", berries: true },
    ];

    const rocks = [
      { x: 95, y: 515, width: 70, height: 38, moss: true },
      { x: 260, y: 610, width: 66, height: 36, moss: true },
      { x: 1005, y: 310, width: 62, height: 34, moss: true },
      { x: 1140, y: 265, width: 72, height: 40, moss: false },
    ];

    const fallenLogs = [
      { x1: 135, y1: 350, x2: 225, y2: 328, thickness: 22, moss: true },
      { x1: 1045, y1: 585, x2: 1140, y2: 562, thickness: 24, moss: true },
    ];

    const plants = [
      { x: 145, y: 475, blades: 5, scale: 0.95, phase: 0.5 },
      { x: 290, y: 385, blades: 4, scale: 0.9, phase: 1.4 },
      { x: 300, y: 550, blades: 5, scale: 1.0, phase: 2.3 },
      { x: 965, y: 385, blades: 5, scale: 0.95, phase: 3.1 },
      { x: 960, y: 530, blades: 4, scale: 0.9, phase: 4.0 },
      { x: 1175, y: 430, blades: 5, scale: 1.0, phase: 4.8 },
    ];

    const glowingFlowers = [
      { x: 132, y: 535, color: "cyan", scale: 1.0, phase: 0.4 },
      { x: 280, y: 430, color: "blue", scale: 0.95, phase: 1.2 },
      { x: 285, y: 530, color: "cyan", scale: 0.9, phase: 2.0 },
      { x: 970, y: 410, color: "cyan", scale: 0.95, phase: 2.9 },
      { x: 980, y: 515, color: "blue", scale: 0.9, phase: 3.7 },
      { x: 1145, y: 405, color: "cyan", scale: 1.05, phase: 4.5 },
    ];

    const mushroomClusters = [
      { x: 155, y: 660, count: 3, scale: 0.95 },
      { x: 1095, y: 598, count: 3, scale: 1.0 },
    ];

    return {
      farTrees,
      midTrees,
      foreTrees,
      bushes,
      rocks,
      fallenLogs,
      plants,
      glowingFlowers,
      mushroomClusters,
      motes: state.forest.motes,
    };
  }

  function createObstacles(forest) {
    const obstacles = [];

    for (const tree of forest.midTrees) {
      obstacles.push({
        type: "tree",
        ax: tree.x,
        ay: tree.y - 6,
        bx: tree.x,
        by: tree.y - 6,
        radius: Math.max(13, tree.width * 0.09),
        bumpFlash: 0,
      });
    }

    for (const bush of forest.bushes) {
      obstacles.push({
        type: "bush",
        ax: bush.x,
        ay: bush.y + 2,
        bx: bush.x,
        by: bush.y + 2,
        radius: bush.radius * 0.6,
        bumpFlash: 0,
      });
    }

    for (const rock of forest.rocks) {
      obstacles.push({
        type: "rock",
        ax: rock.x - rock.width * 0.2,
        ay: rock.y - rock.height * 0.25,
        bx: rock.x + rock.width * 0.2,
        by: rock.y - rock.height * 0.25,
        radius: rock.height * 0.42,
        bumpFlash: 0,
      });
    }

    for (const log of forest.fallenLogs) {
      obstacles.push({
        type: "log",
        ax: log.x1,
        ay: log.y1,
        bx: log.x2,
        by: log.y2,
        radius: log.thickness * 0.48,
        bumpFlash: 0,
      });
    }

    return obstacles;
  }

  function closestPointOnSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) {
      return { x: ax, y: ay };
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    return {
      x: ax + t * abx,
      y: ay + t * aby,
    };
  }

  function resolveObstacleCollisions(x, y, playerRadius, obstacles) {
    let resolvedX = x;
    let resolvedY = y;

    for (let pass = 0; pass < 2; pass += 1) {
      for (const obstacle of obstacles) {
        const closest = closestPointOnSegment(
          resolvedX,
          resolvedY,
          obstacle.ax,
          obstacle.ay,
          obstacle.bx,
          obstacle.by
        );
        const dx = resolvedX - closest.x;
        const dy = resolvedY - closest.y;
        const dist = Math.hypot(dx, dy);
        const minDist = obstacle.radius + playerRadius;

        if (dist < minDist) {
          const nx = dist > 0.0001 ? dx / dist : 0;
          const ny = dist > 0.0001 ? dy / dist : 1;
          const push = minDist - dist;
          resolvedX += nx * push;
          resolvedY += ny * push;
          obstacle.bumpFlash = 1;
        }
      }
    }

    return {
      x: clamp(resolvedX, PLAYER_BOUNDS.minX, PLAYER_BOUNDS.maxX),
      y: clamp(resolvedY, PLAYER_BOUNDS.minY, PLAYER_BOUNDS.maxY),
    };
  }

  function updateEnvironment(dt) {
    for (const obstacle of state.obstacles) {
      if (obstacle.bumpFlash > 0) {
        obstacle.bumpFlash = Math.max(0, obstacle.bumpFlash - dt * 2.5);
      }
    }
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

  function drawTree(tree, timeSec) {
    const palette = {
      far: { trunk: "#071813", canopy: "#092119", rim: "rgba(74, 198, 216, 0.08)" },
      mid: { trunk: "#0a1c15", canopy: "#0d2b20", rim: "rgba(86, 224, 240, 0.16)" },
      fore: { trunk: "#05110c", canopy: "#071a13", rim: "rgba(76, 232, 255, 0.22)" },
    }[tree.layer];

    const sway = Math.sin(timeSec * 1.15 + (tree.swayPhase || 0)) * (tree.swayAmount || 1.5);
    const trunkWidth = tree.width * (tree.variant === "ancient" ? 0.23 : 0.18);
    const trunkTop = tree.y - tree.height * 0.55;

    // Ground shadow
    if (tree.layer !== "far") {
      ctx.fillStyle = "rgba(2, 9, 7, 0.45)";
      ctx.beginPath();
      ctx.ellipse(tree.x, tree.y + 4, tree.width * 0.28, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Trunk
    ctx.fillStyle = palette.trunk;
    ctx.beginPath();
    ctx.moveTo(tree.x - trunkWidth * 0.72, tree.y);
    ctx.lineTo(tree.x - trunkWidth * 0.42 + sway * 0.25, trunkTop);
    ctx.lineTo(tree.x + trunkWidth * 0.42 + sway * 0.25, trunkTop);
    ctx.lineTo(tree.x + trunkWidth * 0.72, tree.y);
    ctx.closePath();
    ctx.fill();

    if (tree.variant === "ancient") {
      // Broad gnarled canopy crowns
      const crowns = [
        { dx: -tree.width * 0.24, dy: -tree.height * 0.62, r: tree.width * 0.28 },
        { dx: tree.width * 0.22, dy: -tree.height * 0.6, r: tree.width * 0.26 },
        { dx: 0, dy: -tree.height * 0.76, r: tree.width * 0.34 },
      ];
      for (const crown of crowns) {
        const cx = tree.x + crown.dx + sway * 0.75;
        const cy = tree.y + crown.dy;
        ctx.fillStyle = palette.canopy;
        ctx.beginPath();
        ctx.arc(cx, cy, crown.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = palette.rim;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, crown.r - 1, -Math.PI * 0.45, Math.PI * 0.15);
        ctx.stroke();
      }
    } else if (tree.variant === "willow") {
      // Graceful arched canopy with drooping cyan-lit fronds
      const crownX = tree.x + sway * 0.8;
      const crownY = tree.y - tree.height * 0.74;
      ctx.fillStyle = palette.canopy;
      ctx.beginPath();
      ctx.ellipse(crownX, crownY, tree.width * 0.44, tree.height * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = palette.rim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(crownX, crownY, tree.width * 0.44, tree.height * 0.24, 0, -Math.PI * 0.4, Math.PI * 0.15);
      ctx.stroke();

      for (let f = -3; f <= 3; f += 1) {
        const fx = crownX + f * (tree.width * 0.11);
        const fy = crownY + 8;
        const frondLen = tree.height * (0.34 - Math.abs(f) * 0.035);
        ctx.strokeStyle = f % 2 === 0 ? "rgba(18, 66, 52, 0.9)" : "rgba(76, 222, 238, 0.25)";
        ctx.lineWidth = f % 2 === 0 ? 3.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(fx + sway * 1.4, fy + frondLen * 0.55, fx + sway * 1.9, fy + frondLen);
        ctx.stroke();
      }
    } else {
      // Layered pine canopy tiers
      const tiers = 3;
      for (let i = 0; i < tiers; i += 1) {
        const progress = i / (tiers - 1);
        const tierWidth = tree.width * (1 - progress * 0.34);
        const tierBaseY = tree.y - tree.height * (0.28 + i * 0.2);
        const tierPeakY = tierBaseY - tree.height * (0.34 - i * 0.03);
        const tierSway = sway * (0.35 + progress * 0.65);

        ctx.fillStyle = palette.canopy;
        ctx.beginPath();
        ctx.moveTo(tree.x + tierSway, tierPeakY);
        ctx.quadraticCurveTo(
          tree.x + tierWidth * 0.36 + tierSway * 0.5,
          tierBaseY - 12,
          tree.x + tierWidth * 0.5 + tierSway * 0.35,
          tierBaseY
        );
        ctx.quadraticCurveTo(
          tree.x + tierSway * 0.35,
          tierBaseY + 12,
          tree.x - tierWidth * 0.5 + tierSway * 0.35,
          tierBaseY
        );
        ctx.quadraticCurveTo(
          tree.x - tierWidth * 0.36 + tierSway * 0.5,
          tierBaseY - 12,
          tree.x + tierSway,
          tierPeakY
        );
        ctx.fill();

        ctx.strokeStyle = palette.rim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tree.x + tierSway, tierPeakY + 3);
        ctx.quadraticCurveTo(
          tree.x + tierWidth * 0.3 + tierSway * 0.5,
          tierBaseY - 12,
          tree.x + tierWidth * 0.46 + tierSway * 0.35,
          tierBaseY - 2
        );
        ctx.stroke();
      }
    }

    // Hanging glowing moss strands on select trees
    if (tree.hasVines) {
      ctx.strokeStyle = "rgba(86, 232, 245, 0.24)";
      ctx.lineWidth = 1.5;
      for (let v = -1; v <= 1; v += 1) {
        const vx = tree.x + v * (tree.width * 0.18) + sway * 0.4;
        const vy = tree.y - tree.height * 0.32;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.quadraticCurveTo(vx + v * 6 + sway * 0.6, vy + 22, vx + v * 2 + sway, vy + 42);
        ctx.stroke();
      }
    }
  }

  function drawBush(bush) {
    ctx.save();
    ctx.fillStyle = "rgba(2, 9, 7, 0.4)";
    ctx.beginPath();
    ctx.ellipse(bush.x, bush.y + 11, bush.radius * 0.95, 9, 0, 0, Math.PI * 2);
    ctx.fill();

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

    if (bush.berries) {
      const berryOffsets = [
        { dx: -bush.radius * 0.35, dy: 1 },
        { dx: -bush.radius * 0.08, dy: -9 },
        { dx: bush.radius * 0.25, dy: -2 },
        { dx: bush.radius * 0.42, dy: 4 },
      ];
      ctx.fillStyle = "#5eeeff";
      for (const offset of berryOffsets) {
        ctx.beginPath();
        ctx.arc(bush.x + offset.dx, bush.y + offset.dy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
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

  function drawRiverValleyGround() {
    const floorGrad = ctx.createLinearGradient(0, 185, 0, WORLD.height);
    floorGrad.addColorStop(0, "#081c16");
    floorGrad.addColorStop(0.45, "#0c2920");
    floorGrad.addColorStop(1, "#05140e");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-500, 185, WORLD.width + 1000, WORLD.height - 185 + 400);

    // West bank starting aura
    if (state.river) {
      const start = state.river.startPoint;
      const padGrad = ctx.createRadialGradient(start.x, start.y + 8, 8, start.x, start.y + 8, 95);
      padGrad.addColorStop(0, "rgba(76, 232, 255, 0.16)");
      padGrad.addColorStop(1, "rgba(10, 34, 25, 0)");
      ctx.fillStyle = padGrad;
      ctx.beginPath();
      ctx.ellipse(start.x, start.y + 10, 95, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function traceRiverPolygon(padding) {
    const step = 18;
    const minY = 185;
    const maxY = WORLD.height + 20;

    ctx.beginPath();
    for (let y = minY; y <= maxY; y += step) {
      const bounds = getRiverBoundsAtY(y);
      const x = bounds.left - padding;
      if (y === minY) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    for (let y = maxY; y >= minY; y -= step) {
      const bounds = getRiverBoundsAtY(y);
      ctx.lineTo(bounds.right + padding, y);
    }
    ctx.closePath();
  }

  function drawRiverEnvironment(timeSec) {
    const river = state.river;
    if (!river) {
      return;
    }

    ctx.save();

    // Mossy / damp shoreline rim
    traceRiverPolygon(14);
    ctx.fillStyle = "rgba(14, 52, 54, 0.85)";
    ctx.fill();

    // Main river body clipped for animated current streaks & reflections
    traceRiverPolygon(0);
    const waterGrad = ctx.createLinearGradient(340, 200, 940, 700);
    waterGrad.addColorStop(0, "#06253b");
    waterGrad.addColorStop(0.5, "#0b466b");
    waterGrad.addColorStop(1, "#072f4a");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Animated flowing current bands
    const flowOffset = (timeSec * 48) % 90;
    ctx.lineCap = "round";
    for (let lane = -2; lane <= 2; lane += 1) {
      const laneOffset = lane * 88;
      ctx.strokeStyle = lane % 2 === 0
        ? "rgba(96, 234, 255, 0.16)"
        : "rgba(59, 130, 246, 0.18)";
      ctx.lineWidth = lane === 0 ? 16 : 10;
      ctx.setLineDash([44, 46]);
      ctx.lineDashOffset = -flowOffset - lane * 20;
      ctx.beginPath();
      for (let y = 185; y <= WORLD.height + 20; y += 22) {
        const bounds = getRiverBoundsAtY(y);
        const cx = (bounds.left + bounds.right) * 0.5 + laneOffset + Math.sin(y * 0.02 + lane) * 10;
        if (y === 185) {
          ctx.moveTo(cx, y);
        } else {
          ctx.lineTo(cx, y);
        }
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Shimmering moon/cyan reflections on the water
    for (let i = 0; i < 8; i += 1) {
      const ry = ((210 + i * 68 + timeSec * 22) % 520) + 195;
      const bounds = getRiverBoundsAtY(ry);
      const rx = bounds.left + 75 + ((i * 83) % 390);
      const shimmerAlpha = 0.12 + (Math.sin(timeSec * 2.5 + i) + 1) * 0.12;
      ctx.strokeStyle = `rgba(176, 249, 255, ${shimmerAlpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx - 14, ry);
      ctx.lineTo(rx + 14, ry);
      ctx.stroke();
    }

    // Expanding surface ripples
    for (const ripple of river.surfaceRipples) {
      const progress = (timeSec * ripple.speed + ripple.phase) % 1;
      const bounds = getRiverBoundsAtY(ripple.y);
      const rx = bounds.left + 45 + ripple.offsetRatio * (RIVER_HALF_WIDTH * 2 - 90);
      const radius = 4 + progress * ripple.maxRadius;
      ctx.strokeStyle = `rgba(125, 244, 255, ${(1 - progress) * 0.34})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(rx, ripple.y, radius, radius * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Glowing cyan shoreline foam
    ctx.strokeStyle = "rgba(103, 243, 255, 0.36)";
    ctx.lineWidth = 2.2;
    traceRiverPolygon(0);
    ctx.stroke();

    ctx.restore();
  }

  function drawSteppingStones(timeSec) {
    const river = state.river;
    if (!river) {
      return;
    }

    // Draw subtle light bridge hints between activated stones and the next target stone
    ctx.save();
    for (let i = 0; i < river.safeStones.length - 1; i += 1) {
      const a = river.safeStones[i];
      const b = river.safeStones[i + 1];
      if (i < river.activeStoneIndex - 1) {
        ctx.strokeStyle = "rgba(94, 242, 255, 0.55)";
        ctx.lineWidth = 3;
      } else if (i === river.activeStoneIndex - 1) {
        ctx.strokeStyle = "rgba(76, 232, 255, 0.42)";
        ctx.lineWidth = 2.4;
      } else {
        continue;
      }
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = i === river.activeStoneIndex - 1 ? -timeSec * 24 : 0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Decoy stones (darker slate, no cyan runes, amber flash if stepped on)
    for (const decoy of river.decoyStones) {
      const wobble = decoy.wobbleTimer > 0 ? Math.sin(timeSec * 45) * 3 : 0;
      const dx = decoy.x + wobble;
      const dy = decoy.y;

      ctx.save();

      ctx.strokeStyle = decoy.warningFlash > 0.05
        ? `rgba(251, 191, 36, ${0.75 * decoy.warningFlash})`
        : "rgba(96, 165, 250, 0.2)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(dx, dy + 4, decoy.radius + 5, (decoy.radius + 5) * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();

      const slateGrad = ctx.createRadialGradient(dx - 5, dy - 6, 4, dx, dy, decoy.radius);
      slateGrad.addColorStop(0, "#23323b");
      slateGrad.addColorStop(1, "#0f1920");
      ctx.fillStyle = slateGrad;
      ctx.beginPath();
      ctx.ellipse(dx, dy, decoy.radius, decoy.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = decoy.warningFlash > 0.05
        ? "rgba(251, 191, 36, 0.85)"
        : "rgba(100, 116, 139, 0.35)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();
    }

    // Safe stepping stones with glowing cyan runes & active guide beacon
    for (const stone of river.safeStones) {
      const isTarget = stone.index === river.activeStoneIndex;
      const pulse = 0.86 + Math.sin(timeSec * 3.4 + stone.pulsePhase) * 0.14;
      const { x, y, radius, activated, glowProgress } = stone;

      ctx.save();

      ctx.strokeStyle = isTarget || activated
        ? "rgba(103, 243, 255, 0.45)"
        : "rgba(96, 165, 250, 0.28)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(x, y + 4, radius + 6, (radius + 6) * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();

      const stoneGrad = ctx.createRadialGradient(x - 6, y - 6, 4, x, y, radius);
      stoneGrad.addColorStop(0, activated ? "#235764" : "#1c3c48");
      stoneGrad.addColorStop(1, "#0d1f28");
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = activated
        ? "rgba(134, 249, 255, 0.9)"
        : isTarget
          ? "rgba(76, 232, 255, 0.8)"
          : "rgba(96, 165, 250, 0.42)";
      ctx.lineWidth = isTarget || activated ? 2.2 : 1.5;
      ctx.stroke();

      ctx.strokeStyle = activated
        ? `rgba(165, 251, 255, ${0.85 * glowProgress + 0.15})`
        : isTarget
          ? `rgba(94, 242, 255, ${0.75 * pulse})`
          : "rgba(96, 165, 250, 0.3)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.56, radius * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (isTarget) {
        ctx.globalCompositeOperation = "lighter";
        const hoverY = y - 14 + Math.sin(timeSec * 3.5) * 4;
        const orbGlow = ctx.createRadialGradient(x, hoverY, 2, x, hoverY, 34 * pulse);
        orbGlow.addColorStop(0, "rgba(224, 253, 255, 0.95)");
        orbGlow.addColorStop(0.4, "rgba(76, 232, 255, 0.55)");
        orbGlow.addColorStop(1, "rgba(59, 130, 246, 0)");
        ctx.fillStyle = orbGlow;
        ctx.beginPath();
        ctx.arc(x, hoverY, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();

        const rippleProgress = (timeSec * 0.95) % 1;
        ctx.strokeStyle = `rgba(116, 243, 255, ${(1 - rippleProgress) * 0.72})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          radius + rippleProgress * 18,
          (radius + rippleProgress * 18) * 0.7,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      } else if (glowProgress > 0.05) {
        ctx.globalCompositeOperation = "lighter";
        const litGlow = ctx.createRadialGradient(x, y, 2, x, y, radius * 1.15);
        litGlow.addColorStop(0, `rgba(165, 251, 255, ${0.42 * glowProgress})`);
        litGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = litGlow;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function drawWaterSplash() {
    const river = state.river;
    if (!river || !river.splash.active) {
      return;
    }

    const { splash } = river;
    const progress = Math.min(1, splash.timer / splash.duration);

    ctx.save();

    for (let r = 0; r < 2; r += 1) {
      const ringRadius = 10 + progress * (44 + r * 20);
      const alpha = (1 - progress) * (0.75 - r * 0.25);
      ctx.strokeStyle = `rgba(165, 248, 255, ${alpha})`;
      ctx.lineWidth = 2.4 - r * 0.8;
      ctx.beginPath();
      ctx.ellipse(splash.x, splash.y, ringRadius, ringRadius * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const droplet of splash.droplets) {
      ctx.fillStyle = `rgba(186, 247, 255, ${droplet.alpha})`;
      ctx.beginPath();
      ctx.arc(droplet.x, droplet.y, droplet.size, 0, Math.PI * 2);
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

  function drawFallenLog(log) {
    const { x1, y1, x2, y2, thickness, moss } = log;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const length = Math.hypot(x2 - x1, y2 - y1);
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5;

    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(angle);

    // Shadow
    ctx.fillStyle = "rgba(2, 9, 7, 0.48)";
    ctx.beginPath();
    ctx.ellipse(0, thickness * 0.42, length * 0.52, thickness * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bark body
    const barkGrad = ctx.createLinearGradient(0, -thickness * 0.5, 0, thickness * 0.5);
    barkGrad.addColorStop(0, "#1d2d2a");
    barkGrad.addColorStop(0.5, "#15221f");
    barkGrad.addColorStop(1, "#0b1312");
    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.roundRect(-length * 0.5, -thickness * 0.5, length, thickness, thickness * 0.48);
    ctx.fill();

    // Top moonlight edge & bark grain lines
    ctx.strokeStyle = "rgba(116, 232, 255, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-length * 0.42, -thickness * 0.42);
    ctx.lineTo(length * 0.42, -thickness * 0.42);
    ctx.stroke();

    // Cut wood ring end
    ctx.fillStyle = "#293c36";
    ctx.beginPath();
    ctx.ellipse(length * 0.45, 0, thickness * 0.25, thickness * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 226, 215, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (moss) {
      ctx.fillStyle = "#164937";
      ctx.beginPath();
      ctx.ellipse(-length * 0.12, -thickness * 0.28, length * 0.2, thickness * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPlant(plant, timeSec) {
    const sway = Math.sin(timeSec * 1.8 + plant.phase) * 3.5;
    ctx.save();
    ctx.translate(plant.x, plant.y);

    for (let i = 0; i < plant.blades; i += 1) {
      const spread = (i - (plant.blades - 1) * 0.5) * 6 * plant.scale;
      const height = (15 + (i % 2) * 5) * plant.scale;
      ctx.strokeStyle = i % 2 === 0 ? "#184f3b" : "#226c52";
      ctx.lineWidth = 2.2 * plant.scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(spread * 0.45, -height * 0.55, spread + sway, -height);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawGlowingFlower(flower, timeSec) {
    const sway = Math.sin(timeSec * 1.6 + flower.phase) * 2.4;
    const pulse = 0.72 + Math.sin(timeSec * 2.8 + flower.phase) * 0.28;
    const isCyan = flower.color === "cyan";
    const glowRgb = isCyan ? "76, 232, 255" : "96, 165, 250";
    const petalColor = isCyan ? "#8cf4ff" : "#93c5fd";

    const headX = flower.x + sway;
    const headY = flower.y - 16 * flower.scale;

    ctx.save();

    // Stem
    ctx.strokeStyle = "#1d5b47";
    ctx.lineWidth = 2 * flower.scale;
    ctx.beginPath();
    ctx.moveTo(flower.x, flower.y);
    ctx.quadraticCurveTo(flower.x + sway * 0.4, flower.y - 8 * flower.scale, headX, headY);
    ctx.stroke();

    // Soft blossom glow
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(headX, headY, 1, headX, headY, 22 * flower.scale);
    glow.addColorStop(0, `rgba(${glowRgb}, ${0.55 * pulse})`);
    glow.addColorStop(1, `rgba(${glowRgb}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(headX, headY, 22 * flower.scale, 0, Math.PI * 2);
    ctx.fill();

    // Petals
    ctx.fillStyle = petalColor;
    for (let p = -1; p <= 1; p += 1) {
      ctx.beginPath();
      ctx.ellipse(
        headX + p * 3.5 * flower.scale,
        headY - (p === 0 ? 2 : 0) * flower.scale,
        3.2 * flower.scale,
        5 * flower.scale,
        p * 0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.fillStyle = "#e6feff";
    ctx.beginPath();
    ctx.arc(headX, headY, 2 * flower.scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawObstacleFeedback() {
    for (const obstacle of state.obstacles) {
      if (obstacle.bumpFlash <= 0.02) {
        continue;
      }

      const cx = (obstacle.ax + obstacle.bx) * 0.5;
      const cy = (obstacle.ay + obstacle.by) * 0.5;
      const ringRadius = obstacle.radius + 8 + (1 - obstacle.bumpFlash) * 6;

      ctx.save();
      ctx.strokeStyle = `rgba(116, 243, 255, ${0.48 * obstacle.bumpFlash})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer(player, time) {
    const splash = state.river && state.river.splash.active ? state.river.splash : null;
    const splashProgress = splash ? Math.min(1, splash.timer / splash.duration) : 0;
    const splashAlpha = splash ? Math.max(0, 1 - splashProgress * 1.15) : 1;
    const splashScale = splash ? 1 - splashProgress * 0.55 : 1;
    const sinkY = splash ? splashProgress * 16 : 0;

    if (splashAlpha <= 0.02) {
      return;
    }

    const stride = player.isMoving ? Math.sin(player.walkCycle) : 0;
    const bob = player.isMoving
      ? -Math.abs(Math.cos(player.walkCycle)) * 3.4
      : Math.sin(time * 0.003) * 2.2;
    const px = player.x;
    const py = player.y + bob + sinkY;
    const isSideView = player.facing === "left" || player.facing === "right";
    const dirScale = player.facing === "left" ? -1 : 1;

    ctx.save();
    ctx.globalAlpha = splashAlpha;

    if (state.river && state.river.respawnFlash > 0.02) {
      ctx.strokeStyle = `rgba(116, 243, 255, ${0.7 * state.river.respawnFlash})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, player.y - 16, 30 + (1 - state.river.respawnFlash) * 14, 0, Math.PI * 2);
      ctx.stroke();
    }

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
    ctx.scale((isSideView ? dirScale : 1) * splashScale, splashScale);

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
    const riverMode = isRiverLevel() && state.river;
    const activeForest = riverMode ? state.riverForest : state.forest;

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    drawSkyAndMist(time);

    const { scale, offsetX, offsetY } = getWorldTransform();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (riverMode) {
      drawRiverValleyGround();
      drawRiverEnvironment(timeSec);
      drawSteppingStones(timeSec);
      drawDestinationMarker(state.river.destination, timeSec);
    } else {
      drawClearingGround();
    }

    for (const tree of activeForest.farTrees) {
      drawTree(tree, timeSec);
    }

    if (!riverMode) {
      drawNavigationPath(timeSec);
    }

    const ySortedItems = [
      ...activeForest.midTrees.map((item) => ({ sortY: item.y, draw: () => drawTree(item, timeSec) })),
      ...activeForest.bushes.map((item) => ({ sortY: item.y + 8, draw: () => drawBush(item) })),
      ...activeForest.rocks.map((item) => ({ sortY: item.y, draw: () => drawRock(item) })),
      ...activeForest.fallenLogs.map((item) => ({
        sortY: Math.max(item.y1, item.y2),
        draw: () => drawFallenLog(item),
      })),
      ...activeForest.plants.map((item) => ({ sortY: item.y, draw: () => drawPlant(item, timeSec) })),
      ...activeForest.glowingFlowers.map((item) => ({
        sortY: item.y,
        draw: () => drawGlowingFlower(item, timeSec),
      })),
      ...activeForest.mushroomClusters.map((item) => ({
        sortY: item.y,
        draw: () => drawGlowingMushrooms(item, time),
      })),
      { sortY: state.player.y + 6, draw: () => drawPlayer(state.player, time) },
    ];

    ySortedItems.sort((a, b) => a.sortY - b.sortY);
    for (const entry of ySortedItems) {
      entry.draw();
    }

    drawObstacleFeedback();
    if (riverMode) {
      drawWaterSplash();
    } else {
      drawMagicalLights(state.magicalLights, timeSec);
    }
    drawDirectionIndicator(timeSec);

    for (const tree of activeForest.foreTrees) {
      drawTree(tree, timeSec);
    }

    drawAmbientMotes(activeForest.motes, time);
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

    if (!state.started || state.levelCompleted || (state.river && state.river.splash.active)) {
      player.isMoving = false;
      return;
    }

    const vector = getMovementVector();
    const isMoving = vector.x !== 0 || vector.y !== 0;

    if (!isMoving) {
      player.isMoving = false;
      return;
    }

    const minY = isRiverLevel() ? RIVER_MIN_Y : PLAYER_BOUNDS.minY;
    const nextX = clamp(
      player.x + vector.x * player.speed * dt,
      PLAYER_BOUNDS.minX,
      PLAYER_BOUNDS.maxX
    );
    const nextY = clamp(
      player.y + vector.y * player.speed * dt,
      minY,
      PLAYER_BOUNDS.maxY
    );
    const resolved = resolveObstacleCollisions(
      nextX,
      nextY,
      PLAYER_COLLISION_RADIUS,
      state.obstacles
    );

    player.x = resolved.x;
    player.y = clamp(resolved.y, minY, PLAYER_BOUNDS.maxY);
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
    updateEnvironment(dt);
    if (isRiverLevel()) {
      updateRiverPuzzle(dt);
      state.player.nearLightStrength = 0;
    } else {
      updateNavigation(dt);
      updateMagicalLights(dt, timestamp * 0.001);
    }
    renderScene(timestamp);
    window.requestAnimationFrame(gameLoop);
  }

  function startGame(levelIndex = 0) {
    clearInputState();
    loadLevel(levelIndex);
    state.started = true;
    startScreen.classList.add("is-hidden");
    gameHud.classList.remove("is-hidden");
    updateHudStatus();
    startButton.blur();
    if (riverStartButton) {
      riverStartButton.blur();
    }
  }

  function handleNextLevelClick() {
    const action = nextLevelButton.dataset.action;
    if (action === "next" && state.levelIndex + 1 < LEVEL_CONFIGS.length) {
      loadLevel(state.levelIndex + 1);
    } else {
      loadLevel(0);
    }
    nextLevelButton.blur();
  }

  function handleReplayClick() {
    loadLevel(state.levelIndex);
    replayButton.blur();
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      clearInputState();
    }
  }

  function init() {
    state.forest = createForestData();
    state.riverForest = createRiverbankForestData();
    state.forestObstacles = createObstacles(state.forest);
    state.riverObstacles = createObstacles(state.riverForest);
    state.obstacles = state.forestObstacles;
    state.magicalLights = createMagicalLights();
    state.navigation = createNavigationPath(0);
    resizeCanvas();

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clearInputState);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    startButton.addEventListener("click", () => startGame(0));
    if (riverStartButton) {
      riverStartButton.addEventListener("click", () => startGame(2));
    }
    nextLevelButton.addEventListener("click", handleNextLevelClick);
    replayButton.addEventListener("click", handleReplayClick);

    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
