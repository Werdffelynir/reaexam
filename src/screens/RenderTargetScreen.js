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
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "../../rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#RenderTargetScreen) {
        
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


export class RenderTargetScreen extends ReaScreen {
    title = "RenderTarget"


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

            this.updateControl?.(delta)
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

        // scene.add(createBox({size: 2}))
        // scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))

        const rtWidth = 512;
        const rtHeight = 512;
        const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight);
        const rtFov = 75;
        const rtAspect = rtWidth / rtHeight;
        const rtNear = 0.1;
        const rtFar = 5;
        const rtCamera = new THREE.PerspectiveCamera(rtFov, rtAspect, rtNear, rtFar);
        rtCamera.position.z = 2;
        rtCamera.lookAt(new THREE.Vector3(0, 0, 0))

        const rtScene = new THREE.Scene();
        rtScene.background = new THREE.Color('red');

        rtScene.add(createBox({size: 0.5, position: new THREE.Vector3(-1, 0.25, -1), color: 0xffdd00}))
        rtScene.add(createBox({size: 0.5, position: new THREE.Vector3(0, 0.25, -1), color: 0xffdd00}))
        // rtScene.add(scene)

        const boxWidth = 2;
        const boxHeight = 2;
        const boxDepth = 3.2;
        const geometry = new THREE.BoxGeometry(boxWidth, boxHeight, boxDepth);
        const material = new THREE.MeshBasicMaterial({
            map: renderTarget.texture, //# MeshPhongMaterial,
            color: 0xffffff,
        });
        material.needsUpdate = true;
        const cube = new THREE.Mesh(geometry, material);
        cube.position.add(new THREE.Vector3(0, 0, 3))
        scene.add(cube);


        this.rtScene = rtScene
        this.rtCamera = rtCamera
        this.rtRendered = () => {
            this.renderer.setRenderTarget(renderTarget);
            this.renderer.render(rtScene, rtCamera);
            this.renderer.setRenderTarget(null);

        }
        this.rtRendered()


        this.updateControl = (delta) => {
            if (this.rea.keyInput.keys.left) {
                rtScene.position.x += delta * 5;
                this.rtRendered()
            }
            if (this.rea.keyInput.keys.right) {
                rtScene.position.x -= delta * 5;
                this.rtRendered()
            }
            if (this.rea.keyInput.keys.forward) {
                rtScene.position.z += delta * 5;
                this.rtRendered()
            }
            if (this.rea.keyInput.keys.backward) {
                rtScene.position.z -= delta * 5;
                this.rtRendered()
            }
        }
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

