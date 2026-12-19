import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

import {Ut3D} from "/rea/web3d/Ut3D.js";

import {SPControl} from "../modules/SPControl.js";



THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
// corridorMesh.geometry.computeBoundsTree();


const _raycaster = new THREE.Raycaster();
_raycaster.firstHitOnly = true;
const _downDir = new THREE.Vector3(0, -1, 0)
const _forwardDir = new THREE.Vector3(0, 0, -1)

const _downOffset = 1
const _forwardOffset = 2

export function raycastMesh (mesh, helper = true) {

    mesh.geometry.computeBoundsTree();

    return {
        castFront: (position) => {
            _raycaster.set(position, _forwardDir);
            const hits = _raycaster.intersectObject(mesh, false);

            if (hits.length) {
                return hits[0]
            }
        },
        castGround: (position) => {
            _raycaster.set(position, _downDir);
            const hits = _raycaster.intersectObject(mesh, false);

            if (hits.length) {
                return hits[0]
            }
        }
    }
}




/*
Use:
import {createCameraControl, addLights, createRenderBundle} from "./basic.js";

const {renderer, scene, camera} = createRenderBundle()
const {control} = createCameraControl(renderer, scene, camera)
const {hemisphere, directional, helpersOff, helpersOn} = addLights (scene)
*/
export function createCameraControl (renderer, scene, camera, onchangeEnabled = true) {

    let controls = new OrbitControls(camera, renderer.domElement);

    if (onchangeEnabled)
        controls.addEventListener('change', (e) => {
            renderer.render(scene, camera);
        })

    return controls
}

/**
 *
 * @param rea {Rea|ReaCore}
 * @param renderer
 * @param scene
 * @param camera
 * @return {SPControl}
 */
export function createCharacterControl (rea, renderer, scene, camera) {

    const keyInput = rea.keyInput

    const controls = new SPControl({
        renderer: renderer,
        scene: scene,
        camera: camera,
        inputs: keyInput.keys,
        moveSpeed: 1.5,
        turnSpeed: 3,
        enabledMouse: true,
        pointerLock: true,
        soundMaster: rea.soundMaster,
        bodySize: new THREE.Vector3(0.3, 1.8, 0.2),
        cameraPosition: new THREE.Vector3(0.3, 0.6, 0.4),
        cameraAttach: true,
    })

    return controls;
}


export function addLights (scene, {helpers = true, hemi = true, direct = true, shadow = false} = {}) {
    const result = {
        hemi: null,
        direct: null,
        hemiHelper: null,
        directHelper: null,
        helpers: (show = true) => {
            if (show) {
                if (result.hemiHelper) result.hemiHelper.visible = true;
                if (result.directHelper) result.directHelper.visible = true;
            } else {
                if (result.hemiHelper) result.hemiHelper.visible = false;
                if (result.directHelper) result.directHelper.visible = false;
            }
        },
        helpersOff: () => {
            result.helpers(false)
        },
        receiveShadow: (mesh) => {
            mesh.receiveShadow = true;
        },
    }

    if (hemi) {
        result.hemi = new THREE.HemisphereLight('#f1e9fc', '#000000', 2)
        result.hemi.position.set(0, 5, 0)
        scene.add(result.hemi)
        if (helpers) {
            result.hemiHelper = new THREE.HemisphereLightHelper(result.hemi)
            scene.add(result.hemiHelper)
        }
    }

    if (direct) {
        result.direct = new THREE.DirectionalLight('#f1e9fc', 2.2)
        result.direct.position.set(3, 5, 2)

        if (shadow) {
            const d = 50;
            result.direct.shadow.mapSize.set(1024, 1024); // Роздільна здатність тіні (512, 1024, 2048, 4096)
            result.direct.shadow.camera.near = 1;         // Ближня межа камери тіні
            result.direct.shadow.camera.far = 120;        // Дальня межа камери тініconst d = 50;
            result.direct.shadow.camera.left = -d;
            result.direct.shadow.camera.right = d;
            result.direct.shadow.camera.top = d;
            result.direct.shadow.camera.bottom = -d;
            result.direct.shadow.bias = -0.0005;      // Зміщення глибини (регулювати в межах -0.0001 .. -0.005)
            result.direct.shadow.normalBias = 0.02;   // Зміщення вздовж нормалей (рятує вигнуті та низькополігональні меші)
            result.direct.shadow.radius = 2;          // Радіус розмиття (працює з PCFSoftShadowMap / VSMShadowMap)

            result.direct.castShadow = true
        }

        scene.add(result.direct)

        if (helpers) {
            result.directHelper = new THREE.DirectionalLightHelper(result.direct)
            scene.add(result.directHelper)
        }
    }

    return result
}





export function createRenderBundle ({
    grid,
    size = 10,
    division = 10,
    shadow,
    width,
    height
} = {}) {

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 8, 13);

    const renderer = new THREE.WebGLRenderer({
        antialias: true,
    });
    renderer.setSize(width || window.innerWidth, height || window.innerHeight);
    renderer.setClearColor(0x404040);

    if (shadow) {
        renderer.shadowMap.enabled = true; // ГОЛОВНИЙ РУБИЛЬНИК ТІНЕЙ
        renderer.shadowMap.type = THREE.PCFShadowMap; // BasicShadowMap (жорсткі), PCFShadowMap (м'які), VSMShadowMap (розмиті)
        renderer.toneMapping = THREE.ACESFilmicToneMapping; // Коректна передача яскравості світла
        renderer.toneMappingExposure = 1.0;
    }


    if (grid && size && division)
        scene.add(new THREE.GridHelper(size, division, 0xffffff))


    renderer.render(scene, camera);

    return {
        renderer, scene, camera
    };
}



export function createSimpleAnimation (fps = 30, callback, keyStartCode = "Space") {

    let isplay = false;
    let animationId;
    let lastTime = 0;

    const interval = 1000 / fps;

    const animate = (timestamp = 0) => {

        animationId = requestAnimationFrame(animate);

        const delta = timestamp - lastTime;

        if (!isplay || delta <= interval) return;

        lastTime = timestamp - (delta % interval);

        callback(delta)

    }

    if (keyStartCode) {
        window.addEventListener("keyup", (e) => {
            if (e.code === keyStartCode) {
                isplay = !isplay;
                animate(0)

                console.log("{SimpleAnimation} is " + (isplay ? "PLAYED!": "STOPED!"))
            }
        })
    }

    return () => {animate(0)}
}




export function canvasTexture (render, width, height) {
    return Ut3D.createCanvasTexture ( {
        render,
        width,
        height,
        crisp: false,
        isRGB: true,
        quality: "medium",
    })
}

export function createGroundTexture () {
    return Ut3D.createCanvasTexture ( {
        render (ctx) {
            const { width: w, height: h } = ctx.canvas;

            // 1. Базовий фон ґрунту
            ctx.fillStyle = '#4a3c31';
            ctx.fillRect(0, 0, w, h);

            // 2. Дрібний зернистий шум (пісок/земля) через пряму роботу з пікселями
            const imgData = ctx.getImageData(0, 0, w, h);
            const data = imgData.data;
            for (let i = 0; i < data.length; i += 4) {
                const noise = (Math.random() - 0.5) * 28;
                data[i] += noise;     // R
                data[i + 1] += noise; // G
                data[i + 2] += noise; // B
            }
            ctx.putImageData(imgData, 0, 0);

            // Хелпер для безшовного малювання на краях текстури
            const drawWrapped = (x, y, r, drawFn) => {
                for (let dx = -w; dx <= w; dx += w) {
                    for (let dy = -h; dy <= h; dy += h) {
                        if (x + dx + r > 0 && x + dx - r < w && y + dy + r > 0 && y + dy - r < h) {
                            drawFn(x + dx, y + dy);
                        }
                    }
                }
            };

            // 3. М'які темні та світлі плями (вологість / нерівності)
            for (let i = 0; i < 40; i++) {
                const x = Math.random() * w;
                const y = Math.random() * h;
                const r = 15 + Math.random() * 45;
                const isDark = Math.random() > 0.4;

                drawWrapped(x, y, r, (wx, wy) => {
                    const grad = ctx.createRadialGradient(wx, wy, 0, wx, wy, r);
                    grad.addColorStop(0, isDark ? 'rgba(30, 22, 16, 0.25)' : 'rgba(110, 92, 75, 0.2)');
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(wx, wy, r, 0, Math.PI * 2);
                    ctx.fill();
                });
            }

            // 4. Дрібні камінці та грудочки землі
            for (let i = 0; i < 120; i++) {
                const x = Math.random() * w;
                const y = Math.random() * h;
                const r = 1.5 + Math.random() * 4;
                const shades = ['#2e241d', '#635347', '#75665a', '#3b3027'];
                const color = shades[Math.floor(Math.random() * shades.length)];

                drawWrapped(x, y, r, (wx, wy) => {
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.ellipse(wx, wy, r, r * 0.7, Math.random() * Math.PI, 0, Math.PI * 2);
                    ctx.fill();
                });
            }
        },
        repeat: 10,
        width: 512,
        height: 512,
        crisp: false,
        isRGB: true,
        quality: "low",
    })
}


export function createSkyboxPanorama({renderer, scene, panoramaTexture}) {

    panoramaTexture.mapping = THREE.EquirectangularReflectionMapping;
    // panoramaTexture.colorSpace = THREE.SRGBColorSpace;
    // panoramaTexture.wrapS = THREE.ClampToEdgeWrapping;
    // panoramaTexture.wrapT = THREE.ClampToEdgeWrapping;
    // panoramaTexture.magFilter = THREE.LinearFilter;
    // panoramaTexture.minFilter = THREE.LinearMipmapLinearFilter;
    // panoramaTexture.generateMipmaps = true;
    // panoramaTexture.mipmapsAutoUpdate = true;
    // panoramaTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    panoramaTexture.flipY = true;
    // panoramaTexture.needsUpdate = true;

    // renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // renderer.toneMappingExposure = 1.0;

    scene.background = panoramaTexture;
    scene.backgroundBlurriness = 0.0;
    scene.backgroundIntensity = 1.0;
    // scene.backgroundRotation = new THREE.Euler(0, 0, 0, 'XYZ');

    scene.environment = panoramaTexture;
    scene.environmentIntensity = 1.0;
    // scene.environmentRotation = new THREE.Euler(0, 0, 0, 'XYZ');
}

export async function multiTextureLoader(srcObject, callback) {
    /**@type {THREE.TextureLoader} */
    const textureLoader = new THREE.TextureLoader();
    const entries = Object.entries(srcObject);

    try {
        const texture = await Promise.all(
            entries.map(([name, url]) => {
                const tx = textureLoader.loadAsync(url)
                tx.wrapS = THREE.RepeatWrapping
                tx.wrapT = THREE.RepeatWrapping

                tx.repeat.set(repeated, repeated);
                callback?.(tx, name)
                return tx
            })
        );
        return Object.fromEntries(
            entries.map(([name], index) => [name, texture[index]])
        );
    } catch (error) {
        console.error(error)
        throw error;
    }
}


/**
 *```
 * multiGLTFLoader({
 *     "collision_world": "/src/repository/gltfs/collision_world.glb",
 * }).then((models) => {
 *     console.log("models", models)
 * })
 *```
 */
export async function multiGLTFLoader(srcObject, callback) {

    const loader = new GLTFLoader();
    const entries = Object.entries(srcObject);

    try {

        const models = await Promise.all(
            entries.map(([name, url]) => {
                const model = loader.loadAsync(url)
                callback?.(model, name)
                return model
            })
        );

        return Object.fromEntries(
            entries.map(([name], index) => [name, models[index]])
        );

    } catch (error) {
        console.error(error)
        throw error;
    }
}


export async function multiFBXLoader(srcObject, callback) {

    const loader = new FBXLoader();
    const entries = Object.entries(srcObject);

    try {

        const models = await Promise.all(
            entries.map(([name, url]) => {
                const model = loader.loadAsync(url)
                callback?.(model, name)
                return model
            })
        );

        return Object.fromEntries(
            entries.map(([name], index) => [name, models[index]])
        );

    } catch (error) {
        console.error(error)
        throw error;
    }
}



export function createPlane({
                                size = 1,
                                fragments = 1,
                                material,
                                color = 0xff00ff,
                                map
                            } = {}) {
    let geo = new THREE.PlaneGeometry(size, size, fragments, fragments)
    let mat = material ?? new THREE.MeshStandardMaterial({
        color: color,
        map: map ?? null,
    });
    let mesh = new THREE.Mesh(geo, mat);
    return mesh;
}


export function createCrate({
                              size = 1,
                              position = new THREE.Vector3(),
                              color = 0xffffff,
                              shadow,
                              map,
                              material,
                          } = {}) {
    let geo = new THREE.BoxGeometry(size, size, size)
    let mat = material ?? new THREE.MeshStandardMaterial({
        color: color, map: map ?? null, roughness: 0.9
    });

    // mat.color.set(color);
    // mat.color.setHex(color, THREE.SRGBColorSpace)
    // mat.needsUpdate = true;

    let mesh = new THREE.Mesh(geo, mat);
    mesh.position.add(position)
    if (shadow) {
        mesh.receiveShadow = true;
        mesh.castShadow = true;
    }
    // mesh.material.color.set(0xff0000);
    return mesh;
}
