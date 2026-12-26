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
    @scope(#BinaryTreeMazeScreen) {
        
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


export class BinaryTreeMazeScreen extends ReaScreen {
    title = "Binary Tree Maze"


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



        function binaryTreeMaze(w, h) {
            const maze = [];

            for (let y = 0; y < h; y++) {

                maze[y] = [];

                for (let x = 0; x < w; x++) {
                    const north = y > 0;
                    const east = x < w - 1;

                    if (north && east) {
                        maze[y][x] = Math.random() < 0.55 ? "N" : "E";
                    } else if (north) {
                        maze[y][x] = "N";
                    } else if (east) {
                        maze[y][x] = "E";
                    }
                }
            }

            return maze;
        }



        const maze = binaryTreeMaze(20, 20)

        const drawRoom = (gfx, x, y, cell, size = 25) => {
            if (cell === "E") {
                gfx.rect(x*size, y*size, size * 0.1, size, 'red');
            }
            if (cell === "N") {
                gfx.rect(x*size, y*size, size, size * 0.1, 'red');
            }
        }

        draw((/**@type {CanvasRenderingContext2D} */ ctx, /**@type {Graphic} */ gfx) => {

            for (let y = 0; y < maze.length; y++) {

                const cells = maze[y];

                for (let x = 0; x < cells.length; x++) {
                    const cell = cells[x];
                    drawRoom(gfx, x, y, cell)
                }
            }
        })



        return layers
    }



}


