import * as THREE from 'three';



export class InteractionManager {
    constructor(camera, context = {}, maxDistance = 3) {
        this.camera = camera;
        this.context = context; // { inventory, dialogSystem, ui, player, eventBus }
        this.raycaster = new THREE.Raycaster();
        this.raycaster.far = maxDistance;
        this.screenCenter = new THREE.Vector2(0, 0);

        this.items = new Set();     // Екземпляри Interactable
        this.hitMeshes = [];        // Масив мешів для Raycaster
        this.currentTarget = null;  // Активний Interactable під прицілом
    }

    register(interactable) {
        if (this.items.has(interactable)) return;

        this.items.add(interactable);

        this.hitMeshes.push(interactable.mesh);
    }

    unregister(interactable) {
        if (!this.items.delete(interactable)) return;

        const idx = this.hitMeshes.indexOf(interactable.mesh);

        if (idx !== -1)
            this.hitMeshes.splice(idx, 1);

        if (this.currentTarget === interactable)
            this.currentTarget = null;
    }

    clear() {
        this.items.clear();
        this.hitMeshes.length = 0;
        this.currentTarget = null;
    }

    update(dt) {
        // 1. Оновлюємо анімації/стани інтерактивних об'єктів (наприклад, рух дверей)
        for (const item of this.items) {
            item.update(dt);
        }

        // 2. Шукаємо ціль перед камерою
        this.raycaster.setFromCamera(this.screenCenter, this.camera);
        const hits = this.raycaster.intersectObjects(this.hitMeshes, true);

        let found = null;
        if (hits.length > 0) {
            found = this._findInteractable(hits[0].object);
        }

        this.currentTarget = (found && found.canInteract(this.context)) ? found : null;
        return this.currentTarget ? this.currentTarget.getPrompt(this.context) : null;
    }

    interact() {
        if (this.currentTarget && this.currentTarget.canInteract(this.context)) {
            this.currentTarget.interact(this.context);
        }
    }

    // Піднімаємось по ієрархії вгору (якщо промінь влучив у дочірній меш складної моделі)
    _findInteractable(obj) {
        let current = obj;
        while (current) {
            if (current.userData?.interactable) return current.userData.interactable;
            current = current.parent;
        }
        return null;
    }
}

