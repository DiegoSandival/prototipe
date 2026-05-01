const DEFAULT_METADATA = {};

export function createEmptyDocument() {
  return {
    version: 1,
    axis: "x",
    rootId: null,
    nodes: {},
    selectedId: null,
    history: {
      back: [],
      forward: [],
    },
    camera: null,
  };
}

export function createNode({ id, name, parentId = null, metadata = DEFAULT_METADATA }) {
  return {
    id,
    name,
    parentId,
    childrenIds: [],
    metadata: { ...metadata },
    collapsed: false,
  };
}

export function cloneDocument(document) {
  return structuredClone(document);
}

export function listChildren(document, nodeId) {
  const node = document.nodes[nodeId];
  if (!node) {
    return [];
  }
  return node.childrenIds.map((childId) => document.nodes[childId]).filter(Boolean);
}

export function getNode(document, nodeId) {
  return nodeId ? document.nodes[nodeId] ?? null : null;
}

export function getPathSegments(document, nodeId) {
  const segments = [];
  let cursor = getNode(document, nodeId);

  while (cursor) {
    segments.unshift(slugify(cursor.name));
    cursor = getNode(document, cursor.parentId);
  }

  return segments;
}

export function getNodePath(document, nodeId) {
  const segments = getPathSegments(document, nodeId);
  return segments.length ? `/${segments.join("/")}` : "/";
}

export function findNodeByPath(document, rawPath) {
  if (!rawPath || rawPath === "/") {
    return document.rootId;
  }

  const segments = rawPath
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map(slugify);

  let cursorId = document.rootId;
  const root = getNode(document, cursorId);
  if (root && segments[0] === slugify(root.name)) {
    segments.shift();
  }

  for (const segment of segments) {
    const cursor = getNode(document, cursorId);
    if (!cursor) {
      return null;
    }
    const nextChildId = cursor.childrenIds.find((childId) => {
      const child = document.nodes[childId];
      return child && slugify(child.name) === segment;
    });
    if (!nextChildId) {
      return null;
    }
    cursorId = nextChildId;
  }
  return cursorId;
}

export function countDescendants(document, nodeId) {
  const node = getNode(document, nodeId);
  if (!node) {
    return 0;
  }

  return node.childrenIds.reduce((count, childId) => count + 1 + countDescendants(document, childId), 0);
}

export function getDepth(document, nodeId) {
  let depth = 0;
  let cursor = getNode(document, nodeId);
  while (cursor?.parentId) {
    depth += 1;
    cursor = getNode(document, cursor.parentId);
  }
  return depth;
}

export function generateExampleDocument() {
  const document = createEmptyDocument();
  const rootId = nextId();
  document.rootId = rootId;
  document.selectedId = rootId;
  document.nodes[rootId] = createNode({ id: rootId, name: "Supergrafo" });

  addExampleChild(document, rootId, "Arbol", ["Raiz", "Rama A", "Rama B"]);
  addExampleChild(document, rootId, "Lista", ["Cabeza", "Nodo 1", "Nodo 2"]);
  addExampleChild(document, rootId, "Sistema", ["Entrada", "Proceso", "Salida"]);

  return document;
}

export function nextId() {
  return `node-${Math.random().toString(36).slice(2, 10)}`;
}

export function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function addExampleChild(document, parentId, name, grandChildrenNames) {
  const childId = nextId();
  document.nodes[childId] = createNode({ id: childId, name, parentId });
  document.nodes[parentId].childrenIds.push(childId);

  for (const grandChildName of grandChildrenNames) {
    const grandChildId = nextId();
    document.nodes[grandChildId] = createNode({ id: grandChildId, name: grandChildName, parentId: childId });
    document.nodes[childId].childrenIds.push(grandChildId);
  }
}