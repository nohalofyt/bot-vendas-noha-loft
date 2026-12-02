const { ButtonStyle } = require("discord.js")

const EMOJIS = Object.freeze({
    success: "<:nl_check:1577490729633190059>",
    error: "<:nl_warning:1577490783886639104>",
    back: "<:nl_return:1577490771529965578>",
    home: "<:nl_home:1577490741482225816>",
    shop: "<:nl_shopping_bags:1577490777326751754>",
    ticket: "<:nl_ticket:1577490781734834206>",
    settings: "<:nl_settings:1577490773946142740>",
    money: "<:nl_money_bag:1577490756891836526>",
    chart: "<:nl_bar_chart:1577490726684598414>",
    edit: "<:nl_pencil:1577490762189373512>",
    publish: "<:nl_megaphone:1577490751217074310>",
    delete: "<:nl_trash:1577490779629424760>",
    lock: "<:nl_lock:1577490749954728117>",
    user: "<:nl_user:1577490784746475700>",
})

function emoji(database, key, fallback) {
    const value = database?.get?.(key)
    return typeof value === "string" && value.trim() ? value : (fallback || EMOJIS.settings)
}

function aplicarEmoji(component, value, fallback) {
    try {
        component.setEmoji(value || fallback || EMOJIS.settings)
    } catch {
        component.setEmoji(fallback || EMOJIS.settings)
    }
    return component
}

function estiloValido(style) {
    return Object.values(ButtonStyle).includes(style) ? style : ButtonStyle.Secondary
}

module.exports = {
    EMOJIS,
    emoji,
    aplicarEmoji,
    estiloValido,
}