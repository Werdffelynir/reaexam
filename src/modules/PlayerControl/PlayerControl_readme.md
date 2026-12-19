

```js
initWorld(models) {
    const { renderer, camera, scene } = this;

    scene.add(models.blockd.scene);
    models.blockd.scene.updateMatrixWorld(true);

    const mergedGeometry = new StaticGeometryGenerator(models.blockd.scene).generate();
    const bvh = mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);

    // Ініціалізація контролера
    this.playerController = new PlayerController({
        camera,
        input: this.rea.keyInput.keys,
        eventBus: this.eventBus, // твій EventBus
        bvh,
        config: {
            walkSpeed: 3.5,
            runSpeed: 7.5,
            crouchSpeed: 1.75,
            standHeight: 1.8,
            crouchHeight: 1.15
        }
    });

    this.playerController.root.position.set(0, 2, 0);
    scene.add(this.playerController.root);

    // Коли буде 3D-модель персонажа:
    // this.playerController.attachModel(models.hero.scene, models.hero.animations);

    // У циклі рендеру:
    // this.playerController.update(dt);

    // В обробнику миші:
    // this.playerController.onMouseMove(dx, dy);
}

```