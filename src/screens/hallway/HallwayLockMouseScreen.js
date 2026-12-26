import {ReaScreen} from "rea/ReaScreen.js";
import {ReaComponent} from "rea/ReaComponent.js";
import {REA_EVENTS} from "rea/Rea.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";
import {EventMouseType} from "rea/managers/MouseManager.js";
import {KEYS} from "rea/managers/KeyboardManager.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import { MeshBVH, StaticGeometryGenerator } from 'three-mesh-bvh';


import {
    createCameraControl,
    addLights,
    multiGLTFLoader,
    createRenderBundle,
    createCharacterControl, createSkyboxPanorama
} from "src/utils/basic.js";

import {MouseLocker} from "/src/core/managers/MouseLocker.js";
import {PlayerControllerFlyMode} from "/src/modules/PlayerControl/PlayerControllerFlyMode.js";
import {Inventory} from "/src/core/managers/Inventory/Inventory.js";
import {InventoryUI} from "/src/core/managers/Inventory/InventoryUI.js";
import {PlayerStats} from "/src/core/managers/PlayerStats/PlayerStats.js";
import {Equipment} from "/src/core/managers/Equipment.js";
import {LevelManager} from "/src/core/managers/LevelManager.js";
import {InteractionManager} from "/src/core/managers/Interactable/InteractionManager.js";
import {DialogueSystemAdapter} from "/src/core/managers/Interactable/DialogueSystemAdapter.js";
import {DialogueManager} from "/src/components/dialogue/DialogueManager.js";
import {EventsMouseLockerSystemComposer} from "/src/core/managers/EventsMouseLockerSystemComposer.js";



import {DIALOGUES} from "./dialogues.js";
import {NoteUIComponent} from "./NoteUIComponent.js";
import {InteractUIComponent} from "./InteractUIComponent.js";
import {REACORE_EVENTS} from "/src/core/ReaCore.js";



const CSS = `
@layer page {
    @scope(#HallwayLockMouseScreen) {
        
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



export class HallwayLockMouseScreen extends ReaScreen {
    title = "Hallway LockMouse"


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
        if (event.code === "KeyV") {
            this.loop.toggle()
            if (!this.loop.isPlayed) MouseLocker.unlock()
        }

        if (event.code === KEYS.Escape.code || event.code === KEYS.Tab.code) {
        }
    }

    isCanUseMouseControlHandler () {
        return this.loop.isPlayed && MouseLocker.isLocked
    }

    eventMouse(event, detail) {

        if (event.type === EventMouseType.Click) {
            if (!this.loop.isPlayed && !this._firstStart) {
                this._firstStart = true
                this.loop.start()
            }
        }

        if (this.isCanUseMouseControlHandler() && event.type === EventMouseType.Mousemove) {
            this.playerController?.onMouseMove?.(event.movementX, event.movementY)
        }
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

        this.systemsComposer?.destroy()

        this.rea.uis.hide(this.noteUI.id)
        this.rea.uis.hide(this.interactUI.id)
    }


    render() {
        document.title = this.title

        this.createRender()
        this.createObjects()

        this.rendererRender()
    }


    _tweens = new Map()

    update(delta, iteration) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }

        if (this.renderer && this.scene && this.camera && MouseLocker.isLocked) {

            if (this?.control && this.control?.enabled) {
                this.control.update(delta)
            }


            this.statsInventoryUpdates(delta, iteration);


            if (this.playerController && this.levelManager) {
                this.playerController.update(delta);

                const prompt = this.interactionManager.update(delta);

                if (this._lastPrompt !== prompt) {
                    this._lastPrompt = prompt
                    this.interactUIComponent?.showPrompt(prompt)
                }
                this.levelManager.update(this.playerController.body.position);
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
            width: this.rea.config.width,
            height: this.rea.config.height,
        })
        renderer.domElement.style.width = "100%"
        renderer.domElement.style.height = "100%"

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

        multiGLTFLoader({
            "block_d_scene": "/src/repository/gltfs/block_d_scene.glb",
        }).then((models) => {

            this.repository = {gltfs: models};

            this.initWorldSystemComposer()
            this.initWorld(models)
        })
    }

    initWorldSystemComposer() {

        // Systems
        this.stats = new PlayerStats(this.eventBus);
        this.equipment = new Equipment(this.eventBus);
        this.inventory = new Inventory(20, 5, this.eventBus);

        this.dialogSystem = new DialogueSystemAdapter({
            rea: this.rea,
            eventBus: this.eventBus,
            // component: {}, // Balloon Component; if not set, the default sampler is used.
            dialogues: DIALOGUES,
            dialogueManager: new DialogueManager()
        })
        this.dialogSystem.manager.set("player", "Werdffelynir")


        this.setDemoItemsInventory()

        // UIs
        this.inventoryUI = new InventoryUI(this.rea)
        this.inventoryUI.create({
            stats: this.stats,
            equipment: this.equipment,
            inventory: this.inventory,
        })
        this.inventoryUI.mount(this.root)
        this.stats._emitChange()

        this.noteUI = new NoteUIComponent({rea: this.rea})
        this.interactUI = new InteractUIComponent({rea: this.rea})

        this.playerController = new PlayerControllerFlyMode({
            camera: this.camera,
            input: this.rea.keyInput.keys,
            eventBus: this.rea.eventBus,
            bvh: null,
            config: {
                walkSpeed: 2.5,
                runSpeed: 5.5,
                crouchSpeed: 1.75,
                standHeight: 1.8,
                crouchHeight: 1.15
            }
        });

        this.interactionManager = new InteractionManager(
            this.camera,
            {
                inventory: this.inventory,
                dialogSystem: this.dialogSystem ,
                ui: this.interactUI,
                player: {},
                equipment: this.equipment,
                stats: this.stats,
            },
            3
        )

        this.systemsComposer = new EventsMouseLockerSystemComposer({
            rea: this.rea,
            renderer: this.renderer,
            noteUI: this.noteUI,
        })

        this.statsInventoryUpdates = (delta, i) => {
            // TODO: dev
            if (i % 60 === 0) {
                // this.stats.takeDamage(2)
            }
            if (i % 20 === 0) {
                this.stats.update(delta)
            }
        }
    }

    initWorld(models) {
        const { renderer, scene, camera } = this;

        // sky_cloudy_400_100.jpg sky_1k512.png
        loadTexture("/src/repository/textures/sky/sky_cloudy_400_100.jpg").then(tex=>{
            createSkyboxPanorama({
                renderer,
                scene,
                panoramaTexture: tex
            })
        })

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        });

        this.systemsComposer.setup()

        this.levelManager = new LevelManager(
            scene,
            this.playerController,
            this.interactionManager,
            this.eventBus)


        const blockD = this.repository.gltfs.block_d_scene["scene"]
        blockD.updateMatrixWorld(true);

        this.levelManager.loadLevel(blockD)

        this.playerController.root.position.set(0, 2, 0);

        scene.add(this.playerController.root);

        this.keyInput.onJustPress(this.keyInput.keymap.interact.codes[0], _ => {
            if (MouseLocker.isLocked) {
                this.interactionManager.interact()
            }
            // console.log("interact > items", this.interactionManager.items)
            // console.log("interact > currentTarget", this.interactionManager.currentTarget)
        })


        this.useReactionEvent()

        this.rendererRender();
    }

    setDemoItemsInventory() {

        this.inventory.add("flashlight")
        this.inventory.add("cutter")
        this.inventory.add("lite_dress")
        this.inventory.add("sneakers")

        this.equipment.equipFromInventory(this.inventory, 8)
        this.equipment.equipFromInventory(this.inventory, 9)
    }


    useReactionEvent() {

        this.rea.eventBus.subscribe(REACORE_EVENTS.Inventory.changed, ({ id, data, ctx }) => {
            this.inventoryUI.fillSlots()
        })

        this.rea.eventBus.subscribe(REACORE_EVENTS.Level.usableActivated, ({ id, data, ctx }) => {
            console.log('usableActivated', { id, data, ctx })

            // 1. Вимикач: перемикає видимість або світло цільового об'єкта у сцені
            // if (data.target) {
            //     const targetObj = levelManager.currentLevelRoot?.getObjectByName(data.target);
            //     if (targetObj) {
            //         targetObj.visible = !targetObj.visible;
            //     }
            // }
            // // 2. Ящик / схованка: додає предмет в інвентар
            // if (data.giveItem && ctx.inventory) {
            //     ctx.inventory.add(data.giveItem, data.count || 1);
            //     ctx.ui?.showMessage(`Отримано: ${data.giveItem}`);
            // }
            // // 3. Щиток: відмикає вказані двері
            // if (data.unlockDoor) {
            //     const door = levelManager.doors.get(data.unlockDoor);
            //     if (door) {
            //         door.isLocked = false;
            //         levelManager.state.unlockedDoors.add(data.unlockDoor);
            //         ctx.ui?.showMessage('Живлення відновлено, двері відімкнено');
            //     }
            // }
        });
    }

}
