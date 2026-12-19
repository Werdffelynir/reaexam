import {Ut} from "rea/tools/Ut.js";



export class UtAudio {


    static playClick(ms = 20, volume = 0.2) {
        Ut.delay(_ => REA.soundMaster.play("click", {volume}), ms).start()
    }

}
