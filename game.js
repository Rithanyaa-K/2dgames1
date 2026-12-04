"use strict";

(() => {
  const WORLD = {
    width: 1280,
    height: 720,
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
    player: {
      x: 310,
      y: 535,
      scale: 1,
    },
    forest: null,
  };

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
    const bob = Math.sin(time * 0.003) * 2.2;
    const px = player.x;
    const py = player.y + bob;

    ctx.save();

    // Ground shadow
    ctx.fillStyle = "rgba(2, 8, 6, 0.55)";
    ctx.beginPath();
    ctx.ellipse(px, player.y + 14, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle visibility aura around the explorer
    const aura = ctx.createRadialGradient(px, py - 24, 6, px, py - 24, 68);
    aura.addColorStop(0, "rgba(96, 238, 255, 0.26)");
    aura.addColorStop(0.55, "rgba(59, 130, 246, 0.12)");
    aura.addColorStop(1, "rgba(59, 130, 246, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(px, py - 24, 68, 0, Math.PI * 2);
    ctx.fill();

    // Boots / legs
    ctx.fillStyle = "#16242b";
    ctx.fillRect(px - 9, py - 4, 7, 15);
    ctx.fillRect(px + 2, py - 4, 7, 15);

    // Cloak body
    const cloakGrad = ctx.createLinearGradient(px, py - 42, px, py + 4);
    cloakGrad.addColorStop(0, "#1c4b5c");
    cloakGrad.addColorStop(1, "#0f2733");
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(px - 16, py + 4);
    ctx.lineTo(px - 11, py - 34);
    ctx.lineTo(px + 11, py - 34);
    ctx.lineTo(px + 16, py + 4);
    ctx.closePath();
    ctx.fill();

    // Glowing cyan cloak trim for crisp contrast
    ctx.strokeStyle = "#5eeeff";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Scarf / collar
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.ellipse(px, py - 34, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head & hood
    ctx.fillStyle = "#183f4d";
    ctx.beginPath();
    ctx.arc(px, py - 46, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#74f3ff";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Face visor / warm skin tone & bright eyes
    ctx.fillStyle = "#d9f4f2";
    ctx.beginPath();
    ctx.arc(px + 2.5, py - 45.5, 6.8, -0.7, 1.3);
    ctx.fill();

    ctx.fillStyle = "#082028";
    ctx.beginPath();
    ctx.arc(px + 5, py - 46, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Held cyan lantern
    const lanternX = px + 18;
    const lanternY = py - 18;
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
    ctx.moveTo(px + 9, py - 28);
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

    drawPlayer(state.player, time);

    for (const tree of state.forest.foreTrees) {
      drawTree(tree);
    }

    drawAmbientMotes(state.forest.motes, time);
    ctx.restore();
  }

  function gameLoop(timestamp) {
    renderScene(timestamp);
    window.requestAnimationFrame(gameLoop);
  }

  function startGame() {
    if (state.started) {
      return;
    }
    state.started = true;
    startScreen.classList.add("is-hidden");
    gameHud.classList.remove("is-hidden");
  }

  function init() {
    state.forest = createForestData();
    resizeCanvas();

    window.addEventListener("resize", resizeCanvas);
    startButton.addEventListener("click", startGame);

    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
