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
import {LayerManager} from "rea/managers/LayerManager.js";
import {perlin2012} from "rea/tools/noises/perlin2012.js"

//perlin2012.seed(seed)
//perlin2012.simplex2(xin, yin)
//perlin2012.simplex3(xin, yin, zin)
//perlin2012.perlin2(x, y)
//perlin2012.perlin3(x, y, z)



const CSS = `
@layer page {
    @scope(#CellularAutomataScreen) {
        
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


export class CellularAutomataScreen extends ReaScreen {
    title = "Cellular Automata"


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





        function generateCave(width, height, coefficient = 0.4, math = { random: Math.random }) {
            let map = [];

            // 1. Ініціалізація шумом
            for (let y = 0; y < height; y++) {
                map[y] = [];
                for (let x = 0; x < width; x++) {
                    map[y][x] = math.random() < coefficient ? 1 : 0; // 1 = камінь, 0 = повітря
                    // map[y][x] = perlin2012.simplex2(x, y)
                }
            }

            function neighbours(x, y) {
                let n = 0;
                for (let yy = -1; yy <= 1; yy++)
                    for (let xx = -1; xx <= 1; xx++) {
                        if (xx === 0 && yy === 0) continue;
                        const nx = x + xx, ny = y + yy;
                        if (nx < 0 || ny < 0 || nx >= width || ny >= height) n++;
                        else n += map[ny][nx];
                    }
                return n;
            }

            // 2. 5 ітерацій еволюції
            for (let iteration = 0; iteration < 5; iteration++) {
                let newMap = JSON.parse(JSON.stringify(map));

                for (let y = 0; y < height; y++) {
                    for (let x = 0; x < width; x++) {
                        const count = neighbours(x, y);
                        if (count > 4) newMap[y][x] = 1;
                        else if (count < 4) newMap[y][x] = 0;
                    }
                }
                map = newMap;
            }

            return map;
        }

        const maze = generateCave(
            50,
            40,
            0.45, // coefficient
            // {random: () => this.rea.seed.random() }
        )

        const drawRoom = (gfx, x, y, cell, size = 10) => {
            if (cell) {
                gfx.rect(x * size, y * size, size, size, 'black');
            } else {
                gfx.rect(x * size, y * size, size, size, 'red');
            }
        }



        const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

        async function drawRoomAsync(gfx, x, y, cell, size = 10) {
            // await delay(1);
            drawRoom(gfx, x, y, cell, size);
        }

        async function drawAsync(cb) {
            await cb(layGame.ctx, layGame.gfx);
        }

        drawAsync(async (/** @type {CanvasRenderingContext2D} */ ctx, /** @type {Graphic} */ gfx) => {
            for (let y = 0; y < maze.length; y++) {
                const yCells = maze[y];
                for (let x = 0; x < yCells.length; x++) {
                    const cell = yCells[x];
                    // Не забудьте передать size, если функция drawRoom его ожидает
                    await drawRoomAsync(gfx, x, y, cell);
                }
            }
        });


        return layers
    }



}


