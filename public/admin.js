
const API_URL = location.hostname === "localhost"
    ? "http://localhost:3000/api"
    : "/api";

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const loginButton = document.getElementById("loginButton");
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("password");

// Показать или скрыть пароль
togglePassword.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";

    togglePassword.setAttribute(
        "aria-label",
        isPassword ? "Скрыть пароль" : "Показать пароль"
    );
});

// Проверка существующей сессии
async function checkSession() {
    try {
        const response = await fetch(`${API_URL}/admin/me`, {
            credentials: "include"
        });

        const data = await response.json();

        if (data.authenticated) {
            window.location.href = "admin-dashboard.html";
        }
    } catch (error) {
        console.error("Ошибка проверки сессии:", error);
    }
}

// Вход администратора
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    loginMessage.textContent = "";

    const username = document.getElementById("username").value.trim();
    const password = passwordInput.value;

    loginButton.disabled = true;
    loginButton.querySelector("span").textContent = "Проверка...";

    try {
        const response = await fetch(`${API_URL}/admin/login`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Ошибка входа.");
        }

        window.location.href = "admin-dashboard.html";

    } catch (error) {
        loginMessage.textContent = error.message;
    } finally {
        loginButton.disabled = false;
        loginButton.querySelector("span").textContent = "Войти в панель";
    }
});

checkSession();
