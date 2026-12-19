
```js

// Ініціалізація один раз на старті
const gameContext = { inventory, dialogSystem, ui };
const interactionManager = new InteractionManager(camera, gameContext, 3);

// При завантаженні рівня проходимо по сцені і реєструємо об'єкти за userData з Blender
levelScene.traverse((obj) => {
    if (!obj.isMesh) return;

    if (obj.userData.type === 'door') {
        interactionManager.register(new DoorInteractable(obj, {
            isLocked: obj.userData.locked,
            requiredKey: obj.userData.key
        }));
    }

    if (obj.userData.type === 'pickup') {
        const pickup = new PickupInteractable(obj, {
            itemId: obj.userData.itemId,
            itemName: obj.userData.itemName,
            onPickup: (item) => {
                interactionManager.unregister(item);
                obj.removeFromParent();
            }
        });
        interactionManager.register(pickup);
    }

    if (obj.userData.type === 'npc') {
        interactionManager.register(new DialogInteractable(obj, {
            npcName: obj.userData.npcName,
            dialogId: obj.userData.dialogId
        }));
    }
});

// У головному циклі (gameLoop):
const promptText = interactionManager.update(dt);
ui.setPrompt(promptText); // Показує текст або ховає, якщо null

// По натисканню клавіші E:
window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE') interactionManager.interact();
});

```