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
import {TextSprite3D} from "/src/core/web3d/TextSprite3D.js";
import {EventMouseType} from "../../rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#TextSpriteScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table
    span.button[style=width: 100px;][@on_back]: back
    h3[style=padding:10px;]: {{state.title}}
  div[-id=canvases]
`;


export class TextSpriteScreen extends ReaScreen {
    title = "TextSprite3D"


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
    }


    render() {
        document.title = this.title

        this.createRender()
        this.createObjects()
        this.rendererRender()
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

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }

    createObjects () {
        const scene = this.scene;


        let box_id = 0
        function createBox( size = 1, color = 0xffffff){
            let geo = new THREE.BoxGeometry(size, size, size)
            let mat =  new THREE.MeshStandardMaterial({color: color});
            let mesh = new THREE.Mesh(geo, mat);

            const title = new TextSprite3D({text: `Box ${box_id}`,})

            title.sprite.position.set(0, 3, 0)
            mesh.add(title.sprite)

            box_id ++;
            mesh.userData.width = geo.parameters.width
            mesh.userData.widthHalf = geo.parameters.width/2
            mesh.userData.height = geo.parameters.height
            mesh.userData.heightHalf = geo.parameters.height/2
            return mesh;
        }


        ;[ createBox(2) , createBox(3) , createBox(1) ].forEach((b,i) => {
            b.position.set(i * 4 - 4, b.userData.heightHalf, 0)
            scene.add(b)
        })



        const labelStart = new TextSprite3D({
            text: "Wellcome my friend!",
            width: 600,
        })

        labelStart.sprite.position.set(0, 5, -2)
        scene.add(labelStart.sprite)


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

