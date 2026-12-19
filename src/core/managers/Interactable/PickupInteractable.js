import {Interactable} from "./Interactable.js";


export class PickupInteractable extends Interactable {
    constructor(mesh, { itemId, itemName, onPickup } = {}) {
        super(mesh);
        this.itemId = itemId;
        this.itemName = itemName || itemId;
        this.onPickup = onPickup;
    }

    getPrompt() {
        return `Підібрати: ${this.itemName}`;
    }

    interact(context) {
        context.inventory?.add(this.itemId);
        this.onPickup?.(this); // Колбек, щоб видалити об'єкт зі сцени та менеджера
    }
}

