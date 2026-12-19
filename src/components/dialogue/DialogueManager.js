
export class DialogueManager {

    constructor() {
        this.dialogues = Object.create(null)
        this.currentLines = []
        this.currentIndex = 0
        this.variables = Object.create(null)
        this.choices = null
        this.active = false
        this.onLineUpdate = null
        this.onChoicesUpdate = null
        this.onDialogueEnd = null
    }

    parse(rawText) {
        if (typeof rawText !== "string")
            throw new TypeError("rawText must be a string")

        const dialogues = Object.create(null)
        let title = null

        for (const [index, raw] of rawText.split(/\r?\n/).entries()) {
            const line = raw.trim()
            const fail = message => {
                throw new SyntaxError(`Line ${index + 1}: ${message}`)
            }

            if (!line || line.startsWith("#"))
                continue

            if (line.startsWith("~")) {
                title = line.slice(1).trim()

                if (!title)
                    fail("Missing dialogue title")

                if (Object.hasOwn(dialogues, title))
                    fail(`Duplicate dialogue "${title}"`)

                dialogues[title] = []
                continue
            }

            if (title === null)
                fail("Content outside a dialogue")

            const entries = dialogues[title]
            const last = entries.at(-1)

            if (line.startsWith("-")) {
                const text = line.slice(1).trim()

                if (!text)
                    fail("Empty choice")

                entries.push({ type: "choice", text, target: null })
                continue
            }

            if (line.startsWith("=>")) {
                const target = line.slice(2).trim()

                if (!target)
                    fail("Missing transition target")

                if (last?.type === "choice") {
                    if (last.target !== null)
                        fail("Choice already has a target")

                    last.target = target
                } else {
                    entries.push({ type: "goto", target })
                }

                continue
            }

            if (line.startsWith("set ")) {
                const assignment = line.slice(4)
                const separator = assignment.indexOf("=")

                if (separator === -1)
                    fail("Expected '=' in set command")

                const name = assignment.slice(0, separator).trim()
                const value = assignment.slice(separator + 1).trim()

                if (!/^\w+$/.test(name) || !value)
                    fail("Invalid set command")

                entries.push({ type: "set", name, value })
                continue
            }

            const separator = line.indexOf(":")

            if (separator === -1)
                fail("Unknown instruction")

            const character = line.slice(0, separator).trim()
            const text = line.slice(separator + 1).trim()

            if (!character || !text)
                fail("Invalid dialogue line")

            entries.push({ type: "line", character, text })
        }

        for (const [name, entries] of Object.entries(dialogues)) {
            for (const entry of entries) {
                const targets = entry.type === "choice" || entry.type === "goto"
                    ? [entry.target]
                    : []

                for (const target of targets) {
                    if (!target)
                        throw new SyntaxError(`Dialogue "${name}" has a choice without a target`)

                    if (target !== "END" && !Object.hasOwn(dialogues, target))
                        throw new SyntaxError(`Dialogue "${name}" references missing target "${target}"`)
                }
            }
        }

        this.finish()
        this.dialogues = dialogues
        return this.dialogues
    }

    showDialogueBalloon(dialogueId, onLineCallback, onEndCallback, onChoicesCallback) {
        if (!Object.hasOwn(this.dialogues, dialogueId)) {
            console.error(`Dialogue "${dialogueId}" not found`)
            return
        }

        this.finish()
        this.active = true
        this.onLineUpdate = onLineCallback
        this.onDialogueEnd = onEndCallback
        this.onChoicesUpdate = onChoicesCallback
        this.loadDialogue(dialogueId)
        this.nextLine()
    }

    nextLine() {
        if (!this.active || this.choices)
            return

        let steps = 0

        while (this.active && this.currentIndex < this.currentLines.length) {
            if (++steps > 1000) {
                console.error("Dialogue instruction limit exceeded")
                this.finish()
                return
            }

            const entry = this.currentLines[this.currentIndex++]

            if (entry.type === "line") {
                this.onLineUpdate?.({
                    character: entry.character,
                    text: this.interpolate(entry.text)
                })
                return
            }

            if (entry.type === "set") {
                this.set(entry.name, this.resolve(entry.value))
                continue
            }

            if (entry.type === "goto") {
                if (entry.target === "END") {
                    this.finish()
                    return
                }

                this.loadDialogue(entry.target)
                continue
            }

            if (entry.type === "choice") {
                const choices = []

                let current = entry

                while (current?.type === "choice") {
                    choices.push({
                        text: this.interpolate(current.text),
                        target: current.target
                    })

                    current = this.currentLines[this.currentIndex]

                    if (current?.type === "choice")
                        this.currentIndex++
                }

                this.choices = choices
                this.onChoicesUpdate?.(choices)
                return
            }
        }

        if (this.active)
            this.finish()
    }

    loadDialogue(dialogueId) {
        if (!Object.hasOwn(this.dialogues, dialogueId)) {
            console.error(`Dialogue "${dialogueId}" not found`)
            this.finish()
            return false
        }

        this.currentLines = this.dialogues[dialogueId]
        this.currentIndex = 0
        return true
    }

    choose(index) {
        if (!this.active || !this.choices)
            return

        // const choice = this.choices[index]
        const choice = this.choices.find((obj, i) => obj.target === index || i === Number(index))


        if (!choice)
            return

        this.choices = null
        this.onChoicesUpdate?.([])

        if (this.active)
            this.goto(choice.target)
    }

    goto(dialogueId) {
        if (!this.active)
            return

        if (dialogueId === "END") {
            this.finish()
            return
        }

        if (this.loadDialogue(dialogueId))
            this.nextLine()
    }

    finish() {
        if (!this.active) {
            this.currentLines = []
            this.currentIndex = 0
            this.choices = null
            return
        }

        this.active = false
        this.currentLines = []
        this.currentIndex = 0
        this.choices = null

        const onChoicesUpdate = this.onChoicesUpdate
        const onDialogueEnd = this.onDialogueEnd

        this.onLineUpdate = null
        this.onChoicesUpdate = null
        this.onDialogueEnd = null

        onChoicesUpdate?.([])
        onDialogueEnd?.()
    }

    set(name, value) {
        this.variables[name] = value
    }

    get(name, fallback = null) {
        return this.variables[name] ?? fallback
    }

    resolve(value) {
        const normalized = value.trim()

        if (normalized === "true")
            return true

        if (normalized === "false")
            return false

        if (normalized === "null")
            return null

        if (normalized.startsWith("$"))
            return this.get(normalized.slice(1))

        if (normalized.startsWith('"') && normalized.endsWith('"'))
            return normalized.slice(1, -1)

        if (normalized !== "" && Number.isFinite(Number(normalized)))
            return Number(normalized)

        return normalized
    }

    interpolate(text) {
        return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) =>
            String(this.get(name, ""))
        )
    }
}
