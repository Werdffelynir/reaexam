import { ItemDatabase } from '../Items/ItemDatabase.js';
import {REACORE_EVENTS} from "../../ReaCore.js";



export class Inventory {
    constructor(baseBackpackSize = 20, hotbarSize = 5, eventBus = null) {
        this.baseBackpackSize = baseBackpackSize;
        this.hotbarSize = hotbarSize;
        this.totalSlots = baseBackpackSize + hotbarSize;
        this.slots = new Array(this.totalSlots).fill(null); // 0–4 — hotbar, 5+ — backpack
        this.activeHotbarIndex = 0;
        this.eventBus = eventBus;
    }

    addToHotbar(itemId, amount = 1) {
        return this._addToRange(itemId, amount, 0, this.hotbarSize);
    }

    addToBackpack(itemId, amount = 1) {
        return this._addToRange(itemId, amount, this.hotbarSize, this.slots.length);
    }

    add(itemId, amount = 1) {
        const item = ItemDatabase.get(itemId);
        if (!item) return false;
        const isQuickItem = item.category === 'tools' || item.category === 'consumables';


        if (isQuickItem) {
            // 1. Спочатку пробуємо покласти в хотбар; якщо не все влізло — залишок у рюкзак
            const res = this._addToRange(itemId, amount, 0, this.hotbarSize);
            if (res.remaining > 0) {
                const bpRes = this._addToRange(itemId, res.remaining, this.hotbarSize, this.slots.length);
                return bpRes.remaining === 0;
            }
            return true;
        }

        // 2. Усі інші категорії — тільки в рюкзак
        return this.addToBackpack(itemId, amount);
    }

    // Внутрішній метод додавання в конкретний діапазон слотів [startIndex, endIndex)
    _addToRange(itemId, amount, startIndex, endIndex) {
        const item = ItemDatabase.get(itemId);
        if (!item || amount <= 0) return { success: false, remaining: amount };

        let remaining = amount;
        let changed = false;

        // 1. Докладаємо в існуючі стаки в заданому діапазоні
        if (item.maxStack > 1) {
            for (let i = startIndex; i < endIndex; i++) {
                const slot = this.slots[i];
                if (slot && slot.id === itemId && slot.count < item.maxStack) {
                    const addCount = Math.min(item.maxStack - slot.count, remaining);
                    slot.count += addCount;
                    remaining -= addCount;
                    changed = true;
                    if (remaining === 0) break;
                }
            }
        }

        // 2. Залишок кладемо у порожні слоти цього діапазону
        while (remaining > 0) {
            let emptyIndex = -1;
            for (let i = startIndex; i < endIndex; i++) {
                if (this.slots[i] === null) {
                    emptyIndex = i;
                    break;
                }
            }

            if (emptyIndex === -1) break; // У цьому діапазоні вільних клітинок більше немає

            const putCount = Math.min(item.maxStack, remaining);
            this.slots[emptyIndex] = { id: itemId, count: putCount };
            remaining -= putCount;
            changed = true;
        }

        if (changed) this._emitChange();
        return { success: remaining === 0, remaining };
    }
    moveToBackpack(fromIndex) {
        const slot = this.slots[fromIndex];
        if (!slot || fromIndex >= this.hotbarSize) return false;

        const res = this.addToBackpack(slot.id, slot.count);
        if (res.remaining === 0) {
            this.slots[fromIndex] = null; // Очищаємо слот хотбару після перенесення
            this._emitChange();
            return true;
        }

        // Якщо влізла тільки частина стаку — залишаємо залишок у хотбарі
        slot.count = res.remaining;
        this._emitChange();
        return false;
    }
    moveToHotbar(fromIndex) {
        const slot = this.slots[fromIndex];
        // Перевіряємо, що слот не порожній і знаходиться саме в рюкзаку (індекс >= hotbarSize)
        if (!slot || fromIndex < this.hotbarSize || fromIndex >= this.slots.length) return false;

        const res = this.addToHotbar(slot.id, slot.count);
        if (res.remaining === 0) {
            this.slots[fromIndex] = null; // Очищаємо слот рюкзака
            this._emitChange();
            return true;
        }

        // Якщо в хотбар влізла лише частина стаку — залишаємо решту в рюкзаку
        slot.count = res.remaining;
        this._emitChange();
        return false;
    }

    /**@deprecated */
    addSmart(itemId, amount = 1) {
        const item = ItemDatabase.get(itemId);
        if (!item) return false;

        let remaining = amount;
        const isQuickItem = item.category === 'tools' || item.category === 'consumables';

        // 1. Докладаємо в існуючі неповні стаки
        if (item.maxStack > 1) {
            // Для швидких предметів перевіряємо весь інвентар, для інших — тільки рюкзак
            const startIndex = isQuickItem ? 0 : this.hotbarSize;
            for (let i = startIndex; i < this.slots.length; i++) {
                const slot = this.slots[i];
                if (slot && slot.id === itemId && slot.count < item.maxStack) {
                    const addCount = Math.min(item.maxStack - slot.count, remaining);
                    slot.count += addCount;
                    remaining -= addCount;
                    if (remaining === 0) break;
                }
            }
        }

        // 2. Залишок кладемо у порожні слоти з урахуванням пріоритету зони
        while (remaining > 0) {
            let emptyIndex = -1;

            if (isQuickItem) {
                // Спочатку шукаємо вільне місце в хотбарі (0..4), якщо немає — у рюкзаку (5+)
                emptyIndex = this.slots.indexOf(null);
            } else {
                // Шукаємо вільне місце ТІЛЬКИ в рюкзаку (починаючи з індексу 5)
                emptyIndex = this.slots.indexOf(null, this.hotbarSize);
            }

            if (emptyIndex === -1) {
                this._emitChange();
                return false; // У потрібній зоні (або в усьому інвентарі) місць немає
            }

            const putCount = Math.min(item.maxStack, remaining);
            this.slots[emptyIndex] = { id: itemId, count: putCount };
            remaining -= putCount;
        }

        this._emitChange();
        return true;
    }

    swapSlots(fromIndex, toIndex) {
        if (fromIndex === toIndex) return;
        [this.slots[fromIndex], this.slots[toIndex]] = [this.slots[toIndex], this.slots[fromIndex]];
        this._emitChange();
    }

    selectHotbar(index) {
        if (index < 0 || index >= this.hotbarSize) return;
        this.activeHotbarIndex = index;
        this._emitChange();
    }

    // context = { stats, inventory: this, equipment, eventBus }
    useSlot(index, context) {
        const slot = this.slots[index];
        if (!slot) return false;

        const item = ItemDatabase.get(slot.id);
        if (!item || !item.canUse(context)) return false;

        // Передаємо slotIndex у контекст (потрібно, наприклад, для ClothingItem, щоб знати звідки зняти)
        const shouldConsume = item.use({ ...context, slotIndex: index });

        if (shouldConsume) {
            slot.count -= 1;
            if (slot.count <= 0) this.slots[index] = null;
        }

        this._emitChange();
        return true;
    }

    has(itemId, amount = 1) {
        let total = 0;
        for (const slot of this.slots) {
            if (slot?.id === itemId) total += slot.count;
            if (total >= amount) return true;
        }
        return false;
    }

    remove(itemId, amount = 1) {
        if (!this.has(itemId, amount)) return false;
        let remaining = amount;

        for (let i = 0; i < this.slots.length; i++) {
            const slot = this.slots[i];
            if (slot?.id !== itemId) continue;

            const take = Math.min(slot.count, remaining);
            slot.count -= take;
            remaining -= take;
            if (slot.count <= 0) this.slots[i] = null;
            if (remaining === 0) break;
        }

        this._emitChange();
        return true;
    }

    // Динамічна зміна розміру рюкзака (коли надягнули/зняли сумку з extraSlots)
    resizeBackpack(extraSlots = 0) {
        const nextTotal = this.baseBackpackSize + this.hotbarSize + extraSlots;
        if (nextTotal === this.totalSlots) return true;

        if (nextTotal > this.totalSlots) {
            // Розширюємо: додаємо порожні клітинки в кінець
            this.slots.push(...new Array(nextTotal - this.totalSlots).fill(null));
        } else {
            // Зменшуємо: перевіряємо, чи порожні останні слоти, які відрізаються
            const cutSlots = this.slots.slice(nextTotal);
            if (cutSlots.some(slot => slot !== null)) {
                return false; // Не можна зняти рюкзак, поки в додаткових кишенях лежать речі
            }
            this.slots.length = nextTotal;
        }

        this.totalSlots = nextTotal;
        this._emitChange();
        return true;
    }

    exportData() {
        return {
            activeHotbarIndex: this.activeHotbarIndex,
            totalSlots: this.totalSlots,
            slots: this.slots.map(slot => (slot ? { id: slot.id, count: slot.count } : null))
        };
    }

    importData(data) {
        if (!data) return;
        this.activeHotbarIndex = data.activeHotbarIndex ?? 0;
        this.totalSlots = data.totalSlots ?? (this.baseBackpackSize + this.hotbarSize);
        this.slots = new Array(this.totalSlots).fill(null);

        if (Array.isArray(data.slots)) {
            const limit = Math.min(this.totalSlots, data.slots.length);
            for (let i = 0; i < limit; i++) {
                const saved = data.slots[i];
                if (saved && ItemDatabase.has(saved.id)) {
                    this.slots[i] = { id: saved.id, count: saved.count };
                }
            }
        }
        this._emitChange();
    }

    _emitChange() {
        this.eventBus?.publish(REACORE_EVENTS.Inventory.changed, {
            slots: this.slots,
            hotbar: this.slots.slice(0, this.hotbarSize),
            backpack: this.slots.slice(this.hotbarSize),
            activeHotbarIndex: this.activeHotbarIndex
        });
    }
}




// /**@deprecated */
// addOld(itemId, amount = 1) {
//     const item = ItemDatabase.get(itemId);
//     if (!item) return false;
//
//     let remaining = amount;
//
//     if (item.maxStack > 1) {
//         for (const slot of this.slots) {
//             if (slot && slot.id === itemId && slot.count < item.maxStack) {
//                 const addCount = Math.min(item.maxStack - slot.count, remaining);
//                 slot.count += addCount;
//                 remaining -= addCount;
//                 if (remaining === 0) break;
//             }
//         }
//     }
//
//     while (remaining > 0) {
//         const emptyIndex = this.slots.indexOf(null, this.hotbarSize);
//         if (emptyIndex === -1) {
//             this._emitChange();
//             return false;
//         }
//         const putCount = Math.min(item.maxStack, remaining);
//         this.slots[emptyIndex] = { id: itemId, count: putCount };
//         remaining -= putCount;
//     }
//
//     this._emitChange();
//     return true;
// }
