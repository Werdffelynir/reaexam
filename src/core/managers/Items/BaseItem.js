
export class BaseItem {
    constructor({ id, category, name, description = '', icon = '', maxStack = 1 }) {
        this.id = id;
        this.category = category; // 'keys' | 'consumables' | 'tools' | 'notes' | 'clothing'
        this.name = name;
        this.description = description;
        this.icon = icon;
        this.maxStack = maxStack;
    }

// Can use item from inventory/hotbar slot
    canUse(context) {
        return false;
    }

// Action upon use. Returns true if the item should be consumed (decrement count by 1)
    use(context) {
        return false;
    }
}