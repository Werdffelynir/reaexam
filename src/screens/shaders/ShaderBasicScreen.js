import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle, createCrate} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {EventMouseType} from "rea/managers/MouseManager.js";



const CSS = `
@layer page {
    @scope(#ShaderBasicScreen) {
        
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


export class ShaderBasicScreen extends ReaScreen {
    title = "ShaderBasic"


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

            this.updateMaterial?.(delta)
            this.rendererRender()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle({
            grid: false,
            shadow: true,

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
            direct: true,
            shadow: true,
        })

        const box1  = createCrate( {size: 2, position: new THREE.Vector3(5, 0, 0), color: 0xff0000, shadow: true} )

        scene.add(box1);
    }

}





//         const grassMaterial = new THREE.MeshStandardMaterial({
//             color: 0xea8de0,
//             roughness: 0.7,
//             vertexColors: true, // Підтримка кольорів вершин залишається активною!
//             map: texture,
//         });
//
// // Врізаємось у компіляцію стандартного шейдера Three.js
//         grassMaterial.onBeforeCompile = (shader) => {
//             // 1. Прив'язуємо наші уніформи до шейдера
//             shader.uniforms.uTime = customUniforms.uTime;
//             shader.uniforms.uWindStrength = customUniforms.uWindStrength;
//
//             // 2. Оголошуємо змінні та атрибути на початку Vertex Shader
//             shader.vertexShader = shader.vertexShader.replace(
//                 '#include <common>',
//                 `
//                 #include <common>
//                 uniform float uTime;
//                 uniform float uWindStrength;
//                 attribute float aRandom; // Наш кастомний атрибут із BufferGeometry!
//                 `
//             );
//
//             // 3. Змінюємо позицію вершини (transformed — це локальні координати x, y, z вершини)
//             // Трюк: множимо на transformed.y, щоб коріння трави (y = 0) стояло на місці, а верхівки гойдалися!
//             shader.vertexShader = shader.vertexShader.replace(
//                 '#include <begin_vertex>',
//                 `
//                 #include <begin_vertex>
//                 float wave = sin(uTime * 3.0 + transformed.x * 0.5 + aRandom * 6.28);
//                 transformed.x += wave * uWindStrength * transformed.y;
//                 transformed.z += cos(uTime * 2.5 + transformed.z * 0.5) * uWindStrength * 0.5 * transformed.y;
//                 `
//             );
//         };
//
//         customUniforms.uTime.value = 0.016
//
//         const geometry = new THREE.PlaneGeometry(100,100, 64, 64)
//         const mesh = new THREE.Mesh(geometry, grassMaterial);
//         scene.add(mesh)
// scene.add(createBox({size: 2, position: new THREE.Vector3(3, 1, 0), material: grassMaterial }))
// scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))

