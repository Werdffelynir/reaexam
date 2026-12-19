import {Rea, REA_EVENTS} from "rea/Rea.js";
import {ReaComponent} from "rea/ReaComponent.js";

export const REACORE_EVENTS = {
    // --- ІГРОВИЙ СВІТ ТА ЛОГІКА (Команди й події сутностей) ---
    Level: {
        loaded: 'level:loaded',
        usableActivated: 'level:usableActivated',
    },
    Trigger: {
        enter: 'trigger:enter',
        exit: 'trigger:exit',
        // trigger:<type>:enter/exit
    },
    Interactable: {
        switchToggled: 'switch:toggled',
    },
    Container: {
        open: 'container:open',     // Ящик у світі відкрився і просить показати лут
        close: 'container:close',
    },
    Note: {
        open: 'note:open',               // Записка (зі столу чи рюкзака) просить відкрити текст
        close: 'note:close',
    },
    Items: {
        tool: 'tool:',
    },
    Inventory: {
        changed: 'inventory:changed',    // Змінились слоти/предмети в масиві даних
    },
    Equipment: {
        changed: 'equipment:changed',
    },
    PlayerStats: {
        died: 'player:died',
        statsChanged: 'player:statsChanged',
    },
    Mouse: {
        free: 'mouse:free',
        locked: 'mouse:locked',
        change: 'mouse:change',
        lockError: 'mouse:lockError',
    },

    // Universal events for all windows. Window state facts: opened / closed
    // REACORE_EVENTS.UI.opened {id, data}
    UI: {
        opened: 'ui:opened',
        closed: 'ui:closed',
    },
    UIDialogue: {
        started: 'ui:dialogue:started',
        ended: 'ui:dialogue:ended',
        hidden: 'ui:dialogue:hidden',
    },

};

/**
* # Rea. Gloabal Application Instance
*
*
* # Core events
* ```
* eventBus.subscribe(REA_EVENTS.ready, ()=>{})

* REA_EVENTS.setup
* REA_EVENTS.ready

* # Loop events
*
* REA_EVENTS.loop.start|stop|pause|resume|toggle
* ```
*/
export class ReaCore extends Rea {

    async setup(params) {

        await super.setup(params)

        // Component example.
        // However, it is better to use a separate subclass extends, that implements the loading progress component.
        this.modalUpscreen = new ReaComponent( {
            id: "LoadingPage",
            template:`div.fixed.top.fill.bg-black.tan.center.events-on.zmax.select-off[style=padding-top:40%;]: {{state.text}}`,
            state: {
                text: ""
            }
        })
        this.modalUpscreen.create()
        this.modalUpscreen.proxyState.text = "Loading..."
        this.modalUpscreen.mount(document.body)



        this.createMainloop()

        //
        //
        //
        //
        //
        // Registered Components
        //
        this.setupComponents()

        this.modalUpscreen.unmount()
        //
        //
        //
        // Run trigger after setup
        //
        this.eventBus.publish(REA_EVENTS.ready)

        this.state.set('status', REA_EVENTS.ready);
    }

    setupComponents () {
        this.components.get("EscMenuComponent").setup()
    }


    createMainloop() {
        const modules = this.modules.collection.values()

        this.loop.start()
        this.loop.pause()
    }

}







