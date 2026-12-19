import {ReaComponent} from "/rea/ReaComponent.js";
import {UtAudio} from "/src/utils/UtAudio.js";



let _ui_input_counter = 0

const TEMPLATE_INPUTS = `
div.ui-input.table.tablefixed
  div.ui-label
    span.inlineblock: {{state.label}}
  div
    input[type=@type][value=@value][style=width:100%;][oninput=@onchange][oninput=@oninput]
`
const TEMPLATE_INPUT_RANGE = `
div.ui-input.table.tablefixed
  div.ui-label
    span.inlineblock: {{state.label}}
    span.inlineblock: {{state.value}}
  div
    input[type=@type][value=@value][style=width:100%;][oninput=@onchange][oninput=@oninput]
`

export const UIInput = function ({
                                     title,
                                     label,
                                     value,
                                     type,
                                     name,
                                     description,
                                     onchange,
                                     oninput,
                                     min,
                                     max,
                                     step,
                                 }) {

    const btn = new ReaComponent({
        id: "UIInput" + (++_ui_input_counter),
        template: `
div.ui-input.table.tablefixed
  div.ui-label
    span.inlineblock[-id=labelRow]: {{state.label}}
    span.inlineblock[-id=valueRow]: {{state.value}}
  div
    input[-id=input][type=@type][value=@value][style=width:100%;][oninput=@onchange][oninput=@oninput]
`,
        css: `
@layer ui_input {
    .ui-label {
        span:first-child {
            width: 70%;
        }
        span:last-child {
            width: 30%;
        }
    }
    .ui-input{
        padding: 0 3px;
    }
}
`,
        state: {
            title: title ?? "",
            description: description ?? "",
            label: label ?? "",
            name: name ?? "",
            type: type ?? "string",
            value: 0,
            onchange: (event) => {
                // console.log(1)
                onchange?.call?.(event, event.target.value, event);
            },
            oninput: (event) => {
                // console.log(2)
                oninput?.call?.(event, event.target.value, event);
            },
        }

    })

    btn.create()

    if (type !== "range") {
        btn.element("valueRow").remove()
    }
    if (value !== undefined) {
        btn.state.set('value', value)
    }
    if (name !== undefined) {
        btn.state.set('name', name)
    }

    // min,max,step
    if (min !== undefined) {
        btn.element("input").setAttribute("min", min )
    }
    if (max !== undefined) {
        btn.element("input").setAttribute("max", max )
    }
    if (step !== undefined) {
        btn.element("input").setAttribute("step", step )
    }

    return btn.root
}



