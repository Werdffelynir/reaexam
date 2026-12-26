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
    @scope(#SidewinderScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table
    span.button[style=width: 100px;][@on_back]: back
    span.button[style=width: 100px;][@on_redraw]: redraw
    h3[style=padding:10px;]: {{state.title}}
  div[-id=canvases]
`;


export class SidewinderScreen extends ReaScreen {
    title = "Sidewinder"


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
                on_redraw: (event, target) => {

                    const maze = this.sidewinder(20, 20)
                    this.reDraw(maze)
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

        if (event.code === "KeyR" || event.code === "Space") {
            const maze = this.sidewinder(20, 20)
            this.reDraw(maze)
        }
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
            width: window.innerWidth - 100,
            height: window.innerHeight - 100,
        })

        const layUI = layers.get('ui')
        const layGame = layers.get('game')
        const gfx = layGame.gfx
        const random = Math.random


        this.sidewinder = (width, height) => {
            const _maze = Array.from({length: height}, () =>
                Array.from({length: width}, () => ({ north: 1, east: 1 }))
            );

            for (let y = 0; y < height; y++) {
                let run = [];

                for (let x = 0; x < width; x++) {
                    run.push(x);

                    const atEasternBoundary = x === width - 1;
                    const atNorthernBoundary = y === 0;

                    const carveEast = !atEasternBoundary && (atNorthernBoundary || random() < 0.5);

                    if (carveEast) {
                        _maze[y][x].east = 0;
                    } else {
                        const member = run[Math.floor(random()*run.length)];
                        _maze[y][member].north = 0;
                        run = [];
                    }
                }
            }

            return _maze;
        }

        const drawRoom = (gfx, x, y, aroom, size = 30) => {
            if (aroom.east) {
                gfx.rect(x*size, y*size, size * 0.1, size, 'red');
            }
            if (aroom.north) {
                gfx.rect(x*size, y*size, size, size * 0.1, 'red');
            }
        }

        this.reDraw = (maze) => {
            gfx.clear()
            for (let y = 0; y < maze.length; y++) {
                const cells = maze[y];
                for (let x = 0; x < cells.length; x++) {
                    const cell = cells[x];
                    drawRoom(gfx, x, y, cell)
                }
            }
        }

        const maze = this.sidewinder(20, 12)

        this.reDraw(maze)

        // draw((/**@type {CanvasRenderingContext2D} */ ctx, /**@type {Graphic} */ gfx) => {
        //     for (let y = 0; y < maze.length; y++) {
        //         const cells = maze[y];
        //         for (let x = 0; x < cells.length; x++) {
        //             const cell = cells[x];
        //             drawRoom(gfx, x, y, cell)
        //         }
        //     }

        // })



        return layers
    }



}


