import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';


/*
import * as THREE from 'three';
import { QuadTerrain } from './QuadTerrain.js';

const scene = new THREE.Scene();

// Обов'язково додаємо світло, оскільки fillMaterial використовує MeshStandardMaterial
const dirLight = new THREE.DirectionalLight(0xffffff, 2);
dirLight.position.set(10, 30, 20);
scene.add(dirLight, new THREE.AmbientLight(0x404040, 1.5));

// Завантаження текстури (за бажанням)
const textureLoader = new THREE.TextureLoader();
const groundTexture = textureLoader.load('textures/grid_or_ground.jpg');
// Можна задати скільки разів текстура повториться всередині одного чанка:
groundTexture.repeat.set(4, 4);

// Ініціалізація та створення ландшафту
const terrain = new QuadTerrain({
    chunkSize: 20,
    segments: 25,
    gridRadius: 4,      // 9x9 чанків
    noiseScale: 2,
    amplitude: 3.5,
    fillColor: 0xffffff, // Білий, щоб не перефарбовувати текстуру (або темний 0x090514 без текстури)
    lineColor: 0x00ffcc,
    texture: groundTexture,
    showWireframe: true
});

const terrainGroup = terrain.generate();
scene.add(terrainGroup);

*/


/**
 * Перетворює індекси трикутної геометрії на індекси чотирикутників (для LineSegments)
 */
function convertGeometryToQuads(geometry) {
    const p = geometry.parameters;
    const segmentsX = p.widthSegments || 1;
    const segmentsY = p.heightSegments || 1;
    const indices = [];

    for (let i = 0; i < segmentsY + 1; i++) {
        let index11 = 0;
        let index12 = 0;
        for (let j = 0; j < segmentsX; j++) {
            index11 = (segmentsX + 1) * i + j;
            index12 = index11 + 1;
            const index21 = index11;
            const index22 = index11 + (segmentsX + 1);

            indices.push(index11, index12);
            if (index22 < ((segmentsX + 1) * (segmentsY + 1) - 1)) {
                indices.push(index21, index22);
            }
        }
        if ((index12 + segmentsX + 1) <= ((segmentsX + 1) * (segmentsY + 1) - 1)) {
            indices.push(index12, index12 + segmentsX + 1);
        }
    }

    geometry.setIndex(indices);
    return geometry;
}

export class QuadTerrain {
    /**
     * @param {Object} options Налаштування генератора ландшафту
     */
    constructor(options = {}) {
        this.chunkSize = options.chunkSize ?? 20;
        this.segments = options.segments ?? 25;
        this.gridRadius = options.gridRadius ?? 4; // 4 означає сітку від -4 до 4 (9x9 чанків)
        this.noiseScale = options.noiseScale ?? 2;
        this.amplitude = options.amplitude ?? 3;

        // Кольори та текстура
        this.fillColor = options.fillColor ?? 0x090514; // Темне заповнення для ретро-стилю
        this.lineColor = options.lineColor ?? 0x00ffff; // Неонова сітка
        this.texture = options.texture ?? null;
        this.showWireframe = options.showWireframe ?? true;

        this.perlin = new ImprovedNoise();
        this.group = new THREE.Group(); // Контейнер для всіх чанків

        // Налаштовуємо текстуру для безшовного повторення на кожному чанку
        if (this.texture) {
            this.texture.wrapS = THREE.RepeatWrapping;
            this.texture.wrapT = THREE.RepeatWrapping;
            this.texture.colorSpace = THREE.SRGBColorSpace;
        }

        // Спільний матеріал для заповнення полігонів усіх чанків (економить пам'ять GPU)
        this.fillMaterial = new THREE.MeshStandardMaterial({
            color: this.fillColor,
            map: this.texture,
            roughness: 0.85,
            metalness: 0.1,
            // Зсуваємо полігони трохи вглиб буфера глибини, щоб лінії сітки поверх них не мерехтіли
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
        });

        this.lineMaterial = new THREE.LineBasicMaterial({
            color: this.lineColor
        });
    }

    /**
     * Генерує весь ландшафт і повертає THREE.Group для додавання на сцену
     */
    generate() {
        this.clear();

        for (let z = -this.gridRadius; z <= this.gridRadius; z++) {
            for (let x = -this.gridRadius; x <= this.gridRadius; x++) {
                const chunk = this.createChunk(x, z);
                this.group.add(chunk);
            }
        }

        return this.group;
    }

    /**
     * Створює один чанк у координатах сітки (gridX, gridZ)
     */
    createChunk(gridX, gridZ) {
        const chunkContainer = new THREE.Group();

        // 1. Базова геометрія з трикутниками (для заповнення та текстури)
        const solidGeo = new THREE.PlaneGeometry(
            this.chunkSize,
            this.chunkSize,
            this.segments,
            this.segments
        );

        // Застосовуємо шум Перліна та перераховуємо нормалі для коректного освітлення текстури
        this.applyNoise(solidGeo, new THREE.Vector2(gridX, gridZ));
        solidGeo.rotateX(-Math.PI * 0.5); // Повертаємо лицьовою стороною вгору (+Y)
        solidGeo.computeVertexNormals();

        // Створюємо суцільний меш (заповнення полігонів)
        const solidMesh = new THREE.Mesh(solidGeo, this.fillMaterial);
        solidMesh.receiveShadow = true;
        chunkContainer.add(solidMesh);

        // 2. Сітка з чотирикутників поверх полігонів
        if (this.showWireframe) {
            // Клонуємо вже деформовану геометрію, щоб не рахувати шум двічі
            const wireGeo = convertGeometryToQuads(solidGeo.clone());
            const wireMesh = new THREE.LineSegments(wireGeo, this.lineMaterial);
            chunkContainer.add(wireMesh);
        }

        chunkContainer.position.set(gridX * this.chunkSize, 0, gridZ * this.chunkSize);
        return chunkContainer;
    }

    /**
     * Змінює висоту вершин за шумом Перліна
     */
    applyNoise(geometry, uvShift) {
        const pos = geometry.attributes.position;
        const uv = geometry.attributes.uv;
        const vec2 = new THREE.Vector2();

        for (let i = 0; i < pos.count; i++) {
            vec2.fromBufferAttribute(uv, i)
                .add(uvShift)
                .multiplyScalar(this.noiseScale);

            const height = this.perlin.noise(vec2.x, vec2.y, 0) * this.amplitude;
            pos.setZ(i, height);
        }

        pos.needsUpdate = true;
    }

    /**
     * Очищення пам'яті GPU при перегенерації або видаленні
     */
    clear() {
        while (this.group.children.length > 0) {
            const chunk = this.group.children[0];
            chunk.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
            });
            this.group.remove(chunk);
        }
    }
}



