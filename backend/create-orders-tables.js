
const pool = require("./db");

async function createOrdersTables() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id),
                total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
                currency VARCHAR(10) NOT NULL DEFAULT 'TON',
                status VARCHAR(30) NOT NULL DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS order_items (
                id SERIAL PRIMARY KEY,
                order_id INTEGER NOT NULL
                    REFERENCES orders(id) ON DELETE CASCADE,
                gift_id INTEGER REFERENCES gifts(id) ON DELETE SET NULL,
                gift_name VARCHAR(100) NOT NULL,
                quantity INTEGER NOT NULL CHECK (quantity > 0),
                price NUMERIC(12, 2) NOT NULL CHECK (price > 0),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log("Таблицы orders и order_items успешно созданы!");
    } catch (error) {
        console.error("Ошибка создания таблиц:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

createOrdersTables();
