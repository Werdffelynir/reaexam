import {ReaScreen} from "rea/ReaScreen.js";
import {ReaComponent} from "rea/ReaComponent.js";
import {UtAudio} from "../utils/UtAudio.js";
import {EventMouseType} from "rea/managers/MouseManager.js";

export class GameScreen extends ReaScreen {

    title = "The Game"

    _tweens = new Map()

    async setup() {
        // console.log(this.id, "setup/create")

        this.create({
            template: `
div
  div.topmenu.table
    span.button[style=width: 100px;][@on_back]: back
    h3[style=padding:10px;]: ${this.title}
            `,
            css: ``,
            state: {
                on_back: (e, target) => {
                    UtAudio.playClick()
                    this.rea.screens.change("IndexScreen")
                },
            },
        });

        this.createDraggableComponent()
    }

    createDraggableComponent() {
        const win = {
            width: 600,
            height: 400,
        }
        const comp = ReaComponent.make({
            id: "DnD",
            template: `
        div.absolute.top.border
          div.table[id=header]
            h3: Draggable Component
            div.button[style=width:30px;][onclick=(e)=>REA.uis.hide("DnD")]: x
          div[id=inspector]
          div[id=canvas]
        `,
            css: `
        #DnD
          width: ${win.width}px
          background: var(--cc18)
          color: var(--cc1)
        #header
          background: var(--cc5)
          color: var(--cc16)
        #header h3
            padding: 0 20px
        [data-id=inspector]
          background: var(--cr16)
        [data-id=canvas]
          overflow: hidden
          position: relative
          width:${win.width-6}px
          height:${win.height}px
          background-color: var(--cc12)
        `,
        })

        this.rea.uis.register(comp.id, comp.root)
        this.rea.uis.setDraggable(comp.id, comp.elements['header'])

        this.rea.uis.get(comp.id).style.top = `100px`
        this.rea.uis.get(comp.id).style.left = `calc(50vw - ${win.width/2}px)`
    }

    destroy() {
        // console.log(this.id, ":destroy")
        this.rea.uis.hide("DnD")
    }

    render() {
        document.title = this.title

        this.rea.uis.show("DnD")
    }

    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }
    }

    eventKeyboard(event, detail, pressed) {
        // console.log("key", {event, detail})
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)

    }

    eventMouse(event, detail) {
        // console.log("eventMouse:", this.mouseInput, {event, detail})
        if (event.type === EventMouseType.Mousemove) return;
    }
}
