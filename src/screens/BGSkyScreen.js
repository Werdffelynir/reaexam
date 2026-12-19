import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle, canvasTexture} from "src/utils/basic.js";
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "../../rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#BGSkyScreen) {
        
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


export class BGSkyScreen extends ReaScreen {
    title = "BG Sky"


    async install() {
        this.eventBus.subscribe("IndexScreen:Created", () => {
            const indexScreen = this.rea.screens.get("IndexScreen")
            indexScreen.addButton(this.title, (change) => {

                change(this.id)
            })
        })
    }


    // {event, detail, pressed}
    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)

    }


    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {
        if (event.type === EventMouseType.Mousemove) return;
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

        scene.add(createBox({size: 2}))
        scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))




        const canvasBgTx = canvasTexture(( /**@type {CanvasRenderingContext2D|null} */ ctx) => {

            const gradient = ctx.createLinearGradient(ctx.canvas.width/2, 0, ctx.canvas.width/2, ctx.canvas.height);

            gradient.addColorStop(0, '#d3cce7');
            gradient.addColorStop(0.5, 'rgb(103, 107, 170)');
            gradient.addColorStop(0.55, '#45487b');
            gradient.addColorStop(0.6, '#21343f');
            gradient.addColorStop(1, '#0d1113');

            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);


            const sun = ctx.createRadialGradient(300, 300, 60, 300, 300, 25);

            sun.addColorStop(0, 'rgba(255, 255, 255, 0)');
            sun.addColorStop(1, 'rgba(255, 255, 255, 0.85)');

            ctx.fillStyle = sun;
            ctx.fillRect(200, 200, 400, 400);

        }, 2048, 1024)

        canvasBgTx.mapping = THREE.EquirectangularReflectionMapping;

        scene.background = canvasBgTx


        // Already alternative three js addon "Sky"
        //
        // import { Sky } from 'three/addons/objects/Sky.js';
        //
        // const sky = new Sky();
        // sky.scale.setScalar(10000);
        // scene.add(sky);
        //
        // sky.material.uniforms.sunPosition.value.set(1000, 100, 1000);
        // sky.material.uniforms.turbidity.mieCoefficient = 0.005
        // sky.material.uniforms.turbidity.mieDirectionalG = 0.8
        // sky.material.uniforms.turbidity.rayleigh = 5
        // sky.material.uniforms.turbidity.value = 2


    }

}




function createPlane( {step = 1, color = 0xff00ff, fragments = 1} = {} ){
    let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
    let mat = new THREE.MeshBasicMaterial({color: color});
    let mesh = new THREE.Mesh(geo, mat);
    return mesh;
}

// createBox( {size: 2, position: new THREE.Vector3(5, 0, 0), color: 0xff0000} )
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

