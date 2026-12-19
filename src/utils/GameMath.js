import * as THREE from 'three';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane();
const _ndc = new THREE.Vector2();

const GameMath = {
    // ==========================================
    // 1. МИША, ЕКРАН ТА 3D-СВІТ (PROJECTION / RAYCAST)
    // ==========================================

    // Конвертує 3D-позицію об'єкта у 2D-координати екрана (для HP-барів, нікнеймів)
    worldToScreen(worldPos, camera, width, height, out = { x: 0, y: 0, visible: false }) {
        _v1.copy(worldPos).project(camera);
        out.visible = _v1.z < 1; // false, якщо об'єкт позаду камери
        out.x = (_v1.x * 0.5 + 0.5) * width;
        out.y = (-(_v1.y * 0.5) + 0.5) * height;
        return out;
    },

    // Знаходить точку на горизонтальній площині (землі Y = planeY), куди вказує миша
    // mouseX, mouseY — координати кліку в пікселях (event.clientX, event.clientY)
    screenToGround(mouseX, mouseY, width, height, camera, planeY = 0, out = new THREE.Vector3()) {
        _ndc.set((mouseX / width) * 2 - 1, -(mouseY / height) * 2 + 1);
        _ray.setFromCamera(_ndc, camera);
        _plane.setComponents(0, 1, 0, -planeY);
        return _ray.ray.intersectPlane(_plane, out); // поверне null, якщо промінь дивиться в небо
    },

    // ==========================================
    // 2. ТРАЄКТОРІЇ, ПАРАБОЛИ ТА КРИВІ
    // ==========================================

    // Точка на параболі (для гранат, стрибків, стріл) за часом t від 0 до 1
    getParabolaPoint(startPos, endPos, height, t, out = new THREE.Vector3()) {
        out.lerpVectors(startPos, endPos, t);
        out.y += 4 * height * t * (1 - t); // параболічна дуга з піком на t = 0.5
        return out;
    },

    // Квадратична крива Безьє (для самонавідних ракет, магії, плавного руху камери)
    getQuadraticBezier(p0, controlPoint, p2, t, out = new THREE.Vector3()) {
        const invT = 1 - t;
        out.set(0, 0, 0)
            .addScaledVector(p0, invT * invT)
            .addScaledVector(controlPoint, 2 * invT * t)
            .addScaledVector(p2, t * t);
        return out;
    },

    // ==========================================
    // 3. СТРІЛЬБА НА ВИПЕРЕДЖЕННЯ ТА КОЛІЗІЇ
    // ==========================================

    // Обчислює точку прицілювання для влучання в рухому ціль (Lead Target)
    predictTargetPosition(shooterPos, targetPos, targetVelocity, projectileSpeed, out = new THREE.Vector3()) {
        const distance = shooterPos.distanceTo(targetPos);
        const timeToHit = distance / projectileSpeed;
        return out.copy(targetPos).addScaledVector(targetVelocity, timeToHit);
    },

    // Перевірка зіткнення двох сфер (найшвидший хітбокс у 3D-іграх)
    checkSphereCollision(posA, radiusA, posB, radiusB) {
        const minDist = radiusA + radiusB;
        return posA.distanceToSquared(posB) <= minDist * minDist;
    },

    // Найближча точка на відрізку AB до точки P (для лазерів, променів, перевірки падіння в прірву)
    closestPointOnSegment(pointP, segA, segB, out = new THREE.Vector3()) {
        _v1.subVectors(segB, segA);
        const lenSq = _v1.lengthSq();
        if (lenSq === 0) return out.copy(segA);
        const t = THREE.MathUtils.clamp(_v2.subVectors(pointP, segA).dot(_v1) / lenSq, 0, 1);
        return out.copy(segA).addScaledVector(_v1, t);
    },

    // ==========================================
    // 4. ОРБІТА, КАМЕРА ТА ПЛАВНІСТЬ (SPRING / DAMP)
    // ==========================================

    // Плавне слідування (пружина/інерція) для камери або позиції об'єкта
    dampVector3(current, target, smoothing, delta) {
        const t = 1 - Math.exp(-smoothing * delta);
        return current.lerp(target, t);
    },

    // Позиція на орбіті навколо центру (для камери 3-ї особи або супутників)
    // yaw — горизонтальний кут (радіани), pitch — вертикальний кут (радіани)
    getOrbitPosition(center, radius, yaw, pitch, out = new THREE.Vector3()) {
        const cosPitch = Math.cos(pitch);
        out.x = center.x + radius * Math.sin(yaw) * cosPitch;
        out.y = center.y + radius * Math.sin(pitch);
        out.z = center.z + radius * Math.cos(yaw) * cosPitch;
        return out;
    },

    // Випадкова точка всередині кола на землі (для спавну ворогів або розкиду куль)
    randomPointInCircle(center, maxRadius, out = new THREE.Vector3()) {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * maxRadius; // sqrt дає рівномірний розподіл без скупчення в центрі
        return out.set(center.x + Math.cos(angle) * r, center.y, center.z + Math.sin(angle) * r);
    }
};
