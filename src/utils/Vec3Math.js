import * as THREE from 'three';

// Спільні змінні для перевикористання (запобігають витоку пам'яті та мікрофризам GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);


/**
 *
 * Як зручно користуватися параметром out:
 *
 * • Якщо викликати const dir = VecMath.getDirection(enemy, player) — функція створить і поверне новий вектор (безпечно зберігати в змінні).
 * • Якщо викликати всередині гарячого циклу VecMath.getDirection(enemy, player, tempVec) — вона запише результат у ваш tempVec без створення сміття в пам'яті.
 *
 */

const Vec3Math = {
    // ==========================================
    // 1. НАПРЯМКИ ТА ОСІ ОБ'ЄКТА
    // ==========================================

    // Куди дивиться об'єкт (вісь -Z у локальних координатах Three.js)
    getForward(target, out = new THREE.Vector3()) {
        return out.set(0, 0, -1).applyQuaternion(target.quaternion).normalize();
    },

    // Вектор праворуч від об'єкта (для стрейфу / руху вбік)
    getRight(target, out = new THREE.Vector3()) {
        return out.set(1, 0, 0).applyQuaternion(target.quaternion).normalize();
    },

    // Горизонтальний напрямок руху по землі (ігнорує нахил камери вгору/вниз)
    getFlatForward(target, out = new THREE.Vector3()) {
        out.set(0, 0, -1).applyQuaternion(target.quaternion);
        out.y = 0;
        return out.lengthSq() > 0 ? out.normalize() : out.set(0, 0, -1);
    },

    // ==========================================
    // 2. ВІДСТАНЬ ТА ВЕКТОР ДО ЦІЛІ
    // ==========================================

    // Одиничний вектор напрямку від A до B (для прицілювання, кулі, руху AI)
    getDirection(fromObj, toObj, out = new THREE.Vector3()) {
        return out.subVectors(toObj.position, fromObj.position).normalize();
    },

    // Квадрат відстані (швидка перевірка радіусів без Math.sqrt: distSq < radius * radius)
    getDistanceSq(fromObj, toObj) {
        return fromObj.position.distanceToSquared(toObj.position);
    },

    // Напрямок + квадрат відстані за один прохід (оптимізація для AI)
    getDirectionAndDistSq(fromObj, toObj, outDir = new THREE.Vector3()) {
        outDir.subVectors(toObj.position, fromObj.position);
        const lengthSq = outDir.lengthSq();
        if (lengthSq > 0) outDir.divideScalar(Math.sqrt(lengthSq)); // швидка нормалізація
        return { direction: outDir, lengthSq };
    },

    // ==========================================
    // 3. КУТИ ТА ПОЛЕ ЗОРУ (DOT / CROSS PRODUCT)
    // ==========================================

    // Перевірка, чи бачить об'єкт A ціль B у межах кута огляду (FOV у градусах, напр. 90)
    isInFOV(observer, target, fovDegrees = 90) {
        const forward = this.getForward(observer, _v1);
        const toTarget = this.getDirection(observer, target, _v2);
        const dot = forward.dot(toTarget); // 1 = прямо попереду, 0 = збоку, -1 = позаду
        const threshold = Math.cos(THREE.MathUtils.degToRad(fovDegrees * 0.5));
        return dot >= threshold;
    },

    // Визначає, з якого боку ціль B відносно A: > 0 (ліворуч), < 0 (праворуч)
    getSide(observer, target) {
        const forward = this.getForward(observer, _v1);
        const toTarget = this.getDirection(observer, target, _v2);
        return _v1.crossVectors(forward, toTarget).y;
    },

    // ==========================================
    // 4. ПЛАВНИЙ РУХ ТА ПОВОРОТ
    // ==========================================

    // Плавний поворот об'єкта до цілі (викликати в update з delta)
    rotateTowards(obj, targetPos, speed, delta) {
        _m1.lookAt(obj.position, targetPos, _up);
        _q1.setFromRotationMatrix(_m1);
        const step = 1 - Math.exp(-speed * delta); // незалежний від FPS lerp
        obj.quaternion.slerp(_q1, step);
    },

    // Точка на відрізку між A і B за коефіцієнтом t (від 0 до 1)
    lerpPosition(posA, posB, t, out = new THREE.Vector3()) {
        return out.lerpVectors(posA, posB, t);
    },

    // ==========================================
    // 5. ФІЗИКА ТА ЗІТКНЕННЯ
    // ==========================================

    // Відбиття вектора швидкості від стіни (рикошет) за нормаллю поверхні
    reflectVelocity(velocity, surfaceNormal, out = new THREE.Vector3()) {
        return out.copy(velocity).reflect(surfaceNormal);
    },

    // Ковзання вздовж стіни (прибирає компоненту руху, спрямовану в стіну)
    slideAlongWall(velocity, wallNormal, out = new THREE.Vector3()) {
        return out.copy(velocity).projectOnPlane(wallNormal);
    }
};
