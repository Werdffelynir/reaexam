import {ReaScreen} from "rea/ReaScreen.js";
import {Ut} from "rea/tools/Ut.js";
import {loadScene, loadTexture} from "rea/web3d/Ut3D.js";

import * as THREE from "three";
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js';
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";
import {HDRLoader} from "three/addons/loaders/HDRLoader.js";

import {createCameraControl, addLights, createRenderBundle} from "src/utils/basic.js";
import {REA_EVENTS} from "rea/Rea.js";
import * as BuildUtil from "../../utils/UtGeometry.js";
import {createGeometry} from "../../utils/UtGeometry.js";
import {EventMouseType} from "rea/managers/MouseManager.js";


const CSS = `
@layer page {
    @scope(#ShapesScreen) {
        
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


export class ShapesScreen extends ReaScreen {
    title = "Shapes"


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
                on_back: (event, target) => {
                    this.rea.screens.change("IndexScreen")
                },
            },
        });

    }


    destroy() {
        console.log(this.id, ":destroy")
    }


    render() {
        document.title = this.title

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
        const {renderer, scene, camera} = createRenderBundle()

        this.control = createCameraControl(renderer, scene, camera)
        this.renderer = renderer;
        this.camera = camera;
        this.scene = scene;

        camera.position.set(0,20,30)
        camera.lookAt(0,0,0)

        this.lights = addLights (scene)
        this.lights.helpersOff()

        this.rendererRender = () => {
            renderer.render(scene, camera);
        }

        this.elements.canvases.textContent = ''
        this.elements.canvases.appendChild(this.renderer.domElement);
    }



    createObjects () {
        const scene = this.scene;

        this.tunnel()
        // scene.add(createBox({size: 2}))
        // scene.add(createBox({size: 2, position: new THREE.Vector3(5, 1, 0), color: 0xff0000}))
    }



    pointsPath = {
        p: [0,0,0,-8,6,-8,8,-6,6,-4,3,-4],
        curve: [0,0,0,-9,1,-10,7,-10,8,-9,12,-10,15,-9,15,-6,14,-4,12,-3,9,-3],
        cubic: [0,-2,0,-8,-10,-8,-10,-13,-4,-13,-4,-19,10,-19,10,-9,5,-9,5,-14,2,-14],
        cubic2: [0,0,0,-5,-5,-5,-5,-10,-2,-10,-2,-8,2,-8,2,-11,5,-11,5,-9,4,-9,4,-6,2,-6,2,-3],
        cubic3: [-5,-5,-3,-5,-3,-10,-8,-10,-8,-14,8,-14,8,-10,3,-10,3,-5,5,-5,5,-3,10,-3,10,-8,14,-8,14,3,5,3,5,5,-5,5,-5,3,-10,3,-10,-3,-5,-3],
        omega: [0,0,0,-5,-5,-5,-5,-10,5,-10,5,-5,2,-5,2,0]  ,
        wave: [0,-2,0,-8,-10,-8,-10,-13,-4,-13,-4,-19,10,-19,10,-9,5,-9,5,-14,2,-14],
        a: [0,0,0,-5,5,-5,5,-10, 0,-10],
        b: [0,0,0,-5,-5,-5,-5,-8,-2,-8,-2,-12,4,-12],
        c: [0,0,0,-5,-5,-5,-5,-8,-2,-8,-2,-12,9,-12,9,-9,2,-9,2,-7,6,-7,6,0],
        d: [0,0,0,-10,5,-10,5,-5,10,-5,10,-15,-5,-15,-5,-5],
        round: [
            0,0,-3,-1,-5,-3,-6,-6,-6,-9,-5,-12,-3,-14,0,-15,3,-15,6,-14,8,-12,9,-9,9,-6,8,-3,6,-1,3,0,
            0,0,-3,-1,-5,-3,-6,-6,-6,-9,-5,-12,-3,-14,0,-15,3,-15,6,-14,8,-12,9,-9,9,-6,8,-3,6,-1,3,0,
            0,0,-3,-1,-5,-3,-6,-6,-6,-9,-5,-12,-3,-14,0,-15,3,-15,6,-14,8,-12,9,-9,9,-6,8,-3,6,-1,3,0,
        ],
    }
    tunnel() {
        const {renderer, scene, camera} = this
        const loadMan = new THREE.LoadingManager();
        const loader = new THREE.TextureLoader(loadMan);
        const texture = loader.load( 'src/assets/images/retro/BRICK_4A.PNG' );
        // const textureNormal = loader.load( 'src/resources/textures/floorBoard_S_Normal.jpg' );
        loadMan.onLoad = () => {
            renderer.render(scene, camera);
        }

        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        texture.repeat = new THREE.Vector2(1, 1)
        // texture.needsUpdate = true

        const mat = new THREE.MeshStandardMaterial( {
            // color: '#7d8b14',
            side: THREE.DoubleSide,
            map: texture,
            // normalMap: textureNormal,
            // emissive: 0xffffff,
            // emissiveIntensity: 0.015,
            // wireframe: true,
            // flatShading: true
        } );
        this.standardMat = mat
        const basicMat = new THREE.MeshBasicMaterial( {
            color: '#3379a1',
            side: THREE.DoubleSide,
            wireframe: false,
        } );
        this.basicMat = basicMat

        let posX = -30
        let posY = 0
        ;[
            this.addFigure1(),
            this.addFigure2(),
            this.addFigure3(),
            this.addFigure4(),
            this.extrudePath(),
            this.addFigure5(),
        ].forEach((mesh, i) => {
            mesh.scale.set(0.4, 0.4, 0.4)
            mesh.position.set((posX += 10), 0, posY)

            if (posX > 0) {
                posX = -30
                posY += 10
            }

            scene.add(mesh)
        })
    }

    addFigure5 () {
        const tunnelGeo = BuildUtil.catacombs(this.pointsPath.round, 2, 3)

        // const wallShape = new THREE.Shape();
        // wallShape.moveTo(-10, 0);
        // wallShape.lineTo(10, 0);
        // wallShape.lineTo(10, 8);
        // wallShape.lineTo(-10, 8);
        // wallShape.closePath();
        // const flatGeo = new THREE.ShapeGeometry(wallShape);

        const standardMat = this.standardMat
        // const aGeom = new createGeometry({points: this.pointsPath.c})
        // console.log("aGeom", aGeom)
        // aGeom.translate(0,5,-5)


// Використання:
        const road = createRoad({
            points: [
                new THREE.Vector3(-20, 0.05, -10),
                new THREE.Vector3(0,   0.05,  10),
                new THREE.Vector3(20,  0.05, -10)
            ],
            texture: this.standardMat.map
        });



        // const tunnelMesh = new THREE.Mesh(aGeom, this.standardMat);
        // scene.add(tunnelMesh);
        return road
    }

    addFigure1 () {

        const pathDoor = new THREE.Shape();
        pathDoor.moveTo( 4, 0 );
        pathDoor.lineTo( 4, 4 );
        pathDoor.quadraticCurveTo( 5, 5, 6, 4 );
        pathDoor.lineTo( 6, 0 );

        const figure1Geo = BuildUtil.createGeometry({
            points: [
                0, 0,
                0, 10,
                10, 10,
                10, 0,
                0, 0,
            ],
            holes: [
                pathDoor,
            ]
        })

        // figure1Geo.scale(0.5, 0.5, 0.5)
        // figure1Geo.translate(-5, 0, -5)

        const figure1 = new THREE.Mesh( figure1Geo, this.standardMat  ) ;

        // this.scene.add( figure1 );

        return figure1
    }

    addFigure2 () {

        const figure2Geo = BuildUtil.createGeometry({
            points: [
                0, 0,
                0, 10,
                10, 10,
                10, 0,
                0, 0,
            ],
            holes: [
                [
                    1, 1,
                    1, 4.5,
                    4.5, 4.5,
                    4.5, 1,
                    1, 1,
                ],
                [
                    6, 2,
                    6, 4,
                    8, 4,
                    8, 2,
                    6, 2,
                ],
                [
                    2, 6,
                    2, 8,
                    4, 8,
                    4, 6,
                    2, 6,
                ],
                [
                    6, 6,
                    6, 8,
                    8, 8,
                    8, 6,
                    6, 6,
                ],
            ],
            extrude: {
                depth: 3,
                bevelEnabled: true,
                bevelThickness: -1.5,
                bevelSize: 1.5,
                bevelOffset: -1.5,
                bevelSegments: 10,
            }
        })

        figure2Geo.rotateX(-Math.PI / 2)

        const figure2 = new THREE.Mesh( figure2Geo, this.standardMat ) ;
        // this.scene.add( figure2 );

        return figure2
    }


    addFigure3 () {

        //
        const basis = new THREE.Shape();
        basis.moveTo( 0, 0 );
        // basis.lineTo( 0, 10);
        // basis.lineTo( 10, 10);
        // basis.lineTo( 10, 0);
        // basis.lineTo( 0, 0);

        // hole
        const pathPip = new THREE.Shape();
        pathPip.absellipse( 7, 7,  2, 3)
        // pathPip.moveTo( 10, 3 );
        // pathPip.lineTo( 6, 3 );
        // pathPip.lineTo( 6, 6 );
        // pathPip.lineTo( 10, 6 );
        // pathPip.lineTo( 10, 3 );
        pathPip.closePath()


        // extrudePath
        // LineCurve3 CatmullRomCurve3 QuadraticBezierCurve3 CubicBezierCurve3
        const path = new THREE.CatmullRomCurve3([
            new THREE.Vector3( 0, 0, 0),
            new THREE.Vector3( 0, 0, 20),
            new THREE.Vector3( -10, 0, 40),
        ])

        const patWallOffset = new THREE.Shape();
        patWallOffset.setFromPoints([
            new THREE.Vector2(1, 1),
            new THREE.Vector2(1, 9),
            new THREE.Vector2(9, 9),
            new THREE.Vector2(9, 1),
            new THREE.Vector2(1, 1),
        ])

        const pathDoorOutter = new THREE.Shape();
        pathDoorOutter.setFromPoints([
            new THREE.Vector2(3, 0),
            new THREE.Vector2(3, 7),
            new THREE.Vector2(7, 7),
            new THREE.Vector2(7, 0),
            new THREE.Vector2(3, 0),
        ])


        const figureGeo = BuildUtil.createGeometry({
            points: basis,
            holes: [
                patWallOffset,
                // pathDoorOutter,
                pathPip,
            ],
            extrude: {
                depth: 40,
                steps: 20,
                extrudePath: path,
            }
        })

        figureGeo.scale(0.5, 0.5, 0.5)
        figureGeo.computeBoundingBox()
        figureGeo.translate(0, figureGeo.boundingBox.max.x, -20)
        console.log(figureGeo)
        const figure = new THREE.Mesh( figureGeo, this.standardMat  ) ;

        // this.scene.add( figure );

        return figure
    }



    addFigure4 () {

        const pathWall = new THREE.Shape();
        pathWall.moveTo( 0, 0 );
        pathWall.lineTo( 0, 20);
        pathWall.lineTo( 20, 20);
        pathWall.lineTo( 20, 0);
        pathWall.lineTo( 0, 0);

        const pathInside = new THREE.Shape();
        const waypoints = [1,0,1,4,5,4,5,6,3,6,3,9,2,9,2,15,8,15,8,9,5,9,5,8,11,8,11,9,9,9,9,13,16,13,16,9,14,9,14,8,17,8,17,11,19,11,19,7,16,7,16,5,18,5,18,1,11,1,11,3,3,3,3,0,1,0];

        pathInside.setFromPoints( BuildUtil.createPointPath(waypoints, 2) )

        const figureGeo = BuildUtil.createGeometry({
            points: pathWall,
            holes: [
                pathInside,
            ],
            extrude: {
                depth: 2,
            }
        })

        figureGeo.rotateX(-Math.PI / 2)

        const figure = new THREE.Mesh( figureGeo, this.standardMat  ) ;

        // this.scene.add( figure );

        return figure
    }


    extrudePath () {
        const shape = new THREE.Shape()
        shape.moveTo(-1, -1)
        shape.lineTo( 1, -1)
        shape.lineTo( 1,  1)
        shape.lineTo(-1,  1)
        shape.closePath()

        const enterPath = new THREE.Path()
        enterPath.moveTo(-0.95, -0.95)
        enterPath.lineTo( 0.95, -0.95)
        enterPath.lineTo( 0.95,  0.95)
        enterPath.lineTo(-0.95,  0.95)
        enterPath.closePath()

        shape.holes.push(enterPath)

        const path = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(2, 0, -5),
            new THREE.Vector3(0, 0, -10),
            new THREE.Vector3(2, 0, -15),
            new THREE.Vector3(0, 0, -20),
        ])

        const geometry = new THREE.ExtrudeGeometry(shape, {
            extrudePath: path,
            steps: 50,
            bevelEnabled: false
        })

        const figure = new THREE.Mesh(
            geometry,
            new THREE.MeshStandardMaterial({ wireframe: true })
        )
        // this.scene.add(figure)

        return figure
    }

}




function createPlane( {step = 1, color = 0xff00ff, fragments = 1} = {} ){
    let geo = new THREE.PlaneGeometry(step, step, fragments, fragments)
    let mat = new THREE.MeshBasicMaterial({color: color});
    let mesh = new THREE.Mesh(geo, mat);
    return mesh;
}

// createBox( {size: 2, position: new THREE.Vector3(5, 0, 0), color: 0xff0000} )
function createBox( {size = 1, position = new THREE.Vector3(), color = 0xffffff} = {}){
    let geo = new THREE.BoxGeometry(size, size, size)
    let mat =  new THREE.MeshBasicMaterial({color: color});
    mat.color.set(color);
    mat.color.setHex(color, THREE.SRGBColorSpace)
    mat.needsUpdate = true;

    let mesh = new THREE.Mesh(geo, mat);
    mesh.position.add(position)
    // mesh.material.color.set(0xff0000);
    return mesh;
}

function createRoad({points, texture, color, width = 6, segments = 48} = {}) {
    const curve = new THREE.CatmullRomCurve3(points);
    const vertexCount = (segments + 1) * 2;

    const positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const p = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const right = new THREE.Vector3().crossVectors(up, tangent).normalize();

        const idx = i * 2;

        // Ліва вершина
        positions[idx * 3 + 0] = p.x - right.x * (width / 2);
        positions[idx * 3 + 1] = p.y - right.y * (width / 2);
        positions[idx * 3 + 2] = p.z - right.z * (width / 2);

        // Права вершина
        positions[(idx + 1) * 3 + 0] = p.x + right.x * (width / 2);
        positions[(idx + 1) * 3 + 1] = p.y + right.y * (width / 2);
        positions[(idx + 1) * 3 + 2] = p.z + right.z * (width / 2);

        // UV-координати
        uvs[idx * 2 + 0] = 0;
        uvs[idx * 2 + 1] = t * 10;

        uvs[(idx + 1) * 2 + 0] = 1;
        uvs[(idx + 1) * 2 + 1] = t * 10;

        if (i < segments) {
            const a = idx, b = idx + 1, c = idx + 2, d = idx + 3;
            // indices.push(a, b, c, b, d, c);

            // Було: indices.push(a, b, c, b, d, c); -> дивилось вниз (-Y)
            // Стало:
            indices.push(a, c, b, b, c, d); // -> дивиться вгору (+Y)!
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    if (texture) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
    }

    const mat = new THREE.MeshStandardMaterial({
        map: texture || null,
        color: color ?? 0xffffff,
        roughness: 0.85
    });

    return new THREE.Mesh(geo, mat);
}
