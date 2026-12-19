import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';


import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "/rea/managers/MouseManager.js";

// Замінюємо стандартний повільний рейкаст Three.js на BVH
THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;


const CSS = `
@layer page {
    @scope(#PlayerRaycastScreen) {
        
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


export class PlayerRaycastScreen extends ReaScreen {
    title = "Player Raycast"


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
        // this.createObjects()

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


    // createRender () {
    //     if (this.renderer) {
    //         this.renderer.dispose()
    //     }
    //     const {renderer, scene, camera} = createRenderBundle({
    //         grid: true,
    //     })
    //
    //     this.control = createCameraControl(renderer, scene, camera)
    //     this.renderer = renderer;
    //     this.camera = camera;
    //     this.scene = scene;
    //
    //     this.rendererRender = () => {
    //         renderer.render(scene, camera);
    //     }
    //
    //     this.elements.canvases.textContent = ''
    //     this.elements.canvases.appendChild(this.renderer.domElement);
    // }
    //
    //
    //
    // createObjects () {
    //
    //     const camera = this.camera
    //     const scene = this.scene
    //     const renderer = this.renderer
    //
    //     this.lights = addLights(scene, {
    //         helpers: false,
    //         hemi: true,
    //         direct: false,
    //     })
    //
    //     scene.add(createBox({size: 2}))
    //     scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))
    //
    // }

    createRender () {
        let scene = new THREE.Scene();
        let camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 1, 1000);

        camera.position.set(0, 8, 13);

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

        const lightHem = new THREE.HemisphereLight('#f1e9fc', '#000000', 2)
        lightHem.position.set(0,5,0)
        scene.add(lightHem)

        // const lightDir = new THREE.DirectionalLight('#b691e9', 4)
        // lightDir.position.set(3, 5, 8)
        // scene.add(lightDir)


        // scene.add(new THREE.GridHelper(10))

        let controls = new OrbitControls(camera, renderer.domElement);
        controls.addEventListener('change', (e) => {
            this.rendererRender()
        })
        // renderer.setAnimationLoop( _ => {
        // 	renderer.render(scene, camera);
        // })


        function createObjs( count, color){
            let group = new THREE.Group()
        }
        function createPlane( step = 1, color = 0xff00ff){
            let geo = new THREE.PlaneGeometry(step, step, 25, 25)
            let mat = new THREE.MeshBasicMaterial({color: color});
            let mesh = new THREE.Mesh(geo, mat);
            return mesh;
        }
        function createBox( size = 1, color = 0xffffff){
            let geo = new THREE.BoxGeometry(size, size, size)
            let mat =  new THREE.MeshBasicMaterial({color: color});

            // mat.color.set(color);
            // mat.color.setHex(color, THREE.SRGBColorSpace)
            // mat.needsUpdate = true;

            let mesh = new THREE.Mesh(geo, mat);

            // mesh.material.color.set(0xff0000);

            return mesh;
        }

        this.ctrl()
        // scene.add()
        scene.add(createBox(2))

        // renderer.render(scene, camera);
        return renderer;
    }



    ctrl () {
        const scene = this.scene
        const camera = this.camera
        // const keyboard = this.register.inputs.keyboardManager
        const KEYS = this.keyInput.keys
        const player = this.createNPC(0,2,0)
        // const target = this.createNPC(0,1,-2)
        scene.add(player)
        // scene.add(target)

        const terrain = this.createTerranCanyon(10)
        terrain.geometry.computeBoundsTree();

        scene.add(terrain)
        terrain.updateMatrixWorld(true);

        for (var i = 0; i < 10; i++) {
            scene.add(
                this.createBoxDecor(
                    Ut.random(-50, 50), 0, Ut.random(-100, 100), 5
                )
            )
        }




        // player.getObjectByName("face").add( camera );
        // camera.position.set(0, 1.0, 10)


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

        const limitDistanceSq = 10 * 10
        const limitRotateSq = Math.PI / 4
        const moveSpeed = 1.55
        const turnSpeed = 0.75
        const flashlight = this.createFlashlight(player)
        flashlight.visible = false

        const spotLightHelper = new THREE.SpotLightHelper( flashlight )
        scene.add( spotLightHelper )

        // keyboard.onKeyJust("KeyQ", () => player.setMark() )
        // keyboard.onKeyJust("KeyL", () => flashlight.visible = !flashlight.visible )

        const moveDirection = new THREE.Vector3(0, 0, -1)
        const getPlayerDirection = () => {
            moveDirection.set(0, 0, -1)
            moveDirection.applyQuaternion(player.quaternion).normalize()
            moveDirection.y = 0
            return moveDirection
        }


        const raycaster = new THREE.Raycaster()
        const downDir = new THREE.Vector3(0, -1, 0)
        const downOffset = 1
        const checkGround = () => {
            raycaster.set(player.position, downDir);
            const hits = raycaster.intersectObject(terrain, false);

            if (hits.length) {
                player.position.y = hits[0].point.y + downOffset;
            }
        }

        // console.log( getDistanceSq(player, target) )
        // console.log( getDirectionLengthSq(player, target) )

        // let groundPosition = 0
        // let onGroud = false
        // let gravity = 0.1
        //
        // const dt = 0.016
        // let lestTime = 0
        //
        let speed = moveSpeed
        this.updateControl = dt => {
            // console.log(dt)
            // })

            // if (lestTime <  1 / 60) {
            //     lestTime += dt
            //     return;
            // }
            // lestTime = 0

            // this.theater.loopKeeper.onUpdate(dt => {
            // player.position.addScaledVector(getPlayerDirection(), speed * dt * 8)
            if (
                !KEYS.f &&
                !KEYS.r &&
                !KEYS.forward &&
                !KEYS.backward &&
                !KEYS.right &&
                !KEYS.left) return;

// console.log(player.position)

            if (KEYS.left) player.rotation.y += turnSpeed * dt
            if (KEYS.right) player.rotation.y -= turnSpeed * dt

            if (speed !== moveSpeed ) speed = moveSpeed
            if (KEYS.shift) speed *= 3
            if (KEYS.forward) {
                player.position.addScaledVector(getPlayerDirection(), speed * dt)
                checkGround()
            }
            if (KEYS.backward) {
                player.position.addScaledVector(getPlayerDirection(), -speed * dt)
                checkGround()
            }

            if (KEYS.r) player.position.y += moveSpeed * dt
            if (KEYS.f) player.position.y -= moveSpeed * dt

            // log(onGroud, player.position.y )
            // if (!onGroud) player.position.y -= gravity
            // if (onGroud && keymap.up.pressed) {
            //     player.position.y += Math.cos(dt % 180 / Math.PI * 5) * 0.5;
            //     onGroud = false
            // }
            // if (player.position.y < fixedGround) {
            //     player.position.y = fixedGround
            //     onGroud = true
            // }
            // this.renderer.render(scene, camera);


        }

    }



    createNPC (x=0, y=0, z=0) {
        const g = new THREE.BoxGeometry(0.3, 1.8, 0.2)
        const faceG = new THREE.BoxGeometry(0.5, 0.10, 0.2)
        const m = new THREE.MeshBasicMaterial({color: new THREE.Color('#bbc37c')})
        const mesh = new THREE.Mesh(g, m)
        const faceMesh = new THREE.Mesh(faceG, m)
        const arr = new THREE.ArrowHelper( new THREE.Vector3(0, 0, -1), mesh.position.clone().add(new THREE.Vector3(0,0.5,0)), 5, new THREE.Color('#c733dd'), 0.1, 0.1, 0.25 )

        mesh.position.add(new THREE.Vector3(x, y, z))
        mesh.castShadow = true
        mesh.receiveShadow = true

        faceMesh.name = 'face'
        faceMesh.position.y = 0.75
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

    createBoxDecor (x=0, y=0, z=0, wx = 0.5, wy = 0.5, wz = 0.5) {
        const g = new THREE.BoxGeometry(wx, wy, wz)
        const m = new THREE.MeshBasicMaterial({color: new THREE.Color('#ffdd22')})
        const mesh = new THREE.Mesh(g, m)
        mesh.position.add(new THREE.Vector3(x, y, z))
        return mesh
    }


    createTerranCanyon (scale = 1) {
        const geometry = new THREE.PlaneGeometry(10, 10, 128, 128);
        const threshold = 0.25;
        const positions = geometry.attributes.position.array;

        // perlin.setSeed('Ut.random(10, 9999)')
        // perlin.randomSeed();

        // const simplexNoise = new SimplexNoise()
        const improvedNoise = new ImprovedNoise()

        for (let i = 0; i < positions.length; i += 3) {
            const x = positions[i];
            const y = positions[i + 1];
            const z = positions[i + 2];

            const noiseValue = improvedNoise.noise(x * 0.7, y * 0.7, 0);

            positions[i + 2] = noiseValue > threshold ? noiseValue * 1.2 : noiseValue * 0.2;
        }

        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            color: 0x008800,
            // side: THREE.DoubleSide,
            // wireframe: true,
        });
        const mesh = new THREE.Mesh(geometry, material);

        mesh.scale.set( scale, scale, scale )
        mesh.translateY( -1 )
        mesh.rotateX( -(Math.PI/2) )

        return mesh
    }


    createFlashlight (player) {
        const color = 0xe0f06f;
        const intensity = 5;        // Adjust as needed
        const distance = 100;       // Max distance the light reaches
        const angle = Math.PI / 4;  // Math.PI * 0.1 - Width of the light cone (e.g., 10 degrees)
        const penumbra = 0.5;       // Amount of soft edge
        const decay = 0.85

        const flashlight = new THREE.SpotLight(color, intensity, distance, angle, penumbra, decay);

        flashlight.position.set(0, 1, 1)
        flashlight.target.position.set(1, -1, -10)
        player.add( flashlight )
        player.add( flashlight.target )

        return flashlight
    }
}


//
//
// function createPlane( {step = 1, color = 0xff00ff, fragments = 1} = {} ){
//     let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
//     let mat = new THREE.MeshBasicMaterial({color: color});
//     let mesh = new THREE.Mesh(geo, mat);
//     return mesh;
// }
//
// // createBox( {size: 2, position: new THREE.Vector3(5, 0, 0), color: 0xff0000} )
// function createBox( {size = 1, position = new THREE.Vector3(), color = 0xffffff} = {}){
//     let geo = new THREE.BoxGeometry(size, size, size)
//     let mat =  new THREE.MeshBasicMaterial({color: color});
//     mat.color.set(color);
//     mat.color.setHex(color, THREE.SRGBColorSpace)
//     mat.needsUpdate = true;
//
//     let mesh = new THREE.Mesh(geo, mat);
//     mesh.position.add(position)
//     // mesh.material.color.set(0xff0000);
//     return mesh;
// }
//
