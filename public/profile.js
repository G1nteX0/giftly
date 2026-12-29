
const API_URL = location.hostname === "localhost"
    ? "http://localhost:3000/api"
    : "/api";

async function loadProfile() {
    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            credentials: "include"
        });

        if (!response.ok) {
            window.location.href = "auth.html";
            return;
        }

        const data = await response.json();

        document.getElementById("profileUsername").textContent =
            data.user.username;

        document.getElementById("profileEmail").textContent =
            data.user.email;

    } catch (error) {
        console.error("Ошибка загрузки профиля:", error);
    }
}

loadProfile();

const logoutButton = document.getElementById("logoutButton");

logoutButton.addEventListener("click", async () => {
    try {
        const response = await fetch(`${API_URL}/auth/logout`, {
            method: "POST",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Не удалось выйти.");
        }

        window.location.href = "index.html";

    } catch (error) {
        console.error("Ошибка выхода:", error);
        alert(error.message);
    }
});
