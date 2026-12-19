


# Реєстрація в SaverManager:

```javascript
saveManager.register('dialogues', dialogSystem);
```
Також зверни увагу на бонус у події dialogue:ended — туди передається копія поточних змінних { ...this.manager.variables }. Якщо в діалозі гравець обрав гілку з set quest = true або set give_key = "sector_card_2", ти зможеш підписатися на dialogue:ended і одразу видати предмет в інвентар або відімкнути двері.
Який наступний крок у розробці беремо в роботу (наприклад, реакція світла / дверей на події вимикачів, доопрацювання PickupInteractable або інша механіка)?






Ось повний, лаконічний приклад підключення DialogueSystemAdapter у твоєму рушії (у методі ініціалізації стейту або сцени).

```javascript
import { DialogueManager } from './DialogueManager.js';
import { DialogueSystemAdapter } from './DialogueSystemAdapter.js';
import { ReaComponent } from '/rea/ReaComponent.js';
import { KEYS } from '/rea/input/Keys.js'; // твій шлях до KEYS

// 1. Тексти діалогів (можна винести в окремі файли, як items/)
const DIALOGUES = {
    nathan: `
~ start
Nathan: Привіт, {{player}}.
Nathan: Що ти тут шукаєш?

- Шукаю ключ від щитової.
    => give_hint

- Просто проходжу повз.
    => goodbye

~ give_hint
Nathan: Перевір ящик у підсобці.
set talked_to_nathan = true
=> END

~ goodbye
Nathan: Бувай.
=> END
`
};

// 2. Створюємо UI-компонент діалогу
const dialogueComponent = ReaComponent.make({
    id: 'DialogueComponent',
    template: `
div#dialogue:
  div[onclick=@onclick]
    div
      span.bold: {{state.character}}
      span: {{state.content}}
    div#choices[-id=choices]
    br
    div.italic.right[style=font-size:13px]: Press Space to continue
    `,
    css: `
#dialogue {
    position: absolute; 
    top: 100px;
    left: calc(50% - 200px); 
    width: 400px; 
    border: rgb(185, 227, 0) 3px solid; 
    border-radius: 5px; 
    padding: 5px;
}
#choices > div { color: rgb(10, 200, 200); }
#choices > div:hover { color: rgb(185, 227, 0); cursor: pointer; }
    `,
    state: {
        character: '',
        content: '',
        onclick: (event) => {
            if (event.target.hasAttribute('data-target')) {
                const target = event.target.getAttribute('data-target');
                dialogSystem.selectChoice(target);
            }
        }
    }
});

this.rea.uis.register('dialogue', dialogueComponent.root);

// 3. Ініціалізуємо адаптер
const dialogSystem = new DialogueSystemAdapter({
    dialogueManager: new DialogueManager(),
    rea: this.rea,
    component: dialogueComponent,
    dialogues: DIALOGUES,
    eventBus: this.eventBus,
    uiName: 'dialogue',
    spaceKeyCode: KEYS.Space.code,
    hideDelay: 0 // 0 — ховати одразу після завершення (або 1500 для затримки 1.5с)
});

// Задаємо початкові змінні
dialogSystem.setVariable('player', 'Werdffelynir');

// 4. Реєструємо в SaverManager (ReaManager)
this.saveManager.register('dialogues', dialogSystem);

// 5. Передаємо в контекст InteractionManager
this.interactionManager = new InteractionManager(this.camera, {
    inventory: this.inventory,
    dialogSystem,
    ui: this.ui,
    player: this.playerController
});
```
Як це працює далі в грі:

• На рівні (у Blender): ставиш меш INT_COL_npc_nathan із userData = { type: "npc", npcName: "Натан", dialogId: "nathan" }.

• У грі: підходиш до NPC, натискаєш взаємодію -> відкривається UI, клавіша Space гортає репліки, клік по варіанту вибору викликає selectChoice(target), а прапорець talked_to_nathan = true автоматично потрапляє у збереження гри.

Підкажи, що беремо в роботу далі:
• Налаштування реакції світла / дверей на події вимикачів (switch:toggled)?
• Чи іншу механіку / систему?






