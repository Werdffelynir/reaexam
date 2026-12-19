import * as THREE from "three";


const _box = new THREE.Box3();
const _seg = new THREE.Line3();
const _triPt = new THREE.Vector3();
const _capPt = new THREE.Vector3();
const _delta = new THREE.Vector3();

// 1. Базова колізія (повертає true, якщо персонаж на землі)
export function collideCapsule(bvh, segment, radius) {
    let grounded = false;
    _seg.copy(segment);

    _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end);
    _box.min.addScalar(-radius);
    _box.max.addScalar(radius);

    bvh.shapecast({
        intersectsBounds: (box) => box.intersectsBox(_box),
        intersectsTriangle: (tri) => {
            const dist = tri.closestPointToSegment(_seg, _triPt, _capPt);
            if (dist < radius) {
                _delta.subVectors(_capPt, _triPt).normalize();
                const push = radius - dist;
                _seg.start.addScaledVector(_delta, push);
                _seg.end.addScaledVector(_delta, push);

                _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end);
                _box.min.addScalar(-radius);
                _box.max.addScalar(radius);

                if (_delta.y > 0.7) grounded = true;
            }
        }
    });

    segment.copy(_seg);
    return grounded;
}


export function moveWithStepUp(bvh, segment, radius, moveVec, stepHeight = 0.3) {
    const startY = segment.start.y;

    // Піднімаємо капсулу на висоту сходинки
    segment.start.y += stepHeight;
    segment.end.y += stepHeight;

    // Рухаємо вперед
    segment.start.add(moveVec);
    segment.end.add(moveVec);

    // Виштовхуємо зі стін на новій висоті
    collideCapsule(bvh, segment, radius);

    // Опускаємо вниз на висоту сходинки і ставимо на підлогу
    segment.start.y -= stepHeight;
    segment.end.y -= stepHeight;
    const grounded = collideCapsule(bvh, segment, radius);

    // Плавне згладжування підйому (щоб камера не стрибала різко)
    const diffY = segment.start.y - startY;
    if (diffY > 0 && diffY <= stepHeight) {
        segment.start.y = THREE.MathUtils.lerp(startY, segment.start.y, 0.35);
        segment.end.y = segment.start.y + (1.8 - radius * 2); // 1.8 = зріст
    }

    return grounded;
}

