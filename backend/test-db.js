const pool = require("./db");

async function testConnection() {
    try {
        const result = await pool.query("SELECT NOW()");

        console.log("GIFTLY подключился к PostgreSQL!");
        console.log("Время базы данных:", result.rows[0].now);
    } catch (error) {
        console.error("Ошибка подключения:", error.message);
    } finally {
        await pool.end();
    }
}

testConnection();