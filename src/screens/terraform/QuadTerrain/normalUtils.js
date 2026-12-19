import * as THREE from 'three';

const _tempQuat = new THREE.Quaternion();
const _tempVec = new THREE.Vector3();
const _tempVec2 = new THREE.Vector3();
const _tempMat = new THREE.Matrix4();

/**
 * Проєктує вектор руху на площину зі збереженням початкової швидкості
 */
export function projectMoveOnSurface(moveVector, surfaceNormal, speed, target = new THREE.Vector3()) {
    target.copy(moveVector).projectOnPlane(surfaceNormal);
    if (target.lengthSq() > 1e-6) {
        target.normalize().multiplyScalar(speed);
    }
    return target;
}

/**
 * Ковзання вздовж стіни: обрізає ту частину швидкості, що врізається в нормаль стіни
 */
export function slideAlongWall(velocity, wallNormal, target = velocity) {
    if (target !== velocity) target.copy(velocity);
    const dot = target.dot(wallNormal);
    if (dot < 0) {
        target.addScaledVector(wallNormal, -dot);
    }
    return target;
}

/**
 * Усереднює масив нормалей (корисно, коли об'єкт одночасно торкається 2+ стін у кутку)
 */
export function averageNormals(normals, target = new THREE.Vector3()) {
    target.set(0, 0, 0);
    for (let i = 0; i < normals.length; i++) {
        target.add(normals[i]);
    }
    return target.lengthSq() > 1e-6 ? target.normalize() : target.set(0, 1, 0);
}

/**
 * Проєктує 3D-точку на нескінченну площину, задану точкою planeOrigin та нормаллю planeNormal
 */
export function projectPointOnPlane(point, planeOrigin, planeNormal, target = new THREE.Vector3()) {
    _tempVec.subVectors(point, planeOrigin);
    const distance = _tempVec.dot(planeNormal);
    return target.copy(point).addScaledVector(planeNormal, -distance);
}

/**
 * Відстань зі знаком від точки до площини (> 0 перед площиною/над нею, < 0 позаду/під нею)
 */
export function getSignedDistanceToPlane(point, planeOrigin, planeNormal) {
    return _tempVec.subVectors(point, planeOrigin).dot(planeNormal);
}

/**
 * Знаходить точку перетину променя (rayOrigin, rayDir) з площиною (planeOrigin, planeNormal).
 * Повертає target або null, якщо промінь паралельний площині чи дивиться в інший бік.
 */
export function intersectRayWithPlane(rayOrigin, rayDir, planeOrigin, planeNormal, target = new THREE.Vector3()) {
    const denom = planeNormal.dot(rayDir);
    if (Math.abs(denom) < 1e-6) return null;

    _tempVec.subVectors(planeOrigin, rayOrigin);
    const t = _tempVec.dot(planeNormal) / denom;
    if (t < 0) return null;

    return target.copy(rayOrigin).addScaledVector(rayDir, t);
}

/**
 * Відбиває вектор (наприклад, рикошет кулі чи м'яча) від площини з заданою нормаллю
 */
export function reflectVectorOnPlane(vector, surfaceNormal, bounciness = 1.0, target = new THREE.Vector3()) {
    return target.copy(vector).reflect(surfaceNormal).multiplyScalar(bounciness);
}

/**
 * Світова нормаль для Mesh із PlaneGeometry з урахуванням поворотів усіх батьківських об'єктів
 */
export function getMeshPlaneWorldNormal(planeMesh, localNormal = new THREE.Vector3(0, 0, 1), target = new THREE.Vector3()) {
    planeMesh.getWorldQuaternion(_tempQuat);
    return target.copy(localNormal).applyQuaternion(_tempQuat).normalize();
}

/**
 * Конвертує локальну нормаль грані (з Raycaster hit.face.normal) у світову
 */
export function getHitWorldNormal(raycastHit, target = new THREE.Vector3()) {
    if (!raycastHit.face) return target.set(0, 1, 0);
    return target
        .copy(raycastHit.face.normal)
        .transformDirection(raycastHit.object.matrixWorld)
        .normalize();
}

/**
 * Орієнтує об'єкт вздовж напрямку руху, утримуючи його притиснутим до нормалі поверхні
 */
export function alignObjectToSurfaceAndDirection(object, surfaceNormal, moveDirection, lerpAlpha = 1) {
    _tempVec.copy(moveDirection).projectOnPlane(surfaceNormal);
    if (_tempVec.lengthSq() < 1e-6) return;
    _tempVec.normalize();

    _tempVec2.crossVectors(surfaceNormal, _tempVec).normalize(); // Right
    _tempVec.crossVectors(_tempVec2, surfaceNormal).normalize();  // Forward

    _tempMat.makeBasis(_tempVec2, surfaceNormal, _tempVec);
    _tempQuat.setFromRotationMatrix(_tempMat);

    if (lerpAlpha >= 1) {
        object.quaternion.copy(_tempQuat);
    } else {
        object.quaternion.slerp(_tempQuat, lerpAlpha);
    }
}

/**
 * Кут нахилу поверхні в радіанах відносно вертикалі (0 = рівно, PI/2 = вертикальна стіна)
 */
export function getSlopeAngle(surfaceNormal, upVector = new THREE.Vector3(0, 1, 0)) {
    return Math.acos(THREE.MathUtils.clamp(surfaceNormal.dot(upVector), -1, 1));
}
