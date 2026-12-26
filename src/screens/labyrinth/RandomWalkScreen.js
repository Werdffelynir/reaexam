import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {LayerManager} from "rea/managers/LayerManager.js";
import {EventMouseType} from "rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#RandomWalkScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table
    div
      span.button[style=width: 100px;][@on_back]: back
      h3.inline[style=padding:10px;]: {{state.title}}
    div.right[style=width:40%;]
      span.button[style=width: 100px;][@on_regen]: (R)egen
  div[-id=canvases]
`;


export class RandomWalkScreen extends ReaScreen {
    title = "Random Walk"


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
                on_regen: (event, target) => {
                    this.drawMaze()
                },
            },
        });

    }


    destroy() {
        console.log(this.id, ":destroy")
    }


    render() {
        document.title = this.title

        this.layers = this.createLayers()
        this.drawMaze()


        // this.createRender()
        // this.rendererRender()
    }


    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)
        if (event.code === "KeyR") this.drawMaze()

    }


    eventMouse(event, detail) {
        if (event.type === EventMouseType.Mousemove) return;
    }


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


    createLayers () {
        const layers = new LayerManager(this.rea)

        layers.configured({
            parent: this.elements.canvases,
            width: window.innerWidth,
            height: window.innerHeight,
        })
        layers.attach()
        return layers
    }

    drawMaze () {
        const layers = this.layers

        const layUI = layers.get('ui')
        const layGame = layers.get('game')
        const gfx = layGame.gfx
        const draw = (cb) => { cb(layGame.ctx, layGame.gfx) }

        const drunkWalk = (w, h, steps = 500) => {
            // const map = Array.from({length:h}, () => Array(w).fill(1));
            const map = new Array(h);
            for (let y = 0; y < h; y++) {
                map[y] = new Uint8Array(w).fill(1); // new Array(w).fill(1)
            }

            let x = Math.floor(w/2);
            let y = Math.floor(h/2);

            for (let i=0; i<steps; i++) {
                map[y][x] = 0;

                const dir = Math.floor(Math.random()*4);
                if (dir === 0 && x>1) x--;
                if (dir === 1 && x<w-1) x++;
                if (dir === 2 && y>1) y--;
                if (dir === 3 && y<h-1) y++;
            }

            return map;
        }

        const maze = drunkWalk(80, 80)
        const size = 10

        gfx.clear()
        for (let y = 0; y < maze.length; y++) {
            const yCells = maze[y];
            for (let x = 0; x < yCells.length; x++) {
                const cell = yCells[x];

                let color = 'red'
                if (cell) color = 'black'
                gfx.rect(x * size, y * size, size, size, color)
            }
        }

        return layers
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle()

        this.control = createCameraControl(renderer, scene, camera)
        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;

        this.lights = addLights (scene)
        this.lights.helpersOff()

        this.createObjects(scene)

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }


    createObjects (scene) {
        scene.add(createBox({size: 2}))
        scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))
    }


}


function createPlane( {step = 1, color = 0xff00ff, fragments = 1} = {} ){
    let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
    let mat = new THREE.MeshBasicMaterial({color: color});
    let mesh = new THREE.Mesh(geo, mat);
    return mesh;
}


function createBox( {size = 1, position = new THREE.Vector3(), color = 0xffffff} = {}){
    let geo = new THREE.BoxGeometry(size, size, size)
    let mat =  new THREE.MeshBasicMaterial({color: color});
    mat.color.set(color);
    mat.color.setHex(color, THREE.SRGBColorSpace)
    mat.needsUpdate = true;

    let mesh = new THREE.Mesh(geo, mat);
    mesh.position.add(position)
    // mesh.material.color.set(0xff0000);
    return mesh;
}

