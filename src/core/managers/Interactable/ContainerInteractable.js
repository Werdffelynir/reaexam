import * as THREE from 'three';
import { Interactable } from './Interactable.js';


export class ContainerInteractable extends Interactable {
    constructor(mesh, {
        id,
        title = 'Ящик',
        items = [], // масив об'єктів { id, count }
        isLocked = false,
        requiredKey = null,
        requiredTool = null,
        promptOpen = 'Обшукати',
        promptLocked = 'Зачинено',
        lidMesh = null,
        axis = 'x',
        openAngle = -Math.PI / 2,
        onOpen = null,
        onUnlock = null
    } = {}) {
        super(mesh);
        this.id = id;
        this.title = title;
        this.items = items;

        this.isLocked = isLocked;
        this.requiredKey = requiredKey;
        this.requiredTool = requiredTool;
        this.isOpen = false;

        this.promptOpen = promptOpen;
        this.promptLocked = promptLocked;

        this.lidMesh = lidMesh;
        this.axis = axis;
        this.closedAngle = this.lidMesh ? this.lidMesh.rotation[this.axis] : 0;
        this.openAngle = openAngle;
        this.targetAngle = this.closedAngle;

        this.onOpen = onOpen;
        this.onUnlock = onUnlock;
    }

    getPrompt(context) {
        if (this.isLocked) {
            if (this.requiredKey && context.inventory?.has(this.requiredKey)) {
                return `Відімкнути (${this.requiredKey})`;
            }
            if (this.requiredTool && context.inventory?.has(this.requiredTool)) {
                return `Зламати (${this.requiredTool})`;
            }
            return this.promptLocked;
        }
        return this.promptOpen;
    }

    interact(context) {
        if (this.isLocked) {
            const hasKey = this.requiredKey && context.inventory?.has(this.requiredKey);
            const hasTool = this.requiredTool && context.inventory?.has(this.requiredTool);

            if (hasKey || hasTool) {
                this.isLocked = false;
                this.onUnlock?.(this);
            } else {
                const hint = this.requiredTool ? 'Потрібен інструмент' : 'Потрібен ключ';
                context.ui?.showMessage(hint);
                return;
            }
        }

        if (!this.isOpen) {
            this.isOpen = true;
            this.targetAngle = this.closedAngle + this.openAngle;
        }

        this.onOpen?.(this, context);
    }

    setStateImmediate({ isLocked, isOpen, items }) {
        if (typeof isLocked === 'boolean') this.isLocked = isLocked;
        if (typeof isOpen === 'boolean') {
            this.isOpen = isOpen;
            this.targetAngle = this.isOpen ? this.closedAngle + this.openAngle : this.closedAngle;
            if (this.lidMesh) {
                this.lidMesh.rotation[this.axis] = this.targetAngle;
            }
        }
        if (Array.isArray(items)) {
            this.items = items;
        }
    }

    update(dt) {
        if (!this.lidMesh) return;
        const current = this.lidMesh.rotation[this.axis];
        if (Math.abs(current - this.targetAngle) > 0.001) {
            this.lidMesh.rotation[this.axis] = THREE.MathUtils.lerp(current, this.targetAngle, 10 * dt);
        }
    }
}