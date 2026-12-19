import {ReaScreen} from "rea/ReaScreen.js";
import {ReaComponent} from "/rea/ReaComponent.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "/rea/managers/MouseManager.js";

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
import {preloadRepository} from "/src/repository/preloadRepository.js";
import {DialogueSystemAdapter} from "/src/core/managers/Interactable/DialogueSystemAdapter.js";
import {DialogueManager} from "/src/components/dialogue/DialogueManager.js";
import {DialogInteractable} from "/src/core/managers/Interactable/DialogInteractable.js";



const CSS = `
@layer page {
    @scope(#CollisionControlScreen) {
        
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



export class CollisionControlScreen extends ReaScreen {
    title = "Collision Control"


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
        if (event.code === "KeyV") this.loop.toggle()
        // if (event.code === "KeyC") console.log(this)

        if (event.code === "Tab") {

            if (REA.uis.isVisible(this.noteUIComponent.id))
                REA.uis.hide(this.noteUIComponent.id)

            // if (REA.uis.isVisible(this.inventoryUI.id))
            //     REA.uis.hide(this.noteUIComponent.id)
        }

    }

    isCanUseMouseControlHandler () {
        // this?.control && this.control?.enabled &&
        const uiClosed1 = this.noteUIComponent && !this.rea.uis.isVisible(this.noteUIComponent.id)
        const uiClosed2 = this.inventoryUI && !this.inventoryUI.getState("isBagOpened")

        return this.loop.isPlayed
    }
    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {

        // if (this.isCanUseMouseControlHandler()) {
        //    this.handleHeadMouse?.(event, detail);
        // }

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

            if (this?.control && this.control?.enabled) {
                this.control.update(delta)
            }


            // this.statsInventoryUpdates(delta, iteration);

            if (this.playerController)
                this.playerController.update(delta);

            // if (this.playerController && this.levelManager) {
            //     this.playerController.update(delta);
            //
            //     const prompt = this.interactionManager.update(delta);
            //
            //     if (this._lastPrompt !== prompt) {
            //         this._lastPrompt = prompt
            //         this.interactUIComponent["showPrompt"](prompt)
            //         // console.log()
            //         // this.interactUIComponent.setState("prompt", prompt)
            //         // console.log("prompt", prompt)
            //     }
            //
            //
            //     this.levelManager.update(this.playerController.body.position);
            // }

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
            "block_d_scene": "/src/repository/gltfs/landscape400_river.glb",
        }).then((models) => {

            this.repository = {gltfs: models};

            // this.initPlayerStatsInventoryUI(models)
            this.initWorld0()
        })
    }

    initPlayerStatsInventoryUI() {

        this.stats = new PlayerStats(this.eventBus);
        this.equipment = new Equipment(this.eventBus);
        this.inventory = new Inventory(20, 5, this.eventBus);
        MouseLocker.init(this.rea, this.renderer.domElement)

        this.eventBus.subscribe("tool:cutting", (data) => {
            console.log("action > tool:cutting", data)
        })
        this.eventBus.subscribe("tool:toggleFlashlight", (data) => {
            console.log("action > tool:toggleFlashlight", data)
        })


        this.rea.eventBus.subscribe('note:open', data => {
            MouseLocker.unlock(this.renderer.domElement)
            this.loop.pause()

            // this.rea.uis.show("interactUIComponent")
            // this.interactUIComponent.state.set("messageBoxShow", true)

            // this.interactUIComponent.setState("messageBoxShow", true)
            // this.interactUIComponent.state.set("note", data)
            this.noteUIComponent?.open(data);

        })

        // set data
        // this.inventory.add("switchboard_key")
        // this.inventory.add("sector_card_2")
        this.inventory.add("flashlight")
        // this.inventory.add("crowbar")
        this.inventory.add("cutter")
        this.inventory.add("lite_dress")
        this.inventory.add("sneakers")
        // this.inventory.add("hoodie")

        this.equipment.equipFromInventory(this.inventory, 8)
        this.equipment.equipFromInventory(this.inventory, 9)

        this.inventoryUI = new InventoryUI(this.rea)
        this.inventoryUI.create({
            stats: this.stats,
            equipment: this.equipment,
            inventory: this.inventory,
        })
        this.inventoryUI.mount(this.root)

        this.context = {
            stats: this.stats,
            inventory: this.inventory,
            equipment: this.equipment,
            eventBus: this.eventBus,
        };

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


    initWorld() {
        const { renderer, scene, camera } = this;

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        });

        // sky_cloudy_400_100.jpg sky_1k512.png
        // loadTexture("/src/repository/textures/sky/sky_cloudy_400_100.jpg").then(tex=>{
        //     createSkyboxPanorama({
        //         renderer, scene,
        //         panoramaTexture: tex
        //     })
        // })

        this.playerController = new PlayerControllerFlyMode({
            camera: this.camera,
            input: this.rea.keyInput.keys,
            eventBus: this.rea.eventBus, // твій EventBus
            bvh: null,
            config: {
                walkSpeed: 2.5,
                runSpeed: 5.5,
                crouchSpeed: 1.75,
                standHeight: 1.8,
                crouchHeight: 1.15
            }
        });

        // TODO: make ReaComponent
        this.noteUIComponent = ReaComponent.make({
            id: "NoteUIComponent",
            template: `
            div.noteBox[-id=noteBox]
              div.note
                div.table
                  i.left: {{state.note.name}}
                  i.right: {{state.note.description}}
                br
                h3: {{state.note.title}}
                br
                div.text: {{state.note.text}}
                br
                div.table
                  i.left: {{state.note.author}}
                  i.right: {{state.note.date}}
            `,
            css: `
            #NoteUIComponent{
              position: absolute;
              z-index: 666;
            }
            .noteBox{
              width: 600px;
              height: fit-content;
              background: var(--cc18);
              color: var(--cc1);
              position: absolute;
              left: calc(50vw - 300px);
              top: 20vh;
            }
            .noteBox .note{padding: 10px}
            .noteBox .note h3{text-wrap: balance;}
            .noteBox .note .text{
              text-wrap: pretty;
              overflow-wrap: break-word;
              hyphens: auto;
            }
            
            `,
            state: {
                isOpen: false,
                note: {
                    name: "",
                    description: "",
                    title: "",
                    text: "",
                    author: "",
                    date: ""
                }
            },
            methods: {
                open(noteItem) {
                    for (const [key, val] of Object.entries(noteItem)) {
                        this.setState(`note.${key}`, val || "");
                    }
                    this.setState("isOpen", true);
                    REA.uis.show(this.id)
                },

                close() {
                    this.state.set("isOpen", false);
                    REA.uis.hide(this.id)
                }
            }
        });

        this.rea.uis.register(this.noteUIComponent.id, this.noteUIComponent.root)



        this.interactUIComponent = ReaComponent.make({
            id: "InteractUIComponent",
            template: `
            div
              div.pointBox
                div.point
              div.promptBox
                div.prompt: {{state.prompt}}
              div.toastBox
                div.toast: {{state.toast}}
            `,
            css: `
            #interactUIComponent{
              position: absolute;
              z-index: 666;
              top: 0;
            }
            .pointBox{
              position: absolute;
              top: calc(50vw - 2px);
              left: calc(50vh - 2px);
            }
            .point{
              width: 4px;
              height: 4px;
              background: var(--cc1);
            }
            .promptBox{
              width: max-content;
              position: absolute;
              top: calc(50vw - 10px);
              left: calc(50vh - -20px);
              color: var(--cc1);
            }
            `,
            state: {
                prompt: "",
                toast: ""
            },
            methods: {
                showPrompt(message) {
                    const formatted = message ? ` [ ${message} ] ` : "";
                    if (this.state.prompt !== formatted) {
                        this.state.set("prompt", formatted);
                    }
                },

                showMessage(message, duration = 2500) {
                    clearTimeout(this._toastTimer);
                    this.state.set("toast", message);

                    this._toastTimer = setTimeout(() => {
                        this.state.set("toast", "");
                    }, duration);
                }
            }
            // state: {
            //     prompt: "Hello",
            //     note: {}
            // },
            // methods: {
            //     showMessage (message) {
            //         console.log("showMessage ???? ", message)
            //     },
            //     showPrompt (message) {
            //         if (this.state.prompt !== message) {
            //             if (message) message = ` [ ${message} ] `
            //             this.state.set("prompt", message)
            //         }
            //     },
            // }
        });

        // this.interactUIComponent.onState("messageBoxShow", show => {
        //     if (show) this.interactUIComponent.element("messageBox").style.display = "block"
        //     else this.interactUIComponent.element("messageBox").style.display = "none"
        //     console.log("show ???? ", show)
        // })
        // this.interactUIComponent.setState("messageBoxShow", false)

        this.rea.uis.register("interactUIComponent", this.interactUIComponent.root)
        this.rea.uis.show("interactUIComponent")

        // return;
        this.dialogSystem = new DialogueSystemAdapter({
            rea: this.rea,
            eventBus: this.eventBus,
            // component: {},
            dialogues: DIALOGUES,
            dialogueManager: new DialogueManager()
        })

        this.rea.eventBus.subscribe('dialogue:started', _ => {
            MouseLocker.unlock(renderer.domElement)
        })
        this.rea.eventBus.subscribe('dialogue:hided', _ => {
            MouseLocker.requestLock(renderer.domElement)
            this.loop.resume()
        })

        this.useReactionEvent()

        this.dialogSystem.manager.set("player", "Werdffelynir")

        this.interactionManager = new InteractionManager(
            camera,
            {
                inventory: this.inventory,
                dialogSystem: this.dialogSystem ,
                ui: this.interactUIComponent,
                player: {},
                equipment: this.equipment,
                stats: this.stats,
            },
            3
        )


        this.levelManager = new LevelManager(scene, this.playerController, this.interactionManager, this.eventBus)

        const blockD = this.repository.gltfs.block_d_scene.scene
        blockD.updateMatrixWorld(true);

        this.levelManager.loadLevel(blockD)
        this.playerController.root.position.set(0, 2, 0);

        scene.add(this.playerController.root);

        MouseLocker.requestLock(renderer.domElement)
        // const canvas = renderer.domElement;
        // canvas.addEventListener('click', () => {
        //     if (document.pointerLockElement !== canvas) {
        //         canvas.requestPointerLock();
        //     }
        // });

        // TODO:
        this.keyInput.onJustPress(this.keyInput.keymap.interact.codes[0], _ => {

            this.interactionManager.interact()

            console.log("interact > items", this.interactionManager.items)
            console.log("interact > currentTarget", this.interactionManager.currentTarget)

            if (this.interactionManager.currentTarget instanceof DialogInteractable) {
                this.loop.pause()
            }
        })

        this.rendererRender();
    }

    initWorld0(models) {
        const { renderer, scene } = this;

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        });

        const locationScene = this.repository.gltfs.block_d_scene.scene
        scene.add(locationScene);

        const colliderMeshes = [];

        // all with name of "COL_"
        locationScene.traverse((child) => {
            if (child.isMesh && child.name.startsWith('COL_')) {
                colliderMeshes.push(child);
            }
        });

        locationScene.updateMatrixWorld(true);

        const generator = new StaticGeometryGenerator(colliderMeshes);
        const mergedGeometry = generator.generate();

        const bvh = mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);

        // locationScene.updateMatrixWorld(true);
        // const mergedGeometry = new StaticGeometryGenerator(locationScene).generate();
        // const bvh = mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);



        this.playerController = new PlayerControllerFlyMode({
            camera: this.camera,
            input: this.rea.keyInput.keys,
            eventBus: this.rea.eventBus, // твій EventBus
            bvh,
            config: {
                walkSpeed: 3.5,
                runSpeed: 7.5,
                crouchSpeed: 1.75,
                standHeight: 1.8,
                crouchHeight: 1.15
            }
        });


        this.playerController.root.position.set(0, 2, 0);
        scene.add(this.playerController.root);

        // Коли буде 3D-модель персонажа:
        // this.playerController.attachModel(models.hero.scene, models.hero.animations);

        // У циклі рендеру:
        // this.playerController.update(dt);

        // В обробнику миші:
        // this.playerController.onMouseMove(dx, dy);


        // this.player = this.createPlayer();
        // this.player.position.set(0, 2, 0);
        // scene.add(this.player);
        //
        //
        
        const canvas = renderer.domElement;

        canvas.addEventListener('click', () => {
            if (document.pointerLockElement !== canvas) {
                canvas.requestPointerLock();
            }
        });

        this.rendererRender();
    }


    createPlayer () {
        const player = new THREE.Group();
        const body = new THREE.Group();
        const head = new THREE.Group();

        head.position.set(0, 1.7, 0);
        player.add(body)
        player.add(head)

        this.camera.position.set(0, 0, 0);
        head.add(this.camera)

        player.name = "Player"
        body.name = "Body"
        head.name = "Head"

        return player;
    }


    useReactionEvent() {
        this.rea.eventBus.subscribe('level:usableActivated', ({ id, data, ctx }) => {

            console.log('useReactionEvent:level:usableActivated', { id, data, ctx })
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
