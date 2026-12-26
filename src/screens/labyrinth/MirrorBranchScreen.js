import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {LayerManager} from "rea/managers/LayerManager.js";
import {EventMouseType} from "rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#MirrorBranchScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table
    span.button[style=width: 100px;][@on_back]: back
    h3[style=padding:10px;]: {{state.title}}
  div[-id=canvases]
`;


export class MirrorBranchScreen extends ReaScreen {
    title = "Mirror Branch"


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

        this.layers = this.createLayers()

        this.layers.attach()
    }


    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)
    }


    eventMouse(event, detail) {
        if (event.type === EventMouseType.Mousemove) return;
    }


    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }
    }


    createLayers () {
        const layers = new LayerManager(this.rea)

        layers.configured({
            parent: this.elements.canvases,
            width: window.innerWidth,
            height: window.innerHeight,
        })

        const layUI = layers.get('ui')
        const layGame = layers.get('game')
        const gfx = layGame.gfx
        const draw = (cb) => { cb(layGame.ctx, layGame.gfx) }

        function branchGenerator({x, y, length = 50, angle = 0, angleTurn = 0.4363323129985824, depth = 6, branches = [] } ) {
            if (depth === 0) return branches;

            const x2 = x + Math.cos(angle) * length;
            const y2 = y + Math.sin(angle) * length;

            branches.push({x1: x, y1: y, x2, y2});

            branchGenerator({
                x: x2,
                y: y2,
                length: length * 0.7,
                angle: angle - angleTurn,
                angleTurn: angleTurn,
                depth: depth - 1,
                branches: branches,
            });

            branchGenerator({
                x: x2,
                y: y2,
                length: length * 0.7,
                angle: angle + angleTurn,
                angleTurn: angleTurn,
                depth: depth - 1,
                branches: branches,
            });

            return branches;
        }


        const branch = branchGenerator({
            x: 400,
            y: 600,
            length: 160, // Ut.random(90, 100, true),
            angle: -90 * Math.PI / 180,
            angleTurn: 30 * Math.PI / 180,
            depth: 5,// Ut.random(4, 10, true),
        })


        gfx.updateContext({
            lineCap: "round", // "round" | "butt" | "square"
            lineJoin: "miter", // "round" | "bevel" | "miter"
            lineWidth: 10,
        })


        draw((/**@type {CanvasRenderingContext2D} */ ctx, /**@type {Graphic} */ gfx) => {

            for (let y = 0; y < branch.length; y++) {
                const line = branch[y];

                gfx.begin()
                gfx.line(line.x1, line.y1, line.x2, line.y2)
                gfx.stroke()

            }

        })


        return layers
    }



}


