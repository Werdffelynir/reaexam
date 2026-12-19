import { BaseItem } from './BaseItem.js';
import {REACORE_EVENTS} from "../../ReaCore.js";



// --- 1. КЛЮЧІ ТА ПЕРЕПУСТКИ ---
export class KeyItem extends BaseItem {
    constructor({ id, name, description, icon, doorId = null, consumable = false }) {
        super({ id, category: 'keys', name, description, icon, maxStack: 1 });
        this.doorId = doorId;         // ID дверей/замка, до якого підходить ключ
        this.consumable = consumable; // Чи зникає ключ після відкриття замка
    }
}



// --- 2. РОЗХІДНИКИ (Аптечки, таблетки, їжа) ---
export class ConsumableItem extends BaseItem {
    constructor({ id, name, description, icon, maxStack = 5, onUse }) {
        super({ id, category: 'consumables', name, description, icon, maxStack });
        this.onUse = onUse; // Функція ефекту: (context) => void
    }

    canUse(context) {
        return !context.stats?.isDead;
    }

    use(context) {
        if (!this.canUse(context)) return false;
        this.onUse?.(context);
        return true; // Витрачається 1 одиниця зі стаку
    }
}



// --- 3. ІНСТРУМЕНТИ (Ліхтарик, лом, диктофон) ---
export class ToolItem extends BaseItem {
    constructor({ id, name, description, icon, needsBattery = false, onEquip, onUse }) {
        super({ id, category: 'tools', name, description, icon, maxStack: 1 });
        this.needsBattery = needsBattery;
        this.onEquip = onEquip; // Викликається, коли обрано слот у швидкій панелі 1-5
        this.onUse = onUse;     // Викликається при натисканні ЛКМ/ПКМ з інструментом у руках
    }

    canUse() {
        return true;
    }

    use(context) {
        this.onUse?.(context);
        return false; // Інструмент НЕ зникає з інвентаря після використання
    }
}



// --- 4. ЗАПИСКИ ТА ДОКУМЕНТИ ---
export class NoteItem extends BaseItem {
    constructor({ id, name, description, icon, title, text, author = '', date = '' }) {
        super({ id, category: 'notes', name, description, icon, maxStack: 1 });
        this.title = title || name;
        this.text = text;
        this.author = author;
        this.date = date;
    }

    canUse() {
        return true;
    }
    use(context) {
        context.eventBus?.publish(REACORE_EVENTS.UINote.open, this);

        // The note remains in the inventory
        return false;
    }

}


// --- 5. ОДЯГ ТА ЗАХИСТ ---
export class ClothingItem extends BaseItem {
    constructor({ id, name, description, icon, equipSlot, armor = 0, stressResist = 0, extraSlots = 0 }) {
        super({ id, category: 'clothing', name, description, icon, maxStack: 1 });
        this.equipSlot = equipSlot;       // 'head' | 'body' | 'legs' | 'feet' | 'backpack'
        this.armor = armor;               // Зменшення фізичної шкоди (0..1)
        this.stressResist = stressResist; // Сповільнення росту стресу (0..1)
        this.extraSlots = extraSlots;     // Додаткові клітинки рюкзака (наприклад, +6)
    }

    canUse() {
        return true;
    }

    use(context) {
        context.equipment?.equipFromInventory(context.inventory, context.slotIndex);
        return false; // Метод equipFromInventory сам перемістить предмет зі слота інвентаря у слот тіла
    }
}