import {ReaComponent} from "rea/ReaComponent.js";
import {Rea} from "rea/Rea.js";
import {KEYS} from "rea/managers/KeyboardManager.js";
import {Ut} from "rea/tools/Ut.js";
import {UIButton} from "./ui_elements/UIButton.js";
import {REACORE_EVENTS} from "../core/ReaCore.js";




export class EscMenuComponent extends ReaComponent {

    create() {
        // console.log(this.id, ":setup/create")

        super.create({
            template: `
div.fill.top[style=background:#000000aa;z-index:666;]
  div.margin-auto.theme-border[style=width:400px;min-height:300px;margin-top:10%;padding:10px;background:var(--cc12);]
    h2.center: {{state.title}}
    h3.center[style=min-height:30px]: {{state.desc}}
    div.center
      div.buttons[id=buttons]
`,
            css: `
@layer EscMenuComponent
    :root
        --theme-border: var(--bordersize) solid var(--bordercolor)
    
    .theme-border
        border: calc(var(--bordersize) + 5px) solid var(--bordercolor)
    

            `,
            state: {
                loopIsPlayed: undefined,
                title: "PAUSE",
                desc: "",
            },
        });

        if (!(this.props instanceof Rea)) {
            throw new Error(`LoadingComponent constructor parameter is not type of Rea`);
        }
        /** @type {Rea|ReaCore} */
        this.rea = this.props

        this.elements.buttons.appendChild(UIButton("Main Menu", async (e) => {
            await this.rea.screens.change("IndexScreen")
            this.hide();
        }))
    }

    /**
     * `addButton("Goto screen", async (change) => { change("IndexScreen") })`
     *
     * ```js
     * this.eventBus.subscribe(REA_EVENTS.ready, () => {
     *     const escUiComp = this.rea.components.get("EscMenuComponent")
     *
     *     escUiComp.addButton("Cube3D", (change) => {
     *         change("CSSCube3DScreen")
     *     })
     * })
     * ```
     * @param title
     * @param callback
     */
    addButton(title, callback) {
        this.elements.buttons.appendChild(UIButton(title, async (e) => {
            await callback(this.rea.screens.change.bind(this.rea.screens))
            this.hide();
        }))
    }


    setup() {
        this.create()

        this.rea.uis.register(this.id, this.root)

        this.bindEvent();
    }

    show() {
        if (this.rea.screens?.current?.id === "IndexScreen") return;

        this.opened = true;
        this.rea.uis.show(this.id)
        this.rea.eventBus.publish(REACORE_EVENTS.UIPause.opened)

        if (this.rea.loop.isPlayed) {
            this.setState("loopIsPlayed" , true)
            this.rea.loop.pause()
        }
    }

    hide() {
        this.opened = false;
        this.rea.uis.hide(this.id)
        this.rea.eventBus.publish(REACORE_EVENTS.UIPause.closed)

        if (this.hasState("loopIsPlayed") && this.getState("loopIsPlayed") === true) {
            this.rea.loop.resume()
            this.setState("loopIsPlayed" , false)
        }
    }

    toggle() {
        if (this.opened ) this.hide();
        else this.show();
    }

    bindEvent() {
        // this.rea.keyInput.onJustPress(KEYS.Escape.code, (event, modify) => {
        //     // console.log(this.rea.keyInput)
        //     this.toggle()
        // })
    }

}












