import * as THREE from 'three';



const _box = new THREE.Box3();
const _seg = new THREE.Line3();
const _triPt = new THREE.Vector3();
const _capPt = new THREE.Vector3();
const _delta = new THREE.Vector3();

export class PlayerPhysics {
    constructor(bvh, config) {
        this.bvh = bvh;
        this.radius = config.radius ?? 0.35;
        this.standHeight = config.standHeight ?? 1.8;
        this.crouchHeight = config.crouchHeight ?? 1.15;
        this.stepHeight = config.stepHeight ?? 0.3;

        this.capsule = new THREE.Line3();
        this._offset = new THREE.Vector3();
        this._ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    }

    setBVH(bvh) {
        this.bvh = bvh;
    }

    canStand(position) {
        this._ray.origin.copy(position).add(this._offset.set(0, 0.5, 0));
        const hit = this.bvh.raycastFirst(this._ray);
        return !hit || hit.distance > (this.standHeight - 0.5 + 0.05);
    }

    move(position, moveVec, isCrouching) {
        const height = isCrouching ? this.crouchHeight : this.standHeight;
        const startY = position.y + this.radius;

        this.capsule.start.copy(position).add(this._offset.set(0, this.radius, 0));
        this.capsule.end.copy(position).add(this._offset.set(0, height - this.radius, 0));

        // Step-Up логіка
        this.capsule.start.y += this.stepHeight;
        this.capsule.end.y += this.stepHeight;
        this.capsule.start.add(moveVec);
        this.capsule.end.add(moveVec);

        this._collideCapsule();

        this.capsule.start.y -= this.stepHeight;
        this.capsule.end.y -= this.stepHeight;
        const grounded = this._collideCapsule();

        const diffY = this.capsule.start.y - startY;
        if (diffY > 0 && diffY <= this.stepHeight) {
            this.capsule.start.y = THREE.MathUtils.lerp(startY, this.capsule.start.y, 0.35);
            this.capsule.end.y = this.capsule.start.y + (height - this.radius * 2);
        }

        position.copy(this.capsule.start).sub(this._offset.set(0, this.radius, 0));
        return grounded;
    }

    _collideCapsule() {
        let grounded = false;
        _seg.copy(this.capsule);
        _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end).expandByScalar(this.radius);

        this.bvh.shapecast({
            intersectsBounds: (box) => box.intersectsBox(_box),
            intersectsTriangle: (tri) => {
                const dist = tri.closestPointToSegment(_seg, _triPt, _capPt);
                if (dist < this.radius) {
                    _delta.subVectors(_capPt, _triPt).normalize();
                    const push = this.radius - dist;
                    _seg.start.addScaledVector(_delta, push);
                    _seg.end.addScaledVector(_delta, push);
                    _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end).expandByScalar(this.radius);
                    if (_delta.y > 0.7) grounded = true;
                }
            }
        });

        this.capsule.copy(_seg);
        return grounded;
    }
}
