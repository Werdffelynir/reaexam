import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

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
    createCharacterControl} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {EventMouseType} from "rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#CollisionBuildScreen) {
        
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


export class CollisionBuildScreen extends ReaScreen {
    title = "Collision Build"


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
        if (event.code === "Space") this.loop.toggle()
        // if (event.code === "KeyC") console.log(this)

    }


    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {
        this.handleHeadMouse?.(event, detail);

        if (event.type === EventMouseType.Mousemove) {

            this.onMouseMove?.(event.movementX, event.movementY)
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
    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }

        if (this.renderer && this.scene && this.camera) {

            if (this?.control && this.control?.enabled) {
                this.control.update(delta)
            }

            this.updateMovement?.(delta);
            this.updateCameraLook?.(delta)

            this.rendererRender()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle({
            grid: false,
        })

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
        multiGLTFLoader({
            "blockd": "/src/repository/gltfs/block_d_scene.glb",
        }).then((models) => {
            this.repository = models;
            this.initWorld(models)
        })
    }

    initWorld(models) {
        const { renderer, scene } = this;

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        });

        scene.add(models.blockd.scene);
        models.blockd.scene.updateMatrixWorld(true);

        const mergedGeometry = new StaticGeometryGenerator(models.blockd.scene).generate();
        const bvh = mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);

        this.player = this.createPlayer();
        this.player.position.set(0, 2, 0);
        scene.add(this.player);

        const radius = 0.35;
        const capsule = new THREE.Line3();
        const _offset = new THREE.Vector3();
        const keys = this.rea.keyInput.keys;

        const _ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
        this.canStand = () => {
            _ray.origin.copy(this.player.position).add(_offset.set(0, 0.5, 0));
            const hit = bvh.raycastFirst(_ray);
            return !hit || hit.distance > 1.35; // 0.5 + 1.35 = 1.85м (вільний простір для повного зросту 1.8м)
        };

        this.movePlayer = (moveVec) => {
            // const height = (keys.c || keys.ctrl) ? 1.15 : 1.8;
            const height = this.isCrouching ? 1.15 : 1.8;

            // 1. Синхронізація без створення нових об'єктів
            capsule.start.copy(this.player.position).add(_offset.set(0, radius, 0));
            capsule.end.copy(this.player.position).add(_offset.set(0, height - radius, 0));

            // 2. Колізія
            const grounded = moveWithStepUp(bvh, capsule, radius, moveVec, 0.3);

            // 3. Повернення позиції
            this.player.position.copy(capsule.start).sub(_offset.set(0, radius, 0));
            return grounded;
        };

        const canvas = renderer.domElement;
        canvas.addEventListener('click', () => {
            if (document.pointerLockElement !== canvas) {
                canvas.requestPointerLock();
            }
        });

        this.createPlayerMovement();
        this.createMouseLook();
        this.rendererRender();
    }

    createPlayerMovement() {
        const player = this.player;
        const head = player.getObjectByName("Head");
        const KEYS = this.rea.keyInput.keys;

        const forwardDir = new THREE.Vector3();
        const rightDir = new THREE.Vector3();
        const moveVec = new THREE.Vector3();
        const vel = new THREE.Vector3();
        const upAxis = new THREE.Vector3(0, 1, 0);

        const moveSpeed = 3.5;
        const gravity = -9.6;
        let velocityY = 0;
        let bob = 0;

        this.updateMovement = (dt) => {
            // 1. Оновлюємо стан присідання (враховуючи стелю)
            this.isCrouching = Boolean(KEYS.c || KEYS.ctrl) || (this.isCrouching && !this.canStand());

            forwardDir.set(0, 0, -1).applyAxisAngle(upAxis, player.rotation.y);
            rightDir.set(1, 0, 0).applyAxisAngle(upAxis, player.rotation.y);

            moveVec.set(0, 0, 0);
            if (KEYS.forward) moveVec.add(forwardDir);
            if (KEYS.backward) moveVec.sub(forwardDir);
            if (KEYS.right) moveVec.add(rightDir);
            if (KEYS.left) moveVec.sub(rightDir);

            // 2. Використовуємо this.isCrouching замість KEYS.c
            const speed = this.isCrouching ? moveSpeed * 0.5 : (KEYS.shift ? moveSpeed * 2.5 : moveSpeed);
            if (moveVec.lengthSq() > 0) moveVec.normalize().multiplyScalar(speed);

            vel.lerp(moveVec, Math.min(1, dt * 15));
            moveVec.copy(vel).multiplyScalar(dt);

            if (KEYS.r) velocityY = moveSpeed;
            else if (KEYS.f) velocityY = -moveSpeed;
            else velocityY += gravity * dt;
            moveVec.y = velocityY * dt;

            const grounded = this.movePlayer(moveVec);
            if (grounded && velocityY < 0) velocityY = 0;

            const isMoving = grounded && (vel.x * vel.x + vel.z * vel.z > 0.1);
            bob = isMoving ? bob + dt * speed * 3 : 0;

            // 3. І тут замість KEYS.c ставимо this.isCrouching
            const targetY = (this.isCrouching ? 1.05 : 1.7) + Math.sin(bob) * 0.03;
            head.position.y = THREE.MathUtils.lerp(head.position.y, targetY, Math.min(1, dt * 12));
        };
    }



    createMouseLook() {
        const player = this.player;
        const head = player.getObjectByName("Head");

        const sensitivity = 0.0022;
        const smoothness = 20;
        const maxPitch = Math.PI / 2 - 0.05;

        let targetYaw = player.rotation.y;
        let targetPitch = head.rotation.x;

        // 1. Викликати у вашому обробнику миші, передаючи зміщення (movementX, movementY)
        this.onMouseMove = (dx, dy) => {
            targetYaw -= dx * sensitivity;
            targetPitch = THREE.MathUtils.clamp(targetPitch - dy * sensitivity, -maxPitch, maxPitch);
        };

        // 2. Викликати в основному циклі (update) для плавного повороту
        this.updateCameraLook = (dt) => {
            const factor = 1 - Math.exp(-smoothness * dt);
            player.rotation.y = THREE.MathUtils.lerp(player.rotation.y, targetYaw, factor);
            head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, targetPitch, factor);
        };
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


}

const _box = new THREE.Box3();
const _seg = new THREE.Line3();
const _triPt = new THREE.Vector3();
const _capPt = new THREE.Vector3();
const _delta = new THREE.Vector3();

// 1. Базова колізія (повертає true, якщо персонаж на землі)
export function collideCapsule(bvh, segment, radius) {
    let grounded = false;
    _seg.copy(segment);

    _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end);
    _box.min.addScalar(-radius);
    _box.max.addScalar(radius);

    bvh.shapecast({
        intersectsBounds: (box) => box.intersectsBox(_box),
        intersectsTriangle: (tri) => {
            const dist = tri.closestPointToSegment(_seg, _triPt, _capPt);
            if (dist < radius) {
                _delta.subVectors(_capPt, _triPt).normalize();
                const push = radius - dist;
                _seg.start.addScaledVector(_delta, push);
                _seg.end.addScaledVector(_delta, push);

                _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end);
                _box.min.addScalar(-radius);
                _box.max.addScalar(radius);

                if (_delta.y > 0.7) grounded = true;
            }
        }
    });

    segment.copy(_seg);
    return grounded;
}


export function moveWithStepUp(bvh, segment, radius, moveVec, stepHeight = 0.3) {
    const startY = segment.start.y;

    // Піднімаємо капсулу на висоту сходинки
    segment.start.y += stepHeight;
    segment.end.y += stepHeight;

    // Рухаємо вперед
    segment.start.add(moveVec);
    segment.end.add(moveVec);

    // Виштовхуємо зі стін на новій висоті
    collideCapsule(bvh, segment, radius);

    // Опускаємо вниз на висоту сходинки і ставимо на підлогу
    segment.start.y -= stepHeight;
    segment.end.y -= stepHeight;
    const grounded = collideCapsule(bvh, segment, radius);

    // Плавне згладжування підйому (щоб камера не стрибала різко)
    const diffY = segment.start.y - startY;
    if (diffY > 0 && diffY <= stepHeight) {
        segment.start.y = THREE.MathUtils.lerp(startY, segment.start.y, 0.35);
        segment.end.y = segment.start.y + (1.8 - radius * 2); // 1.8 = зріст
    }

    return grounded;
}




// const arr = new THREE.ArrowHelper(
//     new THREE.Vector3(0, 0, -1),
//     new THREE.Vector3(0, 1.5,0),
//     3,
//     new THREE.Color('#c733dd'),
//     0.1,
//     0.1
// )
// player.add(arr)
// 2. Рух + Step-Up (викликати у твоєму update)


// createPlayerMovement00() {
//     const player = this.player;
//     const head = player.getObjectByName("Head");
//     const KEYS = this.rea.keyInput.keys;
//
//     const forwardDir = new THREE.Vector3();
//     const rightDir = new THREE.Vector3();
//     const moveVec = new THREE.Vector3();
//     const vel = new THREE.Vector3();
//     const upAxis = new THREE.Vector3(0, 1, 0);
//
//     const moveSpeed = 3.5;
//     const gravity = -9.6;
//     let velocityY = 0;
//     let bob = 0;
//
//     this.updateMovement = (dt) => {
//         forwardDir.set(0, 0, -1).applyAxisAngle(upAxis, player.rotation.y);
//         rightDir.set(1, 0, 0).applyAxisAngle(upAxis, player.rotation.y);
//
//         moveVec.set(0, 0, 0);
//         if (KEYS.forward) moveVec.add(forwardDir);
//         if (KEYS.backward) moveVec.sub(forwardDir);
//         if (KEYS.right) moveVec.add(rightDir);
//         if (KEYS.left) moveVec.sub(rightDir);
//
//         const speed = KEYS.c ? moveSpeed * 0.5 : (KEYS.shift ? moveSpeed * 2.5 : moveSpeed);
//         if (moveVec.lengthSq() > 0) moveVec.normalize().multiplyScalar(speed);
//
//         vel.lerp(moveVec, Math.min(1, dt * 15));
//         moveVec.copy(vel).multiplyScalar(dt);
//
//         if (KEYS.r) velocityY = moveSpeed;
//         else if (KEYS.f) velocityY = -moveSpeed;
//         else velocityY += gravity * dt;
//         moveVec.y = velocityY * dt;
//
//         const grounded = this.movePlayer(moveVec);
//         if (grounded && velocityY < 0) velocityY = 0;
//
//         const isMoving = grounded && (vel.x * vel.x + vel.z * vel.z > 0.1);
//         bob = isMoving ? bob + dt * speed * 3 : 0;
//         const targetY = (KEYS.c ? 1.05 : 1.7) + Math.sin(bob) * 0.03;
//         head.position.y = THREE.MathUtils.lerp(head.position.y, targetY, Math.min(1, dt * 12));
//     };
// }


// createPlayerMovement_LAST() {
//     const player = this.player;
//     const head = player.getObjectByName("Head");
//     const KEYS = this.rea.keyInput.keys;
//
//     const forwardDir = new THREE.Vector3();
//     const rightDir = new THREE.Vector3();
//     const moveVec = new THREE.Vector3();
//     const vel = new THREE.Vector3(); // Поточна швидкість для інерції
//     const upAxis = new THREE.Vector3(0, 1, 0);
//
//     const moveSpeed = 3.5;
//     const gravity = -9.6;
//     let velocityY = 0;
//     let bob = 0;
//
//     this.updateMovement = (dt) => {
//         forwardDir.set(0, 0, -1).applyAxisAngle(upAxis, player.rotation.y);
//         rightDir.set(1, 0, 0).applyAxisAngle(upAxis, player.rotation.y);
//
//         // 1. Цільовий напрямок
//         moveVec.set(0, 0, 0);
//         if (KEYS.forward) moveVec.add(forwardDir);
//         if (KEYS.backward) moveVec.sub(forwardDir);
//         if (KEYS.right) moveVec.add(rightDir);
//         if (KEYS.left) moveVec.sub(rightDir);
//
//         const speed = KEYS.c ? moveSpeed * 0.5 : (KEYS.shift ? moveSpeed * 2.5 : moveSpeed);
//         if (moveVec.lengthSq() > 0) moveVec.normalize().multiplyScalar(speed);
//
//         // 2. Легка інерція розгону/зупинки
//         vel.lerp(moveVec, Math.min(1, dt * 15));
//         moveVec.copy(vel).multiplyScalar(dt);
//
//         // 3. Гравітація / політ
//         if (KEYS.r) velocityY = moveSpeed;
//         else if (KEYS.f) velocityY = -moveSpeed;
//         else velocityY += gravity * dt;
//         moveVec.y = velocityY * dt;
//
//         // 4. Колізія
//         const grounded = this.movePlayer(moveVec);
//         if (grounded && velocityY < 0) velocityY = 0;
//
//         // 5. Присідання (KEYS.c) + легке покачування
//         const isMoving = grounded && vel.lengthSq() > 0.1;
//         bob = isMoving ? bob + dt * speed * 3 : 0;
//         const targetY = (KEYS.c ? 1.05 : 1.7) + (isMoving ? Math.sin(bob) * 0.03 : 0);
//         head.position.y = THREE.MathUtils.lerp(head.position.y, targetY, Math.min(1, dt * 12));
//     };
// }
//
//
//
// createPlayerMovement_BIG() {
//     const player = this.player;
//     const head = player.children[1]; // Камера всередині head
//     const KEYS = this.rea.keyInput.keys;
//
//     const forwardDir = new THREE.Vector3();
//     const rightDir = new THREE.Vector3();
//     const targetVel = new THREE.Vector3();
//     const currentVel = new THREE.Vector3(); // Поточна швидкість для інерції
//     const moveVec = new THREE.Vector3();
//     const upAxis = new THREE.Vector3(0, 1, 0);
//
//     const moveSpeed = 3.5;
//     const gravity = -9.6;
//     let velocityY = 0;
//     let grounded = false;
//
//     // Параметри присідання та покачування
//     const standEyeY = 1.7;
//     const crouchEyeY = 1.05;
//     let currentEyeY = standEyeY;
//     let bobTimer = 0;
//
//     this.updateMovement = (dt) => {
//         const isCrouching = Boolean(KEYS.c || KEYS.ctrl); // Присідання на C або Ctrl
//
//         // 1. Вектор бажаного руху
//         forwardDir.set(0, 0, -1).applyAxisAngle(upAxis, player.rotation.y);
//         rightDir.set(1, 0, 0).applyAxisAngle(upAxis, player.rotation.y);
//
//         targetVel.set(0, 0, 0);
//         if (KEYS.forward) targetVel.add(forwardDir);
//         if (KEYS.backward) targetVel.sub(forwardDir);
//         if (KEYS.right) targetVel.add(rightDir);
//         if (KEYS.left) targetVel.sub(rightDir);
//
//         if (targetVel.lengthSq() > 0) {
//             let speed = moveSpeed;
//             if (isCrouching) speed *= 0.5;
//             else if (KEYS.shift) speed *= 2.2;
//             targetVel.normalize().multiplyScalar(speed);
//         }
//
//         // 2. Дуже легка інерція розгону та зупинки (коефіцієнт 18 = чуйно, але без ривків)
//         const accelFactor = 1 - Math.exp(-18 * dt);
//         currentVel.lerp(targetVel, accelFactor);
//
//         moveVec.copy(currentVel).multiplyScalar(dt);
//
//         // 3. Гравітація / Політ
//         if (KEYS.r) velocityY = moveSpeed;
//         else if (KEYS.f) velocityY = -moveSpeed;
//         else velocityY += gravity * dt;
//         moveVec.y = velocityY * dt;
//
//         // 4. Колізія
//         grounded = this.movePlayer(moveVec);
//         if (grounded && velocityY < 0) velocityY = 0;
//
//         // 5. Плавне присідання + легке покачування голови (Head Bob)
//         const targetEyeY = isCrouching ? crouchEyeY : standEyeY;
//         currentEyeY = THREE.MathUtils.lerp(currentEyeY, targetEyeY, 1 - Math.exp(-12 * dt));
//
//         const horizSpeed = Math.hypot(currentVel.x, currentVel.z);
//         if (grounded && horizSpeed > 0.2) {
//             bobTimer += dt * (horizSpeed * 2.8);
//             const bobOffsetY = Math.sin(bobTimer) * 0.035;        // Вертикальне покачування
//             const bobOffsetX = Math.cos(bobTimer * 0.5) * 0.025;  // Легке гойдання вбік
//             head.position.set(bobOffsetX, currentEyeY + bobOffsetY, 0);
//         } else {
//             // Плавне повернення в центр при зупинці
//             bobTimer = 0;
//             head.position.x = THREE.MathUtils.lerp(head.position.x, 0, 1 - Math.exp(-10 * dt));
//             head.position.y = currentEyeY;
//         }
//     };
// }
//
//
// createPlayerMovement_NICE() {
//     const player = this.player;
//     const KEYS = this.rea.keyInput.keys;
//
//     const forwardDir = new THREE.Vector3();
//     const rightDir = new THREE.Vector3();
//     const moveVec = new THREE.Vector3();
//     const upAxis = new THREE.Vector3(0, 1, 0);
//
//     const moveSpeed = 3.5;
//     const gravity = -9.6;
//     let velocityY = 0;
//
//     this.updateMovement = (dt) => {
//         // Напрямки вперед і вправо відносно поточного повороту гравця
//         forwardDir.set(0, 0, -1).applyAxisAngle(upAxis, player.rotation.y);
//         rightDir.set(1, 0, 0).applyAxisAngle(upAxis, player.rotation.y);
//
//         // Збираємо вектор горизонтального руху
//         moveVec.set(0, 0, 0);
//         if (KEYS.forward) moveVec.add(forwardDir);
//         if (KEYS.backward) moveVec.sub(forwardDir);
//         if (KEYS.right) moveVec.add(rightDir);
//         if (KEYS.left) moveVec.sub(rightDir);
//
//         // Нормалізуємо, щоб діагональний рух не був швидшим за прямий
//         if (moveVec.lengthSq() > 0) {
//             const currentSpeed = KEYS.shift ? moveSpeed * 2.5 : moveSpeed;
//             moveVec.normalize().multiplyScalar(currentSpeed * dt);
//         }
//
//         // Політ вгору/вниз або гравітація
//         if (KEYS.r) {
//             velocityY = moveSpeed;
//         } else if (KEYS.f) {
//             velocityY = -moveSpeed;
//         } else {
//             velocityY += gravity * dt;
//         }
//         moveVec.y = velocityY * dt;
//
//         // Рух + колізії зі стінами та підлогою
//         const grounded = this.movePlayer(moveVec);
//         if (grounded && velocityY < 0) {
//             velocityY = 0;
//         }
//     };
// }
//
//
// createPlayerMovement_TURNMOUSE() {
//     const player = this.player;
//     const KEYS = this.rea.keyInput.keys;
//
//     const moveDirection = new THREE.Vector3();
//     const moveVec = new THREE.Vector3();
//
//     const moveSpeed = 3.5;
//     const turnSpeed = 2.0;
//     const gravity = -9.6;
//     let velocityY = 0;
//
//     this.updateMovement = (dt) => {
//         // Повороти
//         if (KEYS.left) player.rotation.y += turnSpeed * dt;
//         if (KEYS.right) player.rotation.y -= turnSpeed * dt;
//
//         // Вектор горизонтального руху за цей кадр
//         moveDirection.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y);
//         const currentSpeed = KEYS.shift ? moveSpeed * 2.5 : moveSpeed;
//
//         moveVec.set(0, 0, 0);
//         if (KEYS.forward) moveVec.addScaledVector(moveDirection, currentSpeed * dt);
//         if (KEYS.backward) moveVec.addScaledVector(moveDirection, -currentSpeed * dt);
//
//         // Політ вгору/вниз або гравітація
//         if (KEYS.r) {
//             velocityY = moveSpeed;
//         } else if (KEYS.f) {
//             velocityY = -moveSpeed;
//         } else {
//             velocityY += gravity * dt;
//         }
//         moveVec.y = velocityY * dt;
//
//         // Рух + колізії зі стінами та підлогою
//         const grounded = this.movePlayer(moveVec);
//         if (grounded && velocityY < 0) {
//             velocityY = 0; // Скидаємо швидкість падіння, коли стоїмо на підлозі
//         }
//     };
// }
        // const geom = new THREE.BufferGeometry().setFromPoints([
        //     capsule.start,
        //     capsule.end,
        // ])
        // const mate = new THREE.LineBasicMaterial({color: 0x88ee44})
        // const player = new THREE.Line(geom, mate);
    // ctrl() {
    //     // Configured map scene
    //     //
    //     //
    //     this.terrain = models.collision_world.scene.children[0]
    //     this.terrain.name  = "collision_world"
    //     // BoundsTree
    //     //
    //     //
    //     if (!this.terrain.geometry.boundsTree) {
    //         this.terrain.geometry.computeBoundsTree();
    //     }
    //     this.terrain.updateMatrixWorld(true);
    //     //
    //     scene.add(this.terrain)
    //     //
    //     // Player
    //     //
    //     const player = this.createNPC(0, 2, 0)
    //     scene.add(player)
    //     this.player = player
    //     this.head = player.getObjectByName("head")
    //     this.head.add(camera)
    //     //
    //     this.ctrl()
    //     const KEYS = this.keyInput.keys; // {forward: true|false, backward, left, right, jump, }
    //     const player = this.player;
    //     this.controller = new BVHCharacterController({
    //         object: player,
    //         input: KEYS,
    //         camera: this.camera,
    //         eventBus: this.rea.eventBus,
    //         colliderRoot: this.terrain,
    //         options: {
    //             rotateToMovement: true,
    //             radius: 0.4,
    //             height: 1.8,
    //             speed: 5,
    //             gravity: -20,
    //             jumpSpeed: 7,
    //             physicsSteps: 5,
    //             coyoteTime: 0.1
    //         }
    //     });
    // }
    // createNPC (x= 0, y= 0, z= 0) {
    //     const g = new THREE.BoxGeometry(0.3, 1.8, 0.2)
    //     const faceG = new THREE.BoxGeometry(0.5, 0.10, 0.2)
    //     const m = new THREE.MeshBasicMaterial({color: new THREE.Color('#bbc37c')})
    //     const mesh = new THREE.Mesh(g, m)
    //     const faceMesh = new THREE.Mesh(faceG, m)
    //     const arr = new THREE.ArrowHelper( new THREE.Vector3(0, 0, -1), mesh.position.clone().add(new THREE.Vector3(0,0.5,0)), 5, new THREE.Color('#c733dd'), 0.1, 0.1, 0.25 )
    //     g.translate( 0, y/2, 0)
    //     mesh.position.add(new THREE.Vector3(x, y, z))
    //     mesh.castShadow = true
    //     mesh.receiveShadow = true
    //     faceMesh.name = 'head'
    //     faceMesh.position.y = y * 0.9
    //     faceMesh.position.z = -0.35
    //     mesh.add(faceMesh)
    //     mesh.add(arr)
    //     const geometryMark = new THREE.RingGeometry( 1, 1.20, 24 );
    //     const materialMark = new THREE.MeshBasicMaterial( { color: 0xffff00, side: THREE.DoubleSide } );
    //     const meshMark = new THREE.Mesh( geometryMark, materialMark );
    //     meshMark.name = 'mark'
    //     meshMark.rotation.x = -(Math.PI / 2)
    //     meshMark.visible = false
    //     mesh.setMark = (on = true) => meshMark.visible = on ?? !meshMark.visible
    //     mesh.add( meshMark );
    //     return mesh
    // }
