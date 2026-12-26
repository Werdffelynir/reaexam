import * as THREE from 'three';
import { Interactable } from './Interactable.js';



export class DoorInteractable extends Interactable {
    constructor(mesh, { isLocked = false, requiredKey = null, openAngle = Math.PI / 2 } = {}) {
        super(mesh);
        this.isOpen = false;
        this.isLocked = isLocked;
        this.requiredKey = requiredKey;
        this.closedY = mesh.rotation.y;
        this.targetY = this.closedY;
        this.openAngle = openAngle;

        this.mesh.updateMatrixWorld(true);
        this.box = new THREE.Box3().setFromObject(this.mesh);
        this.isSolid = true;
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
        this.isSolid = false; // Одразу вимикаємо колізію при відкритті
    }

    update(dt) {
        const diff = Math.abs(this.mesh.rotation.y - this.targetY);
        if (diff < 0.005) {
            this.mesh.rotation.y = this.targetY;

            // Вмикаємо колізію назад у БУДЬ-ЯКОМУ зупиненому стані (і зачиненому, і відчиненому)
            if (!this.isSolid) {
                this.mesh.updateMatrixWorld(true);
                this.box.setFromObject(this.mesh);
                this.isSolid = true;
            }
            return;
        }

        this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.targetY, 10 * dt);
    }

    // updateOLD(dt) {
    //     const diff = Math.abs(this.mesh.rotation.y - this.targetY);
    //     if (diff < 0.005) {
    //         this.mesh.rotation.y = this.targetY;
    //         // Коли двері закрились — вмикаємо колізію назад
    //         if (!this.isOpen && !this.isSolid) {
    //             this.mesh.updateMatrixWorld(true);
    //             this.box.setFromObject(this.mesh);
    //             this.isSolid = true;
    //         }
    //         return;
    //     }
    //
    //     this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.targetY, 10 * dt);
    // }

}


export class DoorInteractable0 extends Interactable {

    // todo door
    constructor(mesh, { isLocked = false, requiredKey = null, openAngle = Math.PI / 2 } = {}) {
        super(mesh);
        this.isOpen = false;
        this.isLocked = isLocked;
        this.requiredKey = requiredKey;
        this.closedY = mesh.rotation.y;
        this.targetY = this.closedY;
        this.openAngle = openAngle;

        this.isSolid = true; // Маркер для фізики, що це твердий об'єкт
        this.box = new THREE.Box3().setFromObject(this.mesh);
        this._dirtyBox = false;
    }

    // constructor(mesh, { isLocked = false, requiredKey = null, openAngle = Math.PI / 2 } = {}) {
    //     super(mesh);
    //     this.isOpen = false;
    //     this.isLocked = isLocked;
    //     this.requiredKey = requiredKey;
    //     this.closedY = mesh.rotation.y;
    //     this.targetY = this.closedY;
    //     this.openAngle = openAngle;
    // }

    getPrompt(context) {
        if (this.isLocked) {
            const hasKey = context.inventory?.has(this.requiredKey);
            return hasKey ? `Відімкнути (${this.requiredKey})` : 'Зачинено';
        }
        return this.isOpen ? 'Зачинити двері' : 'Відчинити двері';
    }


    // todo door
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
        this.isSolid = false; // Вимикаємо колізію поки двері крутяться
        this._dirtyBox = true;
    }

    // todo door
    update(dt) {
        if (!this._dirtyBox) return; // Поки двері не чіпали — вихід за 1 інструкцію

        if (Math.abs(this.mesh.rotation.y - this.targetY) < 0.005) {
            this.mesh.rotation.y = this.targetY;
            this.mesh.updateMatrixWorld(true);
            this.box.setFromObject(this.mesh); // Перераховуємо бокс ТІЛЬКИ 1 раз в кінці руху
            this.isSolid = true;
            this._dirtyBox = false;
            return;
        }

        this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.targetY, 10 * dt);
    }


    // interact(context) {
    //     if (this.isLocked) {
    //         if (this.requiredKey && context.inventory?.has(this.requiredKey)) {
    //             this.isLocked = false;
    //         } else {
    //             context.ui?.showMessage('Потрібен ключ');
    //             return;
    //         }
    //     }
    //
    //     this.isOpen = !this.isOpen;
    //     this.targetY = this.isOpen ? this.closedY + this.openAngle : this.closedY;
    // }
    //
    // update(dt) {
    //     // Плавне відкривання без сторонніх бібліотек
    //     this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.targetY, 10 * dt);
    // }
}