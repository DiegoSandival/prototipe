const canvas = document.getElementById("game");
const context = canvas.getContext("2d");

const scoreNode = document.getElementById("score");
const comboNode = document.getElementById("combo");
const timeNode = document.getElementById("time");
const startOverlay = document.getElementById("startOverlay");
const endOverlay = document.getElementById("endOverlay");
const endTitle = document.getElementById("endTitle");
const endSummary = document.getElementById("endSummary");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const flyButton = document.getElementById("flyButton");
const poopButton = document.getElementById("poopButton");

const WORLD = {
  width: 540,
  height: 960,
  groundY: 810,
  duration: 60,
  cameraSpeed: 175,
  gravity: 820,
};

const pedestrianSprites = ["🧑", "👨", "👩", "👵", "👨‍💼", "🕺", "🧍"];
const balloonSprites = ["🎈", "🫧", "✨"];

const state = {
  running: false,
  paused: false,
  score: 0,
  combo: 1,
  timeLeft: WORLD.duration,
  elapsed: 0,
  lastFrame: 0,
  comboTimer: 0,
  cameraX: 0,
  nextPedestrianAt: 180,
  nextCloudAt: 90,
  nextBalloonAt: 140,
  pigeon: null,
  droppings: [],
  pedestrians: [],
  splashes: [],
  clouds: [],
  balloons: [],
};

function makePigeon() {
  return {
    x: WORLD.width * 0.3,
    y: 260,
    velocityY: 0,
    wobble: 0,
    poopCooldown: 0,
    flapBurst: 0,
    size: 52,
  };
}

function resetGame() {
  state.running = true;
  state.paused = false;
  state.score = 0;
  state.combo = 1;
  state.timeLeft = WORLD.duration;
  state.elapsed = 0;
  state.comboTimer = 0;
  state.cameraX = 0;
  state.lastFrame = 0;
  state.nextPedestrianAt = 180;
  state.nextCloudAt = 90;
  state.nextBalloonAt = 140;
  state.pigeon = makePigeon();
  state.droppings = [];
  state.pedestrians = [];
  state.splashes = [];
  state.clouds = [];
  state.balloons = [];
  syncHud();
  startOverlay.classList.add("hidden");
  endOverlay.classList.add("hidden");
}

function syncHud() {
  scoreNode.textContent = String(state.score);
  comboNode.textContent = `x${state.combo}`;
  timeNode.textContent = Math.max(0, Math.ceil(state.timeLeft)).toString();
}

function flap() {
  if (!state.running || state.paused) {
    return;
  }

  const pigeon = state.pigeon;
  pigeon.velocityY = Math.max(pigeon.velocityY - 230, -350);
  pigeon.flapBurst = 0.22;
}

function dropPoop() {
  if (!state.running || state.paused) {
    return;
  }

  const pigeon = state.pigeon;
  if (pigeon.poopCooldown > 0) {
    return;
  }

  pigeon.poopCooldown = 0.32;
  state.droppings.push({
    x: state.cameraX + pigeon.x + 6,
    y: pigeon.y + 26,
    velocityX: 24,
    velocityY: 160,
    size: 24,
    rotation: Math.random() * Math.PI,
  });
}

function spawnPedestrian() {
  const worldX = state.cameraX + WORLD.width + 70 + Math.random() * 120;
  const laneOffset = Math.random() * 28;
  const sprite = pedestrianSprites[Math.floor(Math.random() * pedestrianSprites.length)];
  const mood = Math.random() > 0.5 ? "😌" : "📱";
  state.pedestrians.push({
    x: worldX,
    y: WORLD.groundY + 8 + laneOffset,
    width: 48,
    height: 72,
    sprite,
    mood,
    stride: Math.random() * Math.PI * 2,
    hit: false,
  });

  state.nextPedestrianAt = worldX + 110 + Math.random() * 110;
}

function spawnCloud() {
  const worldX = state.cameraX + WORLD.width + Math.random() * 80;
  state.clouds.push({
    x: worldX,
    y: 110 + Math.random() * 180,
    size: 56 + Math.random() * 44,
    speed: 8 + Math.random() * 16,
  });
  state.nextCloudAt = worldX + 140 + Math.random() * 140;
}

function spawnBalloon() {
  const worldX = state.cameraX + WORLD.width + 60 + Math.random() * 120;
  const sprite = balloonSprites[Math.floor(Math.random() * balloonSprites.length)];
  state.balloons.push({
    x: worldX,
    y: 120 + Math.random() * 260,
    size: 22 + Math.random() * 10,
    sprite,
    bob: Math.random() * Math.PI * 2,
  });
  state.nextBalloonAt = worldX + 120 + Math.random() * 160;
}

function update(delta) {
  if (!state.running || state.paused) {
    return;
  }

  const pigeon = state.pigeon;
  state.elapsed += delta;
  state.timeLeft = WORLD.duration - state.elapsed;
  state.cameraX += WORLD.cameraSpeed * delta;

  pigeon.velocityY += WORLD.gravity * delta;
  pigeon.y += pigeon.velocityY * delta;
  pigeon.wobble += delta * 6;
  pigeon.poopCooldown = Math.max(0, pigeon.poopCooldown - delta);
  pigeon.flapBurst = Math.max(0, pigeon.flapBurst - delta);

  if (pigeon.y < 90) {
    pigeon.y = 90;
    pigeon.velocityY = 20;
  }

  if (pigeon.y > WORLD.groundY - 140) {
    pigeon.y = WORLD.groundY - 140;
    pigeon.velocityY = -120;
  }

  if (state.combo > 1) {
    state.comboTimer -= delta;
    if (state.comboTimer <= 0) {
      state.combo = 1;
      state.comboTimer = 0;
    }
  }

  while (state.nextPedestrianAt < state.cameraX + WORLD.width + 120) {
    spawnPedestrian();
  }

  while (state.nextCloudAt < state.cameraX + WORLD.width + 40) {
    spawnCloud();
  }

  while (state.nextBalloonAt < state.cameraX + WORLD.width + 80) {
    spawnBalloon();
  }

  state.clouds = state.clouds.filter((cloud) => cloud.x > state.cameraX - 180);
  for (const cloud of state.clouds) {
    cloud.x -= cloud.speed * delta;
  }

  state.balloons = state.balloons.filter((balloon) => balloon.x > state.cameraX - 80);
  for (const balloon of state.balloons) {
    balloon.bob += delta * 2.5;
  }

  state.pedestrians = state.pedestrians.filter((pedestrian) => pedestrian.x > state.cameraX - 120 && !pedestrian.hit);
  for (const pedestrian of state.pedestrians) {
    pedestrian.stride += delta * 9;
  }

  state.droppings = state.droppings.filter((dropping) => dropping.y < WORLD.height + 60 && dropping.x > state.cameraX - 80);
  for (const dropping of state.droppings) {
    dropping.velocityY += 520 * delta;
    dropping.x += dropping.velocityX * delta;
    dropping.y += dropping.velocityY * delta;
    dropping.rotation += delta * 4;
  }

  state.splashes = state.splashes.filter((splash) => splash.life > 0);
  for (const splash of state.splashes) {
    splash.life -= delta;
    splash.y -= 18 * delta;
  }

  handleHits();
  syncHud();

  if (state.timeLeft <= 0) {
    finishGame();
  }
}

function handleHits() {
  for (const dropping of state.droppings) {
    for (const pedestrian of state.pedestrians) {
      if (pedestrian.hit) {
        continue;
      }

      const localX = pedestrian.x - state.cameraX;
      const dx = dropping.x - pedestrian.x;
      const dy = dropping.y - (pedestrian.y - 26);
      if (Math.abs(dx) < 30 && Math.abs(dy) < 42) {
        pedestrian.hit = true;
        dropping.y = WORLD.height + 100;
        state.score += 10 * state.combo;
        state.combo = Math.min(8, state.combo + 1);
        state.comboTimer = 3.5;
        state.splashes.push({
          x: localX,
          y: pedestrian.y - 34,
          life: 0.9,
          points: 10 * (state.combo - 1),
        });
      }
    }

    if (dropping.y >= WORLD.groundY + 16) {
      dropping.y = WORLD.height + 100;
      state.splashes.push({
        x: dropping.x - state.cameraX,
        y: WORLD.groundY - 4,
        life: 0.45,
        points: 0,
        emoji: "💥",
      });
    }
  }
}

function finishGame() {
  state.running = false;
  const title = state.score >= 220 ? "La paloma gobierna la avenida" : state.score >= 120 ? "Caos aéreo aceptable" : "La ciudad esperaba más puntería";
  endTitle.textContent = title;
  endSummary.textContent = `Puntos: ${state.score}. Combo máximo virtual: x${state.combo}.`; 
  endOverlay.classList.remove("hidden");
  syncHud();
}

function drawBackground() {
  const skyGradient = context.createLinearGradient(0, 0, 0, WORLD.height);
  skyGradient.addColorStop(0, "#8fdbff");
  skyGradient.addColorStop(0.6, "#dff6ff");
  skyGradient.addColorStop(1, "#ffd48e");
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  for (let i = 0; i < 5; i += 1) {
    const x = (i * 150 - (state.cameraX * 0.2) % 150) - 20;
    context.fillStyle = "rgba(255,255,255,0.16)";
    context.fillRect(x, 570, 86, 150);
    context.fillRect(x + 18, 520, 34, 200);
  }

  context.fillStyle = "#7cb46b";
  context.fillRect(0, WORLD.groundY - 12, WORLD.width, 36);

  context.fillStyle = "#555a66";
  context.fillRect(0, WORLD.groundY + 24, WORLD.width, 150);

  context.strokeStyle = "rgba(255, 247, 198, 0.78)";
  context.lineWidth = 8;
  context.setLineDash([26, 22]);
  context.beginPath();
  context.moveTo(0, WORLD.groundY + 95);
  context.lineTo(WORLD.width, WORLD.groundY + 95);
  context.stroke();
  context.setLineDash([]);
}

function drawClouds() {
  for (const cloud of state.clouds) {
    const x = cloud.x - state.cameraX;
    context.font = `${cloud.size}px Arial`;
    context.textAlign = "center";
    context.fillText("☁️", x, cloud.y);
  }

  for (const balloon of state.balloons) {
    const x = balloon.x - state.cameraX;
    const y = balloon.y + Math.sin(balloon.bob) * 8;
    context.font = `${balloon.size}px Arial`;
    context.textAlign = "center";
    context.fillText(balloon.sprite, x, y);
  }
}

function drawPedestrians() {
  for (const pedestrian of state.pedestrians) {
    const x = pedestrian.x - state.cameraX;
    const sway = Math.sin(pedestrian.stride) * 4;
    context.font = "46px Arial";
    context.textAlign = "center";
    context.fillText(pedestrian.sprite, x, pedestrian.y + sway);
    context.font = "18px Arial";
    context.fillText(pedestrian.mood, x + 28, pedestrian.y - 26 + sway * 0.4);
  }
}

function drawDroppings() {
  for (const dropping of state.droppings) {
    const x = dropping.x - state.cameraX;
    context.save();
    context.translate(x, dropping.y);
    context.rotate(dropping.rotation);
    context.font = `${dropping.size}px Arial`;
    context.textAlign = "center";
    context.fillText("💩", 0, 0);
    context.restore();
  }
}

function drawSplashes() {
  for (const splash of state.splashes) {
    context.save();
    context.globalAlpha = Math.max(0, splash.life * 1.2);
    context.textAlign = "center";
    context.font = "28px Arial";
    context.fillText(splash.emoji || "💦", splash.x, splash.y);
    if (splash.points > 0) {
      context.font = "bold 22px Trebuchet MS";
      context.fillStyle = "#17324d";
      context.fillText(`+${splash.points}`, splash.x, splash.y - 24);
    }
    context.restore();
  }
}

function drawPigeon() {
  const pigeon = state.pigeon;
  const flapOffset = Math.sin(pigeon.wobble) * 5 - pigeon.flapBurst * 18;
  context.save();
  context.translate(pigeon.x, pigeon.y + flapOffset);
  context.textAlign = "center";
  context.font = `${pigeon.size}px Arial`;
  context.fillText("🕊️", 0, 0);
  context.font = "24px Arial";
  context.fillText("😏", 26, -18);
  context.restore();
}

function drawProgressBar() {
  const width = 160;
  const ratio = Math.max(0, state.timeLeft / WORLD.duration);
  context.save();
  context.fillStyle = "rgba(255,255,255,0.75)";
  context.fillRect(24, 26, width, 12);
  context.fillStyle = ratio > 0.3 ? "#1ea896" : "#ff6f59";
  context.fillRect(24, 26, width * ratio, 12);
  context.strokeStyle = "rgba(36, 50, 74, 0.18)";
  context.strokeRect(24, 26, width, 12);
  context.restore();
}

function drawPausedLabel() {
  if (!state.paused || !state.running) {
    return;
  }

  context.save();
  context.fillStyle = "rgba(20, 30, 48, 0.3)";
  context.fillRect(0, 0, WORLD.width, WORLD.height);
  context.fillStyle = "white";
  context.font = "bold 42px Trebuchet MS";
  context.textAlign = "center";
  context.fillText("Pausa", WORLD.width / 2, WORLD.height / 2);
  context.restore();
}

function render() {
  drawBackground();
  drawClouds();
  drawPedestrians();
  drawDroppings();
  drawSplashes();
  drawPigeon();
  drawProgressBar();
  drawPausedLabel();
}

function gameLoop(timestamp) {
  if (!state.lastFrame) {
    state.lastFrame = timestamp;
  }

  const delta = Math.min(0.032, (timestamp - state.lastFrame) / 1000);
  state.lastFrame = timestamp;
  update(delta);
  render();
  requestAnimationFrame(gameLoop);
}

function pressAndHold(handler, button) {
  const listener = (event) => {
    event.preventDefault();
    handler();
  };

  button.addEventListener("pointerdown", listener);
  button.addEventListener("click", listener);
}

pressAndHold(flap, flyButton);
pressAndHold(dropPoop, poopButton);

canvas.addEventListener("pointerdown", (event) => {
  if (!state.running || state.paused) {
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const localY = ((event.clientY - rect.top) / rect.height) * WORLD.height;
  if (localY < WORLD.height * 0.68) {
    flap();
  } else {
    dropPoop();
  }
});

startButton.addEventListener("click", resetGame);
restartButton.addEventListener("click", resetGame);
pauseButton.addEventListener("click", () => {
  if (!state.running) {
    return;
  }

  state.paused = !state.paused;
});

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    flap();
  }
  if (event.code === "ArrowDown") {
    event.preventDefault();
    dropPoop();
  }
  if (event.code === "KeyP" && state.running) {
    state.paused = !state.paused;
  }
});

resetGame();
state.running = false;
startOverlay.classList.remove("hidden");
requestAnimationFrame(gameLoop);
