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

import {createCameraControl, addLights, createRenderBundle, multiGLTFLoader} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {LayerManager} from "rea/managers/LayerManager.js";

import {preloadRepository} from "../repository/preloadRepository.js";
import {
    PlayControl,
    CharacterPlayControl,
    FirstPersonPlayControl,
    PlayControlAnimation
} from "../modules/PlayControl/PlayControl.js";
// import {SPAnimation, SPControl} from "../modules/SinglePlayerControl/SinglePlayerControl.js";
// import {SPControl} from "src/modules/SPControl.js";



const CSS = `
@layer page {
    @scope(#InstancedMeshScreen) {
        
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


export class InstancedMeshScreen extends ReaScreen {
    title = "InstancedMesh"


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
            },
        });

    }


    destroy() {
        console.log(this.id, ":destroy")
    }


    render() {
        document.title = this.title

        this.createRender()
        this.rendererRender()
    }


    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
        if (event.code === "KeyV") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)
    }


    eventMouse(event, detail) {
        if (event.type === EventMouseType.Mousemove) {

            if (!this.loop.isPlayed && this?.control && this.control?.enabled) {
                this.loop.lockFPSCall(_ => {
                    this.control.update(0.016)
                    this.rendererRender()
                })
            }
            return;
        }
    }

    _tweens = new Map()
    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }

        if (this.renderer && this.scene && this.camera) {

            if (this?.control && this.control?.enabled) {
                this.loop.lockFPSCall(_ => this.control.update(delta))
            }

            this.controlupdate?.(delta)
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

        this.control = createCameraControl(renderer, scene, camera, false)
        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;
        camera.position.set(0,5,15)

        this.rendererRender = () => { renderer.render(scene, camera); }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);

        preloadRepository(renderer).then(repository => {

            this.repository = repository

            this.initMainScene(renderer, scene, camera)
        })
    }

    initMainScene(renderer, scene, camera) {

        const lightHem = new THREE.HemisphereLight('#f1e9fc', '#000000', 2)
        lightHem.position.set(0, 5, 0)
        scene.add(lightHem)

        this.groundMesh = createGround({
            color: "#404d3a"
        })

        scene.add(this.groundMesh)

        this.createObjects(scene, this.repository.gltfs)
        // this.createPlayer()
    }



    createPlayer() {
        // character Xbot
        const modelGltf = this.repository.gltfs.character
        const player = modelGltf.scene
        const scene = this.scene;
        const camera = this.camera;
        const renderer  = this.renderer
        const eventBus  = this.eventBus

        // player.children[0].rotation.y = Math.PI;
        scene.add(player)

        // console.log("modelGltf", modelGltf)
        // PlayControl,
        // CharacterPlayControl,
        // FirstPersonPlayControl,
        // PlayControlAnimation
        const mixer = new THREE.AnimationMixer(player);
        const actions = {};
        for (const clip of modelGltf.animations) {
            actions[clip.name] = mixer.clipAction(clip);
        }

        const animation = new PlayControlAnimation(
            mixer,
            actions,
            eventBus,
        );
        const control = new CharacterPlayControl(
            player,
            camera,
            renderer,
            eventBus,
            {
                moveSpeed: 1.5,
                runSpeed: 2.8,
                turnSpeed: 2.0,
                pointerLock: false,
                inputs: this.rea.keyInput.keys
            }
        );

        // TEST
        player.add(camera)
        camera.position.set(0, 2, 1)


        // Game loop
        this.controlupdate = (dt = 0.016) => {
            control.update(dt);
            animation.update(dt);
        }

        this.controlupdate()
        this.rendererRender()
    }



    createObjects (scene, models) {
        const _trees = models.trees_2.scene.children

        _trees.forEach(tree => {

            tree.position.set(0,0,0)
            tree.updateMatrix()
            if (tree.material.alphaTest !== 0.5) {
                tree.material.transparent = false
                tree.material.alphaTest = 0.5
                tree.material.opacity = 1
                tree.material.side = THREE.DoubleSide
                tree.material.needsUpdate = true
                tree.material.depthWrite = true
            }
            this.addTreeV2(tree, 5)
        })

        // FBX models
        // Object.values(models).forEach(tree => {
        //     tree = tree.children[0]
        //     tree.scale.set(0.001,0.001,0.001)
        //     tree.updateMatrix()
        //     this.addTreeV2(tree, 10)
        // })
        // GLB
        // models.tree_pack.scene.children.forEach(tree => {
        //     // this.addTree(tree.geometry, tree.material, 10)
        //     // this.addTreeV1(tree, 10)
        //     this.addTreeV2(tree, 3)
        // })
        // GLB transparent fix
        // const _scale = 0.0095
        // const _trees = Ut.randomUnique(Object.values(models.tree_pack.scene.children), 5)
            // this.addTree(tree.geometry, tree.material, 10)
            // this.addTreeV1(tree, 10)
            // tree.scale.set(_scale, _scale, _scale)
        // const count = 1000;
    }

    addTree (treeGeo, treeMat, count = 100, size = [100, 100]) {
        const random = () => Math.random();
        const mesh = new THREE.InstancedMesh(treeGeo, treeMat, count);
        const dummy = new THREE.Object3D();

        for (let i = 0; i < count; i++) {
            dummy.position.set(random() * size[0] - (size[0]/2), 0, random() * size[1] - (size[1]/2));
            dummy.rotation.y = random() * Math.PI;
            dummy.updateMatrix();

            mesh.setMatrixAt(i, dummy.matrix);
        }

        mesh.instanceMatrix.needsUpdate = true;

        this.scene.add(mesh);
    }

    addTreeV1(model, count = 10, size = [100, 100]) {
        const random = () => Math.random();
        const dummy = new THREE.Object3D();
        const parts = [];
        model.traverse(c => {
            if(c.isMesh) {
                const im = new THREE.InstancedMesh(c.geometry, c.material, count);
                im.userData.offset = c.matrix.clone();
                this.scene.add(im);
                parts.push(im);
            }
        });

        for (let i = 0; i < count; i++) {
            const x = random() * size[0] - (size[0]/2)
            const z = random() * size[1] - (size[1]/2)
            const rotY = random() *  Math.PI * 2
            dummy.position.set(x, 0, z);
            dummy.rotateY(rotY);
            dummy.updateMatrix();
            parts.forEach(im => {
                im.setMatrixAt(i, dummy.matrix.clone().multiply(im.userData.offset));
            });
        }
        parts.forEach(im => im.instanceMatrix.needsUpdate = true);
    }


    addTreeV2(model, count = 10, size = [100, 100]){
        const dummy = new THREE.Object3D();
        const parts = [];
        const random = () => Math.random();
        // const random = () => this.rea.seed.random();
        model.traverse(child => child.isMesh && parts.push(child));
        const instancedParts = parts.map(p => {
            const im = new THREE.InstancedMesh(p.geometry, p.material, count)
            return {
                iMesh: im,
                sourceMatrix: p.matrix.clone(),
                sourceMesh: p,
            }
        });

        for (let i = 0; i < count; i++) {
            const x = random() * size[0] - (size[0]/2)
            const z = random() * size[1] - (size[1]/2)
            const rotY = random() *  Math.PI * 2
            const scale = random() + 1.5 - 0.4

            dummy.position.set(x, 0, z);
            dummy.scale.set(scale, scale, scale);
            dummy.rotateY(rotY);
            dummy.updateMatrix();

            instancedParts.forEach(({ iMesh, sourceMesh }) => {
                const finalMatrix = dummy.matrix.clone().multiply(sourceMesh.matrix);
                iMesh.setMatrixAt(i, finalMatrix);
            });

        }

        instancedParts.forEach( ({iMesh}) => {
            this.scene.add(iMesh);
        })
    }

}




        // this.control = createCameraControl(renderer, scene, camera)
        // this.control = new SPControl({
        //     renderer: renderer,
        //     scene: scene,
        //     camera: camera,
        //     inputs: this.rea.keyInput.keys,
        //     moveSpeed: 1.5,
        //     turnSpeed: 1.2,
        //     enabledMouse: true,
        // })
        // scene.add(this.control.player)
        // multiTextureLoader({
        // }).then(textures => {
        // })
        // multiGLTFLoader({
        //     // residence: "/src/resources/models/building_residential_03.glb",
        //     // char: "/src/resources/models/exported-model.glb",
        //     // xbot: "/src/resources/models/Xbot.glb",
        //     // woman: "/src/resources/models/adventurer_woman.glb",
        //     lowpoly_trees: "/src/repository/gltfs/trees/lowpoly_trees_2.glb",
        //     // tree_pack: "/src/resources/models/tree_pack.glb",
        // }).then(models => {
        //     this.reository = models;
        //     this.createObjects(scene, models)
        // })





function createGround1( {step = 100, color = 0xff00ff, fragments = 1} = {} ){
    let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
    geo.rotateX(-90 * Math.PI / 180);
    let mat = new THREE.MeshBasicMaterial({
        color: color,
    });
    let mesh = new THREE.Mesh(geo, mat);
    return mesh;
}

function createGround( {step = 100, color = 0xff00ff, fragments = 1} = {} ){
    const canvas = createGroundCanvasTexture();
    const groundTexture = new THREE.CanvasTexture(canvas);

    groundTexture.wrapS = THREE.RepeatWrapping;
    groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.repeat.set(10, 10); // Скільки разів повторити текстуру на меші

    const groundMaterial = new THREE.MeshBasicMaterial({
        map: groundTexture,
        color: 0x666666,
        // emissive: 0x000000,
        // roughness: 0.9,
        // metalness: 0.0
    });

    const geometry = new THREE.PlaneGeometry(step, step, fragments);
    const plane = new THREE.Mesh(geometry, groundMaterial);
    plane.rotation.x = -Math.PI / 2;
    return plane
}

function createGroundCanvasTexture() {
    const size = 256; // Розмір текстури
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // 1. Основний колір ґрунту (коричневий)
    ctx.fillStyle = '#2d2b20';
    ctx.fillRect(0, 0, size, size);

    // 2. Додаємо "шум" (камінці та неоднорідність)
    for (let i = 0; i < 4500; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const s = Math.random() * 2; // Розмір "зерна"

        // Випадкові відтінки: від темного до світлого коричневого
        const opacity = Math.random() * 0.5;
        const color = Math.random() > 0.5 ? 40 : 100;
        ctx.fillStyle = `rgba(${color}, ${color * 0.8}, 30, ${opacity})`;
        ctx.fillRect(x, y, s, s);
    }

    // 3. Додаємо м'які плями (імітація вологості/тіней)
    // for (let i = 0; i < 56; i++) {
    //     const x = Math.random() * size - (size/6);
    //     const y = Math.random() * size - (size/6);
    //     const radius = Math.random() * size/8;
    //     const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    //     grad.addColorStop(0, 'rgba(40, 25, 10, 0.3)');
    //     grad.addColorStop(1, 'rgba(40, 25, 10, 0)');
    //     ctx.fillStyle = grad;
    //     ctx.fillRect(0, 0, size, size);
    // }

    return canvas;
}

/*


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

*/



