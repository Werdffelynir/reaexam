const HTML = `
div
  div.cursorBox
    div.cursorDot
`;

const CSS = `
* {
  cursor: none !important;
}
#CursorUIComponent {
  position: fixed;
  z-index: 9999;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  user-select: none;
}
.cursorBox {
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
}
.cursorDot {
  width: 8px;
  height: 8px;
  background: var(--cc1);
  transform: translate(-50%, -50%);
  transition: width 0.15s, height 0.15s, border-radius 0.15s;
}
#CursorUIComponent.interact .cursorDot {
  width: 14px;
  height: 14px;
  border: 2px solid var(--cc1);
  background: transparent;
}
`;

export class CursorUIComponent extends ReaComponent {
    constructor(props) {
        super({
            id: "CursorUIComponent",
            template: HTML,
            css: CSS,
            state: {
                mode: "default",
            },
        });

        this.rea = props.rea;
        this.eventBus = props.eventBus;

        this.create();
        this.rea.uis.register(this.id, this.root);
        this.rea.uis.show(this.id);

        this._cursorBox = this.root.querySelector(".cursorBox");
        this._bindEvents();
    }

    _bindEvents() {
        this._onPointerMove = (e) => {
            if (this._cursorBox) {
                this._cursorBox.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
            }
        };

        this._onCursorChange = ({ mode = "default" }) => {
            this.setMode(mode);
        };

        window.addEventListener("pointermove", this._onPointerMove, { passive: true });
        this.eventBus?.subscribe("cursor:change", this._onCursorChange);
    }

    setMode(mode) {
        if (this.state.mode === mode) return;
        this.root.classList.remove(this.state.mode);
        this.state.set("mode", mode);
        if (mode !== "default") {
            this.root.classList.add(mode);
        }
    }

    destroy() {
        window.removeEventListener("pointermove", this._onPointerMove);
        this.eventBus?.unsubscribe?.("cursor:change", this._onCursorChange);
    }
}
