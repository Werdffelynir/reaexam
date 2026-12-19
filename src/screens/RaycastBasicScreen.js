import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import { TransformControls } from 'three/addons/controls/TransformControls.js';

import {createCameraControl, addLights, createRenderBundle, createCrate} from "src/utils/basic.js";
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "../../rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#RaycastBasicScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table.absolute
    span.button[style=width: 100px;][@on_back]: back
    h3[style=padding:10px;]: {{state.title}}
  div[-id=canvases]
`;


export class RaycastBasicScreen extends ReaScreen {
    title = "Raycast Basic"


    async install() {
        this.eventBus.subscribe("IndexScreen:Created", () => {
            const indexScreen = this.rea.screens.get("IndexScreen")
            indexScreen.addButton(this.title, (change) => {

                change(this.id)
            })
        })
    }


    async setup() {
        this.children = new Map()

        super.create({
            template: HTML,
            css: CSS,
            state: {
                title: this.title,
                on_back: (event, target) => {
                    this.rea.screens.change("IndexScreen")
                },
            },
        });

    }


    destroy() {
        console.log(this.id, ":destroy")

        this.renderer?.dispose()
        this.camera?.dispose()
        this.scene?.dispose()
    }


    render() {
        document.title = this.title

        this.createRender()
        this.createObjects()

        this.rendererRender()
    }

    _tweens = new Map()
    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }

        if (this.renderer && this.scene && this.camera) {

            if (this?.control && this.control?.enabled) {
                this.control.update(delta)
            }

            this.rendererRender()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle({
            grid: true,
        })

        this.control = createCameraControl(renderer, scene, camera)
        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }



    createObjects () {

        const camera = this.camera
        const scene = this.scene
        const renderer = this.renderer

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        })

        const size = 1
        const counts = 10
        const gaps = 0.1
        let cX =  -(counts - 1) * 0.5 * size + gaps; // -counts * 0.5 * (gaps + size);
        const interactObjects = []
        Ut.each(counts, (i) => {
            const crate = createCrate({size})
            crate.position.set(cX, 0, 0)
            crate.name = "Crate_"+i
            scene.add(crate)
            interactObjects.push(crate)

            cX += crate.geometry.parameters.width + gaps // size + gaps
        })

        const g = new THREE.Group()
        const b1 = createCrate({size:0.5})
        const b2 = createCrate({size:0.5})
        const b3 = createCrate({size:0.5})
        b1.position.set(1,0,0)
        b2.position.set(-1,0,0)
        b3.position.set(0,0,1)
        g.add(b1)
        g.add(b2)
        g.add(b3)
        g.position.set(0,0,-3)
        g.name = "CratesGroup"
        scene.add(g)
        interactObjects.push(g)


        this.mouseRay = new MouseRaycaster({camera, renderer})
        this.mouseRay.setStack(interactObjects)


        this.selectionBox = new THREE.BoxHelper(undefined, 0xffff00);
        this.selectionBox.visible = false;
        scene.add(this.selectionBox);

        this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
        scene.add(this.gizmo.getHelper()); // Three.js (r166+) use getHelper()


        this.gizmo.addEventListener('change', () => {
            if (this.selectionBox.visible && this.gizmo.object) {
                this.selectionBox.update();
            }
            this.rendererRender();
        });
        this.gizmo.addEventListener('dragging-changed', (e) => {
            this.control.enabled = !e.value;
        });


        const minPos = new THREE.Vector3(-5, 0, -5);
        const maxPos = new THREE.Vector3(5, 10, 5);
        this.gizmo.addEventListener('objectChange', (e) => {
            e.target.object.position.clamp(minPos, maxPos);
        });

    }



    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {
        if (event.type === EventMouseType.Mousemove) return;
        if (event.type === EventMouseType.Contextmenu) {
            const { changed, target, prev } = this.mouseRay.cast(event);
            if (changed) {
                console.log(target, prev)
                if (target) {
                    this.gizmo.attach(target);
                    this.selectionBox.setFromObject(target);
                    this.selectionBox.visible = true;
                } else {
                    this.gizmo.detach();
                    this.selectionBox.visible = false;
                }
                this.rendererRender();
            }
        }
        if (event.type === EventMouseType.Dblclick && this.gizmo.object) {
            const worldPos = this.gizmo.object.getWorldPosition(new THREE.Vector3());
            const offset = new THREE.Vector3().subVectors(worldPos, this.control.target);
            this.camera.position.add(offset);
            this.control.target.copy(worldPos);
            this.control.update();
        }
    }


    // {event, detail, pressed}
    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") {
            // this.arr.setDirection(new THREE.Vector3(3,1.5,0))
        }

    }
}



/**
 * ```
 * clickRaycaster = new MouseRaycaster({camera, renderer})
 * clickRaycaster.setStack(arr)
 * clickRaycaster.cast (event)
 * ```
 */
class MouseRaycaster {
    constructor({ camera, renderer }) {
        this.camera = camera;
        this.renderer = renderer;
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.stack = [];
        this.target = null;
    }

    setStack(arr) {
        this.stack = arr;
    }

    cast(event) {
        const { renderer, camera, raycaster, pointer } = this;
        const rect = renderer.domElement.getBoundingClientRect();

        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);

        const intersects = raycaster.intersectObjects(this.stack, true);

        let hit = intersects.length > 0 ? intersects[0].object : null;

        while (hit && !this.stack.includes(hit)) {
            hit = hit.parent;
        }

        if (this.target === hit) {
            return { changed: false, target: this.target, prev: this.target };
        }

        const prev = this.target;
        this.target = hit;

        return { changed: true, target: this.target, prev };
    }
}

// scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))
// this.arr = new THREE.ArrowHelper(
//     new THREE.Vector3(0, 0, -1),
//     new THREE.Vector3(0,0.5,0), // mesh.position.clone().add(new THREE.Vector3(0,0.5,0)),
//     5,
//     new THREE.Color('#c733dd'),
//     0.1,
//     0.1
// )
// scene.add(this.arr)
