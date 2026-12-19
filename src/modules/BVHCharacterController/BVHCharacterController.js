
import {
    Line3,
    Quaternion,
    Vector3
} from 'three';

import { BVHCharacterCollider } from './BVHCharacterCollider.js';

export class BVHCharacterController {
    constructor({
                    object,
                    input,
                    colliderRoot,
                    camera = null,
                    eventBus = null,
                    options = {}
                }) {
        if (!object || !input || !colliderRoot) {
            throw new Error('CharacterController: object, input and colliderRoot are required.');
        }

        this.object = object;
        this.input = input;
        this.camera = camera;
        this.eventBus = eventBus;

        this.radius = options.radius ?? 0.4;
        this.height = options.height ?? 1.8;

        this.speed = options.speed ?? 5;
        this.gravity = options.gravity ?? -20;
        this.jumpSpeed = options.jumpSpeed ?? 7;

        this.physicsSteps = options.physicsSteps ?? 5;
        this.maxDelta = options.maxDelta ?? 0.1;

        this.coyoteTime = options.coyoteTime ?? 0.1;
        this.groundAngle = options.groundAngle ?? 50;

        this.rotateToMovement = options.rotateToMovement ?? true;
        this.rotationTime = options.rotationTime ?? 0.05;

        if (this.radius <= 0 || this.height < this.radius * 2) {
            throw new Error('CharacterController: invalid capsule dimensions.');
        }

        this.collider = new BVHCharacterCollider(colliderRoot, options.collider);

        this.velocity = new Vector3();

        this.isGrounded = false;
        this.isMoving = false;

        this.offGroundTimer = 0;
        this.jumpWasPressed = false;

        this.up = new Vector3(0, 1, 0);

        this.direction = new Vector3();
        this.forward = new Vector3();
        this.right = new Vector3();

        this.capsuleSegment = new Line3(
            new Vector3(0, this.radius, 0),
            new Vector3(0, this.height - this.radius, 0)
        );

        this.worldSegment = new Line3(
            new Vector3(),
            new Vector3()
        );

        this.initialWorldPosition = new Vector3();
        this.worldDisplacement = new Vector3();
        this.collisionCorrection = new Vector3();

        this.worldPosition = new Vector3();

        this.worldRotation = new Quaternion();
        this.localRotation = new Quaternion();
        this.parentRotation = new Quaternion();

        this.modelForwardSign = options.modelForwardSign ?? -1;

        this.maxSlopeCos = Math.cos(
            this.groundAngle * Math.PI / 180
        );

        this.collider.groundCos = this.maxSlopeCos;

        this.isFirstPerson = false;

        let parent = this.camera?.parent;

        while (parent) {
            if (parent === this.object) {
                this.isFirstPerson = true;
                break;
            }

            parent = parent.parent;
        }
    }

    update(delta) {
        if (delta <= 0 || !Number.isFinite(delta)) return;

        delta = Math.min(delta, this.maxDelta);

        this.updateDirection();
        this.updateMovementState();
        this.updateRotation(delta);
        this.updateJump();

        const steps = Math.max(1, Math.floor(this.physicsSteps));
        const stepDelta = delta / steps;

        for (let i = 0; i < steps; i++) {
            this.updatePhysics(stepDelta);
        }
    }

    updateDirection() {
        if (this.camera) {
            this.camera.getWorldDirection(this.forward);
            this.forward.y = 0;

            if (this.forward.lengthSq() > 1e-4) {
                this.forward.normalize();
            } else {
                this.camera.getWorldQuaternion(this.worldRotation);

                this.forward
                    .set(0, 0, -1)
                    .applyQuaternion(this.worldRotation);

                this.forward.y = 0;

                if (this.forward.lengthSq() > 1e-4) {
                    this.forward.normalize();
                } else {
                    this.forward.set(0, 0, -1);
                }
            }
        } else {
            this.object.getWorldQuaternion(this.worldRotation);

            this.forward
                .set(0, 0, -1)
                .applyQuaternion(this.worldRotation);

            this.forward.y = 0;

            if (this.forward.lengthSq() > 1e-4) {
                this.forward.normalize();
            } else {
                this.forward.set(0, 0, -1);
            }
        }

        this.right.set(-this.forward.z, 0, this.forward.x);

        const moveZ = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0);
        const moveX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);

        this.direction
            .copy(this.forward)
            .multiplyScalar(moveZ)
            .addScaledVector(this.right, moveX);

        if (this.direction.lengthSq() > 1) {
            this.direction.normalize();
        }
    }

    updateMovementState() {
        const moving = this.direction.lengthSq() > 0;

        if (moving === this.isMoving) return;

        this.isMoving = moving;

        this.publish(moving ? 'move' : 'stop');
        this.publish('state');
    }

    updateRotation(delta) {
        const yaw = Number(Boolean(this.input.yawLeft)) -
            Number(Boolean(this.input.yawRight));

        if (yaw !== 0) {
            this.object.rotateY(yaw * 2.5 * delta);
            return;
        }

        if (this.isFirstPerson || !this.rotateToMovement || !this.isMoving) {
            return;
        }

        const angle = Math.atan2(-this.direction.x, -this.direction.z);

        this.worldRotation.setFromAxisAngle(this.up, angle);

        if (this.object.parent) {
            this.object.parent.getWorldQuaternion(this.parentRotation);
            this.parentRotation.invert();

            this.localRotation.multiplyQuaternions(
                this.parentRotation,
                this.worldRotation
            );
        } else {
            this.localRotation.copy(this.worldRotation);
        }

        const alpha = this.rotationTime > 0
            ? 1 - Math.pow(2, -delta / this.rotationTime)
            : 1;

        this.object.quaternion.slerp(this.localRotation, alpha);
    }

    updateJump() {
        const pressed = Boolean(this.input.jump);

        if (
            pressed &&
            !this.jumpWasPressed &&
            (this.isGrounded || this.offGroundTimer > 0)
        ) {
            this.velocity.y = this.jumpSpeed;
            this.offGroundTimer = 0;

            this.setGrounded(false, true);
            this.publish('jump');
        }

        this.jumpWasPressed = pressed;
    }

    updatePhysics(delta) {
        this.object.updateWorldMatrix(true, false);

        this.worldSegment
            .copy(this.capsuleSegment)
            .applyMatrix4(this.object.matrixWorld);

        this.initialWorldPosition.copy(this.worldSegment.start);

        this.velocity.y += this.gravity * delta;

        this.worldDisplacement
            .copy(this.direction)
            .multiplyScalar(this.speed * delta);

        this.worldDisplacement.y += this.velocity.y * delta;

        this.worldSegment.start.add(this.worldDisplacement);
        this.worldSegment.end.add(this.worldDisplacement);

        this.collisionCorrection.copy(
            this.collider.resolve(this.worldSegment, this.radius)
        );

        const grounded = this.collider.grounded && this.velocity.y <= 0;

        if (grounded) {
            this.velocity.y = 0;
            this.offGroundTimer = this.coyoteTime;
        } else {
            if (this.collider.ceiling && this.velocity.y > 0) {
                this.velocity.y = 0;
            }

            this.offGroundTimer -= delta;
        }

        this.setGrounded(grounded);

        this.worldDisplacement.subVectors(
            this.worldSegment.start,
            this.initialWorldPosition
        );

        this.applyWorldDisplacement(this.worldDisplacement);
    }

    applyWorldDisplacement(displacement) {
        this.object.getWorldPosition(this.worldPosition);
        this.worldPosition.add(displacement);

        if (this.object.parent) {
            this.object.parent.updateWorldMatrix(true, false);
            this.object.parent.worldToLocal(this.worldPosition);
            this.object.position.copy(this.worldPosition);
        } else {
            this.object.position.copy(this.worldPosition);
        }

        this.object.updateWorldMatrix(true, false);
    }

    setGrounded(value, fromJump = false) {
        if (value === this.isGrounded) return;

        this.isGrounded = value;

        this.publish(value ? 'grounded' : 'airborne');

        if (value) {
            this.publish('land');
        } else if (!fromJump && this.velocity.y <= 0) {
            this.publish('fall');
        }

        this.publish('state');
    }

    publish(event) {
        this.object.getWorldPosition(this.worldPosition);

        this.eventBus?.publish(`character:${event}`, {
            grounded: this.isGrounded,
            moving: this.isMoving,
            velocity: this.velocity.clone(),
            position: this.worldPosition.clone()
        });
    }

    dispose() {
        this.collider.dispose();

        this.velocity.set(0, 0, 0);

        this.isGrounded = false;
        this.isMoving = false;
    }
}

