import * as THREE from 'three';
import { Interactable } from './Interactable.js';



export class SwitchInteractable extends Interactable {
    constructor(mesh, {
        isOn = false,
        targetId = null,
        oneShot = false,
        promptOn = 'On',
        promptOff = 'Off',
        axis = 'x',
        angleOn = Math.PI / 4,
        angleOff = -Math.PI / 4,
        movingMesh = null,
        onToggle = null
    } = {}) {
        super(mesh);
        this.isOn = isOn;
        this.targetId = targetId;
        this.oneShot = oneShot;
        this.promptOn = promptOn;
        this.promptOff = promptOff;

        this.movingMesh = movingMesh || mesh;
        this.axis = axis;
        this.angleOn = angleOn;
        this.angleOff = angleOff;
        this.targetAngle = this.isOn ? this.angleOn : this.angleOff;
        this.movingMesh.rotation[this.axis] = this.targetAngle;

        this.onToggle = onToggle;
    }

    canInteract() {
        return !(this.oneShot && this.isOn);
    }

    getPrompt() {
        return this.isOn ? this.promptOff : this.promptOn;
    }

    interact(context) {
        if (!this.canInteract()) return;

        this.isOn = !this.isOn;
        this.targetAngle = this.isOn ? this.angleOn : this.angleOff;
        this.onToggle?.(this.isOn, this.targetId, context);
    }

    setStateImmediate(isOn) {
        this.isOn = isOn;
        this.targetAngle = this.isOn ? this.angleOn : this.angleOff;
        this.movingMesh.rotation[this.axis] = this.targetAngle;
    }

    update(dt) {
        const current = this.movingMesh.rotation[this.axis];
        if (Math.abs(current - this.targetAngle) > 0.001) {
            this.movingMesh.rotation[this.axis] = THREE.MathUtils.lerp(current, this.targetAngle, 12 * dt);
        }
    }
}