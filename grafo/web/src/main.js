import * as THREE from "three";
import { generateExampleDocument, getNode, getNodePath } from "./graph/model.js";
import {
  collapseNode,
  copyNodePath,
  createChild,
  deleteNode,
  ensureRoot,
  getSelectionDetails,
  moveNode,
  navigateRelative,
  renameNode,
  selectByPath,
  selectNode,
  setAxis,
} from "./graph/operations.js";
import { createThreeScene } from "./scene/threeScene.js";
import { GraphRenderer } from "./scene/graphRenderer.js";
import { createAxisGizmo } from "./scene/navigationGizmo.js";
import { openContextMenu, closeContextMenu } from "./ui/contextMenu.js";
import { renderBreadcrumbs } from "./ui/breadcrumbs.js";
import { createStore } from "./state/store.js";
import { downloadDocument, loadDocument, saveDocument } from "./persistence/storage.js";

const container = document.querySelector("#scene-root");
const breadcrumbs = document.querySelector("#breadcrumbs");
const selectionSummary = document.querySelector("#selection-summary");
const selectionHints = document.querySelector("#selection-hints");
const axisGizmoContainer = document.querySelector("#axis-gizmo");
const contextMenu = document.querySelector("#context-menu");
const toast = document.querySelector("#toast");
const pathInput = document.querySelector("#path-input");
const goToPathButton = document.querySelector("#go-to-path");
const importInput = document.querySelector("#import-file");

const three = createThreeScene(container);
const graphRenderer = new GraphRenderer(three.scene);
const store = createStore(loadDocument() ?? generateExampleDocument());
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let dragState = null;
let lastClickTime = 0;

store.subscribe((documentState) => {
  graphRenderer.render(documentState);
  renderBreadcrumbs(breadcrumbs, documentState);

  const details = getSelectionDetails(documentState);
  selectionSummary.textContent = details.title;
  selectionHints.textContent = details.subtitle;
  pathInput.value = documentState.selectedId ? getNodePath(documentState, documentState.selectedId) : "";

  createAxisGizmo(axisGizmoContainer, documentState.axis, (axis) => {
    applyDocument(setAxis(store.getState(), axis));
    graphRenderer.center(store.getState(), three.camera, three.controls);
  });

  saveDocument(documentState);
});

applyDocument(store.getState(), { skipAutosaveToast: true });
graphRenderer.center(store.getState(), three.camera, three.controls);
animate();
bindPointerEvents();
bindKeyboardEvents();
bindPathNavigation();

function animate() {
  requestAnimationFrame(animate);
  three.controls.update();
  three.renderer.render(three.scene, three.camera);
}

function bindPointerEvents() {
  three.renderer.domElement.addEventListener("pointerdown", (event) => {
    closeContextMenu(contextMenu);
    const nodeId = pickNode(event);

    if (event.button === 0) {
      dragState = nodeId ? { nodeId } : null;

      if (nodeId) {
        applyDocument(selectNode(store.getState(), nodeId));
        const now = performance.now();
        if (now - lastClickTime < 280) {
          handleRename(nodeId);
        }
        lastClickTime = now;
      }
    }
  });

  three.renderer.domElement.addEventListener("pointerup", (event) => {
    if (!dragState || event.button !== 0) {
      dragState = null;
      return;
    }

    const destinationId = pickNode(event);
    if (destinationId && destinationId !== dragState.nodeId) {
      try {
        applyDocument(moveNode(store.getState(), dragState.nodeId, destinationId));
        showToast("Nodo movido");
      } catch (error) {
        showToast(error.message);
      }
    }

    dragState = null;
  });

  three.renderer.domElement.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    const nodeId = pickNode(event) ?? store.getState().selectedId;
    if (nodeId) {
      applyDocument(selectNode(store.getState(), nodeId));
    }
    openContextMenu({
      container: contextMenu,
      x: event.clientX,
      y: event.clientY,
      items: buildContextItems(nodeId),
      onClose: () => closeContextMenu(contextMenu),
    });
  });

  window.addEventListener("pointerdown", (event) => {
    if (!contextMenu.contains(event.target)) {
      closeContextMenu(contextMenu);
    }
  });
}

function bindKeyboardEvents() {
  window.addEventListener("keydown", async (event) => {
    if (event.target instanceof HTMLInputElement) {
      return;
    }

    const state = store.getState();
    const selectionId = state.selectedId;

    if (event.key === "a" || event.key === "A") {
      event.preventDefault();
      if (!selectionId) {
        applyDocument(ensureRoot(state));
        showToast("Raiz creada");
        return;
      }
      handleCreateChild(selectionId);
    }

    if (event.key === "Delete" && selectionId) {
      event.preventDefault();
      handleDelete(selectionId);
    }

    if ((event.key === "r" || event.key === "R") && selectionId) {
      event.preventDefault();
      handleRename(selectionId);
    }

    if ((event.key === "f" || event.key === "F") && selectionId) {
      event.preventDefault();
      graphRenderer.focusNode(state, selectionId, three.camera, three.controls);
    }

    if ((event.key === "g" || event.key === "G")) {
      event.preventDefault();
      graphRenderer.center(state, three.camera, three.controls);
    }

    if ((event.key === "c" || event.key === "C") && selectionId) {
      event.preventDefault();
      await copyPathToClipboard();
    }

    if ((event.key === "v" || event.key === "V")) {
      event.preventDefault();
      await pastePathFromClipboard();
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      applyDocument(navigateRelative(state, "parent"));
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      applyDocument(navigateRelative(state, "first-child"));
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      applyDocument(navigateRelative(state, "next-sibling"));
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      applyDocument(navigateRelative(state, "previous-sibling"));
    }

    if (["x", "y", "z", "X", "Y", "Z"].includes(event.key)) {
      event.preventDefault();
      applyDocument(setAxis(state, event.key.toLowerCase()));
      graphRenderer.center(store.getState(), three.camera, three.controls);
    }

    if (event.key === " ") {
      event.preventDefault();
      const node = getNode(state, selectionId);
      if (node) {
        applyDocument(collapseNode(state, selectionId, !node.collapsed));
      }
    }
  });
}

function bindPathNavigation() {
  goToPathButton.addEventListener("click", goToPath);
  pathInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      goToPath();
    }
  });

  importInput.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) {
      return;
    }
    const json = await file.text();
    try {
      const documentState = JSON.parse(json);
      applyDocument(documentState);
      showToast("JSON importado");
    } catch (error) {
      showToast("JSON invalido");
    }
    importInput.value = "";
  });
}

function pickNode(event) {
  const bounds = three.renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
  raycaster.setFromCamera(pointer, three.camera);
  return graphRenderer.pick(raycaster);
}

function applyDocument(documentState, options = {}) {
  store.setState(documentState);
  if (!options.skipAutosaveToast) {
    window.clearTimeout(showToast.timeoutId);
  }
}

function buildContextItems(nodeId) {
  const state = store.getState();
  const items = [];

  if (!state.rootId) {
    items.push({
      label: "Crear nodo raiz",
      onSelect: () => {
        applyDocument(ensureRoot(state));
        showToast("Raiz creada");
      },
    });
    return items;
  }

  if (nodeId) {
    items.push({
      label: "Crear nodo hijo",
      onSelect: () => handleCreateChild(nodeId),
    });
    items.push({
      label: "Renombrar nodo",
      onSelect: () => handleRename(nodeId),
    });
    items.push({
      label: "Copiar direccion",
      onSelect: () => copyPathToClipboard(),
    });
    items.push({
      label: "Colapsar/expandir rama",
      onSelect: () => {
        const node = getNode(store.getState(), nodeId);
        applyDocument(collapseNode(store.getState(), nodeId, !node.collapsed));
      },
    });
    items.push({
      label: "Eliminar rama",
      danger: true,
      onSelect: () => handleDelete(nodeId),
    });
  }

  items.push(
    {
      label: "Centrar arbol",
      onSelect: () => graphRenderer.center(store.getState(), three.camera, three.controls),
    },
    {
      label: "Guardar JSON",
      onSelect: () => downloadDocument(store.getState()),
    },
    {
      label: "Cargar JSON",
      onSelect: () => importInput.click(),
    },
  );

  return items;
}

function handleCreateChild(parentId) {
  const name = window.prompt("Nombre del nodo hijo", "Nodo");
  if (!name) {
    return;
  }
  applyDocument(createChild(store.getState(), parentId, name));
  showToast("Nodo creado");
}

function handleRename(nodeId) {
  const node = getNode(store.getState(), nodeId);
  if (!node) {
    return;
  }
  const nextName = window.prompt("Nuevo nombre del nodo", node.name);
  if (!nextName) {
    return;
  }
  applyDocument(renameNode(store.getState(), nodeId, nextName));
  showToast("Nodo renombrado");
}

function handleDelete(nodeId) {
  const node = getNode(store.getState(), nodeId);
  if (!node) {
    return;
  }
  const confirmed = window.confirm(`Eliminar ${node.name} y toda su rama?`);
  if (!confirmed) {
    return;
  }
  applyDocument(deleteNode(store.getState(), nodeId));
  showToast("Rama eliminada");
}

async function copyPathToClipboard() {
  try {
    const path = copyNodePath(store.getState(), store.getState().selectedId);
    await navigator.clipboard.writeText(path);
    showToast(`Direccion copiada: ${path}`);
  } catch (error) {
    showToast(error.message);
  }
}

async function pastePathFromClipboard() {
  try {
    const path = await navigator.clipboard.readText();
    applyDocument(selectByPath(store.getState(), path));
    graphRenderer.focusNode(store.getState(), store.getState().selectedId, three.camera, three.controls);
    showToast(`Navegando a ${path}`);
  } catch (error) {
    showToast(error.message || "No se pudo leer el portapapeles");
  }
}

function goToPath() {
  try {
    applyDocument(selectByPath(store.getState(), pathInput.value));
    graphRenderer.focusNode(store.getState(), store.getState().selectedId, three.camera, three.controls);
    showToast("Nodo encontrado");
  } catch (error) {
    showToast(error.message);
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 1800);
}