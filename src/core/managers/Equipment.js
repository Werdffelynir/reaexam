import { ItemDatabase } from './Items/ItemDatabase.js';
import {REACORE_EVENTS} from "../ReaCore.js";



export class Equipment {
    constructor(eventBus = null) {
        this.eventBus = eventBus;
        // Визначені слоти екіпірування
        this.slots = {
            head: null,
            body: null,
            legs: null,
            feet: null,
            backpack: null
        };
    }

    // Надягнути річ зі слота інвентаря (повертає true, якщо успішно)
    equipFromInventory(inventory, invSlotIndex) {
        const invSlot = inventory.slots[invSlotIndex];
        if (!invSlot) return false;

        const item = ItemDatabase.get(invSlot.id);
        if (!item || item.category !== 'clothing' || !(item.equipSlot in this.slots)) {
            return false;
        }

        const targetSlot = item.equipSlot;
        const previousItemId = this.slots[targetSlot];

        // Якщо в цьому слоті вже щось було надіто — міняємо місцями з коміркою рюкзака
        this.slots[targetSlot] = item.id;
        inventory.slots[invSlotIndex] = previousItemId ? { id: previousItemId, count: 1 } : null;

        this._emitChange();
        return true;
    }

    // Зняти річ у вільний слот рюкзака
    unequipToInventory(equipSlot, inventory) {
        const itemId = this.slots[equipSlot];
        if (!itemId) return false;

        // Перевіряємо, чи влізе річ назад у рюкзак (і чи не зменшиться рюкзак при знятті сумки)
        if (!inventory.add(itemId, 1)) return false;

        this.slots[equipSlot] = null;
        this._emitChange();
        return true;
    }

    // Сумарні бонуси від усього одягу (для PlayerStats та Inventory)
    getModifiers() {
        let armor = 0;
        let stressResist = 0;
        let extraSlots = 0;

        for (const itemId of Object.values(this.slots)) {
            if (!itemId) continue;
            const item = ItemDatabase.get(itemId);
            if (!item) continue;

            armor += item.armor || 0;
            stressResist += item.stressResist || 0;
            extraSlots += item.extraSlots || 0;
        }

        return {
            armor: Math.min(0.9, armor),               // кап захисту 90%
            stressResist: Math.min(0.9, stressResist), // кап опору стресу 90%
            extraSlots
        };
    }

    exportData() {
        return { ...this.slots };
    }

    importData(data) {
        if (!data) return;
        for (const key of Object.keys(this.slots)) {
            const id = data[key];
            this.slots[key] = (id && ItemDatabase.has(id)) ? id : null;
        }
        this._emitChange();
    }

    _emitChange() {
        this.eventBus?.publish(REACORE_EVENTS.Equipment.changed, {
            slots: this.slots,
            modifiers: this.getModifiers()
        });
    }
}