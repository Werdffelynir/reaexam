import {Reactive} from "rea/Reactive.js";
import {REACORE_EVENTS} from "../../ReaCore.js";



export class PlayerStats {
    constructor(eventBus = null) {
        this.eventBus = eventBus;

        this.hp = 100;
        this.maxHp = 100;
        this.stamina = 100;
        this.maxStamina = 100;
        this.staminaRegen = 15;
        this.sprintDrain = 25;
        this.stress = 0;
        this.maxStress = 100;
        this.stressDecay = 2;
        this.isDead = false;
    }

    update(dt, { isSprinting = false, isInSafeZone = false } = {}) {
        if (this.isDead) return;

        let changed = false;


        // Change stamina
        const prevStamina = this.stamina;
        if (isSprinting && this.stamina > 0) {
            this.stamina = Math.max(0, this.stamina - this.sprintDrain * dt);
        } else if (!isSprinting && this.stamina < this.maxStamina) {
            this.stamina = Math.min(this.maxStamina, this.stamina + this.staminaRegen * dt);
        }
        if (Math.abs(this.stamina - prevStamina) > 0.01) changed = true;

        // Change stress
        if (isInSafeZone && this.stress > 0) {
            const prevStress = this.stress;
            this.stress = Math.max(0, this.stress - this.stressDecay * dt);
            if (Math.abs(this.stress - prevStress) > 0.01) changed = true;
        }

        if (changed) this._emitChange();
    }

    // Change hp
    takeDamage(amount) {
        if (this.isDead || amount <= 0) return;
        this.hp = Math.max(0, this.hp - amount);
        if (this.hp === 0) {
            this.isDead = true;
            this.eventBus?.publish(REACORE_EVENTS.PlayerStats.died);
        }
        this._emitChange();
    }

    // Change hp
    heal(amount) {
        if (this.isDead || amount <= 0) return;
        this.hp = Math.min(this.maxHp, this.hp + amount);
        this._emitChange();
    }

    // Change stress
    addStress(amount) {
        if (this.isDead || amount <= 0) return;
        this.stress = Math.min(this.maxStress, this.stress + amount);
        this._emitChange();
    }

    // Change stress
    reduceStress(amount) {
        if (this.isDead || amount <= 0) return;
        this.stress = Math.max(0, this.stress - amount);
        this._emitChange();
    }

    get isPanicking() {
        return this.stress >= 80;
    }

    canSprint() {
        return !this.isDead && this.stamina > 5;
    }

    exportData() {
        return {
            hp: this.hp,
            stamina: this.stamina,
            stress: this.stress
        };
    }

    importData(data) {
        if (!data) return;
        this.hp = Math.min(this.maxHp, Math.max(0, data.hp ?? this.maxHp));
        this.stamina = Math.min(this.maxStamina, Math.max(0, data.stamina ?? this.maxStamina));
        this.stress = Math.min(this.maxStress, Math.max(0, data.stress ?? 0));
        this.isDead = this.hp === 0;
        this._emitChange();
    }

    forceUpdateStats() {
        this._emitChange()
    }

    _emitChange() {
        this.eventBus?.publish(REACORE_EVENTS.PlayerStats.statsChanged, {
            hp: this.hp,
            maxHp: this.maxHp,
            stamina: this.stamina,
            maxStamina: this.maxStamina,
            stress: this.stress,
            maxStress: this.maxStress,
            isPanicking: this.isPanicking,
            isDead: this.isDead
        });
    }
}



// class CharacterStatistic {
//     constructor(eventBus = null) {
//         this.eventBus = eventBus;
//         this.state = new Reactive({
//             hp: 100,
//             maxHp: 100,
//             stamina: 100,
//             maxStamina: 100,
//             staminaRegen: 15,
//             sprintDrain: 25,
//             stress: 0,
//             maxStress: 100,
//             stressDecay: 2,
//             isDead: false,
//         })
//     }
//
//     set hp (v) {this.state.set("hp", v);}
//     set stamina (v) {this.state.set("stamina", v);}
//     set stress (v) {this.state.set("stress", v);}
//     set isDead (v) {this.state.set("isDead", v);}
//
//     get hp () {return this.state.get("hp")}
//     get stamina () {return this.state.get("stamina")}
//     get stress () {return this.state.get("stress")}
//     get isDead () {return this.state.get("isDead")}
// }
//
