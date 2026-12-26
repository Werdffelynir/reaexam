import {ReaComponent} from "rea/ReaComponent.js";
import {Rea, REA_EVENTS} from "rea/Rea.js";
import {KEYS} from "rea/managers/KeyboardManager.js";
import {Ut} from "rea/tools/Ut.js";

import {SlotUI} from "src/core/managers/Inventory/SlotUI.js";
import {ItemDatabase} from "../Items/ItemDatabase.js";
import {Doom} from "rea/tools/Doom.js";
import {REACORE_EVENTS} from "../../ReaCore.js";




const HTML = `
div.absolute.top.select-off.events-off[style=z-index:666;]
  div.center.hotbar
    div.table.tablefixed.events-on[id=hotbarSlots]
  div.center.statuses
    div.lineWrap
      div.lineStat.hp[-id=hp]
    div.lineWrap
      div.lineStat.stamina[-id=stamina]
    div.lineWrap
      div.lineStat.stress[-id=stress]
  div
    div.button.events-on.bagButton[onclick=@bagOpen]: BAG
  div[-id=bag]
    div.center.backpack: 
      div.flex.events-on[id=backpackSlots]
    div.center.equipments: 
      div.events-on[id=equipmentsSlots]
        div.slot[-id=head]
        div.slot[-id=body]
        div.slot[-id=legs]
        div.slot[-id=feet]
`
const CSS = `
@layer InventoryUI {
  .lineWrap{
    width: 250px;
  }
  .hp, .stamina, .stress{
    height: 6px;
    color: var(--cc0);
    border-radius: 3px;
    border: 1px solid var(--cc16);
  }
  .hp{
    background-color: var(--cr6);
    width: 70%;
  }
  .stamina{
    background-color: var(--cb8);
    width: 50%;
  }
  .stress{
    background-color: var(--cg8);
    width: 30%;
  }
  .flex{
    display: flex;
    flex-wrap: wrap;
  }
  .hotbar, .statuses, .backpack{
    width: 100vw;
  }
  .hotbar > div{
    width: 250px;
  }
  .backpack > div{
    width: 250px;
    background-color: var(--cc10);
  }
  .equipments {
      position: absolute;
      top: 70px;
      left: calc(50% + 150px);
  }
  .equipments > div{
    width: 250px;
  }
  .equipments .slot{
    width: 50px;
    height: 50px;
    background-image: url(/src/assets/icons/square.svg);
    position: relative;
  }
  .bagButton{
    width: 50px;
    position: absolute;
    top: 0;
    left: calc(50% + 150px);
  }
}
            `

export class InventoryUI extends ReaComponent {


    /**
     *
     * @param stats {PlayerStats}
     * @param equipment {Equipment}
     * @param inventory {Inventory}
     */
    create({stats, equipment, inventory}) {
        console.log(this.id, ":setup/create")

        this.stats = stats;
        this.equipment = equipment;
        this.inventory = inventory;

        super.create({
            template: HTML,
            css: CSS,
            state: {
                isBagOpened: true,
                bagOpen: () => {
                    this.toggleBag()
                },
            },
        });

        if (!(this.props instanceof Rea)) {
            throw new Error(`LoadingComponent constructor parameter is not type of Rea`);
        }

        /** @type {Rea|ReaCore} */
        this.rea = this.props

        this.bindEvents()
        this.fillSlots()

        this.hideBag()

        return this;
    }

    get isActive() {
        return this.getState(`isBagOpened`)
    }

    hideBag() {
        Doom.hide(this.elements.bag);
        this.setState("isBagOpened", false);
        // this.rea.eventBus.publish(REACORE_EVENTS.UIInventory.closed);
        this.rea.eventBus.publish(REACORE_EVENTS.UI.closed, {id: "inventory", action: "closed"});
    }

    openBag() {
        Doom.show(this.elements.bag);
        this.setState("isBagOpened", true);
        // this.rea.eventBus.publish(REACORE_EVENTS.UIInventory.opened);
        this.rea.eventBus.publish(REACORE_EVENTS.UI.opened, {id: "inventory", action: "opened"});
    }

    toggleBag() {
        if (this.getState("isBagOpened")) this.hideBag()
        else this.openBag()
    }

    fillSlots() {
        const inventory = this.inventory
        const equipment = this.equipment

        this.elements.hotbarSlots.textContent = ""
        this.elements.backpackSlots.textContent = ""
        this.elements.head.textContent = ""
        this.elements.body.textContent = ""
        this.elements.legs.textContent = ""
        this.elements.feet.textContent = ""

        for (let i = 0; i < inventory.hotbarSize; i++) {
            if (inventory.slots[i]) {
                this.addSlot("hotbar", inventory.slots[i])
            } else {
                this.addSlot("hotbar", {})
            }
        }

        for (let i = inventory.hotbarSize; i < inventory.totalSlots; i++) {
            if (inventory.slots[i]) {
                this.addSlot("backpack", inventory.slots[i])
            } else {
                this.addSlot("backpack", {})
            }
        }

        for (const [slotType, itemId] of Object.entries(equipment.slots)) {
            if(itemId) {
                this.addSlot("equipments", {type: slotType, id: itemId})
            }
        }
    }

    tryUse(id) {
        const item = ItemDatabase.get(id)
        item?.onUse({eventBus: this.rea.eventBus})
    }

    bindEvents() {

        const keyMap = this.rea.config.keymap

        this.rea.keyInput.onJustPress("KeyI", () => {
            this.toggleBag()
        })

        this.rea.keyInput.onJustPress(keyMap.dig1, () => {
            if (this.inventory.slots[0] && this.inventory.slots[0].id) this.tryUse(this.inventory.slots[0].id)
        })
        this.rea.keyInput.onJustPress(keyMap.dig2, () => {
            if (this.inventory.slots[1] && this.inventory.slots[1].id) this.tryUse(this.inventory.slots[1].id)
        })
        this.rea.keyInput.onJustPress(keyMap.dig3, () => {
            if (this.inventory.slots[2] && this.inventory.slots[2].id) this.tryUse(this.inventory.slots[2].id)
        })
        this.rea.keyInput.onJustPress(keyMap.dig4, () => {
            if (this.inventory.slots[3] && this.inventory.slots[3].id) this.tryUse(this.inventory.slots[3].id)
        })
        this.rea.keyInput.onJustPress(keyMap.dig5, () => {
            if (this.inventory.slots[4] && this.inventory.slots[4].id) this.tryUse(this.inventory.slots[4].id)
        })


        // 'player:statsChanged'
        this.rea.eventBus.subscribe(REACORE_EVENTS.PlayerStats.statsChanged, (data) => {
            console.log("REACORE_EVENTS.PlayerStats.statsChanged")
            this.elements.hp.style.width = `${data.hp}%`
            this.elements.stamina.style.width = `${data.stamina}%`
            this.elements.stress.style.width = `${data.stress}%`

            if (data.isPanicking) {
                // todo: show panic status
            } else {

            }

            if (data.isDead) {
                console.log("Show Dead Screen")
                // this.showDeadScreen()
                // setTimeout(_ => this.rea.screens.change("IndexScreen"), 5000)
            }
        })
    }


    addSlot (type, slotData) {
        const item = ItemDatabase.get(slotData.id)


        const slot = SlotUI({
            id: slotData.id ?? "",
            type: type,
            label: item?.name ?? "",
            title: item?.description ?? "",
            count: slotData?.count ?? "",
            icon: item?.icon ?? "square.svg",
            onAction: async (data) => {
                // TODO: use item if can
                // console.log(item, data)
                item?.onUse?.({eventBus: this.rea.eventBus})
            },
            onOption: async (data) => {

                console.log(item, data)

                if ( data.type === "hotbar") {
                    const inventorySlotIndex = this.inventory.slots.findIndex((v, i) => v?.id === item.id)
                    const inventoryEmptySlotIndex = this.inventory.slots.indexOf(null, this.inventory.hotbarSize)
                    if (inventoryEmptySlotIndex) {
                        // v 1
                        // this.inventory.slots[inventorySlotIndex] = null
                        // this.inventory.slots[inventoryEmptySlotIndex] = {id: item.id, count: 1}
                        // v 2
                        this.inventory.swapSlots(inventorySlotIndex, inventoryEmptySlotIndex)
                        // v 3
                        // this.inventory.moveToBackpack(inventorySlotIndex)
                        this.fillSlots()
                    }
                }

                if ( data.type === "backpack" && item?.equipSlot) {
                    const inventorySlotIndex = this.inventory.slots.findIndex((v, i) => v?.id === item.id)
                    this.equipment.equipFromInventory(this.inventory, inventorySlotIndex)
                    this.fillSlots()
                }

                if ( data.type === "backpack" && item && (item.category === 'tools' || item.category === 'consumables')) {
                    const inventorySlotIndex = this.inventory.slots.findIndex((v, i) => v?.id === item.id)
                    const inventoryHotbarEmptySlotIndex = this.inventory.slots.slice(0, this.inventory.hotbarSize).indexOf(null);
                    // v 1
                    // this.inventory.slots[inventorySlotIndex] = null
                    // this.inventory.slots[inventoryHotbarEmptySlotIndex] = {id: item.id, count: 1}
                    // v 2
                    this.inventory.swapSlots(inventorySlotIndex, inventoryHotbarEmptySlotIndex)
                    this.fillSlots()
                }

                if ( data.type === "equipments" ) {
                    this.equipment.unequipToInventory(item.equipSlot, this.inventory)
                    this.fillSlots()
                }

            }
        })

        switch (type) {
            case "hotbar": this.elements.hotbarSlots.appendChild(slot)
                break;
            case "backpack": this.elements.backpackSlots.appendChild(slot)
                break;
            case "equipments": this.addEquipmentSlot(item, slot)
                break;
        }
    }

    addEquipmentSlot (item, slot) {
        switch (item.equipSlot) {
            case "head": this.elements.head.appendChild(slot)
                break;
            case "body": this.elements.body.appendChild(slot)
                break;
            case "legs": this.elements.legs.appendChild(slot)
                break;
            case "feet": this.elements.feet.appendChild(slot)
                break;
        }
    }

    showStressScreen() {}

    showDeadScreen() {
        this.root.textContent = ""
        this.root.append(
            ReaComponent.make( {
                template: `
                div.table.fill.deadScreen.absolute.top
                  h1: DEAD END
                `,
                css: `
                .deadScreen
                  text-align: center
                  background-color: #000000c9
                h1
                  top: 40%
                  font-size: 100px
                  color: #ff0000
                `} ).root
        )
    }
}
