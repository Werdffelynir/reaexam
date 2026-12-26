import * as THREE from 'three';
import { PlayerController, createEventBus, createFlashlight } from './PlayerController.js';

const eventBus = createEventBus();

eventBus.on('player:state', ({ state, previous }) => {
    console.log(`Player state: ${previous} -> ${state}`);
});

// 1. З моделлю (модель завантажується зовні, контролер її не тягне жорстко всередині)
const controller = new PlayerController({
    scene,
    renderer,
    camera,
    eventBus,
    modelData: loadedGltf.character, // можна не передавати зовсім
    moveSpeed: 1.5,
    turnSpeed: 1.2,
    camera: {
        offset: new THREE.Vector3(0.0, 0.7, -0.3),
        positionSmooth: 10,
        rotationSmooth: 18,
    },
});

// У головному циклі:
// controller.update(dt);
