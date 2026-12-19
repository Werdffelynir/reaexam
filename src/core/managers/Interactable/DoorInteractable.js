
import * as THREE from 'three';
import { Interactable } from './Interactable.js';

// --- ДВЕРІ ---
export class DoorInteractable extends Interactable {
    constructor(mesh, { isLocked = false, requiredKey = null, openAngle = Math.PI / 2 } = {}) {
        super(mesh);
        this.isOpen = false;
        this.isLocked = isLocked;
        this.requiredKey = requiredKey;
        this.closedY = mesh.rotation.y;
        this.targetY = this.closedY;
        this.openAngle = openAngle;
    }

    getPrompt(context) {
        if (this.isLocked) {
            const hasKey = context.inventory?.has(this.requiredKey);
            return hasKey ? `Відімкнути (${this.requiredKey})` : 'Зачинено';
        }
        return this.isOpen ? 'Зачинити двері' : 'Відчинити двері';
    }

    interact(context) {
        if (this.isLocked) {
            if (this.requiredKey && context.inventory?.has(this.requiredKey)) {
                this.isLocked = false;
            } else {
                context.ui?.showMessage('Потрібен ключ');
                return;
            }
        }

        this.isOpen = !this.isOpen;
        this.targetY = this.isOpen ? this.closedY + this.openAngle : this.closedY;
    }

    update(dt) {
        // Плавне відкривання без сторонніх бібліотек
        this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.targetY, 10 * dt);
    }
}