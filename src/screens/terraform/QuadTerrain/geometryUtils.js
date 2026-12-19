import * as THREE from 'three';

const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _ap = new THREE.Vector3();

/**
 * Генерує буфер індексів квадів (чотирикутників без діагоналей) для LineSegments
 */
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

/**
 * Створює wireframe з квадів, перевикористовуючи буфер позицій існуючої геометрії без клонування
 */
export function createSharedQuadWireframe(sourceGeometry, segmentsX, segmentsY, lineMaterial) {
    const wireGeometry = new THREE.BufferGeometry();
    wireGeometry.setAttribute('position', sourceGeometry.attributes.position);
    wireGeometry.setIndex(createQuadIndexBuffer(segmentsX, segmentsY));
    return new THREE.LineSegments(wireGeometry, lineMaterial);
}

/**
 * Барицентрична інтерполяція висоти всередині клітинки сітки за висотами 4 кутів
 */
export function interpolateCellHeight(localX, localZ, h00, h10, h01, h11) {
    if (localX + localZ <= 1.0) {
        return h00 + localX * (h10 - h00) + localZ * (h01 - h00);
    }
    return h11 + (1.0 - localX) * (h01 - h11) + (1.0 - localZ) * (h10 - h11);
}

/**
 * Розраховує нормаль поверхні трикутника сітки за висотами 4 кутів клітинки
 */
export function interpolateCellNormal(localX, localZ, cellSize, h00, h10, h01, h11, target = new THREE.Vector3()) {
    if (localX + localZ <= 1.0) {
        target.set(h00 - h10, cellSize, h00 - h01);
    } else {
        target.set(h01 - h11, cellSize, h10 - h11);
    }
    return target.normalize();
}

/**
 * Обчислює нормаль трикутника за трьома вершинами (A, B, C проти годинникової стрілки)
 */
export function getTriangleNormal(a, b, c, target = new THREE.Vector3()) {
    _ab.subVectors(b, a);
    _ac.subVectors(c, a);
    return target.crossVectors(_ab, _ac).normalize();
}

/**
 * Площа 3D-трикутника (A, B, C)
 */
export function getTriangleArea(a, b, c) {
    _ab.subVectors(b, a);
    _ac.subVectors(c, a);
    return _ab.cross(_ac).length() * 0.5;
}

/**
 * Повертає випадкову рівномірно розподілену точку всередині 3D-трикутника (A, B, C)
 */
export function sampleRandomPointOnTriangle(a, b, c, target = new THREE.Vector3()) {
    let r1 = Math.random();
    let r2 = Math.random();
    if (r1 + r2 > 1) {
        r1 = 1 - r1;
        r2 = 1 - r2;
    }
    _ab.subVectors(b, a);
    _ac.subVectors(c, a);
    return target.copy(a).addScaledVector(_ab, r1).addScaledVector(_ac, r2);
}

/**
 * Знаходить найближчу точку на відрізку [segA, segB] до заданої точки point
 * (корисно для руху по рейках, трубах, дорогах або перевірки відстані до лінії)
 */
export function getClosestPointOnSegment(point, segA, segB, target = new THREE.Vector3()) {
    _ab.subVectors(segB, segA);
    const lenSq = _ab.lengthSq();
    if (lenSq < 1e-8) return target.copy(segA);

    _ap.subVectors(point, segA);
    const t = THREE.MathUtils.clamp(_ap.dot(_ab) / lenSq, 0, 1);
    return target.copy(segA).addScaledVector(_ab, t);
}

/**
 * Ініціалізує THREE.Plane з точки на площині та її нормалі
 */
export function setPlaneFromPointAndNormal(point, normal, targetPlane = new THREE.Plane()) {
    return targetPlane.setFromNormalAndCoplanarPoint(normal, point);
}

/**
 * Центрує геометрію по XZ та ставить її нижню точку (підошву) рівно в Y = 0
 */
export function alignGeometryPivotToBottom(geometry) {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const centerX = (box.min.x + box.max.x) * 0.5;
    const centerZ = (box.min.z + box.max.z) * 0.5;
    geometry.translate(-centerX, -box.min.y, -centerZ);
    return geometry;
}

/**
 * Повністю звільняє відеопам'ять (геометрії та матеріали) об'єкта та всіх його нащадків
 */
export function disposeObject3D(rootObject) {
    rootObject.traverse((node) => {
        if (node.geometry) {
            node.geometry.dispose();
        }
        if (node.material) {
            const materials = Array.isArray(node.material) ? node.material : [node.material];
            for (const mat of materials) {
                mat.dispose();
            }
        }
    });
}




const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _faceNormal = new THREE.Vector3();

/**
 * Накладає рівномірні тайлові UV (Box Projection) по гранях (трикутниках),
 * виключаючи перекручування текстури на 90° на кутах та стиках.
 */
export function applyBoxUV2(geometry, textureScale = 2) {
    // Якщо геометрія індексована — розгортаємо в неіндексовану, щоб сусідні грані під 90° не ділили спільні UV
    const targetGeo = geometry.index ? geometry.toNonIndexed() : geometry;

    const pos = targetGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    const invScale = 1 / textureScale;

    // Проходимо по кожному трикутнику (по 3 вершини)
    for (let i = 0; i < pos.count; i += 3) {
        _vA.fromBufferAttribute(pos, i);
        _vB.fromBufferAttribute(pos, i + 1);
        _vC.fromBufferAttribute(pos, i + 2);

        // Рахуємо чесну плоску нормаль самого трикутника
        getTriangleNormal(_vA, _vB, _vC, _faceNormal);

        const nx = Math.abs(_faceNormal.x);
        const ny = Math.abs(_faceNormal.y);
        const nz = Math.abs(_faceNormal.z);

        // Записуємо однакову проєкцію для всіх 3 вершин трикутника
        for (let j = 0; j < 3; j++) {
            const idx = i + j;
            const x = pos.getX(idx);
            const y = pos.getY(idx);
            const z = pos.getZ(idx);

            let u = 0;
            let v = 0;

            if (ny >= nx && ny >= nz) {
                // Підлога або стеля -> XZ
                u = x * invScale;
                v = z * invScale;
            } else if (nx >= ny && nx >= nz) {
                // Стіна перпендикулярна осі X -> ZY
                u = y * invScale;
                v = z * invScale;
            } else {
                // Стіна перпендикулярна осі Z -> XY
                u = x * invScale;
                v = y * invScale;
            }

            uvs[idx * 2] = u;
            uvs[idx * 2 + 1] = v;
        }
    }

    targetGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    targetGeo.computeVertexNormals(); // Перераховуємо чіткі нормалі без замилювання кутів
    return targetGeo;
}


/**
 * Накладає рівномірні тайлові UV (Box Projection) на будь-яку складну геометрію (ExtrudeGeometry тощо)
 * @param {THREE.BufferGeometry} geometry
 * @param {number} textureScale - Розмір 1 тайлу текстури в метрах (наприклад, 2 = текстура 2x2м)
 */
export function applyBoxUV(geometry, textureScale = 2) {
    // Для Box UV потрібні коректні нормалі граней
    if (!geometry.attributes.normal) {
        geometry.computeVertexNormals();
    }

    const pos = geometry.attributes.position;
    const norm = geometry.attributes.normal;
    const uvs = new Float32Array(pos.count * 2);
    const invScale = 1 / textureScale;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);

        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        const nz = Math.abs(norm.getZ(i));

        let u = 0;
        let v = 0;

        // Вибираємо площину проєкції залежно від того, куди дивить нормаль полігона
        if (ny >= nx && ny >= nz) {
            // Підлога або стеля -> проєкція XZ
            u = x * invScale;
            v = z * invScale;
        } else if (nx >= ny && nx >= nz) {
            // Стіни вздовж осі X -> проєкція ZY
            u = y * invScale;
            v = z * invScale;
        } else {
            // Стіни вздовж осі Z -> проєкція XY
            u = x * invScale;
            v = y * invScale;
        }

        uvs[i * 2] = u;
        uvs[i * 2 + 1] = v;
    }

    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
}
