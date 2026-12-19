import {ReaModule} from "rea/ReaModule.js";
import {REA_EVENTS} from "rea/Rea.js";
import {ReaComponent} from "rea/ReaComponent.js";


export default class DockPlugin {

    async install(params) {

        // console.log(this.id, ":installed")

        this.comp = new ReaComponent({
            template: `
div
  div.anchor.fixed
    div.dock-plugin.bottom-left
      div.table.tablefixed.tablenowrap
        div: Screen: 
        b[style=width:55%;padding-left:3px;]: {{state.screen}}
      div.table.tablefixed
        div: Loop on:
        b[style=width:55%;padding-left:3px;]: {{state.played}}
      div.table.tablefixed
        div: fixedDelta: 
        b[style=width:55%;padding-left:3px;]: {{state.fixedDelta}}
      div.table.tablefixed
        div: 
          div: timeScale:
            b[style=padding-left:12px;]: {{state.timeScale}}
        div[style=width:55%;]:
          input[type=range][min=0.1][max=3][step=0.1][value=@timeScale]
      div.right
        span.link.moccasin[id=playAnimation][@play]: [animation]
        span.link[@close]: [close]
            `,
            css: `
.dock-plugin{
    --fsize:13px;
    width:300px;
    height:auto;
    padding:5px;
    z-index:100;
    background-color: var(--cc16);
    border: var(--bordersize) solid var(--bordercolor);
    font-size: var(--fsize);
}
            `,
            state: {
                screen: "No",
                played: false,
                fixedDelta: 0,
                timeScale: 1.0,
                close: () => {
                    REA.uis.hide("DockPlugin")
                },
                play: (e) => {
                    if (REA.loop.isPlayed) REA.loop.pause()
                    else REA.loop.resume()

                },
            }
        })
        this.comp.create()

        this.comp.onState("timeScale", (newValue, prev) => {
            newValue = parseFloat(newValue)
            if (!isNaN(newValue) && newValue > 0 && newValue !== REA._loop.timeScale)
                REA._loop.timeScale = newValue ?? 1.0
        })

        this.comp.root.style.backgroundColor = "#31314d"
        this.comp.root.style.color = "#c2c2dc"

        REA.uis.register("DockPlugin",  this.comp.root)
        REA.uis.show("DockPlugin")

        await REA.modules.register("DockPlugin", new ReaModule({
            updatable: true,
            update: this.update.bind(this),
        }))


        this._onResume = () => {
            const fixedDelta = REA.loop.fixedDelta?.toFixed?.(3)

            // show equal param from REA.config.fps
            const fps = 1.0 / REA.loop.fixedDelta
            for (const [key, value] of Object.entries({
                "screen": REA.screens.current?.id,
                "played": REA.loop.isPlayed,
                "fixedDelta": fixedDelta + ` fps: ${fps}`,
                "timeScale": REA.loop.timeScale?.toFixed?.(1) ,
            })) {

                this.comp.setState(key, value)
            }

            if (!!REA.loop?.isPlayed) this.comp.elements["playAnimation"].textContent = "[pause]"
            else this.comp.elements["playAnimation"].textContent = "[play]"
        }

        ;[
            REA_EVENTS.loop.resume,
            REA_EVENTS.loop.start,
            REA_EVENTS.loop.stop,
            REA_EVENTS.loop.pause,
            REA_EVENTS.screen.changed,
        ].forEach(eventName => {
            REA.eventBus.subscribe(eventName, this._onResume)
        })

    }

    async uninstall(params) {

    }

    update(delta) {
    }

    importData() {
        return {}
    }

    exportData() {
        return {}
    }
}
