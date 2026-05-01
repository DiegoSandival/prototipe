import * as THREE from "three";

const AXIS_MAP = {
  x: { main: "x", cross: "y", depth: "z" },
  y: { main: "y", cross: "x", depth: "z" },
  z: { main: "z", cross: "x", depth: "y" },
};

export function computeLayout(document) {
  const positions = new Map();
  const axisConfig = AXIS_MAP[document.axis] ?? AXIS_MAP.x;
  if (!document.rootId || !document.nodes[document.rootId]) {
    return positions;
  }

  const spans = new Map();
  measureBreadth(document, document.rootId, spans);
  placeNode(document, document.rootId, positions, spans, axisConfig, 0, 0);
  return positions;
}

export function positionToVector(position) {
  return new THREE.Vector3(position.x, position.y, position.z);
}

function measureBreadth(document, nodeId, spans) {
  const node = document.nodes[nodeId];
  if (!node || node.collapsed || node.childrenIds.length === 0) {
    spans.set(nodeId, 1);
    return 1;
  }

  const totalSpan = node.childrenIds.reduce((sum, childId) => sum + measureBreadth(document, childId, spans), 0);
  spans.set(nodeId, Math.max(1, totalSpan));
  return spans.get(nodeId);
}

function placeNode(document, nodeId, positions, spans, axisConfig, depthIndex, breadthOrigin) {
  const node = document.nodes[nodeId];
  const span = spans.get(nodeId) ?? 1;

  const position = { x: 0, y: 0, z: 0 };
  position[axisConfig.main] = depthIndex * 6;
  position[axisConfig.cross] = (breadthOrigin + span / 2 - 0.5) * 4;
  position[axisConfig.depth] = 0;

  positions.set(nodeId, position);

  if (node.collapsed) {
    return;
  }

  let cursor = breadthOrigin;
  for (const childId of node.childrenIds) {
    const childSpan = spans.get(childId) ?? 1;
    placeNode(document, childId, positions, spans, axisConfig, depthIndex + 1, cursor);
    cursor += childSpan;
  }
}