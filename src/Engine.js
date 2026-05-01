import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class Engine {
    constructor() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000000); // Fondo negro mágico

        // Aumentamos muchísimo el plano de corte 'far' (de 1000 a 20000) para que nada desaparezca al alejarte
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 20000);
        this.camera.position.set(0, 5, 20);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        document.body.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05; // Desplazamiento más suave y pesado
        this.controls.zoomSpeed = 0.3;      // Zoom mucho menos agresivo
        this.controls.enableZoom = false;   // Usamos un zoom manual para mantenerlo estable y configurable
        this.controls.panSpeed = 0.4;       // Arrastre (Click derecho) más suave
        this.controls.minDistance = 0.5;    // Enforced lower bound to prevent flipping through target
        this.controls.maxDistance = 500;    // Enforced upper bound to prevent disappearing into void

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.setupLights();
        this.onWheelZoom = this.onWheelZoom.bind(this);
        this.onWindowResize = this.onWindowResize.bind(this);
        this.renderer.domElement.addEventListener('wheel', this.onWheelZoom, { passive: false });
        window.addEventListener('resize', this.onWindowResize);
    }

    setupLights() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 20, 10);
        this.scene.add(directionalLight);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    getMouseWorldPosition() {
        // Obtenemos un punto en un plano invisible para dibujar
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const target = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(plane, target);
        return target;
    }

    updateMousePosition(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    }

    onWheelZoom(event) {
        event.preventDefault();

        const zoomSpeed = Math.max(0, this.controls.zoomSpeed);
        if (zoomSpeed === 0) return;

        const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
        const distance = offset.length();

        if (!isFinite(distance) || distance === 0) {
            this.camera.position.set(0, 5, 20);
            this.controls.target.set(0, 0, 0);
            return;
        }

        const zoomScale = Math.exp(event.deltaY * 0.001 * zoomSpeed);
        const nextDistance = THREE.MathUtils.clamp(
            distance * zoomScale,
            this.controls.minDistance,
            this.controls.maxDistance
        );

        offset.setLength(nextDistance);
        this.camera.position.copy(this.controls.target).add(offset);
    }

    render() {
        this.controls.update();

        // Safety matrix safeguard: Avoid NaN poisoning that breaks the camera entirely
        if (!isFinite(this.camera.position.x) || !isFinite(this.camera.position.y) || !isFinite(this.camera.position.z)) {
            console.error("Camera vectors collapsed to NaN. Resetting to safe position.");
            this.camera.position.set(0, 5, 20);
            this.controls.target.set(0, 0, 0);
            this.controls.update();
        }

        this.renderer.render(this.scene, this.camera);
    }
}
