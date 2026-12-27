
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const readline = require("readline/promises");

async function main() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const username = await rl.question("Придумай логин: ");
    const password = await rl.question("Придумай пароль: ");

    rl.close();

    if (!username.trim() || password.length < 12) {
        console.log("Логин обязателен, пароль — минимум 12 символов.");
        return;
    }

    const hash = await bcrypt.hash(password, 12);
    const secret = crypto.randomBytes(32).toString("hex");

    console.log("\nДобавь эти строки в .env:\n");
    console.log(`ADMIN_USERNAME=${username.trim()}`);
    console.log(`ADMIN_PASSWORD_HASH=${hash}`);
    console.log(`SESSION_SECRET=${secret}`);
}

main().catch(console.error);
