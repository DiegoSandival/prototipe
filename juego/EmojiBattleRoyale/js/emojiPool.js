export const BOT_EMOJIS = [
    "🤖", "👻", "🐸", "🦊", "🐼", "🦁", "🐵", "🦄", "🐙", "🐧", "🐲", "👾",
    "🥷", "🧠", "🦉", "🐯", "🐺", "🦝", "🐨", "🦜"
];

export const AMMO_EMOJIS = ["🔥", "⚡", "💥", "🧨", "🪐", "🌟", "🍅", "🧊"];

export const GROWTH_EMOJIS = ["🍄", "💎", "🌱", "🧬", "🫧"];

export function pickRoster(amount, avoid = []) {
    const blocked = new Set(avoid);
    const source = BOT_EMOJIS.filter((item) => !blocked.has(item));
    const pool = (source.length >= amount ? source : BOT_EMOJIS).slice();
    const result = [];

    for (let i = 0; i < amount; i += 1) {
        const idx = Math.floor(Math.random() * pool.length);
        result.push(pool[idx]);
        pool.splice(idx, 1);
    }

    return result;
}

export function randomAmmoEmoji() {
    return AMMO_EMOJIS[Math.floor(Math.random() * AMMO_EMOJIS.length)];
}

export function randomGrowthEmoji() {
    return GROWTH_EMOJIS[Math.floor(Math.random() * GROWTH_EMOJIS.length)];
}
