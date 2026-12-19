import * as THREE from 'three';





export default {
    init({ camera, scene, renderer, inputs } = {}) {
        this.camera = camera;
        this.scene = scene;
        this.renderer = renderer;

        this.input = inputs || {
            forward: false,
            backward: false,
            left: false,
            right: false
        };

        this.state = {
            speed: 0,
            maxSpeed: 80,
            playerX: 0,      // Позиція на дорозі (-1 .. +1)
            vx: 0,           // Бічна швидкість (інерція руху вліво/вправо)
            steer: 0,        // Поточний кут повороту керма (-1 .. +1)
            roadWidth: 10,
            curve: 0,        // Поточний вигин траси
            targetCurve: 0,
            hill: 0,         // Поточна гірка / спуск
            targetHill: 0,
            distance: 0,
            nextTurnDist: 40 // Через скільки метрів зміниться поворот
        };

        // 1. СЦЕНА ТА ОСВІТЛЕННЯ
        scene.background = new THREE.Color(0x5c94fc);
        scene.fog = new THREE.Fog(0x5c94fc, 80, 155); // Відсунули туман, щоб горизонт не з'їдався

        camera.position.set(0, 4.2, 8.0);
        camera.lookAt(0, 0.5, -20);

        scene.add(new THREE.AmbientLight(0xffffff, 0.9));
        const sun = new THREE.DirectionalLight(0xffffff, 1.2);
        sun.position.set(10, 20, 10);
        scene.add(sun);

        // 2. ЧІТКА ТЕКСТУРА ДОРОГИ (БЕЗ РОЗМИТТЯ НА ГОРИЗОНТІ)
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#404040';
        ctx.fillRect(0, 0, 256, 256);

        for (let y = 0; y < 256; y += 64) {
            ctx.fillStyle = (y / 64) % 2 === 0 ? '#e40058' : '#fcfcfc';
            ctx.fillRect(0, y, 24, 64);
            ctx.fillRect(232, y, 24, 64);
        }

        ctx.fillStyle = '#fcfcfc';
        ctx.fillRect(122, 20, 12, 88);
        ctx.fillRect(122, 148, 12, 88);

        this.roadTex = new THREE.CanvasTexture(canvas);
        this.roadTex.wrapS = THREE.RepeatWrapping;
        this.roadTex.wrapT = THREE.RepeatWrapping;
        this.roadTex.repeat.set(1, 16);

        // Фікс розмазаного горизонту: вимикаємо розмиті міпмапи і вмикаємо максимальну чіткість під кутом
        this.roadTex.generateMipmaps = false;
        this.roadTex.minFilter = THREE.NearestFilter;
        this.roadTex.magFilter = THREE.NearestFilter;
        if (renderer && renderer.capabilities) {
            this.roadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        }
        this.roadTex.colorSpace = THREE.SRGBColorSpace;

        // 3. ШЕЙДЕР ДЛЯ ВИГИНІВ ТРАСИ ТА ГІРОК (спільний для дороги і трави)
        this.roadUniforms = {
            uCurve: { value: 0 },
            uHill: { value: 0 },
            uScroll: { value: 0 }
        };

        const applyTrackCurve = (shader, hasTexture = false) => {
            Object.assign(shader.uniforms, this.roadUniforms);
            shader.vertexShader = shader.vertexShader
                .replace(
                    '#include <common>',
                    `#include <common>
                     uniform float uCurve;
                     uniform float uHill;`
                )
                .replace(
                    '#include <begin_vertex>',
                    `#include <begin_vertex>
                     float dist = max(0.0, -transformed.z);
                     float normDist = dist / 145.0;
                     transformed.x += uCurve * (normDist * normDist) * 42.0;
                     transformed.y += uHill * (normDist * normDist) * 16.0;`
                );

            if (hasTexture) {
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', '#include <common>\nuniform float uScroll;')
                    .replace(
                        '#include <map_fragment>',
                        `vec2 scrolledUv = vMapUv;
                         scrolledUv.y += uScroll;
                         diffuseColor *= texture2D(map, scrolledUv);`
                    );
            }
        };

        const roadLength = 160;
        // Дорога (багато сегментів по Z для плавного вигину)
        const roadGeo = new THREE.PlaneGeometry(this.state.roadWidth, roadLength, 8, 120);
        roadGeo.rotateX(-Math.PI / 2);
        roadGeo.translate(0, 0, -roadLength / 2 + 15);

        const roadMat = new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.9 });
        roadMat.onBeforeCompile = (shader) => applyTrackCurve(shader, true);
        scene.add(new THREE.Mesh(roadGeo, roadMat));

        // Трава (гнеться точно так само, як дорога, щоб не різати її)
        const grassGeo = new THREE.PlaneGeometry(350, roadLength, 8, 120);
        grassGeo.rotateX(-Math.PI / 2);
        grassGeo.translate(0, -0.08, -roadLength / 2 + 15);

        const grassMat = new THREE.MeshBasicMaterial({ color: 0x00a800 });
        grassMat.onBeforeCompile = (shader) => applyTrackCurve(shader, false);
        scene.add(new THREE.Mesh(grassGeo, grassMat));

        // 4. БОЛІД
        this.car = new THREE.Group();
        const redMat = new THREE.MeshStandardMaterial({ color: 0xd82800, roughness: 0.4 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfcfcfc, roughness: 0.4 });
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.9 });

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 2.6), redMat);
        body.position.y = 0.35;
        this.car.add(body);

        const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.9), whiteMat);
        cockpit.position.set(0, 0.65, 0.1);
        this.car.add(cockpit);

        const wing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.45), whiteMat);
        wing.position.set(0, 0.8, 1.15);
        this.car.add(wing);

        const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.32, 12);
        wheelGeo.rotateZ(Math.PI / 2);

        this.wheels = [];
        const wheelCoords = [
            [-0.75, 0.35, -0.8], [0.75, 0.35, -0.8],
            [-0.8, 0.35, 0.85],  [0.8, 0.35, 0.85]
        ];

        for (const [x, y, z] of wheelCoords) {
            const w = new THREE.Mesh(wheelGeo, tireMat);
            w.position.set(x, y, z);
            this.car.add(w);
            this.wheels.push(w);
        }

        scene.add(this.car);
    },

    update(delta, inputOverride) {
        const act = inputOverride || this.input;
        const rawDt = delta > 1 ? delta / 1000 : delta;
        const dt = Math.min(rawDt || 0.016, 0.05);
        const s = this.state;

        // 1. ГАЗ / ГАЛЬМО З ІНЕРЦІЄЮ
        if (act.forward) {
            s.speed += 38 * dt;
        } else if (act.backward) {
            s.speed -= 85 * dt;
        } else {
            s.speed -= 18 * dt; // Довгий плавний вибіг накатом
        }

        const isOffRoad = Math.abs(s.playerX) > 0.92;
        const currentMax = isOffRoad ? s.maxSpeed * 0.5 : s.maxSpeed;
        s.speed = THREE.MathUtils.clamp(s.speed, 0, currentMax);

        // 2. ГЕНЕРАЦІЯ ПОВОРОТІВ ПО ПРОЙДЕНІЙ ДИСТАНЦІЇ (не крутиться, коли стоїш)
        s.distance += s.speed * dt;
        if (s.distance >= s.nextTurnDist) {
            s.nextTurnDist = s.distance + 45 + Math.random() * 55;
            s.targetCurve = (Math.random() - 0.5) * 2.2; // Вліво або вправо
            s.targetHill = (Math.random() - 0.5) * 1.2;  // Вгору або вниз
        }

        // Повороти змінюються плавно пропорційно до швидкості руху
        const trackChangeRate = (s.speed / s.maxSpeed) * 2.2 * dt;
        s.curve += (s.targetCurve - s.curve) * Math.min(1, trackChangeRate);
        s.hill += (s.targetHill - s.hill) * Math.min(1, trackChangeRate);

        // 3. ІНЕРЦІЙНЕ КЕРУВАННЯ (кермо + маса авто)
        const targetSteer = (act.right ? 1 : 0) - (act.left ? 1 : 0);
        // Плавний поворот самого керма
        s.steer += (targetSteer - s.steer) * Math.min(1, dt * 8);

        const speedFactor = s.speed / s.maxSpeed;
        // Прискорення вбік від керма + легкий відцентровий знос на поворотах
        const steerAccel = s.steer * 6.5 * speedFactor;
        const curvePush = -s.curve * (speedFactor * speedFactor) * 1.8;

        s.vx += (steerAccel + curvePush) * dt;
        // Тертя шин (гасить бічне ковзання, але залишає інерцію)
        s.vx *= Math.pow(0.04, dt);

        s.playerX += s.vx * dt;
        if (Math.abs(s.playerX) > 1.25) {
            s.playerX = Math.sign(s.playerX) * 1.25;
            s.vx = 0; // Уперлися в невидимий борт за узбіччям
        }

        // 4. ПОЗИЦІЯ, НАХИЛ ТА ТРЯСКА БОЛІДА
        const halfRoad = s.roadWidth * 0.45;
        this.car.position.x = s.playerX * halfRoad;
        this.car.position.y = isOffRoad && s.speed > 5 ? Math.sin(performance.now() * 0.08) * 0.05 : 0;

        // Ніс повертає за кермом і бічною швидкістю, кузов крениться від інерції
        this.car.rotation.y = -(s.steer * 0.14 + s.vx * 0.06);
        this.car.rotation.z = s.vx * 0.05;

        // 5. ШЕЙДЕРИ ДОРОГИ ТА КОЛЕСА
        this.roadUniforms.uCurve.value = s.curve;
        this.roadUniforms.uHill.value = s.hill;
        this.roadUniforms.uScroll.value += s.speed * dt * 0.14;

        for (const w of this.wheels) {
            w.rotation.x -= s.speed * dt * 0.45;
        }

        // 6. КАМЕРА (слідує за авто з легкою затримкою і дивиться в поворот)
        const targetCamX = this.car.position.x * 0.65;
        this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 8);
        this.camera.lookAt(this.car.position.x * 0.35 + s.curve * 3.5, 0.5, -20);
    }
};
