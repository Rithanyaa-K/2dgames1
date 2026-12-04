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
  const PATH_ACTIVATION_RADIUS = 54;
  const DESTINATION_RADIUS = 56;
  const PATH_CORRIDOR_RADIUS = 115;

  const LEVEL_CONFIGS = [
    {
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

  function createNavigationPath(levelIndex) {
    const config = LEVEL_CONFIGS[levelIndex] || LEVEL_CONFIGS[0];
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

    const hasNextLevel = state.levelIndex + 1 < LEVEL_CONFIGS.length;
    if (hasNextLevel) {
      state.unlockedLevel = Math.max(state.unlockedLevel, state.levelIndex + 1);
    }

    const nextConfig = hasNextLevel ? LEVEL_CONFIGS[state.levelIndex + 1] : null;
    completionEyebrow.textContent = state.navigation.levelName;
    completionTitle.textContent = "Destination Reached";
    completionMessage.textContent = hasNextLevel
      ? `You activated all ${state.navigation.nodes.length} magical lights along the route and reached the glowing marker.`
      : "You mastered every forest navigation trail and followed the magical lights to each destination.";

    if (hasNextLevel && nextConfig) {
      unlockNotice.textContent = `Next Level Unlocked: ${nextConfig.shortName}`;
      unlockNotice.classList.remove("is-hidden");
      nextLevelButton.textContent = `Play ${nextConfig.shortName}`;
      nextLevelButton.dataset.action = "next";
    } else {
      unlockNotice.textContent = "All Phase 4 Navigation Levels Complete";
      unlockNotice.classList.remove("is-hidden");
      nextLevelButton.textContent = "Play Level 1";
      nextLevelButton.dataset.action = "restart-all";
    }

    updateHudStatus();
    completionScreen.classList.remove("is-hidden");
  }

  function loadLevel(levelIndex) {
    const safeIndex = clamp(levelIndex, 0, LEVEL_CONFIGS.length - 1);
    state.levelIndex = safeIndex;
    state.levelCompleted = false;
    state.navigation = createNavigationPath(safeIndex);

    state.player.x = state.navigation.startPoint.x;
    state.player.y = state.navigation.startPoint.y;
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

  function drawDestinationMarker(timeSec) {
    const nav = state.navigation;
    if (!nav) {
      return;
    }

    const { x, y, unlocked, unlockProgress, warningFlash } = nav.destination;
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

    drawDestinationMarker(timeSec);
  }

  function drawDirectionIndicator(timeSec) {
    const nav = state.navigation;
    if (!state.started || state.levelCompleted || !nav) {
      return;
    }

    const target = getActiveTargetPoint(nav);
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
    const offPath = nav.offPathIntensity > 0.25;

    ctx.save();

    // Off-path gentle warning ring around explorer
    if (offPath) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 * nav.offPathIntensity})`;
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
    drawNavigationPath(timeSec);
    drawPlayer(state.player, time);
    drawDirectionIndicator(timeSec);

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

    if (!state.started || state.levelCompleted) {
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
    updateNavigation(dt);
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
    updateHudStatus();
    startButton.blur();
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
    state.magicalLights = createMagicalLights();
    state.navigation = createNavigationPath(0);
    resizeCanvas();

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clearInputState);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    startButton.addEventListener("click", startGame);
    nextLevelButton.addEventListener("click", handleNextLevelClick);
    replayButton.addEventListener("click", handleReplayClick);

    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
