import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const STORAGE_KEY = "arbol-wireframe-ltr-v1";
const DEFAULT_THEME = "wireframe";
const DEFAULT_LABELS = "focus";
const TOAST_DURATION = 2800;
const LAYOUT = {
  horizontalGap: 6.4,
  verticalGap: 3.8,
  depthGap: 1.9,
};
const CAMERA_OFFSET = new THREE.Vector3(-10.5, 0.6, 18);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const THEMES = {
  hybrid: {
    label: "Hibrido",
    background: "#f7f0e3",
    fog: "#f7f0e3",
    gridMajor: "#d8cbb5",
    gridMinor: "#e8dfd1",
    nodeColor: "#1d6c5e",
    rootColor: "#113f39",
    selectedColor: "#d86f42",
    pathColor: "#efb757",
    linkColor: "#7b9283",
    nodeOpacity: 1,
    linkOpacity: 0.68,
    nodeWireframe: false,
    linkWireframe: false,
    nodeGeometry: "orb",
    rootGeometry: "seed",
    rootScale: [1.46, 1.16, 1.46],
    nodeScale: [1.14, 0.84, 1.14],
    linkRadius: 0.1,
    roughness: 0.48,
    metalness: 0.18,
    linkRoughness: 0.72,
    linkMetalness: 0.08,
    emissiveIntensity: 0.08,
    unlit: false,
  },
  wireframe: {
    label: "Wireframe",
    background: "#f8f4ed",
    fog: "#f8f4ed",
    gridMajor: "#d9d0c3",
    gridMinor: "#efe8db",
    nodeColor: "#254f4b",
    rootColor: "#163632",
    selectedColor: "#cf6a3f",
    pathColor: "#e6b04d",
    linkColor: "#8fa8a2",
    nodeOpacity: 0.7,
    linkOpacity: 0.5,
    nodeWireframe: true,
    linkWireframe: true,
    nodeGeometry: "orb",
    rootGeometry: "seed",
    rootScale: [1.48, 1.2, 1.48],
    nodeScale: [1.06, 0.78, 1.06],
    linkRadius: 0.06,
    roughness: 0.5,
    metalness: 0,
    linkRoughness: 0.9,
    linkMetalness: 0,
    emissiveIntensity: 0.04,
    unlit: true,
  },
  skeleton: {
    label: "Skeleton",
    background: "#fbf7ef",
    fog: "#fbf7ef",
    gridMajor: "#e6ded2",
    gridMinor: "#f0e8db",
    nodeColor: "#0f5d5a",
    rootColor: "#173b38",
    selectedColor: "#d5673e",
    pathColor: "#e3ac48",
    linkColor: "#3b7f78",
    nodeOpacity: 0.92,
    linkOpacity: 0.85,
    nodeWireframe: false,
    linkWireframe: false,
    nodeGeometry: "diamond",
    rootGeometry: "seed",
    rootScale: [0.98, 1.16, 0.98],
    nodeScale: [0.56, 0.66, 0.56],
    linkRadius: 0.035,
    roughness: 0.7,
    metalness: 0,
    linkRoughness: 0.8,
    linkMetalness: 0,
    emissiveIntensity: 0.02,
    unlit: true,
  },
  depthHeatmap: {
    label: "Depth heatmap",
    background: "#f7f0e3",
    fog: "#f7f0e3",
    gridMajor: "#d8cbb5",
    gridMinor: "#e8dfd1",
    nodeColor: "#4f8d62",
    rootColor: "#173b38",
    selectedColor: "#d86f42",
    pathColor: "#efb757",
    linkColor: "#b39f82",
    nodeOpacity: 1,
    linkOpacity: 0.72,
    nodeWireframe: false,
    linkWireframe: false,
    nodeGeometry: "orb",
    rootGeometry: "seed",
    rootScale: [1.46, 1.16, 1.46],
    nodeScale: [1.08, 0.82, 1.08],
    linkRadius: 0.08,
    roughness: 0.42,
    metalness: 0.1,
    linkRoughness: 0.72,
    linkMetalness: 0.05,
    emissiveIntensity: 0.06,
    unlit: false,
  },
};

const ui = {
  canvasHost: document.getElementById("canvas-host"),
  labelLayer: document.getElementById("label-layer"),
  toastHost: document.getElementById("toast-host"),
  nodeCount: document.getElementById("node-count"),
  nodeLabelInput: document.getElementById("node-label-input"),
  renameBtn: document.getElementById("rename-btn"),
  focusBtn: document.getElementById("focus-btn"),
  nodeId: document.getElementById("node-id"),
  nodeDepth: document.getElementById("node-depth"),
  nodeChildren: document.getElementById("node-children"),
  clipboardStatus: document.getElementById("clipboard-status"),
  addressOutput: document.getElementById("address-output"),
  copyAddressBtn: document.getElementById("copy-address-btn"),
  copyIdBtn: document.getElementById("copy-id-btn"),
  breadcrumb: document.getElementById("breadcrumb"),
  addChildBtn: document.getElementById("add-child-btn"),
  addSiblingBtn: document.getElementById("add-sibling-btn"),
  moveUpBtn: document.getElementById("move-up-btn"),
  moveDownBtn: document.getElementById("move-down-btn"),
  deleteBtn: document.getElementById("delete-btn"),
  focusRootBtn: document.getElementById("focus-root-btn"),
  copyBranchBtn: document.getElementById("copy-branch-btn"),
  cutBranchBtn: document.getElementById("cut-branch-btn"),
  pasteBranchBtn: document.getElementById("paste-branch-btn"),
  undoBtn: document.getElementById("undo-btn"),
  redoBtn: document.getElementById("redo-btn"),
  jumpInput: document.getElementById("jump-input"),
  jumpBtn: document.getElementById("jump-btn"),
  backBtn: document.getElementById("back-btn"),
  forwardBtn: document.getElementById("forward-btn"),
  styleSelect: document.getElementById("style-select"),
  labelsSelect: document.getElementById("labels-select"),
  exportBtn: document.getElementById("export-btn"),
  importBtn: document.getElementById("import-btn"),
  importInput: document.getElementById("import-input"),
  resetBtn: document.getElementById("reset-btn"),
  stylePill: document.getElementById("style-pill"),
  selectionPill: document.getElementById("selection-pill"),
};

const state = {
  tree: null,
  selectedId: null,
  clipboard: null,
  themeKey: DEFAULT_THEME,
  labelsMode: DEFAULT_LABELS,
  pathIndex: new Map(),
  activePathIds: new Set(),
  navigationHistory: [],
  navigationIndex: -1,
  undoStack: [],
  redoStack: [],
};

let renderer;
let scene;
let camera;
let controls;
let gridHelper;
let raycaster;
const pointer = new THREE.Vector2();
const sceneGroups = {
  links: new THREE.Group(),
  nodes: new THREE.Group(),
  halos: new THREE.Group(),
};
const geometryCache = new Map();
const nodeMeshes = new Map();
const labelElements = new Map();
const cameraState = {
  active: false,
  desiredTarget: new THREE.Vector3(),
  desiredPosition: new THREE.Vector3(),
};

bootstrap();

function bootstrap() {
  const restored = loadState();
  state.tree = restored?.tree ?? createDemoTree();
  state.selectedId = restored?.selectedId ?? state.tree.rootId;
  state.themeKey = restored?.themeKey ?? DEFAULT_THEME;
  state.labelsMode = restored?.labelsMode ?? DEFAULT_LABELS;

  initScene();
  bindUi();
  refreshDerivedState();
  selectNode(state.selectedId, { recordHistory: true, focus: true, immediate: true });
  animate();
  showToast("Proyecto LTR listo", "success");
}

function initScene() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 1, 0.1, 300);
  camera.position.set(-8, 2.4, 22);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(ui.canvasHost.clientWidth, ui.canvasHost.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  ui.canvasHost.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 5;
  controls.maxDistance = 90;
  controls.maxPolarAngle = Math.PI * 0.49;

  raycaster = new THREE.Raycaster();

  const ambientLight = new THREE.AmbientLight("#cbe9ff", 1.25);
  const keyLight = new THREE.DirectionalLight("#c3d4ff", 0.8);
  keyLight.position.set(-10, 16, 14);
  const rimLight = new THREE.DirectionalLight("#8be7ff", 0.5);
  rimLight.position.set(14, -4, 10);

  scene.add(ambientLight, keyLight, rimLight);
  scene.add(sceneGroups.links, sceneGroups.nodes, sceneGroups.halos);

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("dblclick", onDoubleClick);
  window.addEventListener("resize", onResize);
}

function bindUi() {
  ui.renameBtn.addEventListener("click", applyRename);
  ui.nodeLabelInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyRename();
    }
  });

  ui.focusBtn.addEventListener("click", () => focusOnNode(state.selectedId));
  ui.addChildBtn.addEventListener("click", addChildNode);
  ui.addSiblingBtn.addEventListener("click", addSiblingNode);
  ui.moveUpBtn.addEventListener("click", () => moveSibling(-1));
  ui.moveDownBtn.addEventListener("click", () => moveSibling(1));
  ui.deleteBtn.addEventListener("click", deleteSelectedNode);
  ui.focusRootBtn.addEventListener("click", () => selectNode(state.tree.rootId, { recordHistory: true, focus: true }));

  ui.copyBranchBtn.addEventListener("click", copySelectedBranch);
  ui.cutBranchBtn.addEventListener("click", cutSelectedBranch);
  ui.pasteBranchBtn.addEventListener("click", pasteBranchIntoSelected);
  ui.undoBtn.addEventListener("click", undo);
  ui.redoBtn.addEventListener("click", redo);

  ui.copyAddressBtn.addEventListener("click", () => copyText(ui.addressOutput.value, "Direccion copiada"));
  ui.copyIdBtn.addEventListener("click", () => copyText(getSelectedNode()?.id ?? "", "ID copiado"));

  ui.jumpBtn.addEventListener("click", jumpToAddress);
  ui.jumpInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      jumpToAddress();
    }
  });
  ui.backBtn.addEventListener("click", navigateHistoryBackward);
  ui.forwardBtn.addEventListener("click", navigateHistoryForward);

  ui.styleSelect.addEventListener("change", () => {
    const nextTheme = ui.styleSelect.value;
    if (!THEMES[nextTheme]) {
      return;
    }
    state.themeKey = nextTheme;
    renderTree();
    refreshInspector();
    syncUi();
    persistState();
  });

  ui.labelsSelect.addEventListener("change", () => {
    state.labelsMode = ui.labelsSelect.value;
    syncUi();
    persistState();
  });

  ui.exportBtn.addEventListener("click", exportTreeAsJson);
  ui.importBtn.addEventListener("click", () => ui.importInput.click());
  ui.importInput.addEventListener("change", importTreeFromFile);
  ui.resetBtn.addEventListener("click", resetDemoTree);

  window.addEventListener("keydown", onKeyDown);
}

function refreshDerivedState() {
  if (!state.tree.nodes[state.selectedId]) {
    state.selectedId = state.tree.rootId;
  }

  state.pathIndex.clear();

  const nodes = state.tree.nodes;
  let leafCursor = 0;

  function assignTreeData(nodeId, depth, parentPath) {
    const node = nodes[nodeId];
    node.depth = depth;
    node.path = parentPath ? `${parentPath}/${nodeId}` : nodeId;
    state.pathIndex.set(node.path, nodeId);

    if (node.childrenIds.length === 0) {
      node.layoutY = leafCursor * LAYOUT.verticalGap;
      leafCursor += 1;
      return node.layoutY;
    }

    const childYs = node.childrenIds.map((childId) => assignTreeData(childId, depth + 1, node.path));
    node.layoutY = childYs.reduce((sum, value) => sum + value, 0) / childYs.length;
    return node.layoutY;
  }

  assignTreeData(state.tree.rootId, 0, "");

  const totalHeight = Math.max(0, (leafCursor - 1) * LAYOUT.verticalGap);

  function placeNode(nodeId, currentZ) {
    const node = nodes[nodeId];
    node.position = {
      x: node.depth * LAYOUT.horizontalGap,
      y: totalHeight / 2 - node.layoutY,
      z: currentZ,
    };

    const count = node.childrenIds.length;
    node.childrenIds.forEach((childId, index) => {
      const offset = count <= 1 ? 0 : (index - (count - 1) / 2) * LAYOUT.depthGap;
      placeNode(childId, currentZ + offset);
    });
  }

  placeNode(state.tree.rootId, 0);
  state.activePathIds = new Set(buildPathArray(state.selectedId));
}

function renderTree() {
  const theme = THEMES[state.themeKey];
  scene.background = new THREE.Color(theme.background);
  scene.fog = new THREE.Fog(theme.fog, 34, 100);
  refreshGrid(theme);
  clearGroup(sceneGroups.links);
  clearGroup(sceneGroups.nodes);
  clearGroup(sceneGroups.halos);
  nodeMeshes.clear();
  rebuildLabels();

  const nodes = Object.values(state.tree.nodes).sort((left, right) => left.depth - right.depth);
  for (const node of nodes) {
    if (node.id !== state.tree.rootId) {
      const parent = state.tree.nodes[node.parentId];
      const linkMesh = buildLinkMesh(parent, node, theme);
      sceneGroups.links.add(linkMesh);
    }

    const nodeMesh = buildNodeMesh(node, theme);
    sceneGroups.nodes.add(nodeMesh);
    nodeMeshes.set(node.id, nodeMesh);

    const halo = buildHaloMesh(node, theme);
    if (halo) {
      sceneGroups.halos.add(halo);
    }
  }
}

function refreshGrid(theme) {
  if (gridHelper) {
    const materials = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    materials.forEach((material) => material.dispose?.());
    scene.remove(gridHelper);
  }

  gridHelper = new THREE.GridHelper(140, 32, theme.gridMajor, theme.gridMinor);
  const materials = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
  materials.forEach((material, index) => {
    material.transparent = true;
    material.opacity = index === 0 ? 0.3 : 0.12;
  });
  gridHelper.rotation.x = Math.PI / 2;
  gridHelper.position.z = -4;
  scene.add(gridHelper);
}

function buildNodeMesh(node, theme) {
  const flags = getNodeFlags(node.id);
  const color = getNodeColor(node, theme, flags);
  const material = createMaterial(theme, {
    color,
    wireframe: theme.nodeWireframe,
    opacity: theme.nodeOpacity,
    roughness: theme.roughness,
    metalness: theme.metalness,
    emissive: flags.isSelected ? theme.selectedColor : flags.isInPath ? theme.pathColor : color,
    emissiveIntensity: flags.isSelected ? 0.32 : flags.isInPath ? 0.16 : theme.emissiveIntensity,
  });
  const geometry = getGeometry(flags.isRoot ? theme.rootGeometry : theme.nodeGeometry);
  const mesh = new THREE.Mesh(geometry, material);
  const scale = flags.isRoot ? theme.rootScale : theme.nodeScale;
  const factor = flags.isSelected ? 1.18 : flags.isInPath ? 1.06 : 1;
  mesh.scale.set(scale[0] * factor, scale[1] * factor, scale[2] * factor);
  mesh.position.set(node.position.x, node.position.y, node.position.z);
  mesh.rotation.y = flags.isRoot ? 0 : node.depth * 0.09;
  mesh.rotation.z = flags.isRoot ? 0.18 : 0;
  mesh.userData.nodeId = node.id;
  return mesh;
}

function buildLinkMesh(parent, node, theme) {
  const start = new THREE.Vector3(parent.position.x, parent.position.y, parent.position.z);
  const end = new THREE.Vector3(node.position.x, node.position.y, node.position.z);
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  const midpoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const isActive = state.activePathIds.has(parent.id) && state.activePathIds.has(node.id);
  const radius = isActive ? theme.linkRadius * 1.42 : theme.linkRadius;
  const material = createMaterial(theme, {
    color: getLinkColor(node, theme, isActive),
    wireframe: theme.linkWireframe,
    opacity: isActive ? Math.min(1, theme.linkOpacity + 0.2) : theme.linkOpacity,
    roughness: theme.linkRoughness,
    metalness: theme.linkMetalness,
    emissive: isActive ? theme.pathColor : theme.linkColor,
    emissiveIntensity: isActive ? 0.2 : 0.04,
  });

  const mesh = new THREE.Mesh(getGeometry("unitCylinder"), material);
  mesh.position.copy(midpoint);
  mesh.quaternion.setFromUnitVectors(WORLD_UP, direction.clone().normalize());
  mesh.scale.set(radius, length, radius);
  return mesh;
}

function buildHaloMesh(node, theme) {
  const flags = getNodeFlags(node.id);
  if (!flags.isSelected && !flags.isInPath) {
    return null;
  }

  const color = flags.isSelected ? theme.selectedColor : theme.pathColor;
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: flags.isSelected ? 0.18 : 0.08,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(getGeometry("halo"), material);
  mesh.position.set(node.position.x, node.position.y, node.position.z);

  const baseScale = flags.isSelected ? 2.2 : 1.7;
  mesh.scale.set(baseScale, baseScale * 0.9, baseScale);
  return mesh;
}

function createMaterial(theme, options) {
  if (theme.unlit) {
    return new THREE.MeshBasicMaterial({
      color: options.color,
      wireframe: options.wireframe,
      transparent: options.opacity < 1,
      opacity: options.opacity,
    });
  }

  return new THREE.MeshStandardMaterial({
    color: options.color,
    wireframe: options.wireframe,
    transparent: options.opacity < 1,
    opacity: options.opacity,
    roughness: options.roughness,
    metalness: options.metalness,
    emissive: options.emissive,
    emissiveIntensity: options.emissiveIntensity,
  });
}

function rebuildLabels() {
  ui.labelLayer.replaceChildren();
  labelElements.clear();

  for (const node of Object.values(state.tree.nodes)) {
    const label = document.createElement("div");
    label.className = "node-label";
    label.hidden = true;

    const name = document.createElement("span");
    name.className = "label-name";
    name.textContent = node.label;

    const id = document.createElement("span");
    id.className = "label-id";
    id.textContent = node.id;

    label.append(name, id);
    ui.labelLayer.appendChild(label);
    labelElements.set(node.id, label);
  }
}

function selectNode(nodeId, options = {}) {
  if (!state.tree.nodes[nodeId]) {
    return;
  }

  const { recordHistory = true, focus = true, immediate = false } = options;
  const previousId = state.selectedId;
  state.selectedId = nodeId;
  state.activePathIds = new Set(buildPathArray(nodeId));

  if (recordHistory && previousId !== nodeId) {
    state.navigationHistory = state.navigationHistory.slice(0, state.navigationIndex + 1);
    state.navigationHistory.push(nodeId);
    state.navigationIndex = state.navigationHistory.length - 1;
  } else if (state.navigationHistory.length === 0) {
    state.navigationHistory = [nodeId];
    state.navigationIndex = 0;
  }

  renderTree();
  refreshInspector();
  syncUi();
  persistState();

  if (focus) {
    focusOnNode(nodeId, { immediate });
  }
}

function refreshInspector() {
  const selected = getSelectedNode();
  const totalNodes = Object.keys(state.tree.nodes).length;
  ui.nodeCount.textContent = `${totalNodes} nodos`;
  ui.clipboardStatus.textContent = describeClipboard();
  ui.stylePill.textContent = THEMES[state.themeKey].label;
  ui.styleSelect.value = state.themeKey;
  ui.labelsSelect.value = state.labelsMode;

  if (!selected) {
    ui.nodeLabelInput.value = "";
    ui.nodeId.textContent = "-";
    ui.nodeDepth.textContent = "-";
    ui.nodeChildren.textContent = "-";
    ui.addressOutput.value = "";
    ui.breadcrumb.textContent = "Sin seleccion";
    ui.selectionPill.textContent = "sin seleccion";
    return;
  }

  ui.nodeLabelInput.value = selected.label;
  ui.nodeId.textContent = selected.id;
  ui.nodeDepth.textContent = String(selected.depth);
  ui.nodeChildren.textContent = String(selected.childrenIds.length);
  ui.addressOutput.value = selected.path;
  ui.breadcrumb.textContent = buildBreadcrumb(selected.id).join(" / ");
  ui.selectionPill.textContent = `${selected.label} · ${selected.id}`;
}

function syncUi() {
  const selected = getSelectedNode();
  const hasSelection = Boolean(selected);
  const isRoot = selected?.id === state.tree.rootId;

  ui.labelLayer.style.display = state.labelsMode === "off" ? "none" : "block";

  ui.renameBtn.disabled = !hasSelection;
  ui.focusBtn.disabled = !hasSelection;
  ui.copyAddressBtn.disabled = !hasSelection;
  ui.copyIdBtn.disabled = !hasSelection;
  ui.addChildBtn.disabled = !hasSelection;
  ui.addSiblingBtn.disabled = !hasSelection || isRoot;
  ui.moveUpBtn.disabled = !canMoveSibling(-1);
  ui.moveDownBtn.disabled = !canMoveSibling(1);
  ui.deleteBtn.disabled = !hasSelection || isRoot;
  ui.copyBranchBtn.disabled = !hasSelection;
  ui.cutBranchBtn.disabled = !hasSelection || isRoot;
  ui.pasteBranchBtn.disabled = !hasSelection || !state.clipboard;
  ui.undoBtn.disabled = state.undoStack.length === 0;
  ui.redoBtn.disabled = state.redoStack.length === 0;
  ui.backBtn.disabled = state.navigationIndex <= 0;
  ui.forwardBtn.disabled = state.navigationIndex < 0 || state.navigationIndex >= state.navigationHistory.length - 1;
}

function focusOnNode(nodeId, options = {}) {
  const node = state.tree.nodes[nodeId];
  if (!node) {
    return;
  }

  const { immediate = false } = options;
  const target = new THREE.Vector3(node.position.x, node.position.y, node.position.z);
  const depthFactor = 1 + node.depth * 0.03;
  const desiredPosition = target.clone().add(CAMERA_OFFSET.clone().multiplyScalar(depthFactor));

  if (immediate) {
    controls.target.copy(target);
    camera.position.copy(desiredPosition);
    controls.update();
    cameraState.active = false;
    return;
  }

  cameraState.desiredTarget.copy(target);
  cameraState.desiredPosition.copy(desiredPosition);
  cameraState.active = true;
}

function addChildNode() {
  const parentId = state.selectedId ?? state.tree.rootId;
  commitMutation("Hijo agregado", () => {
    const newId = insertNode(parentId, state.tree.nodes[parentId].childrenIds.length, nextNodeLabel());
    state.selectedId = newId;
    return true;
  });
}

function addSiblingNode() {
  const selected = getSelectedNode();
  if (!selected || selected.id === state.tree.rootId) {
    return;
  }

  commitMutation("Hermano agregado", () => {
    const parent = state.tree.nodes[selected.parentId];
    const index = parent.childrenIds.indexOf(selected.id);
    const newId = insertNode(parent.id, index + 1, nextNodeLabel());
    state.selectedId = newId;
    return true;
  });
}

function moveSibling(direction) {
  if (!canMoveSibling(direction)) {
    return;
  }

  commitMutation(direction < 0 ? "Nodo subido" : "Nodo bajado", () => {
    const selected = getSelectedNode();
    const siblings = state.tree.nodes[selected.parentId].childrenIds;
    const currentIndex = siblings.indexOf(selected.id);
    const nextIndex = currentIndex + direction;
    [siblings[currentIndex], siblings[nextIndex]] = [siblings[nextIndex], siblings[currentIndex]];
    return true;
  }, { focus: false });
}

function deleteSelectedNode() {
  const selected = getSelectedNode();
  if (!selected || selected.id === state.tree.rootId) {
    return;
  }

  const accepted = window.confirm(`Eliminar la rama "${selected.label}" y todos sus descendientes?`);
  if (!accepted) {
    return;
  }

  commitMutation("Rama eliminada", () => {
    const parentId = selected.parentId;
    removeNodeFromParent(selected.id);
    for (const nodeId of collectSubtreeIds(selected.id)) {
      delete state.tree.nodes[nodeId];
    }
    state.selectedId = parentId;
    if (state.clipboard?.type === "cut" && state.clipboard.nodeId === selected.id) {
      state.clipboard = null;
    }
    return true;
  });
}

function applyRename() {
  const selected = getSelectedNode();
  if (!selected) {
    return;
  }

  const nextLabel = ui.nodeLabelInput.value.trim();
  if (!nextLabel || nextLabel === selected.label) {
    ui.nodeLabelInput.value = selected.label;
    return;
  }

  commitMutation("Nodo renombrado", () => {
    selected.label = nextLabel;
    return true;
  }, { focus: false });
}

function copySelectedBranch() {
  const selected = getSelectedNode();
  if (!selected) {
    return;
  }

  state.clipboard = {
    type: "copy",
    label: selected.label,
    snapshot: serializeSubtree(selected.id),
  };
  refreshInspector();
  syncUi();
  showToast("Rama copiada", "success");
}

function cutSelectedBranch() {
  const selected = getSelectedNode();
  if (!selected || selected.id === state.tree.rootId) {
    return;
  }

  state.clipboard = {
    type: "cut",
    label: selected.label,
    nodeId: selected.id,
  };
  refreshInspector();
  syncUi();
  showToast("Rama marcada para mover", "info");
}

function pasteBranchIntoSelected() {
  const target = getSelectedNode();
  if (!target || !state.clipboard) {
    return;
  }

  if (state.clipboard.type === "copy") {
    commitMutation("Rama pegada", () => {
      const newId = cloneSnapshotInto(target.id, state.clipboard.snapshot);
      state.selectedId = newId;
      return true;
    });
    return;
  }

  const movingNodeId = state.clipboard.nodeId;
  if (!state.tree.nodes[movingNodeId]) {
    state.clipboard = null;
    refreshInspector();
    syncUi();
    showToast("La rama cortada ya no existe", "error");
    return;
  }

  if (movingNodeId === target.id || isAncestor(movingNodeId, target.id)) {
    showToast("No puedes pegar una rama dentro de si misma", "error");
    return;
  }

  commitMutation("Rama movida", () => {
    removeNodeFromParent(movingNodeId);
    state.tree.nodes[target.id].childrenIds.push(movingNodeId);
    state.tree.nodes[movingNodeId].parentId = target.id;
    state.selectedId = movingNodeId;
    state.clipboard = null;
    return true;
  });
}

function jumpToAddress() {
  const rawValue = ui.jumpInput.value.trim();
  if (!rawValue) {
    return;
  }

  const resolved = resolveAddress(rawValue);
  if (!resolved) {
    showToast("Direccion o ID no encontrado", "error");
    return;
  }

  selectNode(resolved, { recordHistory: true, focus: true });
  showToast("Salto directo realizado", "success");
}

function navigateHistoryBackward() {
  if (state.navigationIndex <= 0) {
    return;
  }

  state.navigationIndex -= 1;
  selectNode(state.navigationHistory[state.navigationIndex], { recordHistory: false, focus: true });
}

function navigateHistoryForward() {
  if (state.navigationIndex >= state.navigationHistory.length - 1) {
    return;
  }

  state.navigationIndex += 1;
  selectNode(state.navigationHistory[state.navigationIndex], { recordHistory: false, focus: true });
}

function commitMutation(message, mutator, options = {}) {
  const snapshot = createUndoSnapshot();
  const result = mutator();
  if (result === false) {
    return false;
  }

  state.undoStack.push(snapshot);
  if (state.undoStack.length > 80) {
    state.undoStack.shift();
  }
  state.redoStack.length = 0;

  refreshDerivedState();
  renderTree();
  refreshInspector();
  syncUi();
  persistState();

  if (options.focus !== false) {
    focusOnNode(state.selectedId);
  }

  if (message) {
    showToast(message, "success");
  }
  return true;
}

function undo() {
  if (state.undoStack.length === 0) {
    return;
  }

  const snapshot = state.undoStack.pop();
  state.redoStack.push(createUndoSnapshot());
  restoreSnapshot(snapshot);
  showToast("Deshacer", "info");
}

function redo() {
  if (state.redoStack.length === 0) {
    return;
  }

  const snapshot = state.redoStack.pop();
  state.undoStack.push(createUndoSnapshot());
  restoreSnapshot(snapshot);
  showToast("Rehacer", "info");
}

function restoreSnapshot(snapshot) {
  state.tree = deepCopy(snapshot.tree);
  state.selectedId = snapshot.selectedId;
  refreshDerivedState();
  renderTree();
  refreshInspector();
  syncUi();
  persistState();
  focusOnNode(state.selectedId);
}

function onPointerDown(event) {
  const nodeId = pickNodeId(event);
  if (!nodeId) {
    return;
  }

  selectNode(nodeId, { recordHistory: true, focus: false });
}

function onDoubleClick(event) {
  const nodeId = pickNodeId(event);
  if (!nodeId) {
    return;
  }

  selectNode(nodeId, { recordHistory: true, focus: true });
}

function pickNodeId(event) {
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(Array.from(nodeMeshes.values()), false);
  return hits[0]?.object?.userData?.nodeId ?? null;
}

function onResize() {
  const { clientWidth, clientHeight } = ui.canvasHost;
  camera.aspect = clientWidth / Math.max(1, clientHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(clientWidth, clientHeight);
}

function animate() {
  requestAnimationFrame(animate);

  if (cameraState.active) {
    controls.target.lerp(cameraState.desiredTarget, 0.12);
    camera.position.lerp(cameraState.desiredPosition, 0.12);
    if (controls.target.distanceTo(cameraState.desiredTarget) < 0.01 && camera.position.distanceTo(cameraState.desiredPosition) < 0.02) {
      controls.target.copy(cameraState.desiredTarget);
      camera.position.copy(cameraState.desiredPosition);
      cameraState.active = false;
    }
  }

  controls.update();
  updateLabels();
  renderer.render(scene, camera);
}

function updateLabels() {
  if (state.labelsMode === "off") {
    return;
  }

  const width = ui.canvasHost.clientWidth;
  const height = ui.canvasHost.clientHeight;
  const projected = new THREE.Vector3();

  for (const node of Object.values(state.tree.nodes)) {
    const label = labelElements.get(node.id);
    if (!label) {
      continue;
    }

    const visible = shouldShowLabel(node.id);
    if (!visible) {
      label.hidden = true;
      continue;
    }

    projected.set(node.position.x, node.position.y + 1.2, node.position.z).project(camera);
    const inView = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1.15 && Math.abs(projected.y) <= 1.15;
    if (!inView) {
      label.hidden = true;
      continue;
    }

    const x = (projected.x * 0.5 + 0.5) * width;
    const y = (-projected.y * 0.5 + 0.5) * height;
    label.hidden = false;
    label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    label.classList.toggle("is-selected", node.id === state.selectedId);
    label.classList.toggle("is-path", state.activePathIds.has(node.id));
    label.classList.toggle("is-root", node.id === state.tree.rootId);
    label.querySelector(".label-name").textContent = node.label;
    label.querySelector(".label-id").textContent = node.id;
  }
}

function shouldShowLabel(nodeId) {
  if (state.labelsMode === "all") {
    return true;
  }

  if (nodeId === state.selectedId) {
    return true;
  }

  const selected = getSelectedNode();
  if (!selected) {
    return false;
  }

  if (state.activePathIds.has(nodeId)) {
    return true;
  }

  if (selected.parentId === nodeId) {
    return true;
  }

  return selected.childrenIds.includes(nodeId);
}

function onKeyDown(event) {
  if (isTypingTarget(event.target)) {
    return;
  }

  const meta = event.ctrlKey || event.metaKey;
  if (meta && event.key.toLowerCase() === "c") {
    event.preventDefault();
    copySelectedBranch();
    return;
  }

  if (meta && event.key.toLowerCase() === "x") {
    event.preventDefault();
    cutSelectedBranch();
    return;
  }

  if (meta && event.key.toLowerCase() === "v") {
    event.preventDefault();
    pasteBranchIntoSelected();
    return;
  }

  if (meta && event.key.toLowerCase() === "z" && event.shiftKey) {
    event.preventDefault();
    redo();
    return;
  }

  if (meta && event.key.toLowerCase() === "z") {
    event.preventDefault();
    undo();
    return;
  }

  if (meta && event.key.toLowerCase() === "y") {
    event.preventDefault();
    redo();
    return;
  }

  if (event.key === "Delete" || event.key === "Backspace") {
    event.preventDefault();
    deleteSelectedNode();
  }
}

function copyText(value, message) {
  if (!value) {
    return;
  }

  navigator.clipboard.writeText(value).then(
    () => showToast(message, "success"),
    () => {
      const helper = document.createElement("textarea");
      helper.value = value;
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
      showToast(message, "success");
    },
  );
}

function exportTreeAsJson() {
  const payload = {
    tree: snapshotTree(state.tree),
    selectedId: state.selectedId,
    exportedAt: new Date().toISOString(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "arbol-hibrido.json";
  anchor.click();
  URL.revokeObjectURL(url);
  showToast("JSON exportado", "success");
}

async function importTreeFromFile(event) {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    const payload = JSON.parse(text);
    const importedTree = hydrateTree(payload.tree ?? payload);
    if (!importedTree) {
      throw new Error("Arbol invalido");
    }

    commitMutation("Arbol importado", () => {
      state.tree = importedTree;
      state.selectedId = importedTree.rootId;
      state.clipboard = null;
      state.navigationHistory = [];
      state.navigationIndex = -1;
      return true;
    });
    selectNode(state.selectedId, { recordHistory: true, focus: true, immediate: true });
  } catch (error) {
    console.error(error);
    showToast("No se pudo importar el JSON", "error");
  } finally {
    ui.importInput.value = "";
  }
}

function resetDemoTree() {
  const accepted = window.confirm("Restaurar el arbol demo? Esto reemplaza el arbol actual.");
  if (!accepted) {
    return;
  }

  commitMutation("Demo restaurado", () => {
    state.tree = createDemoTree();
    state.selectedId = state.tree.rootId;
    state.clipboard = null;
    state.navigationHistory = [];
    state.navigationIndex = -1;
    return true;
  });
  selectNode(state.selectedId, { recordHistory: true, focus: true, immediate: true });
}

function createDemoTree() {
  const tree = {
    rootId: "root",
    nextId: 1,
    nodes: {
      root: { id: "root", label: "Raiz", parentId: null, childrenIds: [] },
    },
  };

  const sequence = [];
  sequence.push(addNodeToTree(tree, "root", "Origen"));
  sequence.push(addNodeToTree(tree, "root", "Sistema"));
  sequence.push(addNodeToTree(tree, "root", "Exploracion"));

  const tronco = addNodeToTree(tree, sequence[0], "Tronco");
  addNodeToTree(tree, sequence[0], "Semilla");
  addNodeToTree(tree, tronco, "Nodo Norte");
  addNodeToTree(tree, tronco, "Nodo Sur");

  const api = addNodeToTree(tree, sequence[1], "Ramas");
  addNodeToTree(tree, sequence[1], "Nudos");
  addNodeToTree(tree, api, "Acceso A");
  addNodeToTree(tree, api, "Acceso B");

  const mapa = addNodeToTree(tree, sequence[2], "Mapa");
  addNodeToTree(tree, sequence[2], "Archivo");
  addNodeToTree(tree, mapa, "Ruta 01");
  addNodeToTree(tree, mapa, "Ruta 02");

  return tree;
}

function addNodeToTree(tree, parentId, label) {
  const id = `n${tree.nextId.toString(36)}`;
  tree.nextId += 1;
  tree.nodes[id] = {
    id,
    label,
    parentId,
    childrenIds: [],
  };
  tree.nodes[parentId].childrenIds.push(id);
  return id;
}

function insertNode(parentId, index, label) {
  const id = `n${state.tree.nextId.toString(36)}`;
  state.tree.nextId += 1;
  state.tree.nodes[id] = {
    id,
    label,
    parentId,
    childrenIds: [],
  };
  state.tree.nodes[parentId].childrenIds.splice(index, 0, id);
  return id;
}

function nextNodeLabel() {
  return `Nodo ${state.tree.nextId}`;
}

function collectSubtreeIds(nodeId) {
  const ids = [nodeId];
  for (const childId of state.tree.nodes[nodeId].childrenIds) {
    ids.push(...collectSubtreeIds(childId));
  }
  return ids;
}

function removeNodeFromParent(nodeId) {
  const parentId = state.tree.nodes[nodeId].parentId;
  if (!parentId) {
    return;
  }

  const siblings = state.tree.nodes[parentId].childrenIds;
  const index = siblings.indexOf(nodeId);
  if (index >= 0) {
    siblings.splice(index, 1);
  }
}

function serializeSubtree(nodeId) {
  const node = state.tree.nodes[nodeId];
  return {
    label: node.label,
    children: node.childrenIds.map((childId) => serializeSubtree(childId)),
  };
}

function cloneSnapshotInto(parentId, snapshot) {
  const rootId = insertNode(parentId, state.tree.nodes[parentId].childrenIds.length, snapshot.label);
  for (const child of snapshot.children) {
    cloneSnapshotInto(rootId, child);
  }
  return rootId;
}

function buildPathArray(nodeId) {
  const ids = [];
  let current = nodeId;
  while (current) {
    ids.unshift(current);
    current = state.tree.nodes[current]?.parentId ?? null;
  }
  return ids;
}

function buildBreadcrumb(nodeId) {
  return buildPathArray(nodeId).map((id) => `${state.tree.nodes[id].label} [${id}]`);
}

function resolveAddress(input) {
  const normalized = input.trim().replace(/\s+/g, "").replace(/^\/+|\/+$/g, "").replace(/>/g, "/");
  if (!normalized) {
    return null;
  }

  if (state.tree.nodes[normalized]) {
    return normalized;
  }

  if (state.pathIndex.has(normalized)) {
    return state.pathIndex.get(normalized);
  }

  const segments = normalized.split("/").filter(Boolean);
  if (segments[0] === state.tree.rootId) {
    segments.shift();
  }

  let current = state.tree.rootId;
  for (const segment of segments) {
    const next = state.tree.nodes[current].childrenIds.find((childId) => childId === segment);
    if (!next) {
      return null;
    }
    current = next;
  }
  return current;
}

function canMoveSibling(direction) {
  const selected = getSelectedNode();
  if (!selected || selected.id === state.tree.rootId) {
    return false;
  }
  const siblings = state.tree.nodes[selected.parentId].childrenIds;
  const index = siblings.indexOf(selected.id);
  const nextIndex = index + direction;
  return nextIndex >= 0 && nextIndex < siblings.length;
}

function isAncestor(candidateAncestorId, candidateChildId) {
  let current = candidateChildId;
  while (current) {
    if (current === candidateAncestorId) {
      return true;
    }
    current = state.tree.nodes[current]?.parentId ?? null;
  }
  return false;
}

function getNodeFlags(nodeId) {
  return {
    isRoot: nodeId === state.tree.rootId,
    isSelected: nodeId === state.selectedId,
    isInPath: state.activePathIds.has(nodeId),
  };
}

function getNodeColor(node, theme, flags) {
  if (flags.isSelected) {
    return theme.selectedColor;
  }
  if (flags.isInPath && !flags.isRoot) {
    return theme.pathColor;
  }
  if (flags.isRoot) {
    return theme.rootColor;
  }
  if (state.themeKey === "depthHeatmap") {
    return depthColor(node.depth);
  }
  return theme.nodeColor;
}

function getLinkColor(node, theme, isActive) {
  if (isActive) {
    return theme.pathColor;
  }
  if (state.themeKey === "depthHeatmap") {
    return depthColor(Math.max(0, node.depth - 1));
  }
  return theme.linkColor;
}

function depthColor(depth) {
  const palette = ["#1d6c5e", "#4d9261", "#8fad4f", "#d6a34d", "#e16d43", "#cc4d49"];
  return palette[Math.min(depth, palette.length - 1)];
}

function getGeometry(key) {
  if (!geometryCache.has(key)) {
    switch (key) {
      case "seed":
        geometryCache.set(key, new THREE.IcosahedronGeometry(0.75, 1));
        break;
      case "diamond":
        geometryCache.set(key, new THREE.OctahedronGeometry(0.6, 0));
        break;
      case "halo":
        geometryCache.set(key, new THREE.SphereGeometry(0.76, 24, 24));
        break;
      case "unitCylinder":
        geometryCache.set(key, new THREE.CylinderGeometry(1, 1, 1, 12, 1, true));
        break;
      case "orb":
      default:
        geometryCache.set(key, new THREE.SphereGeometry(0.58, 28, 28));
        break;
    }
  }

  return geometryCache.get(key);
}

function clearGroup(group) {
  const children = [...group.children];
  for (const child of children) {
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => material?.dispose?.());
    group.remove(child);
  }
}

function createUndoSnapshot() {
  return {
    tree: snapshotTree(state.tree),
    selectedId: state.selectedId,
  };
}

function snapshotTree(tree) {
  const nodes = {};
  for (const [id, node] of Object.entries(tree.nodes)) {
    nodes[id] = {
      id: node.id,
      label: node.label,
      parentId: node.parentId,
      childrenIds: [...node.childrenIds],
    };
  }

  return {
    rootId: tree.rootId,
    nextId: tree.nextId,
    nodes,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const payload = JSON.parse(raw);
    const tree = hydrateTree(payload.tree);
    if (!tree) {
      return null;
    }
    return {
      tree,
      selectedId: tree.nodes[payload.selectedId] ? payload.selectedId : tree.rootId,
      themeKey: THEMES[payload.themeKey] ? payload.themeKey : DEFAULT_THEME,
      labelsMode: ["focus", "all", "off"].includes(payload.labelsMode) ? payload.labelsMode : DEFAULT_LABELS,
    };
  } catch (error) {
    console.error(error);
    return null;
  }
}

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        tree: snapshotTree(state.tree),
        selectedId: state.selectedId,
        themeKey: state.themeKey,
        labelsMode: state.labelsMode,
      }),
    );
  } catch (error) {
    console.error(error);
  }
}

function hydrateTree(rawTree) {
  if (!rawTree || typeof rawTree !== "object" || !rawTree.rootId || !rawTree.nodes) {
    return null;
  }

  const rootId = String(rawTree.rootId);
  if (!rawTree.nodes[rootId]) {
    return null;
  }

  const normalized = {
    rootId,
    nextId: Number.isFinite(Number(rawTree.nextId)) ? Number(rawTree.nextId) : 1,
    nodes: {},
  };
  const visiting = new Set();

  function walk(nodeId, parentId) {
    if (visiting.has(nodeId)) {
      throw new Error("Cycle detected");
    }
    const sourceNode = rawTree.nodes[nodeId];
    if (!sourceNode) {
      throw new Error("Missing node");
    }
    visiting.add(nodeId);
    const childIds = [];
    const uniqueChildren = new Set();

    normalized.nodes[nodeId] = {
      id: nodeId,
      label: String(sourceNode.label ?? nodeId),
      parentId,
      childrenIds: childIds,
    };

    for (const rawChildId of Array.isArray(sourceNode.childrenIds) ? sourceNode.childrenIds : []) {
      const childId = String(rawChildId);
      if (uniqueChildren.has(childId)) {
        continue;
      }
      if (!rawTree.nodes[childId]) {
        throw new Error("Missing child node");
      }
      uniqueChildren.add(childId);
      childIds.push(childId);
      walk(childId, nodeId);
    }

    visiting.delete(nodeId);
  }

  try {
    walk(rootId, null);
    while (normalized.nodes[`n${normalized.nextId.toString(36)}`]) {
      normalized.nextId += 1;
    }
    return normalized;
  } catch (error) {
    console.error(error);
    return null;
  }
}

function getSelectedNode() {
  return state.tree.nodes[state.selectedId] ?? null;
}

function describeClipboard() {
  if (!state.clipboard) {
    return "vacio";
  }

  const mode = state.clipboard.type === "copy" ? "copiar" : "mover";
  return `${mode}: ${state.clipboard.label}`;
}

function showToast(message, tone = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${tone}`;
  toast.textContent = message;
  ui.toastHost.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, TOAST_DURATION);
}

function isTypingTarget(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
}

function deepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}