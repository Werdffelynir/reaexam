import {ReaScreen} from "rea/ReaScreen.js";
import {UIButton} from "../components/ui_elements/UIButton.js";




export class IndexScreen extends ReaScreen {
    title = "Index"

    async setup() {

        this.create({
            template: `
div.menupage.center
  div.menubg
    div.menuwin
      h3.menutitle: Main Menu
      div.menulist[data-id=buttons]
            `,
            css: `
.menupage{}
.menubg{padding-top:10%;}
.menuwin{display:block;width:300px;}
.menutitle{}
.menulist{}
`,
        });

        this.elements.buttons.appendChild(UIButton("Game", async (e) => {
            await this.change("GameScreen")
        }))

        this.eventBus.publish("IndexScreen:Created", this);
    }

    destroy(){
        console.log(this.id, ":destroy")
    }

    render() {
        console.log(this.id, ":render")
        document.title = this.title
    }

    addButton(title, callback) {
        this.elements.buttons.appendChild(UIButton(title, async (e) => {
            await callback(this.rea.screens.change.bind(this.rea.screens))
        }))
    }

}

