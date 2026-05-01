import { EmojiBattleRoyale } from "./game.js";

const canvas = document.getElementById("arenaCanvas");
const roundText = document.getElementById("roundText");
const aliveText = document.getElementById("aliveText");
const timerText = document.getElementById("timerText");
const stormText = document.getElementById("stormText");
const leaderText = document.getElementById("leaderText");
const board = document.getElementById("board");
const logs = document.getElementById("logs");
const winnerBanner = document.getElementById("winnerBanner");

const ui = {
    setHeader(data) {
        roundText.textContent = `Partida ${data.match}`;
        aliveText.textContent = `Vivos ${data.alive}`;
        timerText.textContent = data.time;
        stormText.textContent = `Tormenta: ${data.storm}`;
        leaderText.textContent = `Lider: ${data.leader}`;
    },

    setBoard(rows) {
        board.innerHTML = rows.map((row) => {
            const status = row.alive
                ? `HP ${row.hp} | Muni ${row.ammo} | Tam ${row.size} | K ${row.kills}`
                : `Fuera | K ${row.kills}`;
            const dead = row.alive ? "" : " dead";
            const winsBadge = row.wins > 0 ? `<span class="badge">${row.wins}W</span>` : "";

            return `<article class="row${dead}">
                <span class="avatar">${row.emoji}</span>
                <div>
                    <div class="name">${row.emoji} ${winsBadge}</div>
                    <div class="meta">${status}</div>
                </div>
                <span class="badge">${row.alive ? "ON" : "OUT"}</span>
            </article>`;
        }).join("");
    },

    setLogs(lines) {
        logs.innerHTML = lines.map((line) => `<li>${line}</li>`).join("");
    },

    setWinner(text) {
        winnerBanner.textContent = text;
        winnerBanner.classList.toggle("show", Boolean(text));
    }
};

const game = new EmojiBattleRoyale(canvas, ui);
let last = performance.now();

function loop(now) {
    const dt = Math.min(45, now - last);
    last = now;
    game.tick(dt, now);
    requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
window.addEventListener("resize", () => game.resize());
