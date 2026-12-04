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
    obstacles: [],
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
      drawTree(tree, timeSec);
    }

    drawNavigationPath(timeSec);

    const ySortedItems = [
      ...state.forest.midTrees.map((item) => ({ sortY: item.y, draw: () => drawTree(item, timeSec) })),
      ...state.forest.bushes.map((item) => ({ sortY: item.y + 8, draw: () => drawBush(item) })),
      ...state.forest.rocks.map((item) => ({ sortY: item.y, draw: () => drawRock(item) })),
      ...state.forest.fallenLogs.map((item) => ({
        sortY: Math.max(item.y1, item.y2),
        draw: () => drawFallenLog(item),
      })),
      ...state.forest.plants.map((item) => ({ sortY: item.y, draw: () => drawPlant(item, timeSec) })),
      ...state.forest.glowingFlowers.map((item) => ({
        sortY: item.y,
        draw: () => drawGlowingFlower(item, timeSec),
      })),
      ...state.forest.mushroomClusters.map((item) => ({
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
    drawMagicalLights(state.magicalLights, timeSec);
    drawDirectionIndicator(timeSec);

    for (const tree of state.forest.foreTrees) {
      drawTree(tree, timeSec);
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

    const nextX = clamp(
      player.x + vector.x * player.speed * dt,
      PLAYER_BOUNDS.minX,
      PLAYER_BOUNDS.maxX
    );
    const nextY = clamp(
      player.y + vector.y * player.speed * dt,
      PLAYER_BOUNDS.minY,
      PLAYER_BOUNDS.maxY
    );
    const resolved = resolveObstacleCollisions(
      nextX,
      nextY,
      PLAYER_COLLISION_RADIUS,
      state.obstacles
    );

    player.x = resolved.x;
    player.y = resolved.y;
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
    state.obstacles = createObstacles(state.forest);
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
