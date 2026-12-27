const pg = require("pg");

console.log("Путь к pg:", require.resolve("pg"));
console.log("Содержимое pg:", pg);
console.log("Тип Pool:", typeof pg.Pool);
console.log("Версия pg:", require("pg/package.json").version);