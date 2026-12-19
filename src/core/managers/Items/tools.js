import { ToolItem } from './ItemTypes.js';

export const TOOLS = {
    flashlight: new ToolItem({
        id: 'flashlight',
        name: 'Flashlight',
        description: 'A handheld battery-powered light used to illuminate dark areas.',
        icon: 'flashlight.svg',
        needsBattery: true,
        onUse: ({ eventBus }) => eventBus?.publish('tool:toggleFlashlight')
    }),
    crowbar: new ToolItem({
        id: 'crowbar',
        name: 'Crowbar',
        description: 'A heavy steel bar used for prying open crates and close-quarters defense.',
        icon: 'crowbar.svg',
        onUse: ({ eventBus }) => eventBus?.publish('tool:swingCrowbar')
    }),
    cutter: new ToolItem({
        id: 'cutter',
        name: 'Cutter',
        description: 'A sharp tool used for cutting through wires, ropes, and thin barriers.',
        icon: 'cutter.svg',
        onUse: ({ eventBus }) => eventBus?.publish('tool:cutting')
    })
};