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
import {SoundManager3D} from "rea/web3d/SoundManager3D.js";
import {SPControl} from "src/modules/SPControl.js";


const CSS = `
@layer page {
    @scope(#ForestValleyScreen) {
        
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


export class ForestValleyScreen extends ReaScreen {
    title = "Forest Valley"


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
    _tweens = new Map()
    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }

        if (this.renderer && this.scene && this.camera) {

            if (this?.control && this.control?.enabled) {
                this.control.update(delta)
            }

            // this.control.update(delta)
            //
            this.updateSteps(delta)
            this.rendererRender()
        }
    }

    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle()

        // this.control = createCameraControl(renderer, scene, camera)
        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;

        this.lights = addLights (scene)
        this.lights.helpersOff()

        this.initMainScene(scene)

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }

    initMainScene (scene) {
        this.control = new SPControl({
            renderer: this.renderer,
            scene: this.scene,
            camera: this.camera,
            inputs: this.rea.keyInput.keys,
            moveSpeed: 1.5,
            turnSpeed: 1.2,
            enabledMouse: true,
        })

        const soundsPath = "/src/repository/audios/forest_valley/"
        const soundsSrc = {
            river_flow: soundsPath + "river_flow.mp3",
            strange_radio_frequency: soundsPath + "strange_radio_frequency.mp3",
            woodpecker_drumming: soundsPath + "woodpecker_drumming.mp3",
            air_raid_siren: soundsPath + "air_raid_siren.mp3",
            forest_ambient: soundsPath + "forest_ambient.mp3",
            foot_step: soundsPath + "footsteps_stone_dirt3.ogg",
        }

        this.soundManager = new SoundManager3D(this.camera, this.scene)

        const promises = Object.entries(soundsSrc).map(async ([name, src]) => {
            const buffer = await this.soundManager.loadSound(name, src);
            return [name, buffer];
        });

        Promise.all(promises).then((sounds) => {

            multiGLTFLoader({
                lowpoly_trees_2: "/src/repository/gltfs/trees/lowpoly_trees_2.glb",
                landscape: "/src/repository/gltfs/forest_valley.scene.glb",
            }).then(models => {
                this.reository = models;

                this.createObjects(scene, models)
                this.rendererRender()
            })

            const forestSound = this.soundManager.setGlobal('forest_ambient', {
                loop: true,
                volume: 0.5,
            })

            // window.document.onclick = (e) => {
            //     // forestSound.setVolume(0)
            //     this.soundManager.fadeIn(forestSound, 5, 1)
            //     setTimeout(t=>{
            //         this.soundManager.fadeOut(forestSound, 5)
            //     }, 4000)
            // }
        })

        this._soundMuffled = false
        this.rea.keyInput.onJustPress("KeyX", pass => {

            this.soundManager.stopAllFromObject(this.scene.getObjectByName("Speaker"))

            console.log("Audios", {
                common: this.soundManager.sounds.size,
                playing: [...this.soundManager.sounds.values()].filter(s => s.isPlaying).length,
                state: this.soundManager.listener.context.state,
            });
        })

        this.eventBus.subscribe(REA_EVENTS.loop.resume, async () => {
            this.control.enabled = true;

            if (!this._isStartedAudio) {
                this._isStartedAudio = true
                this.soundManager.playAll()
            } else {
                await this.soundManager.resumeAll()
            }
        })
        this.eventBus.subscribe(REA_EVENTS.loop.pause, async () => {
            this.control.enabled = false;
            await this.soundManager.pauseAll()
        } )

        // this.register.onUpdate((delta, i) => {
        //
        //     this.control.update(delta)
        //
        //     this.updateSteps(delta)
        //
        //     renderer.render(scene, camera);
        // })
    }


    createObjects (scene, models) {
        /** @type {THREE.Group} */
        const landscape = models.landscape.scene
        const trees = models.lowpoly_trees_2.scene.children
        scene.add(landscape)

        this.random = () => this.rea.seed.random()

        let iter = 0;
        landscape.traverse(obj => {
            iter ++;

            if (obj.isMesh && obj.name.startsWith("spawn_tree_")) {

                const meshCopy = trees[Math.floor(this.random() * trees.length)].clone()
                meshCopy.position.set(obj.position.x, 0, obj.position.z)

                const inst = this.addInstanceTrees(meshCopy, 20, [80, 80])
                scene.add(inst)
            }

            if (obj.isMesh && obj.name.startsWith("water_sound")) {

                const sound = this.soundManager.setPositional('river_flow', obj,
                    {
                        helper: true,
                        loop: true,
                        refDistance: 10,
                        maxDistance: 20,
                        rename: obj.name,
                        position: [0,2,0],
                    })

                this.soundManager.fadeIn(sound)

            }

            if (obj.isMesh && obj.name.startsWith("Radio")) {
                this.soundManager.setPositional('strange_radio_frequency', obj,
                    {
                        helper: true,
                        loop: true})

            }

            if (obj.isMesh && obj.name === "Tree_1" || obj.name === "Tree_2") {
                this.soundManager.setPositional('woodpecker_drumming', obj,
                    {
                        helper: true,
                        loop: true,
                        position: [0,2,0],
                        rename: obj.name,
                        refDistance: 10,
                        volume: 1.2
                    })
            }


            if (obj.isMesh && obj.name.startsWith("Speaker")) {
                this.soundManager.setPositional('air_raid_siren', obj,
                    {
                        helper: true,
                        loop: true})
            }

        })


        const footStepSound = this.soundManager.setGlobal('foot_step', {
            volume: 0,
            loop: false,
        });

        this.soundManager.fadeIn(footStepSound, 1, 0.1)

        this.playStep = () => {
            const pitch = 0.5 + Math.random() * 0.2;
            if (footStepSound.isPlaying) footStepSound.stop();
            footStepSound.setPlaybackRate(pitch);
            footStepSound.play();
        }

        this.updateSteps = (delta) => {
            if (!this.control.ismoved) {
                this.stepTimer = 0;
                return;
            }

            let stepInterval = 0.5;
            if (this.control.isRunning) {
                stepInterval = 0.3;
            } else if (this.control.isWalkingBack) {
                stepInterval = 1;
            }

            this.stepTimer += delta;
            if (this.stepTimer >= stepInterval) {
                this.playStep();
                this.stepTimer = 0;
            }
        }
    }

    addInstanceTrees (meshRef, count = 1, around = [1, 1]) {
        const treeGeo = meshRef.geometry
        const treeMat = meshRef.material
        const mesh = new THREE.InstancedMesh(treeGeo, treeMat, count);
        const dummy = new THREE.Object3D();

        for (let i = 0; i < count; i++) {
            dummy.position.set(
                meshRef.position.x + this.random() * around[0] - (around[0]/2),
                0,
                meshRef.position.z + this.random() * around[1] - (around[1]/2)
            );
            dummy.rotation.y = this.random() * Math.PI;

            const scale = (0.9 + this.random()) * 2 - 0.9

            dummy.scale.set(scale,scale,scale)
            dummy.updateMatrix();

            mesh.setMatrixAt(i, dummy.matrix);
        }

        mesh.instanceMatrix.needsUpdate = true;

        return mesh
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

}



// Draw Objects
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

