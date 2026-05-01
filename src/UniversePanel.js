export class UniversePanel {
    constructor(universeStore) {
        this.universeStore = universeStore;
        this.selectedNodeId = 'world_main';

        this.treeEl = document.getElementById('universeTree');
        this.inspectorEl = document.getElementById('universeInspector');
        this.statsEl = document.getElementById('universeStats');

        this.handleClick = this.handleClick.bind(this);
        this.handleInput = this.handleInput.bind(this);

        this.treeEl.addEventListener('click', this.handleClick);
        this.inspectorEl.addEventListener('click', this.handleClick);
        this.inspectorEl.addEventListener('input', this.handleInput);
        this.inspectorEl.addEventListener('change', this.handleInput);

        this.unsubscribe = this.universeStore.subscribe(() => {
            if (!this.universeStore.getNode(this.selectedNodeId)) {
                this.selectedNodeId = 'world_main';
            }
            this.render();
        });

        this.render();
    }

    render() {
        const root = this.universeStore.getNode('root_universe');
        if (!root) return;

        this.statsEl.textContent = `${this.universeStore.getAllNodes().length} nodes`;
        this.treeEl.innerHTML = this.renderNodeBranch(root.id, 0);
        this.renderInspector();
    }

    renderNodeBranch(nodeId, depth) {
        const node = this.universeStore.requireNode(nodeId);
        const selectedClass = node.id === this.selectedNodeId ? 'isSelected' : '';
        const disabledState = node.enabled ? '' : 'off';
        const hiddenState = node.visible ? '' : 'hidden';
        const stateText = [disabledState, hiddenState].filter(Boolean).join(' · ');

        const childrenMarkup = node.childIds
            .map((childId) => this.renderNodeBranch(childId, depth + 1))
            .join('');

        return `
            <div class="treeNode">
                <button class="treeNodeRow ${selectedClass}" data-node-id="${node.id}" type="button">
                    <span class="treeIndent" style="margin-left:${depth * 14}px"></span>
                    <span class="treeType">${node.type}</span>
                    <span class="treeName">${this.escapeHtml(node.name)}</span>
                    <span class="treeState">${stateText}</span>
                </button>
                ${childrenMarkup}
            </div>
        `;
    }

    renderInspector() {
        const node = this.universeStore.getNode(this.selectedNodeId);
        if (!node) {
            this.inspectorEl.innerHTML = '<div class="inspectorEmpty">No node selected.</div>';
            return;
        }

        this.inspectorEl.innerHTML = `
            <div class="inspectorGrid">
                <label for="inspectorName">Name</label>
                <input id="inspectorName" data-field="name" type="text" value="${this.escapeAttribute(node.name)}">

                <label for="inspectorType">Type</label>
                <input id="inspectorType" type="text" value="${this.escapeAttribute(node.type)}" disabled>

                <label for="inspectorEnabled">Enabled</label>
                <input id="inspectorEnabled" data-field="enabled" type="checkbox" ${node.enabled ? 'checked' : ''}>

                <label for="inspectorVisible">Visible</label>
                <input id="inspectorVisible" data-field="visible" type="checkbox" ${node.visible ? 'checked' : ''}>

                <label for="inspectorTags">Tags</label>
                <input id="inspectorTags" data-field="tags" type="text" value="${this.escapeAttribute(node.tags.join(', '))}">

                <label for="inspectorProps">Props</label>
                <textarea id="inspectorProps" data-field="props">${this.escapeHtml(JSON.stringify(node.props, null, 2))}</textarea>
            </div>
            <div class="inspectorMeta">
                <div>ID: ${this.escapeHtml(node.id)}</div>
                <div>Parent: ${this.escapeHtml(node.parentId || 'none')}</div>
                <div>Children: ${node.childIds.length}</div>
                <div>Refs: ${node.refs.length}</div>
            </div>
            <div class="inspectorActions">
                <button type="button" data-action="create-child" data-child-type="group">+ Group</button>
                <button type="button" data-action="create-child" data-child-type="entity">+ Entity</button>
                <button type="button" data-action="create-child" data-child-type="script">+ Script</button>
                <button type="button" data-action="delete-node" ${node.type === 'root' ? 'disabled' : ''}>Delete</button>
            </div>
        `;
    }

    handleClick(event) {
        const nodeButton = event.target.closest('[data-node-id]');
        if (nodeButton) {
            this.selectedNodeId = nodeButton.dataset.nodeId;
            this.render();
            return;
        }

        const actionButton = event.target.closest('[data-action]');
        if (!actionButton) return;

        const action = actionButton.dataset.action;
        if (action === 'create-child') {
            const parent = this.universeStore.requireNode(this.selectedNodeId);
            const childType = actionButton.dataset.childType;
            const childName = `${childType[0].toUpperCase()}${childType.slice(1)} ${parent.childIds.length + 1}`;
            const child = this.universeStore.createNode({
                name: childName,
                type: childType,
                parentId: parent.id,
                props: this.getDefaultProps(childType)
            });
            this.selectedNodeId = child.id;
            this.render();
            return;
        }

        if (action === 'delete-node') {
            const node = this.universeStore.getNode(this.selectedNodeId);
            if (!node || node.type === 'root') return;
            const fallbackId = node.parentId || 'world_main';
            this.universeStore.deleteNode(node.id);
            this.selectedNodeId = fallbackId;
            this.render();
        }
    }

    handleInput(event) {
        const field = event.target.dataset.field;
        if (!field) return;

        if (field === 'name') {
            this.universeStore.updateNode(this.selectedNodeId, (draft) => {
                draft.name = event.target.value || draft.name;
            });
            return;
        }

        if (field === 'enabled' || field === 'visible') {
            this.universeStore.updateNode(this.selectedNodeId, (draft) => {
                draft[field] = event.target.checked;
            });
            return;
        }

        if (field === 'tags') {
            this.universeStore.updateNode(this.selectedNodeId, (draft) => {
                draft.tags = event.target.value
                    .split(',')
                    .map((tag) => tag.trim())
                    .filter(Boolean);
            });
            return;
        }

        if (field === 'props' && event.type === 'change') {
            try {
                const nextProps = JSON.parse(event.target.value || '{}');
                this.universeStore.updateNode(this.selectedNodeId, (draft) => {
                    draft.props = nextProps;
                });
            } catch (error) {
                console.warn('[Universe] Props JSON inválido:', error);
                this.renderInspector();
            }
        }
    }

    getDefaultProps(type) {
        switch (type) {
            case 'group':
                return { role: 'group' };
            case 'entity':
                return {
                    transform: {
                        position: [0, 0, 0],
                        rotation: [0, 0, 0],
                        scale: [1, 1, 1]
                    },
                    renderable: true
                };
            case 'script':
                return {
                    language: 'javascript',
                    source: 'export function run(ctx) {}',
                    entry: 'run'
                };
            default:
                return {};
        }
    }

    escapeHtml(value) {
        return String(value)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#39;');
    }

    escapeAttribute(value) {
        return this.escapeHtml(value);
    }
}