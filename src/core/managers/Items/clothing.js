import { ClothingItem } from './ItemTypes.js';



export const CLOTHING = {
    courier_bag: new ClothingItem({
        id: 'courier_bag',
        name: 'Courier thermal backpack',
        description: 'Durable backpack with additional pockets (+6 slots).',
        icon: 'backpack.svg',
        equipSlot: 'backpack',
        extraSlots: 6
    }),
    lite_jacket: new ClothingItem({
        id: 'lite_jacket',
        name: 'lite jacket',
        description: 'Protects against cold and reduces damage taken by 15%.',
        icon: 'cloak.svg',
        equipSlot: 'body',
        armor: 0.15,
        stressResist: 0.1
    }),
    lite_dress: new ClothingItem({
        id: 'lite_dress',
        name: 'Lite Dress',
        description: 'Does not provide protection; attracts attention. Adds +0.2 stress.',
        icon: 'dress.svg',
        equipSlot: 'body',
        armor: 0.0,
        stressResist: -0.2
    }),
    sneakers: new ClothingItem({
        id: 'sneakers',
        name: 'Sneakers',
        description: 'Sneakers. Adds +0.1 stealth.',
        icon: 'converse.svg',
        equipSlot: 'feet',
        stealth: 0.1,
        armor: 0.0,
        stressResist: 0.0
    }),
    hoodie: new ClothingItem({
        id: 'hoodie',
        name: 'Hoodie',
        description: 'A loose, hooded pullover worn to stay warm and conceal the wearers face.',
        icon: 'torso.svg',
        equipSlot: 'body',
        stealth: 0.1,
        armor: 0.2,
        stressResist: 0.1
    }),
};

