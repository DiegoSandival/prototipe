export class Editor {
    constructor(engine, sceneManager) {
        this.engine = engine;
        this.sceneManager = sceneManager;
        this.mode = 'IDLE'; // Estados: IDLE, PLACE_NODE, PAINT_GRASS, PORTAL

        this.initEventListeners();
        this.initSettingsMenu();
        
        console.log("=== GRIMORIO DEL MAGO ===");
        console.log("Ctrl+1: Modo Nodo (Clickea para añadir vértices en el aire)");
        console.log("Ctrl+2: Modo Volumen (Combina vértices en Isla)");
        console.log("Ctrl+3: Modo Pasto (Dispersa vida wireframe en la Isla)");
        console.log("Ctrl+4: Modo Portal/Transmutación (Clickea objeto para materializar)");
        console.log("Ctrl+5: Seleccionar Nodo Central (Home)");
        console.log("Ctrl+6: Viajar al Home");
        console.log("Ctrl+7: Mostrar/Ocultar Menú de Ajustes de Cámara");
        console.log("Escape: Modo Reposo");
    }

    initSettingsMenu() {
        this.settingsMenu = document.getElementById('settingsMenu');
        
        const safeUpdate = (val, callback) => {
            const num = parseFloat(val);
            if (!isNaN(num)) callback(Math.max(0, num));
        };

        document.getElementById('inpZoom').addEventListener('input', (e) => {
            safeUpdate(e.target.value, (val) => this.engine.controls.zoomSpeed = val);
        });
        document.getElementById('inpPan').addEventListener('input', (e) => {
            safeUpdate(e.target.value, (val) => this.engine.controls.panSpeed = val);
        });
        document.getElementById('inpRotate').addEventListener('input', (e) => {
            safeUpdate(e.target.value, (val) => this.engine.controls.rotateSpeed = val);
        });
        document.getElementById('inpDamping').addEventListener('input', (e) => {
            safeUpdate(e.target.value, (val) => this.engine.controls.dampingFactor = val);
        });
    }

    toggleSettingsMenu() {
        if (this.settingsMenu.style.display === 'block') {
            this.settingsMenu.style.display = 'none';
        } else {
            this.settingsMenu.style.display = 'block';
        }
    }

    initEventListeners() {
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.mode = 'IDLE';
                console.log("[Lápiz] Modo reposo.");
                return;
            }
            if (!e.ctrlKey) return; // Solo actuar si presionan Ctrl

            switch(e.key) {
                case '1':
                    e.preventDefault();
                    this.mode = 'PLACE_NODE';
                    console.log("[Lápiz] Modo Semilla de Estructura activado.");
                    break;
                case '2':
                    e.preventDefault();
                    this.sceneManager.castVolumePotion();
                    this.mode = 'IDLE';
                    break;
                case '3':
                    e.preventDefault();
                    this.sceneManager.castGrassPotion();
                    this.mode = 'IDLE';
                    break;
                case '4':
                    e.preventDefault();
                    this.mode = 'PORTAL';
                    console.log("[Lápiz] Modo Portal/Varita listo para transmutar con Clic.");
                    break;
                case '5':
                    e.preventDefault();
                    this.mode = 'SET_HOME';
                    console.log("[Lápiz] Modo Seleccionar Home. Clickea un vértice (octaedro) para fijarlo como centro.");
                    break;
                case '6':
                    e.preventDefault();
                    this.sceneManager.goHome();
                    this.mode = 'IDLE';
                    break;
                case '7':
                    e.preventDefault();
                    this.toggleSettingsMenu();
                    break;
            }
        });

        window.addEventListener('mousemove', (e) => {
            this.engine.updateMousePosition(e);
        });

        let mouseDownPos = { x: 0, y: 0 };
        
        window.addEventListener('mousedown', (e) => {
            mouseDownPos = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener('mouseup', (e) => {
            if (e.button !== 0) return; // Solo clic izquierdo
            if (e.target.closest('.ui-panel') || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return; // Evitar la UI superpuesta

            const dx = e.clientX - mouseDownPos.x;
            const dy = e.clientY - mouseDownPos.y;
            if (Math.sqrt(dx*dx + dy*dy) > 5) return; // Si fue un arrastre de rotación/zoom/pan, ignorar

            const targetPos = this.engine.getMouseWorldPosition();

            if (this.mode === 'PLACE_NODE') {
                this.sceneManager.addNode(targetPos);
            } 
            else if (this.mode === 'PORTAL') {
                this.engine.raycaster.setFromCamera(this.engine.mouse, this.engine.camera);
                this.sceneManager.castPortalPotion(this.engine.raycaster);
            }
            else if (this.mode === 'SET_HOME') {
                this.engine.raycaster.setFromCamera(this.engine.mouse, this.engine.camera);
                this.sceneManager.setHomeNode(this.engine.raycaster);
                this.mode = 'IDLE'; // Volver a modo reposo
            }
        });
    }

    update() {
        // En cada frame, actualizamos la vista de intersección si estamos diseñando
        if (this.mode === 'PLACE_NODE') {
            const target = this.engine.getMouseWorldPosition();
            this.sceneManager.updateCursor(target);
            this.sceneManager.cursor.visible = true;
        } else {
            this.sceneManager.cursor.visible = false;
        }
    }
}
