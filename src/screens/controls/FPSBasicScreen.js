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

import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";


const CSS = `
@layer page {
    @scope(#FPSBasicScreen) {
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


export class FPSBasicScreen extends ReaScreen {
    title = "FPSBasic"

    async install() {
        this.eventBus.subscribe("IndexScreen:Created", () => {
            const indexScreen = this.rea.screens.get("IndexScreen")
            indexScreen.addButton(this.title, (change) => {

                change(this.id)
            })
        })
    }

    async setup() {
        this._tweens = new Map()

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

        if (this.renderer) {
            this.renderer.dispose()
        }

        //
        // START
        //
        this.createRender()
    }

    eventKeyboard(event, detail, pressed) {
        // console.log("key", {event, detail})
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)

    }

    eventMouse(event, detail) {
        // console.log("eventMouse:", this.mouseInput, {event, detail})
        if (event.type === EventMouseType.Mousemove) return;
    }

    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }
        if (this.renderer && this.scene && this.camera) {
            this.scene.rotation.y += 0.0025;

            if (this?.controls && this.controls?.enabled) {
                this.controls.update(delta)
            }

            this.updateMovement(delta)
            this.rendererRender()
        }
    }
    createRender () {
        let scene = new THREE.Scene();
        let camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 1, 50);

        camera.position.set(0, 8, 13);
        camera.lookAt(0, 0, 0);

        let renderer = new THREE.WebGLRenderer({antialias: false});
        renderer.setSize(innerWidth, innerHeight);
        renderer.setClearColor(0x404040);

        this.scene = scene
        this.camera = camera
        this.renderer = renderer


        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.createEnvironment()
        this.createPlayerMovement()

        //
        this.controls = new OrbitControls(camera, renderer.domElement);
        this.controls.addEventListener('change', (e) => {

            if (!this.rea.loop.isPlayed)
                this.rendererRender()
        })

        this.rendererRender()
    }


    createEnvironment () {
        this.scene.add(new THREE.GridHelper(10))

        const lightHem = new THREE.HemisphereLight('#f1e9fc', '#000000', 0.8)
        lightHem.position.set(0,5,0)
        this.scene.add(lightHem)
    }


    createPlayerMovement () {
        const scene = this.scene
        const keyboard = this.rea.keyInput
        const KEYS = this.rea.keyInput.keys

        // PLAYER
        const player = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(0.25, 2, 0.15),
            new THREE.MeshBasicMaterial({color: new THREE.Color('#bbc37c')})
        )
        body.name = 'body'
        body.position.y = 1

        const arr = new THREE.ArrowHelper(
            new THREE.Vector3(0, 0, -1),
            body.position.clone().add(new THREE.Vector3(0,0.5,0)),
            5,
            new THREE.Color('#c733dd'),
            0.1,
            0.1
        )

        player.add(body)
        player.add(arr)

        scene.add(player)


        const _forward = new THREE.Vector3()
        const getForward = (target) => {
            _forward.set(0,0,-1)
            return _forward.applyQuaternion(target.quaternion).normalize()
        }


        const getDirection = (fromVec3, toVec3) => toVec3.position.clone().sub(fromVec3.position).normalize()


        const getDirectionLengthSq = (fromVec3, toVec3) => {
            const dir = toVec3.position.clone().sub(fromVec3.position)
            return {
                lengthSq: dir.lengthSq(),
                direction: dir.normalize(),
            }
        }


        const getDistanceSq = (fromVec3, toVec3) => fromVec3.position.distanceToSquared(toVec3.position)


        const moveDirection = new THREE.Vector3(0, 0, -1)


        const getPlayerDirection = () => {
            moveDirection.set(0, 0, -1)
            moveDirection.applyQuaternion(player.quaternion).normalize()
            moveDirection.y = 0
            return moveDirection
        }

        const limitDistanceSq = 10 * 10
        const limitRotateSq = Math.PI / 4
        const moveSpeed = 1.55
        const turnSpeed = 0.75


        this.updateMovement = dt => {
            if (
                !KEYS.f &&
                !KEYS.r &&
                !KEYS.forward &&
                !KEYS.backward &&
                !KEYS.right &&
                !KEYS.left
            ) return;

            if (KEYS.left) player.rotation.y += turnSpeed * dt;
            if (KEYS.right) player.rotation.y -= turnSpeed * dt;

            // Оновлюємо матрицю, щоб getPlayerDirection() врахував новий поворот
            player.updateMatrixWorld();

            const currentSpeed = KEYS.shift ? moveSpeed * 3 : moveSpeed;
            const dir = getPlayerDirection();

            if (KEYS.forward) {
                player.position.addScaledVector(dir, currentSpeed * dt);
            }
            if (KEYS.backward) {
                player.position.addScaledVector(dir, -currentSpeed * dt);
            }

            if (KEYS.r) player.position.y += moveSpeed * dt;
            if (KEYS.f) player.position.y -= moveSpeed * dt;
        };

    }

    // FPS limiter, locked on 60 fps
    fakeFPSLimiter (callback) {
        const dt = 0.016
        let lestTime = 0

        return _ => {
            if (lestTime <  1 / 30) {
                lestTime += dt
                return;
            }
            lestTime = 0

            callback?.()
        }
    }

}
