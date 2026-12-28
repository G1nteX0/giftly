
const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");

const authForm = document.getElementById("authForm");
const usernameGroup = document.getElementById("usernameGroup");

const authHeading = document.querySelector(".auth-heading h1");
const authDescription = document.querySelector(".auth-heading p");
const authButton = document.querySelector(".auth-submit");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");

let currentMode = "login";
// Адрес API
const API_URL = location.hostname === "localhost"
    ? "http://localhost:3000/api"
    : "/api";
// Переключение режима авторизации
function setAuthMode(mode) {
    currentMode = mode;

    const isRegister = mode === "register";

    loginTab.classList.toggle("active", !isRegister);
    registerTab.classList.toggle("active", isRegister);

    usernameGroup.hidden = !isRegister;

    usernameInput.required = isRegister;

    authHeading.textContent = isRegister
        ? "Создайте аккаунт"
        : "С возвращением!";

    authDescription.textContent = isRegister
        ? "Присоединяйтесь к миру GIFTLY."
        : "Войдите в свой аккаунт, чтобы продолжить.";

    authButton.textContent = isRegister
        ? "Создать аккаунт"
        : "Войти в аккаунт";

    passwordInput.autocomplete = isRegister
        ? "new-password"
        : "current-password";
}

// Обработчики переключения
loginTab.addEventListener("click", () => {
    setAuthMode("login");
});

registerTab.addEventListener("click", () => {
    setAuthMode("register");
});
// Отправка формы
authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = passwordInput.value;
    const username = usernameInput.value.trim();

    const endpoint = currentMode === "register"
        ? "/auth/register"
        : "/auth/login";

    const data = currentMode === "register"
        ? { username, email, password }
        : { email, password };

    authButton.disabled = true;
    authButton.textContent = "Подождите...";

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Произошла ошибка.");
        }

        alert(result.message);

        window.location.href = "index.html";

    } catch (error) {
        alert(error.message);
    } finally {
        authButton.disabled = false;
        authButton.textContent = currentMode === "register"
            ? "Создать аккаунт"
            : "Войти в аккаунт";
    }
});