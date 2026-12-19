import {Rea} from "rea/Rea.js";
import {ReaCore} from "./core/ReaCore.js";

import {LoadingComponent} from "./components/LoadingComponent.js";
import {EscMenuComponent} from "./components/EscMenuComponent.js";
import {IndexScreen} from "./screens/IndexScreen.js";
import {GameScreen} from "./screens/GameScreen.js";
import {FPSBasicScreen} from "./screens/controls/FPSBasicScreen.js";
import {ForestValleyScreen} from "./screens/forestValley/ForestValleyScreen.js";
import {RandomWalkScreen} from "./screens/labyrinth/RandomWalkScreen.js";
import {MirrorBranchScreen} from "./screens/labyrinth/MirrorBranchScreen.js";
import {DFSClassicScreen} from "./screens/labyrinth/DFSClassicScreen.js";
import {DungeonDummyRoomsScreen} from "./screens/labyrinth/DungeonDummyRoomsScreen.js";
import {CellularAutomataScreen} from "./screens/labyrinth/CellularAutomataScreen.js";
import {BinaryTreeMazeScreen} from "./screens/labyrinth/BinaryTreeMazeScreen.js";
import {SidewinderScreen} from "./screens/labyrinth/SidewinderScreen.js";
import {InstancedMeshScreen} from "./screens/InstancedMeshScreen.js";
import {WaterNormalScreen} from "./screens/WaterNormalScreen.js";
import {TextSpriteScreen} from "./screens/TextSpriteScreen.js";
import {DirectionCompassScreen} from "./screens/DirectionCompassScreen.js";
import {TerrainBasicScreen} from "./screens/terraform/TerrainBasicScreen.js";
import {TerrainQuadsScreen} from "./screens/terraform/TerrainQuadsScreen.js";
import {ShapesScreen} from "./screens/pramitives/ShapesScreen.js";
import {ExtrudeHolesScreen} from "./screens/pramitives/ExtrudeHolesScreen.js";
import {F1RaceScreen} from "./screens/f1race/F1RaceScreen.js";
import {QuadTerrainScreen} from "./screens/terraform/QuadTerrain/QuadTerrainScreen.js";
import {RaycastBasicScreen} from "./screens/RaycastBasicScreen.js";
import {ShaderBasicScreen} from "./screens/shaders/ShaderBasicScreen.js";
import {PlayerRaycastScreen} from "./screens/controls/PlayerRaycastScreen.js";
import {CollisionMapScreen} from "./screens/controls/CollisionMapScreen.js";
import {CollisionMap2Screen} from "./screens/controls/CollisionMap2Screen.js";
import {BGSkyScreen} from "./screens/BGSkyScreen.js";
import {RenderTargetScreen} from "./screens/RenderTargetScreen.js";
import {CollisionBuildScreen} from "./screens/controls/CollisionBuildScreen.js";
import {CollisionControlScreen} from "./screens/controls/CollisionControlScreen.js";
import {ConversationScreen} from "./screens/ConversationScreen.js";
import {HallwayScreen} from "./screens/hallway/HallwayScreen.js";
import {HallwayLockMouseScreen} from "./screens/hallway/HallwayLockMouseScreen.js";



// The electricity situation is a total disaster
const ELECTRICITY_IS_FUCKED = 0

if (!ELECTRICITY_IS_FUCKED) document.head.append(doomc("script", {src:"./reload.js"}))

const core = new ReaCore({
    config: {
        seed: 'special_phrase',
        fps: ELECTRICITY_IS_FUCKED ? 12 : 30,
        time: 1.0,
        width: window.innerWidth * 0.4,
        height: window.innerHeight * 0.4,
        path: "/rea/",
        pluginsPath: "/src/plugins/",
        pluginsList: [
            "DockPlugin.js",
        ],

        preload: [
            {type: 'image', name: 'picture', url: '/src/assets/images/picture.png'},
        ],

        keymap: {
            forward: ['KeyW'],
            backward: ['KeyS'],
            up: ['ArrowUp'],
            down: ['ArrowDown'],
            left: ['KeyA'],
            right: ['KeyD'],
            pitchUp: ['ArrowUp'],
            pitchDown: ['ArrowDown'],
            yawLeft: ['KeyQ'],
            yawRight: ['KeyE'],
            rollLeft: ['KeyZ'],
            rollRight: ['KeyX'],
            jump: ['Space'],
            crouch: ['KeyC'],
            space: ['Space'],
            shift: ['ShiftLeft'],
            ctrl: ['CtrlLeft'],
            alt: ['AltLeft'],
            interact: ['KeyF'],
            inventory: ['KeyI'],
            q: ['KeyQ'],
            e: ['KeyE'],
            f: ['KeyF'],
            r: ['KeyR'],
            z: ['KeyZ'],
            x: ['KeyX'],
            c: ['KeyC'],
            dig1: ['Digit1'],
            dig2: ['Digit2'],
            dig3: ['Digit3'],
            dig4: ['Digit4'],
            dig5: ['Digit5'],
        },
    },
})


/** @type {Rea|ReaCore} */
window.REA = Rea.instance




await core.components.register("EscMenuComponent", new EscMenuComponent(core))
await core.components.register("LoadingComponent", new LoadingComponent(core))


//
//
await core.screens.register("IndexScreen", new IndexScreen(core))
await core.screens.register("GameScreen", new GameScreen(core))


// Demos
// await core.screens.register("FPSBasicScreen", new FPSBasicScreen(core))
// await core.screens.register("ForestValleyScreen", new ForestValleyScreen(core))
// await core.screens.register("RandomWalkScreen", new RandomWalkScreen(core))
// await core.screens.register("MirrorBranchScreen", new MirrorBranchScreen(core))
// await core.screens.register("DFSClassicScreen", new DFSClassicScreen(core))
// await core.screens.register("DungeonDummyRoomsScreen", new DungeonDummyRoomsScreen(core))
// await core.screens.register("CellularAutomataScreen", new CellularAutomataScreen(core))
// await core.screens.register("BinaryTreeMazeScreen", new BinaryTreeMazeScreen(core))
// await core.screens.register("SidewinderScreen", new SidewinderScreen(core))
// await core.screens.register("InstancedMeshScreen", new InstancedMeshScreen(core))
// await core.screens.register("WaterNormalScreen", new WaterNormalScreen(core))
// await core.screens.register("TextSpriteScreen", new TextSpriteScreen(core))
// await core.screens.register("DirectionCompassScreen", new DirectionCompassScreen(core))
// await core.screens.register("TerrainBasicScreen", new TerrainBasicScreen(core))
// await core.screens.register("ShapesScreen", new ShapesScreen(core))
// await core.screens.register("F1RaceScreen", new F1RaceScreen(core))
// await core.screens.register("TerrainQuadsScreen", new TerrainQuadsScreen(core))
// await core.screens.register("QuadTerrainScreen", new QuadTerrainScreen(core))
// await core.screens.register("ExtrudeHolesScreen", new ExtrudeHolesScreen(core))
// await core.screens.register("RaycastBasicScreen", new RaycastBasicScreen(core))
// await core.screens.register("ShaderBasicScreen", new ShaderBasicScreen(core))
// await core.screens.register("PlayerRaycastScreen", new PlayerRaycastScreen(core))
// await core.screens.register("CollisionMapScreen", new CollisionMapScreen(core))
// await core.screens.register("CollisionMap2Screen", new CollisionMap2Screen(core))
// await core.screens.register("BGSkyScreen", new BGSkyScreen(core))
// await core.screens.register("RenderTargetScreen", new RenderTargetScreen(core))
// await core.screens.register("CollisionBuildScreen", new CollisionBuildScreen(core))
// await core.screens.register("CollisionControlScreen", new CollisionControlScreen(core))
// await core.screens.register("ConversationScreen", new ConversationScreen(core))
await core.screens.register("HallwayScreen", new HallwayScreen(core))
await core.screens.register("HallwayLockMouseScreen", new HallwayLockMouseScreen(core))


await core.setup()
await core.screens.change("HallwayScreen")

