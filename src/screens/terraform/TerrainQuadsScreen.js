import {REA_EVENTS} from "rea/Rea.js";
import {ReaScreen} from "rea/ReaScreen.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";
import {EventMouseType} from "rea/managers/MouseManager.js";

import {Ut} from "rea/tools/Ut.js";
import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";


const CSS = `
@layer page {
    @scope(#TerrainQuadsScreen) {
        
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


export class TerrainQuadsScreen extends ReaScreen {
    title = "Terrain Quads"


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

            this.rendererRender()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle()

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
            direct: false,
        })

        function createPlane( step, color){
            let g = new THREE.PlaneGeometry(step, step, 25, 25).toQuads();
            let m = new THREE.LineBasicMaterial({color: color,});
            let l = new THREE.LineSegments(g, m);
            return l;
        }

        function setNoise(g, uvShift, multiplier, amplitude){
            let pos = g.attributes.position;
            let uv = g.attributes.uv;
            let vec2 = new THREE.Vector2();
            for(let i = 0; i < pos.count; i++){
                vec2.fromBufferAttribute(uv, i).add(uvShift).multiplyScalar(multiplier);
                pos.setZ(i, perlin.noise(vec2.x, vec2.y, 0) * amplitude );
            }
        }

        function ToQuads() {
            let g = this;
            let p = g.parameters;
            let segmentsX = (g.type === "TorusBufferGeometry" ? p.tubularSegments : p.radialSegments) || p.widthSegments || p.thetaSegments || (p.points.length - 1) || 1;
            let segmentsY = (g.type === "TorusBufferGeometry" ? p.radialSegments : p.tubularSegments) || p.heightSegments || p.phiSegments || p.segments || 1;
            let indices = [];
            for (let i = 0; i < segmentsY + 1; i++) {
                let index11 = 0;
                let index12 = 0;
                for (let j = 0; j < segmentsX; j++) {
                    index11 = (segmentsX + 1) * i + j;
                    index12 = index11 + 1;
                    let index21 = index11;
                    let index22 = index11 + (segmentsX + 1);
                    indices.push(index11, index12);
                    if (index22 < ((segmentsX + 1) * (segmentsY + 1) - 1)) {
                        indices.push(index21, index22);
                    }
                }
                if ((index12 + segmentsX + 1) <= ((segmentsX + 1) * (segmentsY + 1) - 1)) {
                indices.push(index12, index12 + segmentsX + 1);
                }
            }
            g.setIndex(indices);
            return g;
        }

        THREE.BufferGeometry.prototype.toQuads = ToQuads;

        const perlin = new ImprovedNoise();

        let step = 20;
        for(let z = -4; z <= 4; z ++){
            for(let x = -4; x <= 4; x++){

                let p = createPlane(step, Math.random() * 0x7f7f7f + 0x7f7f7f);

                setNoise(p.geometry, new THREE.Vector2(x, z), 2, 3);

                p.geometry.rotateX(Math.PI * 0.5);
                p.position.set(x, 0, z).multiplyScalar(step);
                scene.add(p);
            }
        }

        scene.add(createBox({size: 2}))
        scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))

    }

}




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

