import {ReaModule} from "rea/ReaModule.js";
import {Camera2D} from "rea/web2d/Camera2D.js";
import {CanvasLayer} from "rea/web2d/CanvasLayer.js";
import {Box2} from "rea/tools/Box2.js";
import {Doom} from "rea/tools/Doom.js";
import {Vector2} from "rea/tools/Vector2.js";
import {Entity} from "rea/web2d/Entity.js";
import {Math2D} from "rea/tools/Math2D.js";
import {Rea} from "rea/Rea.js";
import {CircleCollider} from "rea/web2d/Collider2D.js";
// import {EntityData} from "../../rea/web2d/EntityData.js";
// import {EntityRegistry} from "../../rea/web2d/EntityRegistry.js";




class Tree extends Entity {
    static type = "Tree"
    constructor(props) {
        super(props)
    }
}

/**
 *
 * ## Entity Tree Engine
 *
 * A simple tool for the proper use of an entity-node hierarchy system.
 * The class is a composition of LoopAnimation, CanvasLayer, and Camera2D.
 *
 *
 * ```
 * theater = new Theater2D({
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
 * })
 *
 * ```
 * ### theater properties and methods
 *
 * rea
 * keyInput
 * mouseInput
 * assets
 * loop
 * updatable
 * keyboardEventsOn
 * mouseEventsOn
 * hitCastEnabled
 * rayCastEnabled
 * mouseSensitivity
 * width
 * height
 * fieldWidth
 * fieldHeight
 * skipFrameRate
 * iteration
 * fixedDelta
 * tree
 * install
 * setup
 * layer
 * camera
 * drag
 * clear
 * addTween
 * removeTween
 * canvas
 * ctx
 * gfx
 * rayCast
 * hitCast
 * nextFrameWait
 * nextFrame
 *
 * ### Events list
 * MouseClicked
 * RightMouseClicked
 * Intersects
 * RayCasted
 *
 * ### Events subscribe
 * ```
 * rea.eventBus.subscribe(Theater2D.Event.MouseClicked, e => {})
 * rea.eventBus.subscribe(Theater2D.Event.RayCasted, targets => {})
 * ```
 */
export class Theater2D extends ReaModule {

    static Event = {
        MouseClicked: "theater2d:mouse:click",
        RightMouseClicked: "theater2d:mouse:contextmenu",
        Intersects: "theater2d:intersects",
        RayCasted: "theater2d:raycasted",
    }

    constructor(props) {
        super(props);

        if (!(props?.rea instanceof Rea)) {
            throw new Error(`Theater2D must be an {rea: Rea}`);
        }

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
        this.width = props?.width ?? 800
        this.height = props?.height ?? 800
        this.fieldWidth = props?.fieldWidth ?? 10000
        this.fieldHeight = props?.fieldHeight ?? 10000
        this.skipFrameRate = props?.skipFrameRate ?? 0
        this.sizeByParent = props?.sizeByParent ?? false
        this.needClear = props?.needClear ?? true

        this.iteration = 0
        this.fixedDelta = this.loop.fixedDelta

        this._tree = new Tree()  // new Entity({id: "Tree"}) // Root
        this._tweens = new Set()

        this._waitframe = null
        this._framelast = performance.now()
        this._framecc = 0

        // this.needUpdate = true
        // this.needRender = true
    }

    /** @return {Tree} */
    get tree () { return this._tree }

    setup({parent}) {
        if (this.sizeByParent && parent) {
            const _parentData = Doom.inspect(parent);
            this.width = _parentData.width;
            this.height = _parentData.height
        }
        this.layer = new CanvasLayer({
             id: 'ui',
             width: this.width,
             height: this.height,
             quality: 'none',
             parent: parent,
        })
        this.layer.attach(parent)
        // parent.append(this.layer.canvas)

        this.camera = new Camera2D()

        this.camera.configured({
            position: new Vector2(),
            zoom: 1,
            size: new Vector2(this.width, this.height),
            field: new Vector2(this.fieldWidth, this.fieldHeight),
            margin: 1000,
            speed: 2
        })

    }


    drag(mouseX, mouseY) {
        let x = this.camera.x - mouseX / this.camera.zoom;
        let y = this.camera.y - mouseY / this.camera.zoom;

        this.camera.moveTo(x, y);
    }

    clear() {
        this._tree.children.forEach(ent => this._tree.remove(ent))
        this._tweens.clear()
    }

    addTween(tween) {this._tweens.add(tween)}

    removeTween(tween) {this._tweens.delete(tween)}

    /** @return {HTMLCanvasElement} */
    get canvas() {return this.layer.canvas}

    /** @return {CanvasRenderingContext2D} */
    get ctx() {return this.layer.ctx}

    /** @return {Graphic} */
    get gfx() {return this.layer.gfx}

    rayCast(event, callback) {
        // Global coordinate
        const cursor = this.camera.mouseToWorld(event)

        // console.log("cursor", cursor)
        const hits = []

        this._tree.traverse(entity => {
            const _global = entity.globalPosition
            const _box2 = entity?.box2 ?? new Box2(_global.x, _global.y, entity?.width ?? 10, entity?.height ?? 10)

            if (Math2D.hitPointBox(cursor, _box2)) {
                hits.push(entity);
            }
        })

        if (hits.length) {
            hits.reverse()
            const first = hits[0]
            callback?.(first, hits)
        }

        return hits;
    }


    _castTarget = {position: new Vector2(), collider: new CircleCollider(2)}
    hitCast(event, callback) {
        // Global coordinate
        this._castTarget.position = this.camera.mouseToWorld(event)
        const hits = [];

        this._tree.traverse(entity => {
            if (!entity.collider) return;

            if (entity.collider.intersects(entity, this._castTarget)) {
                hits.push(entity);
            }
        });

        if (hits.length) {
            hits.reverse()
            const first = hits[0]
            callback?.(first, hits)
        }

        return hits;
    }


    update (delta) {
        if (this._tweens.size > 0)
            this._tweens.forEach(tween => tween.update(delta))

        if (this.skipFrameRate && this.iteration % this.skipFrameRate === 0) return;
        this.iteration ++

        this._tree.update(delta, this.iteration)

        this.render(delta)
    }


    render (delta) {
        if (this.skipFrameRate && this.iteration % this.skipFrameRate === 0) return;

        if (this.needClear)
            this.ctx.clearRect(0,0, this.width, this.height);

        // Transform and runs all actors
        //
        //
        //
        this.camera.applyTransform(this.ctx)

        this._tree.draw(this.ctx)

        this.camera.resetTransform(this.ctx)
    }


    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
    }


    eventMouse(event, detail) {
        if (event.type === "wheel") {
            if (this.layer.focused) {
                this.camera.setZoom(event.deltaY, 1.04)
                if (!this.loop.isPlayed) this.nextFrame()
            }
        }

        if (event.type === "mousemove" && event.buttons === 2) {
            if (this.layer.focused) {

                this.drag(event.movementX, event.movementY)

                if (!this.loop.isPlayed) this.nextFrame()
            }
        }
        if (event.type === "mousemove")
            return;


        if (event.type === "contextmenu") {
            this.rea.eventBus.publish(Theater2D.Event.RightMouseClicked, event)
        }

        if (event.type === "click") {
            this.rea.eventBus.publish(Theater2D.Event.MouseClicked, event)

            // Collider RayCast
            if (this.hitCastEnabled) {
                const targets = this.hitCast(event)
                if (targets.length)
                    this.rea.eventBus.publish(Theater2D.Event.Intersects, targets)
            }


            // RayCast for mouse click, work without Colliders
            if (this.rayCastEnabled) {
                const raytargets = this.rayCast(event)
                if (raytargets.length)
                    this.rea.eventBus.publish(Theater2D.Event.RayCasted, raytargets)
            }
        }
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
