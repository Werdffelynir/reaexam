import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const sharedPerlin = new ImprovedNoise();

// 1. Базова висота з шуму Перліна (FBM) + тераформування (modifiers)
export function sampleTerrainHeight(worldX, worldZ, chunkSize, frequency, amplitude, octaves = 3, modifiers = []) {
    let total = 0;
    let currentFreq = frequency / chunkSize;
    let currentAmp = amplitude;
    let maxAmplitude = 0;

    for (let i = 0; i < octaves; i++) {
        total += sharedPerlin.noise(worldX * currentFreq, worldZ * currentFreq, 0) * currentAmp;
        maxAmplitude += currentAmp;
        currentAmp *= 0.5;
        currentFreq *= 2.0;
    }

    let height = (total / maxAmplitude) * amplitude;

    for (let i = 0; i < modifiers.length; i++) {
        const mod = modifiers[i];
        if (mod.type === 'pad') {
            const dist = Math.hypot(worldX - mod.x, worldZ - mod.z);
            const blend = 1.0 - THREE.MathUtils.smoothstep(dist, mod.radius, mod.radius + mod.falloff);
            if (blend > 0) {
                height = THREE.MathUtils.lerp(height, mod.targetY, blend);
            }
        }
    }

    return height;
}

// 2. Точна інтерпольована висота по трикутниках сітки
export function getInterpolatedHeight(worldX, worldZ, config, modifiers = []) {
    const { chunkSize, segments, frequency, amplitude, octaves } = config;
    const cellSize = chunkSize / segments;

    const cellX = Math.floor(worldX / cellSize);
    const cellZ = Math.floor(worldZ / cellSize);

    const localX = (worldX - cellX * cellSize) / cellSize;
    const localZ = (worldZ - cellZ * cellSize) / cellSize;

    const x0 = cellX * cellSize;
    const x1 = (cellX + 1) * cellSize;
    const z0 = cellZ * cellSize;
    const z1 = (cellZ + 1) * cellSize;

    const h00 = sampleTerrainHeight(x0, z0, chunkSize, frequency, amplitude, octaves, modifiers);
    const h10 = sampleTerrainHeight(x1, z0, chunkSize, frequency, amplitude, octaves, modifiers);
    const h01 = sampleTerrainHeight(x0, z1, chunkSize, frequency, amplitude, octaves, modifiers);
    const h11 = sampleTerrainHeight(x1, z1, chunkSize, frequency, amplitude, octaves, modifiers);

    if (localX + localZ <= 1.0) {
        return h00 + localX * (h10 - h00) + localZ * (h01 - h00);
    }
    return h11 + (1.0 - localX) * (h01 - h11) + (1.0 - localZ) * (h10 - h11);
}

// 3. Точна інтерпольована нормаль поверхні в точці (повернуто на місце)
export function getInterpolatedNormal(worldX, worldZ, config, targetNormal = new THREE.Vector3(), modifiers = []) {
    const { chunkSize, segments, frequency, amplitude, octaves } = config;
    const cellSize = chunkSize / segments;

    const cellX = Math.floor(worldX / cellSize);
    const cellZ = Math.floor(worldZ / cellSize);

    const localX = (worldX - cellX * cellSize) / cellSize;
    const localZ = (worldZ - cellZ * cellSize) / cellSize;

    const x0 = cellX * cellSize;
    const x1 = (cellX + 1) * cellSize;
    const z0 = cellZ * cellSize;
    const z1 = (cellZ + 1) * cellSize;

    const h00 = sampleTerrainHeight(x0, z0, chunkSize, frequency, amplitude, octaves, modifiers);
    const h10 = sampleTerrainHeight(x1, z0, chunkSize, frequency, amplitude, octaves, modifiers);
    const h01 = sampleTerrainHeight(x0, z1, chunkSize, frequency, amplitude, octaves, modifiers);
    const h11 = sampleTerrainHeight(x1, z1, chunkSize, frequency, amplitude, octaves, modifiers);

    if (localX + localZ <= 1.0) {
        targetNormal.set(h00 - h10, cellSize, h00 - h01);
    } else {
        targetNormal.set(h01 - h11, cellSize, h10 - h11);
    }

    return targetNormal.normalize();
}

// 4. Буфер індексів квадів для сітки ліній
export function createQuadIndexBuffer(segmentsX, segmentsY) {
    const indices = [];
    const maxVertexIndex = (segmentsX + 1) * (segmentsY + 1) - 1;

    for (let y = 0; y < segmentsY + 1; y++) {
        let topLeft = 0;
        let topRight = 0;

        for (let x = 0; x < segmentsX; x++) {
            topLeft = (segmentsX + 1) * y + x;
            topRight = topLeft + 1;
            const bottomLeft = topLeft + (segmentsX + 1);

            indices.push(topLeft, topRight);
            if (bottomLeft < maxVertexIndex) {
                indices.push(topLeft, bottomLeft);
            }
        }

        if ((topRight + segmentsX + 1) <= maxVertexIndex) {
            indices.push(topRight, topRight + segmentsX + 1);
        }
    }

    return new THREE.BufferAttribute(new Uint32Array(indices), 1);
}

// 5. Заповнення буферів висот та ваг текстур для чанка
export function buildTerrainGeometryData(geometry, worldOffsetX, worldOffsetZ, config, modifiers = []) {
    const { chunkSize, frequency, amplitude, octaves, heightThresholds } = config;
    const positions = geometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);

    for (let i = 0; i < positions.count; i++) {
        const worldX = positions.getX(i) + worldOffsetX;
        const worldZ = positions.getZ(i) + worldOffsetZ;

        const height = sampleTerrainHeight(worldX, worldZ, chunkSize, frequency, amplitude, octaves, modifiers);
        positions.setY(i, height);

        const blendLowToMid = THREE.MathUtils.smoothstep(height, heightThresholds.low - 0.5, heightThresholds.low + 0.5);
        const blendMidToHigh = THREE.MathUtils.smoothstep(height, heightThresholds.high - 0.5, heightThresholds.high + 0.5);

        colors[i * 3] = 1.0 - blendLowToMid;
        colors[i * 3 + 1] = blendLowToMid * (1.0 - blendMidToHigh);
        colors[i * 3 + 2] = blendMidToHigh;
    }

    positions.needsUpdate = true;
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// 6. Матеріал змішування 3 текстур по висоті
export function createTerrainSplatMaterial(textures, textureRepeat = 4) {
    const [textureLow, textureMid, textureHigh] = textures;

    [textureLow, textureMid, textureHigh].forEach((texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.colorSpace = THREE.SRGBColorSpace;
    });

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
    });

    material.onBeforeCompile = (shader) => {
        shader.uniforms.uTexLow = { value: textureLow };
        shader.uniforms.uTexMid = { value: textureMid };
        shader.uniforms.uTexHigh = { value: textureHigh };
        shader.uniforms.uRepeat = { value: textureRepeat };

        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vTerrainUv;')
            .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTerrainUv = uv;');

        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                uniform sampler2D uTexLow;
                uniform sampler2D uTexMid;
                uniform sampler2D uTexHigh;
                uniform float uRepeat;
                varying vec2 vTerrainUv;`
            )
            .replace(
                '#include <map_fragment>',
                `vec2 tiledUv = vTerrainUv * uRepeat;
                vec4 colLow = texture2D(uTexLow, tiledUv);
                vec4 colMid = texture2D(uTexMid, tiledUv);
                vec4 colHigh = texture2D(uTexHigh, tiledUv);
                diffuseColor.rgb *= (colLow.rgb * vColor.r + colMid.rgb * vColor.g + colHigh.rgb * vColor.b);`
            )
            .replace('#include <color_fragment>', '');
    };

    return material;
}




// import * as THREE from 'three';
// import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
//
// const sharedPerlin = new ImprovedNoise();
//
// export function sampleTerrainHeight(worldX, worldZ, chunkSize, frequency, amplitude, octaves = 3) {
//     let total = 0;
//     let currentFreq = frequency / chunkSize;
//     let currentAmp = amplitude;
//     let maxAmplitude = 0;
//
//     for (let i = 0; i < octaves; i++) {
//         total += sharedPerlin.noise(worldX * currentFreq, worldZ * currentFreq, 0) * currentAmp;
//         maxAmplitude += currentAmp;
//         currentAmp *= 0.5;
//         currentFreq *= 2.0;
//     }
//
//     return (total / maxAmplitude) * amplitude;
// }
//
// /**
//  * Генерує спільний BufferAttribute індексів для сітки квадів (рахується 1 раз)
//  */
// export function createQuadIndexBuffer(segmentsX, segmentsY) {
//     const indices = [];
//     const maxVertexIndex = (segmentsX + 1) * (segmentsY + 1) - 1;
//
//     for (let y = 0; y < segmentsY + 1; y++) {
//         let topLeft = 0;
//         let topRight = 0;
//
//         for (let x = 0; x < segmentsX; x++) {
//             topLeft = (segmentsX + 1) * y + x;
//             topRight = topLeft + 1;
//             const bottomLeft = topLeft + (segmentsX + 1);
//
//             indices.push(topLeft, topRight);
//             if (bottomLeft < maxVertexIndex) {
//                 indices.push(topLeft, bottomLeft);
//             }
//         }
//
//         if ((topRight + segmentsX + 1) <= maxVertexIndex) {
//             indices.push(topRight, topRight + segmentsX + 1);
//         }
//     }
//
//     return new THREE.BufferAttribute(new Uint32Array(indices), 1);
// }
//
// export function buildTerrainGeometryData(geometry, worldOffsetX, worldOffsetZ, config) {
//     const { chunkSize, frequency, amplitude, octaves, heightThresholds } = config;
//     const positions = geometry.attributes.position;
//     const colors = new Float32Array(positions.count * 3);
//
//     for (let i = 0; i < positions.count; i++) {
//         const worldX = positions.getX(i) + worldOffsetX;
//         const worldZ = positions.getZ(i) + worldOffsetZ;
//
//         const height = sampleTerrainHeight(worldX, worldZ, chunkSize, frequency, amplitude, octaves);
//         positions.setY(i, height);
//
//         const blendLowToMid = THREE.MathUtils.smoothstep(height, heightThresholds.low - 0.5, heightThresholds.low + 0.5);
//         const blendMidToHigh = THREE.MathUtils.smoothstep(height, heightThresholds.high - 0.5, heightThresholds.high + 0.5);
//
//         colors[i * 3] = 1.0 - blendLowToMid;
//         colors[i * 3 + 1] = blendLowToMid * (1.0 - blendMidToHigh);
//         colors[i * 3 + 2] = blendMidToHigh;
//     }
//
//     positions.needsUpdate = true;
//     geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
// }
//
// export function createTerrainSplatMaterial(textures, textureRepeat = 4) {
//     const [textureLow, textureMid, textureHigh] = textures;
//
//     [textureLow, textureMid, textureHigh].forEach((texture) => {
//         texture.wrapS = THREE.RepeatWrapping;
//         texture.wrapT = THREE.RepeatWrapping;
//         texture.colorSpace = THREE.SRGBColorSpace;
//     });
//
//     const material = new THREE.MeshStandardMaterial({
//         vertexColors: true,
//         roughness: 0.9,
//         metalness: 0.05,
//         polygonOffset: true,
//         polygonOffsetFactor: 1,
//         polygonOffsetUnits: 1
//     });
//
//     material.onBeforeCompile = (shader) => {
//         shader.uniforms.uTexLow = { value: textureLow };
//         shader.uniforms.uTexMid = { value: textureMid };
//         shader.uniforms.uTexHigh = { value: textureHigh };
//         shader.uniforms.uRepeat = { value: textureRepeat };
//
//         shader.vertexShader = shader.vertexShader
//             .replace('#include <common>', '#include <common>\nvarying vec2 vTerrainUv;')
//             .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTerrainUv = uv;');
//
//         shader.fragmentShader = shader.fragmentShader
//             .replace(
//                 '#include <common>',
//                 `#include <common>
//                 uniform sampler2D uTexLow;
//                 uniform sampler2D uTexMid;
//                 uniform sampler2D uTexHigh;
//                 uniform float uRepeat;
//                 varying vec2 vTerrainUv;`
//             )
//             .replace(
//                 '#include <map_fragment>',
//                 `vec2 tiledUv = vTerrainUv * uRepeat;
//                 vec4 colLow = texture2D(uTexLow, tiledUv);
//                 vec4 colMid = texture2D(uTexMid, tiledUv);
//                 vec4 colHigh = texture2D(uTexHigh, tiledUv);
//                 diffuseColor.rgb *= (colLow.rgb * vColor.r + colMid.rgb * vColor.g + colHigh.rgb * vColor.b);`
//             )
//             .replace('#include <color_fragment>', '');
//     };
//
//     return material;
// }
//
//
//
// /**
//  * Повертає точну висоту поверхні трикутника сітки у світовій точці (worldX, worldZ)
//  */
// export function getInterpolatedHeight(worldX, worldZ, config) {
//     const { chunkSize, segments, frequency, amplitude, octaves } = config;
//     const cellSize = chunkSize / segments;
//
//     // 1. Індекси клітинки сітки у світі
//     const cellX = Math.floor(worldX / cellSize);
//     const cellZ = Math.floor(worldZ / cellSize);
//
//     // 2. Локальні координати всередині клітинки від 0.0 до 1.0
//     const localX = (worldX - cellX * cellSize) / cellSize;
//     const localZ = (worldZ - cellZ * cellSize) / cellSize;
//
//     // 3. Висоти 4 кутів клітинки
//     const x0 = cellX * cellSize;
//     const x1 = (cellX + 1) * cellSize;
//     const z0 = cellZ * cellSize;
//     const z1 = (cellZ + 1) * cellSize;
//
//     const h00 = sampleTerrainHeight(x0, z0, chunkSize, frequency, amplitude, octaves); // верхній лівий
//     const h10 = sampleTerrainHeight(x1, z0, chunkSize, frequency, amplitude, octaves); // верхній правий
//     const h01 = sampleTerrainHeight(x0, z1, chunkSize, frequency, amplitude, octaves); // нижній лівий
//     const h11 = sampleTerrainHeight(x1, z1, chunkSize, frequency, amplitude, octaves); // нижній правий
//
//     // 4. Діагональ PlaneGeometry після rotateX(-PI/2) йде з (1,0) у (0,1)
//     if (localX + localZ <= 1.0) {
//         // Верхній лівий трикутник (h00, h10, h01)
//         return h00 + localX * (h10 - h00) + localZ * (h01 - h00);
//     } else {
//         // Нижній правий трикутник (h11, h10, h01)
//         return h11 + (1.0 - localX) * (h01 - h11) + (1.0 - localZ) * (h10 - h11);
//     }
// }
//
//
// export function getInterpolatedNormal(worldX, worldZ, config, targetNormal = new THREE.Vector3()) {
//     const { chunkSize, segments, frequency, amplitude, octaves } = config;
//     const cellSize = chunkSize / segments;
//
//     const cellX = Math.floor(worldX / cellSize);
//     const cellZ = Math.floor(worldZ / cellSize);
//
//     const localX = (worldX - cellX * cellSize) / cellSize;
//     const localZ = (worldZ - cellZ * cellSize) / cellSize;
//
//     const x0 = cellX * cellSize;
//     const x1 = (cellX + 1) * cellSize;
//     const z0 = cellZ * cellSize;
//     const z1 = (cellZ + 1) * cellSize;
//
//     const h00 = sampleTerrainHeight(x0, z0, chunkSize, frequency, amplitude, octaves);
//     const h10 = sampleTerrainHeight(x1, z0, chunkSize, frequency, amplitude, octaves);
//     const h01 = sampleTerrainHeight(x0, z1, chunkSize, frequency, amplitude, octaves);
//     const h11 = sampleTerrainHeight(x1, z1, chunkSize, frequency, amplitude, octaves);
//
//     if (localX + localZ <= 1.0) {
//         // Верхній лівий трикутник: градієнт по X = (h10 - h00), по Z = (h01 - h00)
//         targetNormal.set(h00 - h10, cellSize, h00 - h01);
//     } else {
//         // Нижній правий трикутник: градієнт по X = (h11 - h01), по Z = (h11 - h10)
//         targetNormal.set(h01 - h11, cellSize, h10 - h11);
//     }
//
//     return targetNormal.normalize();
// }
//
//
//
//
//
// // import * as THREE from 'three';
// // import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
// //
// // const sharedPerlin = new ImprovedNoise();
// //
// // /**
// //  * Багатошаровий шум (FBM) — єдине джерело правди для рендеру і фізики
// //  */
// // export function sampleTerrainHeight(worldX, worldZ, chunkSize, frequency, amplitude, octaves = 3) {
// //     let total = 0;
// //     let currentFreq = frequency / chunkSize;
// //     let currentAmp = amplitude;
// //     let maxAmplitude = 0;
// //
// //     for (let i = 0; i < octaves; i++) {
// //         total += sharedPerlin.noise(worldX * currentFreq, worldZ * currentFreq, 0) * currentAmp;
// //         maxAmplitude += currentAmp;
// //         currentAmp *= 0.5;
// //         currentFreq *= 2.0;
// //     }
// //
// //     // Нормалізуємо, щоб висота не виходила за межі [-amplitude, +amplitude]
// //     return (total / maxAmplitude) * amplitude;
// // }
// //
// // /**
// //  * Перетворює індекси геометрії на чотирикутники (для LineSegments)
// //  */
// // export function convertToQuads(geometry) {
// //     const parameters = geometry.parameters || {};
// //     const segmentsX = parameters.widthSegments || 1;
// //     const segmentsY = parameters.heightSegments || 1;
// //     const indices = [];
// //     const maxVertexIndex = (segmentsX + 1) * (segmentsY + 1) - 1;
// //
// //     for (let y = 0; y < segmentsY + 1; y++) {
// //         let topLeft = 0;
// //         let topRight = 0;
// //
// //         for (let x = 0; x < segmentsX; x++) {
// //             topLeft = (segmentsX + 1) * y + x;
// //             topRight = topLeft + 1;
// //             const bottomLeft = topLeft + (segmentsX + 1);
// //
// //             indices.push(topLeft, topRight);
// //             if (bottomLeft < maxVertexIndex) {
// //                 indices.push(topLeft, bottomLeft);
// //             }
// //         }
// //
// //         if ((topRight + segmentsX + 1) <= maxVertexIndex) {
// //             indices.push(topRight, topRight + segmentsX + 1);
// //         }
// //     }
// //
// //     geometry.setIndex(indices);
// //     return geometry;
// // }
// //
// // /**
// //  * Заповнює геометрію висотами та вагами текстур (R, G, B)
// //  */
// // export function buildTerrainGeometryData(geometry, worldOffsetX, worldOffsetZ, config) {
// //     const { chunkSize, frequency, amplitude, octaves, heightThresholds } = config;
// //     const positions = geometry.attributes.position;
// //     const colors = new Float32Array(positions.count * 3);
// //
// //     for (let i = 0; i < positions.count; i++) {
// //         const worldX = positions.getX(i) + worldOffsetX;
// //         const worldZ = positions.getZ(i) + worldOffsetZ;
// //
// //         const height = sampleTerrainHeight(worldX, worldZ, chunkSize, frequency, amplitude, octaves);
// //         positions.setY(i, height);
// //
// //         const blendLowToMid = THREE.MathUtils.smoothstep(height, heightThresholds.low - 0.5, heightThresholds.low + 0.5);
// //         const blendMidToHigh = THREE.MathUtils.smoothstep(height, heightThresholds.high - 0.5, heightThresholds.high + 0.5);
// //
// //         colors[i * 3] = 1.0 - blendLowToMid;
// //         colors[i * 3 + 1] = blendLowToMid * (1.0 - blendMidToHigh);
// //         colors[i * 3 + 2] = blendMidToHigh;
// //     }
// //
// //     positions.needsUpdate = true;
// //     geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
// // }
// //
// // /**
// //  * Матеріал зі змішуванням 3 текстур за вагами vertex color
// //  */
// // export function createTerrainSplatMaterial(textures, textureRepeat = 4) {
// //     const [textureLow, textureMid, textureHigh] = textures;
// //
// //     [textureLow, textureMid, textureHigh].forEach((texture) => {
// //         texture.wrapS = THREE.RepeatWrapping;
// //         texture.wrapT = THREE.RepeatWrapping;
// //         texture.colorSpace = THREE.SRGBColorSpace;
// //     });
// //
// //     const material = new THREE.MeshStandardMaterial({
// //         vertexColors: true,
// //         roughness: 0.9,
// //         metalness: 0.05,
// //         polygonOffset: true,
// //         polygonOffsetFactor: 1,
// //         polygonOffsetUnits: 1
// //     });
// //
// //     material.onBeforeCompile = (shader) => {
// //         shader.uniforms.uTexLow = { value: textureLow };
// //         shader.uniforms.uTexMid = { value: textureMid };
// //         shader.uniforms.uTexHigh = { value: textureHigh };
// //         shader.uniforms.uRepeat = { value: textureRepeat };
// //
// //         shader.vertexShader = shader.vertexShader
// //             .replace('#include <common>', '#include <common>\nvarying vec2 vTerrainUv;')
// //             .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTerrainUv = uv;');
// //
// //         shader.fragmentShader = shader.fragmentShader
// //             .replace(
// //                 '#include <common>',
// //                 `#include <common>
// //                 uniform sampler2D uTexLow;
// //                 uniform sampler2D uTexMid;
// //                 uniform sampler2D uTexHigh;
// //                 uniform float uRepeat;
// //                 varying vec2 vTerrainUv;`
// //             )
// //             .replace(
// //                 '#include <map_fragment>',
// //                 `vec2 tiledUv = vTerrainUv * uRepeat;
// //                 vec4 colLow = texture2D(uTexLow, tiledUv);
// //                 vec4 colMid = texture2D(uTexMid, tiledUv);
// //                 vec4 colHigh = texture2D(uTexHigh, tiledUv);
// //                 diffuseColor.rgb *= (colLow.rgb * vColor.r + colMid.rgb * vColor.g + colHigh.rgb * vColor.b);`
// //             )
// //             .replace('#include <color_fragment>', '');
// //     };
// //
// //     return material;
// // }
// //
// //
// //
// //
// // // import * as THREE from 'three';
// // // import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
// // //
// // // const sharedPerlin = new ImprovedNoise();
// // //
// // // export function convertToQuads(geometry) {
// // //     const parameters = geometry.parameters || {};
// // //     const segmentsX = (geometry.type === 'TorusGeometry' ? parameters.tubularSegments : parameters.radialSegments)
// // //         || parameters.widthSegments
// // //         || parameters.thetaSegments
// // //         || (parameters.points ? parameters.points.length - 1 : 1);
// // //     const segmentsY = (geometry.type === 'TorusGeometry' ? parameters.radialSegments : parameters.tubularSegments)
// // //         || parameters.heightSegments
// // //         || parameters.phiSegments
// // //         || parameters.segments
// // //         || 1;
// // //
// // //     const indices = [];
// // //     const maxVertexIndex = (segmentsX + 1) * (segmentsY + 1) - 1;
// // //
// // //     for (let y = 0; y < segmentsY + 1; y++) {
// // //         let topLeft = 0;
// // //         let topRight = 0;
// // //
// // //         for (let x = 0; x < segmentsX; x++) {
// // //             topLeft = (segmentsX + 1) * y + x;
// // //             topRight = topLeft + 1;
// // //             const bottomLeft = topLeft + (segmentsX + 1);
// // //
// // //             indices.push(topLeft, topRight);
// // //             if (bottomLeft < maxVertexIndex) {
// // //                 indices.push(topLeft, bottomLeft);
// // //             }
// // //         }
// // //
// // //         if ((topRight + segmentsX + 1) <= maxVertexIndex) {
// // //             indices.push(topRight, topRight + segmentsX + 1);
// // //         }
// // //     }
// // //
// // //     geometry.setIndex(indices);
// // //     return geometry;
// // // }
// // //
// // // /**
// // //  * Рахує висоту (по осі Y) та ваги текстур напряму від світових координат X та Z
// // //  */
// // // export function applyTerrainHeightAndWeights(
// // //     geometry,
// // //     worldOffsetX,
// // //     worldOffsetZ,
// // //     chunkSize,
// // //     frequency,
// // //     amplitude,
// // //     heightThresholds = { low: -0.5, high: 1.5 }
// // // ) {
// // //     const positions = geometry.attributes.position;
// // //     const colors = new Float32Array(positions.count * 3);
// // //
// // //     for (let i = 0; i < positions.count; i++) {
// // //         // Отримуємо точні світові координати вершини
// // //         const worldX = positions.getX(i) + worldOffsetX;
// // //         const worldZ = positions.getZ(i) + worldOffsetZ;
// // //
// // //         // Нормалізуємо координати відносно розміру чанка та масштабуємо
// // //         const noiseX = (worldX / chunkSize) * frequency;
// // //         const noiseZ = (worldZ / chunkSize) * frequency;
// // //
// // //         const height = sharedPerlin.noise(noiseX, noiseZ, 0) * amplitude;
// // //         positions.setY(i, height);
// // //
// // //         const blendLowToMid = THREE.MathUtils.smoothstep(height, heightThresholds.low - 0.5, heightThresholds.low + 0.5);
// // //         const blendMidToHigh = THREE.MathUtils.smoothstep(height, heightThresholds.high - 0.5, heightThresholds.high + 0.5);
// // //
// // //         colors[i * 3] = 1.0 - blendLowToMid;
// // //         colors[i * 3 + 1] = blendLowToMid * (1.0 - blendMidToHigh);
// // //         colors[i * 3 + 2] = blendMidToHigh;
// // //     }
// // //
// // //     positions.needsUpdate = true;
// // //     geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
// // // }
// // //
// // // export function createTerrainSplatMaterial(textures, textureRepeat = 4) {
// // //     const [textureLow, textureMid, textureHigh] = textures;
// // //
// // //     [textureLow, textureMid, textureHigh].forEach((texture) => {
// // //         texture.wrapS = THREE.RepeatWrapping;
// // //         texture.wrapT = THREE.RepeatWrapping;
// // //         texture.colorSpace = THREE.SRGBColorSpace;
// // //     });
// // //
// // //     const material = new THREE.MeshStandardMaterial({
// // //         vertexColors: true,
// // //         roughness: 0.9,
// // //         metalness: 0.05,
// // //         polygonOffset: true,
// // //         polygonOffsetFactor: 1,
// // //         polygonOffsetUnits: 1
// // //     });
// // //
// // //     material.onBeforeCompile = (shader) => {
// // //         shader.uniforms.uTexLow = { value: textureLow };
// // //         shader.uniforms.uTexMid = { value: textureMid };
// // //         shader.uniforms.uTexHigh = { value: textureHigh };
// // //         shader.uniforms.uRepeat = { value: textureRepeat };
// // //
// // //         shader.vertexShader = shader.vertexShader
// // //             .replace('#include <common>', '#include <common>\nvarying vec2 vTerrainUv;')
// // //             .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTerrainUv = uv;');
// // //
// // //         shader.fragmentShader = shader.fragmentShader
// // //             .replace(
// // //                 '#include <common>',
// // //                 `#include <common>
// // //                 uniform sampler2D uTexLow;
// // //                 uniform sampler2D uTexMid;
// // //                 uniform sampler2D uTexHigh;
// // //                 uniform float uRepeat;
// // //                 varying vec2 vTerrainUv;`
// // //             )
// // //             .replace(
// // //                 '#include <map_fragment>',
// // //                 `vec2 tiledUv = vTerrainUv * uRepeat;
// // //                 vec4 colLow = texture2D(uTexLow, tiledUv);
// // //                 vec4 colMid = texture2D(uTexMid, tiledUv);
// // //                 vec4 colHigh = texture2D(uTexHigh, tiledUv);
// // //                 diffuseColor.rgb *= (colLow.rgb * vColor.r + colMid.rgb * vColor.g + colHigh.rgb * vColor.b);`
// // //             )
// // //             .replace('#include <color_fragment>', '');
// // //     };
// // //
// // //     return material;
// // // }
