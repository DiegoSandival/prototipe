import {
  cloneDocument,
  countDescendants,
  createEmptyDocument,
  createNode,
  findNodeByPath,
  getNode,
  getNodePath,
  nextId,
} from "./model.js";

export function ensureRoot(document, name = "Raiz") {
  const nextDocument = cloneDocument(document);
  if (nextDocument.rootId) {
    return nextDocument;
  }

  const rootId = nextId();
  nextDocument.rootId = rootId;
  nextDocument.selectedId = rootId;
  nextDocument.nodes[rootId] = createNode({ id: rootId, name });
  return nextDocument;
}

export function createChild(document, parentId, name = "Nodo") {
  const nextDocument = cloneDocument(document);
  const parent = getNode(nextDocument, parentId);
  if (!parent) {
    throw new Error("No existe el padre seleccionado.");
  }

  const childId = nextId();
  nextDocument.nodes[childId] = createNode({ id: childId, name, parentId });
  parent.childrenIds.push(childId);
  nextDocument.selectedId = childId;
  pushHistory(nextDocument, childId);
  return nextDocument;
}

export function renameNode(document, nodeId, name) {
  const nextDocument = cloneDocument(document);
  const node = getNode(nextDocument, nodeId);
  if (!node) {
    throw new Error("Nodo no encontrado.");
  }
  node.name = name.trim() || node.name;
  return nextDocument;
}

export function deleteNode(document, nodeId) {
  const nextDocument = cloneDocument(document);
  const node = getNode(nextDocument, nodeId);
  if (!node) {
    return nextDocument;
  }
  if (nodeId === nextDocument.rootId) {
    return createEmptyDocument();
  }

  removeSubtree(nextDocument, nodeId);
  const parent = getNode(nextDocument, node.parentId);
  if (parent) {
    parent.childrenIds = parent.childrenIds.filter((childId) => childId !== nodeId);
    nextDocument.selectedId = parent.id;
    pushHistory(nextDocument, parent.id);
  } else {
    nextDocument.selectedId = nextDocument.rootId;
  }
  return nextDocument;
}

export function moveNode(document, nodeId, newParentId) {
  const nextDocument = cloneDocument(document);
  const node = getNode(nextDocument, nodeId);
  const newParent = getNode(nextDocument, newParentId);
  if (!node || !newParent) {
    throw new Error("Nodo o destino no encontrado.");
  }
  if (nodeId === nextDocument.rootId) {
    throw new Error("La raiz no se puede mover.");
  }
  if (nodeId === newParentId || isDescendant(nextDocument, newParentId, nodeId)) {
    throw new Error("Operacion invalida: no se permiten ciclos.");
  }

  const currentParent = getNode(nextDocument, node.parentId);
  if (currentParent) {
    currentParent.childrenIds = currentParent.childrenIds.filter((childId) => childId !== nodeId);
  }

  node.parentId = newParentId;
  newParent.childrenIds.push(nodeId);
  nextDocument.selectedId = nodeId;
  pushHistory(nextDocument, nodeId);
  return nextDocument;
}

export function selectNode(document, nodeId) {
  const nextDocument = cloneDocument(document);
  nextDocument.selectedId = nodeId;
  pushHistory(nextDocument, nodeId);
  return nextDocument;
}

export function setAxis(document, axis) {
  const nextDocument = cloneDocument(document);
  nextDocument.axis = axis;
  return nextDocument;
}

export function copyNodePath(document, nodeId) {
  const node = getNode(document, nodeId);
  if (!node) {
    throw new Error("No hay un nodo seleccionado.");
  }
  return getNodePath(document, nodeId);
}

export function selectByPath(document, path) {
  const targetId = findNodeByPath(document, path);
  if (!targetId) {
    throw new Error("No existe un nodo en esa direccion.");
  }
  return selectNode(document, targetId);
}

export function collapseNode(document, nodeId, collapsed) {
  const nextDocument = cloneDocument(document);
  const node = getNode(nextDocument, nodeId);
  if (!node) {
    return nextDocument;
  }
  node.collapsed = collapsed;
  return nextDocument;
}

export function reorderChild(document, parentId, nodeId, direction) {
  const nextDocument = cloneDocument(document);
  const parent = getNode(nextDocument, parentId);
  if (!parent) {
    return nextDocument;
  }
  const currentIndex = parent.childrenIds.indexOf(nodeId);
  if (currentIndex === -1) {
    return nextDocument;
  }
  const nextIndex = Math.max(0, Math.min(parent.childrenIds.length - 1, currentIndex + direction));
  parent.childrenIds.splice(currentIndex, 1);
  parent.childrenIds.splice(nextIndex, 0, nodeId);
  return nextDocument;
}

export function navigateRelative(document, direction) {
  const node = getNode(document, document.selectedId);
  if (!node) {
    return document;
  }

  if (direction === "parent" && node.parentId) {
    return selectNode(document, node.parentId);
  }

  if (direction === "first-child" && node.childrenIds.length) {
    return selectNode(document, node.childrenIds[0]);
  }

  if ((direction === "next-sibling" || direction === "previous-sibling") && node.parentId) {
    const parent = getNode(document, node.parentId);
    const offset = direction === "next-sibling" ? 1 : -1;
    const index = parent.childrenIds.indexOf(node.id);
    const siblingId = parent.childrenIds[index + offset];
    if (siblingId) {
      return selectNode(document, siblingId);
    }
  }

  return document;
}

export function getSelectionDetails(document) {
  const node = getNode(document, document.selectedId);
  if (!node) {
    return {
      title: "Sin seleccion",
      subtitle: "Click derecho para crear la raiz",
    };
  }

  return {
    title: `${node.name} · ${node.id}`,
    subtitle: `${countDescendants(document, node.id)} descendientes · ${getNodePath(document, node.id)}`,
  };
}

function removeSubtree(document, nodeId) {
  const node = getNode(document, nodeId);
  if (!node) {
    return;
  }

  for (const childId of node.childrenIds) {
    removeSubtree(document, childId);
  }

  delete document.nodes[nodeId];
}

function isDescendant(document, candidateId, ancestorId) {
  let cursor = getNode(document, candidateId);
  while (cursor?.parentId) {
    if (cursor.parentId === ancestorId) {
      return true;
    }
    cursor = getNode(document, cursor.parentId);
  }
  return false;
}

function pushHistory(document, nodeId) {
  if (!nodeId) {
    return;
  }
  const lastVisited = document.history.back[document.history.back.length - 1];
  if (lastVisited !== nodeId) {
    document.history.back.push(nodeId);
  }
  document.history.back = document.history.back.slice(-32);
  document.history.forward = [];
}