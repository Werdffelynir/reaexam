import * as THREE from 'three';



export class UtGraphic {


    static drawCubicEasingCurve(ctx, easingFn, {
        x = 50,
        y = 150,
        width = 600,
        height = 200,
        steps = 60,
        invertY = true // true — графік росте вгору (як у математиці), false — вниз (як у Canvas)
    } = {}) {
        const dir = invertY ? -1 : 1;

        ctx.moveTo(x, y + easingFn(0) * height * dir);

        for (let i = 1; i <= steps; i++) {
            const t = i / steps; // Точний прогрес від 0 до 1
            const curX = x + t * width;
            const curY = y + easingFn(t) * height * dir;

            ctx.lineTo(curX, curY);
        }

        ctx.stroke();
    }

    static drawSmoothEasingCurve(ctx, easingFn, {
        x = 50,
        y = 350,
        width = 600,
        height = 200,
        steps = 30,      // Завдяки Безьє навіть 30 кроків дають ідеальну гладкість
        invertY = true
    } = {}) {
        const dir = invertY ? -1 : 1;
        const points = [];

        // 1. Збираємо опорні точки
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            points.push({
                x: x + t * width,
                y: y + easingFn(t) * height * dir
            });
        }

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);

        // 2. Будуємо плавний сплайн Catmull-Rom через bezierCurveTo
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i === 0 ? i : i - 1];
            const p1 = points[i];
            const p2 = points[i + 1];
            const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

            // Контрольні точки для кубічної кривої Безьє
            const cp1x = p1.x + (p2.x - p0.x) / 6;
            const cp1y = p1.y + (p2.y - p0.y) / 6;

            const cp2x = p2.x - (p3.x - p1.x) / 6;
            const cp2y = p2.y - (p3.y - p1.y) / 6;

            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
        }

        ctx.stroke();
    }

}


//
// window.tGroup = function () {return new THREE.Group(...arguments)}
// window.tColor = function () {return new THREE.Color(...arguments)}
// window.tMesh = function () {return new THREE.Mesh(...arguments)}
// window.tIMesh = function () {return new THREE.InstancedMesh(...arguments)}
// window.tObject3D = function () {return new THREE.Object3D(...arguments)}
//
// window.tBufAttr = function () {return new THREE.BufferAttribute(...arguments)}
// window.tBufGeom = function () {return new THREE.BufferGeometry(...arguments)}
// window.tGeomPlane = function () {return new THREE.PlaneGeometry(...arguments)}
// window.tGeomBox = function () {return new THREE.BoxGeometry(...arguments)}
// window.tGeomCircle = function () {return new THREE.CircleGeometry(...arguments)}
// window.tGeomCylinder = function () {return new THREE.CylinderGeometry(...arguments)}
// window.tGeomSphere = function () {return new THREE.SphereGeometry(...arguments)}
// window.tGeomCapsule = function () {return new THREE.CapsuleGeometry(...arguments)}
// window.tGeomCone = function () {return new THREE.ConeGeometry(...arguments)}
// window.tGeomRing = function () {return new THREE.RingGeometry(...arguments)}
// window.tGeomPolyhedron = function () {return new THREE.PolyhedronGeometry(...arguments)}
// window.tGeomWireframe = function () {return new THREE.WireframeGeometry(...arguments)}
// window.tGeomEdges = function () {return new THREE.EdgesGeometry(...arguments)}
// window.tGeomExtrude = function () {return new THREE.ExtrudeGeometry(...arguments)}
//
// window.tMatPoints = function () {return new THREE.PointsMaterial(...arguments)}
// window.tMatSprite = function () {return new THREE.SpriteMaterial(...arguments)}
// window.tMatShader = function () {return new THREE.ShaderMaterial(...arguments)}
// window.tMatRawShader = function () {return new THREE.RawShaderMaterial(...arguments)}
// window.tMatShadow = function () {return new THREE.ShadowMaterial(...arguments)}
//
// window.tMeshMatBasic = function () {return new THREE.MeshBasicMaterial(...arguments)}
// window.tMeshMatStandard = function () {return new THREE.MeshStandardMaterial(...arguments)}
// window.tMeshMatLambert = function () {return new THREE.MeshLambertMaterial(...arguments)}
// window.tMeshMatPhysical = function () {return new THREE.MeshPhysicalMaterial(...arguments)}
// window.tMeshMatNormal = function () {return new THREE.MeshNormalMaterial(...arguments)}
// window.tMeshMatDistance = function () {return new THREE.MeshDistanceMaterial(...arguments)}
// window.tMeshMatToon = function () {return new THREE.MeshToonMaterial(...arguments)}
// window.tMeshMatMatcap = function () {return new THREE.MeshMatcapMaterial(...arguments)}
// window.tMeshMatDepth = function () {return new THREE.MeshDepthMaterial(...arguments)}
// window.tMeshMatPhong = function () {return new THREE.MeshPhongMaterial(...arguments)}
//
// window.tLight = function () {return new THREE.LightProbe(...arguments)}
//
// window.tLightAmbient = function () {return new THREE.AmbientLight(...arguments)}
// window.tLightSpot = function () {return new THREE.SpotLight(...arguments)}
// window.tLightRectArea = function () {return new THREE.RectAreaLight(...arguments)}
// window.tLightHemisphere = function () {return new THREE.HemisphereLight(...arguments)}
// window.tLightDirectional = function () {return new THREE.DirectionalLight(...arguments)}
//
// window.tLightHelperDirectional = function () {return new THREE.DirectionalLightHelper(...arguments)}
// window.tLightHelperSpot = function () {return new THREE.SpotLightHelper(...arguments)}
// window.tLightHelperPoint = function () {return new THREE.PointLightHelper(...arguments)}
// window.tLightHelperHemisphere = function () {return new THREE.HemisphereLightHelper(...arguments)}
