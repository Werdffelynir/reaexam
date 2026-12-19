import {
    Box3,
    Line3,
    Matrix3,
    Matrix4,
    Vector3
} from 'three';

import {
    MeshBVH,
    ObjectBVH
} from 'three-mesh-bvh';

export class BVHCharacterCollider {
    constructor(root, options = {}) {
        this.root = root;
        this.targetLeafSize = options.targetLeafSize ?? 1;
        this.filter = options.filter ?? null;

        this.sceneBox = new Box3();
        this.objectBox = new Box3();

        this.inverseMatrix = new Matrix4();
        this.normalMatrix = new Matrix3();
        this.positionMatrix = new Matrix3();

        this.localSegment = new Line3();
        this.trianglePoint = new Vector3();
        this.capsulePoint = new Vector3();
        this.direction = new Vector3();
        this.midpoint = new Vector3();
        this.scale = new Vector3();

        this.initialPosition = new Vector3();
        this.correction = new Vector3();
        this.worldCorrection = new Vector3();
        this.worldNormal = new Vector3();

        this.meshes = [];
        this.meshSet = new Set();
        this.ownedTrees = [];

        this.groundCos = Math.cos(50 * Math.PI / 180);
        this.grounded = false;
        this.ceiling = false;

        this.build();
    }

    build() {
        this.root.updateWorldMatrix(true, true);

        this.meshes.length = 0;
        this.meshSet.clear();
        this.ownedTrees.length = 0;

        this.root.traverse(object => {
            if (!object.isMesh || !object.geometry || object.isSkinnedMesh) return;
            if (this.filter && !this.filter(object)) return;

            const geometry = object.geometry;

            if (!geometry.boundsTree) {
                geometry.boundsTree = new MeshBVH(geometry, {
                    targetLeafSize: this.targetLeafSize
                });

                this.ownedTrees.push(geometry);
            }

            this.meshes.push(object);
            this.meshSet.add(object);
        });

        this.bvh = new ObjectBVH(this.root, {
            targetLeafSize: this.targetLeafSize
        });

        return this;
    }

    getCapsuleBox(segment, radius, target) {
        return target.makeEmpty()
            .expandByPoint(segment.start)
            .expandByPoint(segment.end)
            .expandByScalar(radius);
    }

    getMinimumScale(matrix) {
        this.scale.setFromMatrixScale(matrix);

        return Math.max(
            1e-8,
            Math.min(this.scale.x, this.scale.y, this.scale.z)
        );
    }

    resolve(segment, radius) {
        this.grounded = false;
        this.ceiling = false;

        if (!this.bvh || !this.meshes.length) {
            return this.correction.set(0, 0, 0);
        }

        this.initialPosition.copy(segment.start);

        for (let iteration = 0; iteration < 3; iteration++) {
            this.root.updateWorldMatrix(true, true);

            this.inverseMatrix.copy(this.root.matrixWorld).invert();
            this.localSegment.copy(segment).applyMatrix4(this.inverseMatrix);

            const rootRadius = radius / this.getMinimumScale(this.root.matrixWorld);

            this.getCapsuleBox(
                this.localSegment,
                rootRadius,
                this.sceneBox
            );

            this.bvh.shapecast({
                intersectsBounds: box => box.intersectsBox(this.sceneBox),

                intersectsObject: object => {
                    if (!this.meshSet.has(object) || !object.visible) return;

                    const geometry = object.geometry;
                    if (!geometry?.boundsTree) return;

                    const materials = Array.isArray(object.material)
                        ? object.material
                        : [object.material];

                    if (materials.length && materials.every(material => material?.transparent)) {
                        return;
                    }

                    this.inverseMatrix.copy(object.matrixWorld).invert();

                    this.localSegment
                        .copy(segment)
                        .applyMatrix4(this.inverseMatrix);

                    const localRadius = radius / this.getMinimumScale(object.matrixWorld);

                    this.getCapsuleBox(
                        this.localSegment,
                        localRadius + 1e-5,
                        this.objectBox
                    );

                    geometry.boundsTree.shapecast({
                        intersectsBounds: box => box.intersectsBox(this.objectBox),

                        intersectsTriangle: triangle => {
                            const distance = triangle.closestPointToSegment(
                                this.localSegment,
                                this.trianglePoint,
                                this.capsulePoint
                            );

                            if (distance > localRadius + 1e-5) return;

                            this.direction.subVectors(
                                this.capsulePoint,
                                this.trianglePoint
                            );

                            if (this.direction.lengthSq() < 1e-12) {
                                triangle.getNormal(this.direction);

                                this.midpoint
                                    .addVectors(
                                        this.localSegment.start,
                                        this.localSegment.end
                                    )
                                    .multiplyScalar(0.5);

                                if (
                                    this.direction.dot(
                                        this.midpoint.sub(this.trianglePoint)
                                    ) < 0
                                ) {
                                    this.direction.negate();
                                }
                            } else {
                                this.direction.normalize();
                            }

                            this.normalMatrix.getNormalMatrix(object.matrixWorld);

                            this.worldNormal
                                .copy(this.direction)
                                .applyMatrix3(this.normalMatrix)
                                .normalize();

                            if (this.worldNormal.y >= this.groundCos) {
                                this.grounded = true;
                            }

                            if (this.worldNormal.y <= -this.groundCos) {
                                this.ceiling = true;
                            }

                            const depth = localRadius - distance;
                            if (depth <= 0) return;

                            this.localSegment.start.addScaledVector(
                                this.direction,
                                depth
                            );

                            this.localSegment.end.addScaledVector(
                                this.direction,
                                depth
                            );
                        }
                    });

                    segment.copy(this.localSegment).applyMatrix4(object.matrixWorld);
                }
            });
        }

        return this.correction.subVectors(
            segment.start,
            this.initialPosition
        );
    }

    dispose() {
        for (const geometry of this.ownedTrees) {
            if (geometry.boundsTree) {
                geometry.disposeBoundsTree();
                geometry.boundsTree = null;
            }
        }

        this.ownedTrees.length = 0;
        this.meshes.length = 0;
        this.meshSet.clear();

        this.bvh = null;
        this.root = null;
    }
}
