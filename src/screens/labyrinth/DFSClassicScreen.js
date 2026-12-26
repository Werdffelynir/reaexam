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
    @scope(#DFSClassicScreen) {
        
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


export class DFSClassicScreen extends ReaScreen {
    title = "DFS Classic"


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

        function generateMaze(w, h, start = [0, 0]) {
            const maze = Array.from({ length: h }, () =>
                Array.from({ length: w }, () => ({ visited: false, walls: [1, 1, 1, 1] }))
            );

            const dirs = [
                [-1, 0, 0, 2],  // left
                [0, -1, 1, 3],  // up
                [1, 0,  2, 0],  // right
                [0, 1,  3, 1],  // down
            ];

            function carve(x, y) {
                maze[y][x].visited = true;

                dirs.sort(() => Math.random() - 0.5);

                for (const [dx, dy, wallA, wallB] of dirs) {
                    const nx = x + dx;
                    const ny = y + dy;

                    if (ny >= 0 && ny < h && nx >= 0 && nx < w && !maze[ny][nx].visited) {
                        maze[y][x].walls[wallA] = 0;
                        maze[ny][nx].walls[wallB] = 0;
                        carve(nx, ny);
                    }
                }
            }

            carve(start[0], start[1]);
            return maze;
        }

        const maze = generateMaze(18, 8, [0, 0])

        const drawRoom = (gfx, x, y, walls, size = 50) => {
            const offsets = walls.map((c, i) =>  c * 10)

            gfx.rect(x*size, y*size, size, size, 'red');
            gfx.rect(x*size+offsets[0], y*size+offsets[1], size-offsets[2]-offsets[0], size-offsets[3]-offsets[1], 'black');
        }

        draw((/**@type {CanvasRenderingContext2D} */ ctx, /**@type {Graphic} */ gfx) => {

            for (let y = 0; y < maze.length; y++) {
                const yRooms = maze[y];
                for (let x = 0; x < yRooms.length; x++) {
                    const cell = yRooms[x];
                    drawRoom(gfx, x, y, cell.walls)
                }
            }

        })



        return layers
    }



}


