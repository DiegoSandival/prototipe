import { HyperEmojiLeague } from "./game.js";

const canvas = document.getElementById("arenaCanvas");
const roundText = document.getElementById("roundText");
const aliveText = document.getElementById("aliveText");
const timerText = document.getElementById("timerText");
const paceText = document.getElementById("paceText");
const leaderText = document.getElementById("leaderText");
const seasonText = document.getElementById("seasonText");
const eventText = document.getElementById("eventText");
const board = document.getElementById("board");
const logFeed = document.getElementById("logFeed");
const winnerBanner = document.getElementById("winnerBanner");

const ui = {
    setHeader(payload) {
        roundText.textContent = `Ronda ${payload.round}`;
        aliveText.textContent = `Activos ${payload.alive}`;
        timerText.textContent = payload.time;
        paceText.textContent = `Ritmo: ${payload.pace}`;
        leaderText.textContent = `Lider: ${payload.leader}`;
        seasonText.textContent = `Temporada ${payload.season}`;
        eventText.textContent = `Evento: ${payload.eventName}`;
    },

    setBoard(rows) {
        board.innerHTML = rows.map((row) => {
            const health = row.alive ? `HP ${row.hp} | XP ${row.energy}` : "Eliminado";
            const dead = row.alive ? "" : " dead";
            const wins = row.wins ? `<span class="tag">${row.wins}W</span>` : "";
            return `<article class="row${dead}">
                <span class="avatar">${row.emoji}</span>
                <div>
                    <div class="name">${row.emoji} ${wins}</div>
                    <div class="sub">${health}</div>
                </div>
                <span class="tag">${row.alive ? "ON" : "OUT"}</span>
            </article>`;
        }).join("");
    },

    setLogs(lines) {
        logFeed.innerHTML = lines.map((line) => `<li>${line}</li>`).join("");
    },

    setWinner(text) {
        winnerBanner.textContent = text;
        winnerBanner.classList.toggle("show", Boolean(text));
    }
};

const league = new HyperEmojiLeague(canvas, ui);
let last = performance.now();

function animate(now) {
    const dt = Math.min(40, now - last);
    last = now;
    league.tick(dt, now);
    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
window.addEventListener("resize", () => league.resize());
