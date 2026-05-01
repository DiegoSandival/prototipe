import { Engine } from './Engine.js';
import { SceneManager } from './SceneManager.js';
import { Editor } from './Editor.js';
import { UniverseStore } from './UniverseStore.js';
import { UniversePanel } from './UniversePanel.js';

class MagicalApp {
    constructor() {
        this.universeStore = new UniverseStore();
        this.engine = new Engine();
        this.sceneManager = new SceneManager(this.engine, this.universeStore);
        this.editor = new Editor(this.engine, this.sceneManager);
        this.universePanel = new UniversePanel(this.universeStore);

        console.log('[Universe] Store listo:', this.universeStore.serialize());

        this.loop = this.loop.bind(this);
    }

    start() {
        requestAnimationFrame(this.loop);
    }

    loop() {
        this.editor.update();
        this.engine.render();
        requestAnimationFrame(this.loop);
    }
}

// Inicia la magia
window.onload = () => {
    const app = new MagicalApp();
    app.start();
};
