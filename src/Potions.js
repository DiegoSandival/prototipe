import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

export const Potions = {
    // 1. Poción de Volumen: Crea una malla (isla) a partir de una nube de puntos
    createVolume(points) {
        if(points.length < 4) {
            console.warn("La magia requiere al menos 4 puntos en el espacio para crear volumen.");
            return null;
        }

        const geometry = new ConvexGeometry(points);
        // Wireframe sutil verde menta para el mundo base
        const material = new THREE.MeshBasicMaterial({ 
            color: 0x44ffaa, 
            wireframe: true,
            transparent: true,
            opacity: 0.8
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData = { isIsland: true, pointsUsed: points.length };
        return mesh;
    },

    // 2. Poción de Pasto: Dispersa palitos verts sobre un objeto
    // Usa un simple enfoque de muestreo de caras superficiales hacia arriba
    createGrass(targetMesh, grassCount = 100) {
        if (!targetMesh || !targetMesh.geometry) return null;

        const geometry = targetMesh.geometry;
        const positions = geometry.attributes.position.array;
        
        // Un objeto donde guardaremos todos nuestros "palitos"
        const grassGroup = new THREE.Group();
        const grassMaterial = new THREE.LineBasicMaterial({ color: 0x33ff33 });

        // Intentamos colocar el pasto alrededor de los vértices (simplificación matemática)
        // ya que la fórmula del mago usa puntos de anclaje para brotar.
        for(let i = 0; i < grassCount; i++) {
            // Pick a random vertex to spawn around
            const vIndex = Math.floor(Math.random() * (positions.length / 3)) * 3;
            if(positions[vIndex] === undefined) continue;

            const x = positions[vIndex] + (Math.random() - 0.5) * 2;
            const y = positions[vIndex + 1]; // Superficie
            const z = positions[vIndex + 2] + (Math.random() - 0.5) * 2;

            // Altura variable y un poco de inclinación
            const height = Math.random() * 0.8 + 0.2;
            const tiltX = (Math.random() - 0.5) * 0.5;
            const tiltZ = (Math.random() - 0.5) * 0.5;

            const p1 = new THREE.Vector3(x, y, z);
            const p2 = new THREE.Vector3(x + tiltX, y + height, z + tiltZ);
            
            const points = [p1, p2];
            const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
            const line = new THREE.Line(lineGeometry, grassMaterial);
            
            grassGroup.add(line);
        }

        return grassGroup;
    },

    // 3. Poción de Transmutación: Convierte wireframe en objeto sólido
    transmuteMaterial(mesh, color = 0x88bbff) {
        if (mesh.material) {
            mesh.material.dispose();
        }
        // Creamos un material sólido en lugar del wireframe
        mesh.material = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.4,
            metalness: 0.1
        });
        mesh.userData.isSolid = true;
    }
};