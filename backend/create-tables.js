const pool = require("./db");

async function createTables() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(50) NOT NULL,
                email VARCHAR(254) NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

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
                image_url TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            ALTER TABLE gifts ADD COLUMN IF NOT EXISTS image_url TEXT;
        `);

        console.log("Таблицы users и gifts готовы.");
    } catch (error) {
        console.error("Ошибка создания таблиц:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

createTables();