import { KeyItem } from './ItemTypes.js';

export const KEYS = {
    sector_card_2: new KeyItem({
        id: 'sector_card_2',
        name: 'Магнітна картка (Рівень 2)',
        description: 'Потертий пластик зі стертим логотипом інституту.',
        icon: 'card.svg',
        doorId: 'lab_door_2'
    }),
    switchboard_key: new KeyItem({
        id: 'switchboard_key',
        name: 'Ключ від щитової',
        description: 'Стандартний тригранний технічний ключ.',
        icon: 'key.svg',
        doorId: 'basement_electro'
    }),
};
