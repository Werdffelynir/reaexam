import {ReaComponent} from "/rea/ReaComponent.js";
import {UtAudio} from "/src/utils/UtAudio.js";


let _ui_buttons_counter = 0

export const UIButton = function (name, callback) {

    const btn = new ReaComponent({
        id: "UIButton" + (++_ui_buttons_counter),
        template: `
div
  div.button.ui-button[onclick=@onUserClick]: {{state.title}}
`,
        css: `
@layer ui_button {
    .ui-button{
        background-color: var(--cc18);
        
    }
    .ui-button:hover{
        color: var(--cc1);
        background-color: var(--cc19);
    }
}
`,
        state: {
            title: name,
            onUserClick: (event) => {
                UtAudio.playClick()
                callback?.call?.(null, event);
            }
        }
    })

    btn.create()

    return btn.root
}


