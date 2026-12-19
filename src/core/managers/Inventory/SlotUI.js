import {ReaComponent} from "/rea/ReaComponent.js";
import {Cssme} from "/rea/cssme/Cssme.js";
import {UtAudio} from "/src/utils/UtAudio.js";


let _ui_slot_counter = 0

export const SlotUI = function ({id, type, label, title, icon, count, onAction, onOption}) {

    const btn = new ReaComponent({
        id: "SlotUI" + (++_ui_slot_counter),
        template: `
span
  div.ui-slot[onclick=@onAction][oncontextmenu=@onOption][title=@title]
    div.count: {{state.count}}
    div.label
`,
        css: `
@layer ui_button {
    :root {
        --icon: url(/src/assets/icons/help.svg);
    }
    .ui-slot{
        background-image: var(--icon);
        background-color: var(--cc18);
        width: 50px;
        height: 50px;
        cursor: pointer;
        text-align: left;
    }
    .ui-slot:hover > *{
        color: var(--cc1);
    }
    .ui-slot .label{}
    .ui-slot .count{
        text-align: right;
        font-size: 12px;
    }
}
`,
        state: {
            id: id,
            type: type,
            icon: icon ?? "help.svg",
            count: count ?? "",
            label: label,
            title: title,
            onAction: (event) => {
                UtAudio.playClick()
                onAction?.call?.(null, {...btn.stateReactive.getCleanState()});
            },
            onOption: (event) => {
                UtAudio.playClick()
                onOption?.call?.(null, {...btn.stateReactive.getCleanState()});
            },
        }
    })

    btn.create()

    Cssme.variables(btn.root).set("--icon", ` url(/src/assets/icons/${btn.state.icon})`)

    return btn.root
}


