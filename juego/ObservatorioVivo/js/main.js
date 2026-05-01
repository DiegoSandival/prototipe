import * as THREE from "https://unpkg.com/three@0.160.1/build/three.module.js";

const canvas = document.getElementById("sceneCanvas");
const worldStatus = document.getElementById("worldStatus");
const worldSeason = document.getElementById("worldSeason");
const identityWidget = document.getElementById("identityWidget");
const avatarBadge = document.getElementById("avatarBadge");
const identityName = document.getElementById("identityName");
const identityHint = document.getElementById("identityHint");
const identityState = document.getElementById("identityState");
const creditLabel = document.getElementById("creditLabel");
const identityToggle = document.getElementById("identityToggle");
const exportKeysButton = document.getElementById("exportKeysButton");
const contextKicker = document.getElementById("contextKicker");
const contextTitle = document.getElementById("contextTitle");
const contextBlurb = document.getElementById("contextBlurb");
const sceneHint = document.getElementById("sceneHint");
const contextBody = document.getElementById("contextBody");
const stepButtons = Array.from(document.querySelectorAll(".step-pill"));

const identityTemplate = document.getElementById("identityTemplate");
const playTemplate = document.getElementById("playTemplate");
const supportTemplate = document.getElementById("supportTemplate");
const forgeTemplate = document.getElementById("forgeTemplate");

const pointer = new THREE.Vector2(2, 2);
const pointerDrift = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const interactiveMeshes = [];
const sparkBursts = [];
const avatarOptions = ["🜂", "🝮", "🝳", "🜁", "🝞", "🝭", "✶", "✦"];
const forgeCost = 40;
const sceneThemes = {
    identity: { clear: 0x0a1018, warm: 0xf0b45d, cool: 0x6ed0ff, forge: 0x7adca2, warmIntensity: 2.2, coolIntensity: 1.1, forgeIntensity: 0.9 },
    play: { clear: 0x07131c, warm: 0xf0b45d, cool: 0x6ed0ff, forge: 0x72b8ff, warmIntensity: 1.6, coolIntensity: 2.2, forgeIntensity: 1 },
    support: { clear: 0x180e10, warm: 0xffb56d, cool: 0x6ed0ff, forge: 0x7adca2, warmIntensity: 2.4, coolIntensity: 1.2, forgeIntensity: 1.1 },
    forge: { clear: 0x0a1614, warm: 0xffb56d, cool: 0x6ed0ff, forge: 0x7adca2, warmIntensity: 1.6, coolIntensity: 1, forgeIntensity: 2.3 }
};
const sceneZoneLayouts = {
    identity: {
        identity: [0, 1.8, 0.4],
        play: [-10.8, 1.25, -8.8],
        support: [0, 1.15, -13.8],
        forge: [10.8, 1.25, -8.8]
    },
    play: {
        identity: [-10.8, 1.2, -10.2],
        play: [0, 1.8, 0.4],
        support: [10.8, 1.2, -10.2],
        forge: [0, 1.15, -14.2]
    },
    support: {
        identity: [-11.8, 1.1, -11.4],
        play: [11.8, 1.1, -11.4],
        support: [0, 1.9, 1.8],
        forge: [0, 1.1, -13.4]
    },
    forge: {
        identity: [-11.8, 1.1, -11.8],
        play: [11.8, 1.1, -11.8],
        support: [0, 1.1, -13.4],
        forge: [-7.4, 1.9, 0.9]
    }
};
const supportVaultLayout = [
    [-9.4, 1.85, -4.4],
    [0, 1.92, -6.9],
    [9.4, 1.85, -4.4]
];
const forgeVaultLayout = [
    [7.9, 1.9, -1.4],
    [2.6, 1.7, -7.4],
    [12.9, 1.7, -7.4]
];

const zoneContent = {
    identity: {
        kicker: "Paso 1",
        title: "Genera tu identidad local",
        blurb: "Nada más existe hasta que el usuario posea una llave local. La identidad no es civil; es persistencia criptográfica exportable.",
        hint: "La gema central acuña la llave. Las demás quedan como portales dormidos hasta completar cada etapa."
    },
    play: {
        kicker: "Paso 2",
        title: "Juega para forjar créditos",
        blurb: "Una demostración simple por ahora. Después de jugar recibes créditos, pero todavía no alteras el leaderboard.",
        hint: "Aquí solo vive el prisma de juego. Los portales laterales se abren al completar la ronda."
    },
    support: {
        kicker: "Paso 3",
        title: "Entrega créditos manualmente",
        blurb: "Aquí sí cambia el apoyo. La acción es deliberada, visible y separada del juego.",
        hint: "Toca un vault para enfocarlo. Esta escena queda dedicada al altar y a los objetos que reciben apoyo."
    },
    forge: {
        kicker: "Paso 4",
        title: "Forja nuevos objetos",
        blurb: "El usuario ya entendió el flujo. Ahora puede gastar créditos para crear un slot nuevo dentro de un ranking compuesto.",
        hint: "La forja comparte escena con el vault enfocado. Cambia de vault tocándolo y crea un nuevo objeto desde aquí."
    }
};

const state = {
    zone: "identity",
    unlockedZones: new Set(["identity"]),
    identity: loadStoredIdentity(),
    credits: 0,
    selectedAvatar: avatarOptions[0],
    selectedGroupId: "anime-vault",
    selectedSlotId: null,
    hoveredRef: null,
    lookAt: new THREE.Vector3(0, 2.5, 0),
    status: "Primero genera tu identidad. Todo lo demás está sellado.",
    widgetCompact: false,
    playGame: {
        running: false,
        successes: 0,
        rewardReady: 0,
        marker: 0,
        lastMessage: "Pulsa iniciar para cargar el prisma."
    }
};

const data = {
    groups: [
        {
            id: "anime-vault",
            name: "Anime Vault",
            emoji: "🍥",
            accent: "#ff9770",
            position: new THREE.Vector3(10.8, 1.8, -6.4),
            members: [
                { id: "vampires", name: "Vampires", emoji: "🧛", support: 930, trust: 0.58 },
                { id: "ninjas", name: "Ninjas", emoji: "🥷", support: 1120, trust: 0.71 },
                { id: "kaiju", name: "Kaiju", emoji: "🦖", support: 780, trust: 0.62 }
            ],
            visuals: null,
            support: 0
        },
        {
            id: "cinema-court",
            name: "Cinema Court",
            emoji: "🎬",
            accent: "#8ce1b2",
            position: new THREE.Vector3(12.2, 1.8, 0.8),
            members: [
                { id: "clowns", name: "Clowns", emoji: "🤡", support: 510, trust: 0.77 },
                { id: "cowboys", name: "Cowboys", emoji: "🤠", support: 860, trust: 0.66 },
                { id: "detectives", name: "Detectives", emoji: "🕵️", support: 730, trust: 0.72 }
            ],
            visuals: null,
            support: 0
        },
        {
            id: "game-circuit",
            name: "Game Circuit",
            emoji: "🎮",
            accent: "#81c6ff",
            position: new THREE.Vector3(10.8, 1.8, 7.4),
            members: [
                { id: "robots", name: "Robots", emoji: "🤖", support: 1240, trust: 0.83 },
                { id: "pirates", name: "Pirates", emoji: "🏴‍☠️", support: 910, trust: 0.61 },
                { id: "wizards", name: "Wizards", emoji: "🧙", support: 840, trust: 0.69 }
            ],
            visuals: null,
            support: 0
        }
    ],
    zones: {
        identity: { id: "identity", label: "Forja de identidad", emoji: "🝮", accent: "#f0b45d", position: new THREE.Vector3(-13.6, 1.8, -4.4), visuals: null },
        play: { id: "play", label: "Prisma de juego", emoji: "🧩", accent: "#6ed0ff", position: new THREE.Vector3(-13.8, 1.8, 4.8), visuals: null },
        support: { id: "support", label: "Altar de entrega", emoji: "🜂", accent: "#ffb56d", position: new THREE.Vector3(0, 1.8, 0), visuals: null },
        forge: { id: "forge", label: "Forja de objetos", emoji: "✨", accent: "#7adca2", position: new THREE.Vector3(0, 1.8, 9.2), visuals: null }
    },
    meta: {
        support: 0,
        trust: 0,
        visuals: null
    }
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(sceneThemes.identity.clear, 0.28);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x071018, 0.022);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
camera.position.set(0, 10.8, 28);

scene.add(new THREE.HemisphereLight(0xaed9ff, 0x05080f, 0.82));

const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.2);
keyLight.position.set(9, 15, 11);
scene.add(keyLight);

const warmGlow = new THREE.PointLight(0xf0b45d, 2.2, 40, 2);
warmGlow.position.set(0, 8, 0);
scene.add(warmGlow);

const coolGlow = new THREE.PointLight(0x6ed0ff, 1.8, 42, 2);
coolGlow.position.set(-13, 7, 4);
scene.add(coolGlow);

const forgeGlow = new THREE.PointLight(0x7adca2, 1.7, 32, 2);
forgeGlow.position.set(0, 7, 10);
scene.add(forgeGlow);

init();

function init() {
    createEnvironment();
    createZoneMonuments();
    createGroups();
    createMetaBeacon();
    recomputeMetrics();
    hydrateIdentity();
    updateSceneTheme();
    renderContext();
    updateStepRail();
    updateIdentityWidget();
    updateWorldText();
    resize();
    animate();
    wireEvents();
}

function wireEvents() {
    window.addEventListener("resize", resize);

    canvas.addEventListener("pointermove", (event) => {
        const rect = canvas.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        pointerDrift.x = pointer.x;
        pointerDrift.y = pointer.y;
    });

    canvas.addEventListener("pointerleave", () => {
        pointer.set(2, 2);
        pointerDrift.set(0, 0);
    });

    canvas.addEventListener("click", () => {
        const hit = pickInteractive();
        if (!hit) return;
        const ref = hit.object.userData.ref;
        if (!ref || !refAllowsZone(ref)) return;

        if (ref.kind === "zone-anchor") {
            if (state.unlockedZones.has(ref.zone)) {
                setZone(ref.zone);
            }
            return;
        }

        if (ref.kind === "group") {
            state.selectedGroupId = ref.groupId;
            state.selectedSlotId = null;
            if (state.zone === "support" || state.zone === "forge") {
                state.status = `${getCurrentGroup().name} enfocado. Las demás interacciones quedan fuera hasta terminar esta zona.`;
                renderContext();
                updateWorldText();
            }
            return;
        }

        if (ref.kind === "member") {
            state.selectedGroupId = ref.groupId;
            state.selectedSlotId = ref.memberId;
            if (state.zone === "support") {
                state.status = `${getCurrentMember().name} quedó marcado como receptor directo de apoyo.`;
                renderContext();
                updateWorldText();
            }
        }
    });

    identityToggle.addEventListener("click", () => {
        state.widgetCompact = !state.widgetCompact;
        updateIdentityWidget();
    });

    exportKeysButton.addEventListener("click", exportIdentityKeys);

    stepButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const zone = button.dataset.zone;
            if (!state.unlockedZones.has(zone)) return;
            setZone(zone);
        });
    });
}

function createEnvironment() {
    const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(23, 25, 0.8, 84),
        new THREE.MeshStandardMaterial({
            color: 0x0a151f,
            roughness: 0.88,
            metalness: 0.12,
            emissive: 0x061018,
            emissiveIntensity: 0.74
        })
    );
    floor.position.y = -0.4;
    scene.add(floor);

    const innerPlate = new THREE.Mesh(
        new THREE.CircleGeometry(13.8, 90),
        new THREE.MeshStandardMaterial({
            color: 0x0d1c28,
            roughness: 0.74,
            metalness: 0.16,
            emissive: 0x0f2433,
            emissiveIntensity: 0.44
        })
    );
    innerPlate.rotation.x = -Math.PI / 2;
    innerPlate.position.y = 0.02;
    scene.add(innerPlate);

    [6.5, 10.6, 16.3].forEach((radius, index) => {
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(radius, index === 0 ? 0.1 : 0.08, 18, 120),
            new THREE.MeshBasicMaterial({ color: index === 0 ? 0xf0b45d : 0x6ed0ff, transparent: true, opacity: index === 0 ? 0.34 : 0.14 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05 + index * 0.01;
        scene.add(ring);
    });

    for (let index = 0; index < 12; index += 1) {
        const angle = (index / 12) * Math.PI * 2;
        const column = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.34, 7.4, 20),
            new THREE.MeshStandardMaterial({
                color: 0x162430,
                roughness: 0.56,
                metalness: 0.24,
                emissive: 0x0a1520,
                emissiveIntensity: 0.4
            })
        );
        column.position.set(Math.cos(angle) * 18.8, 3.7, Math.sin(angle) * 18.8);
        scene.add(column);
    }

    const starGeometry = new THREE.BufferGeometry();
    const positions = [];
    for (let index = 0; index < 1200; index += 1) {
        const radius = 30 + Math.random() * 44;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions.push(
            Math.sin(phi) * Math.cos(theta) * radius,
            Math.cos(phi) * radius * 0.6 + 10,
            Math.sin(phi) * Math.sin(theta) * radius
        );
    }
    starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xd8f1ff, size: 0.08, transparent: true, opacity: 0.84 }));
    scene.add(stars);
}

function createZoneMonuments() {
    Object.values(data.zones).forEach((zoneData) => {
        const root = new THREE.Group();
        root.position.copy(zoneData.position);

        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(zoneData.id === "support" ? 2.6 : 2.1, zoneData.id === "support" ? 2.9 : 2.3, 1, 42),
            new THREE.MeshStandardMaterial({
                color: 0x172632,
                roughness: 0.44,
                metalness: 0.24,
                emissive: 0x0a151d,
                emissiveIntensity: 0.46
            })
        );
        root.add(base);

        const crystal = new THREE.Mesh(
            zoneData.id === "support" ? new THREE.IcosahedronGeometry(1.1, 1) : new THREE.OctahedronGeometry(1, 0),
            new THREE.MeshStandardMaterial({
                color: new THREE.Color(zoneData.accent),
                roughness: 0.14,
                metalness: 0.38,
                emissive: new THREE.Color(zoneData.accent),
                emissiveIntensity: 1.32
            })
        );
        crystal.position.y = zoneData.id === "support" ? 1.7 : 1.45;
        root.add(crystal);

        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(zoneData.id === "support" ? 2.1 : 1.6, 0.06, 12, 80),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(zoneData.accent), transparent: true, opacity: 0.22 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 1.06;
        root.add(halo);

        const badge = createEmojiSprite(zoneData.emoji, zoneData.id === "support" ? 1.95 : 1.5, `${zoneData.accent}33`);
        badge.position.set(0, zoneData.id === "support" ? 3.1 : 2.7, 0);
        root.add(badge);

        const plaque = createPlaque(zoneData.label, `Zona ${zoneData.id}`, zoneData.accent);
        plaque.position.set(0, zoneData.id === "support" ? 4.2 : 3.7, 0);
        root.add(plaque);

        crystal.userData.ref = { kind: "zone-anchor", zone: zoneData.id };
        halo.userData.ref = { kind: "zone-anchor", zone: zoneData.id };
        badge.userData.ref = { kind: "zone-anchor", zone: zoneData.id };

        interactiveMeshes.push(crystal, halo, badge);
        scene.add(root);
        zoneData.visuals = { root, base, crystal, halo, badge, plaque };
    });
}

function createGroups() {
    data.groups.forEach((groupData, index) => {
        const root = new THREE.Group();
        root.position.copy(groupData.position);

        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(1.6, 1.9, 0.82, 36),
            new THREE.MeshStandardMaterial({
                color: 0x142430,
                roughness: 0.42,
                metalness: 0.26,
                emissive: 0x09131a,
                emissiveIntensity: 0.48
            })
        );
        root.add(base);

        const core = new THREE.Mesh(
            new THREE.IcosahedronGeometry(1.12, 1),
            new THREE.MeshStandardMaterial({
                color: new THREE.Color(groupData.accent),
                roughness: 0.2,
                metalness: 0.4,
                emissive: new THREE.Color(groupData.accent),
                emissiveIntensity: 1.18
            })
        );
        core.position.y = 1.72;
        root.add(core);

        const orbit = new THREE.Mesh(
            new THREE.TorusGeometry(1.88, 0.08, 12, 72),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(groupData.accent), transparent: true, opacity: 0.22 })
        );
        orbit.rotation.x = Math.PI / 2;
        orbit.position.y = 1.2;
        root.add(orbit);

        const badge = createEmojiSprite(groupData.emoji, 1.74, `${groupData.accent}26`);
        badge.position.set(0, 3.12, 0);
        root.add(badge);

        const plaque = createPlaque(groupData.name, "Ranking objeto", groupData.accent);
        plaque.position.set(0, 4.16, 0);
        root.add(plaque);

        const anchor = new THREE.Group();
        anchor.position.y = 1.85;
        root.add(anchor);

        core.userData.ref = { kind: "group", zones: ["support", "forge"], groupId: groupData.id };
        orbit.userData.ref = { kind: "group", zones: ["support", "forge"], groupId: groupData.id };
        badge.userData.ref = { kind: "group", zones: ["support", "forge"], groupId: groupData.id };

        interactiveMeshes.push(core, orbit, badge);
        scene.add(root);
        groupData.visuals = { root, base, core, orbit, badge, plaque, anchor, memberSprites: [], index };
        rebuildMemberSprites(groupData);
    });
}

function createMetaBeacon() {
    const root = new THREE.Group();
    root.position.set(0, 7.6, -6.8);
    const halo = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.12, 16, 100),
        new THREE.MeshStandardMaterial({
            color: 0xf0b45d,
            roughness: 0.18,
            metalness: 0.72,
            emissive: 0xf0b45d,
            emissiveIntensity: 1.14
        })
    );
    halo.rotation.x = Math.PI / 2;
    root.add(halo);

    const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.86, 1),
        new THREE.MeshStandardMaterial({
            color: 0xffebbc,
            roughness: 0.1,
            metalness: 0.36,
            emissive: 0xf0b45d,
            emissiveIntensity: 1.5
        })
    );
    root.add(core);

    const badge = createEmojiSprite("👁️", 1.72, "rgba(240,180,93,0.22)");
    badge.position.set(0, 2.2, 0);
    root.add(badge);
    scene.add(root);
    data.meta.visuals = { root, halo, core, badge };
}

function rebuildMemberSprites(groupData) {
    groupData.visuals.memberSprites.forEach((item) => {
        groupData.visuals.anchor.remove(item.sprite);
        groupData.visuals.anchor.remove(item.ring);
    });

    groupData.visuals.memberSprites = groupData.members.map((member, index) => {
        const sprite = createEmojiSprite(member.emoji, 1.02, `${groupData.accent}30`);
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.42, 0.03, 10, 42),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(groupData.accent), transparent: true, opacity: 0.16 })
        );
        ring.rotation.x = Math.PI / 2;

        sprite.userData.ref = { kind: "member", zone: "support", groupId: groupData.id, memberId: member.id };
        ring.userData.ref = { kind: "member", zone: "support", groupId: groupData.id, memberId: member.id };

        interactiveMeshes.push(sprite, ring);
        groupData.visuals.anchor.add(sprite);
        groupData.visuals.anchor.add(ring);
        return { sprite, ring, memberId: member.id, angleOffset: (index / Math.max(groupData.members.length, 1)) * Math.PI * 2 };
    });
}

function renderContext() {
    const config = zoneContent[state.zone];
    contextKicker.textContent = config.kicker;
    contextTitle.textContent = config.title;
    contextBlurb.textContent = config.blurb;
    sceneHint.textContent = config.hint;
    contextBody.innerHTML = "";

    if (state.zone === "identity") {
        const fragment = identityTemplate.content.cloneNode(true);
        const grid = fragment.getElementById("avatarGrid");

        avatarOptions.forEach((avatar) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `avatar-choice${state.selectedAvatar === avatar ? " active" : ""}`;
            button.textContent = avatar;
            button.addEventListener("click", () => {
                state.selectedAvatar = avatar;
                renderContext();
            });
            grid.appendChild(button);
        });

        const nameInput = fragment.getElementById("identityNameInput");
        nameInput.value = state.identity?.name || "";
        fragment.getElementById("generateIdentityButton").addEventListener("click", async () => {
            await generateIdentity(nameInput.value.trim() || randomName());
        });
        contextBody.appendChild(fragment);
        return;
    }

    if (state.zone === "play") {
        const fragment = playTemplate.content.cloneNode(true);
        fragment.getElementById("playRewardPreview").textContent = String(state.playGame.rewardReady);
        fragment.getElementById("pulseRound").textContent = `Aciertos: ${state.playGame.successes}/3`;
        fragment.getElementById("pulseStatus").textContent = state.playGame.lastMessage;
        fragment.getElementById("startPulseGame").addEventListener("click", startPulseGame);

        const catchButton = fragment.getElementById("catchPulseButton");
        catchButton.disabled = !state.playGame.running;
        catchButton.addEventListener("click", catchPulse);
        contextBody.appendChild(fragment);
        syncPulseMarker();
        return;
    }

    if (state.zone === "support") {
        const fragment = supportTemplate.content.cloneNode(true);
        const targetLabel = fragment.getElementById("supportTargetLabel");
        const walletLabel = fragment.getElementById("supportWalletLabel");
        const amountInput = fragment.getElementById("supportAmountInput");
        const amountText = fragment.getElementById("supportAmountText");
        const list = fragment.getElementById("supportTargetList");

        targetLabel.textContent = getSupportTargetLabel();
        walletLabel.textContent = String(state.credits);

        const maxAmount = Math.max(10, Math.floor(state.credits / 10) * 10 || 10);
        amountInput.max = String(maxAmount);
        amountInput.value = String(Math.min(maxAmount, state.credits >= 40 ? 40 : maxAmount));
        amountText.textContent = amountInput.value;
        amountInput.addEventListener("input", () => {
            amountText.textContent = amountInput.value;
        });

        data.groups.forEach((groupData) => {
            list.appendChild(makeObjectChip(groupData.emoji, groupData.name, `${formatNumber(groupData.support)} apoyo`, state.selectedGroupId === groupData.id && !state.selectedSlotId, () => {
                state.selectedGroupId = groupData.id;
                state.selectedSlotId = null;
                renderContext();
            }));

            groupData.members.forEach((member) => {
                list.appendChild(makeObjectChip(member.emoji, member.name, `${formatNumber(member.support)} apoyo · ${groupData.name}`, state.selectedSlotId === member.id, () => {
                    state.selectedGroupId = groupData.id;
                    state.selectedSlotId = member.id;
                    renderContext();
                }));
            });
        });

        const deliverButton = fragment.getElementById("deliverCreditsButton");
        const canDeliver = Boolean(getSupportTarget()) && state.credits >= Number(amountInput.value) && state.credits > 0;
        deliverButton.disabled = !canDeliver;
        deliverButton.addEventListener("click", () => deliverCredits(Number(amountInput.value)));
        contextBody.appendChild(fragment);
        return;
    }

    const fragment = forgeTemplate.content.cloneNode(true);
    const targetLabel = fragment.getElementById("forgeTargetLabel");
    const forgeNameInput = fragment.getElementById("forgeNameInput");
    const forgeEmojiInput = fragment.getElementById("forgeEmojiInput");
    const forgeButton = fragment.getElementById("forgeObjectButton");
    const currentGroup = getCurrentGroup();
    targetLabel.textContent = currentGroup ? currentGroup.name : "Sin ranking activo";
    forgeButton.disabled = !(currentGroup && state.credits >= forgeCost);
    forgeButton.addEventListener("click", () => {
        const name = forgeNameInput.value.trim();
        const emoji = forgeEmojiInput.value.trim() || "✨";
        forgeObject(name, emoji);
    });
    contextBody.appendChild(fragment);
}

function makeObjectChip(emoji, title, meta, active, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `object-chip${active ? " active" : ""}`;
    button.innerHTML = `
        <span class="object-emoji">${emoji}</span>
        <span>
            <span class="object-title">${title}</span>
            <span class="object-meta">${meta}</span>
        </span>
        <span class="object-score">></span>
    `;
    button.addEventListener("click", onClick);
    return button;
}

function updateIdentityWidget() {
    identityWidget.classList.toggle("compact", state.widgetCompact);
    identityToggle.textContent = state.widgetCompact ? "Expandir" : "Contraer";
    creditLabel.textContent = `${state.credits} créditos`;

    if (!state.identity) {
        avatarBadge.textContent = "?";
        identityName.textContent = "Aún sin identidad";
        identityHint.textContent = "Genera una identidad local. Después podrás exportar las llaves y conservar tu historia.";
        identityState.textContent = "Sin activar";
        exportKeysButton.disabled = true;
        return;
    }

    avatarBadge.textContent = state.identity.avatar;
    identityName.textContent = state.identity.name;
    identityHint.textContent = `Actor pseudónimo ${state.identity.id}. La identidad vive en este navegador hasta que la exportes.`;
    identityState.textContent = "Activa";
    exportKeysButton.disabled = false;
}

function updateStepRail() {
    stepButtons.forEach((button) => {
        const zone = button.dataset.zone;
        button.classList.toggle("locked", !state.unlockedZones.has(zone));
        button.classList.toggle("active", state.zone === zone);
    });
}

function updateWorldText() {
    worldStatus.textContent = state.status;
    worldSeason.textContent = seasonLabel();
}

function setZone(zone) {
    if (!state.unlockedZones.has(zone)) return;
    state.zone = zone;
    state.status = statusForZone(zone);
    updateSceneTheme();
    updateStepRail();
    renderContext();
    contextBody.scrollTop = 0;
    updateWorldText();
}

async function generateIdentity(name) {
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
        avatar: state.selectedAvatar,
        privateJwk,
        publicJwk
    };

    localStorage.setItem("observatorio_identity", JSON.stringify(state.identity));
    state.unlockedZones.add("play");
    state.widgetCompact = true;
    state.status = `${name} quedó acuñado. Ahora el prisma de juego es la única zona viva.`;
    updateIdentityWidget();
    updateStepRail();
    setZone("play");
}

function hydrateIdentity() {
    if (!state.identity) return;
    state.unlockedZones.add("play");
    state.widgetCompact = true;
    state.status = `${state.identity.name} volvió al observatorio. El prisma de juego ya puede activarse.`;
}

function exportIdentityKeys() {
    if (!state.identity) return;
    const blob = new Blob([JSON.stringify(state.identity, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugify(state.identity.name)}-identity.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    state.status = "La identidad fue exportada como archivo local. Guárdala si te importa conservar la historia.";
    updateWorldText();
}

function startPulseGame() {
    state.playGame.running = true;
    state.playGame.successes = 0;
    state.playGame.rewardReady = 0;
    state.playGame.lastMessage = "El pulso ya se mueve. Atrápalo cuando entre en la ventana ámbar.";
    state.status = "Mini juego activo. Solo el prisma importa por ahora.";
    renderContext();
    updateWorldText();
}

function catchPulse() {
    if (!state.playGame.running) return;
    const inside = state.playGame.marker >= 0.58 && state.playGame.marker <= 0.72;

    if (inside) {
        state.playGame.successes += 1;
        state.playGame.lastMessage = `Impacto limpio. ${state.playGame.successes} de 3 aciertos.`;
        spawnBurst(data.zones.play.position.clone().add(new THREE.Vector3(0, 2.2, 0)), data.zones.play.position.clone().add(new THREE.Vector3(0, 3.2, 0)), data.zones.play.accent, 8);
    } else {
        state.playGame.lastMessage = "Fallaste el rango. Espera el próximo pulso y vuelve a intentar.";
    }

    if (state.playGame.successes >= 3) {
        finishPulseGame();
    } else {
        renderContext();
    }
}

function finishPulseGame() {
    state.playGame.running = false;
    const reward = 120;
    state.playGame.rewardReady = reward;
    state.credits += reward;
    state.unlockedZones.add("support");
    state.unlockedZones.add("forge");
    state.status = `Ronda completada. Recibiste ${reward} créditos. El altar y la forja ya están desbloqueados.`;
    state.playGame.lastMessage = `Ronda resuelta. ${reward} créditos fueron añadidos a tu widget.`;
    updateIdentityWidget();
    updateStepRail();
    renderContext();
    updateWorldText();
}

function deliverCredits(amount) {
    const target = getSupportTarget();
    if (!target || amount <= 0 || state.credits < amount) return;
    target.support += amount;
    if (target.trust !== undefined) {
        target.trust = clamp(target.trust + 0.02, 0.2, 0.97);
    }
    state.credits -= amount;
    recomputeMetrics();
    updateIdentityWidget();
    state.status = `${amount} créditos fueron entregados manualmente a ${target.name}.`;
    spawnBurst(data.zones.support.visuals.root.position.clone().add(new THREE.Vector3(0, 2.5, 0)), getBurstTarget(target), getAccentForTarget(target), 12);
    renderContext();
    updateWorldText();
}

function forgeObject(name, emoji) {
    const groupData = getCurrentGroup();
    if (!groupData || !name || state.credits < forgeCost) {
        state.status = "La forja necesita un ranking enfocado, nombre breve y créditos suficientes.";
        updateWorldText();
        return;
    }

    const memberId = `${slugify(name)}-${Math.floor(Math.random() * 10000)}`;
    groupData.members.push({
        id: memberId,
        name,
        emoji,
        support: 0,
        trust: 0.32
    });
    state.credits -= forgeCost;
    state.selectedSlotId = memberId;
    rebuildMemberSprites(groupData);
    recomputeMetrics();
    updateIdentityWidget();
    state.status = `${emoji} ${name} fue forjado dentro de ${groupData.name}.`;
    spawnBurst(data.zones.forge.visuals.root.position.clone().add(new THREE.Vector3(0, 2.4, 0)), groupData.visuals.root.position.clone().add(new THREE.Vector3(0, 2.4, 0)), data.zones.forge.accent, 14);
    renderContext();
    updateWorldText();
}

function recomputeMetrics() {
    data.groups.forEach((groupData) => {
        groupData.support = groupData.members.reduce((acc, member) => acc + member.support, 0);
    });
    data.meta.support = data.groups.reduce((acc, groupData) => acc + groupData.support, 0);
    data.meta.trust = average(data.groups.map((groupData) => average(groupData.members.map((member) => member.trust))));
}

function animate(now = performance.now()) {
    requestAnimationFrame(animate);
    const time = now * 0.001;
    updateHoverState();
    updateCamera();
    updateWorld(time);
    updatePulseGame(time);
    updateSparkBursts(time);
    renderer.render(scene, camera);
}

function updateCamera() {
    const target = getCameraTarget();
    const drift = new THREE.Vector3(pointerDrift.x * 1.1, pointerDrift.y * 0.55, 0);
    camera.position.lerp(target.position.clone().add(drift), 0.055);
    const lookTarget = target.lookAt.clone().add(new THREE.Vector3(pointerDrift.x * 0.35, pointerDrift.y * 0.18, 0));
    state.lookAt.lerp(lookTarget, 0.06);
    camera.lookAt(state.lookAt);
}

function getCameraTarget() {
    if (state.zone === "identity") {
        return {
            position: new THREE.Vector3(0.4, 7.6, 16.4),
            lookAt: data.zones.identity.visuals.root.position.clone().add(new THREE.Vector3(0, 2.2, 0))
        };
    }

    if (state.zone === "play") {
        return {
            position: new THREE.Vector3(0.2, 7.4, 16.8),
            lookAt: data.zones.play.visuals.root.position.clone().add(new THREE.Vector3(0, 2.1, 0))
        };
    }

    if (state.zone === "support") {
        const altar = data.zones.support.visuals.root.position.clone();
        const vault = getCurrentGroup() ? getCurrentGroup().visuals.root.position.clone() : altar.clone();
        const target = altar.lerp(vault, 0.38);
        return {
            position: new THREE.Vector3(0, 8.6, 19.2),
            lookAt: target.add(new THREE.Vector3(0, 2.1, 0))
        };
    }

    const forgeAnchor = data.zones.forge.visuals.root.position.clone();
    const vault = getCurrentGroup() ? getCurrentGroup().visuals.root.position.clone() : forgeAnchor.clone();
    return {
        position: new THREE.Vector3(1.4, 8.2, 20.4),
        lookAt: forgeAnchor.lerp(vault, 0.58).add(new THREE.Vector3(0, 2.1, 0))
    };
}

function updateWorld(time) {
    Object.values(data.zones).forEach((zoneData, index) => {
        const pose = getZoneScenePose(zoneData.id);
        const targetPosition = pose.position.clone();
        targetPosition.y += Math.sin(time * 0.8 + index) * 0.12;
        zoneData.visuals.root.visible = pose.visible;
        zoneData.visuals.root.position.lerp(targetPosition, 0.08);
        zoneData.visuals.root.scale.lerp(new THREE.Vector3(pose.scale, pose.scale, pose.scale), 0.08);
        zoneData.visuals.crystal.rotation.y += 0.013;
        zoneData.visuals.halo.rotation.z += 0.012;
        zoneData.visuals.crystal.scale.setScalar(pose.active ? 1.16 : 1);
        zoneData.visuals.crystal.material.emissiveIntensity = THREE.MathUtils.lerp(zoneData.visuals.crystal.material.emissiveIntensity, pose.emissive, 0.08);
        zoneData.visuals.halo.material.opacity = THREE.MathUtils.lerp(zoneData.visuals.halo.material.opacity, pose.haloOpacity, 0.08);
        zoneData.visuals.badge.scale.setScalar(pose.active ? 1.08 : 0.92);
        zoneData.visuals.badge.material.opacity = THREE.MathUtils.lerp(zoneData.visuals.badge.material.opacity, pose.badgeOpacity, 0.08);
        zoneData.visuals.plaque.material.opacity = THREE.MathUtils.lerp(zoneData.visuals.plaque.material.opacity, pose.badgeOpacity, 0.08);
    });

    data.groups.forEach((groupData, groupIndex) => {
        const pose = getGroupScenePose(groupData);
        const supportScale = 0.96 + groupData.support / 6200;
        const selectedGroup = state.selectedGroupId === groupData.id;
        const targetPosition = pose.position.clone();
        targetPosition.y += Math.sin(time * 0.75 + groupIndex) * 0.12;
        groupData.visuals.root.visible = pose.visible;
        groupData.visuals.root.position.lerp(targetPosition, 0.08);
        groupData.visuals.root.scale.lerp(new THREE.Vector3(pose.scale, pose.scale, pose.scale), 0.08);
        groupData.visuals.core.rotation.y += 0.012;
        groupData.visuals.orbit.rotation.z += 0.01;
        groupData.visuals.core.scale.setScalar(pose.visible ? supportScale + (selectedGroup ? 0.1 : 0) : 0.72);
        groupData.visuals.core.material.emissiveIntensity = THREE.MathUtils.lerp(groupData.visuals.core.material.emissiveIntensity, pose.coreEmissive, 0.08);
        groupData.visuals.orbit.material.opacity = THREE.MathUtils.lerp(groupData.visuals.orbit.material.opacity, pose.orbitOpacity, 0.08);
        groupData.visuals.badge.material.opacity = THREE.MathUtils.lerp(groupData.visuals.badge.material.opacity, pose.badgeOpacity, 0.08);
        groupData.visuals.plaque.material.opacity = THREE.MathUtils.lerp(groupData.visuals.plaque.material.opacity, pose.badgeOpacity, 0.08);
        groupData.visuals.memberSprites.forEach((item, memberIndex) => {
            const angle = time * (0.58 + groupIndex * 0.05) + item.angleOffset;
            const radius = pose.memberRadius;
            item.sprite.visible = pose.membersVisible;
            item.ring.visible = pose.membersVisible;
            item.sprite.position.set(Math.cos(angle) * radius, 1.8 + Math.sin(time * 1.1 + memberIndex) * 0.1, Math.sin(angle) * radius);
            item.ring.position.copy(item.sprite.position);
            const selected = state.selectedSlotId === item.memberId;
            item.sprite.scale.setScalar(pose.membersVisible ? (selected ? 1.18 : 1) : 0.72);
            item.ring.scale.setScalar(selected ? 1.1 : 1);
            item.ring.material.opacity = pose.membersVisible ? (selected ? 0.44 : 0.16) : 0.02;
        });
    });

    if (data.meta.visuals) {
        data.meta.visuals.root.visible = state.zone === "support" || state.zone === "forge";
        data.meta.visuals.root.position.lerp(state.zone === "support" ? new THREE.Vector3(0, 7.6, -8.8) : new THREE.Vector3(0, 8.2, -10.4), 0.05);
        data.meta.visuals.halo.rotation.z += 0.008;
        data.meta.visuals.core.rotation.y += 0.012;
        data.meta.visuals.halo.material.emissiveIntensity = THREE.MathUtils.lerp(data.meta.visuals.halo.material.emissiveIntensity, state.zone === "support" ? 1.3 : 0.9, 0.08);
        data.meta.visuals.badge.material.opacity = THREE.MathUtils.lerp(data.meta.visuals.badge.material.opacity, state.zone === "support" || state.zone === "forge" ? 0.85 : 0.04, 0.08);
    }
}

function updatePulseGame(time) {
    if (!state.playGame.running) return;
    state.playGame.marker = (Math.sin(time * 3.8) + 1) * 0.5;
    syncPulseMarker();
}

function syncPulseMarker() {
    const marker = contextBody.querySelector("#pulseMarker");
    if (marker) {
        marker.style.left = `${state.playGame.marker * 100}%`;
    }
}

function updateHoverState() {
    const hit = pickInteractive();
    const ref = hit ? hit.object.userData.ref : null;
    state.hoveredRef = ref;
    canvas.style.cursor = ref && refAllowsZone(ref) ? "pointer" : "default";
}

function pickInteractive() {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    return hits[0] || null;
}

function updateSparkBursts(time) {
    for (let index = sparkBursts.length - 1; index >= 0; index -= 1) {
        const spark = sparkBursts[index];
        const progress = clamp((time - spark.bornAt) / spark.duration, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        spark.mesh.position.lerpVectors(spark.start, spark.end, eased);
        spark.mesh.scale.setScalar(1 + Math.sin(progress * Math.PI) * 1.6);
        spark.mesh.material.opacity = 0.88 * (1 - progress);
        if (progress >= 1) {
            scene.remove(spark.mesh);
            sparkBursts.splice(index, 1);
        }
    }
}

function spawnBurst(start, end, color, count) {
    const tint = new THREE.Color(color);
    for (let index = 0; index < count; index += 1) {
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.08 + Math.random() * 0.08, 10, 10),
            new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.84 })
        );
        mesh.position.copy(start.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)));
        scene.add(mesh);
        sparkBursts.push({
            mesh,
            start: mesh.position.clone(),
            end: end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9)),
            bornAt: performance.now() * 0.001,
            duration: 0.75 + Math.random() * 0.4
        });
    }
}

function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

function createPlaque(title, subtitle, accent) {
    const canvasEl = document.createElement("canvas");
    canvasEl.width = 1024;
    canvasEl.height = 320;
    const ctx = canvasEl.getContext("2d");
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    ctx.fillStyle = "rgba(7, 14, 20, 0.82)";
    roundRect(ctx, 20, 24, 984, 268, 42);
    ctx.fill();
    ctx.strokeStyle = `${accent}aa`;
    ctx.lineWidth = 4;
    roundRect(ctx, 20, 24, 984, 268, 42);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.font = "700 68px Cinzel, serif";
    ctx.fillText(title, 56, 128);
    ctx.fillStyle = accent;
    ctx.font = "800 28px Manrope, sans-serif";
    ctx.fillText(subtitle.toUpperCase(), 58, 196);
    const texture = new THREE.CanvasTexture(canvasEl);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.28), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
}

function createEmojiSprite(emoji, size, background) {
    const canvasEl = document.createElement("canvas");
    canvasEl.width = 256;
    canvasEl.height = 256;
    const ctx = canvasEl.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "150px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, 128, 138);
    const texture = new THREE.CanvasTexture(canvasEl);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(size, size, 1);
    return sprite;
}

function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function loadStoredIdentity() {
    try {
        const raw = localStorage.getItem("observatorio_identity");
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function getCurrentGroup() {
    return data.groups.find((groupData) => groupData.id === state.selectedGroupId) || null;
}

function getCurrentMember() {
    const groupData = getCurrentGroup();
    return groupData ? groupData.members.find((member) => member.id === state.selectedSlotId) || null : null;
}

function getSupportTarget() {
    return getCurrentMember() || getCurrentGroup();
}

function getSupportTargetLabel() {
    const member = getCurrentMember();
    if (member) return `${member.emoji} ${member.name}`;
    const groupData = getCurrentGroup();
    return groupData ? `${groupData.emoji} ${groupData.name}` : "Sin objetivo";
}

function getBurstTarget() {
    const group = getCurrentGroup();
    return group ? group.visuals.root.position.clone().add(new THREE.Vector3(0, 2.5, 0)) : data.zones.support.visuals.root.position.clone().add(new THREE.Vector3(0, 2.5, 0));
}

function getAccentForTarget() {
    const group = getCurrentGroup();
    return group ? group.accent : data.zones.support.accent;
}

function statusForZone(zone) {
    if (zone === "identity") return "Nada se abre sin una identidad local. Esta es la única zona viva por ahora.";
    if (zone === "play") return "La zona de juego ya está activa. Demuestra el ciclo y recoge créditos.";
    if (zone === "support") return "Ahora sí importa decidir. Solo el altar y los objetos de apoyo quedan vivos.";
    return "La forja ya respira. Solo aquí puedes convertir créditos en nuevos objetos.";
}

function seasonLabel() {
    if (state.zone === "identity") return "Protocolo de encendido";
    if (state.zone === "play") return "Ritmo de forja";
    if (state.zone === "support") return "Temporada de consagración";
    return "Temporada de invocación";
}

function average(values) {
    return values.length ? values.reduce((acc, value) => acc + value, 0) / values.length : 0;
}

function formatNumber(value) {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
    return String(Math.round(value));
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function refAllowsZone(ref) {
    return Array.isArray(ref.zones) ? ref.zones.includes(state.zone) : ref.zone === state.zone;
}

function updateSceneTheme() {
    const theme = sceneThemes[state.zone];
    document.body.dataset.zone = state.zone;
    renderer.setClearColor(theme.clear, 0.28);
    warmGlow.color.setHex(theme.warm);
    warmGlow.intensity = theme.warmIntensity;
    coolGlow.color.setHex(theme.cool);
    coolGlow.intensity = theme.coolIntensity;
    forgeGlow.color.setHex(theme.forge);
    forgeGlow.intensity = theme.forgeIntensity;
}

function getZoneScenePose(zoneId) {
    const activeLayout = sceneZoneLayouts[state.zone] || sceneZoneLayouts.identity;
    const layout = activeLayout[zoneId] || [0, 1.6, -12];
    const unlocked = state.unlockedZones.has(zoneId);
    const active = zoneId === state.zone;
    return {
        position: vectorFromArray(layout),
        scale: active ? 1.14 : unlocked ? 0.76 : 0.62,
        visible: active || unlocked || zoneId === "identity",
        active,
        emissive: active ? 1.45 : unlocked ? 0.9 : 0.42,
        haloOpacity: active ? 0.44 : unlocked ? 0.18 : 0.08,
        badgeOpacity: active ? 1 : unlocked ? 0.86 : 0.38
    };
}

function getGroupScenePose(groupData) {
    if (state.zone === "support") {
        const base = vectorFromArray(supportVaultLayout[groupData.visuals.index] || [0, 1.8, -8]);
        const selected = state.selectedGroupId === groupData.id;
        if (selected) {
            base.z += 1.2;
            base.y += 0.08;
        }
        return {
            position: base,
            visible: true,
            scale: selected ? 1.08 : 0.96,
            orbitOpacity: selected ? 0.36 : 0.16,
            coreEmissive: selected ? 1.45 : 0.92,
            badgeOpacity: selected ? 1 : 0.86,
            membersVisible: selected,
            memberRadius: selected ? 2.55 : 2.1
        };
    }

    if (state.zone === "forge") {
        const ordered = forgeGroupOrder();
        const slotIndex = ordered.indexOf(groupData.id);
        if (slotIndex === -1) {
            return {
                position: new THREE.Vector3(0, -12, -8),
                visible: false,
                scale: 0.5,
                orbitOpacity: 0.02,
                coreEmissive: 0.4,
                badgeOpacity: 0.02,
                membersVisible: false,
                memberRadius: 1.8
            };
        }
        return {
            position: vectorFromArray(forgeVaultLayout[slotIndex] || [12 + slotIndex * 4, 1.7, -8]),
            visible: true,
            scale: slotIndex === 0 ? 1.08 : 0.82,
            orbitOpacity: slotIndex === 0 ? 0.34 : 0.12,
            coreEmissive: slotIndex === 0 ? 1.42 : 0.78,
            badgeOpacity: slotIndex === 0 ? 1 : 0.7,
            membersVisible: false,
            memberRadius: 2
        };
    }

    return {
        position: new THREE.Vector3(0, -12, -8),
        visible: false,
        scale: 0.48,
        orbitOpacity: 0.02,
        coreEmissive: 0.38,
        badgeOpacity: 0.02,
        membersVisible: false,
        memberRadius: 1.8
    };
}

function forgeGroupOrder() {
    const currentId = state.selectedGroupId;
    return data.groups
        .slice()
        .sort((left, right) => {
            if (left.id === currentId) return -1;
            if (right.id === currentId) return 1;
            return left.visuals.index - right.visuals.index;
        })
        .map((groupData) => groupData.id);
}

function vectorFromArray(values) {
    return new THREE.Vector3(values[0], values[1], values[2]);
}

function slugify(value) {
    return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "slot";
}

function randomName() {
    const names = ["Neon Pilgrim", "Mirror Thread", "Velvet Orbit", "Quartz Echo", "Signal Bloom"];
    return names[Math.floor(Math.random() * names.length)];
}