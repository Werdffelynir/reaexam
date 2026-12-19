import {ReaComponent} from "/rea/ReaComponent.js";
import {Rea, REA_EVENTS} from "/rea/Rea.js";
import {REACORE_EVENTS} from "../../core/ReaCore.js";



const HTML = `
div.noteBox[-id=noteBox]
  div.note
    div.table
      i.left: {{state.note.name}}
      i.right: {{state.note.description}}
      b.right.btn[onclick=@onClose]: [ x ]
    br
    h3: {{state.note.title}}
    br
    div.text: {{state.note.text}}
    br
    div.table
      i.left: {{state.note.author}}
      i.right: {{state.note.date}}
`;
const CSS = `
#NoteUIComponent{
  position: absolute;
  z-index: 666;
  pointer-events: none;
  user-select: none;
}
.btn {pointer-events: visible;}
.noteBox{
  width: 600px;
  height: fit-content;
  background: var(--cc18);
  color: var(--cc1);
  position: absolute;
  left: calc(50vw - 300px);
  top: 20vh;
  
}
.noteBox .note{padding: 10px}
.noteBox .note h3{text-wrap: balance;}
.noteBox .note .text{
  text-wrap: pretty;
  overflow-wrap: break-word;
  hyphens: auto;
}
`;

export class NoteUIComponent extends ReaComponent {

    constructor(props) {

        super({
            id: "NoteUIComponent",
            template: HTML,
            css: CSS,
            state: {
                isOpened: false,
                note: {
                    name: "",
                    description: "",
                    title: "",
                    text: "",
                    author: "",
                    date: ""
                },
                onClose: (event) => {
                    this.close()
                },
            },
        });

        if (!props.rea instanceof Rea) {
            console.warn(`Parameter props.rea must have a Rea instance type`);
        }
        this.rea = props.rea

        this.create()

        this.rea.uis.register(this.id, this.root)
    }

    get isActive() {
        return this.getState(`isOpened`)
    }

    open(noteItem) {
        for (const [key, val] of Object.entries(noteItem)) {
            this.setState(`note.${key}`, val || "");
        }
        this.rea.uis.show(this.id)

        this.setState(`isOpened`, true);
        this.rea.eventBus.publish(REACORE_EVENTS.UI.opened, {id: "note", action: "opened", data: noteItem});
    }

    close() {
        this.rea.uis.hide(this.id)

        this.setState(`isOpened`, false);
        this.rea.eventBus.publish(REACORE_EVENTS.UI.closed, {id: "note", action: "closed"});
    }
}

// this.rea.eventBus.publish(REACORE_EVENTS.UINote.opened, noteItem);
// this.rea.eventBus.publish(REACORE_EVENTS.UINote.closed);


// NoteUIComponent
// export const NoteUIComponent0 = ReaComponent.make({
//     id: "NoteUIComponent",
//
//     template: HTML,
//     css: CSS,
//     state: {
//         isOpen: false,
//         note: {
//             name: "",
//             description: "",
//             title: "",
//             text: "",
//             author: "",
//             date: ""
//         },
//         onClose: (e) => {
//             NoteUIComponent.close()
//         },
//     },
//     methods: {
//         init({rea}) {
//             this.rea = rea ?? REA;
//         },
//         open(noteItem) {
//             for (const [key, val] of Object.entries(noteItem)) {
//                 this.setState(`note.${key}`, val || "");
//             }
//             this.setState("isOpen", true);
//             this.rea.uis.show(this.id)
//         },
//
//         close() {
//             this.state.set("isOpen", false);
//             this.rea.uis.hide(this.id)
//         }
//     }
// });


