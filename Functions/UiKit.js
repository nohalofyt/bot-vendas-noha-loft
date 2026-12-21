const { ButtonStyle } = require("discord.js")

const EMOJIS = Object.freeze({
    success: "<:nl_check:1583987655501152431>",
    error: "<:nl_warning:1583988134457122918>",
    back: "<:nl_return:1583988016580399175>",
    home: "<:nl_home:1583987768906743900>",
    shop: "<:nl_shopping_bags:1583988058045423697>",
    ticket: "<:nl_ticket:1583988089859080313>",
    settings: "<:nl_settings:1583988049824583703>",
    money: "<:nl_money_bag:1583987865510084618>",
    chart: "<:nl_bar_chart:1583987631149293762>",
    edit: "<:nl_pencil:1583987940655370270>",
    publish: "<:nl_megaphone:1583987841510416464>",
    delete: "<:nl_trash:1583988107059925049>",
    lock: "<:nl_lock:1583987832886657024>",
    user: "<:nl_user:1583988115230687383>",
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