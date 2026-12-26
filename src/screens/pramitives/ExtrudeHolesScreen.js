import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";
import { GUI } from 'lil-gui';

import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import {applyBoxUV} from "../terraform/QuadTerrain/geometryUtils.js";
import {EventMouseType} from "rea/managers/MouseManager.js";



const CSS = `
@layer page {
    @scope(#ExtrudeHolesScreen) {
        
    }
}
`;

const HTML = `
div
  div.topmenu.table.absolute
    span.button[style=width: 100px;][@on_back]: back
    h3[style=padding:10px;]: {{state.title}}
  div[-id=canvases]
`;

export class ExtrudeHolesScreen extends ReaScreen {
    title = "Extrude Holes"


    async install() {
        this.eventBus.subscribe("IndexScreen:Created", () => {
            const indexScreen = this.rea.screens.get("IndexScreen")
            indexScreen.addButton(this.title, (change) => {

                change(this.id)
            })
        })
    }


    // {event, detail, pressed}
    eventKeyboard(event, detail, pressed) {
        if (!pressed) return;
        if (event.code === "Space") this.loop.toggle()
        if (event.code === "KeyC") console.log(this)

    }


    // Use this.mouseInput, {event, detail}
    eventMouse(event, detail) {
        if (event.type === EventMouseType.Mousemove) return;
    }


    async setup() {
        this.children = new Map()

        super.create({
            template: HTML,
            css: CSS,
            state: {
                title: this.title,
                structure: "Structure_D",
                on_back: (event, target) => {
                    this.rea.screens.change("IndexScreen")
                },
            },
        });

    }


    destroy() {
        console.log(this.id, ":destroy")

        this.renderer?.dispose()
        this.camera?.dispose()
        this.scene?.dispose()
    }


    render() {
        document.title = this.title

        this.gui = new GUI();

        this.createRender()
        this.createObjects()

        this.rendererRender()
    }

    _tweens = new Map()
    update(delta) {
        if (this._tweens.size > 0) {
            this._tweens.forEach(tween => tween.update(delta))
        }

        if (this.renderer && this.scene && this.camera) {

            if (this?.control && this.control?.enabled) {
                this.control.update(delta)
            }

            this.rendererRender()
        }
    }


    createRender () {
        if (this.renderer) {
            this.renderer.dispose()
        }
        const {renderer, scene, camera} = createRenderBundle({grid: false})

        this.control = createCameraControl(renderer, scene, camera)
        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }


    createObjects () {

        const camera = this.camera
        const scene = this.scene
        const renderer = this.renderer

        this.lights = addLights(scene, {
            helpers: false,
            hemi: true,
            direct: false,
        })

        camera.position.set(0,20,40)

        this.gui.add( this.state, 'structure', [
            'Structure_B',
            'Structure_C',
            'Structure_D',
            'Structure_E',
            'Structure_F',
        ] ).onChange( value => {
            this.refreshShape(value)
        })

        this.refreshShape (this.state.structure )
    }


    refreshShape (key) {
            this.state.structure = key
            const structureOld = this.scene.getObjectByName("Structure")

            if (structureOld)
                structureOld.removeFromParent()

            let shape;
            switch(key) {
                case 'Structure_B': shape = this.structure_B(); break;
                case 'Structure_C': shape = this.structure_C(); break;
                case 'Structure_D': shape = this.structure_D(); break;
                case 'Structure_E': shape = this.structure_E(); break;
                case 'Structure_F': shape = this.structure_F(); break;
            }
            shape.name = "Structure"

            this.scene.add(shape)
            this.update()
    }



    createCurvePath (curvePath, pointsArr, x = 0, y = 0, scale = 1) {

        let points = [...pointsArr].map((n, i) => {
            const scale = 4
            const offsetX = -6
            const offsetY = 6
            return i % 2 === 0 ? n * scale + offsetX : n * scale + offsetY
        })

        let result = []

        let sp = points.splice(0, 2)

        curvePath.moveTo(sp[0], sp[1]);

        for (var i = points.length; i > 0; i -= 2) {

            sp = points.splice(0, 2)

            curvePath.lineTo( sp[0], sp[1] );
        }
    }

    structure_B () {

        const length = 12, width = 8;
        const shape = new THREE.Shape();

        shape.moveTo( 4,0 );
        shape.lineTo( -10,0 );
        shape.lineTo( -10,-10 );
        shape.lineTo( 0,-10 );
        shape.lineTo( 0,-5 );
        shape.lineTo( 4,-5 );
        shape.lineTo( 4,0 );

        const hole = new THREE.Path();
        hole.moveTo(4,-1);
        hole.lineTo(-9,-1);
        hole.lineTo(-9,-9);
        hole.lineTo(-1,-9);
        hole.lineTo(-1,-4);
        hole.lineTo(4,-4);
        shape.holes.push(hole)

        // const hole2 = new THREE.Path();
        // hole2.moveTo(-8,-8);
        // hole2.lineTo(-4,-8);
        // hole2.lineTo(-4,-4);
        // hole2.lineTo(-8,-4);
        // hole2.lineTo(-8,-8);
        // shape.holes.push(hole2)


        const options = {
            curveSegments: 12,      // Number of points on the curves.
            steps: 1,               // Number of points used for subdividing segments along the depth of the extruded spline.
            depth: 5,               // Depth to extrude the shape.
            bevelEnabled: false,    // Whether to beveling to the shape or not.
            bevelThickness: 0.2,    // How deep into the original shape the bevel goes.
            bevelSize: 0.1,         // Distance from the shape outline that the bevel extends.
            bevelOffset: 0,         // Distance from the shape outline that the bevel starts.
            bevelSegments: 4,       // Number of bevel layers.
            extrudePath: null,      // Curve. A 3D spline path along which the shape should be extruded. Bevels not supported for path extrusion.
        }
        const geometry = new THREE.ExtrudeGeometry( shape, options );
        geometry.rotateX( -(Math.PI / 2) )
        geometry.rotateY( Math.PI )

        const material = new THREE.MeshStandardMaterial( { color: 0x008800 } );
        material.side = THREE.DoubleSide
        // material.wireframe = true

        const mesh = new THREE.Mesh( geometry, material ) ;
        mesh.position.set(0, 0, 0)


        return mesh;
    }


    structure_C () {

        const shape = new THREE.Shape();
        const egesPoints = [-11,0,-11,-7,-15,-7,-15,-14,4,-14,4,-3,1,-3,1,0,-11, 0];
        this.createCurvePath(shape, egesPoints)


        const holePoints = [-10,0,-10,-10,-11,-10,-11,-8,-14,-8,-14,-13,-6,-13,-6,-8,-5,-8,-5,-13,3,-13,3,-4,-5,-4,-5,-6,-6,-6,-6,-3,0,-3,0,-1,-6,-1,-6,0]
        const hole = new THREE.Path();
        this.createCurvePath(hole, holePoints)
        shape.holes.push(hole)


        const options = {
            curveSegments: 12,      // Number of points on the curves.
            steps: 1,               // Number of points used for subdividing segments along the depth of the extruded spline.
            depth: 5,               // Depth to extrude the shape.
            bevelEnabled: false,    // Whether to beveling to the shape or not.
            bevelThickness: 0.2,    // How deep into the original shape the bevel goes.
            bevelSize: 0.1,         // Distance from the shape outline that the bevel extends.
            bevelOffset: 0,         // Distance from the shape outline that the bevel starts.
            bevelSegments: 4,       // Number of bevel layers.
            extrudePath: null,      // Curve. A 3D spline path along which the shape should be extruded. Bevels not supported for path extrusion.
        }

        const geometry = new THREE.ExtrudeGeometry( shape, options );
        geometry.rotateX( -(Math.PI / 2) )
        geometry.rotateY( Math.PI )

        const material = new THREE.MeshStandardMaterial( { color: 0x008800 } );
        material.side = THREE.DoubleSide
        // material.wireframe = true

        const mesh = new THREE.Mesh( geometry, material ) ;
        mesh.position.set(0, 0, 0)


        return mesh;
    }


    structure_D () {
        const tunnel = [-1,1,-1,-2,-7,-2,-7,-7,-3,-7,-3,-8,3,-8,3,-6,7,-6,7,-4,1,-4,1,-6,-1,-6,-1,-5,-5,-5,-5,-4,-1,-4,1,-2,1,1,-1,1];

        const shape = new THREE.Shape()
        const hole = new THREE.Path()

        this.createCurvePath(hole, tunnel)

        shape.holes.push(hole)

        const settings = {
            steps: 1,
            depth: 5,
            bevelEnabled: false,
            // extrudePath: curve // Використовуємо наш 3D шлях
        };
        let geometry = new THREE.ExtrudeGeometry( shape, settings );

        // geometry = applyBoxUV( geometry, 2);
        // geometry.computeVertexNormals();

        geometry.rotateX( -Math.PI * 1.5 )
        geometry.translate(0,5, -10)

        const texture = new THREE.TextureLoader().load('/src/assets/images/retro/BRICK_2B.PNG');
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(0.5, 0.5);
        texture.colorSpace = THREE.SRGBColorSpace;

        const material = new THREE.MeshStandardMaterial( {
            color: 0xffffff,
            wireframe: false,
            map: texture
        } );
        material.side = THREE.DoubleSide

        const mesh = new THREE.Mesh( geometry, material ) ;

        return mesh;
    }

    // mesh.position.set(0, 5, 0)
    // mesh.rotation.x =  -Math.PI * 1.5

    structure_E () {
        // 1. Створюємо основну форму стіни (прямокутник 10х5)
        const wallShape = new THREE.Shape();
        wallShape.moveTo(0, 0);
        wallShape.lineTo(10, 0);
        wallShape.lineTo(10, 5);
        wallShape.lineTo(0, 5);
        wallShape.closePath();

        // 2. Створюємо шлях для дверного отвору з аркою
        const doorPath = new THREE.Path();

        const doorWidth = 2;
        const doorHeightRect = 2; // висота прямої частини дверей
        const doorX = 4; // позиція дверей по горизонталі
        const doorRadius = doorWidth / 2; // радіус арки

        // Малюємо контур дверей (за годинниковою стрілкою для отвору)
        doorPath.moveTo(doorX, 0);
        doorPath.lineTo(doorX, doorHeightRect); // лівий косяк

        // Додаємо арку зверху
        // .absarc(x, y, radius, startAngle, endAngle, clockwise)
        doorPath.absarc(
            doorX + doorRadius,
            doorHeightRect,
            doorRadius,
            Math.PI, 0,
            true // малюємо верхню дугу
        );

        doorPath.lineTo(doorX + doorWidth, 0); // правий косяк
        doorPath.lineTo(doorX, 0); // закриваємо поріг

        // Додаємо отвір до стіни
        wallShape.holes.push(doorPath);

        // 3. Налаштування екструзії
        const extrudeSettings = {
            depth: 0.5,           // товщина стіни
            bevelEnabled: false,
            curveSegments: 12     // плавність арки
        };

        const geometry = new THREE.ExtrudeGeometry(wallShape, extrudeSettings);
        const material = new THREE.MeshStandardMaterial({ color: 0x808080 });
        const wallMesh = new THREE.Mesh(geometry, material);

        wallMesh.position.x = -5

        return wallMesh


    }


    structure_F ( scale = 1 ) {

        const mainShape = new THREE.Shape();

        mainShape.moveTo(-10, 0);
        mainShape.lineTo(10, 0);
        mainShape.lineTo(10, 10);
        mainShape.lineTo(-10, 10);
        mainShape.lineTo(-10, 0);

        const hole1 = new THREE.Path();
        hole1.arc( 2, 2, 0.8)

        const hole2 = new THREE.Path();
        hole2.arc( 6, 6, 0.5)

        const hole3 = new THREE.Path();
        hole3.arc( 2, 8, 0.25)

        const hole4 = new THREE.Path();
        hole4.ellipse( -2, 2, 0.5, 1.5)

        const hole5 = new THREE.Path();
        hole5.absellipse( -4, 2, 0.5, 1.5)

        mainShape.holes.push(hole1);
        mainShape.holes.push(hole2);
        mainShape.holes.push(hole3);
        mainShape.holes.push(hole4);
        mainShape.holes.push(hole5);



        const holeLine = new THREE.Path();
        holeLine.moveTo(7,0);
        const poinsSource = [5,4,3,5,4,7,1,10,5,7,4,5,6,4,9,0]
        const poins = []
        for (var i = 0; i < poinsSource.length; i += 2) {
            poins.push(new THREE.Vector2(poinsSource[i], poinsSource[i+1]) )
        }
        holeLine.splineThru(poins);
        holeLine.closePath()
        mainShape.holes.push(holeLine);

        const holeBez = new THREE.Path();
        holeBez.moveTo(1, 5);
        holeBez.bezierCurveTo( -1, 8, -2, 5, -8, 5 )
        holeBez.closePath()
        mainShape.holes.push(holeBez);

        const holeQuad = new THREE.Path();
        holeQuad.moveTo(1, 7);
        holeQuad.quadraticCurveTo( -1, 11, -8, 7 )
        holeQuad.closePath()
        mainShape.holes.push(holeQuad);



        // Create the geometry

        const geometry = new THREE.ExtrudeGeometry(mainShape, {
          depth: 4,
          bevelEnabled: false
        })
        // const geometry = new THREE.ShapeGeometry(mainShape);

        const material = new THREE.MeshStandardMaterial({
            color: 0x008800,
            side: THREE.DoubleSide,
            // wireframe: true
        });
        const mesh = new THREE.Mesh(geometry, material);

        mesh.scale.set(scale, scale, scale)
        // mesh.rotateX( -(Math.PI/2) )

        return mesh
    }

}



