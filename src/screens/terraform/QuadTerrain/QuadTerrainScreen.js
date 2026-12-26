import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";
import {EventMouseType} from "rea/managers/MouseManager.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle, createCharacterControl} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {QuadTerrainGenerator} from "./QuadTerrainGenerator.js";
import {GUI} from "lil-gui";
import {SPControl} from "../../../modules/SPControl.js";


const CSS = `
@layer page {
    @scope(#QuadTerrainScreen) {
        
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


export class QuadTerrainScreen extends ReaScreen {
    title = "QuadTerrain"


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
        // if (event.code === "KeyC") console.log(this)

        if (event.code === "KeyV") {
            this.terrain.update(this.camera);
        }
        if (event.code === "KeyB") {
            if (this.terrain.container.parent !== this.scene) {
                this.generateTerrain()
            }
        }
        if (event.code === "KeyC") {
            this.terrain.container.removeFromParent()
        }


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

        this.gui.destroy()
    }


    render() {
        document.title = this.title

        this.createRender()
        this.createObjects()

        this.gui = new GUI();
        this.gui.add( this._gui, 'reMeshTerran' );
        this.gui.add( this._gui, 'chunkSize', 10, 100, 5 );
        this.gui.add( this._gui, 'segments', 5, 96, 1 );
        this.gui.add( this._gui, 'gridRadius', 1, 20, 1 );
        this.gui.add( this._gui, 'frequency', 0.1, 4, 0.1 );
        this.gui.add( this._gui, 'amplitude', 0.01, 10, 0.01 );
        this.gui.add( this._gui, 'octaves', 1, 20, 1 );
        this.gui.add( this._gui, 'lowThresholds', -5, 0, 0.1 );
        this.gui.add( this._gui, 'highThresholds', 0, 5, 0.1 );
        this.gui.add( this._gui, 'textureRepeat', 1, 20, 1 );
        this.gui.add( this._gui, 'showWireframe' );
        this.gui.add( this._gui, 'wireframeColor' );

        this.rendererRender()
        window.csc = this
    }

    _gui = {

        chunkSize: 20,
        segments: 25,
        gridRadius: 4,
        frequency: 2,
        amplitude: 3,
        octaves: 3,
        lowThresholds: -0.5,
        highThresholds: 2.5,
        textureRepeat: 4,
        showWireframe: false,
        wireframeColor: "#00ffcc",
        reMeshTerran: () => {

            this.terrain.config.chunkSize = this._gui.chunkSize
            this.terrain.config.segments = this._gui.segments
            this.terrain.config.gridRadius = this._gui.gridRadius
            this.terrain.config.frequency = this._gui.frequency
            this.terrain.config.amplitude = this._gui.amplitude
            this.terrain.config.octaves = this._gui.octaves
            this.terrain.config.heightThresholds = { low: this._gui.lowThresholds, high: this._gui.highThresholds }
            this.terrain.config.textureRepeat = this._gui.textureRepeat
            this.terrain.config.showWireframe = this._gui.showWireframe
            this.terrain.config.wireframeColor = this._gui.wireframeColor

            console.log(this.terrain.config)

            this.generateTerrain()

            this.rendererRender()
        }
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
            grid: false
        })

        this.control = createCameraControl(renderer, scene, camera)
        // this.control = createCharacterControl(this.rea, renderer, scene, camera)
        // this.control = new SPControl({
        //     renderer: renderer,
        //     scene: scene,
        //     camera: camera,
        //     inputs: this.rea.keyInput.keys,
        //     moveSpeed: 1.5,
        //     turnSpeed: 3,
        //     enabledMouse: true,
        //     pointerLock: true,
        //     soundMaster: this.rea.soundMaster,
        //     bodySize: new THREE.Vector3(0.3, 1.8, 0.2),
        //     cameraPosition: new THREE.Vector3(0.3, 0.6, 0.4),
        //     cameraAttach: true,
        // })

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
        const useShadow = true

        camera.position.set(0,1,5)

        if (useShadow) {
            renderer.shadowMap.enabled = true; // ГОЛОВНИЙ РУБИЛЬНИК ТІНЕЙ
            renderer.shadowMap.type = THREE.PCFShadowMap; // BasicShadowMap (жорсткі), PCFShadowMap (м'які), VSMShadowMap (розмиті)
            renderer.toneMapping = THREE.ACESFilmicToneMapping; // Коректна передача яскравості світла
            renderer.toneMappingExposure = 1.0;
        }


        this.lights = addLights(scene, {
            helpers: true,
            hemi: true,
            direct: true,
            shadow: useShadow,
        })

        // const ground = createPlane({
        //     step: 10,
        //     fragments: 12,
        //     shadows: useShadow,
        // })
        // ground.rotateX(-PIH)
        // scene.add(ground)

        // console.log("this.lights.direct", this.lights)

        scene.add(createBox({size: 2, shadow: true}))
        scene.add(createBox({size: 2, shadow: true,
            position: new THREE.Vector3(2, 1.5, -1), color: 0x2288ee}))
        scene.add(createBox({size: 2, shadow: true,
            position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))

        const loader = new THREE.TextureLoader();
        const textures = [
            loader.load('/src/assets/images/retro/SAND_1A.PNG'),  // R - низини
            loader.load('/src/assets/images/retro/GRASS_1A.PNG'), // G - середня висота
            loader.load('/src/assets/images/retro/DIRT_1A.PNG')   // B - вершини
        ];

        this.terrain = new QuadTerrainGenerator({
            chunkSize: 20,
            segments: 25,
            gridRadius: 2,
            frequency: 2,
            amplitude: 3.5,
            heightThresholds: { low: -0.6, high: 1.4 },
            textures,
            textureRepeat: 4,
            showWireframe: false,
            wireframeColor: 0x00ffff
        });


        // this.terrainUpdate = (delta) => {
        //     this.terrain.update(camera);
        //
        //     const minGroundY = this.terrain.getHeightAt(camera.position.x, camera.position.z) + 1.5;
        //     if (camera.position.y < minGroundY) {
        //         camera.position.y = minGroundY;
        //     }
        // }

        this.generateTerrain()

        const groundY = this.terrain.flattenArea(10, -15, 4.5, 5);

        const cube = new THREE.Mesh(
            new THREE.BoxGeometry(6, 4, 6),
            new THREE.MeshStandardMaterial({ color: 0xffaa00 })
        );
        cube.position.set(10, groundY + 2, -15);
        scene.add(cube);

    }

    generateTerrain() {
        const camera = this.camera;
        const scene = this.scene;
        const terrain = this.terrain;


        const terranOld = this.scene.getObjectByName("terran")
        if (terranOld) terranOld.removeFromParent()

        terrain.container.name = "terran"

        scene.add(terrain.container);
        terrain.update(camera);


        // let minGroundY = terrain.getHeightAt(0,0)
        console.log(terrain.container, terrain)
        // scene.add(terrain.container);

        // terrain.update(camera.position);

        // const terraGroup = this.terrain.getHeightAt(0,0)
        //
        // terraGroup.traverse(obj3d => {
        //     if (obj3d.isMesh) {
        //         obj3d.receiveShadow = true
        //     }
        // })
        // terraGroup.name = "terran"
        //
        // this.scene.add(terraGroup);
    }

}




function createPlane( {step = 1, color = 0x238612, fragments = 1, shadow} = {} ){
    let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
    let mat = new THREE.MeshStandardMaterial({color: color});
    let mesh = new THREE.Mesh(geo, mat);

    if (shadow) {
        mesh.receiveShadow = true;
    }

    return mesh;
}

// createBox( {size: 2, position: new THREE.Vector3(5, 0, 0), color: 0xff0000} )
function createBox( {size = 1, position = new THREE.Vector3(), color = 0xffffff, shadow} = {}){
    let geo = new THREE.BoxGeometry(size, size, size)
    let mat =  new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.9
    });
    mat.color.set(color);
    mat.color.setHex(color, THREE.SRGBColorSpace)
    mat.needsUpdate = true;

    let mesh = new THREE.Mesh(geo, mat);
    mesh.position.add(position)

    if (shadow) {
        mesh.receiveShadow = true;
        mesh.castShadow = true;
    }

    // mesh.material.color.set(0xff0000);
    return mesh;
}

