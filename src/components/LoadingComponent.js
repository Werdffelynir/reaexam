import {ReaComponent} from "/rea/ReaComponent.js";
import {Rea, REA_EVENTS} from "rea/Rea.js";
import {KEYS} from "/rea/managers/KeyboardManager.js";
import {Ut} from "/rea/tools/Ut.js";

import {UIButton} from "./ui_elements/UIButton.js";



/**
 * ```
 * REA.uis.show("LoadingComponent")
 * REA.uis.hide("LoadingComponent")
 * //or
 * REA.components.get("LoadingComponent").show()
 * REA.components.get("LoadingComponent").hide()
 * ```
 * @property props {Rea|ReaCore}
 */
export class LoadingComponent extends ReaComponent {

    constructor(props) {
        super(props);

        this.create()
    }

    create() {
        // console.log(this.id, ":setup/create")

        super.create({
            template:`
div.anchor.fixed.events-on.zmax.select-off.bg-black[style=font-size:10px;font-weight:bold;]
  div.center-center: {{state.text}}`,
            css: `
.loading-win
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  display: block;
  box-sizing: border-box;
  user-select: none
  position: fixed
  top: 0
  text-align: center
  font-size: 70px
  height: 100vh
  z-index: 666
  pointer-events: auto
  font-size: 12px
  font-weight: bold
  background: #000000ff
.loading-content
  position: relative
  --x: 0px
  --y: 0px
  top: calc(50% + var(--y))
  left: calc(50% + var(--x))
  transform: translate(-50%, -50%)
            `,
            state: {
                text: "Wait. Data loading..."
            }
        });


        if (!(this.props instanceof Rea)) {
            throw new Error(`LoadingComponent constructor parameter is not type of Rea`);
        }
        /** @type {Rea|ReaCore} */
        this.rea = this.props

        this.rea.uis.register(this.id, this.root)

        this.rea.eventBus.subscribe(REA_EVENTS.setup, (eventBus) => {
            // tooltip
        })

    }

    show() {
        this.opened = true;

        this.rea.uis.show(this.id)
    }

    hide() {
        this.opened = false;

        this.rea.uis.hide(this.id)
    }

    toggle() {
        if (this.opened ) this.hide();
        else this.show();
    }

}
