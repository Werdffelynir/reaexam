import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {
    createCameraControl,
    addLights,
    multiGLTFLoader,
    createRenderBundle,
    createCharacterControl} from "src/utils/basic.js";
import {REA_EVENTS} from "/rea/Rea.js";
import {EventMouseType} from "/rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#CollisionMapScreen) {
        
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


export class CollisionMapScreen extends ReaScreen {
    title = "Collision Map"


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

    }


    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {
        this.handleHeadMouse?.(event, detail);

        if (event.type === EventMouseType.Mousemove) return;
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

            this.updateControl?.(delta)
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
            "collision_world": "/src/repository/gltfs/collision_world.glb",
        }).then((models) => {
            this.repository = models;
            this.initWorld(models)
        })
    }

    initWorld(models) {
        const camera = this.camera
        const scene = this.scene
        const renderer = this.renderer

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        })

        // camera.position.set(0,20,40)
        // camera.lookAt(0,0,0)

        // Configured map scene
        //
        //
        this.terrain = models.collision_world.scene.children[0]
        this.terrain.name  = "collision_world"

        // BoundsTree
        //
        //
        this.terrain.geometry.computeBoundsTree();

        //
        scene.add(this.terrain)

        //
        // Player
        //
        const player = this.createNPC(0, 2, 0)
        scene.add(player)
        this.player = player
        this.head = player.getObjectByName("head")


        this.keyInput.onPress("KeyT", (e,d,pressed) => {
            if (pressed) {
                this._fpc = !this?._fpc

                if (this._fpc) {
                    camera.position.set(0, 0.2, -0.4)
                    this.player.getObjectByName("head").add(camera)
                } else {
                    camera.position.set(0,20,40)
                    camera.lookAt(0,0,0)
                    this.scene.add(camera)
                }
            }
        })


        //
        // Player Control
        //
        this.ctrl()
        this.initHeadLook()
    }

    createNPC (x=0, y=0, z=0) {
        const g = new THREE.BoxGeometry(0.3, 1.8, 0.2)
        const faceG = new THREE.BoxGeometry(0.5, 0.10, 0.2)
        const m = new THREE.MeshBasicMaterial({color: new THREE.Color('#bbc37c')})
        const mesh = new THREE.Mesh(g, m)
        const faceMesh = new THREE.Mesh(faceG, m)
        const arr = new THREE.ArrowHelper( new THREE.Vector3(0, 0, -1), mesh.position.clone().add(new THREE.Vector3(0,0.5,0)), 5, new THREE.Color('#c733dd'), 0.1, 0.1, 0.25 )

        mesh.position.add(new THREE.Vector3(x, y, z))
        mesh.castShadow = true
        mesh.receiveShadow = true

        faceMesh.name = 'head'
        faceMesh.position.y = 0.75
        faceMesh.position.z = -0.35

        mesh.add(faceMesh)
        mesh.add(arr)

        const geometryMark = new THREE.RingGeometry( 1, 1.20, 24 );
        const materialMark = new THREE.MeshBasicMaterial( { color: 0xffff00, side: THREE.DoubleSide } );
        const meshMark = new THREE.Mesh( geometryMark, materialMark );

        meshMark.name = 'mark'
        meshMark.rotation.x = -(Math.PI / 2)
        meshMark.visible = false

        mesh.setMark = (on = true) => meshMark.visible = on ?? !meshMark.visible
        mesh.add( meshMark );

        return mesh
    }

    ctrl() {
        const KEYS = this.keyInput.keys;
        const player = this.player;

        if (!this.terrain.geometry.boundsTree) {
            this.terrain.geometry.computeBoundsTree();
        }
        this.terrain.updateMatrixWorld(true);

        // Стандартні метричні константи (1 unit = 1m)
        const CONFIG = {
            moveSpeed: 3.5,
            sprintMult: 2.0,
            crouchMult: 0.45,       // Множник швидкості у присяді
            turnSpeed: 2.0,
            gravity: -22.0,
            jumpForce: 8.5,
            capsuleRadius: 0.35,
            standHeight: 1.8,       // Повний зріст
            crouchHeight: 0.95,     // Висота у присяді
            standEyeOffset: 1.0,    // Висота центру/камери стоячи
            crouchEyeOffset: 0.5,   // Висота центру/камери у присяді
            crouchSpeed: 10.0,      // Швидкість анімації присідання
            stepHeight: 0.35
        };

        // Кешовані об'єкти (нуль алокацій пам'яті в циклі рендеру)
        const moveDir = new THREE.Vector3();
        const segment = new THREE.Line3();
        const tempBox = new THREE.Box3();
        const triPoint = new THREE.Vector3();
        const capsulePoint = new THREE.Vector3();
        const pushVec = new THREE.Vector3();
        const invMatrix = new THREE.Matrix4();

        const groundRay = new THREE.Raycaster();
        groundRay.firstHitOnly = true;
        const rayOrigin = new THREE.Vector3();
        const downDir = new THREE.Vector3(0, -1, 0);

        let velocityY = 0;
        let isGrounded = false;
        let currentHeight = CONFIG.standHeight;
        let currentEyeOffset = CONFIG.standEyeOffset;

        const getForwardDir = () => {
            moveDir.set(0, 0, -1).applyQuaternion(player.quaternion);
            moveDir.y = 0;
            return moveDir.normalize();
        };

        // Перевірка, чи є над головою достатньо місця, щоб встати в повний зріст
        const canStandUp = (feetY) => {
            const bvh = this.terrain.geometry.boundsTree;
            if (!bvh) return true;

            // Перевіряємо верхню частину капсули від поточної висоти до повного зросту
            segment.start.set(player.position.x, feetY + currentHeight - CONFIG.capsuleRadius, player.position.z);
            segment.end.set(player.position.x, feetY + CONFIG.standHeight - CONFIG.capsuleRadius, player.position.z);

            invMatrix.copy(this.terrain.matrixWorld).invert();
            segment.start.applyMatrix4(invMatrix);
            segment.end.applyMatrix4(invMatrix);

            // Беремо трохи менший радіус (0.95), щоб не чіпляти сусідню вертикальну стіну при вставанні
            const localRadius = (CONFIG.capsuleRadius * 0.95) / this.terrain.scale.x;

            tempBox.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(localRadius);

            let blocked = false;
            bvh.shapecast({
                intersectsBounds: (box) => !blocked && box.intersectsBox(tempBox),
                intersectsTriangle: (tri) => {
                    if (tri.closestPointToSegment(segment, triPoint, capsulePoint) < localRadius * localRadius) {
                        blocked = true;
                        return true; // Миттєво перериваємо пошук по дереву при першому ж зіткненні
                    }
                }
            });

            return !blocked;
        };

        const resolveCollisions = (isMoving, dt, isCrouching) => {
            const bvh = this.terrain.geometry.boundsTree;
            if (!bvh) return;

            // Визначаємо реальну координату підошви з урахуванням попереднього зміщення очей
            let feetY = player.position.y - currentEyeOffset;

            // Плавна інтерполяція висоти капсули та камери
            const targetHeight = isCrouching ? CONFIG.crouchHeight : CONFIG.standHeight;
            const targetEye = isCrouching ? CONFIG.crouchEyeOffset : CONFIG.standEyeOffset;
            const lerpFactor = Math.min(1, CONFIG.crouchSpeed * dt);

            currentHeight += (targetHeight - currentHeight) * lerpFactor;
            currentEyeOffset += (targetEye - currentEyeOffset) * lerpFactor;

            // 1. Перевірка землі, сходинок та гравітації
            const probeUp = isGrounded ? CONFIG.stepHeight : 0.05;
            const fallDist = velocityY < 0 ? Math.abs(velocityY * dt) : 0;

            rayOrigin.set(player.position.x, feetY + probeUp, player.position.z);
            groundRay.far = probeUp + fallDist + (isGrounded ? 0.15 : 0.05);
            groundRay.set(rayOrigin, downDir);

            const hits = groundRay.intersectObject(this.terrain, false);

            if (hits.length > 0 && velocityY <= 0) {
                feetY = hits[0].point.y;
                velocityY = 0;
                isGrounded = true;
            } else {
                isGrounded = false;
            }

            // Оновлюємо Y позицію гравця з урахуванням актуального currentEyeOffset
            player.position.y = feetY + currentEyeOffset;

            // 2. Колізія стін та стелі капсулою з актуальною висотою currentHeight
            const stepLift = isGrounded && isMoving ? CONFIG.stepHeight * 0.5 : 0;
            segment.start.set(player.position.x, feetY + CONFIG.capsuleRadius + stepLift, player.position.z);
            segment.end.set(player.position.x, feetY + currentHeight - CONFIG.capsuleRadius, player.position.z);

            invMatrix.copy(this.terrain.matrixWorld).invert();
            segment.start.applyMatrix4(invMatrix);
            segment.end.applyMatrix4(invMatrix);

            const localRadius = CONFIG.capsuleRadius / this.terrain.scale.x;

            tempBox.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(localRadius);

            bvh.shapecast({
                intersectsBounds: (box) => box.intersectsBox(tempBox),
                intersectsTriangle: (tri) => {
                    const distSq = tri.closestPointToSegment(segment, triPoint, capsulePoint);

                    if (distSq < localRadius * localRadius) {
                        const depth = localRadius - Math.sqrt(distSq);
                        pushVec.subVectors(capsulePoint, triPoint);

                        // Удар головою об стелю при стрибку
                        if (pushVec.y < -0.5 && velocityY > 0) {
                            velocityY = 0;
                        }

                        pushVec.y = 0;
                        if (pushVec.lengthSq() > 1e-6) {
                            pushVec.normalize();
                            segment.start.addScaledVector(pushVec, depth);
                            segment.end.addScaledVector(pushVec, depth);
                        }
                    }
                }
            });

            capsulePoint.copy(segment.start).applyMatrix4(this.terrain.matrixWorld);
            player.position.x = capsulePoint.x;
            player.position.z = capsulePoint.z;
        };

        this.updateControl = (dt) => {
            const safeDt = Math.min(dt, 0.05);

            // Повороти
            if (KEYS.left) player.rotation.y += CONFIG.turnSpeed * safeDt;
            if (KEYS.right) player.rotation.y -= CONFIG.turnSpeed * safeDt;

            // Логіка присідання (клавіші C або Ctrl)
            const wantsCrouch = Boolean(KEYS.c || KEYS.crouch || KEYS.ctrl);
            const feetY = player.position.y - currentEyeOffset;
            // Якщо гравець хоче встати, але над головою низька стеля — примусово залишаємо в присяді
            const isCrouching = wantsCrouch || (currentHeight < CONFIG.standHeight - 0.05 && !canStandUp(feetY));

            // Розрахунок швидкості (присідання блокує спринт і сповільнює рух)
            let speed = CONFIG.moveSpeed;
            if (isCrouching) {
                speed *= CONFIG.crouchMult;
            } else if (KEYS.shift) {
                speed *= CONFIG.sprintMult;
            }

            let isMoving = false;
            if (KEYS.forward) {
                player.position.addScaledVector(getForwardDir(), speed * safeDt);
                isMoving = true;

                // Плавне вирівнювання тіла за поглядом голови
                if (this.head && Math.abs(this.head.rotation.y) > 0.001) {
                    const alignSpeed = 8.0; // Швидкість довороту тіла (чим більше — тим швидше)
                    const lerpFactor = Math.min(1, alignSpeed * safeDt);
                    const turnStep = this.head.rotation.y * lerpFactor;

                    player.rotation.y += turnStep;     // Повертаємо тіло в бік голови
                    this.head.rotation.y -= turnStep;  // Компенсуємо поворот голови, щоб камера не дьоргалась
                }

            }
            if (KEYS.backward) {
                player.position.addScaledVector(getForwardDir(), -speed * safeDt);
                isMoving = true;
            }

            // Стрибок (у присяді зазвичай стрибок слабший або заблокований; тут трохи зменшено)
            if ((KEYS.space || KEYS.jump) && isGrounded && !isCrouching) {
                velocityY = CONFIG.jumpForce;
                isGrounded = false;
            }

            // Гравітація
            velocityY += CONFIG.gravity * safeDt;
            player.position.y += velocityY * safeDt;

            resolveCollisions(isMoving, safeDt, isCrouching);
        };
    }


    initHeadLook() {
        // Знаходимо голову в групі player (або фолбек на камеру)
        const head = this.player.getObjectByName('head') || this.camera;

        // Якщо камера ще не додана в голову — додаємо і скидаємо локальний поворот
        if (this.camera.parent !== head) {
            head.add(this.camera);
            this.camera.position.set(0, 0, 0);
            this.camera.rotation.set(0, 0, 0);
        }

        // Обов'язково 'YXZ', щоб не завалювався горизонт
        head.rotation.order = 'YXZ';

        const LOOK_CONFIG = {
            sensitivity: 0.003,
            minPitch: THREE.MathUtils.degToRad(-75), // Обмеження погляду вниз
            maxPitch: THREE.MathUtils.degToRad(75),  // Обмеження погляду вгору
            maxYaw: THREE.MathUtils.degToRad(110)    // Обмеження повороту шиї вліво/вправо (Infinity — якщо без ліміту)
        };

        let isRightMouseDown = false;
        let lastX = 0;
        let lastY = 0;

        // Вимикаємо контекстне меню браузера при кліку правою кнопкою на канвасі
        this.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

        // Підключаємося до вашого глобального обробника подій миші
        // (або викликайте this.handleHeadMouse(event, detail) всередині вашого eventMouse)
        this.handleHeadMouse = (event, detail) => {
            // Отримуємо координати з detail або напряму з нативного event
            const clientX = detail?.clientX ?? event.clientX ?? 0;
            const clientY = detail?.clientY ?? event.clientY ?? 0;

            // 1. Затиснули праву кнопку миші (button === 2)
            if (event.type === EventMouseType.Mousedown || event.type === 'mousedown') {
                if (event.button === 2) {
                    isRightMouseDown = true;
                    lastX = clientX;
                    lastY = clientY;
                }
                return;
            }

            // 2. Відпустили праву кнопку миші
            if (event.type === EventMouseType.Mouseup || event.type === 'mouseup') {
                if (event.button === 2) {
                    isRightMouseDown = false;
                }
                return;
            }

            // 3. Рух миші при затиснутій ПКМ
            if (event.type === EventMouseType.Mousemove || event.type === 'mousemove') {
                if (!isRightMouseDown) return;

                // Перевірка на випадок, якщо кнопку відпустили за межами вікна браузера (bitmask ПКМ = 2)
                if (typeof event.buttons === 'number' && (event.buttons & 2) === 0) {
                    isRightMouseDown = false;
                    return;
                }

                // Використовуємо movementX/Y якщо є, інакше рахуємо різницю через lastX/lastY
                const deltaX = event.movementX !== undefined ? event.movementX : (clientX - lastX);
                const deltaY = event.movementY !== undefined ? event.movementY : (clientY - lastY);

                lastX = clientX;
                lastY = clientY;

                // Оновлюємо кути повороту голови
                head.rotation.y -= deltaX * LOOK_CONFIG.sensitivity;
                head.rotation.x -= deltaY * LOOK_CONFIG.sensitivity;

                // Застосовуємо обмеження (Clamp)
                head.rotation.x = THREE.MathUtils.clamp(
                    head.rotation.x,
                    LOOK_CONFIG.minPitch,
                    LOOK_CONFIG.maxPitch
                );

                if (Number.isFinite(LOOK_CONFIG.maxYaw)) {
                    head.rotation.y = THREE.MathUtils.clamp(
                        head.rotation.y,
                        -LOOK_CONFIG.maxYaw,
                        LOOK_CONFIG.maxYaw
                    );
                }
            }
        };
    }

}




// ctrl0() {
//     const KEYS = this.keyInput.keys;
//     const player = this.player;
//
//     if (!this.terrain.geometry.boundsTree) {
//         this.terrain.geometry.computeBoundsTree();
//     }
//     this.terrain.updateMatrixWorld(true);
//
//     // Стандартні метричні константи (1 unit = 1m)
//     const CONFIG = {
//         moveSpeed: 3.5,
//         sprintMult: 2.0,
//         turnSpeed: 2.0,
//         gravity: -22.0,
//         jumpForce: 8.5,
//         capsuleRadius: 0.35,
//         capsuleHeight: 1.8,
//         stepHeight: 0.35,
//         eyeOffset: 1.0 // Зміщення центру об'єкта player від підошви ніг
//     };
//
//     // Кешовані об'єкти (нуль алокацій пам'яті в циклі рендеру)
//     const moveDir = new THREE.Vector3();
//     const segment = new THREE.Line3();
//     const tempBox = new THREE.Box3();
//     const triPoint = new THREE.Vector3();
//     const capsulePoint = new THREE.Vector3();
//     const pushVec = new THREE.Vector3();
//     const invMatrix = new THREE.Matrix4();
//
//     const groundRay = new THREE.Raycaster();
//     groundRay.firstHitOnly = true;
//     const rayOrigin = new THREE.Vector3();
//     const downDir = new THREE.Vector3(0, -1, 0);
//
//     let velocityY = 0;
//     let isGrounded = false;
//
//     const getForwardDir = () => {
//         moveDir.set(0, 0, -1).applyQuaternion(player.quaternion);
//         moveDir.y = 0;
//         return moveDir.normalize();
//     };
//
//     const resolveCollisions = (isMoving, dt) => {
//         const bvh = this.terrain.geometry.boundsTree;
//         if (!bvh) return;
//
//         let feetY = player.position.y - CONFIG.eyeOffset;
//
//         // 1. Перевірка землі, сходинок та гравітації
//         // Якщо стоїмо на землі — перевіряємо висоту сходинки вгору; якщо летимо — шукаємо землю під ногами
//         const probeUp = isGrounded ? CONFIG.stepHeight : 0.05;
//         const fallDist = velocityY < 0 ? Math.abs(velocityY * dt) : 0;
//
//         rayOrigin.set(player.position.x, feetY + probeUp, player.position.z);
//         groundRay.far = probeUp + fallDist + (isGrounded ? 0.15 : 0.05);
//         groundRay.set(rayOrigin, downDir);
//
//         const hits = groundRay.intersectObject(this.terrain, false);
//
//         if (hits.length > 0 && velocityY <= 0) {
//             feetY = hits[0].point.y;
//             player.position.y = feetY + CONFIG.eyeOffset;
//             velocityY = 0;
//             isGrounded = true;
//         } else {
//             isGrounded = false;
//         }
//
//         // 2. Колізія стін та стелі капсулою
//         const stepLift = isGrounded && isMoving ? CONFIG.stepHeight * 0.5 : 0;
//         segment.start.set(player.position.x, feetY + CONFIG.capsuleRadius + stepLift, player.position.z);
//         segment.end.set(player.position.x, feetY + CONFIG.capsuleHeight - CONFIG.capsuleRadius, player.position.z);
//
//         invMatrix.copy(this.terrain.matrixWorld).invert();
//         segment.start.applyMatrix4(invMatrix);
//         segment.end.applyMatrix4(invMatrix);
//
//         const localRadius = CONFIG.capsuleRadius / this.terrain.scale.x;
//
//         tempBox.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(localRadius);
//
//         bvh.shapecast({
//             intersectsBounds: (box) => box.intersectsBox(tempBox),
//             intersectsTriangle: (tri) => {
//                 const distSq = tri.closestPointToSegment(segment, triPoint, capsulePoint);
//
//                 if (distSq < localRadius * localRadius) {
//                     const depth = localRadius - Math.sqrt(distSq);
//                     pushVec.subVectors(capsulePoint, triPoint);
//
//                     // Якщо вдарилися головою об стелю під час стрибка — гасимо швидкість вгору
//                     if (pushVec.y < -0.5 && velocityY > 0) {
//                         velocityY = 0;
//                     }
//
//                     // Виштовхуємо зі стін тільки горизонтально
//                     pushVec.y = 0;
//                     if (pushVec.lengthSq() > 1e-6) {
//                         pushVec.normalize();
//                         segment.start.addScaledVector(pushVec, depth);
//                         segment.end.addScaledVector(pushVec, depth);
//                     }
//                 }
//             }
//         });
//
//         capsulePoint.copy(segment.start).applyMatrix4(this.terrain.matrixWorld);
//         player.position.x = capsulePoint.x;
//         player.position.z = capsulePoint.z;
//     };
//
//     this.updateControl = (dt) => {
//         // Обмежуємо dt при згортанні вкладки, щоб гравець не пролетів крізь підлогу
//         const safeDt = Math.min(dt, 0.05);
//
//         // Повороти
//         if (KEYS.left) player.rotation.y += CONFIG.turnSpeed * safeDt;
//         if (KEYS.right) player.rotation.y -= CONFIG.turnSpeed * safeDt;
//
//         // Горизонтальний рух
//         const speed = CONFIG.moveSpeed * (KEYS.shift ? CONFIG.sprintMult : 1);
//         let isMoving = false;
//
//         if (KEYS.forward) {
//             player.position.addScaledVector(getForwardDir(), speed * safeDt);
//             isMoving = true;
//         }
//         if (KEYS.backward) {
//             player.position.addScaledVector(getForwardDir(), -speed * safeDt);
//             isMoving = true;
//         }
//
//         // Стрибок (перевіряємо KEYS.space або KEYS.jump)
//         if ((KEYS.space || KEYS.jump) && isGrounded) {
//             velocityY = CONFIG.jumpForce;
//             isGrounded = false;
//         }
//
//         // Гравітація застосовується завжди (прибрано ранній return, щоб гравець падав з уступів)
//         velocityY += CONFIG.gravity * safeDt;
//         player.position.y += velocityY * safeDt;
//
//         resolveCollisions(isMoving, safeDt);
//     };
// }
