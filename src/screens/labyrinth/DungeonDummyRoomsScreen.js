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
    @scope(#DungeonDummyRoomsScreen) {
        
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


export class DungeonDummyRoomsScreen extends ReaScreen {
    title = "Dungeon Rooms"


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



        function dungeonRooms(w, h, roomsCount = 8) {
          const map = Array.from({length:h},()=>Array(w).fill(1));
          const rooms = [];

          // 1. кімнати
          for (let i = 0; i < roomsCount; i++) {
            const rw = 4 + Math.floor(Math.random()*6);
            const rh = 4 + Math.floor(Math.random()*6);
            const rx = Math.floor(Math.random()*(w-rw-2))+1;
            const ry = Math.floor(Math.random()*(h-rh-2))+1;

            rooms.push({x:rx,y:ry,w:rw,h:rh});

            for (let y=ry; y<ry+rh; y++)
              for (let x=rx; x<rx+rw; x++)
                map[y][x] = 0;
          }

          // 2. коридори
          for (let i = 1; i < rooms.length; i++) {
            const r1 = rooms[i-1];
            const r2 = rooms[i];

            const x1 = r1.x + (r1.w/2 | 0);
            const y1 = r1.y + (r1.h/2 | 0);
            const x2 = r2.x + (r2.w/2 | 0);
            const y2 = r2.y + (r2.h/2 | 0);

            // горизонтальний
            for (let x = Math.min(x1,x2); x <= Math.max(x1,x2); x++)
              map[y1][x] = 0;

            // вертикальний
            for (let y = Math.min(y1,y2); y <= Math.max(y1,y2); y++)
              map[y][x2] = 0;
          }

          return map;
        }




        const maze = dungeonRooms(50, 30)

        const drawRoom = (gfx, x, y, cell, size = 20) => {
            if (cell) {
                gfx.rect(x * size, y * size, size, size, 'black');
            } else {
                gfx.rect(x * size, y * size, size, size, 'red');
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


