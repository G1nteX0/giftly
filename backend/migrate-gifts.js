
const { Pool } = require("pg");
const path = require("path");
require("dotenv").config({
    path: path.resolve(__dirname, "../.env.local")
});
require("dotenv").config({
    path: path.resolve(__dirname, ".env")
});
const localPool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

const neonPool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function migrateGifts() {
    console.log("Начинаю перенос...");
    console.log("Проверяю локальную базу...");

    try {
        const result = await localPool.query(
            "SELECT * FROM gifts ORDER BY id"
        );

        console.log("Найдено подарков:", result.rows.length);

        for (const gift of result.rows) {
            await neonPool.query(
                `INSERT INTO gifts
                (id, name, price, currency, category, emoji, color,
                 description, tagline, created_at)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
                [
                    gift.id,
                    gift.name,
                    gift.price,
                    gift.currency,
                    gift.category,
                    gift.emoji,
                    gift.color,
                    gift.description,
                    gift.tagline,
                    gift.created_at
                ]
            );
        }

        console.log("Перенос завершён!");
    } catch (error) {
        console.error("Ошибка:", error.message);
    } finally {
        await localPool.end();
        await neonPool.end();
    }
}

migrateGifts();