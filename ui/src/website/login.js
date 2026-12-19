document.addEventListener('DOMContentLoaded', function () {
    initTheme();

    // Already logged in — go straight to the staff area
    if (getToken()) {
        window.location.href = '/protected.html';
        return;
    }

    document.getElementById('login-btn').addEventListener('click', handleLogin);
    document.getElementById('login-password').addEventListener('keydown', function (e) {
        if (e.key === 'Enter') handleLogin();
    });
});

async function handleLogin() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    const button = document.getElementById('login-btn');

    errorEl.style.display = 'none';
    button.disabled = true;

    const { ok, status, body } = await api('/login', { method: 'POST', body: { username, password } });
    button.disabled = false;

    if (ok && body.token) {
        setToken(body.token);
        window.location.href = '/protected.html';
        return;
    }

    errorEl.textContent = status === 401
        ? 'Invalid username or password'
        : `Login failed — ${body.message}`;
    errorEl.style.display = 'block';
}
