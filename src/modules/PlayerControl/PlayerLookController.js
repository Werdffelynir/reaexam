import * as THREE from 'three';



export class PlayerLookController {
    constructor(player, head, config = {}) {
        this.player = player;
        this.head = head;

        this.sensitivity = config.sensitivity ?? 0.0022;
        this.keyTurnSpeed = config.keyTurnSpeed ?? 1.8;
        this.smoothness = config.smoothness ?? 20;
        this.maxPitch = config.maxPitch ?? (Math.PI / 2 - 0.05);
        this.maxRoll = config.maxRoll ?? 0.25;

        this.targetYaw = player.rotation.y;
        this.targetPitch = head.rotation.x;
        this.targetRoll = 0;
    }

    onMouseMove(dx, dy) {
        this.targetYaw -= dx * this.sensitivity;
        this.targetPitch = THREE.MathUtils.clamp(
            this.targetPitch - dy * this.sensitivity,
            -this.maxPitch,
            this.maxPitch
        );
    }

    update(dt, input) {
        // Підтримка огляду з клавіатури (з вашої мапи дій)
        if (input.yawLeft) this.targetYaw += this.keyTurnSpeed * dt;
        if (input.yawRight) this.targetYaw -= this.keyTurnSpeed * dt;
        if (input.pitchUp) this.targetPitch += this.keyTurnSpeed * dt;
        if (input.pitchDown) this.targetPitch -= this.keyTurnSpeed * dt;

        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch, -this.maxPitch, this.maxPitch);

        // Нахил голови (Roll)
        const rollDir = (input.rollLeft ? 1 : 0) - (input.rollRight ? 1 : 0);
        this.targetRoll = rollDir * this.maxRoll;

        const factor = 1 - Math.exp(-this.smoothness * dt);
        this.player.rotation.y = THREE.MathUtils.lerp(this.player.rotation.y, this.targetYaw, factor);
        this.head.rotation.x = THREE.MathUtils.lerp(this.head.rotation.x, this.targetPitch, factor);
        this.head.rotation.z = THREE.MathUtils.lerp(this.head.rotation.z, this.targetRoll, factor);
    }
}
