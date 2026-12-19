
export class Interactable {
    constructor(mesh) {
        this.mesh = mesh;
        // Прив'язуємо екземпляр логіки прямо до меша для швидкого доступу з Raycaster
        this.mesh.userData.interactable = this;
    }

    // Чи можна зараз взаємодіяти з об'єктом
    canInteract(context) {
        return true;
    }

    // Текст підказки для UI
    getPrompt(context) {
        return 'Взаємодіяти';
    }

    // Сама дія при натисканні кнопки
    interact(context) {
        throw new Error('Метод interact() має бути реалізований у нащадку');
    }

    // Опціональне оновлення в циклі (наприклад, для плавної анімації дверей)
    update(dt) {}
}