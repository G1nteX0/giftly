require("dotenv").config();
console.log("DB_HOST:", process.env.DB_HOST);
console.log("DB_NAME:", process.env.DB_NAME);
console.log("DB_USER:", process.env.DB_USER);
console.log("DB_PASSWORD загружен:", Boolean(process.env.DB_PASSWORD));
const pg = require("pg");

console.log("Pool:", typeof pg.Pool);
console.log("Пароль загружен:", typeof process.env.DB_PASSWORD);
console.log("Пароль существует:", Boolean(process.env.DB_PASSWORD));
const pool = new pg.Pool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || "giftly",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD
});

console.log("Объект:", pool.constructor.name);
console.log("query:", typeof pool.query);
console.log("end:", typeof pool.end);

module.exports = pool;