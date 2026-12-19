import * as THREE from 'three';
import {
    projectMoveOnSurface,
    slideAlongWall,
    getHitWorldNormal,
    alignObjectToSurfaceAndDirection
} from './normalUtils.js';



/*// Можна закинути в walkables будь-що: сферу (планету), повернуті кубічні платформи, тунель-трубу
const planet = new THREE.Mesh(new THREE.SphereGeometry(15, 32, 32), material);
const wallRamp = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 20), material);
wallRamp.rotation.z = Math.PI * 0.4; // Стіна майже вертикальна (72 градуси)

const walkables = [planet, wallRamp];
const walker = new SurfaceWalker3D(playerCapsule, { moveSpeed: 10 });

// В ігровому циклі:
function animate(deltaTime) {
    const input = {
        x: (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0),
        z: (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)
    };

    walker.update(deltaTime, input, camera, walkables);
}

*/
export class SurfaceWalker3D {
    constructor(playerObject, options = {}) {
        this.player = playerObject;
        this.moveSpeed = options.moveSpeed ?? 8;
        this.gravity = options.gravity ?? 25;
        this.jumpForce = options.jumpForce ?? 10;
        this.alignSpeed = options.alignSpeed ?? 12; // Швидкість повороту тіла до нової нормалі
        this.probeDistance = options.probeDistance ?? 1.5; // Дальність променя перевірки поверхні під ногами

        // Поточна нормаль поверхні, по якій ідемо (за замовчуванням світовий верх)
        this.surfaceNormal = new THREE.Vector3(0, 1, 0);
        this.velocity = new THREE.Vector3();
        this.isGrounded = false;

        this._raycaster = new THREE.Raycaster();
        this._rayOrigin = new THREE.Vector3();
        this._rayDir = new THREE.Vector3();
        this._camForward = new THREE.Vector3();
        this._camRight = new THREE.Vector3();
        this._desiredMove = new THREE.Vector3();
        this._surfaceMove = new THREE.Vector3();
        this._wallNormal = new THREE.Vector3();
    }

    jump() {
        if (!this.isGrounded) return;
        // Стрибок завжди відбувається вздовж поточної нормалі поверхні
        this.velocity.addScaledVector(this.surfaceNormal, this.jumpForce);
        this.isGrounded = false;
    }

    /**
     * @param {number} deltaTime - Час кадру в секундах
     * @param {{ x: number, z: number }} input - Ввід з клавіш (-1..1), де z = -1 це вперед
     * @param {THREE.Camera} camera - Камера, відносно якої рахується напрямок руху
     * @param {THREE.Object3D[]} walkables - Масив мешів, по яких можна ходити (стіни, сфери, рампи)
     */
    update(deltaTime, input, camera, walkables) {
        // 1. Шукаємо поверхню прямо "під ногами" (уздовж -surfaceNormal)
        this._rayOrigin.copy(this.player.position).addScaledVector(this.surfaceNormal, 0.5);
        this._rayDir.copy(this.surfaceNormal).negate();
        this._raycaster.set(this._rayOrigin, this._rayDir);
        this._raycaster.far = this.probeDistance;

        const hits = this._raycaster.intersectObjects(walkables, true);

        if (hits.length > 0 && this.velocity.dot(this.surfaceNormal) <= 0.1) {
            const hit = hits[0];
            // Оновлюємо нормаль поверхні під ногами
            getHitWorldNormal(hit, this.surfaceNormal);

            // Притискаємо підошву гравця точно до точки поверхні
            this.player.position.copy(hit.point);
            this.isGrounded = true;

            // Гасимо швидкість падіння вздовж нормалі
            const normalSpeed = this.velocity.dot(this.surfaceNormal);
            if (normalSpeed < 0) {
                this.velocity.addScaledVector(this.surfaceNormal, -normalSpeed);
            }
        } else {
            this.isGrounded = false;
            // Гравітація тягне вздовж поточної нормалі вниз
            this.velocity.addScaledVector(this.surfaceNormal, -this.gravity * deltaTime);
        }

        // 2. Перетворюємо ввід (WASD) у світовий вектор відносно камери
        camera.getWorldDirection(this._camForward);
        this._camRight.crossVectors(this._camForward, this.surfaceNormal).normalize();
        // Перераховуємо forward перпендикулярно до правої осі та нормалі поверхні
        this._camForward.crossVectors(this.surfaceNormal, this._camRight).normalize();

        this._desiredMove
            .set(0, 0, 0)
            .addScaledVector(this._camForward, -input.z)
            .addScaledVector(this._camRight, input.x);

        if (this._desiredMove.lengthSq() > 1e-6) {
            this._desiredMove.normalize();

            // 3. Проєктуємо рух на поточну площину зі збереженням швидкості
            projectMoveOnSurface(this._desiredMove, this.surfaceNormal, this.moveSpeed, this._surfaceMove);

            // 4. Перевірка зіткнення зі стіною попереду (якщо є перешкода — ковзаємо вздовж неї)
            this._rayOrigin.copy(this.player.position).addScaledVector(this.surfaceNormal, 0.8);
            this._rayDir.copy(this._surfaceMove).normalize();
            this._raycaster.set(this._rayOrigin, this._rayDir);
            this._raycaster.far = 0.6; // Радіус капсули + невеликий запас

            const wallHits = this._raycaster.intersectObjects(walkables, true);
            if (wallHits.length > 0) {
                getHitWorldNormal(wallHits[0], this._wallNormal);
                // Якщо кут перешкоди занадто крутий (> 60° відносно поточної площини) — ковзаємо як об стіну
                if (this._wallNormal.dot(this.surfaceNormal) < 0.5) {
                    slideAlongWall(this._surfaceMove, this._wallNormal);
                }
            }

            // Плавно розвертаємо капсулу гравця ногами до площини і обличчям у бік руху
            alignObjectToSurfaceAndDirection(
                this.player,
                this.surfaceNormal,
                this._surfaceMove,
                1 - Math.exp(-this.alignSpeed * deltaTime)
            );
        } else {
            this._surfaceMove.set(0, 0, 0);
        }

        // 5. Фінальний зсув: горизонтальний рух по площині + вертикальна швидкість (стрибок/падіння)
        this.player.position.addScaledVector(this._surfaceMove, deltaTime);
        this.player.position.addScaledVector(this.velocity, deltaTime);
    }
}
