import * as THREE from "https://unpkg.com/three@0.160.1/build/three.module.js";
import { pickBots } from "./emojiRoster.js";

const TRACK_WIDTH = 16;
const HALF_TRACK = TRACK_WIDTH * 0.5;
const GOAL_DISTANCE = 520;
const BOTS_PER_ROUND = 7;
const ROUND_BREAK_MS = 2700;

const LANE_POINTS = [-6, -4, -2, 0, 2, 4, 6];

const EVENTS = [
    {
        name: "Turbo Solar",
        duration: 5600,
        apply: (state) => {
            state.globalSpeed += 0.9;
        }
    },
    {
        name: "Niebla Neon",
        duration: 5000,
        apply: (state) => {
            state.fogLevel += 0.01;
        }
    },
    {
        name: "Campo Magnetico",
        duration: 5200,
        apply: (state) => {
            state.pickupBoost += 0.3;
        }
    },
    {
        name: "Piso Gel",
        duration: 4800,
        apply: (state) => {
            state.stabilityPenalty += 0.35;
        }
    }
];

function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function formatClock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const minutes = String(Math.floor(total / 60)).padStart(2, "0");
    const seconds = String(total % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
}

function distance2d(ax, az, bx, bz) {
    return Math.hypot(ax - bx, az - bz);
}

function weightedPick(items) {
    const total = items.reduce((acc, item) => acc + item.weight, 0);
    let roll = Math.random() * total;
    for (const item of items) {
        roll -= item.weight;
        if (roll <= 0) {
            return item.value;
        }
    }
    return items[items.length - 1].value;
}

function makeEmojiSprite(emoji, size = 1.15, halo = "rgba(255,255,255,0.1)") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "164px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, 128, 136);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(size, size, 1);
    return sprite;
}

function createBot(emoji, index) {
    return {
        id: `${emoji}-${Date.now()}-${index}`,
        emoji,
        x: randomBetween(-5.5, 5.5),
        z: index * -1.6,
        vx: 0,
        speed: randomBetween(4.8, 6.2),
        maxSpeed: randomBetween(7.1, 9.2),
        hp: 100,
        energy: 0,
        alive: true,
        wins: 0,
        auraColor: new THREE.Color().setHSL(Math.random(), 0.8, 0.58),
        stunMs: 0,
        boostMs: 0,
        slowMs: 0,
        targetX: randomBetween(-4, 4),
        decisionMs: 0,
        dodgeMs: 0,
        nextDuelMs: randomBetween(850, 1450),
        traits: {
            aggression: randomBetween(0.25, 0.95),
            caution: randomBetween(0.2, 0.95),
            greed: randomBetween(0.25, 0.95),
            focus: randomBetween(0.35, 0.98),
            chaos: randomBetween(0.1, 0.48)
        },
        model: null,
        emojiSprite: null,
        auraMesh: null
    };
}

function createPickup(zStart) {
    const type = weightedPick([
        { value: "energy", weight: 4.5 },
        { value: "boost", weight: 3 },
        { value: "heal", weight: 2 }
    ]);

    const spec = {
        energy: { emoji: "✨", radius: 0.45, value: 16 },
        boost: { emoji: "⚡", radius: 0.46, value: 2200 },
        heal: { emoji: "💚", radius: 0.42, value: 19 }
    }[type];

    return {
        kind: "pickup",
        type,
        emoji: spec.emoji,
        x: randomBetween(-HALF_TRACK + 1.1, HALF_TRACK - 1.1),
        z: zStart + randomBetween(18, 36),
        radius: spec.radius,
        value: spec.value,
        visual: null,
        wobble: randomBetween(0, Math.PI * 2)
    };
}

function createHazard(zStart) {
    const type = weightedPick([
        { value: "bomb", weight: 3.6 },
        { value: "ice", weight: 2.8 },
        { value: "void", weight: 2 }
    ]);

    const spec = {
        bomb: { emoji: "💣", radius: 0.52, dmg: 21, slow: 1400 },
        ice: { emoji: "🧊", radius: 0.5, dmg: 11, slow: 2400 },
        void: { emoji: "🕳️", radius: 0.56, dmg: 17, slow: 1700 }
    }[type];

    return {
        kind: "hazard",
        type,
        emoji: spec.emoji,
        x: randomBetween(-HALF_TRACK + 1, HALF_TRACK - 1),
        z: zStart + randomBetween(18, 44),
        radius: spec.radius,
        damage: spec.dmg,
        slowMs: spec.slow,
        visual: null,
        spin: randomBetween(0, Math.PI * 2)
    };
}

export class HyperEmojiLeague {
    constructor(canvas, ui) {
        this.canvas = canvas;
        this.ui = ui;

        this.round = 1;
        this.season = 1;
        this.lastRoster = [];
        this.scores = new Map();

        this.bots = [];
        this.props = [];
        this.logs = [];

        this.spawnTimer = 0;
        this.eventTimer = 0;
        this.eventDuration = 0;
        this.roundStartMs = performance.now();
        this.pauseUntil = 0;

        this.state = {
            globalSpeed: 0,
            fogLevel: 0,
            pickupBoost: 0,
            stabilityPenalty: 0,
            eventName: "Inicio limpio"
        };

        this.init3d();
        this.resize();
        this.startRound();
    }

    init3d() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x08153a);
        this.scene.fog = new THREE.FogExp2(0x08153a, 0.015);

        this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
        this.camera.position.set(0, 8.2, -12);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.renderer.shadowMap.enabled = true;

        const hemi = new THREE.HemisphereLight(0xb2e6ff, 0x030a1f, 0.95);
        this.scene.add(hemi);

        this.keyLight = new THREE.DirectionalLight(0xfff2d0, 1.15);
        this.keyLight.position.set(6, 14, -4);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.scene.add(this.keyLight);

        this.fillA = new THREE.PointLight(0x26ffe8, 0.8, 120);
        this.fillA.position.set(-7, 3, -2);
        this.scene.add(this.fillA);

        this.fillB = new THREE.PointLight(0xff6a81, 0.8, 120);
        this.fillB.position.set(7, 3, 12);
        this.scene.add(this.fillB);

        this.buildTrack();
    }

    buildTrack() {
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(TRACK_WIDTH + 9, 1400),
            new THREE.MeshStandardMaterial({ color: 0x143069, roughness: 0.8, metalness: 0.04 })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.z = 520;
        floor.receiveShadow = true;
        this.scene.add(floor);

        const sideMaterial = new THREE.MeshStandardMaterial({ color: 0xff7f66, roughness: 0.45, emissive: 0x5a1a0f });
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 1400), sideMaterial);
        left.position.set(-HALF_TRACK - 0.8, 0.18, 520);
        const right = left.clone();
        right.position.x = HALF_TRACK + 0.8;

        this.scene.add(left, right);

        const glowMat = new THREE.MeshBasicMaterial({ color: 0x27ffe6 });
        for (let z = -20; z <= 1120; z += 6) {
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 2.3), glowMat);
            stripe.position.set(0, 0.04, z);
            this.scene.add(stripe);
        }

        const grid = new THREE.GridHelper(60, 48, 0x75c5ff, 0x19427f);
        grid.position.y = 0.01;
        this.scene.add(grid);
    }

    resize() {
        const width = this.canvas.clientWidth || this.canvas.parentElement.clientWidth;
        const height = this.canvas.clientHeight || this.canvas.parentElement.clientHeight;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    destroyActors() {
        for (const bot of this.bots) {
            if (bot.model) this.scene.remove(bot.model);
        }
        for (const prop of this.props) {
            if (prop.visual) this.scene.remove(prop.visual);
        }
    }

    createBotVisual(bot) {
        const group = new THREE.Group();

        const aura = new THREE.Mesh(
            new THREE.CircleGeometry(0.58, 24),
            new THREE.MeshBasicMaterial({
                color: bot.auraColor,
                transparent: true,
                opacity: 0.35
            })
        );
        aura.rotation.x = -Math.PI / 2;
        aura.position.y = 0.02;
        group.add(aura);

        const body = new THREE.Mesh(
            new THREE.SphereGeometry(0.34, 16, 16),
            new THREE.MeshStandardMaterial({
                color: bot.auraColor.clone().offsetHSL(0, 0, -0.1),
                roughness: 0.38,
                metalness: 0.08,
                emissive: bot.auraColor.clone().multiplyScalar(0.25)
            })
        );
        body.position.y = 0.34;
        body.castShadow = true;
        group.add(body);

        const emoji = makeEmojiSprite(bot.emoji, 0.94, "rgba(255,255,255,0.16)");
        emoji.position.y = 0.97;
        group.add(emoji);

        group.position.set(bot.x, 0, bot.z);
        bot.model = group;
        bot.emojiSprite = emoji;
        bot.auraMesh = aura;
        this.scene.add(group);
    }

    createPropVisual(prop) {
        const sprite = makeEmojiSprite(
            prop.emoji,
            prop.kind === "pickup" ? 0.78 : 0.9,
            prop.kind === "pickup" ? "rgba(39,255,210,0.25)" : "rgba(255,109,138,0.28)"
        );
        sprite.position.set(prop.x, 0.72, prop.z);
        prop.visual = sprite;
        this.scene.add(sprite);
    }

    startRound() {
        this.destroyActors();

        const roster = pickBots(BOTS_PER_ROUND, this.lastRoster);
        this.lastRoster = roster.slice();

        this.bots = roster.map((emoji, idx) => {
            const bot = createBot(emoji, idx);
            bot.wins = this.scores.get(emoji) || 0;
            this.createBotVisual(bot);
            return bot;
        });

        this.props = [];
        this.logs = [];
        this.spawnTimer = 0;
        this.eventTimer = 0;
        this.eventDuration = randomBetween(4200, 5600);
        this.roundStartMs = performance.now();
        this.pauseUntil = 0;

        this.state.globalSpeed = 0;
        this.state.fogLevel = 0;
        this.state.pickupBoost = 0;
        this.state.stabilityPenalty = 0;
        this.state.eventName = "Arranque limpio";

        this.pushLog(`Ronda ${this.round}: salen ${this.bots.map((b) => b.emoji).join(" ")}`);
        this.triggerEvent();
    }

    triggerEvent() {
        this.state.globalSpeed = 0;
        this.state.fogLevel = 0;
        this.state.pickupBoost = 0;
        this.state.stabilityPenalty = 0;

        const event = EVENTS[Math.floor(Math.random() * EVENTS.length)];
        event.apply(this.state);
        this.state.eventName = event.name;
        this.eventDuration = event.duration;
        this.eventTimer = 0;

        this.pushLog(`Evento: ${event.name}`);
    }

    pushLog(text) {
        this.logs.unshift(text);
        if (this.logs.length > 10) this.logs.length = 10;
    }

    spawnProps(dtMs) {
        this.spawnTimer += dtMs;
        const alive = this.bots.filter((bot) => bot.alive);
        if (!alive.length) return;

        const leaderZ = Math.max(...alive.map((bot) => bot.z));
        const desiredDelay = 540 - this.state.globalSpeed * 42;

        while (this.spawnTimer > desiredDelay) {
            this.spawnTimer -= desiredDelay;
            const kind = weightedPick([
                { value: "pickup", weight: 6 + this.state.pickupBoost * 4 },
                { value: "hazard", weight: 5 }
            ]);
            const prop = kind === "pickup" ? createPickup(leaderZ) : createHazard(leaderZ);
            this.createPropVisual(prop);
            this.props.push(prop);
        }

        const clearBefore = leaderZ - 25;
        this.props = this.props.filter((prop) => {
            if (prop.z >= clearBefore) return true;
            if (prop.visual) this.scene.remove(prop.visual);
            return false;
        });
    }

    estimateLaneRisk(bot, laneX, lookAhead) {
        let risk = 0;
        let reward = 0;

        for (const prop of this.props) {
            const laneGap = Math.abs(prop.x - laneX);
            if (laneGap > 1.4) continue;

            const dz = prop.z - bot.z;
            if (dz < -3 || dz > lookAhead) continue;

            const distanceFactor = 1 - clamp(dz / lookAhead, 0, 1);
            if (prop.kind === "hazard") {
                risk += (20 + (prop.damage || 8)) * distanceFactor;
            } else {
                reward += 26 * distanceFactor;
            }
        }

        for (const other of this.bots) {
            if (!other.alive || other.id === bot.id) continue;
            const dz = other.z - bot.z;
            if (Math.abs(dz) > 5) continue;
            const dx = Math.abs(other.x - laneX);
            if (dx < 0.9) {
                risk += 8;
            }
        }

        return { risk, reward };
    }

    runAi(bot, dtMs) {
        bot.decisionMs -= dtMs;
        if (bot.decisionMs > 0) return;

        const lookAhead = 26 + bot.traits.focus * 16;
        const options = [];

        for (const laneX of LANE_POINTS) {
            const { risk, reward } = this.estimateLaneRisk(bot, laneX, lookAhead);
            const progression = (laneX === 0 ? 8 : 6) + (7 - Math.abs(laneX)) * 0.3;
            const chaosWobble = randomBetween(-10, 10) * bot.traits.chaos;
            const laneScore =
                progression +
                reward * bot.traits.greed -
                risk * bot.traits.caution +
                chaosWobble;
            options.push({ laneX, laneScore });
        }

        options.sort((a, b) => b.laneScore - a.laneScore);
        bot.targetX = options[0].laneX;

        if (Math.random() < bot.traits.chaos * 0.2) {
            bot.targetX = options[Math.floor(Math.random() * options.length)].laneX;
        }

        bot.decisionMs = randomBetween(280, 580);
    }

    updateBot(bot, dtMs) {
        if (!bot.alive) return;

        this.runAi(bot, dtMs);

        if (bot.stunMs > 0) bot.stunMs -= dtMs;
        if (bot.boostMs > 0) bot.boostMs -= dtMs;
        if (bot.slowMs > 0) bot.slowMs -= dtMs;

        const dir = clamp(bot.targetX - bot.x, -1, 1);
        const grip = 1 - this.state.stabilityPenalty * 0.4;
        bot.vx += dir * 0.045 * grip;
        bot.vx *= 0.87;
        bot.x = clamp(bot.x + bot.vx, -HALF_TRACK + 0.7, HALF_TRACK - 0.7);

        let speed = bot.speed + this.state.globalSpeed + bot.energy * 0.009;
        if (bot.boostMs > 0) speed += 1.5;
        if (bot.slowMs > 0) speed -= 1.45;
        if (bot.stunMs > 0) speed *= 0.16;

        speed = clamp(speed, 1.4, bot.maxSpeed);
        bot.z += (dtMs / 1000) * speed;

        if (bot.model) {
            bot.model.position.set(bot.x, 0, bot.z);
            const sway = Math.sin(performance.now() * 0.01 + bot.z * 0.15) * 0.08;
            bot.model.position.y = 0.02 + Math.abs(sway) * 0.35;
            bot.model.rotation.y = bot.vx * 1.8;
            bot.emojiSprite.scale.setScalar(0.94 + Math.abs(sway) * 0.15);
            bot.auraMesh.material.opacity = bot.alive ? 0.32 + bot.energy * 0.002 : 0.08;
        }
    }

    processPropCollisions(bot) {
        for (let i = this.props.length - 1; i >= 0; i -= 1) {
            const prop = this.props[i];
            const hit = distance2d(bot.x, bot.z, prop.x, prop.z) < prop.radius + 0.54;
            if (!hit) continue;

            if (prop.kind === "pickup") {
                if (prop.type === "energy") {
                    bot.energy = clamp(bot.energy + prop.value, 0, 80);
                } else if (prop.type === "boost") {
                    bot.boostMs = Math.max(bot.boostMs, prop.value);
                } else if (prop.type === "heal") {
                    bot.hp = clamp(bot.hp + prop.value, 0, 100);
                }
                this.pushLog(`${bot.emoji} toma ${prop.emoji}`);
            } else {
                bot.hp = clamp(bot.hp - prop.damage, 0, 100);
                bot.slowMs = Math.max(bot.slowMs, prop.slowMs);
                bot.stunMs = Math.max(bot.stunMs, 220);
                this.pushLog(`${bot.emoji} cae en ${prop.emoji}`);
            }

            if (prop.visual) this.scene.remove(prop.visual);
            this.props.splice(i, 1);
        }
    }

    processDuels(dtMs) {
        const alive = this.bots.filter((bot) => bot.alive);

        for (const bot of alive) {
            bot.nextDuelMs -= dtMs;
            if (bot.nextDuelMs > 0 || bot.stunMs > 0) continue;

            bot.nextDuelMs = randomBetween(800, 1600);

            const rival = alive.find((other) => {
                if (other.id === bot.id) return false;
                const closeEnough = distance2d(bot.x, bot.z, other.x, other.z) < 1.15;
                return closeEnough;
            });

            if (!rival) continue;

            const chance = 0.25 + bot.traits.aggression * 0.6;
            if (Math.random() > chance) continue;

            const dmg = 8 + bot.traits.aggression * 11;
            rival.hp = clamp(rival.hp - dmg, 0, 100);
            rival.stunMs = Math.max(rival.stunMs, 260 + bot.traits.aggression * 240);
            rival.vx += randomBetween(-0.22, 0.22);

            this.pushLog(`${bot.emoji} golpea a ${rival.emoji}`);
        }
    }

    processEliminations() {
        for (const bot of this.bots) {
            if (!bot.alive) continue;
            if (bot.hp > 0) continue;

            bot.alive = false;
            if (bot.model) {
                bot.model.position.y = -0.8;
                bot.auraMesh.material.opacity = 0.06;
            }
            this.pushLog(`${bot.emoji} queda fuera`);
        }
    }

    updatePropsAnimation(nowMs) {
        for (const prop of this.props) {
            if (!prop.visual) continue;
            const bob = Math.sin(nowMs * 0.003 + prop.wobble) * 0.1;
            prop.visual.position.y = 0.75 + bob;
            prop.visual.material.opacity = prop.kind === "pickup" ? 0.95 : 0.88;

            if (prop.kind === "hazard") {
                prop.spin += 0.02;
                prop.visual.material.rotation = prop.spin;
            }
        }
    }

    updateCamera(nowMs) {
        const alive = this.bots.filter((bot) => bot.alive);
        if (!alive.length) return;

        const leader = alive.reduce((best, bot) => (bot.z > best.z ? bot : best), alive[0]);
        const centerX = alive.reduce((sum, bot) => sum + bot.x, 0) / alive.length;
        const centerZ = alive.reduce((sum, bot) => sum + bot.z, 0) / alive.length;

        const targetPos = new THREE.Vector3(centerX * 0.55, 8.5 + alive.length * 0.14, centerZ - 13);
        this.camera.position.lerp(targetPos, 0.07);
        this.camera.lookAt(centerX * 0.42, 0.8, centerZ + 8);

        this.fillA.position.z = centerZ - 4;
        this.fillB.position.z = centerZ + 10;
        this.keyLight.position.x = Math.sin(nowMs * 0.0006) * 7;

        this.scene.fog.density = 0.015 + this.state.fogLevel;

        if (leader.z > GOAL_DISTANCE && !this.pauseUntil) {
            this.endRound(leader, "meta alcanzada");
        }
    }

    endRound(winner, reason) {
        if (this.pauseUntil) return;

        const nextWins = (this.scores.get(winner.emoji) || 0) + 1;
        this.scores.set(winner.emoji, nextWins);
        winner.wins = nextWins;

        this.ui.setWinner(`${winner.emoji} gana por ${reason}`);
        this.pushLog(`${winner.emoji} domina la ronda`);

        this.pauseUntil = performance.now() + ROUND_BREAK_MS;
    }

    tick(dtMs, nowMs) {
        if (this.pauseUntil) {
            this.renderer.render(this.scene, this.camera);
            if (nowMs >= this.pauseUntil) {
                this.ui.setWinner("");
                this.round += 1;
                if (this.round % 8 === 0) {
                    this.season += 1;
                    this.round = 1;
                    this.pushLog(`Nueva temporada ${this.season}`);
                }
                this.startRound();
            }
            return;
        }

        this.eventTimer += dtMs;
        if (this.eventTimer >= this.eventDuration) {
            this.triggerEvent();
        }

        this.spawnProps(dtMs);

        for (const bot of this.bots) {
            this.updateBot(bot, dtMs);
            if (bot.alive) this.processPropCollisions(bot);
        }

        this.processDuels(dtMs);
        this.processEliminations();

        const alive = this.bots.filter((bot) => bot.alive);
        if (alive.length === 1) {
            this.endRound(alive[0], "ultima unidad");
        } else if (alive.length === 0) {
            const backup = this.bots[Math.floor(Math.random() * this.bots.length)];
            this.endRound(backup, "caos total");
        }

        this.updatePropsAnimation(nowMs);
        this.updateCamera(nowMs);
        this.updateUi(nowMs);
        this.renderer.render(this.scene, this.camera);
    }

    updateUi(nowMs) {
        const alive = this.bots.filter((bot) => bot.alive);
        const sorted = this.bots
            .slice()
            .sort((a, b) => {
                if (a.alive !== b.alive) return Number(b.alive) - Number(a.alive);
                return b.z - a.z;
            });

        const leader = sorted[0];
        const packSpeed = alive.length
            ? `${(alive.reduce((sum, bot) => sum + bot.speed, 0) / alive.length).toFixed(1)} u/s`
            : "0.0 u/s";

        this.ui.setHeader({
            round: this.round,
            season: this.season,
            alive: alive.length,
            time: formatClock(nowMs - this.roundStartMs),
            pace: packSpeed,
            leader: leader ? `${leader.emoji} ${Math.floor(leader.z)}m` : "--",
            eventName: this.state.eventName
        });

        this.ui.setBoard(
            sorted.map((bot) => ({
                emoji: bot.emoji,
                hp: Math.floor(bot.hp),
                energy: Math.floor(bot.energy),
                alive: bot.alive,
                wins: this.scores.get(bot.emoji) || 0
            }))
        );

        this.ui.setLogs(this.logs);
    }
}
