import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {
    createCameraControl,
    addLights,
    multiGLTFLoader,
    createRenderBundle,
    createCharacterControl} from "src/utils/basic.js";
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "/rea/managers/MouseManager.js";
import {BVHCharacterController} from "../../modules/BVHCharacterController/BVHCharacterController.js";


const CSS = `
@layer page {
    @scope(#CollisionMap2Screen) {
        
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


export class CollisionMap2Screen extends ReaScreen {
    title = "Collision Map 2"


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
        if (event.code === "KeyV") this.loop.toggle()
        // if (event.code === "KeyC") console.log(this)

    }


    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {
        this.handleHeadMouse?.(event, detail);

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
            this.controller?.update?.(delta);

            this.rendererRender()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle({
            grid: false,
        })

        // this.control = createCameraControl(renderer, scene, camera)

        // this.control = createCharacterControl(this.rea, renderer, scene, camera)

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
        multiGLTFLoader({
            "collision_world": "/src/repository/gltfs/collision_world.glb",
        }).then((models) => {
            this.repository = models;
            this.initWorld(models)
        })
    }

    initWorld(models) {
        const camera = this.camera
        const scene = this.scene
        const renderer = this.renderer

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        })

        camera.position.set(0,0.2,1)
        camera.lookAt(0,0,0)

        // Configured map scene
        //
        //
        this.terrain = models.collision_world.scene.children[0]
        this.terrain.name  = "collision_world"

        // BoundsTree
        //
        //
        if (!this.terrain.geometry.boundsTree) {
            this.terrain.geometry.computeBoundsTree();
        }
        this.terrain.updateMatrixWorld(true);

        //
        scene.add(this.terrain)


        //
        // Player
        //
        const player = this.createNPC(0, 2, 0)
        scene.add(player)
        this.player = player
        this.head = player.getObjectByName("head")
        this.head.add(camera)

        //
        this.ctrl()
    }


    ctrl() {
        const KEYS = this.keyInput.keys; // {forward: true|false, backward, left, right, jump, }
        const player = this.player;

        this.controller = new BVHCharacterController({
            object: player,
            input: KEYS,
            camera: this.camera,
            eventBus: this.rea.eventBus,

            colliderRoot: this.terrain,

            options: {
                rotateToMovement: true,
                radius: 0.4,
                height: 1.8,

                speed: 5,
                gravity: -20,
                jumpSpeed: 7,

                physicsSteps: 5,
                coyoteTime: 0.1
            }
        });


    }


    createNPC (x= 0, y= 0, z= 0) {
        const g = new THREE.BoxGeometry(0.3, 1.8, 0.2)
        const faceG = new THREE.BoxGeometry(0.5, 0.10, 0.2)
        const m = new THREE.MeshBasicMaterial({color: new THREE.Color('#bbc37c')})
        const mesh = new THREE.Mesh(g, m)
        const faceMesh = new THREE.Mesh(faceG, m)
        const arr = new THREE.ArrowHelper( new THREE.Vector3(0, 0, -1), mesh.position.clone().add(new THREE.Vector3(0,0.5,0)), 5, new THREE.Color('#c733dd'), 0.1, 0.1, 0.25 )

        g.translate( 0, y/2, 0)
        mesh.position.add(new THREE.Vector3(x, y, z))
        mesh.castShadow = true
        mesh.receiveShadow = true

        faceMesh.name = 'head'
        faceMesh.position.y = y * 0.9
        faceMesh.position.z = -0.35

        mesh.add(faceMesh)
        mesh.add(arr)

        const geometryMark = new THREE.RingGeometry( 1, 1.20, 24 );
        const materialMark = new THREE.MeshBasicMaterial( { color: 0xffff00, side: THREE.DoubleSide } );
        const meshMark = new THREE.Mesh( geometryMark, materialMark );

        meshMark.name = 'mark'
        meshMark.rotation.x = -(Math.PI / 2)
        meshMark.visible = false

        mesh.setMark = (on = true) => meshMark.visible = on ?? !meshMark.visible
        mesh.add( meshMark );

        return mesh
    }

}
