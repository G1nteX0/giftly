// Разрешённые поля подарка
const allowedFields = [
    "name",
    "price",
    "currency",
    "category",
    "emoji",
    "color",
    "description",
    "tagline",
    "image_url"
];

function formatGift(row) {
    return {
        ...row,
        price: Number(row.price)
    };
}

function validateGift(data) {
    const validCategories = [
        "special",
        "rare",
        "limited",
        "popular"
    ];

    return Boolean(
        data &&
        typeof data.name === "string" &&
        data.name.trim() &&
        data.name.trim().length <= 100 &&
        typeof data.price === "number" &&
        Number.isFinite(data.price) &&
        data.price > 0 &&
        typeof data.category === "string" &&
        validCategories.includes(data.category)
    );
}

function cleanGift(data) {
    const gift = {};

    allowedFields.forEach((field) => {
        if (data[field] !== undefined) {
            gift[field] = data[field];
        }
    });

    return gift;
}

module.exports = { formatGift, validateGift, cleanGift };
