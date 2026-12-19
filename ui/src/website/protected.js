const STATUSES = ['RECEIVED', 'DELIVERING', 'DELIVERED', 'CANCELED'];

let allOrders = [];

document.addEventListener('DOMContentLoaded', function () {
    initTheme();

    if (!getToken()) {
        document.getElementById('auth-required-msg').style.display = 'block';
        document.getElementById('main-content').style.display = 'block';
        document.getElementById('staff-intro').style.display = 'none';
        document.getElementById('dashboard-section').style.display = 'none';
        return;
    }

    document.getElementById('logout-btn').addEventListener('click', logout);
    document.getElementById('logout-btn').style.display = 'block';
    document.getElementById('main-content').style.display = 'block';

    document.getElementById('refresh-orders-btn').addEventListener('click', loadOrders);
    document.getElementById('status-filter').addEventListener('change', renderOrders);
    document.getElementById('orders-body').addEventListener('change', handleStatusChange);
    document.getElementById('orders-body').addEventListener('click', handleDelete);

    loadAdminBadge();
    loadProtectedData();
    loadOrders();
});

function logout() {
    clearToken();
    window.location.href = '/login.html';
}

// Returns true (and redirects) when the stored token was rejected
function handleExpiredSession(status) {
    if (status !== 401) return false;
    clearToken();
    window.location.href = '/login.html';
    return true;
}

async function loadAdminBadge() {
    const badge = document.getElementById('role-badge');
    const { ok, body } = await api('/admin', { auth: true });
    badge.textContent = ok ? '👑 Admin' : '👤 Staff';
    badge.className = `role-badge ${ok ? 'role-admin' : 'role-staff'}`;
    badge.title = body.message || '';
    badge.style.display = 'inline-block';
}

async function loadProtectedData() {
    const container = document.getElementById('protected-data');
    const { ok, status, body } = await api('/protected', { auth: true });

    if (handleExpiredSession(status)) return;
    if (!ok) {
        container.textContent = `Failed to load protected data: ${body.message}`;
        return;
    }

    const data = body.data;
    container.innerHTML = `
        <div class="protected-grid">
            <div class="protected-card">
                <div class="protected-label">Secret Recipes</div>
                <ul>
                    ${data.secretRecipes.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
                </ul>
            </div>
            <div class="protected-card">
                <div class="protected-label">Staff Discount</div>
                <div class="protected-value">${escapeHtml(data.staffDiscount)}</div>
            </div>
            <div class="protected-card">
                <div class="protected-label">VIP Code</div>
                <div class="protected-value">${escapeHtml(data.vipCode)}</div>
            </div>
            <div class="protected-card">
                <div class="protected-label">Delivery Note</div>
                <div class="protected-value">${escapeHtml(data.deliveryNote)}</div>
            </div>
        </div>`;
}

// ---------- Orders dashboard ----------

async function loadOrders() {
    const { ok, body } = await api('/orders');
    if (!ok) {
        showNotification(`Failed to load orders: ${body.message}`, 'error');
        return;
    }
    allOrders = body.data;
    renderOrders();
}

function renderOrders() {
    const filter = document.getElementById('status-filter').value;
    const orders = filter ? allOrders.filter(o => o.status === filter) : allOrders;
    const tbody = document.getElementById('orders-body');

    document.getElementById('orders-count').textContent = `${orders.length} of ${allOrders.length} orders`;

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-cart">No orders to show</td></tr>';
        return;
    }

    tbody.innerHTML = orders.map(order => `
        <tr>
            <td data-label="Order ID"><code>${escapeHtml(order.id)}</code></td>
            <td data-label="Customer">${escapeHtml(order.sender)}</td>
            <td data-label="Items">${order.contents.map(i => `${escapeHtml(i.name)} ×${i.quantity}`).join('<br>')}</td>
            <td data-label="Status">
                <select class="status-select status-${order.status.toLowerCase()}" data-order-id="${escapeHtml(order.id)}" aria-label="Status for ${escapeHtml(order.id)}">
                    ${STATUSES.map(s => `<option value="${s}" ${s === order.status ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
            </td>
            <td data-label="Actions">
                <button class="remove-item-btn" data-delete-id="${escapeHtml(order.id)}">Delete</button>
            </td>
        </tr>
    `).join('');
}

async function handleStatusChange(e) {
    const select = e.target.closest('select[data-order-id]');
    if (!select) return;

    const { ok, status, body } = await api(`/orders/${encodeURIComponent(select.dataset.orderId)}`, {
        method: 'PUT',
        body: { status: select.value },
        auth: true
    });

    if (handleExpiredSession(status)) return;
    if (!ok) {
        showNotification(`Failed to update order: ${body.message}`, 'error');
    } else {
        showNotification(`${body.data.id} is now ${body.data.status}`, 'success');
    }
    loadOrders();
}

async function handleDelete(e) {
    const btn = e.target.closest('[data-delete-id]');
    if (!btn) return;

    const id = btn.dataset.deleteId;
    if (!window.confirm(`Delete order ${id}? This cannot be undone.`)) return;

    const { ok, status, body } = await api(`/orders/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });

    if (handleExpiredSession(status)) return;
    showNotification(ok ? `Deleted ${id}` : `Failed to delete order: ${body.message}`, ok ? 'success' : 'error');
    loadOrders();
}
