# Universe Model Blueprint

## Objective

Convert the project from a scene-only editor into a universal editor where the tree represents all editable content: worlds, entities, assets, logic, paths, graphs, prefabs, portals, and data.

The tree is the main navigation and control spine, but the actual universe model is hybrid:

- Tree for hierarchy, order, ownership, and navigation.
- References for reuse and cross-links.
- Specialized structures for things that are not naturally hierarchical, such as graphs, loops, paths, and prefab instancing.

## Core Principles

1. The tree is not the whole universe. It is the main editorial view of the universe.
2. Hierarchy and reference are separate concepts and must stay separate.
3. Three.js objects are runtime projections of nodes, not the source of truth.
4. Every node must have an explicit type.
5. A node may belong to one parent in the tree and reference many other nodes outside that branch.
6. Assets, logic, and runtime scene objects must coexist in one model without collapsing into the same category.

## Universe Roots

The first version should start with fixed top-level roots.

- `Universe`: conceptual root
- `Worlds`: editable worlds and scenes
- `Assets`: reusable resources such as images, text, code, files, materials
- `Logic`: scripts, systems, behaviors, rules
- `Prefabs`: reusable instantiable templates
- `Structures`: composite arrangements or assemblies
- `Paths`: ordered routes, timelines, loops, traversals
- `Graphs`: non-hierarchical relationship structures
- `Data`: numeric datasets, parameters, tables, state blobs
- `Systems`: higher-level subsystems controlling simulation/editor behavior

These roots create macro-order without forcing unrelated data into the same branch.

## Universal Node Contract

Every node in the universe should share the same base contract.

```js
{
  id: "node_001",
  name: "Main Tree",
  type: "entity",
  parentId: "world_main",
  childIds: [],
  refs: [],
  props: {},
  tags: [],
  enabled: true,
  visible: true,
  locked: false,
  version: 1,
  createdAt: 0,
  updatedAt: 0
}
```

### Field Meaning

- `id`: stable unique identifier
- `name`: human-facing label
- `type`: semantic kind of node
- `parentId`: tree parent
- `childIds`: hierarchical children
- `refs`: typed links to other nodes or resources
- `props`: type-specific data
- `tags`: fast grouping and filtering
- `enabled`: whether the node participates in editor/runtime logic
- `visible`: whether the node should be shown in relevant views
- `locked`: editorial lock to prevent accidental edits
- `version`: schema evolution hook
- `createdAt` and `updatedAt`: persistence metadata

## Reference Contract

References are not children. References are functional links.

```js
{
  targetId: "img_bark_01",
  role: "texture",
  kind: "resource",
  meta: {
    slot: "albedo"
  }
}
```

### Rules

- Tree membership answers: where does this node live?
- References answer: what does this node depend on, use, control, or connect to?
- A node can have one parent in the tree and many refs.
- Refs must be explicit and typed.

## Initial Node Taxonomy

The system should start with a limited but expressive set of types.

### Structural Types

- `root`: fixed system roots
- `group`: hierarchical organizer
- `collection`: logical set
- `structure`: composite arrangement of nodes

### World Types

- `world`: a world or scene
- `entity`: generic scene object
- `portal`: link between worlds or spaces
- `marker`: point, locator, anchor, home, spawn

### Asset Types

- `resource`: generic reusable resource
- `image`: image asset
- `text`: text document or text payload
- `file`: imported raw file
- `material`: material definition
- `geometry`: reusable geometry definition
- `audio`: sound asset

### Logic Types

- `script`: code node
- `system`: runtime/editor subsystem
- `behavior`: attachable logic unit
- `parameter`: scalar or structured configurable value

### Data and Topology Types

- `path`: ordered route or traversal
- `loop`: repeated traversal definition
- `graph`: arbitrary node-edge structure
- `table`: structured data block
- `state`: serialized runtime/editor state

### Reuse Types

- `prefab`: reusable template
- `instance`: instantiated prefab or derived object

## Type-Specific Props

Each node type owns its own `props` shape. Examples:

### `world`

```js
{
  background: "#000000",
  gravity: [0, -9.8, 0],
  activeCameraId: null
}
```

### `entity`

```js
{
  transform: {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1]
  },
  renderable: true,
  selectable: true
}
```

### `image`

```js
{
  src: "assets/tree/bark.png",
  width: 1024,
  height: 1024,
  mime: "image/png"
}
```

### `script`

```js
{
  language: "javascript",
  source: "export function run(ctx) {}",
  entry: "run"
}
```

### `path`

```js
{
  points: ["marker_01", "marker_02", "marker_03"],
  closed: false,
  interpolation: "linear"
}
```

### `graph`

```js
{
  nodes: ["entity_a", "entity_b", "entity_c"],
  edges: [
    { "from": "entity_a", "to": "entity_b", "type": "link" },
    { "from": "entity_b", "to": "entity_c", "type": "link" }
  ]
}
```

## Relationship Rules

These rules keep the model coherent.

### Parent/Child Rules

- `root` can contain any top-level domain nodes.
- `world` can contain `group`, `entity`, `marker`, `portal`, `structure`, `instance`.
- `group` can contain most world-facing nodes.
- `prefab` can contain `group`, `entity`, `marker`, `structure`.
- `assets` branches should mainly contain resource-like nodes.
- `logic` branches should mainly contain `script`, `system`, `behavior`, `parameter`.
- `graph` and `path` can live in tree branches but define their own topology in `props` or `refs`.

### Reference Rules

- `entity` may reference `geometry`, `material`, `image`, `script`, `behavior`, `path`, `parameter`, `prefab`.
- `material` may reference `image`.
- `portal` may reference `world`.
- `instance` must reference one `prefab`.
- `script` may reference resources, parameters, and controlled nodes.
- `graph` may reference any node relevant to its topology.
- `path` should reference markers or entities used as points.

## Separation of Concerns

### Source of Truth

The source of truth should be the universe document, not the scene graph.

- Universe model stores the editable state.
- Scene adapter turns renderable nodes into Three.js objects.
- Editor UI reads and modifies the universe model.
- Runtime systems operate on resolved nodes, not on raw DOM state.

### Why This Matters

This keeps the editor portable and prevents the project from becoming tightly coupled to Three.js internals.

## Persistence Format

The first persistence layer should be a single JSON document.

```js
{
  schemaVersion: 1,
  rootIds: [
    "root_universe",
    "root_worlds",
    "root_assets",
    "root_logic",
    "root_prefabs",
    "root_structures",
    "root_paths",
    "root_graphs",
    "root_data",
    "root_systems"
  ],
  nodes: {
    "root_universe": { },
    "world_main": { },
    "entity_tree_01": { }
  }
}
```

This is enough for the first implementation:

- easy to debug
- easy to save/load
- easy to inspect in git
- easy to evolve into multi-file storage later

## Runtime Layers

The implementation should be split into layers.

### 1. Universe Store

Responsible for:

- loading and saving the universe JSON
- creating, moving, deleting, duplicating nodes
- validating node relationships
- resolving references
- notifying the UI and scene layers of changes

### 2. Scene Adapter

Responsible for:

- mapping renderable nodes to Three.js objects
- syncing transforms and visibility
- instantiating prefabs into scene objects
- resolving runtime representations from universe nodes

### 3. Tree View

Responsible for:

- showing hierarchy
- selection
- expand/collapse
- drag-and-drop reparenting
- visibility/lock toggles

### 4. Inspector

Responsible for:

- editing `props`
- editing refs
- editing metadata and tags
- showing type-specific controls

## MVP Scope

Do not build the full universe at once. First build the minimal nervous system.

### MVP Features

- fixed root branches
- universal node schema
- create/select/rename/move/delete nodes
- save/load JSON document
- simple tree UI
- simple inspector UI
- reference editing for basic cases
- scene sync for `world`, `group`, `entity`, `marker`

### MVP Initial Types

- `root`
- `world`
- `group`
- `entity`
- `marker`
- `resource`
- `image`
- `script`
- `prefab`
- `instance`

This is enough to validate the architecture before adding graphs, loops, and richer systems.

## Phase Plan

### Phase 1: Data Backbone

- Create a `UniverseStore`
- Define node creation and mutation APIs
- Load/save one JSON document
- Seed fixed roots

### Phase 2: Tree UI

- Render roots and nested nodes
- Add select, rename, reparent, delete
- Add type badges and state toggles

### Phase 3: Inspector

- Show common metadata
- Show type-specific `props`
- Edit refs

### Phase 4: Scene Sync

- Reflect `world`, `group`, `entity`, `marker` in Three.js
- Support selection sync between tree and scene

### Phase 5: Reuse and Logic

- Add prefab instancing
- Add script nodes and bindings
- Add portal references

### Phase 6: Advanced Topologies

- Add `path`, `loop`, and `graph`
- Add dedicated editors for non-tree structures

## Non-Goals for MVP

- full code execution sandbox
- real filesystem mirroring
- collaborative editing
- advanced asset pipeline
- multi-document workspace support
- visual graph editor

These can come later once the base model proves stable.

## Immediate Next Technical Step

The next implementation step should be to define the in-memory universe store and seed it with fixed root nodes.

Concretely:

1. Add a `UniverseStore` class.
2. Define the universal node schema in code.
3. Seed the root branches on startup.
4. Expose CRUD operations for nodes.
5. Keep Three.js synchronized through a separate adapter instead of mutating the scene directly from UI code.

That is the correct starting point for building the editable universe without losing control of complexity.