// Shared helpers for all pages. The UI is served by the API server, so URLs are relative.
const API_BASE = '/api';
const TOKEN_KEY = 'auth_token';

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
}

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
}

// Calls the API and returns { ok, status, body }. Never throws on HTTP errors;
// body.message is always present on failures (including network errors).
async function api(path, { method = 'GET', body, auth = false } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token && auth) headers['Authorization'] = `Bearer ${token}`;

    try {
        const response = await fetch(`${API_BASE}${path}`, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
        let data = null;
        try {
            data = await response.json();
        } catch (e) {
            data = null;
        }
        const ok = response.ok && !!data && data.success !== false;
        if (!ok) {
            data = {
                success: false,
                ...(data || {}),
                message: (data && data.message) || (data && data.error) || `Request failed (${response.status})`
            };
        }
        return { ok, status: response.status, body: data };
    } catch (error) {
        return { ok: false, status: 0, body: { success: false, message: 'Server unreachable' } };
    }
}

// Theme toggle
function initTheme() {
    const toggle = document.getElementById('theme-toggle');
    if (localStorage.getItem('theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        if (toggle) toggle.textContent = '☀️';
    }
    if (toggle) toggle.addEventListener('click', toggleTheme);
}

function toggleTheme() {
    const toggle = document.getElementById('theme-toggle');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        toggle.textContent = '🌙';
        localStorage.setItem('theme', 'light');
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        toggle.textContent = '☀️';
        localStorage.setItem('theme', 'dark');
    }
}

// Toast notification (#notification element)
let notificationTimer = null;
function showNotification(message, type = 'success') {
    const el = document.getElementById('notification');
    if (!el) return;
    el.textContent = message;
    el.className = `notification ${type} show`;
    clearTimeout(notificationTimer);
    notificationTimer = setTimeout(() => el.classList.remove('show'), 3000);
}
