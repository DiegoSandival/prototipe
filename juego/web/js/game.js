import * as THREE from "https://unpkg.com/three@0.160.1/build/three.module.js";
import { pickRoster } from "./emojiPool.js";

const WORLD_WIDTH = 14;
const START_LINE = 2;
const PLAYER_RADIUS = 0.52;
const BASE_SPEED = 3.6;
const ROUND_COOLDOWN_MS = 2600;
const DUEL_COOLDOWN_MS = 700;

const EVENT_BOOK = [
    {
        label: "Lluvia de meteoritos",
        duration: 5600,
        apply: (state) => {
            state.spawnRateBoost = 1.7;
        }
    },
    {
        label: "Corriente turbo",
        duration: 4300,
        apply: (state) => {
            state.globalSpeedBonus = 1.25;
        }
    },
    {
        label: "Niebla inestable",
        duration: 4200,
        apply: (state) => {
            state.fogBoost = 0.024;
        }
    },
    {
        label: "Pista resbalosa",
        duration: 4200,
        apply: (state) => {
            state.gripPenalty = 0.5;
        }
    }
];

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}

function weightedPick(options) {
    const total = options.reduce((acc, option) => acc + option.w, 0);
    let roll = Math.random() * total;
    for (const option of options) {
        roll -= option.w;
        if (roll <= 0) return option.value;
    }
    return options[options.length - 1].value;
}

function createPalette() {
    return [
        "#f4a261",
        "#e76f51",
        "#ffd166",
        "#2a9d8f",
        "#90be6d",
        "#118ab2"
    ];
}

function hexToInt(hex) {
    return Number.parseInt(hex.replace("#", ""), 16);
}

function makeEmojiSprite(emoji, size = 1.4, bg = "rgba(0,0,0,0.25)") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "168px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, 128, 138);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(size, size, 1);
    return sprite;
}

function buildPlayer(emoji, index, colors) {
    const laneX = -WORLD_WIDTH * 0.34 + index * (WORLD_WIDTH * 0.23);
    return {
        id: `${emoji}-${Date.now()}-${index}`,
        emoji,
        color: colors[index % colors.length],
        x: laneX,
        vx: 0,
        progress: START_LINE,
        speed: randomBetween(BASE_SPEED - 0.7, BASE_SPEED + 0.65),
        hp: 100,
        alive: true,
        wins: 0,
        collisions: 0,
        dodgeChain: 0,
        visual: null,
        ai: {
            reaction: randomBetween(0.62, 0.96),
            bravery: randomBetween(0.35, 0.95),
            chaos: randomBetween(0.08, 0.36),
            focus: randomBetween(0.52, 0.97),
            lanePreference: randomBetween(-0.8, 0.8)
        }
    };
}

function buildObstacle(baseProgress) {
    const type = weightedPick([
        { value: "rock", w: 4 },
        { value: "mine", w: 2.8 },
        { value: "goo", w: 2 }
    ]);

    const template = {
        rock: { emoji: "🪨", radius: 0.45, damage: 24, speedMult: 0.92 },
        mine: { emoji: "💣", radius: 0.4, damage: 34, speedMult: 0.8 },
        goo: { emoji: "🌀", radius: 0.48, damage: 17, speedMult: 0.72 }
    }[type];

    return {
        type,
        x: randomBetween(-WORLD_WIDTH * 0.44, WORLD_WIDTH * 0.44),
        progress: baseProgress,
        radius: template.radius,
        damage: template.damage,
        speedMult: template.speedMult,
        emoji: template.emoji,
        spin: randomBetween(0, Math.PI * 2),
        visual: null
    };
}

function distance2d(a, b) {
    const dx = a.x - b.x;
    const dz = a.progress - b.progress;
    return Math.hypot(dx, dz);
}

export class EmojiArena {
    constructor(canvas, ui) {
        this.canvas = canvas;
        this.ui = ui;
        this.palette = createPalette();

        this.players = [];
        this.obstacles = [];
        this.effects = [];
        this.logs = [];

        this.spawnTick = 0;
        this.eventTick = 0;
        this.roundStartAt = performance.now();
        this.round = 1;
        this.lastRoster = [];
        this.scoreByEmoji = new Map();
        this.duelCooldowns = new Map();
        this.roundResetTimer = null;

        this.state = {
            spawnRateBoost: 1,
            globalSpeedBonus: 0,
            fogBoost: 0,
            gripPenalty: 0,
            eventName: "Calentando motores"
        };

        this.init3d();
        this.resize();
        this.startNewRound();
    }

    init3d() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0f2230);
        this.scene.fog = new THREE.FogExp2(0x0f2230, 0.015);

        this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 280);
        this.camera.position.set(0, 6.2, -6);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.renderer.shadowMap.enabled = true;

        const hemi = new THREE.HemisphereLight(0xaed4ff, 0x0d1722, 0.95);
        this.scene.add(hemi);

        this.keyLight = new THREE.DirectionalLight(0xfff2d3, 1.2);
        this.keyLight.position.set(7, 12, 4);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.scene.add(this.keyLight);

        this.rimLight = new THREE.PointLight(0x66ccff, 0.6, 36);
        this.rimLight.position.set(0, 5, -8);
        this.scene.add(this.rimLight);

        this.createTrack();
    }

    createTrack() {
        const road = new THREE.Mesh(
            new THREE.PlaneGeometry(WORLD_WIDTH + 3, 900),
            new THREE.MeshStandardMaterial({ color: 0x1a3240, roughness: 0.9, metalness: 0.03 })
        );
        road.rotation.x = -Math.PI / 2;
        road.position.y = 0;
        road.position.z = 220;
        road.receiveShadow = true;
        this.scene.add(road);

        const borderMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.55 });
        const leftBorder = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 900), borderMat);
        leftBorder.position.set(-WORLD_WIDTH / 2 - 0.72, 0.1, 220);
        const rightBorder = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 900), borderMat);
        rightBorder.position.set(WORLD_WIDTH / 2 + 0.72, 0.1, 220);
        this.scene.add(leftBorder, rightBorder);

        const grid = new THREE.GridHelper(130, 64, 0x4f778f, 0x264657);
        grid.position.y = 0.01;
        this.scene.add(grid);

        for (let z = -20; z <= 460; z += 8) {
            const dash = new THREE.Mesh(
                new THREE.BoxGeometry(0.24, 0.03, 2),
                new THREE.MeshBasicMaterial({ color: 0xf6d896 })
            );
            dash.position.set(0, 0.04, z);
            this.scene.add(dash);
        }
    }

    resize() {
        const w = this.canvas.clientWidth || this.canvas.parentElement.clientWidth;
        const h = this.canvas.clientHeight || this.canvas.parentElement.clientHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    clearActors() {
        this.players.forEach((player) => {
            if (player.visual) this.scene.remove(player.visual);
        });
        this.obstacles.forEach((obs) => {
            if (obs.visual) this.scene.remove(obs.visual);
        });
    }

    buildPlayerVisual(player) {
        const group = new THREE.Group();

        const aura = new THREE.Mesh(
            new THREE.CircleGeometry(0.54, 22),
            new THREE.MeshBasicMaterial({ color: hexToInt(player.color), transparent: true, opacity: 0.35 })
        );
        aura.rotation.x = -Math.PI / 2;
        aura.position.y = 0.02;
        group.add(aura);

        const emoji = makeEmojiSprite(player.emoji, 1.14);
        emoji.position.y = 0.8;
        group.add(emoji);

        group.position.set(player.x, 0, player.progress);
        player.visual = group;
        this.scene.add(group);
    }

    buildObstacleVisual(obstacle) {
        const group = new THREE.Group();
        const badge = makeEmojiSprite(obstacle.emoji, 0.96, "rgba(20,20,20,0.3)");
        badge.position.y = 0.65;
        group.add(badge);
        group.position.set(obstacle.x, 0, obstacle.progress);
        obstacle.visual = group;
        this.scene.add(group);
    }

    startNewRound() {
        this.clearActors();

        const roster = pickRoster(this.lastRoster);
        this.lastRoster = roster.slice();

        this.players = roster.map((emoji, index) => {
            const player = buildPlayer(emoji, index, this.palette);
            player.wins = this.scoreByEmoji.get(emoji) || 0;
            this.buildPlayerVisual(player);
            return player;
        });

        this.obstacles = [];
        this.effects = [];
        this.logs = [];
        this.state.spawnRateBoost = 1;
        this.state.globalSpeedBonus = 0;
        this.state.fogBoost = 0;
        this.state.gripPenalty = 0;
        this.state.eventName = "Inicio limpio";
        this.roundStartAt = performance.now();
        this.spawnTick = 0;
        this.eventTick = 0;
        this.duelCooldowns.clear();

        this.addLog(`Ronda ${this.round}: ${roster.join(" vs ")}`);
        this.ui.setWinnerBanner("");
        this.syncUI();
    }

    addLog(text) {
        this.logs.unshift(text);
        this.logs = this.logs.slice(0, 10);
        this.ui.setLogs(this.logs);
    }

    triggerRandomEvent() {
        const event = EVENT_BOOK[Math.floor(Math.random() * EVENT_BOOK.length)];
        this.state.spawnRateBoost = 1;
        this.state.globalSpeedBonus = 0;
        this.state.fogBoost = 0;
        this.state.gripPenalty = 0;

        event.apply(this.state);
        this.state.eventName = event.label;
        this.effects.push({ until: performance.now() + event.duration });
        this.addLog(`Evento: ${event.label}`);
    }

    updateEffects(now) {
        this.effects = this.effects.filter((effect) => effect.until > now);
        if (this.effects.length === 0) {
            this.state.spawnRateBoost = 1;
            this.state.globalSpeedBonus = 0;
            this.state.fogBoost = 0;
            this.state.gripPenalty = 0;
            this.state.eventName = "Ritmo normal";
        }
        this.scene.fog.density = 0.015 + this.state.fogBoost;
    }

    spawnObstacles(deltaMs) {
        const alive = this.players.filter((p) => p.alive);
        if (alive.length <= 1) return;

        this.spawnTick += deltaMs;
        const threshold = 450 / this.state.spawnRateBoost;
        if (this.spawnTick < threshold) return;

        this.spawnTick = 0;
        const leadProgress = Math.max(...alive.map((p) => p.progress));
        const cluster = Math.random() < 0.28 ? 2 : 1;

        for (let i = 0; i < cluster; i += 1) {
            const obstacle = buildObstacle(leadProgress + randomBetween(12, 22) + i * 2.5);
            this.buildObstacleVisual(obstacle);
            this.obstacles.push(obstacle);
        }
    }

    chooseLaneDelta(player) {
        const lookAhead = 8 + player.ai.reaction * 9;
        const nearby = this.obstacles.filter((obs) => {
            const dz = obs.progress - player.progress;
            return dz > 0 && dz < lookAhead;
        });

        let steer = player.ai.lanePreference * 1.2;
        nearby.forEach((obs) => {
            const dz = obs.progress - player.progress;
            const lateral = player.x - obs.x;
            const riskBand = obs.radius + PLAYER_RADIUS + 0.28;
            if (Math.abs(lateral) < riskBand) {
                const force = (1 - dz / lookAhead) * (2.4 + obs.damage * 0.03);
                steer += (lateral >= 0 ? 1 : -1) * force;
            }
        });

        if (Math.random() < player.ai.chaos * 0.05) {
            steer += randomBetween(-3.5, 3.5);
        }
        return steer;
    }

    updatePlayers(deltaSeconds, now) {
        const gripFactor = 1 - this.state.gripPenalty;
        this.players.forEach((player) => {
            if (!player.alive) {
                if (player.visual) player.visual.rotation.z = -Math.PI / 2;
                return;
            }

            const steer = this.chooseLaneDelta(player);
            const targetVx = clamp(steer * 0.78, -5.4, 5.4);
            player.vx += (targetVx - player.vx) * deltaSeconds * (4.2 * gripFactor + 0.8);
            player.x += player.vx * deltaSeconds;
            player.x = clamp(player.x, -WORLD_WIDTH * 0.47, WORLD_WIDTH * 0.47);

            let tacticalBoost = 1 + player.ai.bravery * 0.16;
            if (player.hp < 45) tacticalBoost -= (1 - player.ai.focus) * 0.2;
            if (Math.abs(player.vx) > 3.6) tacticalBoost -= 0.08;

            const speed = player.speed + this.state.globalSpeedBonus;
            player.progress += speed * tacticalBoost * deltaSeconds;

            if (Math.random() < 0.009 + player.ai.focus * 0.003) {
                player.dodgeChain += 1;
                if (player.dodgeChain >= 8) {
                    player.hp = clamp(player.hp + 4, 0, 100);
                    player.dodgeChain = 0;
                }
            }

            if (player.visual) {
                player.visual.position.set(player.x, 0, player.progress);
                player.visual.rotation.y = Math.sin(now * 0.005 + player.progress) * 0.2;
                const pulse = 1 + Math.sin(now * 0.008 + player.progress) * 0.08;
                player.visual.scale.set(pulse, pulse, pulse);
            }
        });
    }

    resolveCollisions() {
        this.players.forEach((player) => {
            if (!player.alive) return;

            this.obstacles.forEach((obs) => {
                if (distance2d(player, obs) < obs.radius + PLAYER_RADIUS) {
                    player.collisions += 1;
                    player.hp -= obs.damage;
                    player.progress -= 0.8;
                    player.vx += randomBetween(-2.6, 2.6);
                    player.speed = Math.max(BASE_SPEED * 0.78, player.speed * obs.speedMult);

                    obs.progress = -999;
                    this.addLog(`${player.emoji} golpea ${obs.emoji} y queda con ${Math.max(0, Math.floor(player.hp))} HP`);
                }
            });

            if (player.hp <= 0 && player.alive) {
                player.alive = false;
                this.addLog(`${player.emoji} queda fuera de la ronda`);
            }
        });

        const lead = Math.max(...this.players.map((p) => p.progress));
        this.obstacles = this.obstacles.filter((obs) => {
            const visible = obs.progress > lead - 10 && obs.progress < lead + 36;
            if (!visible && obs.visual) this.scene.remove(obs.visual);
            return visible;
        });
    }

    resolvePlayerInteractions(now) {
        const alive = this.players.filter((player) => player.alive);

        for (let i = 0; i < alive.length; i += 1) {
            for (let j = i + 1; j < alive.length; j += 1) {
                const a = alive[i];
                const b = alive[j];
                const hitDistance = PLAYER_RADIUS * 2.05;

                if (distance2d(a, b) >= hitDistance) continue;

                const key = `${a.id}|${b.id}`;
                const lastAt = this.duelCooldowns.get(key) || 0;
                if (now - lastAt < DUEL_COOLDOWN_MS) continue;

                this.duelCooldowns.set(key, now);

                const deltaX = a.x - b.x;
                const pushDir = deltaX === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(deltaX);
                const duelImpact = randomBetween(5, 10);

                a.hp = clamp(a.hp - duelImpact, 0, 100);
                b.hp = clamp(b.hp - duelImpact, 0, 100);

                a.vx += pushDir * randomBetween(0.8, 1.4);
                b.vx -= pushDir * randomBetween(0.8, 1.4);
                a.progress += randomBetween(0.08, 0.25);
                b.progress += randomBetween(0.08, 0.25);

                this.addLog(`${a.emoji} choca con ${b.emoji}. Duelo cuerpo a cuerpo`);

                if (a.hp <= 0 && a.alive) {
                    a.alive = false;
                    this.addLog(`${a.emoji} no resiste el duelo`);
                }
                if (b.hp <= 0 && b.alive) {
                    b.alive = false;
                    this.addLog(`${b.emoji} no resiste el duelo`);
                }
            }
        }
    }

    updateObstacleVisuals(now) {
        this.obstacles.forEach((obs) => {
            if (!obs.visual) return;
            obs.visual.position.set(obs.x, 0, obs.progress);
            obs.spin += 0.03;
            obs.visual.rotation.y = obs.spin;
            const wobble = 0.92 + Math.sin(now * 0.01 + obs.progress * 2.2) * 0.08;
            obs.visual.scale.set(wobble, wobble, wobble);
        });
    }

    checkRoundEnd() {
        const alive = this.players.filter((p) => p.alive);
        if (alive.length !== 1 || this.roundResetTimer) return;

        const winner = alive[0];
        winner.wins += 1;
        this.scoreByEmoji.set(winner.emoji, winner.wins);
        this.ui.setWinnerBanner(`${winner.emoji} sobrevive. Nueva parrilla en 2.6s`);
        this.addLog(`Ganador ronda ${this.round}: ${winner.emoji}`);

        this.roundResetTimer = setTimeout(() => {
            this.round += 1;
            this.roundResetTimer = null;
            this.startNewRound();
        }, ROUND_COOLDOWN_MS);
    }

    updateCamera(now) {
        const alive = this.players.filter((p) => p.alive);
        const focus = alive.length > 0 ? alive : this.players;

        const xs = focus.map((p) => p.x);
        const zs = focus.map((p) => p.progress);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minZ = Math.min(...zs);
        const maxZ = Math.max(...zs);

        const centerX = (minX + maxX) * 0.5;
        const centerZ = (minZ + maxZ) * 0.5;
        const spanX = Math.max(3.8, maxX - minX + 2.5);
        const spanZ = Math.max(4.8, maxZ - minZ + 4.5);

        const zoomFactor = clamp((spanX + spanZ) * 0.55, 4.8, 18);
        const camHeight = 5.4 + zoomFactor * 0.42;
        const camBack = 6.8 + spanZ * 0.92;

        const target = new THREE.Vector3(centerX, 0.75, centerZ + spanZ * 0.12);
        const camPos = new THREE.Vector3(centerX * 0.92, camHeight, centerZ - camBack);

        this.camera.position.lerp(camPos, 0.09);
        this.camera.lookAt(target);

        const desiredFov = clamp(54 + spanX * 2.8 + spanZ * 1.1, 58, 79);
        this.camera.fov += (desiredFov - this.camera.fov) * 0.07;
        this.camera.updateProjectionMatrix();

        this.rimLight.position.x = centerX * 0.8;
        this.rimLight.position.z = centerZ - 4;
        this.keyLight.intensity = 1.08 + Math.sin(now * 0.003) * 0.08;
    }

    syncUI() {
        const aliveCount = this.players.filter((p) => p.alive).length;
        const elapsedSec = Math.floor((performance.now() - this.roundStartAt) / 1000);
        this.ui.setHeader({
            round: this.round,
            alive: aliveCount,
            timer: elapsedSec,
            eventName: this.state.eventName
        });

        const board = this.players
            .slice()
            .sort((a, b) => (b.alive - a.alive) || b.progress - a.progress)
            .map((player) => ({
                emoji: player.emoji,
                hp: Math.max(0, Math.floor(player.hp)),
                progress: Math.max(0, Math.floor((player.progress - START_LINE) * 8)),
                alive: player.alive,
                wins: player.wins
            }));

        this.ui.setLeaderboard(board);
    }

    tick(deltaMs, now) {
        const deltaSeconds = deltaMs / 1000;
        this.updateEffects(now);

        this.eventTick += deltaMs;
        if (this.eventTick > 6200) {
            this.eventTick = 0;
            if (Math.random() < 0.58) this.triggerRandomEvent();
        }

        this.spawnObstacles(deltaMs);
        this.updatePlayers(deltaSeconds, now);
        this.updateObstacleVisuals(now);
        this.resolveCollisions();
        this.resolvePlayerInteractions(now);
        this.checkRoundEnd();
        this.updateCamera(now);
        this.syncUI();

        this.renderer.render(this.scene, this.camera);
    }
}
