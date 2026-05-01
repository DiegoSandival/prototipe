const ROOT_DEFINITIONS = [
    { id: 'root_universe', name: 'Universe', type: 'root', parentId: null },
    { id: 'root_worlds', name: 'Worlds', type: 'root', parentId: 'root_universe' },
    { id: 'root_assets', name: 'Assets', type: 'root', parentId: 'root_universe' },
    { id: 'root_logic', name: 'Logic', type: 'root', parentId: 'root_universe' },
    { id: 'root_prefabs', name: 'Prefabs', type: 'root', parentId: 'root_universe' },
    { id: 'root_structures', name: 'Structures', type: 'root', parentId: 'root_universe' },
    { id: 'root_paths', name: 'Paths', type: 'root', parentId: 'root_universe' },
    { id: 'root_graphs', name: 'Graphs', type: 'root', parentId: 'root_universe' },
    { id: 'root_data', name: 'Data', type: 'root', parentId: 'root_universe' },
    { id: 'root_systems', name: 'Systems', type: 'root', parentId: 'root_universe' }
];

export class UniverseStore {
    constructor() {
        this.schemaVersion = 1;
        this.nodes = new Map();
        this.listeners = new Set();
        this.idCounters = new Map();

        this.seedRoots();
        this.ensureMainWorld();
    }

    seedRoots() {
        ROOT_DEFINITIONS.forEach((root) => {
            const node = this.createBaseNode(root);
            this.nodes.set(node.id, node);
        });

        ROOT_DEFINITIONS.forEach((root) => {
            if (root.parentId) {
                const parent = this.requireNode(root.parentId);
                parent.childIds.push(root.id);
            }
        });
    }

    ensureMainWorld() {
        const world = this.createNode({
            id: 'world_main',
            name: 'Main World',
            type: 'world',
            parentId: 'root_worlds',
            props: {
                background: '#000000',
                gravity: [0, -9.8, 0],
                activeCameraId: null
            }
        });

        const structureSeeds = this.createNode({
            id: 'group_structure_seeds',
            name: 'Structure Seeds',
            type: 'group',
            parentId: world.id,
            props: {
                role: 'scene-seeds'
            }
        });

        this.createNode({
            id: 'marker_home',
            name: 'Home',
            type: 'marker',
            parentId: world.id,
            props: {
                position: [0, 0, 0],
                role: 'home'
            }
        });

        return structureSeeds;
    }

    createBaseNode({ id, name, type, parentId = null, props = {}, refs = [], tags = [] }) {
        const now = Date.now();

        return {
            id,
            name,
            type,
            parentId,
            childIds: [],
            refs: [...refs],
            props: { ...props },
            tags: [...tags],
            enabled: true,
            visible: true,
            locked: false,
            version: 1,
            createdAt: now,
            updatedAt: now
        };
    }

    buildId(type) {
        const next = (this.idCounters.get(type) || 0) + 1;
        this.idCounters.set(type, next);
        return `${type}_${String(next).padStart(3, '0')}`;
    }

    createNode({ id, name, type, parentId = null, props = {}, refs = [], tags = [] }) {
        const nodeId = id || this.buildId(type);
        if (this.nodes.has(nodeId)) {
            return this.requireNode(nodeId);
        }

        const node = this.createBaseNode({ id: nodeId, name, type, parentId, props, refs, tags });
        this.nodes.set(node.id, node);

        if (parentId) {
            const parent = this.requireNode(parentId);
            if (!parent.childIds.includes(node.id)) {
                parent.childIds.push(node.id);
                parent.updatedAt = Date.now();
            }
        }

        this.emitChange({ type: 'create', nodeId: node.id });
        return node;
    }

    getNode(nodeId) {
        return this.nodes.get(nodeId) || null;
    }

    getAllNodes() {
        return Array.from(this.nodes.values());
    }

    requireNode(nodeId) {
        const node = this.getNode(nodeId);
        if (!node) {
            throw new Error(`Universe node not found: ${nodeId}`);
        }
        return node;
    }

    updateNode(nodeId, updater) {
        const node = this.requireNode(nodeId);
        const draft = {
            ...node,
            props: { ...node.props },
            refs: [...node.refs],
            tags: [...node.tags],
            childIds: [...node.childIds]
        };

        updater(draft);
        draft.updatedAt = Date.now();
        this.nodes.set(nodeId, draft);
        this.emitChange({ type: 'update', nodeId });
        return draft;
    }

    moveNode(nodeId, nextParentId) {
        const node = this.requireNode(nodeId);
        if (node.parentId === nextParentId) return node;

        if (node.parentId) {
            const oldParent = this.requireNode(node.parentId);
            oldParent.childIds = oldParent.childIds.filter((childId) => childId !== nodeId);
            oldParent.updatedAt = Date.now();
        }

        const nextParent = this.requireNode(nextParentId);
        if (!nextParent.childIds.includes(nodeId)) {
            nextParent.childIds.push(nodeId);
            nextParent.updatedAt = Date.now();
        }

        return this.updateNode(nodeId, (draft) => {
            draft.parentId = nextParentId;
        });
    }

    deleteNode(nodeId) {
        const node = this.requireNode(nodeId);
        [...node.childIds].forEach((childId) => this.deleteNode(childId));

        if (node.parentId) {
            const parent = this.requireNode(node.parentId);
            parent.childIds = parent.childIds.filter((childId) => childId !== nodeId);
            parent.updatedAt = Date.now();
        }

        this.nodes.delete(nodeId);
        this.emitChange({ type: 'delete', nodeId });
    }

    serialize() {
        return {
            schemaVersion: this.schemaVersion,
            rootIds: ['root_universe'],
            nodes: Object.fromEntries(this.nodes.entries())
        };
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    emitChange(event) {
        this.listeners.forEach((listener) => listener(event, this));
    }

    createStructureSeed(position) {
        return this.createNode({
            name: `Seed ${this.buildId('seed')}`,
            type: 'entity',
            parentId: 'group_structure_seeds',
            props: {
                role: 'seed',
                position: [...position],
                renderable: true,
                selectable: true
            }
        });
    }

    updateHomeMarker(position) {
        return this.updateNode('marker_home', (draft) => {
            draft.props.position = [...position];
        });
    }
}