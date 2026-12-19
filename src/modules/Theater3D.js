import {REA_EVENTS, Rea} from "rea/Rea.js";
import {ReaModule} from "rea/ReaModule.js";
import {AssetRepositoryLoader} from "rea/web3d/RepositoryLoader.js";
import {configureShadow, RendererTree, GraphicsPresets} from "rea/web3d/RendererTree.js";
import {RootTree} from "rea/web3d/RootTree.js";
import {GlobalEnvironment} from "rea/web3d/GlobalEnvironment.js";
import {Node3D} from "rea/web3d/Node3D.js";
import {Ut3D} from "rea/web3d/Ut3D.js";
import {CanvasLayer} from "rea/web2d/CanvasLayer.js";


import * as THREE from 'three';


// import {preloadRepository} from "/src/systems/preloadRepository.js";


/**
 * ```
 * theater = new Theater2D({
 *      rea: Rea,
 *      root: Element,
 *      parent: Element,
 *      updatable: true,
 *      keyboardEventsOn: true,
 *      mouseEventsOn: true,
 *      hitCastEnabled: true,
 *      rayCastEnabled: true,
 *      mouseSensitivity: 0.0055,
 *      width: 800,
 *      height: 800,
 *      fieldWidth: 10000,
 *      fieldHeight: 10000,
 *      skipFrameRate: 0,
 *      needClear: true,
 *      preset: GraphicsPresets.medium,
 * })
 *
 * theater.setup().then(_ => {
 *     // Set skybox
 *     //
 *     //
 *     theater.enableGlobalEnvironment()
 *     //
 *     // Current Graphic preset
 *     // currentPreset = theater.rendererTree.currentPreset
 *
 *
 *     //
 *     //
 *     // Designing the global environment, creating world objects
 *     this.createCustomScene(theater.rootTree)
 *
 *     // If Shadow setting in preset have autoUpdate of false,
 *     // Use force shadow update
 *     theater.shadowUpdate()
 *
 *     // Set camera control
 *     // this.resetToOrbitControls()
 * })
 *
 * theater.enableGlobalEnvironment()
 * theater.globalEnvironment.setPanoramaTexture(texturesSkybox)
 * ```
 */
export class Theater3D extends ReaModule {
    id = "Theater3D"

    static Event = {
        MouseClick: "theater3d:mouse:click",
        MouseContextmenu: "theater3d:mouse:contextmenu",
        CanvasFocus: "theater3d:canvas:focus",
        CanvasBlur: "theater3d:canvas:blur",
        // Intersects: "theater2d:intersects",
        // RayCasted: "theater2d:raycasted",
    }

    constructor(props) {
        super(props);

        if (!(props.rea instanceof Rea)) {
            throw new Error(`Theater2D must be an {rea: Rea}`);
        }
        this.root = props?.canvas ?? props?.root ?? document.createElement("canvas")
        this.parent = props?.parent ?? null
        this.preload = props?.preload


        /** @type {Rea|ReaCore} */
        this.rea = props.rea
        /** @type {KeyboardManager} */
        this.keyInput = this.rea.keyInput
        /** @type {MouseManager} */
        this.mouseInput = this.rea.mouseInput
        /** @type {AssetManager} */
        this.assets = this.rea.assets
        /** @type {AnimationLoop} */
        this.loop = this.rea.loop

        this.updatable = props?.updatable ?? true
        this.keyboardEventsOn = props?.keyboardEventsOn ?? true
        this.mouseEventsOn = props?.mouseEventsOn ?? true
        this.hitCastEnabled = props?.hitCastEnabled ?? true
        this.rayCastEnabled = props?.rayCastEnabled ?? true
        this.mouseSensitivity = props?.mouseSensitivity ?? 0.0055
        this.skipFrameRate = props?.skipFrameRate ?? 0

        this.width = props?.width ?? 800
        this.height = props?.height ?? 600
        this.resolutionMultiple = 1.0
        this.sizeByParent = props?.sizeByParent ?? false
        this.needClear = props?.needClear ?? true
        this.preset = props?.preset ?? GraphicsPresets.medium

        // this.iteration = 0
        this.fixedDelta = this.loop.fixedDelta

        this.focused = false;
        this._errors = new Set()
        this._tweens = new Set()
        this._entities = new Set()
        this._updates = new Set()
        this._deletionQueue = new Set();

        this._waitframe = null
        this._framelast = performance.now()
        this._framecc = 0

        /** @type {{gltfs: {}, textures: {}, audios: {}, scenes: {}, hdrs: {}}}*/
        this.repository = {}

        // Set default Camera
        //
        this.setCamera(createCameraPerspective({
            aspect: this.width * this.height
        }))

        // this.needUpdate = true
        // this.needRender = true
        this.rea.modules.register(this.id, this).then()
    }
    async install(params){
        // console.log(this.id,`:install`, params)
    }
    async uninstall(params) {
        console.log(this.id,`:uninstall`, params)
    }

    /** @return {HTMLCanvasElement} */
    get canvas() {return this.rendererTree.renderer.domElement}

    /** @return {RootTree} */
    get rootTree () { return this._tree }

    /** @return {THREE.Scene} */
    get scene () { return this._tree.scene }


    //
    //
    //
    async setup({canvas, preset, preload} = {}) {
        if (canvas) this.root = canvas
        if (preset) this.preset = preset
        if (preload) this.preload = preload

        preset = structuredClone(this.preset)


        // Root Node3D
        //
        //
        this._tree = new RootTree("SceneTree", this);



        // ThreeJS Renderer
        //
        //
        const rendererTree = new RendererTree({
            ...{
                canvas: this.root,
                width:  this.width * this.resolutionMultiple, // window.innerWidth / 2,
                height: this.height * this.resolutionMultiple, //?? window.innerHeight / 2,
                profile: "low",
                pixelRatio: 1,
            },
            ...preset
        });



        // Repository Loader. Data
        //
        //
        if (typeof this.preload === "function") {
            const {repositoryLoader, repository} = await this.preload(rendererTree.renderer)

            this.repository = repository
            /** @type {AssetRepositoryLoader} */
            this.repositoryLoader = repositoryLoader

        } else {

            console.warn(`Parameter preload is not preloadRepository function!\n\trepository is not loaded! `)
            // throw new Error(`Theater3D must have {preload: preloadRepository} function type!`);

        }
        // TODO: rmme const {repositoryLoader, repository} = await preloadRepository(rendererTree.renderer)
        //  this.repository = repository
        //  this.repositoryLoader = repositoryLoader



        if (!this.root.isConnected)
            console.warn(`Canvas element is not attached to DOM, yet.`)


        this.rendererTree = rendererTree;

        this.renderer = rendererTree.renderer;

        this.attach()
    }

    get globalEnvironment() {
        if (!this._globalEnvironment)
            throw new Error(`GlobalEnvironment must be activated in Theater3D. To do this, use the theater.enableGlobalEnvironment() method.`)
        return this._globalEnvironment
    }
    enableGlobalEnvironment() {
        // Set skybox
        //
        //
        this._globalEnvironment = new GlobalEnvironment({
            renderer: this.renderer, scene: this._tree.scene
        })
    }

    attach(parent) {
        if (parent) this.parent = parent
        if (this.parent && !this.root.isConnected) this.parent.appendChild(this.root);
        this._bindEvents()
    }
    detach(parent) {
        if (parent) this.parent = parent
        if (this.parent && this.root.isConnected) this.parent.removeChild(this.root);
        this._unbindEvents()
    }

    shadowUpdate() {
        this.renderer.shadowMap.needsUpdate = true
    }
    clear(fullClear = false) {
        this._tree.children.forEach(node => {
            if (fullClear) {
                node.dispose()
                this._tree.detach(node)
            } else {
                this._tree.detach(node)
            }
        })

        this._tweens.clear()
    }

    // Tweens
    //
    //
    addTween(tween) {this._tweens.add(tween)}
    removeTween(tween) {this._tweens.delete(tween)}


    // Camera
    //
    //
    /**
     *
     * @return {THREE.Object3D | THREE.Camera | THREE.PerspectiveCamera | THREE.OrthographicCamera}
     */
    get camera() {return this.currentCamera}

    // PerspectiveCamera |
    setCamera(camera) {
        this.currentCamera = camera
        this._errors.clear()
    }

    addUpdate (callback) {this._updates.add(callback)}
    deleteUpdate (callback) {this._updates.delete(callback)}

    get iteration () {return this.rea?._loop?._frameCount ?? 0}

    update (delta = 0.032) {

        if (this._updates?.size)
            for (const _update of this._updates) _update?.(delta);

        if (this._tweens.size > 0)
            this._tweens.forEach(tween => tween.update(delta))

        if (this.skipFrameRate && this.iteration % this.skipFrameRate === 0) return;

        if (this.currentCamera) {

            if (this._entities?.size)
                for (const _entity of this._entities) _entity.update(delta);

            // Main render
            //
            //
            this.renderer.render(this._tree.scene, this.currentCamera);

            this._flushDeletionQueue()

        } else {
            if (!this._errors.has("camera_not_exists")) {
                this._errors.add("camera_not_exists")
                console.warn(`Cant render viewport. camera not sets! Use Theater.setCamera(camera)`)
            }
        }
    }


    _flushDeletionQueue() {
        if (this._deletionQueue.size === 0) return;

        for (const node of this._deletionQueue) {
            node.removeFromParent();
            node.detach()
            node.dispose();
        }

        this._deletionQueue.clear();
    }

    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
    }


    eventMouse(event, detail) {
        if (event.type === "wheel") {
            // if (this.layer.focused) {
            //     this.camera.setZoom(event.deltaY, 1.04)
            //     if (!this.loop.isPlayed) this.nextFrame()
            // }
        }

        if (event.type === "mousemove" && event.buttons === 2) {
            // if (this.layer.focused) {
            //     this.drag(event.movementX, event.movementY)
            //     if (!this.loop.isPlayed) this.nextFrame()
            // }
        }
        if (event.type === "mousemove")
            return;


        if (event.type === "contextmenu") {
            this.rea.eventBus.publish(Theater3D.Event.MouseContextmenu, event)
        }

        if (event.type === "click") {
            this.rea.eventBus.publish(Theater3D.Event.MouseClick, event)

            // Collider RayCast
            // if (this.hitCastEnabled) {
            //     const targets = this.hitCast(event)
            //     if (targets.length)
            //         this.rea.eventBus.publish(Theater2D.Event.Intersects, targets)
            // }

            // // RayCast for mouse click, work without Colliders
            // if (this.rayCastEnabled) {
            //     const raytargets = this.rayCast(event)
            //     if (raytargets.length)
            //         this.rea.eventBus.publish(Theater2D.Event.RayCasted, raytargets)
            // }
        }
    }


    _bindEvents() {
        this._onfocus = (e) => {
            this.focused = true;
            this.onfocus?.(e)
            this.rea.eventBus.publish(Theater3D.Event.CanvasFocus, event)
        }
        this._onblur = (e) => {
            this.focused = false;
            this.onblur?.(e)
            this.rea.eventBus.publish(Theater3D.Event.CanvasBlur, event)
        }
        this.focused = false
        this.root.addEventListener("focus", this._onfocus)
        this.root.addEventListener("blur", this._onblur)
    }
    _unbindEvents() {
        this.focused = false
        this.root.removeEventListener("focus", this._onfocus)
        this.root.removeEventListener("blur", this._onblur)
    }

    nextFrameWait() {
        clearTimeout(this._waitframe)
        this._waitframe = setTimeout(_ => this.nextFrame(), this.fixedDelta * 1000)
    }


    nextFrame() {
        const now = performance.now()
        this._framecc += (now - this._framelast) / 1000
        this._framelast = now

        if (this._framecc >= this.fixedDelta) {
            this.update(this.fixedDelta)
            this._framecc %= this.fixedDelta
        }
    }

}



export const CameraPerspectiveConfig = {
    fov: 60,
    aspect: window.innerWidth / window.innerHeight,
    near: 0.1,
    far: 1000,
    position: new THREE.Vector3(0,0,0),
    rotationOrder: 'YXZ',
}
export function createCameraPerspective(config = {}) {
    Object.assign(config, CameraPerspectiveConfig)

    const camera = new THREE.PerspectiveCamera(config.fov, config.aspect, config.near, config.far);

    camera.position.copy(config.position);
    camera.rotation.order = config.rotationOrder;
    camera.updateProjectionMatrix();

    // camera.layers.enable(1); // увімкнути шар 1
    // camera.layers.disable(0); // вимкнути дефолтний шар 0
    // camera.layers.set(1);    // бачити тільки шар 1

    return camera
}





// group, cluster, bunch, batch, class, gang
const _sceneCache = new Map()
/**
 * ### Cache
 * for THREE.Scene or any Object3D hierarchy
 * ```
 * cache = new SceneCache(scene)
 * cache.get(name)
 * ```
 *
 * ### Static methods
 * operate within a single, closed scope.
 * ```
 * SceneCache.setBatch(key, scene)
 * SceneCache.getBatch(key)
 * SceneCache.clearBatch(key)
 * ```
 */
export class SceneCache {
    /**
     * @type {Map<string, THREE.Object3D>}
     * @private
     */
    _cache = new Map();

    /**
     * @type {Map<string, THREE.Object3D[]>}
     * @private
     */
    _byName = new Map();

    /**
     * @type {THREE.Object3D | null}
     * @private
     */
    _root = null;

    get cache() { return this._cache; }

    /**
     * @param {THREE.Object3D} [scene]
     */
    constructor(scene) {
        if (scene) {
            this.rebuild(scene);
        }
    }

    /**
     * @param {THREE.Object3D} scene
     * @returns {this}
     */
    rebuild(scene) {
        this.clear();
        this._root = scene ?? null;

        if (!this._root) return this;

        this._root.traverse((node) => {
            if (!node.name) return;

            if (!this._cache.has(node.name)) {
                this._cache.set(node.name, node);
            }

            let list = this._byName.get(node.name);
            if (!list) {
                list = [];
                this._byName.set(node.name, list);
            }
            list.push(node);
        });

        return this;
    }

    /**
     * @param {THREE.Object3D} node
     * @returns {this}
     */
    add(node) {
        if (!node?.name) return this;

        if (!this._cache.has(node.name)) {
            this._cache.set(node.name, node);
        }

        let list = this._byName.get(node.name);
        if (!list) {
            list = [];
            this._byName.set(node.name, list);
        }
        if (!list.includes(node)) {
            list.push(node);
        }

        return this;
    }

    /**
     * @param {string | THREE.Object3D} target
     * @returns {this}
     */
    remove(target) {
        if (typeof target === 'string') {
            this._cache.delete(target);
            this._byName.delete(target);
            return this;
        }

        const name = target?.name;
        if (!name) return this;

        const list = this._byName.get(name);
        if (list) {
            const idx = list.indexOf(target);
            if (idx !== -1) list.splice(idx, 1);

            if (list.length === 0) {
                this._byName.delete(name);
                this._cache.delete(name);
            } else if (this._cache.get(name) === target) {
                this._cache.set(name, list[0]);
            }
        } else if (this._cache.get(name) === target) {
            this._cache.delete(name);
        }

        return this;
    }

    /**
     * @param {string} name
     * @returns {boolean}
     */
    has(name) {
        return this._cache.has(name);
    }

    /**
     * @param {string} name
     * @returns {THREE.Object3D | undefined}
     */
    get(name) {
        return this._cache.get(name);
    }

    /**
     * @param {string} name
     * @returns {THREE.Object3D[]}
     */
    getAll(name) {
        return this._byName.get(name)?.slice() ?? [];
    }

    /**
     * @param {string} prefix
     * @returns {THREE.Object3D[]}
     */
    startsWith(prefix) {
        if (!prefix) return [];
        const result = [];
        for (const [name, node] of this._cache) {
            if (name.startsWith(prefix)) {
                result.push(node);
            }
        }
        return result;
    }

    /**
     * @param {string} suffix
     * @returns {THREE.Object3D[]}
     */
    endsWith(suffix) {
        if (!suffix) return [];
        const result = [];
        for (const [name, node] of this._cache) {
            if (name.endsWith(suffix)) {
                result.push(node);
            }
        }
        return result;
    }

    /**
     * @param {string} substring
     * @returns {THREE.Object3D[]}
     */
    includes(substring) {
        if (!substring) return [];
        const result = [];
        for (const [name, node] of this._cache) {
            if (name.includes(substring)) {
                result.push(node);
            }
        }
        return result;
    }

    /**
     * @param {(node: THREE.Object3D, name: string, cache: Map<string, THREE.Object3D>) => void} callback
     */
    each(callback) {
        for (const [name, node] of this._cache) {
            callback(node, name, this._cache);
        }
    }

    clear() {
        this._cache.clear();
        this._byName.clear();
        this._root = null;
    }

    dispose() {
        this.clear();
    }
}

/**
 * @param key String
 * @param scene {THREE.Object3D}
 * @return {Map<String, SceneCache|THREE.Object3D>}
 */
SceneCache.setBatch = (key, scene) => {
    _sceneCache.set(key, new SceneCache(scene));
    return SceneCache.getBatch(key)
}
/**
 * @param key String
 * @return {Map<String, SceneCache>}
 */
SceneCache.getBatch = (key) => {return _sceneCache.get(key)}
SceneCache.clearBatch = (key) => {return _sceneCache.delete(key)}
SceneCache.clear = () => {_sceneCache.clear()}













// drag(mouseX, mouseY) {
    // if (this.sizeByParent && parent) {
    //     const _parentData = Doom.inspect(parent);
    //     this.width = _parentData.width;
    //     this.height = _parentData.height
    // }
    // let x = this.camera.x - mouseX / this.camera.zoom;
    // let y = this.camera.y - mouseY / this.camera.zoom;
    // this.camera.moveTo(x, y);
    // const controls = new OrbitControls(camera, renderer.renderer.domElement);
    // controls.enableDamping = true;
    // controls.dampingFactor = 0.05;
    // controls.keys = {LEFT: 'ArrowLeft', UP: 'ArrowUp', RIGHT: 'ArrowRight', BOTTOM: 'ArrowDown'};
    // controls.mouseButtons = {LEFT: THREE.MOUSE.ROTATE,MIDDLE: THREE.MOUSE.DOLLY,RIGHT: THREE.MOUSE.PAN};
    // // controls.target.set(0, 0, 0);
    // this._mouseMoved = (event) => this._updateRenderer()
    // controls.listenToKeyEvents(window);
    // controls.addEventListener('change', (e) => {
    //     if (!this.loop.isPlayed)
    //         this.loop.nextFrame(this._mouseMoved)
    // })
    // this.layer = new CanvasLayer({
    //      id: 'ui',
    //      width: this.width,
    //      height: this.height,
    //      quality: 'none',
    //     parent: parent,
    // })
    // this.layer.attach(parent)
    // // parent.append(this.layer.canvas)
    // this.camera = new Camera2D()
    // this.camera.configured({
    //     position: new Vector2(),
    //     zoom: 1,
    //     size: new Vector2(this.width, this.height),
    //     field: new Vector2(this.fieldWidth, this.fieldHeight),
    //     margin: 1000,
    //     speed: 2
    // })

// }

