import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture, Ut3D} from "rea/web3d/Ut3D.js";
import {EventMouseType} from "rea/managers/MouseManager.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {
    createCameraControl,
    addLights,
    createRenderBundle,
    createCharacterControl,
    createGroundTexture, canvasTexture
} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {Temporary} from "rea/tools/Temporary.js";
import {SPControl} from "../modules/SPControl.js";


const CSS = `
@layer page {
    @scope(#DirectionCompassScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table.absolute
    span.button[style=width: 100px;][@on_back]: back
    h3[style=padding:10px;]: {{state.title}}
  div.top.right.absolute[-id=comapass]
  div[-id=canvases]
`;


export class DirectionCompassScreen extends ReaScreen {
    title = "Direction Compass"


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
                firstPerson: true,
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
        this.createCompass()

        // this.camera.position.z = 70
        // this.camera.position.y = 30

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

            this.compassUpdate?.()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle()

        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;

        // Controls
        // this.control = createCameraControl(renderer, scene, camera)
        this.setGameController(renderer, scene, camera)

        this.lights = addLights (scene, {
            hamel: false,
            direct: false,
        })

        this.lights.helpersOff()

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }


    createObjects () {
        const scene = this.scene;

        const groundSize = 100
        const buildingCount = 10
        const maxAttempts = 100

        const ground = createPlane({
            size: groundSize,
            map: createGroundTexture(),
        })
        ground.rotateX(-1.57079)
        scene.add(ground)

        const buildBox3 = []
        const cubeOrigin = createBuild()
        const random = (min, max = min, int) => {
            let n = min + Math.random() * (max - min)
            return int ? Math.round(n) : n
        }

        const occupiedCells = new Set();
        let count = 0;
        let attempts = 0;

        while (count < buildingCount && attempts++ < maxAttempts) {
            const x = random(1, 10, true);
            const y = random(1, 10, true);
            const key = `${x}x${y}`;

            if (occupiedCells.has(key)) continue;
            occupiedCells.add(key);

            const cube = cubeOrigin.clone();
            cube.position.set(x * 10 - (groundSize/2), 2.5, y * 10 - (groundSize/2));
            cube.rotateY((random(1, 4, true) * Math.PI) / 2);

            const box3 = new THREE.Box3().setFromObject(cube);
            if (buildBox3.some(b => box3.intersectsBox(b))) continue;

            buildBox3.push(box3);
            scene.add(cube);
            count++;
        }
    }


    createCompass () {
        const WORLD_NORTH = new THREE.Vector3(0, 0, -1);
        const WORLD_EAST  = new THREE.Vector3(1, 0, 0);
        const compScene = new THREE.Scene();
        const compCamera =  new THREE.OrthographicCamera( -1, 1, 1, -1, 0.1, 100 );
        const compRenderer = new THREE.WebGLRenderer({antialias: false});
        compCamera.position.set(0, 0, 1)
        compRenderer.setSize(200, 200);
        compRenderer.setClearColor(0x505050);

        this.elements["comapass"].appendChild( compRenderer.domElement );

        const tx = canvasTexture( /** @param {CanvasRenderingContext2D} ctx*/ (ctx)=>{
            ctx.fillStyle = '#ffffff'
            ctx.font = `bold 16px Play, sans-serif`;
            ctx.textBaseline = "middle"
            ctx.textAlign = "center"
            ctx.fillText("N", 100, 20)
            ctx.fillText("S", 100, 180)
            ctx.fillText("E", 180, 100)
            ctx.fillText("W", 20, 100)
        }, 200, 200)

        const geo = new THREE.CircleGeometry(1, 24)
        const mat = new THREE.MeshStandardMaterial({color: 0xffffff, map: tx});
        tx.needsUpdate = true
        const mesh = new THREE.Mesh(geo, mat)

        mesh.position.set(0, 0, 0)

        compScene.add( new THREE.HemisphereLight('#f1e9fc', '#000000', 2) );
        compScene.add( mesh );
        compRenderer.render(compScene, compCamera);

        const forward = new THREE.Vector3(0, 0, -1)

        this.compassUpdate = (delta = 0.016) => {
            if (this.control?.player) {
                forward.set(0, 0, -1)
                forward.applyQuaternion(this.control.player.quaternion).normalize();

                let ang = WORLD_NORTH.angleTo(forward)

                if (forward.cross(WORLD_NORTH).y < 0) ang *= -1

                mesh.rotation.z = ang
            }

            compRenderer.render(compScene, compCamera);

        }

    }


    setGameController () {
        const camera = this.camera
        const scene = this.scene
        const renderer = this.renderer

        if (this.control)
            this.control.dispose()

        if (!this.getState("firstPerson")) {
            camera.position.set(0, 5, 15)
            this.control = new OrbitControls(camera, renderer.domElement);

            this.control.addEventListener('change', (e) => {
                renderer.render(scene, camera);
            })
            this.control.target.set(0,0,0)
            this.control.update();

        } else {
            // this.control = createCharacterControl(this.rea, renderer, scene, camera)
            this.control = new SPControl({
                renderer: renderer,
                scene: scene,
                camera: camera,
                inputs: this.rea.keyInput.keys,
                moveSpeed: 1.5,
                turnSpeed: 3,
                enabledMouse: true,
                pointerLock: true,
                soundMaster: this.rea.soundMaster,
                bodySize: new THREE.Vector3(0.3, 1.8, 0.2),
                cameraAttach: false,
                cameraPosition: new THREE.Vector3(0.3, 20.6, 30.4),
                // cameraPosition: new THREE.Vector3(0.3, 0.6, 0.4),
            })
        }

        return this.control
    }

}






function map10x10() {
    return Array.from({ length: 10 }, (_, y) => {
        return Array.from({ length: 10 }, (_, x)  =>  new THREE.Vector2(x, y))
    });
}

function createPlane( {size = 1, color = "#43881c", map, fragments = 1} = {} ){
    let geo = new THREE.PlaneGeometry(size, size, fragments, fragments)
    let mat = new THREE.MeshStandardMaterial({color: color, map});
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


function wallTexture(type = "wall") {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // create wall bricks pattern
    const fillBricks = () => {
        const p = document.createElement('canvas')
        p.width = p.height = 32
        const pctx = p.getContext('2d')
        pctx.fillStyle = '#222'
        pctx.fillRect(0,0,32,32)
        pctx.fillStyle = '#333'
        pctx.fillRect(0,2,20,12)
        pctx.fillRect(24,2,8,12)
        pctx.fillRect(0,18,6,12)
        pctx.fillRect(12,18,20,12)
        const pattern = ctx.createPattern(p, 'repeat')
        ctx.fillStyle = pattern
        ctx.fillRect(0,0,canvas.width,canvas.height)
    }

    const fillRoof = () => {
        const p = document.createElement('canvas')
        p.width = p.height = 32
        const pctx = p.getContext('2d')
        pctx.fillStyle = '#555'
        pctx.fillRect(0,0,32,32)

        pctx.fillStyle = '#444'
        pctx.fillRect(10, 0, 6, 32)
        const pattern = ctx.createPattern(p, 'repeat')
        ctx.fillStyle = pattern
        ctx.fillRect(0,0,canvas.width,canvas.height)
    }

    const drawDoor = () => {
        ctx.fillStyle = '#707070'
        ctx.fillRect(206, 212, 100, 300)
        ctx.fillStyle = '#afafaf'
        ctx.arc(230, 352, 6, Math.PI * 2, 0)
        ctx.fill()
    }

    switch (type) {
        case "roof":
            fillRoof()
            break;
        case "wall":
            fillBricks()
            break;
        case "door":
            fillBricks()
            drawDoor()
            break;
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    const textureMaterial = new THREE.MeshBasicMaterial({ map: texture });
    return textureMaterial
}



function createBuild(){
    const cache = Temporary.get ('build_texture')

    if (cache) {
        const loader = new THREE.ObjectLoader();
        const _cube = loader.parse(cache)
        _cube.material.forEach(m => m.needsUpdate = true)

        return _cube;
    }

    const materials = [
        wallTexture('wall'), // Right
        wallTexture('wall'), // Left
        wallTexture('roof'), // Top
        wallTexture('none'), // Bottom
        wallTexture('door'), // Front (Your canvas texture here)
        wallTexture('wall')  // Back
    ];

    const geometry = new THREE.BoxGeometry(10, 5, 10);
    const cube = new THREE.Mesh(geometry, materials);
    cube.name = "build"

    Temporary.set ('build_texture', cube.toJSON())

    // mat.color.set(color);
    // mat.color.setHex(color, THREE.SRGBColorSpace)
    // mat.needsUpdate = true;
    // mesh.material.color.set(0xff0000);
    return cube;
}
