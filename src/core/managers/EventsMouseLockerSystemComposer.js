import {MouseLocker} from "./MouseLocker.js";
import {REACORE_EVENTS} from "../ReaCore.js";




export class EventsMouseLockerSystemComposer {

    constructor({
                    rea,
                    renderer,
                    noteUI,
                }) {
        this.rea = rea
        /**@type {EventBus} */ this.eventBus = rea.eventBus
        this.loop = rea.loop
        this.renderer = renderer
        this.noteUI = noteUI
        this.activeModals = new Set();
    }

    destroy() {

        this.eventBus.unsubscribe(REACORE_EVENTS.Mouse.locked, this._locked)
        this.eventBus.unsubscribe(REACORE_EVENTS.Mouse.free, this._free)
        this.eventBus.unsubscribe(REACORE_EVENTS.UIDialogue.started, this._started)
        this.eventBus.unsubscribe(REACORE_EVENTS.UIDialogue.hidden, this._hidden)
        this.eventBus.unsubscribe(REACORE_EVENTS.UI.opened, this._opened)
        this.eventBus.unsubscribe(REACORE_EVENTS.UI.closed, this._closed)
        this.eventBus.unsubscribe(REACORE_EVENTS.Note.open, this._open)
    }

    setup() {
        const {rea, renderer, loop, eventBus, activeModals} = this


        MouseLocker.init(rea, renderer.domElement)
        MouseLocker.requestLock(renderer.domElement)


        this._locked = () => {
            loop.resume()
        }
        eventBus.subscribe(REACORE_EVENTS.Mouse.locked, this._locked);


        this._free = () => {
            loop.pause()
        }
        eventBus.subscribe(REACORE_EVENTS.Mouse.free, this._free);


        this._opened = (payload) => {
            activeModals.add(payload.id);
            MouseLocker.unlock();
        }
        eventBus.subscribe(REACORE_EVENTS.UI.opened, this._opened);


        this._closed = (payload) => {
            activeModals.delete(payload.id);
            if (activeModals.size === 0) {
                MouseLocker.requestLock(renderer.domElement);
            }
        }
        eventBus.subscribe(REACORE_EVENTS.UI.closed, this._closed);


        this._open = data => {
            this.noteUI?.open(data);
        }
        eventBus.subscribe(REACORE_EVENTS.Note.open, this._open);


        this._started = () => {
            activeModals.add('dialogue');
            MouseLocker.unlock();
        }
        eventBus.subscribe(REACORE_EVENTS.UIDialogue.started, this._started);


        this._hidden = () => {
            activeModals.delete('dialogue');
            if (activeModals.size === 0) {
                MouseLocker.requestLock(renderer.domElement);
            }
        }
        eventBus.subscribe(REACORE_EVENTS.UIDialogue.hidden, this._hidden);

    }
}