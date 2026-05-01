import * as THREE from 'three';
import { Potions } from './Potions.js';

export class SceneManager {
    constructor(engine, universeStore) {
        this.engine = engine;
        this.universeStore = universeStore;
        
        // Nuestro universo. Grupos para ordenar las cosas
        this.worldGroup = new THREE.Group();
        this.engine.scene.add(this.worldGroup);

        this.nodes = []; // Semillas colacaldas por el mago
        this.currentIsland = null;
        this.homePosition = new THREE.Vector3(0, 0, 0); // Centro por defecto
        
        // Ensure camera target is explicitly set to origin
        this.engine.controls.target.set(0, 0, 0);
        this.engine.controls.update();

        // Ayudante visual para el mouse
        const cursorGeo = new THREE.SphereGeometry(0.1, 8, 8);
        const cursorMat = new THREE.MeshBasicMaterial({ color: 0xff00ff, wireframe: true });
        this.cursor = new THREE.Mesh(cursorGeo, cursorMat);
        this.engine.scene.add(this.cursor);
    }

    addNode(position) {
        if (!position) return;
        const geometry = new THREE.OctahedronGeometry(0.2, 0);
        const material = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true });
        const node = new THREE.Mesh(geometry, material);
        node.userData = { isNode: true };
        node.position.copy(position);
        
        // Dispersión Y leve para que el convex hull tenga volumen (no quede 100% plano)
        node.position.y += (Math.random() * 2) - 1; 

        const seedNode = this.universeStore.createStructureSeed([
            node.position.x,
            node.position.y,
            node.position.z
        ]);
        node.userData.universeNodeId = seedNode.id;

        this.worldGroup.add(node);
        this.nodes.push(node.position.clone());
        
        console.log(`[Magia] Nodo plantado. Total nodos: ${this.nodes.length}`);
    }

    castVolumePotion() {
        if (this.nodes.length < 4) {
            console.log("[Magia] Necesitas al menos 4 luces (vértices) en el espacio para crear una isla.");
            return;
        }

        if (this.currentIsland) {
            this.worldGroup.remove(this.currentIsland);
        }

        console.log("[Magia] Conjugando Poción de Volumen...");
        this.currentIsland = Potions.createVolume(this.nodes);
        if (this.currentIsland) {
            this.worldGroup.add(this.currentIsland);
            console.log("[Magia] Isla emergida del vacío.");
        }
    }

    castGrassPotion() {
        if (!this.currentIsland) {
            console.log("[Magia] Necesitas una superficie (isla) para que crezca el pasto.");
            return;
        }

        console.log("[Magia] Conjugando Poción de Pasto...");
        const grass = Potions.createGrass(this.currentIsland, 150);
        if (grass) {
            this.currentIsland.add(grass); // Lo anclamos a la isla
            console.log("[Magia] La naturaleza brota en wireframes.");
        }
    }

    castPortalPotion(raycaster) {
        // Encontramos el objeto clíqueado para transmutarlo
        const intersects = raycaster.intersectObjects(this.worldGroup.children, true);
        if (intersects.length > 0) {
            const object = intersects[0].object;
            // Si es parte de nuestra isla y no es sólido aún
            if (object.userData.isIsland || object.geometry) {
                console.log("[Magia] Creando Portal Espacial / Transmutando materia...");
                Potions.transmuteMaterial(object, 0x88bbff); // Color mágico solido
                
                // Efecto extra: Cambia background color sutilmente
                this.engine.scene.background = new THREE.Color(0x050510);
            }
        } else {
             console.log("[Magia] Tu varita no apuntó a nada existente.");
        }
    }

    setHomeNode(raycaster) {
        const intersects = raycaster.intersectObjects(this.worldGroup.children, true);
        for (let i = 0; i < intersects.length; i++) {
            const object = intersects[i].object;
            if (object.userData.isNode) {
                this.homePosition.copy(object.position);
                this.universeStore.updateHomeMarker([
                    this.homePosition.x,
                    this.homePosition.y,
                    this.homePosition.z
                ]);
                console.log("[Magia] Nuevo punto Home anclado en:", this.homePosition);
                
                // Efecto visual: cambiar el color del nodo "Home"
                object.material.color.setHex(0xffff00);
                return;
            }
        }
        console.log("[Magia] Debes apuntar a una semilla (vértice) para marcarla como Home.");
    }

    goHome() {
        console.log("[Magia] Regresando al origen...");
        // Reposicionar el objetivo de los controles de la cámara
        this.engine.controls.target.copy(this.homePosition);
        
        // Mover la cámara ligeramente lejos del target para no quedar dentro del vértice
        const offset = new THREE.Vector3(0, 5, 15);
        this.engine.camera.position.copy(this.homePosition).add(offset);
        this.engine.controls.update();
    }

    updateCursor(mouseTarget) {
        if(mouseTarget) {
            this.cursor.position.copy(mouseTarget);
        }
    }
}
