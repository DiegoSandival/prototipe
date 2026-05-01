import { EmojiArena } from "./game.js";

const canvas = document.getElementById("gameCanvas");
const roundText = document.getElementById("roundText");
const aliveText = document.getElementById("aliveText");
const timerText = document.getElementById("timerText");
const eventText = document.getElementById("eventText");
const leaderboardEl = document.getElementById("leaderboard");
const winnerBanner = document.getElementById("winnerBanner");
const logFeed = document.getElementById("logFeed");

const ui = {
    setHeader({ round, alive, timer, eventName }) {
        roundText.textContent = `Ronda ${round}`;
        aliveText.textContent = `En pie: ${alive}`;
        timerText.textContent = `Tiempo: ${timer}s`;
        eventText.textContent = eventName;
    },

    setLeaderboard(rows) {
        leaderboardEl.innerHTML = rows
            .map((row) => {
                const status = row.alive ? `HP ${row.hp} · Av ${row.progress}m` : "Eliminado";
                const deadClass = row.alive ? "" : " dead";
                const crown = row.wins > 0 ? `<span class=\"tag\">${row.wins}W</span>` : "";
                return `
                <article class="board-item${deadClass}">
                    <span class="emoji">${row.emoji}</span>
                    <div>
                        <div class="name">${row.emoji} ${crown}</div>
                        <div class="meta">${status}</div>
                    </div>
                    <span class="tag">${row.alive ? "ON" : "OUT"}</span>
                </article>`;
            })
            .join("");
    },

    setLogs(lines) {
        logFeed.innerHTML = lines.map((line) => `<li>${line}</li>`).join("");
    },

    setWinnerBanner(text) {
        winnerBanner.textContent = text;
        winnerBanner.classList.toggle("show", Boolean(text));
    }
};

const game = new EmojiArena(canvas, ui);
let last = performance.now();

function loop(now) {
    const delta = Math.min(45, now - last);
    last = now;
    game.tick(delta, now);
    requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

window.addEventListener("resize", () => {
    game.resize();
});
