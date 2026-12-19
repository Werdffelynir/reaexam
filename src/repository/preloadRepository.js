import { AssetRepositoryLoader } from "/rea/web3d/RepositoryLoader.js";



const audios_path = "/src/repository/audios/"
const gltfs_path = "/src/repository/gltfs/"
const scenes_path = "/src/repository/scenes/"
const hdrs_path = "/src/repository/hdrs/"
const tres_path = "/src/repository/textures/"


// {audios:{}, gltfs:{}, scenes:{}, hdrs:{}, textures:{}}

export async function preloadRepository (renderer) {
    const repositoryLoader = new AssetRepositoryLoader({renderer: renderer})

    const repository = await repositoryLoader.loadBatch( {

        audios: {
            footsteps_stone_dirt3: audios_path + `forest_valley/footsteps_stone_dirt3.ogg`,
            // woodpecker: audiosPath + `forest_valley/woodpecker_drumming.mp3`,
        },

        gltfs: {
            //
            // SCENES
            landscape_river_smooth: gltfs_path+`landscape_river_smooth.glb`,
            block_d_scene: gltfs_path+`block_d_scene.glb`,
            // preintro: gltfs_path+`preintro.scene.glb`,
            // forest_valley: gltfs_path+`forest_valley.scene.glb`,
            // silent_hill_alessas_hospital: gltfs_path+`silent_hill_alessas_hospital.scene.glb`,


            // Models Characters
            character: gltfs_path+`character/character.glb`,
            human_warrior: gltfs_path+`character/human_warrior.glb`,
            Xbot: gltfs_path+`character/Xbot.glb`,



            //
            // MODELS PROPS
            // newspaper: gltfs_path+`newspaper.glb`,
            //
            // MODELS Furniture

            armchair: gltfs_path+`furniture/furniture_armchair.glb`,
            drawers: gltfs_path+`furniture/furniture_drawers.glb`,
            sofa: gltfs_path+`furniture/furniture_sofa.glb`,
            stool: gltfs_path+`furniture/furniture_stool.glb`,
            table: gltfs_path+`furniture/furniture_table.glb`,
            table2: gltfs_path+`furniture/furniture_table2.glb`,
            wardrobe: gltfs_path+`furniture/furniture_wardrobe.glb`,

            // Nature

            trees_2: gltfs_path+`trees/lowpoly_trees_2.glb`,
            // trees_4: gltfs_path+`trees/lowpoly_trees_4.glb`,
            // trees_6: gltfs_path+`trees/lowpoly_trees_6.glb`,
            // trees_7: gltfs_path+`trees/lowpoly_trees_7.glb`,
            // trees_15: gltfs_path+`trees/lowpoly_trees_15.glb`,
            // trees_bob: gltfs_path+`trees/lowpoly_trees_bob.glb`,
            // trees_n: gltfs_path+`trees/lowpoly_trees_n.glb`,
        },

        scenes: {
            // street: scenes_path+`street.scene.json`,
        },

        hdrs: {
            // day: hdrs_path+`day_2k.hdr`,
        },

        textures: {
            sky: tres_path+`sky/sky_1k512.png`,
            // sky: tres_path+`sky/sky_cloudy_400_100.jpg`,

            ground: tres_path+`ground/grass_05_256.png`,
            roof: tres_path+`ground/roof_cover.jpg`,
            // floor: tres_path+`tile/floor_dirtytiles_01_256.jpg`,
            tiles: tres_path+`tile/tile_17_256.png`,
            wall_brick: tres_path+`wall/bricks_white_dirty.jpg`,
            // wall_solid: tres_path+`wall/horror_wall_12_512.png`,
            crate: tres_path+`wood/crate.png`,
            crate_n: tres_path+`wood/crate_n.png`,
            water_n: tres_path+`ground/water_n.jpg`,
        },
    })


    return repository
}


// export async function preloadRepository () {
//     const repository = await repositoryLoaderAsync(PreloadRepositorySource)
//     return repository
// }

