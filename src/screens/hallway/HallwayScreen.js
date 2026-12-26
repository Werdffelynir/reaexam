import {ReaScreen} from "rea/ReaScreen.js";
import {loadTexture} from "rea/web3d/Ut3D.js";
import {EventMouseType} from "rea/managers/MouseManager.js";
import {KEYS} from "rea/managers/KeyboardManager.js";


import {
    addLights,
    multiGLTFLoader,
    createRenderBundle,
    createSkyboxPanorama
} from "src/utils/basic.js";

import {PlayerControllerFlyMode} from "/src/modules/PlayerControl/PlayerControllerFlyMode.js";
import {Inventory} from "/src/core/managers/Inventory/Inventory.js";
import {InventoryUI} from "/src/core/managers/Inventory/InventoryUI.js";
import {PlayerStats} from "/src/core/managers/PlayerStats/PlayerStats.js";
import {Equipment} from "/src/core/managers/Equipment.js";
import {LevelManager} from "/src/core/managers/LevelManager.js";
import {InteractionManager} from "/src/core/managers/Interactable/InteractionManager.js";
import {DialogueSystemAdapter} from "/src/core/managers/Interactable/DialogueSystemAdapter.js";
import {DialogueManager} from "/src/components/dialogue/DialogueManager.js";


import {DIALOGUES} from "./dialogues.js";
import {NoteUIComponent} from "./NoteUIComponent.js";
import {InteractUIComponent} from "./InteractUIComponent.js";
import {REACORE_EVENTS} from "/src/core/ReaCore.js";
import {CursorUIComponent} from "./CursorUIComponent.js";
import {PlayerController} from "../../modules/PlayerControl/PlayerController.js";



const CSS = `
@layer page {
    @scope(#HallwayScreen) {
        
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



export class HallwayScreen extends ReaScreen {
    title = "Hallway"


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
        }
        // if (event.code === "KeyC") console.log(this)

        if (event.code === KEYS.Escape.code || event.code === KEYS.Tab.code) {

            // if (REA.uis.isVisible(this.noteUIComponent.id))
            //     REA.uis.hide(this.noteUIComponent.id)

            // if (REA.uis.isVisible(this.inventoryUI.id))
            //     REA.uis.hide(this.noteUIComponent.id)
        }

    }

    isCanUseMouseControlHandler () {
        // Movement control only if Mouse Button Right is PRESSED
        return this.loop.isPlayed && this.mouseInput.mouse.right
    }

    // Use this.mouseInput, {event, detail}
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

        if (this.renderer && this.scene && this.camera) {

            // if (this?.control && this.control?.enabled) {
            //     this.control.update(delta)
            // }


            this.statsInventoryUpdates(delta, iteration);


            if (this.playerController && this.levelManager) {

                // Movement control only if Mouse Button Right is PRESSED
                if (this.mouseInput.mouse.right){

                }
                this.playerController.update(delta);

                this.levelManager.update(this.playerController.body.position);

                if (!this.mouseInput.mouse.right) {

                    const prompt = this.interactionManager.update(delta);

                    if (this._lastPrompt !== prompt) {
                        this._lastPrompt = prompt
                        this.interactUI?.showPrompt(prompt)
                    }

                }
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

        // this.control = createCameraControl(renderer, scene, camera)
        // this.control = createCharacterControl(this.rea, renderer, scene, camera)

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

        // preloadRepository(this.renderer).then(repo => {
        //     console.log(repo)
        //     this.repository = repo;
        //
        //     this.initPlayerStatsInventoryUI()
        //     this.initWorld()
        // })
        multiGLTFLoader({
            "block_d_scene": "/src/repository/gltfs/block_d_scene.glb",
            // "block_d_scene": "/src/repository/gltfs/mor_hata_scene.glb",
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


        this.playerController = new PlayerController({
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


        this.dialogSystem = new DialogueSystemAdapter({
            rea: this.rea,
            eventBus: this.eventBus,
            // component: {}, // Balloon Component; if not set, the default sampler is used.
            dialogues: DIALOGUES,
            dialogueManager: new DialogueManager()
        })

        this.dialogSystem.manager.set("player", "Werdffelynir")
        // this.dialogSystem.start("Neighbor2", "start")

        this.setDemoItemsInventory()

        // UIs
        this.inventoryUI = new InventoryUI(this.rea)
        this.inventoryUI.create({
            stats: this.stats,
            equipment: this.equipment,
            inventory: this.inventory,
        })
        this.inventoryUI.mount(this.root)

        this.stats.forceUpdateStats()

        this.noteUI = new NoteUIComponent({rea: this.rea})
        this.interactUI = new InteractUIComponent({rea: this.rea})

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

        // UI Custom Cursor
        this.virtualCursor = new CursorUIComponent({
            rea: this.rea,
            interactionManager: this.interactionManager,
            canvas: this.renderer.domElement
        });
        this.eventBus.publish('cursor:enable');  // з'явиться в центрі
        // eventBus.publish('cursor:disable'); // зникне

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

        this.levelManager = new LevelManager(
            scene,
            this.playerController,
            this.interactionManager,
            this.eventBus)


        const blockD = this.repository.gltfs.block_d_scene["scene"]
        blockD.updateMatrixWorld(true);

        this.levelManager.loadLevel(blockD)


        this.eventBus.subscribe(REACORE_EVENTS.Note.open, data => {
            this.noteUI?.open(data);
        });

        this.playerController.root.position.set(0, 2, 0);

        scene.add(this.playerController.root);

        this.keyInput.onJustPress(this.keyInput.keymap.interact.codes[0], _ => {
            this.interactionManager.interact()
            // console.log("interact > items", this.interactionManager.items)
            // console.log("interact > currentTarget", this.interactionManager.currentTarget)
        })

        this.useReactionEvent()

        this.rendererRender();
    }

    setDemoItemsInventory() {
        // set data
        // this.inventory.add("switchboard_key")
        // this.inventory.add("sector_card_2")
        // this.inventory.add("crowbar")
        // this.inventory.add("hoodie")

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

        // this.rea.eventBus.subscribe(REACORE_EVENTS.UIDialogue.started, (payload) => {
        //     // activeModals.add('dialogue');
        //     // MouseLocker.unlock();
        //     console.log(555, payload)
        // });
        //
        // this.rea.eventBus.subscribe(REACORE_EVENTS.UIDialogue.hidden, (payload) => {
        //     console.log(666, payload)
        //     // activeModals.delete('dialogue');
        //     // if (activeModals.size === 0) {
        //     //     MouseLocker.requestLock(renderer.domElement);
        //     // }
        // });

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


// initPlayerStatsInventoryUI() {
//
//     this.stats = new PlayerStats(this.eventBus);
//     this.equipment = new Equipment(this.eventBus);
//     this.inventory = new Inventory(20, 5, this.eventBus);
//
//
//     this.eventBus.subscribe("tool:cutting", (data) => {
//         console.log("action > tool:cutting", data)
//     })
//     this.eventBus.subscribe("tool:toggleFlashlight", (data) => {
//         console.log("action > tool:toggleFlashlight", data)
//     })
//
//
//     // this.rea.eventBus.subscribe('note:open', data => {
//     //     MouseLocker.unlock(this.renderer.domElement)
//     //     this.loop.pause()
//     //
//     //     // this.rea.uis.show("interactUIComponent")
//     //     // this.interactUIComponent.state.set("messageBoxShow", true)
//     //
//     //     // this.interactUIComponent.setState("messageBoxShow", true)
//     //     // this.interactUIComponent.state.set("note", data)
//     //     this.noteUIComponent?.open(data);
//     //
//     // })
//
//     // set data
//     // this.inventory.add("switchboard_key")
//     // this.inventory.add("sector_card_2")
//     this.inventory.add("flashlight")
//     // this.inventory.add("crowbar")
//     this.inventory.add("cutter")
//     this.inventory.add("lite_dress")
//     this.inventory.add("sneakers")
//     // this.inventory.add("hoodie")
//
//     this.equipment.equipFromInventory(this.inventory, 8)
//     this.equipment.equipFromInventory(this.inventory, 9)
//
//     this.inventoryUI = new InventoryUI(this.rea)
//     this.inventoryUI.create({
//         stats: this.stats,
//         equipment: this.equipment,
//         inventory: this.inventory,
//     })
//     this.inventoryUI.mount(this.root)
//
//     this.context = {
//         stats: this.stats,
//         inventory: this.inventory,
//         equipment: this.equipment,
//         eventBus: this.eventBus,
//     };
//
//     this.statsInventoryUpdates = (delta, i) => {
//
//         // TODO: dev
//         if (i % 60 === 0) {
//             // this.stats.takeDamage(2)
//         }
//
//         if (i % 20 === 0) {
//             this.stats.update(delta)
//         }
//     }
//
// }
//
//
// initWorld00() {
//     const { renderer, scene, camera } = this;
//
//     MouseLocker.init(this.rea, this.renderer.domElement)
//
//
//     this.lights = addLights(scene, {
//         helpers: false,
//         hemi: true,
//         direct: false,
//     });
//
//
//     this.playerController = new PlayerControllerFlyMode({
//         camera: this.camera,
//         input: this.rea.keyInput.keys,
//         eventBus: this.rea.eventBus, // твій EventBus
//         bvh: null,
//         config: {
//             walkSpeed: 2.5,
//             runSpeed: 5.5,
//             crouchSpeed: 1.75,
//             standHeight: 1.8,
//             crouchHeight: 1.15
//         }
//     });
//
//     this.noteUIComponent = new NoteUIComponent({rea: this.rea})
//     this.interactUIComponent = new InteractUIComponent({rea: this.rea})
//
//     // return;
//     this.dialogSystem = new DialogueSystemAdapter({
//         rea: this.rea,
//         eventBus: this.eventBus,
//         // component: {}, // Balloon Component; if not set, the default sampler is used.
//         dialogues: DIALOGUES,
//         dialogueManager: new DialogueManager()
//     })
//
//     this.useReactionEvent()
//
//     this.dialogSystem.manager.set("player", "Werdffelynir")
//
//     this.interactionManager = new InteractionManager(
//         camera,
//         {
//             inventory: this.inventory,
//             dialogSystem: this.dialogSystem ,
//             ui: this.interactUIComponent,
//             player: {},
//             equipment: this.equipment,
//             stats: this.stats,
//         },
//         3
//     )
//
//
//     this.levelManager = new LevelManager(scene, this.playerController, this.interactionManager, this.eventBus)
//
//     const blockD = this.repository.gltfs.block_d_scene["scene"]
//     blockD.updateMatrixWorld(true);
//
//     this.levelManager.loadLevel(blockD)
//     this.playerController.root.position.set(0, 2, 0);
//
//     scene.add(this.playerController.root);
//     this.keyInput.onJustPress(this.keyInput.keymap.interact.codes[0], _ => {
//         if (MouseLocker.isLocked) {
//             this.interactionManager.interact()
//         }
//         // console.log("interact > items", this.interactionManager.items)
//         // console.log("interact > currentTarget", this.interactionManager.currentTarget)
//     })
//
//
//     MouseLocker.requestLock(renderer.domElement)
//
//
//
//     const activeModals = new Set();
//     this.activeModals = activeModals
//
//     this.rea.eventBus.subscribe(REACORE_EVENTS.Mouse.locked, () => {
//         this.loop.resume()
//         // this.closeAllUIs()
//     });
//     this.rea.eventBus.subscribe(REACORE_EVENTS.Mouse.free, () => {
//         this.loop.pause()
//     });
//
//     this.rea.eventBus.subscribe(REACORE_EVENTS.UI.opened, (payload) => {
//         activeModals.add(payload.id);
//         MouseLocker.unlock();
//     });
//
//     this.rea.eventBus.subscribe(REACORE_EVENTS.UI.closed, (payload) => {
//         activeModals.delete(payload.id);
//         if (activeModals.size === 0) {
//             MouseLocker.requestLock(renderer.domElement);
//         }
//     });
//
//     this.rea.eventBus.subscribe(REACORE_EVENTS.Note.open, data => {
//         this.noteUIComponent?.open(data);
//     });
//
//     this.rea.eventBus.subscribe(REACORE_EVENTS.UIDialogue.started, () => {
//         activeModals.add('dialogue');
//         MouseLocker.unlock();
//     });
//
//     this.rea.eventBus.subscribe(REACORE_EVENTS.UIDialogue.hidden, () => {
//         activeModals.delete('dialogue');
//         if (activeModals.size === 0) {
//             MouseLocker.requestLock(renderer.domElement);
//         }
//     });
//
//
//     this.rendererRender();
// }
//


// const canvas = renderer.domElement;
// canvas.addEventListener('click', () => {
//     if (document.pointerLockElement !== canvas) {
//         canvas.requestPointerLock();
//     }
// });
// initWorld0(models) {
//     const { renderer, scene } = this;
//
//     this.lights = addLights(scene, {
//         helpers: false,
//         hemi: true,
//         direct: false,
//     });
//
//     scene.add(models.blockd.scene);
//     models.blockd.scene.updateMatrixWorld(true);
//
//     const mergedGeometry = new StaticGeometryGenerator(models.blockd.scene).generate();
//     const bvh = mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);
//
//
//
//     this.playerController = new PlayerControllerFlyMode({
//         camera: this.camera,
//         input: this.rea.keyInput.keys,
//         eventBus: this.rea.eventBus, // твій EventBus
//         bvh,
//         config: {
//             walkSpeed: 3.5,
//             runSpeed: 7.5,
//             crouchSpeed: 1.75,
//             standHeight: 1.8,
//             crouchHeight: 1.15
//         }
//     });
//
//
//     this.playerController.root.position.set(0, 2, 0);
//     scene.add(this.playerController.root);
//
//     // Коли буде 3D-модель персонажа:
//     // this.playerController.attachModel(models.hero.scene, models.hero.animations);
//
//     // У циклі рендеру:
//     // this.playerController.update(dt);
//
//     // В обробнику миші:
//     // this.playerController.onMouseMove(dx, dy);
//
//
//     // this.player = this.createPlayer();
//     // this.player.position.set(0, 2, 0);
//     // scene.add(this.player);
//     //
//     //
//
//     const canvas = renderer.domElement;
//     canvas.addEventListener('click', () => {
//         if (document.pointerLockElement !== canvas) {
//             canvas.requestPointerLock();
//         }
//     });
//
//     this.rendererRender();
// }
//
//
// createPlayer () {
//     const player = new THREE.Group();
//     const body = new THREE.Group();
//     const head = new THREE.Group();
//
//     head.position.set(0, 1.7, 0);
//     player.add(body)
//     player.add(head)
//
//     this.camera.position.set(0, 0, 0);
//     head.add(this.camera)
//
//     player.name = "Player"
//     body.name = "Body"
//     head.name = "Head"
//
//     return player;
// }

