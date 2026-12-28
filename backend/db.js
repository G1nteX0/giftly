const path = require("path");
const dotenv = require("dotenv");
const pg = require("pg");

// Загружаем настройки Neon и локальной базы
dotenv.config({
    path: path.resolve(__dirname, "../.env.local")
});

dotenv.config({
    path: path.resolve(__dirname, ".env")
});

// Если DATABASE_URL есть — подключаемся к Neon.
// Иначе используем локальный PostgreSQL.
const pool = process.env.DATABASE_URL
    ? new pg.Pool({
        connectionString: process.env.DATABASE_URL,
        max: 5,
        connectionTimeoutMillis: 10000
    })
    : new pg.Pool({
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT) || 5432,
        database: process.env.DB_NAME || "giftly",
        user: process.env.DB_USER || "postgres",
        password: process.env.DB_PASSWORD
    });

module.exports = pool;