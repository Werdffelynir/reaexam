import * as THREE from 'three';

export class CameraRig {
    #camera;
    #pivot;
    #desiredPosition = new THREE.Vector3();
    #desiredPivotRotation = new THREE.Euler(0, 0, 0, 'YXZ');

    constructor(camera, pivot, options = {}) {
        this.#camera = camera;
        this.#pivot = pivot;

        this.offset = options.offset?.clone?.() ?? new THREE.Vector3(0.0, 0.7, -0.3);
        this.positionSmooth = options.positionSmooth ?? 12; // 0 = миттєво, більше = плавніше
        this.rotationSmooth = options.rotationSmooth ?? 16;
        this.mouseSensitivity = options.mouseSensitivity ?? 0.002;
        this.minPitch = options.minPitch ?? -Math.PI / 2 + 0.1;
        this.maxPitch = options.maxPitch ?? Math.PI / 2 - 0.1;

        this.yaw = options.yaw ?? 0;
        this.pitch = options.pitch ?? 0;

        this.#desiredPosition.copy(this.offset);
        this.#camera.position.copy(this.offset);
    }

    setOffset(x, y, z) {
        this.offset.set(x, y, z);
        this.#desiredPosition.copy(this.offset);
    }

    panOffset(deltaX, deltaY) {
        this.#desiredPosition.x -= deltaX * this.mouseSensitivity;
        this.#desiredPosition.y += deltaY * this.mouseSensitivity;
    }

    rotateByPointer(movementX, movementY) {
        this.yaw -= movementX * this.mouseSensitivity;
        this.pitch = THREE.MathUtils.clamp(
            this.pitch - movementY * this.mouseSensitivity,
            this.minPitch,
            this.maxPitch
        );
    }

    update(dt) {
        if (this.positionSmooth > 0) {
            const tPos = 1 - Math.exp(-this.positionSmooth * dt);
            this.#camera.position.lerp(this.#desiredPosition, tPos);
        } else {
            this.#camera.position.copy(this.#desiredPosition);
        }

        this.#desiredPivotRotation.set(0, this.yaw, 0, 'YXZ');
        if (this.rotationSmooth > 0) {
            const tRot = 1 - Math.exp(-this.rotationSmooth * dt);
            this.#pivot.rotation.y = THREE.MathUtils.lerp(
                this.#pivot.rotation.y,
                this.#desiredPivotRotation.y,
                tRot
            );
            this.#camera.rotation.x = THREE.MathUtils.lerp(
                this.#camera.rotation.x,
                this.pitch,
                tRot
            );
        } else {
            this.#pivot.rotation.y = this.#desiredPivotRotation.y;
            this.#camera.rotation.x = this.pitch;
        }
    }
}