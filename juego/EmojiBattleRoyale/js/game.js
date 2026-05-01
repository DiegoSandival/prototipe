import { pickRoster, randomAmmoEmoji, randomGrowthEmoji } from "./emojiPool.js";

const WORLD_W = 1800;
const WORLD_H = 1100;
const HALF_W = WORLD_W * 0.5;
const HALF_H = WORLD_H * 0.5;
const BOT_COUNT = 16;
const RESTART_DELAY = 3200;
const SHRINK_START = 12000;

function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function formatClock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
}

function makeBot(emoji, index) {
    const angle = (index / BOT_COUNT) * Math.PI * 2;
    return {
        id: `${emoji}-${Date.now()}-${index}`,
        emoji,
        x: Math.cos(angle) * randomBetween(120, 260),
        y: Math.sin(angle) * randomBetween(120, 260),
        vx: 0,
        vy: 0,
        hp: 100,
        alive: true,
        size: randomBetween(14, 18),
        mass: 1,
        speed: randomBetween(128, 166),
        ammo: 0,
        kills: 0,
        xp: 0,
        damageBonus: 0,
        cooldown: randomBetween(260, 900),
        targetId: null,
        targetPickupId: null,
        steerX: 0,
        steerY: 0,
        jitter: randomBetween(0, Math.PI * 2),
        traits: {
            aggression: randomBetween(0.2, 0.95),
            greed: randomBetween(0.25, 0.98),
            caution: randomBetween(0.22, 0.95),
            aim: randomBetween(0.4, 0.95),
            chaos: randomBetween(0.05, 0.45)
        },
        wins: 0
    };
}

function makePickup(kind, zoneRadius) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * zoneRadius;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (kind === "ammo") {
        return {
            id: `ammo-${Date.now()}-${Math.random()}`,
            kind,
            emoji: randomAmmoEmoji(),
            x,
            y,
            r: 10,
            value: 1
        };
    }

    return {
        id: `grow-${Date.now()}-${Math.random()}`,
        kind,
        emoji: randomGrowthEmoji(),
        x,
        y,
        r: 11,
        value: randomBetween(3, 6)
    };
}

export class EmojiBattleRoyale {
    constructor(canvas, ui) {
        this.canvas = canvas;
        this.ui = ui;
        this.ctx = canvas.getContext("2d");

        this.match = 1;
        this.roundStart = performance.now();
        this.lastRoster = [];
        this.wins = new Map();

        this.bots = [];
        this.pickups = [];
        this.projectiles = [];
        this.logs = [];

        this.zoneRadius = 560;
        this.spawnTimer = 0;
        this.phase = "calm";
        this.restartAt = 0;

        this.resize();
        this.resetMatch();
    }

    resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const w = this.canvas.clientWidth || this.canvas.parentElement.clientWidth;
        const h = this.canvas.clientHeight || this.canvas.parentElement.clientHeight;
        this.canvas.width = Math.floor(w * ratio);
        this.canvas.height = Math.floor(h * ratio);
        this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        this.viewW = w;
        this.viewH = h;
    }

    resetMatch() {
        const roster = pickRoster(BOT_COUNT, this.lastRoster);
        this.lastRoster = roster.slice();

        this.bots = roster.map((emoji, idx) => {
            const bot = makeBot(emoji, idx);
            bot.wins = this.wins.get(emoji) || 0;
            return bot;
        });

        this.pickups = [];
        this.projectiles = [];
        this.logs = [];
        this.zoneRadius = 560;
        this.spawnTimer = 0;
        this.phase = "calm";
        this.restartAt = 0;
        this.roundStart = performance.now();

        this.pushLog(`Partida ${this.match} inicia: ${roster.join(" ")}`);

        for (let i = 0; i < 42; i += 1) {
            this.pickups.push(makePickup(i % 3 === 0 ? "grow" : "ammo", this.zoneRadius * 0.92));
        }

        this.ui.setWinner("");
    }

    pushLog(text) {
        this.logs.unshift(text);
        if (this.logs.length > 12) this.logs.length = 12;
    }

    worldToScreen(x, y) {
        const scale = Math.min(this.viewW / WORLD_W, this.viewH / WORLD_H) * 0.96;
        const sx = this.viewW * 0.5 + x * scale;
        const sy = this.viewH * 0.5 + y * scale;
        return { sx, sy, scale };
    }

    findNearestPickup(bot, kind) {
        let best = null;
        let bestDist = Infinity;

        for (const pickup of this.pickups) {
            if (kind && pickup.kind !== kind) continue;
            const d = distance(bot, pickup);
            if (d < bestDist) {
                bestDist = d;
                best = pickup;
            }
        }

        return { best, bestDist };
    }

    findTargetEnemy(bot) {
        let best = null;
        let score = -Infinity;

        for (const enemy of this.bots) {
            if (!enemy.alive || enemy.id === bot.id) continue;

            const d = distance(bot, enemy);
            const close = 1 - clamp(d / 520, 0, 1);
            const weak = 1 - enemy.hp / 100;
            const heavyPenalty = enemy.size > bot.size + 8 ? -0.6 : 0;

            const value = close * 0.5 + weak * 0.45 + bot.traits.aggression * 0.3 + heavyPenalty;
            if (value > score) {
                score = value;
                best = enemy;
            }
        }

        return best;
    }

    steerToward(bot, x, y, weight = 1) {
        const dx = x - bot.x;
        const dy = y - bot.y;
        const mag = Math.hypot(dx, dy) || 1;
        bot.steerX += (dx / mag) * weight;
        bot.steerY += (dy / mag) * weight;
    }

    applyAi(bot, dt) {
        bot.steerX = 0;
        bot.steerY = 0;

        const nearestEnemy = this.findTargetEnemy(bot);
        const inZone = Math.hypot(bot.x, bot.y) <= this.zoneRadius - 20;

        if (!inZone) {
            this.steerToward(bot, 0, 0, 2.2);
        }

        const needAmmo = bot.ammo < 2;
        const wantGrowth = bot.size < 34 || bot.hp < 70;

        if (needAmmo) {
            const { best } = this.findNearestPickup(bot, "ammo");
            if (best) this.steerToward(bot, best.x, best.y, 1.8 + bot.traits.greed * 0.4);
        }

        if (wantGrowth) {
            const { best } = this.findNearestPickup(bot, "grow");
            if (best) this.steerToward(bot, best.x, best.y, 1.2 + bot.traits.greed * 0.5);
        }

        if (nearestEnemy) {
            const d = distance(bot, nearestEnemy);
            if (d < 280) {
                const push = bot.traits.aggression * 1.4 - bot.traits.caution * 0.9;
                if (push > 0) {
                    this.steerToward(bot, nearestEnemy.x, nearestEnemy.y, 1 + push);
                } else {
                    this.steerToward(bot, bot.x - (nearestEnemy.x - bot.x), bot.y - (nearestEnemy.y - bot.y), 1 + Math.abs(push));
                }
            }

            if (bot.ammo > 0 && bot.cooldown <= 0 && d < 320) {
                const shotChance = 0.35 + bot.traits.aggression * 0.45 + bot.traits.aim * 0.3;
                if (Math.random() < shotChance) {
                    this.fireProjectile(bot, nearestEnemy);
                }
            }
        }

        bot.jitter += dt * 0.001;
        bot.steerX += Math.cos(bot.jitter) * bot.traits.chaos * 0.8;
        bot.steerY += Math.sin(bot.jitter * 1.2) * bot.traits.chaos * 0.8;

        const steerMag = Math.hypot(bot.steerX, bot.steerY) || 1;
        const speedLossFromSize = clamp((bot.size - 16) * 1.5, 0, 42);
        const speed = Math.max(70, bot.speed - speedLossFromSize + bot.xp * 0.22);
        const ax = (bot.steerX / steerMag) * speed;
        const ay = (bot.steerY / steerMag) * speed;

        bot.vx += ax * dt * 0.0014;
        bot.vy += ay * dt * 0.0014;
        bot.vx *= 0.9;
        bot.vy *= 0.9;
        bot.x += bot.vx * dt * 0.01;
        bot.y += bot.vy * dt * 0.01;

        bot.cooldown -= dt;
    }

    fireProjectile(bot, target) {
        bot.ammo -= 1;
        bot.cooldown = randomBetween(380, 920) - bot.traits.aim * 120;

        const leadX = target.x + target.vx * randomBetween(2, 5) * 0.2;
        const leadY = target.y + target.vy * randomBetween(2, 5) * 0.2;
        const dx = leadX - bot.x;
        const dy = leadY - bot.y;
        const mag = Math.hypot(dx, dy) || 1;

        const velocity = 210 + bot.traits.aim * 120;
        const projectile = {
            id: `p-${Date.now()}-${Math.random()}`,
            ownerId: bot.id,
            ownerEmoji: bot.emoji,
            emoji: randomAmmoEmoji(),
            x: bot.x,
            y: bot.y,
            vx: (dx / mag) * velocity,
            vy: (dy / mag) * velocity,
            r: 8,
            dmg: 11 + bot.damageBonus + bot.size * 0.15,
            life: 2200
        };

        this.projectiles.push(projectile);
    }

    updateProjectiles(dt) {
        for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
            const p = this.projectiles[i];
            p.x += (p.vx * dt) / 1000;
            p.y += (p.vy * dt) / 1000;
            p.life -= dt;

            if (Math.hypot(p.x, p.y) > this.zoneRadius + 80 || p.life <= 0) {
                this.projectiles.splice(i, 1);
                continue;
            }

            for (const bot of this.bots) {
                if (!bot.alive || bot.id === p.ownerId) continue;
                const hit = Math.hypot(bot.x - p.x, bot.y - p.y) < bot.size + p.r;
                if (!hit) continue;

                bot.hp -= p.dmg;
                bot.vx += p.vx * 0.008;
                bot.vy += p.vy * 0.008;

                if (bot.hp <= 0) {
                    bot.alive = false;
                    const killer = this.bots.find((item) => item.id === p.ownerId);
                    if (killer) {
                        killer.kills += 1;
                        killer.xp += 7;
                        killer.hp = clamp(killer.hp + 12, 0, 100);
                        this.pushLog(`${killer.emoji} elimina a ${bot.emoji}`);
                    } else {
                        this.pushLog(`${bot.emoji} fue eliminado`);
                    }
                }

                this.projectiles.splice(i, 1);
                break;
            }
        }
    }

    collectPickups() {
        for (const bot of this.bots) {
            if (!bot.alive) continue;

            for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
                const pickup = this.pickups[i];
                const hit = Math.hypot(bot.x - pickup.x, bot.y - pickup.y) < bot.size + pickup.r;
                if (!hit) continue;

                if (pickup.kind === "ammo") {
                    bot.ammo = clamp(bot.ammo + pickup.value, 0, 12);
                    bot.xp += 1;
                } else {
                    bot.size = clamp(bot.size + pickup.value * 0.28, 12, 42);
                    bot.hp = clamp(bot.hp + pickup.value * 1.6, 0, 100);
                    bot.damageBonus = clamp(bot.damageBonus + pickup.value * 0.15, 0, 16);
                    bot.mass = clamp(bot.mass + 0.07, 1, 2.8);
                }

                this.pickups.splice(i, 1);
            }
        }
    }

    applyZoneDamage(dt) {
        const elapsed = performance.now() - this.roundStart;
        if (elapsed > SHRINK_START) {
            this.phase = "colapsando";
            const shrinkRate = 0.018 + (elapsed - SHRINK_START) * 0.0000012;
            this.zoneRadius = Math.max(86, this.zoneRadius - dt * shrinkRate);
        }

        for (const bot of this.bots) {
            if (!bot.alive) continue;
            const dist = Math.hypot(bot.x, bot.y);
            if (dist <= this.zoneRadius) continue;

            const overflow = dist - this.zoneRadius;
            const dmg = 0.012 * overflow + 0.12;
            bot.hp -= dmg * (dt * 0.06);
            if (bot.hp <= 0) {
                bot.alive = false;
                this.pushLog(`${bot.emoji} cae por tormenta`);
            }
        }
    }

    respawnPickups(dt) {
        this.spawnTimer += dt;
        const desired = 420;
        while (this.spawnTimer >= desired) {
            this.spawnTimer -= desired;
            const kind = Math.random() < 0.66 ? "ammo" : "grow";
            this.pickups.push(makePickup(kind, this.zoneRadius * 0.94));
            if (this.pickups.length > 95) {
                this.pickups.shift();
            }
        }
    }

    containBots() {
        for (const bot of this.bots) {
            if (!bot.alive) continue;
            bot.x = clamp(bot.x, -HALF_W, HALF_W);
            bot.y = clamp(bot.y, -HALF_H, HALF_H);
        }
    }

    render() {
        const ctx = this.ctx;
        const w = this.viewW;
        const h = this.viewH;

        ctx.clearRect(0, 0, w, h);

        const { sx: cx, sy: cy, scale } = this.worldToScreen(0, 0);

        const fieldGradient = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.56);
        fieldGradient.addColorStop(0, "rgba(102, 255, 216, 0.16)");
        fieldGradient.addColorStop(1, "rgba(255, 122, 125, 0.08)");
        ctx.fillStyle = fieldGradient;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 42) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(cx, cy, this.zoneRadius * scale, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(103, 255, 217, 0.12)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.phase === "colapsando" ? "rgba(255, 122, 125, 0.8)" : "rgba(103,255,217,0.75)";
        ctx.stroke();

        for (const pickup of this.pickups) {
            const p = this.worldToScreen(pickup.x, pickup.y);
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, pickup.r * scale, 0, Math.PI * 2);
            ctx.fillStyle = pickup.kind === "ammo" ? "rgba(255,156,107,0.35)" : "rgba(103,255,217,0.35)";
            ctx.fill();
            ctx.font = `${Math.max(11, 16 * scale)}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(pickup.emoji, p.sx, p.sy + 1);
        }

        for (const p of this.projectiles) {
            const sp = this.worldToScreen(p.x, p.y);
            ctx.beginPath();
            ctx.arc(sp.sx, sp.sy, p.r * scale, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255, 232, 120, 0.55)";
            ctx.fill();
            ctx.font = `${Math.max(10, 14 * scale)}px 'Segoe UI Emoji', sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(p.emoji, sp.sx, sp.sy + 1);
        }

        const orderedBots = this.bots.slice().sort((a, b) => a.size - b.size);
        for (const bot of orderedBots) {
            const bp = this.worldToScreen(bot.x, bot.y);

            if (!bot.alive) {
                ctx.globalAlpha = 0.35;
            }

            ctx.beginPath();
            ctx.arc(bp.sx, bp.sy, (bot.size + 4) * scale, 0, Math.PI * 2);
            ctx.fillStyle = bot.alive ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.24)";
            ctx.fill();

            ctx.beginPath();
            ctx.arc(bp.sx, bp.sy, bot.size * scale, 0, Math.PI * 2);
            ctx.fillStyle = bot.alive ? "rgba(48, 216, 255, 0.22)" : "rgba(90,90,110,0.3)";
            ctx.fill();

            ctx.font = `${Math.max(14, bot.size * scale + 5)}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(bot.emoji, bp.sx, bp.sy + 1);

            const hpW = 30 * scale;
            const hpH = 4;
            ctx.fillStyle = "rgba(0,0,0,0.4)";
            ctx.fillRect(bp.sx - hpW * 0.5, bp.sy - bot.size * scale - 12, hpW, hpH);
            ctx.fillStyle = "rgba(103,255,217,0.95)";
            ctx.fillRect(bp.sx - hpW * 0.5, bp.sy - bot.size * scale - 12, hpW * clamp(bot.hp / 100, 0, 1), hpH);

            ctx.globalAlpha = 1;
        }
    }

    resolveWinner(now) {
        const alive = this.bots.filter((bot) => bot.alive);
        if (alive.length > 1) return;
        if (this.restartAt) return;

        const winner = alive[0] || this.bots.sort((a, b) => b.hp - a.hp)[0];
        const nextWins = (this.wins.get(winner.emoji) || 0) + 1;
        this.wins.set(winner.emoji, nextWins);

        this.ui.setWinner(`${winner.emoji} gana la batalla`);
        this.pushLog(`Ganador: ${winner.emoji}`);

        this.restartAt = now + RESTART_DELAY;
    }

    updateUi(now) {
        const alive = this.bots.filter((bot) => bot.alive);
        const leaderboard = this.bots
            .slice()
            .sort((a, b) => {
                if (a.alive !== b.alive) return Number(b.alive) - Number(a.alive);
                if (a.kills !== b.kills) return b.kills - a.kills;
                return b.hp - a.hp;
            });

        const lead = leaderboard[0];
        this.ui.setHeader({
            match: this.match,
            alive: alive.length,
            time: formatClock(now - this.roundStart),
            storm: this.phase,
            leader: lead ? `${lead.emoji} ${Math.max(0, Math.floor(lead.hp))}hp` : "--"
        });

        this.ui.setBoard(
            leaderboard.map((bot) => ({
                emoji: bot.emoji,
                alive: bot.alive,
                hp: Math.max(0, Math.floor(bot.hp)),
                ammo: bot.ammo,
                size: bot.size.toFixed(0),
                kills: bot.kills,
                wins: this.wins.get(bot.emoji) || 0
            }))
        );

        this.ui.setLogs(this.logs);
    }

    tick(dt, now) {
        if (this.restartAt) {
            this.render();
            this.updateUi(now);
            if (now >= this.restartAt) {
                this.match += 1;
                this.resetMatch();
            }
            return;
        }

        for (const bot of this.bots) {
            if (!bot.alive) continue;
            this.applyAi(bot, dt);
        }

        this.containBots();
        this.collectPickups();
        this.updateProjectiles(dt);
        this.applyZoneDamage(dt);
        this.respawnPickups(dt);
        this.resolveWinner(now);

        this.render();
        this.updateUi(now);
    }
}
