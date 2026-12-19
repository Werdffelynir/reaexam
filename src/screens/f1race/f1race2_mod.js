import * as THREE from 'three';

export default {
    init({ camera, scene, renderer, inputs } = {}) {
        this.camera = camera;
        this.scene = scene;
        this.renderer = renderer;

        // Посилання на зовнішній об'єкт стану дій
        this.input = inputs || {
            forward: false,
            backward: false,
            left: false,
            right: false
        };

        this.state = {
            speed: 0,
            maxSpeed: 60,
            playerX: 0,      // Позиція на дорозі: від -1 до +1
            roadWidth: 10
        };

        // 1. СЦЕНА ТА ОСВІТЛЕННЯ
        scene.background = new THREE.Color(0x5c94fc);
        scene.fog = new THREE.Fog(0x5c94fc, 50, 130);

        camera.position.set(0, 4.5, 8.5);
        camera.lookAt(0, 0, -15);

        scene.add(new THREE.AmbientLight(0xffffff, 0.9));
        const sun = new THREE.DirectionalLight(0xffffff, 1.2);
        sun.position.set(10, 20, 10);
        scene.add(sun);

        // 2. ТЕКСТУРА ДОРОГИ
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#404040';
        ctx.fillRect(0, 0, 128, 128);

        for (let y = 0; y < 128; y += 32) {
            ctx.fillStyle = (y / 32) % 2 === 0 ? '#e40058' : '#fcfcfc';
            ctx.fillRect(0, y, 12, 32);
            ctx.fillRect(116, y, 12, 32);
        }

        ctx.fillStyle = '#fcfcfc';
        ctx.fillRect(61, 10, 6, 44);
        ctx.fillRect(61, 74, 6, 44);

        this.roadTex = new THREE.CanvasTexture(canvas);
        this.roadTex.wrapS = THREE.RepeatWrapping;
        this.roadTex.wrapT = THREE.RepeatWrapping;
        this.roadTex.repeat.set(1, 16);
        this.roadTex.magFilter = THREE.NearestFilter;
        this.roadTex.colorSpace = THREE.SRGBColorSpace;

        // 3. ДОРОГА ТА ТРАВА
        const roadLength = 160;
        const roadGeo = new THREE.PlaneGeometry(this.state.roadWidth, roadLength);
        roadGeo.rotateX(-Math.PI / 2);
        roadGeo.translate(0, 0, -roadLength / 2 + 15);
        scene.add(new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.9 })));

        const grassGeo = new THREE.PlaneGeometry(300, roadLength);
        grassGeo.rotateX(-Math.PI / 2);
        grassGeo.translate(0, -0.05, -roadLength / 2 + 15);
        scene.add(new THREE.Mesh(grassGeo, new THREE.MeshBasicMaterial({ color: 0x00a800 })));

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
        // Якщо рушій передає актуальний input в update — беремо його, інакше беремо з init
        const act = inputOverride || this.input;

        // Нормалізація delta (захист, якщо рушій передає мілісекунди замість секунд)
        const rawDt = delta > 1 ? delta / 1000 : delta;
        const dt = Math.min(rawDt || 0.016, 0.05);

        const s = this.state;

        // 1. РОЗГІН / ГАЛЬМУВАННЯ
        if (act.forward) {
            s.speed += 40 * dt;
        } else if (act.backward) {
            s.speed -= 80 * dt;
        } else {
            s.speed -= 25 * dt; // Природне гальмування
        }
        s.speed = THREE.MathUtils.clamp(s.speed, 0, s.maxSpeed);

        // 2. ПОВОРОТИ (ВЛІВО / ВПРАВО)
        let dir = 0;
        if (act.left) dir -= 1;
        if (act.right) dir += 1;

        if (s.speed > 0.1) {
            s.playerX += dir * 1.3 * dt;
        }
        s.playerX = THREE.MathUtils.clamp(s.playerX, -0.95, 0.95);

        // 3. ПОЗИЦІЯ ТА ВІЗУАЛ АВТО
        const maxOffset = (s.roadWidth / 2) - 0.8;
        this.car.position.x = s.playerX * maxOffset;

        const targetRot = -dir * 0.14;
        this.car.rotation.y += (targetRot - this.car.rotation.y) * Math.min(1, dt * 15);

        // 4. РУХ ТЕКСТУРИ ТА КОЛІС
        this.roadTex.offset.y += s.speed * dt * 0.14;
        for (const w of this.wheels) {
            w.rotation.x -= s.speed * dt * 0.45;
        }

        // 5. КАМЕРА
        this.camera.position.x = this.car.position.x * 0.6;
        this.camera.lookAt(this.car.position.x * 0.3, 0, -15);
    }
};




