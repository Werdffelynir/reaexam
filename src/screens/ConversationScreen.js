import {ReaScreen} from "/rea/ReaScreen.js"
import {DialogueManager} from "../components/dialogue/DialogueManager.js";
import {ReaComponent} from "/rea/ReaComponent.js";
import {KEYS} from "/rea/managers/KeyboardManager.js";
import {Doom} from "/rea/tools/Doom.js";
import {UtAudio} from "../utils/UtAudio.js";
import {Ut} from "../../rea/tools/Ut.js";




const dialogueText01 = `
~ start
Nathan: Hello, {{player}}.
Nathan: What are you doing here?

- I'm looking for work.
    => work

- Just passing by.
    => goodbye

~ work

Nathan: I have a job for you.

set quest = true
=> END

~ goodbye

Nathan: Goodbye.
=> END
`

export class ConversationScreen extends ReaScreen {

    title = "Conversation"


    async install() {
        this.eventBus.subscribe("IndexScreen:Created", () => {
            const indexScreen = this.rea.screens.get("IndexScreen")
            indexScreen.addButton(this.title, (change) => {
                change(this.id)
            })
        })
    }


    async setup() {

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

        this.createDialogueComponent()
    }


    createDialogueComponent() {
        this.component = ReaComponent.make({
            id: "DialogueComponent",
            template: `
div: DialogueManager
  div[onclick=@onclick]
    div
      span.bold: {{state.character}}
      span: {{state.content}}
    div#choices[-id=choices]
    br
    div.italic.right[style=font-size:13px]: Press Space to continue
            `,
            css: `
#dialogue{
    position: absolute; 
    top: 100px;
    left: calc(50% - 200px); 
    width: 400px; 
    border: rgb(185,227,0) 3px solid; 
    border-radius: 5px; padding: 5px}
#choices > div{ color:rgb(10, 200, 200); }
#choices > div:hover{ color:rgb(185, 227,0); cursor: pointer; }
`,
            parent: this.root,
            state: {
                character: "",
                content: "",
                onclick: (event) => {

                    if (event.target.hasAttribute("data-target")) {
                        let target = event.target.getAttribute("data-target")
                        manager.choose(target)
                    }
                },
            },
        })

        this.rea.uis.register("dialogue", this.component.root)
        this.rea.uis.show("dialogue")


        const manager = new DialogueManager()
        this.dialogueManager = manager

        manager.parse(dialogueText01)

        manager.set("player", "Werdffelynir")

        manager.showDialogueBalloon(
            "start",
            ({ character, text }) => {
                this.component.proxyState.character = character+" : "
                this.component.proxyState.content = text
            },
            () => {
                this.component.proxyState.character = ""
                this.component.proxyState.content = "Dialogue ended"
                Ut.delay(_ => this.rea.uis.hide("dialogue"), 5000).start()
            },
            choices => {
                this.component.elements.choices.textContent = ''
                for (const index in choices) {
                    let choice = choices[index];
                    this.component.elements.choices.appendChild(
                        Doom.create('div', {
                            "data-target": choice.target,
                            "data-index": index,
                        }, choice.text)
                    )
                }
            }
        )


        this.rea.keyInput.onJustPress(KEYS.Space.code, (pressed, event) => {
            if (!pressed) return;
            manager.nextLine()
        })

        this.rea.keyInput.onJustPress(KEYS.KeyC.code, (pressed, event) => {
            if (!pressed) return
            console.log("call next", manager)
        })

    }


    render({parent, root}) {
        // console.log("Screen:render", parent, root)
        this.rea.uis.show("dialogue")

        this.dialogueManager.goto("start")
    }


    async change(params) {
        console.log(this.id, ":change", params)
        if (this.page)
            this.page.mount()
    }


    destroy() {
        super.destroy();

        this.rea.uis.hide("dialogue")

        if (this.page && this.page.isMounted) this.page.unmount()
    }
}




/*
addControlDevCamera() {
    const cameraControls = new OrbitControls(this.theater.camera, this.theater.renderer.domElement);
    cameraControls.enabled = true;
    cameraControls.enableDamping = true;
    cameraControls.screenSpacePanning = true;
    cameraControls.dampingFactor = 0.1;
    cameraControls.keys = {
        LEFT: 'KeyA',
        RIGHT: 'KeyD',
        UP: 'KeyW',
        BOTTOM: 'KeyS'
    }

    // theater.cameraControls.listenToKeyEvents(window)

    cameraControls.removeEventListener( 'change', this.theater.update.bind(this.theater) );
    cameraControls.addEventListener( 'change', this.theater.update.bind(this.theater) );

    return cameraControls;
}
*/


