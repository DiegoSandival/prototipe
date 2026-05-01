export const EMOJI_ROSTER = [
    "🤖", "👻", "🦊", "🐼", "🦁", "🐸", "🐵", "🦄", "🐙", "🐧", "🐲", "👾",
    "🍉", "🍕", "🌮", "⚽", "🏀", "🎯", "🚀", "🛸", "⚡", "🔥", "🧠", "💎"
];

export function pickBots(amount = 7, avoid = []) {
    const block = new Set(avoid);
    const source = EMOJI_ROSTER.filter((emoji) => !block.has(emoji));
    const pool = (source.length >= amount ? source : EMOJI_ROSTER).slice();
    const team = [];

    for (let i = 0; i < amount; i += 1) {
        const idx = Math.floor(Math.random() * pool.length);
        team.push(pool[idx]);
        pool.splice(idx, 1);
    }

    return team;
}
