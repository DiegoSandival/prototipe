const statusText = document.getElementById("statusText");
const sceneName = document.getElementById("sceneName");
const identitySigil = document.getElementById("identitySigil");
const identityTitle = document.getElementById("identityTitle");
const identitySubtitle = document.getElementById("identitySubtitle");
const creditText = document.getElementById("creditText");
const unlockText = document.getElementById("unlockText");
const exportIdentityButton = document.getElementById("exportIdentityButton");
const portalTransition = document.getElementById("portalTransition");
const portalTransitionLabel = document.getElementById("portalTransitionLabel");

const identityNameInput = document.getElementById("identityNameInput");
const sigilGrid = document.getElementById("sigilGrid");
const generateIdentityButton = document.getElementById("generateIdentityButton");

const playRewardText = document.getElementById("playRewardText");
const playHitsText = document.getElementById("playHitsText");
const pulseStatusText = document.getElementById("pulseStatusText");
const pulseMarker = document.getElementById("pulseMarker");
const startPulseButton = document.getElementById("startPulseButton");
const catchPulseButton = document.getElementById("catchPulseButton");

const supportVaultName = document.getElementById("supportVaultName");
const supportCreditsText = document.getElementById("supportCreditsText");
const supportVaultList = document.getElementById("supportVaultList");
const supportAmountInput = document.getElementById("supportAmountInput");
const supportAmountText = document.getElementById("supportAmountText");
const deliverSupportButton = document.getElementById("deliverSupportButton");

const forgeVaultName = document.getElementById("forgeVaultName");
const forgeVaultList = document.getElementById("forgeVaultList");
const forgeNameInput = document.getElementById("forgeNameInput");
const forgeEmojiInput = document.getElementById("forgeEmojiInput");
const forgeButton = document.getElementById("forgeButton");
const forgeObjectCount = document.getElementById("forgeObjectCount");
const forgeObjectList = document.getElementById("forgeObjectList");

const sceneElements = Array.from(document.querySelectorAll(".scene"));
const sceneButtons = Array.from(document.querySelectorAll("[data-go-scene]"));
const dockButtons = Array.from(document.querySelectorAll(".dock-portal"));

const storageKey = "portales_rituales_state";
const sigils = ["✦", "✶", "✷", "✹", "✺", "✧", "✴", "✳"];
const rewardCredits = 120;
const forgeCost = 40;
const sceneLabels = {
    identity: "Forja de llave",
    play: "Camara del pulso",
    support: "Atrio de vaults",
    forge: "Taller de injerto"
};

const defaultVaults = [
    { id: "anime-vault", glyph: "A", name: "Anime Vault", support: 2820, objects: [{ id: "ninjas", icon: "N", name: "Ninjas" }, { id: "kaiju", icon: "K", name: "Kaiju" }] },
    { id: "cinema-court", glyph: "C", name: "Cinema Court", support: 2100, objects: [{ id: "cowboys", icon: "C", name: "Cowboys" }, { id: "detectives", icon: "D", name: "Detectives" }] },
    { id: "game-circuit", glyph: "G", name: "Game Circuit", support: 2990, objects: [{ id: "robots", icon: "R", name: "Robots" }, { id: "wizards", icon: "W", name: "Wizards" }] }
];

const state = loadState();
let isTransitioning = false;
let pulseFrame = null;
let pulseStartedAt = 0;

init();

function init() {
    renderSigils();
    wireEvents();
    syncScene();
    syncIdentity();
    syncPulse();
    syncSupport();
    syncForge();
}

function loadState() {
    try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return freshState();
        const parsed = JSON.parse(raw);
        return {
            scene: parsed.scene || "identity",
            unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : ["identity"],
            identity: parsed.identity || null,
            selectedSigil: parsed.selectedSigil || sigils[0],
            credits: Number.isFinite(parsed.credits) ? parsed.credits : 0,
            selectedVaultId: parsed.selectedVaultId || defaultVaults[0].id,
            vaults: Array.isArray(parsed.vaults) ? parsed.vaults : structuredClone(defaultVaults),
            pulse: {
                running: false,
                hits: 0,
                marker: 0,
                status: "Inicia la ronda y atrapa el pulso cuando entre en la zona ambar."
            }
        };
    } catch {
        return freshState();
    }
}

function freshState() {
    return {
        scene: "identity",
        unlocked: ["identity"],
        identity: null,
        selectedSigil: sigils[0],
        credits: 0,
        selectedVaultId: defaultVaults[0].id,
        vaults: structuredClone(defaultVaults),
        pulse: {
            running: false,
            hits: 0,
            marker: 0,
            status: "Inicia la ronda y atrapa el pulso cuando entre en la zona ambar."
        }
    };
}

function saveState() {
    localStorage.setItem(storageKey, JSON.stringify({
        scene: state.scene,
        unlocked: state.unlocked,
        identity: state.identity,
        selectedSigil: state.selectedSigil,
        credits: state.credits,
        selectedVaultId: state.selectedVaultId,
        vaults: state.vaults
    }));
}

function wireEvents() {
    generateIdentityButton.addEventListener("click", handleIdentityGeneration);
    exportIdentityButton.addEventListener("click", exportIdentity);
    startPulseButton.addEventListener("click", startPulseRound);
    catchPulseButton.addEventListener("click", catchPulse);
    supportAmountInput.addEventListener("input", syncSupportAmount);
    deliverSupportButton.addEventListener("click", deliverSupport);
    forgeButton.addEventListener("click", forgeObject);

    sceneButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const nextScene = button.dataset.goScene;
            transitionToScene(nextScene);
        });
    });
}

function renderSigils() {
    sigilGrid.innerHTML = "";
    sigils.forEach((sigil) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `sigil-choice${state.selectedSigil === sigil ? " sigil-choice--active" : ""}`;
        button.textContent = sigil;
        button.addEventListener("click", () => {
            state.selectedSigil = sigil;
            renderSigils();
        });
        sigilGrid.appendChild(button);
    });
}

async function handleIdentityGeneration() {
    const name = identityNameInput.value.trim() || randomName();
    const keyPair = await crypto.subtle.generateKey(
        { name: "ECDSA", namedCurve: "P-256" },
        true,
        ["sign", "verify"]
    );

    const privateJwk = await crypto.subtle.exportKey("jwk", keyPair.privateKey);
    const publicJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);

    state.identity = {
        id: crypto.randomUUID().slice(0, 8),
        name,
        sigil: state.selectedSigil,
        publicJwk,
        privateJwk
    };

    unlockScene("play");
    statusText.textContent = `${name} encendio la llave. El portal del pulso ya responde.`;
    saveState();
    syncIdentity();
    await transitionToScene("play");
}

function exportIdentity() {
    if (!state.identity) return;
    const blob = new Blob([JSON.stringify(state.identity, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugify(state.identity.name)}-portal-key.json`;
    link.click();
    URL.revokeObjectURL(url);
    statusText.textContent = "La llave local fue exportada a un archivo JSON.";
}

function unlockScene(scene) {
    if (!state.unlocked.includes(scene)) {
        state.unlocked.push(scene);
    }
}

async function transitionToScene(nextScene) {
    if (!nextScene || nextScene === state.scene || !state.unlocked.includes(nextScene) || isTransitioning) {
        return;
    }

    isTransitioning = true;
    portalTransitionLabel.textContent = `Abriendo ${sceneLabels[nextScene]}`;
    portalTransition.classList.add("portal-transition--active");
    await wait(380);
    state.scene = nextScene;
    saveState();
    syncScene();
    await wait(520);
    portalTransition.classList.remove("portal-transition--active");
    isTransitioning = false;
}

function syncScene() {
    document.body.dataset.scene = state.scene;
    sceneName.textContent = `Escena: ${sceneLabels[state.scene]}`;

    sceneElements.forEach((scene) => {
        const active = scene.dataset.scene === state.scene;
        scene.classList.toggle("scene--active", active);
        scene.setAttribute("aria-hidden", String(!active));
        if (active) {
            const panel = scene.querySelector(".scene__panel");
            if (panel) panel.scrollTop = 0;
        }
    });

    dockButtons.forEach((button) => {
        const scene = button.dataset.goScene;
        const unlocked = state.unlocked.includes(scene);
        button.classList.toggle("dock-portal--locked", !unlocked);
        button.classList.toggle("dock-portal--active", state.scene === scene);
        button.disabled = !unlocked;
    });

    document.querySelectorAll(".portal-card[data-go-scene]").forEach((card) => {
        const scene = card.dataset.goScene;
        const unlocked = state.unlocked.includes(scene);
        card.disabled = !unlocked;
        card.classList.toggle("portal-card--dormant", !unlocked);
    });
}

function syncIdentity() {
    identitySigil.textContent = state.identity ? state.identity.sigil : "?";
    identityTitle.textContent = state.identity ? state.identity.name : "Sin identidad";
    identitySubtitle.textContent = state.identity
        ? `Actor ${state.identity.id}. La llave vive en este dispositivo.`
        : "La llave se genera en este dispositivo.";
    creditText.textContent = `${state.credits} creditos`;
    unlockText.textContent = `${state.unlocked.length} escenas activas`;
    exportIdentityButton.disabled = !state.identity;
    identityNameInput.value = state.identity ? state.identity.name : identityNameInput.value;
}

function startPulseRound() {
    state.pulse.running = true;
    state.pulse.hits = 0;
    state.pulse.status = "La camara esta cargada. Pulsa cuando el marcador entre en la zona ambar.";
    pulseStartedAt = performance.now();
    statusText.textContent = "La camara del pulso esta activa.";
    catchPulseButton.disabled = false;
    startPulseButton.disabled = true;
    runPulseLoop();
    syncPulse();
}

function runPulseLoop() {
    cancelAnimationFrame(pulseFrame);
    const step = (now) => {
        if (!state.pulse.running) return;
        const elapsed = (now - pulseStartedAt) / 1000;
        state.pulse.marker = (Math.sin(elapsed * 3.8) + 1) * 0.5;
        pulseMarker.style.left = `${state.pulse.marker * 100}%`;
        pulseFrame = requestAnimationFrame(step);
    };
    pulseFrame = requestAnimationFrame(step);
}

function catchPulse() {
    if (!state.pulse.running) return;
    const inside = state.pulse.marker >= 0.58 && state.pulse.marker <= 0.72;
    if (inside) {
        state.pulse.hits += 1;
        state.pulse.status = `Impacto limpio. ${state.pulse.hits} de 3 aciertos.`;
    } else {
        state.pulse.status = "Fuera de rango. Espera el proximo pulso.";
    }

    if (state.pulse.hits >= 3) {
        finishPulseRound();
    }
    syncPulse();
}

function finishPulseRound() {
    state.pulse.running = false;
    state.credits += rewardCredits;
    unlockScene("support");
    unlockScene("forge");
    cancelAnimationFrame(pulseFrame);
    state.pulse.status = `${rewardCredits} creditos ya fueron acuñados. El atrio y el taller se desbloquearon.`;
    startPulseButton.disabled = false;
    catchPulseButton.disabled = true;
    statusText.textContent = `Ronda completa. Recibiste ${rewardCredits} creditos.`;
    saveState();
    syncIdentity();
    syncScene();
    syncSupport();
    syncForge();
}

function syncPulse() {
    playRewardText.textContent = `${rewardCredits} creditos`;
    playHitsText.textContent = `${state.pulse.hits} / 3 aciertos`;
    pulseStatusText.textContent = state.pulse.status;
    pulseMarker.style.left = `${state.pulse.marker * 100}%`;
    startPulseButton.disabled = state.pulse.running;
    catchPulseButton.disabled = !state.pulse.running;
}

function syncSupport() {
    const currentVault = getCurrentVault();
    supportVaultName.textContent = currentVault.name;
    supportCreditsText.textContent = String(state.credits);
    supportVaultList.innerHTML = "";

    state.vaults.forEach((vault) => {
        supportVaultList.appendChild(makeVaultCard(vault, vault.id === state.selectedVaultId, () => {
            state.selectedVaultId = vault.id;
            saveState();
            syncSupport();
            syncForge();
        }));
    });

    const maxValue = Math.max(10, Math.floor(state.credits / 10) * 10 || 10);
    supportAmountInput.max = String(maxValue);
    const currentValue = Math.min(maxValue, Number(supportAmountInput.value) || 10, state.credits || 10);
    supportAmountInput.value = String(Math.max(10, currentValue));
    syncSupportAmount();
    deliverSupportButton.disabled = state.credits < 10;
}

function syncSupportAmount() {
    supportAmountText.textContent = supportAmountInput.value;
}

function deliverSupport() {
    const amount = Number(supportAmountInput.value);
    if (state.credits < amount || amount <= 0) return;
    const vault = getCurrentVault();
    vault.support += amount;
    state.credits -= amount;
    statusText.textContent = `${amount} creditos fueron entregados manualmente a ${vault.name}.`;
    saveState();
    syncIdentity();
    syncSupport();
    syncForge();
}

function syncForge() {
    const currentVault = getCurrentVault();
    forgeVaultName.textContent = currentVault.name;
    forgeVaultList.innerHTML = "";

    state.vaults.forEach((vault) => {
        forgeVaultList.appendChild(makeVaultCard(vault, vault.id === state.selectedVaultId, () => {
            state.selectedVaultId = vault.id;
            saveState();
            syncSupport();
            syncForge();
        }));
    });

    forgeButton.disabled = state.credits < forgeCost;
    forgeObjectCount.textContent = String(currentVault.objects.length);
    forgeObjectList.innerHTML = "";
    currentVault.objects.forEach((item) => {
        const chip = document.createElement("div");
        chip.className = "object-chip";
        chip.innerHTML = `
            <span class="object-chip__icon">${item.icon}</span>
            <span>
                <strong>${item.name}</strong>
                <span class="vault-card__meta">Objeto vivo dentro de ${currentVault.name}</span>
            </span>
        `;
        forgeObjectList.appendChild(chip);
    });
}

function forgeObject() {
    const name = forgeNameInput.value.trim();
    const icon = forgeEmojiInput.value.trim() || "*";
    if (!name || state.credits < forgeCost) return;

    const vault = getCurrentVault();
    vault.objects.unshift({
        id: `${slugify(name)}-${Math.floor(Math.random() * 10000)}`,
        icon: icon.slice(0, 2),
        name
    });
    state.credits -= forgeCost;
    forgeNameInput.value = "";
    forgeEmojiInput.value = "*";
    statusText.textContent = `${name} fue injertado dentro de ${vault.name}.`;
    saveState();
    syncIdentity();
    syncSupport();
    syncForge();
}

function makeVaultCard(vault, active, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `vault-card${active ? " vault-card--active" : ""}`;
    button.innerHTML = `
        <span class="vault-card__glyph">${vault.glyph}</span>
        <span>
            <span class="vault-card__title">${vault.name}</span>
            <span class="vault-card__meta">${vault.objects.length} objetos vivos</span>
        </span>
        <span class="vault-card__support">${formatCompact(vault.support)}</span>
    `;
    button.addEventListener("click", onClick);
    return button;
}

function getCurrentVault() {
    return state.vaults.find((vault) => vault.id === state.selectedVaultId) || state.vaults[0];
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatCompact(value) {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
    return String(Math.round(value));
}

function slugify(value) {
    return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "objeto";
}

function randomName() {
    const names = ["Mirror Thread", "Velvet Orbit", "Quartz Echo", "Signal Bloom", "Solar Veil"];
    return names[Math.floor(Math.random() * names.length)];
}