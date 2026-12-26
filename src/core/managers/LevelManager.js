import * as THREE from 'three';
import { StaticGeometryGenerator, MeshBVH } from 'three-mesh-bvh';

import { DoorInteractable } from './Interactable/DoorInteractable.js';
import { PickupInteractable } from './Interactable/PickupInteractable.js';
import { DialogInteractable } from './Interactable/DialogInteractable.js';
import { UsableInteractable } from './Interactable/UsableInteractable.js';
import { SwitchInteractable } from './Interactable/SwitchInteractable.js';
import { ContainerInteractable } from './Interactable/ContainerInteractable.js';
import {ItemDatabase} from "./Items/ItemDatabase.js";
import {REACORE_EVENTS} from "../ReaCore.js";


export class LevelManager {
    constructor(scene, playerController, interactionManager = null, eventBus = null) {
        this.scene = scene;
        this.playerController = playerController;
        this.interactionManager = interactionManager;
        this.eventBus = eventBus;

        this.levelId = null;
        this.currentLevelRoot = null;
        this.mergedGeometry = null;

        this.triggers = [];             // { id, box, once, triggered, inside, data }
        this.doors = new Map();         // id -> DoorInteractable
        this.pickups = new Map();       // id -> { mesh, interactable }
        this.spawnPoints = new Map();   // name -> THREE.Vector3
        this.switches = new Map();      // id -> SwitchInteractable
        this.containers = new Map();    // id -> ContainerInteractable
        this.usables = new Map();       // id -> UsableInteractable

        // Стан рівня для збереження (SaverManager)
        this.state = {
            pickedIds: new Set(),
            openedDoors: new Set(),
            unlockedDoors: new Set(),
            triggeredIds: new Set(),
            usedIds: new Set(),
            switches: {},               // { [id]: boolean }
            containers: {}              // { [id]: { isLocked, isOpen, items } }
        };
    }

    loadLevel(levelScene, { levelId = 'level_1', spawnName = 'SPAWN_default', fallbackSpawn = new THREE.Vector3(0, 2, 0) } = {}) {
        this.unloadCurrentLevel();

        this.levelId = levelId;
        this.currentLevelRoot = levelScene;
        this.scene.add(this.currentLevelRoot);
        this.currentLevelRoot.updateMatrixWorld(true);

        const colliderMeshes = this._parseScene(this.currentLevelRoot);

        // Будуємо BVH зі статичної геометрії COL_
        if (colliderMeshes.length > 0) {
            const generator = new StaticGeometryGenerator(colliderMeshes);
            generator.attributes = ['position', 'normal'];
            this.mergedGeometry = generator.generate();

            const bvh = new MeshBVH(this.mergedGeometry);
            this.mergedGeometry.boundsTree = bvh;

            const spawnPoint = this.spawnPoints.get(spawnName) || fallbackSpawn;

            this.playerController.setLevel(bvh, spawnPoint, Array.from(this.doors.values()));
        }

        // Якщо дані збереження вже завантажені раніше — застосовуємо їх до сцени
        this._applySavedState();
        this.eventBus?.publish(REACORE_EVENTS.Level.loaded, { levelId });
    }

    _parseScene(root) {
        const colliderMeshes = [];

        root.traverse((obj) => {
            if (obj.name.startsWith('SPAWN_')) {
                const pos = new THREE.Vector3();
                obj.getWorldPosition(pos);
                this.spawnPoints.set(obj.name, pos);
                if (obj.isMesh) obj.visible = false;
                return;
            }

            if (obj.name.startsWith('TRG_')) {
                obj.visible = false;
                const box = new THREE.Box3().setFromObject(obj);
                this.triggers.push({
                    id: obj.name,
                    box,
                    once: Boolean(obj.userData.once),
                    triggered: false,
                    inside: false,
                    data: obj.userData
                });
                return;
            }

            if (obj.name.startsWith('INT_') || obj.name.startsWith('COL_INT_')) {
                this._registerInteractive(obj);
            }

            if (obj.isMesh && (obj.name.startsWith('COL_') || obj.name.startsWith('INT_COL_'))) {
                if (obj.userData.type === 'door') return; // <--- ДОДАЙ ЦЕЙ РЯДОК
                if (obj.userData.invisible) obj.visible = false;
                colliderMeshes.push(obj);
            }

            // if (obj.isMesh && (obj.name.startsWith('COL_') || obj.name.startsWith('INT_COL_'))) {
            //     if (obj.userData.invisible) obj.visible = false;
            //     colliderMeshes.push(obj);
            // }
        });

        return colliderMeshes;
    }

    //
    // _parseSceneOLD(root) {
    //     const colliderMeshes = [];
    //
    //     root.traverse((obj) => {
    //         // 1. Точки спавну (Empty або Mesh з префіксом SPAWN_)
    //         if (obj.name.startsWith('SPAWN_')) {
    //             const pos = new THREE.Vector3();
    //             obj.getWorldPosition(pos);
    //             this.spawnPoints.set(obj.name, pos);
    //             if (obj.isMesh) obj.visible = false;
    //             return;
    //         }
    //
    //         if (!obj.isMesh) return;
    //
    //         // 2. Статична колізія рівня
    //         if (obj.name.startsWith('COL_')) {
    //             if (obj.userData.invisible) obj.visible = false;
    //             colliderMeshes.push(obj);
    //         }
    //
    //         // 3. Інтерактивні об'єкти
    //         else if (obj.name.startsWith('INT_')) {
    //             this._registerInteractive(obj);
    //         }
    //
    //         // 4. Тригер-зони (невидимі бокси)
    //         else if (obj.name.startsWith('TRG_')) {
    //             obj.visible = false; // Тригер не має рендеритись
    //             const box = new THREE.Box3().setFromObject(obj);
    //             this.triggers.push({
    //                 id: obj.name,
    //                 box,
    //                 once: Boolean(obj.userData.once),
    //                 triggered: false,
    //                 inside: false,
    //                 data: obj.userData
    //             });
    //         }
    //     });
    //
    //     return colliderMeshes;
    // }

    _registerInteractive(obj) {
        if (!this.interactionManager) return;
        const type = obj.userData.type;
        const id = obj.name;

        if (type === 'door') {
            const door = new DoorInteractable(obj, {
                isLocked: Boolean(obj.userData.locked),
                requiredKey: obj.userData.key || null,
                openAngle: obj.userData.openAngle ?? Math.PI / 2
            });
            // Перехоплюємо interact, щоб фіксувати стан дверей для сейвів
            const origInteract = door.interact.bind(door);
            door.interact = (ctx) => {
                origInteract(ctx);
                if (!door.isLocked) this.state.unlockedDoors.add(id);
                if (door.isOpen) this.state.openedDoors.add(id);
                else this.state.openedDoors.delete(id);
            };

            this.doors.set(id, door);
            this.interactionManager.register(door);
        }

        else if (type === 'pickup') {
            const pickup = new PickupInteractable(obj, {
                itemId: obj.userData.itemId,
                itemName: obj.userData.itemName,
                onPickup: (item) => {
                    this.state.pickedIds.add(id);
                    this.pickups.delete(id);
                    this.interactionManager.unregister(item);
                    obj.removeFromParent();
                }
            });
            this.pickups.set(id, { mesh: obj, interactable: pickup });
            this.interactionManager.register(pickup);
        }

        else if (type === 'npc') {
            this.interactionManager.register(new DialogInteractable(obj, {
                npcName: obj.userData.npcName || 'Незнайомець',
                dialogId: obj.userData.dialogId,
                dialogNode: obj.userData.dialogNode || 'start'
            }));
        }

        else if (type === 'note') {
            const noteItem = ItemDatabase.get(obj.userData.itemId);
            if (!noteItem) {
                console.warn(`[LevelManager] Записку з itemId "${obj.userData.itemId}" не знайдено для об'єкта ${id}`);
                return;
            }

            const noteInteractable = new UsableInteractable(obj, {
                prompt: obj.userData.prompt || `Прочитати: ${noteItem.title}`,
                oneShot: false, // Записку на столі можна перечитувати скільки завгодно разів
                onUse: () => {
                    this.eventBus?.publish(REACORE_EVENTS.Note.open, noteItem);
                }
            });

            this.usables.set(id, noteInteractable);
            this.interactionManager.register(noteInteractable);
        }

        else if (type === 'usable') {
            const usable = new UsableInteractable(obj, {
                prompt: obj.userData.prompt || 'Використати',
                oneShot: Boolean(obj.userData.oneShot),
                onUse: (ctx) => {
                    if (usable.oneShot) this.state.usedIds.add(id);

                    this.eventBus?.publish(REACORE_EVENTS.Level.usableActivated, { id, data: obj.userData, ctx });
                }
            });
            this.usables.set(id, usable);
            this.interactionManager.register(usable);
        }

        else if (type === 'switch') {
            const leverMesh = obj.userData.movingPart ? obj.getObjectByName(obj.userData.movingPart) : null;
            const sw = new SwitchInteractable(obj, {
                isOn: Boolean(obj.userData.isOn),
                targetId: obj.userData.targetId || null,
                oneShot: Boolean(obj.userData.oneShot),
                promptOn: obj.userData.promptOn || 'switch on',
                promptOff: obj.userData.promptOff || 'switch off',
                axis: obj.userData.axis || 'x',
                angleOn: obj.userData.angleOn ?? Math.PI / 4,
                angleOff: obj.userData.angleOff ?? -Math.PI / 4,
                movingMesh: leverMesh,
                onToggle: (isOn, targetId, ctx) => {
                    this.state.switches[id] = isOn;
                    this.eventBus?.publish(REACORE_EVENTS.Interactable.switchToggled, { id, isOn, targetId, data: obj.userData, ctx });
                }
            });
            this.switches.set(id, sw);
            this.interactionManager.register(sw);
        }

        else if (type === 'container') {
            const lidMesh = obj.userData.lidPart ? obj.getObjectByName(obj.userData.lidPart) : null;
            // userData.items у Blender можна задавати JSON-рядком або масивом
            const rawItems = typeof obj.userData.items === 'string'
                ? JSON.parse(obj.userData.items)
                : (obj.userData.items || []);

            const container = new ContainerInteractable(obj, {
                id,
                title: obj.userData.title || 'Ящик',
                items: structuredClone(rawItems),
                isLocked: Boolean(obj.userData.locked),
                requiredKey: obj.userData.key || null,
                requiredTool: obj.userData.tool || null,
                promptOpen: obj.userData.prompt || 'Обшукати',
                lidMesh,
                axis: obj.userData.axis || 'x',
                openAngle: obj.userData.openAngle ?? -Math.PI / 2,
                onUnlock: (c) => {
                    this._syncContainerState(c);
                },
                onOpen: (c, ctx) => {
                    this._syncContainerState(c);

                    // TODO BUG!!!!
                    this.eventBus?.publish(REACORE_EVENTS.UIContainer.opened, {
                        id: c.id,
                        title: c.title,
                        items: c.items,
                        onUpdate: () => this._syncContainerState(c), // UI викликає після зміни луту
                        ctx
                    });
                }
            });
            this.containers.set(id, container);
            this.interactionManager.register(container);
        }
    }

    // Викликати щокадру в головному циклі, передаючи позицію гравця
    update(playerPosition) {
        if (!this.currentLevelRoot || !playerPosition) return;

        for (const trg of this.triggers) {
            if (trg.once && trg.triggered) continue;

            const isNowInside = trg.box.containsPoint(playerPosition);

            // Гравець щойно увійшов у зону
            if (isNowInside && !trg.inside) {
                trg.inside = true;
                trg.triggered = true;
                if (trg.once) this.state.triggeredIds.add(trg.id);

                this.eventBus?.publish(REACORE_EVENTS.Trigger.enter, { id: trg.id, data: trg.data });
                if (trg.data.type) {
                    this.eventBus?.publish(`trigger:${trg.data.type}:enter`, { id: trg.id, data: trg.data });
                }
            }
            // Гравець вийшов із зони
            else if (!isNowInside && trg.inside) {
                trg.inside = false;
                this.eventBus?.publish(REACORE_EVENTS.Trigger.exit, { id: trg.id, data: trg.data });
                if (trg.data.type) {
                    this.eventBus?.publish(`trigger:${trg.data.type}:exit`, { id: trg.id, data: trg.data });
                }
            }
        }
    }

    _syncContainerState(container) {
        this.state.containers[container.id] = {
            isLocked: container.isLocked,
            isOpen: container.isOpen,
            items: structuredClone(container.items)
        };
    }

    _applySavedState() {
        // 1. Підібрані предмети
        for (const id of this.state.pickedIds) {
            const entry = this.pickups.get(id);
            if (entry) {
                this.interactionManager?.unregister(entry.interactable);
                entry.mesh.removeFromParent();
                this.pickups.delete(id);
            }
        }

        // 2. Двері та дверцята щитків
        for (const [id, door] of this.doors) {
            if (this.state.unlockedDoors.has(id)) door.isLocked = false;
            if (this.state.openedDoors.has(id)) {
                door.isOpen = true;
                door.targetY = door.closedY + door.openAngle;
                door.mesh.rotation.y = door.targetY;
                door.box?.makeEmpty();
            }
        }

        // 3. Одноразові тригери
        for (const trg of this.triggers) {
            if (this.state.triggeredIds.has(trg.id)) {
                trg.triggered = true;
            }
        }

        // 4. Одноразові usable
        for (const id of this.state.usedIds) {
            const usable = this.usables.get(id);
            if (usable) usable.used = true;
        }

        // 5. Вимикачі / рубильники
        for (const [id, isOn] of Object.entries(this.state.switches)) {
            const sw = this.switches.get(id);
            if (sw) sw.setStateImmediate(isOn);
        }

        // 6. Ящики / контейнери
        for (const [id, saved] of Object.entries(this.state.containers)) {
            const container = this.containers.get(id);
            if (container) container.setStateImmediate(saved);
        }
    }

    exportData() {
        // Перед експортом актуалізуємо стан усіх контейнерів на випадок, якщо гравець щойно переклав лут у UI
        for (const container of this.containers.values()) {
            this._syncContainerState(container);
        }

        return {
            levelId: this.levelId,
            pickedIds: Array.from(this.state.pickedIds),
            openedDoors: Array.from(this.state.openedDoors),
            unlockedDoors: Array.from(this.state.unlockedDoors),
            triggeredIds: Array.from(this.state.triggeredIds),
            usedIds: Array.from(this.state.usedIds),
            switches: { ...this.state.switches },
            containers: structuredClone(this.state.containers)
        };
    }

    importData(data) {
        if (!data) return;
        this.state.pickedIds = new Set(data.pickedIds || []);
        this.state.openedDoors = new Set(data.openedDoors || []);
        this.state.unlockedDoors = new Set(data.unlockedDoors || []);
        this.state.triggeredIds = new Set(data.triggeredIds || []);
        this.state.usedIds = new Set(data.usedIds || []);
        this.state.switches = data.switches ? { ...data.switches } : {};
        this.state.containers = data.containers ? structuredClone(data.containers) : {};

        if (this.currentLevelRoot) {
            this._applySavedState();
        }
    }

    unloadCurrentLevel() {
        this.interactionManager?.clear();
        this.triggers = [];
        this.doors.clear();
        this.pickups.clear();
        this.spawnPoints.clear();
        this.switches.clear();
        this.containers.clear();
        this.usables.clear();

        if (this.mergedGeometry) {
            this.mergedGeometry.boundsTree = null;
            this.mergedGeometry.dispose();
            this.mergedGeometry = null;
        }

        if (this.currentLevelRoot) {
            this.scene.remove(this.currentLevelRoot);
            this._disposeHierarchy(this.currentLevelRoot);
            this.currentLevelRoot = null;
        }
    }

    _disposeHierarchy(root) {
        root.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.geometry?.dispose();

            const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of materials) {
                if (!mat) continue;
                for (const val of Object.values(mat)) {
                    if (val?.isTexture) val.dispose();
                }
                mat.dispose();
            }
        });
    }
}






// _applySavedState() {
//     // 1. Видаляємо вже підібрані предмети
//     for (const id of this.state.pickedIds) {
//         const entry = this.pickups.get(id);
//         if (entry) {
//             this.interactionManager?.unregister(entry.interactable);
//             entry.mesh.removeFromParent();
//             this.pickups.delete(id);
//         }
//     }
//
//     // 2. Відновлюємо стан дверей (відімкнені/відчинені)
//     for (const [id, door] of this.doors) {
//         if (this.state.unlockedDoors.has(id)) door.isLocked = false;
//         if (this.state.openedDoors.has(id)) {
//             door.isOpen = true;
//             door.targetY = door.closedY + door.openAngle;
//             door.mesh.rotation.y = door.targetY;
//             door.box?.makeEmpty();
//         }
//     }
//
//     // 3. Позначаємо одноразові тригери як вже відпрацьовані
//     for (const trg of this.triggers) {
//         if (this.state.triggeredIds.has(trg.id)) {
//             trg.triggered = true;
//         }
//     }
// }
//
// // --- Контракт для твого SaverManager ---
// exportData() {
//     return {
//         levelId: this.levelId,
//         pickedIds: Array.from(this.state.pickedIds),
//         openedDoors: Array.from(this.state.openedDoors),
//         unlockedDoors: Array.from(this.state.unlockedDoors),
//         triggeredIds: Array.from(this.state.triggeredIds)
//     };
// }
//
// importData(data) {
//     if (!data) return;
//     this.state.pickedIds = new Set(data.pickedIds || []);
//     this.state.openedDoors = new Set(data.openedDoors || []);
//     this.state.unlockedDoors = new Set(data.unlockedDoors || []);
//     this.state.triggeredIds = new Set(data.triggeredIds || []);
//
//     if (this.currentLevelRoot) {
//         this._applySavedState();
//     }
// }



// else if (type === 'npc') {
//     this.interactionManager.register(new DialogInteractable(obj, {
//         npcName: obj.userData.npcName || 'Незнайомець',
//         dialogId: obj.userData.dialogId
//     }));
// }

// else if (type === 'usable') {
//     this.interactionManager.register(new UsableInteractable(obj, {
//         prompt: obj.userData.prompt || 'Використати',
//         oneShot: Boolean(obj.userData.oneShot),
//         onUse: (ctx) => this.eventBus?.publish('level:usableActivated', { id, data: obj.userData, ctx })
//     }));
// }
