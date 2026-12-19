import { ConsumableItem } from './ItemTypes.js';

export const CONSUMABLES = {
    medkit: new ConsumableItem({
        id: 'medkit',
        name: 'Аптечка',
        description: 'Бинти, джгут та антисептик. Відновлює 45 HP.',
        icon: 'medkit.svg',
        maxStack: 2,
        onUse: ({ stats }) => stats.heal(45)
    }),
    sedative_pills: new ConsumableItem({
        id: 'sedative_pills',
        name: 'Блістер седативних таблеток',
        description: 'Знімає 40 стресу.',
        icon: 'pills.svg',
        maxStack: 5,
        onUse: ({ stats }) => stats.reduceStress(40)
    }),
    energy_drink: new ConsumableItem({
        id: 'energy_drink',
        name: 'Енергетик «Зміна-9»',
        description: 'Відновлює 50 стаміни, але трохи піднімає стрес (+10).',
        icon: 'energy.svg',
        maxStack: 4,
        onUse: ({ stats }) => {
            stats.stamina = Math.min(stats.maxStamina, stats.stamina + 50);
            stats.addStress(10);
        }
    })
};
