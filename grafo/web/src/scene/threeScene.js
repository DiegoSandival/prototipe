import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createThreeScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 500);
  camera.position.set(18, 18, 18);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(6, 0, 0);
  controls.minDistance = 8;
  controls.maxDistance = 120;

  const grid = new THREE.GridHelper(80, 16, 0x9ca3af, 0xd4d8dd);
  grid.material.opacity = 0.28;
  grid.material.transparent = true;
  scene.add(grid);

  const axes = new THREE.AxesHelper(5);
  axes.position.set(-2, 0, -2);
  scene.add(axes);

  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x1a1d26, transparent: true, opacity: 0.24 });
  const horizonGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-80, 0.01, 0),
    new THREE.Vector3(80, 0.01, 0),
  ]);
  scene.add(new THREE.Line(horizonGeometry, lineMaterial));

  function resize() {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }

  window.addEventListener("resize", resize);

  return {
    scene,
    camera,
    controls,
    renderer,
    dispose() {
      window.removeEventListener("resize", resize);
      controls.dispose();
      renderer.dispose();
    },
  };
}