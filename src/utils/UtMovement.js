import * as THREE from "three";


/**
 Moves `current` toward `target` by a maximum distance of `maxDelta`.
 Mutates and returns `current`.
 */
export function moveTowardsVector3(current, target, maxDelta) {
    const dx = target.x - current.x;
    const dy = target.y - current.y;
    const dz = target.z - current.z;

    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq === 0 || (maxDelta >= 0 && distSq <= maxDelta * maxDelta)) {
        return current.copy(target);
    }

    const dist = Math.sqrt(distSq);
    const step = maxDelta / dist;

    current.x += dx * step;
    current.y += dy * step;
    current.z += dz * step;
    return current;
}

export function moveTowardsNumber(current, target, maxDelta) {
    const diff = target - current;
    if (Math.abs(diff) <= maxDelta || maxDelta < 0) {
        return target;
    }
    return current + Math.sign(diff) * maxDelta;
}

/**
 Rotates the quaternion `current` towards `target` at a speed of `radPerSec` (rad/sec).
 Mutates and returns `current`.
 */
export function rotateTowardsQuat(current, target, radPerSec, delta) {
    const maxStep = radPerSec * delta;
    return current.rotateTowards(target, maxStep);
}


const _qTarget = new THREE.Quaternion();
const _mLook = new THREE.Matrix4();
const _vDir = new THREE.Vector3();

/**
 Smoothly rotates `currentDir` towards `targetDir` (both must be normalized or non-zero vectors).
 Mutates and returns `currentDir`.
 */
export function rotateTowardsDir(currentDir, targetDir, radPerSec, delta) {
    const angle = currentDir.angleTo(targetDir);
    if (angle === 0) return currentDir;

    const maxStep = radPerSec * delta;
    if (maxStep >= angle) {
        return currentDir.copy(targetDir).normalize();
    }

    _qTarget.setFromUnitVectors(currentDir, targetDir);

    // `rotateTowards` calculates relative to the identity quaternion, so it is simpler to use `slerp`:
    return currentDir.lerp(targetDir, maxStep / angle).normalize();
}

/**
 Rotates `object.quaternion` so that the object faces `worldTarget`,
 with a limited angular velocity of `radPerSec`.
 */
export function turnObjectTowards(object, worldTarget, radPerSec, delta) {
    object.updateWorldMatrix(true, false);
    _vDir.setFromMatrixPosition(object.matrixWorld);
    _mLook.lookAt(_vDir, worldTarget, object.up);
    _qTarget.setFromRotationMatrix(_mLook);

    object.quaternion.rotateTowards(_qTarget, radPerSec * delta);
    return object.quaternion;
}

const TWO_PI = Math.PI * 2;

export function normalizeAngle(rad) {
    let a = (rad + Math.PI) % TWO_PI;
    if (a < 0) a += TWO_PI;
    return a - Math.PI;
}

export function rotateAngleTowards(current, target, radPerSec, delta) {
    const diff = normalizeAngle(target - current);
    const maxStep = radPerSec * delta;
    if (Math.abs(diff) <= maxStep) return target;
    return current + Math.sign(diff) * maxStep;
}