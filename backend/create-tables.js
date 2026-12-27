
const pool = require("./db");

async function createTables() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS gifts (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                price NUMERIC(12, 2) NOT NULL CHECK (price > 0),
                currency VARCHAR(10) DEFAULT 'TON',
                category VARCHAR(30) NOT NULL,
                emoji VARCHAR(20),
                color VARCHAR(30),
                description TEXT,
                tagline VARCHAR(150),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log("Таблица gifts успешно создана!");
    } catch (error) {
        console.error("Ошибка создания таблицы:", error.message);
    } finally {
        await pool.end();
    }
}

createTables();
