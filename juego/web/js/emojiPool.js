export const EMOJI_POOL = [
    "🐸", "🐼", "🦊", "🦉", "🐙", "🦄", "🐧", "🦁", "🐢", "🐯", "🐰", "🐲",
    "🦋", "🐨", "🐺", "🦜", "🐵", "🐱", "👻", "🤖", "👽", "👾", "🔥", "⚡",
    "🌟", "⭐", "🍕", "🍣", "🍩", "🍉", "🌮", "🥑", "🍍", "🍔", "🍟", "🥨",
    "🎯", "🎲", "🎮", "🎸", "🥁", "🏀", "⚽", "🎳", "🚀", "🛸", "🎈", "🎉"
];

export function pickRoster(lastRoster = []) {
    const lastSet = new Set(lastRoster);
    const filtered = EMOJI_POOL.filter((emoji) => !lastSet.has(emoji));
    const source = filtered.length >= 4 ? filtered : EMOJI_POOL.slice();
    const copy = source.slice();
    const roster = [];

    for (let i = 0; i < 4; i += 1) {
        const idx = Math.floor(Math.random() * copy.length);
        roster.push(copy[idx]);
        copy.splice(idx, 1);
    }

    return roster;
}
