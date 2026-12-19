import {MouseLocker} from "./MouseLocker.js";
import {REACORE_EVENTS} from "../ReaCore.js";



export class EventsMouseLockerSystemComposer {
    constructor({
                    rea,
                    renderer,
                    noteUI,
                }) {
        this.rea = rea
        this.eventBus = rea.eventBus
        this.loop = rea.loop
        this.renderer = renderer
        this.noteUI = noteUI
        this.activeModals = new Set();
    }


    setup() {
        const {rea, renderer, loop, eventBus, activeModals} = this


        MouseLocker.init(rea, renderer.domElement)
        MouseLocker.requestLock(renderer.domElement)

        eventBus.subscribe(REACORE_EVENTS.Mouse.locked, () => {
            loop.resume()
        });
        eventBus.subscribe(REACORE_EVENTS.Mouse.free, () => {
            loop.pause()
        });

        eventBus.subscribe(REACORE_EVENTS.UI.opened, (payload) => {
            activeModals.add(payload.id);
            MouseLocker.unlock();
        });

        eventBus.subscribe(REACORE_EVENTS.UI.closed, (payload) => {
            activeModals.delete(payload.id);
            if (activeModals.size === 0) {
                MouseLocker.requestLock(renderer.domElement);
            }
        });

        eventBus.subscribe(REACORE_EVENTS.Note.open, data => {
            this.noteUI?.open(data);
        });

        eventBus.subscribe(REACORE_EVENTS.UIDialogue.started, () => {
            activeModals.add('dialogue');
            MouseLocker.unlock();
        });

        eventBus.subscribe(REACORE_EVENTS.UIDialogue.hidden, () => {
            activeModals.delete('dialogue');
            if (activeModals.size === 0) {
                MouseLocker.requestLock(renderer.domElement);
            }
        });

    }
}