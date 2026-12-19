
import { KEYS } from './keys.js';
import { CONSUMABLES } from './consumables.js';
import { TOOLS } from './tools.js';
import { NOTES } from './notes.js';
import { CLOTHING } from './clothing.js';

const REGISTRY = {
    ...KEYS,
    ...CONSUMABLES,
    ...TOOLS,
    ...NOTES,
    ...CLOTHING
};

export class ItemDatabase {
    static get(id) {
        return REGISTRY[id] || null;
    }

    static getByCategory(category) {
        return Object.values(REGISTRY).filter(item => item.category === category);
    }

    static has(id) {
        return id in REGISTRY;
    }

    static getAll() {
        return Object.values(REGISTRY);
    }
}