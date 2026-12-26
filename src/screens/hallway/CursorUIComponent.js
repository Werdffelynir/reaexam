import {ReaComponent} from "rea/ReaComponent.js";
//
// const HTML = `
// div
//   div.cursorBox
//     div.cursorDot
// `;
//
// const CSS = `
// * { cursor: none !important; }
// #CursorUIComponent {
//   position: fixed;
//   inset: 0;
//   z-index: 9999;
//   pointer-events: none;
//   user-select: none;
// }
// .cursorBox {
//   position: absolute;
//   top: 0;
//   left: 0;
//   will-change: transform;
// }
// .cursorDot {
//   width: 8px;
//   height: 8px;
//   background: var(--cc1);
//   transform: translate(-50%, -50%);
// }
// #CursorUIComponent.interact .cursorDot {
//   width: 16px;
//   height: 16px;
//   background: transparent;
//   border: 2px solid var(--cc1);
// }
// `;
//
// export class CursorUIComponent extends ReaComponent {
//     constructor(props) {
//         super({
//             id: "CursorUIComponent",
//             template: HTML,
//             css: CSS,
//             state: { mode: "default" },
//         });
//
//         this.rea = props.rea;
//         this.interactionManager = props.interactionManager;
//
//         this.create();
//         this.rea.uis.register(this.id, this.root);
//         this.rea.uis.show(this.id);
//
//         this._cursorBox = this.root.querySelector(".cursorBox");
//
//         window.addEventListener("pointermove", (e) => {
//             this._cursorBox.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
//
//             if (!this.interactionManager) return;
//
//             // Якщо мишка над меню чи діалогом — відводимо промінь вбік, щоб не чіпати 3D-світ
//             if (e.target !== props.canvas) {
//                 this.interactionManager.screenCenter.set(-999, -999);
//             } else {
//                 this.interactionManager.screenCenter.x = (e.clientX / window.innerWidth) * 2 - 1;
//                 this.interactionManager.screenCenter.y = -(e.clientY / window.innerHeight) * 2 + 1;
//             }
//         }, { passive: true });
//
//         props.canvas?.addEventListener("click", (e) => {
//             // Клікаємо по 3D-об'єкту ТІЛЬКИ якщо клік був прямо по грі, а не по діалогу
//             if (e.target !== props.canvas) return;
//             this.interactionManager?.interact();
//         });
//     }
//
//     setMode(mode) {
//         if (this.state.mode === mode) return;
//         this.root.classList.remove(this.state.mode);
//         this.state.set("mode", mode);
//         if (mode !== "default") this.root.classList.add(mode);
//     }
// }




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
            state: { mode: "default" },
        });

        this.rea = props.rea;
        this.interactionManager = props.interactionManager;

        this.create();
        this.rea.uis.register(this.id, this.root);
        this.rea.uis.show(this.id);

        this._cursorBox = this.root.querySelector(".cursorBox");

        window.addEventListener("pointermove", (e) => {
            this._cursorBox.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;

            if (this.interactionManager) {
                this.interactionManager.screenCenter.x = (e.clientX / window.innerWidth) * 2 - 1;
                this.interactionManager.screenCenter.y = -(e.clientY / window.innerHeight) * 2 + 1;
            }
        }, { passive: true });

        props.canvas?.addEventListener("click", () => {
            this.interactionManager?.interact();
        });
    }

    setMode(mode) {
        if (this.state.mode === mode) return;
        this.root.classList.remove(this.state.mode);
        this.state.set("mode", mode);
        if (mode !== "default") this.root.classList.add(mode);
    }
}

//
//
//
// export class CursorUIComponent00 extends ReaComponent {
//     constructor(props) {
//         super({
//             id: "CursorUIComponent",
//             template: HTML,
//             css: CSS,
//             state: {
//                 mode: "default",
//             },
//         });
//
//         this.rea = props.rea;
//         this.eventBus = this.rea.eventBus;
//
//         this.create();
//         this.rea.uis.register(this.id, this.root);
//         this.rea.uis.show(this.id);
//
//         this._cursorBox = this.root.querySelector(".cursorBox");
//         this._bindEvents();
//     }
//
//     _bindEvents() {
//         this._onPointerMove = (e) => {
//             if (this._cursorBox) {
//                 this._cursorBox.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
//             }
//         };
//
//         this._onCursorChange = ({ mode = "default" }) => {
//             this.setMode(mode);
//         };
//
//         window.addEventListener("pointermove", this._onPointerMove, { passive: true });
//         this.eventBus?.subscribe("cursor:change", this._onCursorChange);
//     }
//
//     setMode(mode) {
//         if (this.state.mode === mode) return;
//         this.root.classList.remove(this.state.mode);
//         this.state.set("mode", mode);
//         if (mode !== "default") {
//             this.root.classList.add(mode);
//         }
//     }
//
//     destroy() {
//         window.removeEventListener("pointermove", this._onPointerMove);
//         this.eventBus?.unsubscribe?.("cursor:change", this._onCursorChange);
//     }
// }


/*
* • CSS `* { cursor: none !important; }`: completely hides the system cursor across all page elements and the UI.
• `translate3d`: moves `.cursorBox` directly via the DOM—without triggering `this.state.set` for every pixel of mouse movement—to avoid overloading the template engine's reactivity system.
• `eventBus` (`cursor:change`): within `InteractionManager`, when hovering over an interactive object, call `eventBus.publish("cursor:change", { mode: "interact" })`; when the ray loses contact with the object, call it with `{ mode: "default" }`.
* */