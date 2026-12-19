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







# --------------------------------

```js
const manager = new DialogueManager()

manager.parse(dialogueText01)
manager.set("player", "Alex")
```

`parse()` реєструє всі вузли. `set()` встановлює змінну, яку можна використовувати в тексті діалогу.

### 2. Запуск діалогу

```js
manager.showDialogueBalloon(
    "start",
    ({ character, text }) => {
        console.log(character, text)
    },
    () => {
        console.log("Dialogue ended")
    },
    choices => {
        console.log(choices)
    }
)
```

Параметри:

- `onLineCallback` — отримує ім'я персонажа та текст репліки.
- `onEndCallback` — викликається при завершенні діалогу.
- `onChoicesCallback` — отримує масив варіантів вибору; порожній масив означає, що вибір очищено.

### 3. Керування діалогом з UI

```js
// Коли гравець натискає кнопку продовження:
manager.nextLine()

// Коли гравець обирає другий варіант:
manager.choose(1)
```

Індекси починаються з `0`. Менеджер сам переходить до потрібного вузла.

### 4. Результат твого прикладу

- `start` — дві репліки Nathan.
- Вибір `I'm looking for work.` переводить у `work`, встановлює `quest = true` і завершує діалог.
- Вибір `Just passing by.` переводить у `goodbye` і завершує діалог.

Після завершення значення `quest` залишається у `manager.variables`. Змінні не очищуються між діалогами.
# --------------------------------





Інтерпретація:

- Немає `choice` у результаті `parse()` — проблема у форматі тексту або парсері.
- `choice` є, але `nextLine()` до нього не доходить — проблема в індексі, переходах або попередньому стані.
- `parsed choices` містить варіанти, але UI їх не показує — перевір `onChoicesUpdate` та обробник у UI.
- `onChoicesUpdate` не викликається — перевір, чи передаєш четвертий аргумент у `showDialogueBalloon()`.

## 4. Формат діалогу, який підтримує цей парсер

text
```
~ start
Guide: Welcome!
- Go left
=> left
- Go right
=> right
- Go forward
=> forward
- Go backward
=> backward

~ left
Guide: You went left.
=> END

~ right
Guide: You went right.
=> END

~ forward
Guide: You went forward.
=> END

~ backward
Guide: You went backward.
=> END
```








# Balloon

```
div#dialogue-balloon
  div#dialogue-character
  div#dialogue-text
```

```js
// 1. Сирий текст діалогу у форматі Dialogue Manager
const scriptText = `
~ start
Nathan: Привіт! Це спрощений Dialogue Manager на JS.
Player: Ого, виглядає знайомо, прямо як у Godot!
Nathan: Так, логіка парсингу та сама. Успіхів у розробці!
`;

// 2. Ініціалізація менеджера
const dm = new DialogueManager();
dm.parse(scriptText);

// 3. Посилання на UI елементи DOM
const balloon = document.getElementById('dialogue-balloon');
const charElem = document.getElementById('dialogue-character');
const textElem = document.getElementById('dialogue-text');

// 4. Запуск діалогу за кліком (наприклад, при зустрічі з NPC)
function startNPCConversation() {
    balloon.style.display = 'block';

    dm.showDialogueBalloon(
        'start',
        // Колбек для відображення поточної лінії (UI)
        (line) => {
            charElem.innerText = line.character;
            textElem.innerText = line.text;
        },
        // Колбек завершення діалогу
        () => {
            balloon.style.display = 'none';
            console.log("Діалог завершено!");
        }
    );
}
// 5. Обробка кліку по балуну для переходу до наступної репліки
balloon.addEventListener('click', () => {
    dm.nextLine();
});
// Запустимо для тесту
startNPCConversation();
```


# Структура вхідних даних (логік)
сконцентрована логіка менеджера діалогів (State Machine), яка працює з готовими об'єктами
```js

const dialogueNodes = {
    "start": {
        id: "start",
        type: "dialogue",
        character: "Nathan",
        text: "Привіт!",
        next: "check_gold",
    },
    "check_gold": {
        id: "check_gold",
        type: "condition",
        condition: (state) => state.gold >= 10,
        trueNext: "give_quest",
        falseNext: "poor_player"
    },
    "give_quest": {
        id: "give_quest",
        type: "dialogue",
        character: "Nathan",
        text: "Маєш золото. Хочеш купити меч?",
        next: "player_choices"
    },
    "poor_player": {
        id: "poor_player",
        type: "dialogue",
        character: "Nathan",
        text: "Ти надто бідний.",
        next: null
    }, 
    
    // Кінець діалогу
    
    "player_choices": {
        id: "player_choices",
        type: "choice",
        choices: [
            { text: "Так, купую!", next: "buy_sword", condition: (state) => true },
            { text: "Ні, дякую.", next: "decline_sword" }
        ]
    },
    "buy_sword": {
        id: "buy_sword",
        type: "dialogue",
        character: "Nathan",
        text: "Тримай меч!",
        next: null
    },
    "decline_sword": {
        id: "decline_sword",
        type: "dialogue",
        character: "Nathan",
        text: "Ну як знаєш.",
        next: null
    }
};
```

```js
// Ініціалізація (передаємо дані та об'єкт стану гри)const state = { gold: 12 }; const dm = new DialogueManager(dialogueNodes, state);
// Підв'язуємо ваш готовий UI через функції-колбеки
dm.onShowDialogue = (character, text) => {
    myUI.renderSpeech(character, text);
    myUI.showNextButton();
};

dm.onShowChoices = (choices) => {
    myUI.hideNextButton();
    myUI.renderChoicesMenu(choices); // Ваші кнопки відповідей
};

dm.onDialogueEnd = () => {
    myUI.closeWindow();
};
// --- Обробка дій гравця у вашому UI ---// Коли гравець клікає на екран/кнопку "Далі":
myUI.onNextClicked = () => dm.next();
// Коли гравець клікає на кнопку вибору (наприклад, першу):
myUI.onChoiceClicked = (index, filteredChoices) => dm.selectChoice(index, filteredChoices);
// Старт
dm.start("start");
```



#

```

```




#

```

```




#

```

```


