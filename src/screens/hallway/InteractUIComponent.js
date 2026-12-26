import {ReaComponent} from "rea/ReaComponent.js";
import {Rea, REA_EVENTS} from "rea/Rea.js";
import {REACORE_EVENTS} from "../../core/ReaCore.js";


const HTML = `
div
  div.pointBox
    div.point
  div.promptBox
    div.prompt: {{state.prompt}}
  div.toastBox
    div.toast: {{state.toast}}
`;

const CSS = `
#interactUIComponent{
  position: absolute;
  z-index: 666;
  top: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  user-select: none;
}
.pointBox{
  position: absolute;
  top: calc(50vh - 2px);
  left: calc(50vw - 2px);
}
.point{
  width: 4px;
  height: 4px;
  background: var(--cc1);
}
.promptBox{
  width: max-content;
  position: absolute;
  top: calc(50vh - 10px);
  left: calc(50vw - -20px);
  color: var(--cc1);
}
`;

export class InteractUIComponent extends ReaComponent {

    constructor(props) {
        super({
            id: "InteractUIComponent",
            template: HTML,
            css: CSS,
            state: {
                prompt: "",
                toast: "",
            },
        });

        if (!props.rea instanceof Rea) {
            console.warn(`Parameter props.rea must have a Rea instance type`);
        }
        this.rea = props.rea
        this.create()
        this.rea.uis.register(this.id, this.root)
        this.rea.uis.show(this.id)

        // this._locked = () => {
        //     console.log(1)
        // }
        // this._free = () => {
        //     console.log(2)
        // }
    }

    // render({root, parent} = {}) {
    //
    //     console.log(1)
    //     // this.eventBus.subscribe(REACORE_EVENTS.Mouse.locked, this._locked)
    //     // this.eventBus.subscribe(REACORE_EVENTS.Mouse.free, this._free)
    //
    // }

    // unmount(p){
    //     super.unmount(p)
    //
    //     console.log(2)
    //     // this.eventBus.unsubscribe(REACORE_EVENTS.Mouse.locked, this._locked)
    //     // this.eventBus.unsubscribe(REACORE_EVENTS.Mouse.free, this._free)
    // }

    showPrompt(message) {
        const formatted = message ? ` [ ${message} ] ` : "";
        if (this.state.prompt !== formatted) {
            this.state.set("prompt", formatted);
        }
    }

    showMessage(message, duration = 2500) {
        clearTimeout(this._toastTimer);
        this.state.set("toast", message);

        this._toastTimer = setTimeout(() => {
            this.state.set("toast", "");
        }, duration);
    }
}


export const InteractUIComponent0 = ReaComponent.make({
    id: "InteractUIComponent",
    template: `
    div
      div.pointBox
        div.point
      div.promptBox
        div.prompt: {{state.prompt}}
      div.toastBox
        div.toast: {{state.toast}}
    `,
    css: `
    #interactUIComponent{
      position: absolute;
      z-index: 666;
      top: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none;
      user-select: none;
    }
    .pointBox{
      position: absolute;
      top: calc(50vh - 2px);
      left: calc(50vw - 2px);
    }
    .point{
      width: 4px;
      height: 4px;
      background: var(--cc1);
    }
    .promptBox{
      width: max-content;
      position: absolute;
      top: calc(50vh - 10px);
      left: calc(50vw - -20px);
      color: var(--cc1);
    }
    `,
    state: {
        prompt: "",
        toast: ""
    },
    methods: {
        init({rea}) {
            this.rea = rea ?? REA;
        },

        showPrompt(message) {
            const formatted = message ? ` [ ${message} ] ` : "";
            if (this.state.prompt !== formatted) {
                this.state.set("prompt", formatted);
            }
        },

        showMessage(message, duration = 2500) {
            clearTimeout(this._toastTimer);
            this.state.set("toast", message);

            this._toastTimer = setTimeout(() => {
                this.state.set("toast", "");
            }, duration);
        }
    }

});



// state: {
//     prompt: "Hello",
//     note: {}
// },
// methods: {
//     showMessage (message) {
//         console.log("showMessage ???? ", message)
//     },
//     showPrompt (message) {
//         if (this.state.prompt !== message) {
//             if (message) message = ` [ ${message} ] `
//             this.state.set("prompt", message)
//         }
//     },
// }
// this.interactUIComponent.onState("messageBoxShow", show => {
//     if (show) this.interactUIComponent.element("messageBox").style.display = "block"
//     else this.interactUIComponent.element("messageBox").style.display = "none"
//     console.log("show ???? ", show)
// })
// this.interactUIComponent.setState("messageBoxShow", false)

