import * as THREE from 'three';
import {
    sampleTerrainHeight,
    getInterpolatedHeight,
    createQuadIndexBuffer,
    buildTerrainGeometryData,
    createTerrainSplatMaterial, getInterpolatedNormal
} from './terrainUtils.js';

export class QuadTerrainGenerator {
    constructor(config) {
        this.config = {
            chunkSize: config.chunkSize ?? 20,
            segments: config.segments ?? 25,
            gridRadius: config.gridRadius ?? 4,
            frequency: config.frequency ?? 2,
            amplitude: config.amplitude ?? 3.5,
            octaves: config.octaves ?? 3,
            heightThresholds: config.heightThresholds ?? { low: -0.5, high: 1.5 },
            textureRepeat: config.textureRepeat ?? 4,
            showWireframe: config.showWireframe ?? false,
            wireframeColor: config.wireframeColor ?? 0x00ffcc
        };

        this.surfaceMaterial = createTerrainSplatMaterial(config.textures, this.config.textureRepeat);
        this.wireframeMaterial = new THREE.LineBasicMaterial({ color: this.config.wireframeColor });

        this.sharedQuadIndices = this.config.showWireframe
            ? createQuadIndexBuffer(this.config.segments, this.config.segments)
            : null;

        this.container = new THREE.Group();
        this.activeChunks = new Map();
        this.modifiers = []; // Зберігає зони вирівнювання
        this.lastCenterChunk = { x: null, z: null };
        this._worldPos = new THREE.Vector3();
    }

    getNormalAt(worldX, worldZ, targetNormal = new THREE.Vector3()) {
        return getInterpolatedNormal(worldX, worldZ, this.config, targetNormal, this.modifiers);
    }

    getSampleHeightAt(worldX, worldZ) {
        return sampleTerrainHeight(
            worldX,
            worldZ,
            this.config.chunkSize,
            this.config.frequency,
            this.config.amplitude,
            this.config.octaves,
            this.modifiers
        );
    }

    /**
     * Вирівнює круглу зону під об'єкт із плавним схилом falloff і повертає точну висоту Y
     */
    flattenArea(x, z, radius, falloff = 4, customY = null) {
        const targetY = customY ?? this.getSampleHeightAt(x, z);
        this.modifiers.push({ type: 'pad', x, z, radius, falloff, targetY });
        this.rebuildAffectedChunks(x, z, radius + falloff);
        return targetY;
    }

    rebuildAffectedChunks(worldX, worldZ, effectRadius) {
        const { chunkSize } = this.config;
        const reach = effectRadius + chunkSize;

        for (const [key, chunk] of this.activeChunks.entries()) {
            const chunkWorldX = chunk.x * chunkSize;
            const chunkWorldZ = chunk.z * chunkSize;

            if (Math.abs(chunkWorldX - worldX) <= reach && Math.abs(chunkWorldZ - worldZ) <= reach) {
                this.container.remove(chunk.group);
                this.disposeChunk(chunk.group);

                const newGroup = this.buildChunk(chunk.x, chunk.z);
                this.container.add(newGroup);
                this.activeChunks.set(key, { x: chunk.x, z: chunk.z, group: newGroup });
            }
        }
    }

    update(targetObject) {
        targetObject.getWorldPosition(this._worldPos);

        const { chunkSize, gridRadius } = this.config;
        const centerX = Math.round(this._worldPos.x / chunkSize);
        const centerZ = Math.round(this._worldPos.z / chunkSize);

        if (centerX === this.lastCenterChunk.x && centerZ === this.lastCenterChunk.z) {
            return;
        }

        this.lastCenterChunk.x = centerX;
        this.lastCenterChunk.z = centerZ;

        const loadRadiusSq = gridRadius ** 2;
        const unloadRadiusSq = (gridRadius + 1) ** 2;

        // 1. Додавання нових чанків
        for (let z = centerZ - gridRadius; z <= centerZ + gridRadius; z++) {
            for (let x = centerX - gridRadius; x <= centerX + gridRadius; x++) {
                const distSq = (x - centerX) ** 2 + (z - centerZ) ** 2;
                if (distSq > loadRadiusSq) continue;

                const key = `${x},${z}`;
                if (!this.activeChunks.has(key)) {
                    const group = this.buildChunk(x, z);
                    this.container.add(group);
                    this.activeChunks.set(key, { x, z, group });
                }
            }
        }

        // 2. Видалення далеких чанків
        for (const [key, chunk] of this.activeChunks.entries()) {
            const distSq = (chunk.x - centerX) ** 2 + (chunk.z - centerZ) ** 2;
            if (distSq > unloadRadiusSq) {
                this.container.remove(chunk.group);
                this.disposeChunk(chunk.group);
                this.activeChunks.delete(key);
            }
        }
    }

    buildChunk(gridX, gridZ) {
        const { chunkSize, segments, showWireframe } = this.config;
        const chunkGroup = new THREE.Group();
        const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, segments, segments);

        geometry.rotateX(-Math.PI * 0.5);

        const worldOffsetX = gridX * chunkSize;
        const worldOffsetZ = gridZ * chunkSize;

        buildTerrainGeometryData(geometry, worldOffsetX, worldOffsetZ, this.config, this.modifiers);
        geometry.computeVertexNormals();

        const surfaceMesh = new THREE.Mesh(geometry, this.surfaceMaterial);
        surfaceMesh.receiveShadow = true;
        chunkGroup.add(surfaceMesh);

        if (showWireframe) {
            const wireGeometry = new THREE.BufferGeometry();
            wireGeometry.setAttribute('position', geometry.attributes.position);
            wireGeometry.setIndex(this.sharedQuadIndices);

            chunkGroup.add(new THREE.LineSegments(wireGeometry, this.wireframeMaterial));
        }

        chunkGroup.position.set(worldOffsetX, 0, worldOffsetZ);
        return chunkGroup;
    }

    disposeChunk(chunkGroup) {
        chunkGroup.traverse((node) => {
            if (node.geometry) node.geometry.dispose();
        });
    }

    dispose() {
        for (const chunk of this.activeChunks.values()) {
            this.container.remove(chunk.group);
            this.disposeChunk(chunk.group);
        }
        this.activeChunks.clear();
        this.modifiers = [];
        this.surfaceMaterial.dispose();
        this.wireframeMaterial.dispose();
        this.lastCenterChunk = { x: null, z: null };
    }
}





// import * as THREE from 'three';
// import {
//     sampleTerrainHeight,
//     createQuadIndexBuffer,
//     buildTerrainGeometryData,
//     createTerrainSplatMaterial, getInterpolatedHeight
// } from './terrainUtils.js';
//
// export class QuadTerrainGenerator {
//     constructor(config) {
//         this.config = {
//             chunkSize: config.chunkSize ?? 20,
//             segments: config.segments ?? 25,
//             gridRadius: config.gridRadius ?? 4,
//             frequency: config.frequency ?? 2,
//             amplitude: config.amplitude ?? 3.5,
//             octaves: config.octaves ?? 3,
//             heightThresholds: config.heightThresholds ?? { low: -0.5, high: 1.5 },
//             textureRepeat: config.textureRepeat ?? 4,
//             showWireframe: config.showWireframe ?? false,
//             wireframeColor: config.wireframeColor ?? 0x00ffcc
//         };
//
//         this.surfaceMaterial = createTerrainSplatMaterial(config.textures, this.config.textureRepeat);
//         this.wireframeMaterial = new THREE.LineBasicMaterial({ color: this.config.wireframeColor });
//
//         // Кешуємо спільні індекси квадів один раз для всіх чанків
//         this.sharedQuadIndices = this.config.showWireframe
//             ? createQuadIndexBuffer(this.config.segments, this.config.segments)
//             : null;
//
//         this.container = new THREE.Group();
//         this.activeChunks = new Map();
//         this.lastCenterChunk = { x: null, z: null };
//         this._worldPos = new THREE.Vector3(); // Перевикористовуваний вектор без алокацій у циклі
//     }
//
//     getInterpolatedHeightAt(worldX, worldZ) {
//         return getInterpolatedHeight(worldX, worldZ, this.config);
//     }
//
//     getHeightAt(worldX, worldZ) {
//         return sampleTerrainHeight(
//             worldX,
//             worldZ,
//             this.config.chunkSize,
//             this.config.frequency,
//             this.config.amplitude,
//             this.config.octaves
//         );
//     }
//
//     /**
//      * Приймає Object3D (camera, player тощо) і сам читає його глобальні координати
//      */
//     update(targetObject) {
//         targetObject.getWorldPosition(this._worldPos);
//
//         const { chunkSize, gridRadius } = this.config;
//         const centerX = Math.round(this._worldPos.x / chunkSize);
//         const centerZ = Math.round(this._worldPos.z / chunkSize);
//
//         if (centerX === this.lastCenterChunk.x && centerZ === this.lastCenterChunk.z) {
//             return;
//         }
//
//         this.lastCenterChunk.x = centerX;
//         this.lastCenterChunk.z = centerZ;
//
//         const loadRadiusSq = gridRadius ** 2;
//         const unloadRadiusSq = (gridRadius + 1) ** 2;
//
//         // 1. Додавання нових чанків
//         for (let z = centerZ - gridRadius; z <= centerZ + gridRadius; z++) {
//             for (let x = centerX - gridRadius; x <= centerX + gridRadius; x++) {
//                 const distSq = (x - centerX) ** 2 + (z - centerZ) ** 2;
//                 if (distSq > loadRadiusSq) continue;
//
//                 const key = `${x},${z}`;
//                 if (!this.activeChunks.has(key)) {
//                     const group = this.buildChunk(x, z);
//                     this.container.add(group);
//                     this.activeChunks.set(key, { x, z, group });
//                 }
//             }
//         }
//
//         // 2. Видалення далеких чанків без split() рядків
//         for (const [key, chunk] of this.activeChunks.entries()) {
//             const distSq = (chunk.x - centerX) ** 2 + (chunk.z - centerZ) ** 2;
//             if (distSq > unloadRadiusSq) {
//                 this.container.remove(chunk.group);
//                 this.disposeChunk(chunk.group);
//                 this.activeChunks.delete(key);
//             }
//         }
//     }
//
//     buildChunk(gridX, gridZ) {
//         const { chunkSize, segments, showWireframe } = this.config;
//         const chunkGroup = new THREE.Group();
//         const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, segments, segments);
//
//         geometry.rotateX(-Math.PI * 0.5);
//
//         const worldOffsetX = gridX * chunkSize;
//         const worldOffsetZ = gridZ * chunkSize;
//
//         buildTerrainGeometryData(geometry, worldOffsetX, worldOffsetZ, this.config);
//         geometry.computeVertexNormals();
//
//         const surfaceMesh = new THREE.Mesh(geometry, this.surfaceMaterial);
//         surfaceMesh.receiveShadow = true;
//         chunkGroup.add(surfaceMesh);
//
//         if (showWireframe) {
//             // Ділимося буфером позицій без клонування вершин у пам'яті GPU
//             const wireGeometry = new THREE.BufferGeometry();
//             wireGeometry.setAttribute('position', geometry.attributes.position);
//             wireGeometry.setIndex(this.sharedQuadIndices);
//
//             chunkGroup.add(new THREE.LineSegments(wireGeometry, this.wireframeMaterial));
//         }
//
//         chunkGroup.position.set(worldOffsetX, 0, worldOffsetZ);
//         return chunkGroup;
//     }
//
//     disposeChunk(chunkGroup) {
//         chunkGroup.traverse((node) => {
//             if (node.geometry) node.geometry.dispose();
//         });
//     }
//
//     dispose() {
//         for (const chunk of this.activeChunks.values()) {
//             this.container.remove(chunk.group);
//             this.disposeChunk(chunk.group);
//         }
//         this.activeChunks.clear();
//         this.surfaceMaterial.dispose();
//         this.wireframeMaterial.dispose();
//         this.lastCenterChunk = { x: null, z: null };
//     }
// }
//
//
//
// // import * as THREE from 'three';
// // import {
// //     sampleTerrainHeight,
// //     convertToQuads,
// //     buildTerrainGeometryData,
// //     createTerrainSplatMaterial
// // } from './terrainUtils.js';
// //
// // export class QuadTerrainGenerator {
// //     constructor(config) {
// //         this.config = {
// //             chunkSize: config.chunkSize ?? 20,
// //             segments: config.segments ?? 25,
// //             gridRadius: config.gridRadius ?? 4,
// //             frequency: config.frequency ?? 2,
// //             amplitude: config.amplitude ?? 3.5,
// //             octaves: config.octaves ?? 3,
// //             heightThresholds: config.heightThresholds ?? { low: -0.5, high: 1.5 },
// //             textureRepeat: config.textureRepeat ?? 4,
// //             showWireframe: config.showWireframe ?? false,
// //             wireframeColor: config.wireframeColor ?? 0x00ffcc
// //         };
// //
// //         this.surfaceMaterial = createTerrainSplatMaterial(config.textures, this.config.textureRepeat);
// //         this.wireframeMaterial = new THREE.LineBasicMaterial({ color: this.config.wireframeColor });
// //
// //         this.container = new THREE.Group();
// //         this.activeChunks = new Map();
// //         this.lastCenterChunk = { x: null, z: null };
// //     }
// //
// //     /**
// //      * Повертає висоту поверхні Y у будь-якій світовій точці (X, Z)
// //      */
// //     getHeightAt(worldX, worldZ) {
// //         return sampleTerrainHeight(
// //             worldX,
// //             worldZ,
// //             this.config.chunkSize,
// //             this.config.frequency,
// //             this.config.amplitude,
// //             this.config.octaves
// //         );
// //     }
// //
// //     /**
// //      * Оновлює видимі чанки відносно позиції камери або гравця
// //      */
// //     update(targetPosition) {
// //         const { chunkSize, gridRadius } = this.config;
// //         const centerX = Math.round(targetPosition.x / chunkSize);
// //         const centerZ = Math.round(targetPosition.z / chunkSize);
// //
// //         if (centerX === this.lastCenterChunk.x && centerZ === this.lastCenterChunk.z) {
// //             return;
// //         }
// //
// //         this.lastCenterChunk.x = centerX;
// //         this.lastCenterChunk.z = centerZ;
// //
// //         const loadRadiusSq = gridRadius ** 2;
// //         const unloadRadiusSq = (gridRadius + 1) ** 2; // Гістерезис: захист від мерехтіння на межі чанка
// //
// //         // 1. Завантаження нових чанків
// //         for (let z = centerZ - gridRadius; z <= centerZ + gridRadius; z++) {
// //             for (let x = centerX - gridRadius; x <= centerX + gridRadius; x++) {
// //                 const distSq = (x - centerX) ** 2 + (z - centerZ) ** 2;
// //                 if (distSq > loadRadiusSq) continue;
// //
// //                 const key = `${x},${z}`;
// //                 if (!this.activeChunks.has(key)) {
// //                     const chunk = this.buildChunk(x, z);
// //                     this.container.add(chunk);
// //                     this.activeChunks.set(key, chunk);
// //                 }
// //             }
// //         }
// //
// //         // 2. Вивантаження далеких чанків
// //         for (const [key, chunk] of this.activeChunks.entries()) {
// //             const [chunkX, chunkZ] = key.split(',').map(Number);
// //             const distSq = (chunkX - centerX) ** 2 + (chunkZ - centerZ) ** 2;
// //
// //             if (distSq > unloadRadiusSq) {
// //                 this.container.remove(chunk);
// //                 this.disposeChunk(chunk);
// //                 this.activeChunks.delete(key);
// //             }
// //         }
// //     }
// //
// //     buildChunk(gridX, gridZ) {
// //         const { chunkSize, segments, showWireframe } = this.config;
// //         const chunkGroup = new THREE.Group();
// //         const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, segments, segments);
// //
// //         geometry.rotateX(-Math.PI * 0.5);
// //
// //         const worldOffsetX = gridX * chunkSize;
// //         const worldOffsetZ = gridZ * chunkSize;
// //
// //         buildTerrainGeometryData(geometry, worldOffsetX, worldOffsetZ, this.config);
// //         geometry.computeVertexNormals();
// //
// //         const surfaceMesh = new THREE.Mesh(geometry, this.surfaceMaterial);
// //         surfaceMesh.receiveShadow = true;
// //         chunkGroup.add(surfaceMesh);
// //
// //         if (showWireframe) {
// //             const quadGeometry = convertToQuads(geometry.clone());
// //             const wireframeSegments = new THREE.LineSegments(quadGeometry, this.wireframeMaterial);
// //             chunkGroup.add(wireframeSegments);
// //         }
// //
// //         chunkGroup.position.set(worldOffsetX, 0, worldOffsetZ);
// //         return chunkGroup;
// //     }
// //
// //     disposeChunk(chunk) {
// //         chunk.traverse((node) => {
// //             if (node.geometry) node.geometry.dispose();
// //         });
// //     }
// //
// //     /**
// //      * Повне очищення ресурсів при виході зі сцени
// //      */
// //     dispose() {
// //         for (const chunk of this.activeChunks.values()) {
// //             this.container.remove(chunk);
// //             this.disposeChunk(chunk);
// //         }
// //         this.activeChunks.clear();
// //         this.surfaceMaterial.dispose();
// //         this.wireframeMaterial.dispose();
// //         this.lastCenterChunk = { x: null, z: null };
// //     }
// // }
// //
// //
// // // import * as THREE from 'three';
// // // import {
// // //     convertToQuads,
// // //     applyTerrainHeightAndWeights,
// // //     createTerrainSplatMaterial
// // // } from './terrainUtils.js';
// // //
// // //
// // //
// // // export class QuadTerrainGenerator {
// // //     constructor(config) {
// // //         this.chunkSize = config.chunkSize ?? 20;
// // //         this.segments = config.segments ?? 25;
// // //         this.gridRadius = config.gridRadius ?? 4;
// // //         this.frequency = config.frequency ?? 2;
// // //         this.amplitude = config.amplitude ?? 3;
// // //         this.heightThresholds = config.heightThresholds ?? { low: -0.5, high: 1.5 };
// // //         this.showWireframe = config.showWireframe ?? false;
// // //
// // //         this.surfaceMaterial = createTerrainSplatMaterial(config.textures, config.textureRepeat ?? 4);
// // //         this.wireframeMaterial = new THREE.LineBasicMaterial({ color: config.wireframeColor ?? 0x00ffcc });
// // //         this.container = new THREE.Group();
// // //     }
// // //
// // //     generate() {
// // //         this.dispose();
// // //
// // //         for (let z = -this.gridRadius; z <= this.gridRadius; z++) {
// // //             for (let x = -this.gridRadius; x <= this.gridRadius; x++) {
// // //                 const chunk = this.buildChunk(x, z);
// // //                 this.container.add(chunk);
// // //             }
// // //         }
// // //
// // //         return this.container;
// // //     }
// // //
// // //     buildChunk(gridX, gridZ) {
// // //         const chunkGroup = new THREE.Group();
// // //         const geometry = new THREE.PlaneGeometry(this.chunkSize, this.chunkSize, this.segments, this.segments);
// // //
// // //         // 1. Спочатку розвертаємо площину горизонтально (у площину XZ)
// // //         geometry.rotateX(-Math.PI * 0.5);
// // //
// // //         const worldOffsetX = gridX * this.chunkSize;
// // //         const worldOffsetZ = gridZ * this.chunkSize;
// // //
// // //         // 2. Накладаємо висоту по осі Y на основі реальних світових координат X та Z
// // //         applyTerrainHeightAndWeights(
// // //             geometry,
// // //             worldOffsetX,
// // //             worldOffsetZ,
// // //             this.chunkSize,
// // //             this.frequency,
// // //             this.amplitude,
// // //             this.heightThresholds
// // //         );
// // //
// // //         geometry.computeVertexNormals();
// // //
// // //         const surfaceMesh = new THREE.Mesh(geometry, this.surfaceMaterial);
// // //         surfaceMesh.receiveShadow = true;
// // //         chunkGroup.add(surfaceMesh);
// // //
// // //         if (this.showWireframe) {
// // //             const quadGeometry = convertToQuads(geometry.clone());
// // //             const wireframeSegments = new THREE.LineSegments(quadGeometry, this.wireframeMaterial);
// // //             chunkGroup.add(wireframeSegments);
// // //         }
// // //
// // //         chunkGroup.position.set(worldOffsetX, 0, worldOffsetZ);
// // //         return chunkGroup;
// // //     }
// // //
// // //     dispose() {
// // //         while (this.container.children.length > 0) {
// // //             const chunk = this.container.children[0];
// // //             chunk.traverse((node) => {
// // //                 if (node.geometry) node.geometry.dispose();
// // //             });
// // //             this.container.remove(chunk);
// // //         }
// // //     }
// // // }
