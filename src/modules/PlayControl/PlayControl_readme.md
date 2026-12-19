# uses


```js
const control = new FirstPersonPlayControl(
    player,
    camera,
    renderer,
    eventBus,
    {
        moveSpeed: 1,
        runSpeed: 3,
        turnSpeed: 0.85,
        enabledMouse: true,
        pointerLock: false,
    }
);

// Main loop

function update(dt) {
    control.update(dt);
}
```





```js
const player = gltf.scene;

const mixer = new THREE.AnimationMixer(player);
const actions = {};

for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
}

const animation = new SPAnimation(
    mixer,
    actions,
    eventBus
);

const control = new SPFirstPersonControl(
    player,
    camera,
    renderer,
    eventBus,
    {
        moveSpeed: 1,
        runSpeed: 3,
        pointerLock: true,
    }
);




eventBus.subscribe('control:idle', () => {
    animation.play('idle');
    sound.stop('footsteps');
    sound.stop('running');
});

eventBus.subscribe('control:walk', () => {
    animation.play('walk', 0.9);
    sound.playLoop('footsteps');
});
```




```
const player = gltf.scene;
const camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);

scene.add(player);

const mixer = new THREE.AnimationMixer(player);

const actions = {};

for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
}

const control = new FirstPersonPlayControl(
    player,
    camera,
    renderer,
    eventBus,
    {
        moveSpeed: 1,
        runSpeed: 3,
        enabledMouse: true,
        pointerLock: true,
    }
);

const animation = new PlayControlPAnimation(
    mixer,
    actions,
    eventBus
);

const sound = new SPSound(
    audio,
    eventBus
);




eventBus.publish('control:run', { player, dt });
eventBus.publish('control:idle', { player, dt });

eventBus.publish('control:walk', {
    player,
    speed: 1,
    direction: 'forward',
});

eventBus.publish('control:run', {
    player,
    speed: 3,
});

eventBus.publish('control:idle', {
    player,
});




eventBus.subscribe('control:idle', () => {
    animation.play('idle');
    sound.stop('footsteps');
    sound.stop('running');
});

eventBus.subscribe('control:walk', () => {
    animation.play('walk', 0.9);
    sound.playLoop('footsteps');
});

eventBus.subscribe('control:run', () => {
    animation.play('run');
    sound.playLoop('running');
});

eventBus.subscribe('control:walk-back', () => {
    animation.play('walk', -0.45);
});



eventBus.subscribe('control:jump', () => {
    sound.play('jump');
});

eventBus.subscribe('control:land', () => {
    sound.play('land');
});
```
