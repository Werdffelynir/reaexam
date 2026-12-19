import * as THREE from "three";


export default {

    init({camera, scene, renderer, inputs} = {}) {
        this.keys = inputs ?? { left: false, right: false, forward: false, backward: false };
        this.camera = camera;
        this.scene = scene;
        this.renderer = renderer;
        this.playerX = 0;
        this.vx = 0; // Бічна швидкість для плавності
        this.curve = 0;
        this.speed = 0;
        this.createObjects();
    },

    eventKeyboard(event, detail, pressed) {
    },

    eventMouse(event, detail) {
    },

    createObjects() {
        const { camera, scene } = this;

        scene.background = new THREE.Color(0x5c94fc);
        camera.position.set(0, 3, 7);
        camera.lookAt(0, 1.5, -20);

        scene.add(new THREE.DirectionalLight(0xffffff, 2));
        scene.add(new THREE.AmbientLight(0xffffff, 0.7));

        // 1. Текстура дороги з розміткою
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = '#261f1f';
        ctx.fillRect(0, 0, 6, 32);
        ctx.fillRect(58, 0, 6, 32);
        ctx.fillStyle = '#fff';
        ctx.fillRect(30, 8, 4, 24);

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 20);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;

        // 2. Площина дороги з ухилом і вигином у шейдері
        const geo = new THREE.PlaneGeometry(10, 140, 10, 100);
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, 0, -60);

        const uniforms = { uCurve: { value: 0 }, uTime: { value: 0 } };
        const mat = new THREE.MeshStandardMaterial({ map: tex });

        mat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nuniform float uCurve;')
                .replace(
                    '#include <begin_vertex>',
                    `#include <begin_vertex>
                     float d = clamp(-transformed.z / 130.0, 0.0, 1.0);
                     float bank = -uCurve * 0.25 * d;
                     transformed.y += transformed.x * sin(bank) - (d * d) * 8.0;
                     transformed.x = transformed.x * cos(bank) + uCurve * (d * d) * 40.0;`
                );
        };

        scene.add(new THREE.Mesh(geo, mat));

        // 3. Авто гравця
        const car = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 0.7, 2.5),
            new THREE.MeshStandardMaterial({ color: "#d82800" })
        );
        car.position.set(0, 0.35, 1);
        scene.add(car);

        const MAX_SPEED = 4.5;
        const STEER_ACCEL = 28.0; // Плавний набір бічної швидкості
        const DRIFT = 4.5;        // Сила зносу в повороті

        // 4. Цикл
        this.update = (delta) => {
            // Газ і гальмо
            if (this.keys.forward) {
                this.speed += 3.5 * delta;
            } else if (this.keys.backward) {
                this.speed -= 6.0 * delta;
            } else {
                this.speed -= 1.5 * delta;
            }
            this.speed = THREE.MathUtils.clamp(this.speed, 0, MAX_SPEED);

            const speedRatio = this.speed / MAX_SPEED;

            // Дорога рухається пропорційно швидкості
            uniforms.uTime.value += delta * speedRatio;
            tex.offset.y += delta * this.speed;

            // Плавна зміна повороту дороги
            this.curve = Math.sin(uniforms.uTime.value * 0.6);
            uniforms.uCurve.value = this.curve;

            // Нелінійне керування (прискорення вбік + тертя шин)
            const steerDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
            this.vx += steerDir * STEER_ACCEL * delta;
            this.vx -= this.curve * DRIFT * speedRatio * delta;
            this.vx *= Math.pow(0.015, delta); // Плавне гасіння інерції при відпусканні кнопки

            this.playerX += this.vx * delta;
            if (Math.abs(this.playerX) > 4.2) {
                this.playerX = Math.sign(this.playerX) * 4.2;
                this.vx = 0;
            }

            car.position.x = this.playerX;
            car.rotation.y = -this.vx * 0.035; // Ніс повертає по дузі руху
            car.rotation.z = this.vx * 0.03 + this.curve * 0.08 * speedRatio; // Крен від інерції
        };
    }
};





