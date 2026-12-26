import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";
import {EventMouseType} from "rea/managers/MouseManager.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js';
import { GUI } from 'lil-gui';

import {createCameraControl, addLights, createRenderBundle, multiGLTFLoader} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";


const CSS = `
@layer page {
    @scope(#TerrainBasicScreen) {
        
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


export class TerrainBasicScreen extends ReaScreen {
    title = "TerrainBasic"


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

        this.gui.destroy()
    }



    _gui = {
        size: 10,
        segments: 64,
        scale: 1,
        noiseScale: 0.7,
        threshold: 0.5,
        lowAmp: 0.25,
        upAmp: 1.25,
        wireframe: true,
        reMeshTerran: () => {
            const terranOld = this.scene.getObjectByName("terran")
            if (terranOld) terranOld.removeFromParent()

            const terran = this.createTerranCanyon(this._gui)
            terran.name = "terran"
            terran.receiveShadow = true;

            this.scene.add(terran)
            this.rendererRender()
        }
    }
    _gui2 = {
        size: 10,
        segments: 64,
        scale: 1,
        ampX: 1.2,
        ampY: 1.3,
        multi: 0.1,
        wireframe: true,
        reMeshTerran: () => {
            const terranOld = this.scene.getObjectByName("terran")
            if (terranOld) terranOld.removeFromParent()

            const terran = this.createTerran(this._gui2)
            terran.name = "terran"
            terran.receiveShadow = true;

            this.scene.add(terran)
            this.rendererRender()
        }
    }
    render() {
        document.title = this.title

        this.gui = new GUI();
        this.gui.add( this._gui, 'reMeshTerran' );
        this.gui.add( this._gui, 'size', 10, 100, 1 );
        this.gui.add( this._gui, 'segments', 32, 256, 8 );
        this.gui.add( this._gui, 'scale', 1, 1 );
        this.gui.add( this._gui, 'noiseScale', 0.1, 2, 0.01 );
        this.gui.add( this._gui, 'threshold', 0.1, 1, 0.1 );
        this.gui.add( this._gui, 'lowAmp', 0.01, 1, 0.01 );
        this.gui.add( this._gui, 'upAmp', 0.01, 3, 0.01 );
        this.gui.add( this._gui, 'wireframe' );

        // this.gui.add( this._gui2, 'reMeshTerran' );
        // this.gui.add( this._gui2, 'size', 10, 100, 1 );
        // this.gui.add( this._gui2, 'segments', 32, 256, 8 );
        // this.gui.add( this._gui2, 'scale', 1, 2, 1 );
        // this.gui.add( this._gui2, 'ampX', 0.01, 3, 0.01 );
        // this.gui.add( this._gui2, 'ampY', 0.01, 3, 0.01 );
        // this.gui.add( this._gui2, 'multi', 0.01, 3, 0.01 );
        // this.gui.add( this._gui2, 'wireframe' );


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
        const scene = this.scene;

        this.lights = addLights(scene, {direct: true, hemi: true})
        this.lights.helpersOff()

        this.lights.direct.castShadow = true;

        // multiGLTFLoader({
        //     men: "/src/repository/gltfs/character/character.glb",
        // }).then(models=>{
        //     scene.add(models.men.scene)
        // })
        // scene.add(createBox({size: 1}))
        // scene.add(createBox({size: 0.5, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))

        // createTerranCanyon createTerran
        const terran = this.createTerranCanyon()
        terran.name = "terran"
        terran.receiveShadow = true;

        scene.add(terran)

        console.log("terran", terran )
    }

    createTerran ({scale = 1, ampX = 1.2, ampY = 1.3, multi = 0.1, wireframe = true, size = 10, segments = 64} = {}) {
        const g = new THREE.PlaneGeometry(size, size, segments, segments)
        const m = new THREE.MeshStandardMaterial({
            color: new THREE.Color('#73d962'),
            side: THREE.DoubleSide,
            wireframe: wireframe
        })
        const mesh = new THREE.Mesh(g, m)
        mesh.position.set(0, 0, 0)


        for (var i = 0; i < g.attributes.position.count; i++) {
            const x = g.attributes.position.getX(i)
            const y = g.attributes.position.getY(i)
            const z = g.attributes.position.getZ(i)

            const height = Math.sin(x *  ampX) * Math.cos(y * ampY) * multi;

            g.attributes.position.setZ(i, height)
        }
        g.attributes.position.needsUpdate = true;
        g.computeVertexNormals();

        g.rotateX(-(Math.PI / 2));

        mesh.scale.set(scale, scale, scale)

        return mesh
    }


    createTerran2 (scale = 1) {
        const geometry = new THREE.PlaneGeometry(10, 10, 64, 64)
        // geometry.rotateX(-(Math.PI / 2));

        const material = new THREE.MeshStandardMaterial({
            wireframe : true,
            vertexColors : false,
            color : new THREE.Color('#2cca15'),
        })

        // const simplexNoise = new SimplexNoise()
        // const improvedNoise = new ImprovedNoise()
        // perlin.randomSeed();

        const positions = geometry.attributes.position
        const muHeight = 0.15
        const muX = 1
        const muY = 1

        //  VERSION 2. depricated USE positions.getX and positions.setXYZ
        for (var i = 0; i < positions.array.length; i += 3) {
            const x = positions.array[i];
            const y = positions.array[i + 1];
            const z = positions.array[i + 2];

            const noiseValue = Math.sin(x *  1.20) * Math.cos(y * 1.25) * 1.1;
            // const noiseValue = perlin.get(x, y);
            // const noiseValue = simplexNoise.noise( x, y )
            // const noiseValue = improvedNoise.noise( x, y, z )

            positions.array[i + 2] = noiseValue > 0
                ? noiseValue * muHeight * 2
                : noiseValue * muHeight;
        }

        positions.needsUpdate = true;
        geometry.computeVertexNormals();

        const mesh = new THREE.Mesh(geometry, material)
        mesh.receiveShadow = true


        mesh.scale.set(scale,scale,scale)
        mesh.rotateX( -(Math.PI/2) )

        return mesh
    }


    createTerranCanyon ({
                            size = 10,
                            segments = 64,
                            scale = 1,
                            noiseScale = 0.7,
                            threshold = 0.5,
                            lowAmp = 0.25,
                            upAmp = 1.25,
                            wireframe = true,
                        } = {}) {

        const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
        const positions = geometry.attributes.position.array;

        const improvedNoise = new ImprovedNoise()

        for (let i = 0; i < positions.length; i += 3) {
            const x = positions[i];
            const y = positions[i + 1];
            const z = positions[i + 2];

            const noiseValue = improvedNoise.noise(x * noiseScale, y * noiseScale, 0);

            positions[i + 2] = noiseValue > threshold ? noiseValue * upAmp : noiseValue * lowAmp;
        }

        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            color: "#00aa44",
            side: THREE.DoubleSide,
            wireframe: wireframe,
        });
        const mesh = new THREE.Mesh(geometry, material);

        mesh.scale.set( scale, scale, scale )
        mesh.translateY( -1 )
        mesh.rotateX( -(Math.PI/2) )

        return mesh
    }




}




function createPlane( {step = 1, color = 0xff00ff, fragments = 1} = {} ){
    let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
    let mat = new THREE.MeshStandardMaterial({color: color});
    let mesh = new THREE.Mesh(geo, mat);
    return mesh;
}

// createBox( {size: 2, position: new THREE.Vector3(5, 0, 0), color: 0xff0000} )
function createBox( {size = 1, position = new THREE.Vector3(), color = 0xffffff} = {}){
    let geo = new THREE.BoxGeometry(size, size, size)
    let mat =  new THREE.MeshStandardMaterial({color: color});
    mat.color.set(color);
    mat.color.setHex(color, THREE.SRGBColorSpace)
    mat.needsUpdate = true;

    let mesh = new THREE.Mesh(geo, mat);
    mesh.position.add(position)
    // mesh.material.color.set(0xff0000);
    return mesh;
}

