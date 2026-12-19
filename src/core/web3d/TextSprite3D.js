import * as THREE from "three";


/**
 *
 * const textSprite = new TextSprite({
 *     width: 200,
 *     height: 50,
 *     font: '26px bold Play, sans, sans-serif',
 *     color: '#000000',
 *     bgColor: '#e3f946',
 *     align: 'left',
 *     offsetX: 10,
 *     offsetY: 25,
 *     text: "Dist: 0",
 * })
 * textSprite.sprite.position.set(0, 3, 0)
 *
 * scene.add(textSprite.sprite)
 *
 * textSprite.text("Replaced")
 **/
export class TextSprite3D {
    constructor({text = "TextSprite", width, height, font, color, bgColor, align, offsetX, offsetY }) {
        this._limit = 60
        this._timer = 0

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        this._text = text
        this._color = color ?? '#e3f946'
        this._bgColor = bgColor

        canvas.width = width ?? 256;
        canvas.height = height ?? 128;

        if (bgColor) {
            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height)
        }

        ctx.font = font ?? '50px Play, sans, sans-serif, Arial';
        ctx.fillStyle = this._color;
        ctx.textAlign = align ?? 'center'; // "left" || "right" || "center" || "start" || "end";
        ctx.textBaseline = 'middle'; // "top" || "hanging" || "middle" || "alphabetic" || "ideographic" || "bottom";

        this.offsetX = offsetX ?? canvas.width / 2;
        this.offsetY = offsetY ?? canvas.height / 2;

        ctx.fillText(this._text, this.offsetX, this.offsetY);

        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.colorSpace = THREE.SRGBColorSpace;

        const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true
        });

        const sprite = new THREE.Sprite(material);
        sprite.scale.set(canvas.width / canvas.height, 1, 1);

        this.ctx = ctx
        this.texture = texture
        this.material = material
        this.sprite = sprite

    }
    copy() {
        return new TextSprite3D({
            text: this._text,
            width: this.ctx.canvas.width,
            height: this.ctx.canvas.height,
            font: this.ctx.font,
            color: this._color,
            bgColor: this._bgColor,
            align: this.ctx.textAlign,
            offsetX: this.offsetX,
            offsetY: this.offsetY
        })
    }
    text(text) {
        this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height)

        if (this._bgColor) {
            this.ctx.fillStyle = this._bgColor;
            this.ctx.fillRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height)
        }

        this._text = text;
        this.ctx.fillStyle = this._color;
        this.ctx.fillText(text, this.offsetX, this.offsetY);
    }

    _update(dt = 0.16) {
        this._timer += dt
        if ( this._timer > this._limit ) {
            // ... ...
        }
    }
}