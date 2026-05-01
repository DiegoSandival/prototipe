import * as THREE from "three";
import { getNodePath } from "../graph/model.js";
import { computeLayout, positionToVector } from "../graph/layout.js";

const COLORS = {
  base: 0x30414d,
  selected: 0x0d6c78,
  highlight: 0xa7462a,
  edge: 0x62717d,
};

export class GraphRenderer {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.nodeMeshes = new Map();
    this.labels = [];
  }

  render(document) {
    this.clear();

    const layout = computeLayout(document);
    const selectedPath = collectSelectionPath(document);

    for (const node of Object.values(document.nodes)) {
      const position = layout.get(node.id);
      if (!position) {
        continue;
      }

      const vector = positionToVector(position);
      const isSelected = node.id === document.selectedId;
      const isInPath = selectedPath.has(node.id);
      const mesh = createNodeMesh({ isSelected, isInPath });
      mesh.position.copy(vector);
      mesh.userData.nodeId = node.id;
      this.group.add(mesh);
      this.nodeMeshes.set(node.id, mesh);

      const label = createTextLabel(`${node.name}\n${getNodePath(document, node.id)}`);
      label.position.copy(vector.clone().add(new THREE.Vector3(0, 1.8, 0)));
      this.group.add(label);
      this.labels.push(label);

      if (node.parentId) {
        const parentPosition = layout.get(node.parentId);
        if (!parentPosition) {
          continue;
        }
        const edge = createEdge(positionToVector(parentPosition), vector, isInPath);
        edge.userData.nodeId = node.id;
        this.group.add(edge);
      }
    }
  }

  pick(raycaster) {
    const intersections = raycaster.intersectObjects(Array.from(this.nodeMeshes.values()), false);
    return intersections[0]?.object?.userData?.nodeId ?? null;
  }

  focusNode(document, nodeId, camera, controls) {
    const nodeMesh = this.nodeMeshes.get(nodeId);
    if (!nodeMesh) {
      return;
    }

    const target = nodeMesh.position.clone();
    const cameraOffset = new THREE.Vector3(8, 7, 8);
    controls.target.lerp(target, 0.5);
    camera.position.lerp(target.clone().add(cameraOffset), 0.5);
  }

  center(document, camera, controls) {
    const box = new THREE.Box3().setFromObject(this.group);
    if (box.isEmpty()) {
      return;
    }
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const distance = Math.max(size * 0.75, 14);
    controls.target.copy(center);
    camera.position.copy(center.clone().add(new THREE.Vector3(distance, distance * 0.7, distance)));
  }

  clear() {
    this.nodeMeshes.clear();
    for (const child of [...this.group.children]) {
      if (child.geometry) {
        child.geometry.dispose();
      }
      if (Array.isArray(child.material)) {
        child.material.forEach((material) => material.dispose());
      } else if (child.material) {
        child.material.dispose();
      }
      this.group.remove(child);
    }
    this.labels.length = 0;
  }
}

function collectSelectionPath(document) {
  const path = new Set();
  let cursor = document.nodes[document.selectedId];
  while (cursor) {
    path.add(cursor.id);
    cursor = document.nodes[cursor.parentId];
  }
  return path;
}

function createNodeMesh({ isSelected, isInPath }) {
  const geometry = new THREE.OctahedronGeometry(isSelected ? 1.1 : 0.85, 0);
  const color = isSelected ? COLORS.selected : isInPath ? COLORS.highlight : COLORS.base;
  const material = new THREE.MeshBasicMaterial({ color, wireframe: true });
  return new THREE.Mesh(geometry, material);
}

function createEdge(start, end, isHighlighted) {
  const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
  const material = new THREE.LineBasicMaterial({
    color: isHighlighted ? COLORS.highlight : COLORS.edge,
    transparent: true,
    opacity: isHighlighted ? 0.92 : 0.35,
  });
  return new THREE.Line(geometry, material);
}

function createTextLabel(text) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  canvas.width = 512;
  canvas.height = 128;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(246, 244, 239, 0.92)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(26, 29, 38, 0.12)";
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  context.fillStyle = "#1a1d26";
  context.font = "28px Bahnschrift, Segoe UI, sans-serif";
  const [title, subtitle] = text.split("\n");
  context.fillText(title, 22, 46);
  context.fillStyle = "rgba(26, 29, 38, 0.62)";
  context.font = "18px Aptos, Segoe UI, sans-serif";
  context.fillText(subtitle, 22, 84);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(4.8, 1.2, 1);
  return sprite;
}