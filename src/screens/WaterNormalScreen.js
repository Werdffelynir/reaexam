import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import { Water } from 'three/examples/jsm/objects/Water.js';
import { GUI } from 'lil-gui';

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
import {EventMouseType} from "rea/managers/MouseManager.js";



const CSS = `
@layer page {
    @scope(#WaterNormalScreen) {
        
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


export class WaterNormalScreen extends ReaScreen {
    title = "Water Normal"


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
        if (event.code === "KeyC") console.log(this)
        if (event.code === "Space") this.loop.toggle()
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

            this.water?.update?.(delta)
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

        camera.position.set(0,10,25)
        camera.lookAt(0,0,0)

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

        createGroundIsland({
            scene,
            repository: this.repository
        })

        this.createWater()
        this.rendererRender()
    }



    createWater () {
        const waterSpeed = 0.580

        const repeat = 1
        const waterNormalMap = this.repository.textures.water_n;
        waterNormalMap.wrapS = waterNormalMap.wrapT = THREE.RepeatWrapping;
        waterNormalMap.repeat.set(repeat, repeat);

        const waterGeometry = new THREE.PlaneGeometry(1000, 1000);
        const water = new Water(waterGeometry, {
            textureWidth: 512,
            textureHeight: 512,
            waterNormals: waterNormalMap,
            sunDirection: new THREE.Vector3(0.0,-0.10, 0.0),
            sunColor: 0xffffff,
            waterColor: 0x001e0f,
            distortionScale: 3.7,
            fog: this.scene.fog !== undefined
        });
        this.water = water
        this.water.rotation.x = -Math.PI / 2;
        this.water.update = (dt) => {
            this.water.material.uniforms[ 'time' ].value += dt * waterSpeed;
        }

        this.scene.add(water);
    }

}



function createGroundIsland( {size = 40, scene, repository} = {} ){
    const maxRadius = size * 0.4; // Радіус острова (40% від розміру площини, щоб краї лишалися рівними)

    const geo = new THREE.PlaneGeometry(size, size, 64, 64);
    const positions = geo.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        const y = positions.getY(i);
        let z = positions.getZ(i);

        // Відстань від центру (0, 0) до поточної вершини
        const dist = Math.hypot(x, y);

        if (dist < maxRadius) {
            // Плавний спад висоти від центру (1.0) до краю (0.0) через косинус
            const falloff = Math.cos((dist / maxRadius) * (Math.PI / 2));

            z += falloff * (1.5 + Math.random() * 0.05);
        }

        positions.setZ(i, z);

        color.setHSL(0.3, 0.8, ( z < 0.55 ) ? 0.8 : 0.2);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
    }

    positions.needsUpdate = true;
    geo.rotateX(-Math.PI / 2);

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: color,
        wireframe: false,
        map: repository.textures.ground,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y -= 0.2

    scene.add(mesh)

    const stool = repository.gltfs.stool.scene
    stool.position.y += 1.3
    scene.add(stool)

    // Trees
    const random = () => Math.random();
    const addTrees = (treeGeo, treeMat, count = 10, size = [10, 10]) => {
        const mesh = new THREE.InstancedMesh(treeGeo, treeMat, count);
        const dummy = new THREE.Object3D();

        for (let i = 0; i < count; i++) {
            dummy.position.set(random() * size[0] - (size[0]/2), 0, random() * size[1] - (size[1]/2));
            dummy.rotation.y = random() * Math.PI;
            dummy.updateMatrix();

            mesh.setMatrixAt(i, dummy.matrix);
        }

        mesh.instanceMatrix.needsUpdate = true;

        scene.add(mesh);
    }
    const tree1 = repository.gltfs.trees_2.scene.children[0].clone()
    const tree2 = repository.gltfs.trees_2.scene.children[1].clone()
    addTrees(tree1.geometry, tree1.material, 5, [40, 40])
    addTrees(tree2.geometry, tree2.material, 5, [40, 40])
}



// , color = 0xff00ff
// const offsetLeft = size / 6 - (size / 2)
// const offsetRight = size / 6 + (size / 2)
//
// //
// let geo = new THREE.PlaneGeometry(size, size, 64, 64)
// let positions = geo.attributes.position
//
// for (let i = 0; i < positions.count; i ++) {
//     let x = positions.getX(i)
//     let y = positions.getY(i)
//     let z = positions.getZ(i)
//
//     if ((x > offsetLeft && x < size - offsetRight) && (y > offsetLeft && y < size - offsetRight)) {
//         z += 1 + (Math.random() * 0.25 )
//     }
//
//     positions.setZ(i, z)
//     // positions.setXYZ(x, y, z)
// }
// positions.needsUpdate = true;
// geo.rotateX(-90 * Math.PI / 180);
// geo.computeVertexNormals()
//
// let mat = new THREE.MeshBasicMaterial({
//     color: color,
// });
// mat.wireframe = true
// let mesh = new THREE.Mesh(geo, mat);
// return mesh;
//
// function createGround1( {step = 100, color = 0xff00ff, fragments = 1} = {} ){
//     let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
//     geo.rotateX(-90 * Math.PI / 180);
//     let mat = new THREE.MeshBasicMaterial({
//         color: color,
//     });
//     let mesh = new THREE.Mesh(geo, mat);
//     return mesh;
// }
//
// function createGround( {step = 100, color = 0xff00ff, fragments = 1} = {} ){
//     const canvas = createGroundCanvasTexture();
//     const groundTexture = new THREE.CanvasTexture(canvas);
//
//     groundTexture.wrapS = THREE.RepeatWrapping;
//     groundTexture.wrapT = THREE.RepeatWrapping;
//     groundTexture.repeat.set(10, 10); // Скільки разів повторити текстуру на меші
//
//     const groundMaterial = new THREE.MeshBasicMaterial({
//         map: groundTexture,
//         color: 0x666666,
//         // emissive: 0x000000,
//         // roughness: 0.9,
//         // metalness: 0.0
//     });
//
//     const geometry = new THREE.PlaneGeometry(step, step, fragments);
//     const plane = new THREE.Mesh(geometry, groundMaterial);
//     plane.rotation.x = -Math.PI / 2;
//     return plane
// }
//
// function createGroundCanvasTexture() {
//     const size = 256; // Розмір текстури
//     const canvas = document.createElement('canvas');
//     canvas.width = size;
//     canvas.height = size;
//     const ctx = canvas.getContext('2d');
//     ctx.imageSmoothingEnabled = false;
//
//     // 1. Основний колір ґрунту (коричневий)
//     ctx.fillStyle = '#2d2b20';
//     ctx.fillRect(0, 0, size, size);
//
//     // 2. Додаємо "шум" (камінці та неоднорідність)
//     for (let i = 0; i < 4500; i++) {
//         const x = Math.random() * size;
//         const y = Math.random() * size;
//         const s = Math.random() * 2; // Розмір "зерна"
//
//         // Випадкові відтінки: від темного до світлого коричневого
//         const opacity = Math.random() * 0.5;
//         const color = Math.random() > 0.5 ? 40 : 100;
//         ctx.fillStyle = `rgba(${color}, ${color * 0.8}, 30, ${opacity})`;
//         ctx.fillRect(x, y, s, s);
//     }
//
//     // 3. Додаємо м'які плями (імітація вологості/тіней)
//     // for (let i = 0; i < 56; i++) {
//     //     const x = Math.random() * size - (size/6);
//     //     const y = Math.random() * size - (size/6);
//     //     const radius = Math.random() * size/8;
//     //     const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
//     //     grad.addColorStop(0, 'rgba(40, 25, 10, 0.3)');
//     //     grad.addColorStop(1, 'rgba(40, 25, 10, 0)');
//     //     ctx.fillStyle = grad;
//     //     ctx.fillRect(0, 0, size, size);
//     // }
//
//     return canvas;
// }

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


