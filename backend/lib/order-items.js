function parseOrderItems(items) {
    if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
        return { error: "Корзина пуста или содержит слишком много товаров." };
    }
    const quantities = new Map();
    for (const item of items) {
        const id = Number(item?.giftId);
        const quantity = Number(item?.quantity);
        if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
            return { error: "Некорректные данные корзины." };
        }
        if (quantities.has(id)) return { error: "В корзине есть повторяющиеся подарки." };
        quantities.set(id, quantity);
    }
    return { giftIds: [...quantities.keys()], quantities };
}

module.exports = { parseOrderItems };
