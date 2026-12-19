import * as THREE from "three";


function shader1(scene) {


// 1. Create a standard PBR material
    const material = new THREE.MeshStandardMaterial({
        color: 0x0088ff,
        roughness: 0.3,
        metalness: 0.7,
    });

// 2. Store custom uniforms in a shared object so they can be updated in the render loop
    const customUniforms = {
        uTime: { value: 0 },
    };

// 3. Inject custom GLSL via onBeforeCompile
    material.onBeforeCompile = (shader) => {
        // Pass custom uniforms to the shader
        shader.uniforms.uTime = customUniforms.uTime;

        // --- VERTEX SHADER MODIFICATION ---
        // Declare the uniform and varying at the top of the vertex shader
        shader.vertexShader = `
    uniform float uTime;
    varying vec3 vCustomPosition;
    ${shader.vertexShader}
  `;

        // Replace the '#include <begin_vertex>' chunk to displace vertices
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
    #include <begin_vertex>
    float wave = sin(transformed.x * 4.0 + uTime * 3.0) * 0.15;
    transformed.y += wave;
    vCustomPosition = transformed;
    `
        );

        // --- FRAGMENT SHADER MODIFICATION ---
        // Declare the varying at the top of the fragment shader
        shader.fragmentShader = `
    varying vec3 vCustomPosition;
    ${shader.fragmentShader}
  `;

        // Replace '#include <color_fragment>' to modify the base diffuse color before lighting
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
    #include <color_fragment>
    // Mix base material color with a bright highlight on wave peaks
    float peakFactor = smoothstep(-0.15, 0.15, vCustomPosition.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.4, 0.1), peakFactor);
    `
        );
    };

// 4. Prevent Three.js from reusing the default cached shader program
    material.customProgramCacheKey = () => 'custom-wave-standard-material';

    customUniforms.uTime.value = 0.016

    const geometry = new THREE.SphereGeometry(0.34, 48, 24);
    const mesh = new THREE.Mesh(geometry, material);

    scene.add(mesh)

}


function waves(scene) {
    const texture = new THREE.TextureLoader().load('/src/assets/images/retro/BRICK_2B.PNG');
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(600, 800);
    texture.colorSpace = THREE.SRGBColorSpace;

    const customUniforms = {
        uTime: { value: 0 },
        uWindStrength: { value: 0.15 }
    };

    const geometry = new THREE.PlaneGeometry(150, 150, 64, 64);

    // Кладемо площину горизонтально (щоб вона стала землею/полем у площині XZ)
    geometry.rotateX(-Math.PI / 2);

    // Створюємо масив випадкових чисел для кожної вершини (якщо потрібен aRandom)
    const vertexCount = geometry.attributes.position.count;
    const randomArray = new Float32Array(vertexCount);
    for (let i = 0; i < vertexCount; i++) {
        randomArray[i] = Math.random();
    }
    // Записуємо атрибут у геометрію під тим самим іменем, що й у шейдері!
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(randomArray, 1));

    // ==========================================
    // 2. МАТЕРІАЛ: Прибираємо vertexColors: true (якщо в геометрії немає атрибута color)
    // ==========================================
    const grassMaterial = new THREE.MeshStandardMaterial({
        color: 0xea8de0,
        roughness: 0.7,
        // vertexColors: true, // <-- ВИМКНЕНО! Без geometry.setAttribute('color', ...) робить об'єкт чорним!
        map: texture,
        side: THREE.DoubleSide, // Щоб площину було видно з обох боків при згинанні
    });

    // ==========================================
    // 3. ШЕЙДЕР: Логіка руху хвиль
    // ==========================================
    grassMaterial.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = customUniforms.uTime;
        shader.uniforms.uWindStrength = customUniforms.uWindStrength;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            `
    #include <common>
    uniform float uTime;
    uniform float uWindStrength;
    attribute float aRandom;
    `
        );

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
    #include <begin_vertex>

    // Оскільки тепер це горизонтальна площина (земля), після rotateX її локальний Y = 0.0.
    // Якщо множити на transformed.y, то 0.0 * що завгодно = 0.0 (руху не буде!).
    // Тому для горизонтальної площини робимо хвилі по висоті (transformed.y):
    float wave = sin(uTime * 3.0 + transformed.x * 0.2 + aRandom * 2.0);
    
    transformed.y += wave * uWindStrength * 2.0; // Піднімаємо/опускаємо вершини хвилями
    `
        );
    };

    const mesh = new THREE.Mesh(geometry, grassMaterial);
    mesh.receiveShadow = true
    scene.add(mesh);


    return (delta) => {
        customUniforms.uTime.value += 0.016;
    }
}
