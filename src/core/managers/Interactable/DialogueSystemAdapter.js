import {ReaComponent} from "rea/ReaComponent.js";
import {REACORE_EVENTS} from "../../ReaCore.js";


function createDialogueBalloonComponent(dialogSystem) {
    const rea = dialogSystem.rea;
    const manager = dialogSystem.manager;
    const component = ReaComponent.make({
        id: "DialogueComponent",
        template: `
div
  div[onclick=@onclick]
    div
      span.bold: {{state.character}}
      span: {{state.content}}
    div#choices[-id=choices]
    br
    div.italic.right[data-next=next]: >>>
            `,
        css: `
#dialogue * {
    -webkit-font-smoothing: none;
    -moz-osx-font-smoothing: grayscale;
    font-smooth: never;
    
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    
    user-select: none;
    
    font-family: var(--font-family-mono);
}
#dialogue{
    padding: 5px 5px 0 5px;
    position: absolute; 
    top: 100px;
    left: calc(50% - 200px); 
    width: 400px; 
    image-rendering: pixelated;
    border: 8px solid transparent;
    border-image-source: url('/src/assets/images/retro/CRATE_2M.PNG');
    border-image-slice: 9 fill;   
    border-image-repeat: round;
    font-size: 20px;
    color: #a4a4a4; 
    text-shadow: -2px 0px 0px #9e6060;
}
#dialogue #choices > div, #dialogue [data-next]{  
    color: var(--cc19); 
    cursor: pointer;
}
#dialogue #choices > div:hover, #dialogue [data-next]:hover{ 
    color: var(--cc18); 
    background-image: url("/src/assets/images/retro/STEEL_1A.PNG");
    background-repeat: repeat-x;
}
#dialogue [data-next]{ font-size: 90% }
`,
        state: {
            character: "",
            content: "",
            onclick: (event) => {
                if (event.target.hasAttribute("data-target")) {
                    let target = event.target.getAttribute("data-target")
                    dialogSystem.manager.choose(target)
                }
                if (event.target.hasAttribute("data-next")) {
                    dialogSystem.manager.nextLine()
                    // console.log("NEXT", dialogSystem.manager)
                    // this.dialogSystem.manager.finish()
                }
            },
        },
    })


    rea.uis.register("dialogue", component.root)

    return component
}


export class DialogueSystemAdapter {
    /**
     * @param {Object} deps
     * @param {DialogueManager} deps.dialogueManager - екземпляр DialogueManager
     * @param {Object} deps.rea - посилання на рушій (rea.uis, rea.keyInput)
     * @param {Object} deps.component - UI-компонент діалогу (з proxyState та elements.choices)
     * @param {Object} [deps.dialogues] - словник текстів діалогів { [dialogId]: scriptString }
     * @param {Object} [deps.eventBus] - шина подій рушія
     * @param {string} [deps.uiName] - ім'я UI у rea.uis (за замовчуванням 'dialogue')
     * @param {string} [deps.spaceKeyCode] - код клавіші продовження
     * @param {number} [deps.hideDelay] - затримка приховування вікна після кінця діалогу (мс)
     */
    constructor({
                    dialogueManager,
                    rea,
                    component,
                    dialogues = {},
                    eventBus = null,
                    uiName = 'dialogue',
                    spaceKeyCode = 'Space',
                    hideDelay = 1500
                }) {
        this.manager = dialogueManager;
        this.rea = rea;
        this.component = component ?? createDialogueBalloonComponent(this);
        this.dialogues = dialogues;
        this.eventBus = eventBus;
        this.uiName = uiName;
        this.hideDelay = hideDelay;

        this.isActive = false;
        this.completedDialogues = new Set();
        this._hideTimeout = null;

        this._bindInput(spaceKeyCode);
    }

    _bindInput(spaceKeyCode) {
        this.rea.keyInput.onJustPress(spaceKeyCode, (pressed) => {
            if (!pressed || !this.isActive) return;
            this.manager.nextLine();
        });
    }

    registerDialogues(map) {
        Object.assign(this.dialogues, map);
    }

    setVariable(key, value) {
        this.manager.set(key, value);
    }

    getVariable(key, fallback = null) {
        return this.manager.get(key, fallback);
    }

    hasCompleted(dialogId) {
        return this.completedDialogues.has(dialogId);
    }

    selectChoice(target) {
        if (!this.isActive || !target) return;
        this.manager.choose(target);
    }

    start(dialogId, startNode = 'start') {
        // console.log("start", dialogId , this.dialogues[dialogId])

        const script = this.dialogues[dialogId];
        if (!script || this.isActive) return;


        this._clearHideTimer();
        this.isActive = true;
        this._clearChoices();

        this.rea.uis.show(this.uiName);
        this.eventBus?.publish(REACORE_EVENTS.UI.opened, {id: 'dialogue', action: "opened"});
        this.eventBus?.publish(REACORE_EVENTS.UIDialogue.started, { dialogId, startNode });

        this.manager.parse(script);

        this.manager.showDialogueBalloon(
            startNode,
            ({ character, text }) => {
                this.component.proxyState.character = character ? `${character} : ` : '';
                this.component.proxyState.content = text;
                this._clearChoices();
            },
            () => {
                this.component.proxyState.character = '';
                this.component.proxyState.content = '';
                this._clearChoices();
                this.isActive = false;
                this.completedDialogues.add(dialogId);

                this.eventBus?.publish(REACORE_EVENTS.UIDialogue.ended, {
                    dialogId,
                    variables: { ...this.manager.variables }
                });
                this._scheduleHide();
            },
            (choices) => {
                this._clearChoices();
                const container = this.component.elements.choices;
                for (const index in choices) {
                    const el = this._createChoiceElement(choices[index], index);
                    container.appendChild(el);
                }
            }
        );
    }

    // --- Контракт для SaverManager ---
    exportData() {
        return {
            variables: { ...this.manager.variables },
            completedDialogues: Array.from(this.completedDialogues)
        };
    }

    importData(data) {
        if (!data) return;

        if (this.isActive) {
            this.manager.finish();
            this._clearHideTimer();
            this.rea.uis.hide(this.uiName);
            this.eventBus?.publish(REACORE_EVENTS.UI.closed, {id: "dialogue", action: "closed"});
            this.isActive = false;
        }

        const restoredVars = Object.create(null);
        if (data.variables) {
            Object.assign(restoredVars, data.variables);
        }
        this.manager.variables = restoredVars;
        this.completedDialogues = new Set(data.completedDialogues || []);
    }

    _createChoiceElement(choice, index) {
        const div = document.createElement('div');
        div.dataset.target = choice.target;
        div.dataset.index = index;
        div.textContent = choice.text;
        return div;
    }

    _clearChoices() {
        if (this.component?.elements?.choices) {
            this.component.elements.choices.textContent = '';
        }
    }


    close() {
        this.rea.uis.hide(this.uiName);
        this.eventBus?.publish(REACORE_EVENTS.UI.closed, {id: "dialogue", action: "closed"});
        this.eventBus?.publish(REACORE_EVENTS.UIDialogue.hidden, {});
    }

    _scheduleHide() {
        this._clearHideTimer();
        if (this.hideDelay <= 0) {
            this.close()
            return;
        }

        this._hideTimeout = setTimeout(() => {
            this.close()
            this._hideTimeout = null;

        }, this.hideDelay);
    }

    _clearHideTimer() {
        if (this._hideTimeout !== null) {
            clearTimeout(this._hideTimeout);
            this._hideTimeout = null;
        }
    }
}

// this.rea.uis.hide(this.uiName);
// this.eventBus?.publish(REACORE_EVENTS.UI.closed, {is: "dialogue"});
// this.eventBus?.publish(REACORE_EVENTS.UIDialogue.hidden, {});