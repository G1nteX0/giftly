
const pool = require("./db");

const gifts = [
    {
        name: "Birthday Cake",
        price: 12,
        category: "popular",
        emoji: "🎂",
        color: "#ff8cba",
        description: "Подарок на день рождения",
        tagline: "Make a wish"
    },
    {
        name: "Plush Pepe",
        price: 25,
        category: "rare",
        emoji: "🐸",
        color: "#75c96b",
        description: "Коллекционный плюшевый подарок",
        tagline: "Rare collectible"
    },
    {
        name: "Heart Locket",
        price: 18,
        category: "limited",
        emoji: "💝",
        color: "#ff5b83",
        description: "Особенный подарок",
        tagline: "Made with love"
    },
    {
        name: "Stellar",
        price: 9,
        category: "special",
        emoji: "⭐",
        color: "#a78bfa",
        description: "Звёздный подарок",
        tagline: "Shine bright"
    }
];

async function seedGifts() {
    try {
        for (const gift of gifts) {
            await pool.query(
                `INSERT INTO gifts (
                    name,
                    price,
                    category,
                    emoji,
                    color,
                    description,
                    tagline
                )
                SELECT
                    $1::varchar(100),
                    $2::numeric,
                    $3::varchar(30),
                    $4::varchar(20),
                    $5::varchar(30),
                    $6::text,
                    $7::varchar(150)
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM gifts
                    WHERE name = $1::varchar(100)
                )`,
                [
                    gift.name,
                    gift.price,
                    gift.category,
                    gift.emoji,
                    gift.color,
                    gift.description,
                    gift.tagline
                ]
            );
        }

        console.log("Подарки успешно добавлены!");

        const result = await pool.query(
            "SELECT id, name, price, category FROM gifts ORDER BY id"
        );

        console.table(result.rows);

    } catch (error) {
        console.error("Ошибка:", error.message);
    } finally {
        await pool.end();
    }
}

seedGifts();
