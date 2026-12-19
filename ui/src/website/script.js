// Global state
let dailyMenu = [];
let cart = {};
let currentOrder = null;
let editDraft = null; // { [itemName]: quantity } while editing the displayed order

const RECENT_KEY = 'recent_orders';
const MAX_RECENT = 5;
const FALLBACK_IMAGE = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDMwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiBmaWxsPSIjZjhmOWZhIi8+Cjx0ZXh0IHg9IjE1MCIgeT0iMTAwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSIjNjY2IiBmb250LWZhbWlseT0ic2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNCI+8J+NlSBQaXp6YSBJbWFnZTwvdGV4dD4KPC9zdmc+';

// DOM Elements
const menuContainer = document.getElementById('menu-container');
const cartItems = document.getElementById('cart-items');
const totalItems = document.getElementById('total-items');
const customerName = document.getElementById('customer-name');
const placeOrderBtn = document.getElementById('place-order-btn');
const lookupOrderBtn = document.getElementById('lookup-order-btn');
const orderIdInput = document.getElementById('order-id');
const orderDetails = document.getElementById('order-details');
const recentOrders = document.getElementById('recent-orders');

document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    setupEventListeners();
    updateCartDisplay();
    renderRecentOrders();
    loadDailyMenu();
});

function setupEventListeners() {
    placeOrderBtn.addEventListener('click', handlePlaceOrder);
    lookupOrderBtn.addEventListener('click', () => handleLookupOrder());
    customerName.addEventListener('input', updateOrderButton);
    orderIdInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') handleLookupOrder();
    });

    menuContainer.addEventListener('click', e => {
        const btn = e.target.closest('[data-delta]');
        if (btn) updateQuantity(btn.dataset.name, Number(btn.dataset.delta));
    });

    cartItems.addEventListener('click', e => {
        const btn = e.target.closest('[data-remove]');
        if (btn) removeFromCart(btn.dataset.remove);
    });

    recentOrders.addEventListener('click', e => {
        if (e.target.closest('[data-clear-recent]')) {
            localStorage.removeItem(RECENT_KEY);
            renderRecentOrders();
            return;
        }
        const chip = e.target.closest('[data-order-id]');
        if (chip) {
            orderIdInput.value = chip.dataset.orderId;
            handleLookupOrder();
        }
    });

    orderDetails.addEventListener('click', handleOrderAction);
}

// ---------- Menu ----------

async function loadDailyMenu() {
    const { ok, body } = await api('/daily-menu');
    if (!ok) {
        menuContainer.innerHTML = '<p class="empty-cart">Menu unavailable right now.</p>';
        showNotification(`Failed to load menu: ${body.message}`, 'error');
        return;
    }
    dailyMenu = body.data;
    renderMenu();
}

function renderMenu() {
    menuContainer.innerHTML = dailyMenu.map(item => `
        <div class="menu-item">
            <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" loading="lazy">
            <h3>${escapeHtml(item.name)}</h3>
            <p>${escapeHtml(item.description)}</p>
            <div class="quantity-controls">
                <div class="quantity-selector">
                    <button class="quantity-btn" data-name="${escapeHtml(item.name)}" data-delta="-1" aria-label="Remove one ${escapeHtml(item.name)}">−</button>
                    <span class="quantity-display" data-qty-for="${escapeHtml(item.name)}">${cart[item.name] || 0}</span>
                    <button class="quantity-btn" data-name="${escapeHtml(item.name)}" data-delta="1" aria-label="Add one ${escapeHtml(item.name)}">+</button>
                </div>
            </div>
        </div>
    `).join('');

    menuContainer.querySelectorAll('img').forEach(img => {
        img.addEventListener('error', () => { img.src = FALLBACK_IMAGE; }, { once: true });
    });
}

// ---------- Cart ----------

function syncMenuQuantities() {
    menuContainer.querySelectorAll('[data-qty-for]').forEach(el => {
        el.textContent = cart[el.dataset.qtyFor] || 0;
    });
}

function updateQuantity(itemName, change) {
    const next = (cart[itemName] || 0) + change;
    if (next <= 0) {
        delete cart[itemName];
    } else {
        cart[itemName] = next;
    }
    refreshCart();
}

function removeFromCart(itemName) {
    delete cart[itemName];
    refreshCart();
}

function refreshCart() {
    updateCartDisplay();
    syncMenuQuantities();
    updateOrderButton();
}

function updateCartDisplay() {
    const entries = Object.entries(cart);

    if (entries.length === 0) {
        cartItems.innerHTML = '<p class="empty-cart">Your cart is empty</p>';
        totalItems.textContent = '0';
        return;
    }

    cartItems.innerHTML = entries.map(([name, quantity]) => `
        <div class="cart-item">
            <div>
                <div class="cart-item-name">${escapeHtml(name)}</div>
                <div class="cart-item-quantity">Quantity: ${quantity}</div>
            </div>
            <button class="remove-item-btn" data-remove="${escapeHtml(name)}">Remove</button>
        </div>
    `).join('');

    totalItems.textContent = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
}

function updateOrderButton() {
    const hasItems = Object.keys(cart).length > 0;
    const hasName = customerName.value.trim().length > 0;
    placeOrderBtn.disabled = !(hasItems && hasName);
}

// ---------- Orders ----------

async function handlePlaceOrder() {
    const sender = customerName.value.trim();
    if (!sender) {
        showNotification('Please enter your name', 'error');
        return;
    }
    if (Object.keys(cart).length === 0) {
        showNotification('Please add items to your cart', 'error');
        return;
    }

    placeOrderBtn.disabled = true;
    const contents = Object.entries(cart).map(([name, quantity]) => ({ name, quantity }));
    const { ok, body } = await api('/orders', { method: 'POST', body: { sender, contents } });

    if (!ok) {
        showNotification(`Failed to place order: ${body.message}`, 'error');
        updateOrderButton();
        return;
    }

    showNotification(`Order placed! Order ID: ${body.data.id}`, 'success');
    cart = {};
    customerName.value = '';
    refreshCart();
    rememberOrder(body.data.id);
    orderIdInput.value = body.data.id;
    displayOrderDetails(body.data);
    orderDetails.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function handleLookupOrder() {
    const orderId = orderIdInput.value.trim();
    if (!orderId) {
        showNotification('Please enter an order ID', 'error');
        return;
    }

    const { ok, status, body } = await api(`/orders/${encodeURIComponent(orderId)}`);
    if (!ok) {
        currentOrder = null;
        editDraft = null;
        orderDetails.style.display = 'none';
        if (status === 404) forgetOrder(orderId);
        showNotification(`Order not found: ${body.message}`, 'error');
        return;
    }

    rememberOrder(body.data.id);
    displayOrderDetails(body.data);
    showNotification('Order found', 'success');
}

function displayOrderDetails(order) {
    currentOrder = order;
    editDraft = null;
    renderOrder();
}

function renderOrder() {
    const order = currentOrder;
    const statusClass = `status-${order.status.toLowerCase()}`;
    const editing = editDraft !== null;

    const contentsHtml = editing ? renderEditor() : order.contents.map(item => `
        <div class="content-item">
            <span>${escapeHtml(item.name)}</span>
            <span><strong>×${item.quantity}</strong></span>
        </div>
    `).join('');

    let actions = '';
    if (editing) {
        const canSave = Object.keys(editDraft).length > 0;
        actions = `
            <div class="order-actions">
                <button class="btn-secondary btn-success" data-action="save-edit" ${canSave ? '' : 'disabled'}>Save changes</button>
                <button class="btn-secondary" data-action="cancel-edit">Discard</button>
            </div>`;
    } else if (order.status === 'RECEIVED') {
        actions = `
            <div class="order-actions">
                <button class="btn-secondary" data-action="start-edit">Edit items</button>
                <button class="btn-secondary btn-danger" data-action="cancel-order">Cancel order</button>
            </div>`;
    }

    orderDetails.innerHTML = `
        <div class="order-info">
            <div class="order-info-item">
                <div class="order-info-label">Order ID</div>
                <div class="order-info-value">${escapeHtml(order.id)}</div>
            </div>
            <div class="order-info-item">
                <div class="order-info-label">Customer</div>
                <div class="order-info-value">${escapeHtml(order.sender)}</div>
            </div>
            <div class="order-info-item">
                <div class="order-info-label">Status</div>
                <div class="order-info-value">
                    <span class="status-badge ${statusClass}">${escapeHtml(order.status)}</span>
                </div>
            </div>
        </div>
        <div class="order-contents">
            <h4>${editing ? 'Edit Order Items' : 'Order Items'}</h4>
            ${contentsHtml}
        </div>
        ${actions}
    `;
    orderDetails.style.display = 'block';
}

function renderEditor() {
    const rows = Object.entries(editDraft).map(([name, quantity]) => `
        <div class="content-item">
            <span>${escapeHtml(name)}</span>
            <div class="quantity-selector">
                <button class="quantity-btn" data-action="edit-qty" data-name="${escapeHtml(name)}" data-delta="-1" aria-label="Remove one ${escapeHtml(name)}">−</button>
                <span class="quantity-display">${quantity}</span>
                <button class="quantity-btn" data-action="edit-qty" data-name="${escapeHtml(name)}" data-delta="1" aria-label="Add one ${escapeHtml(name)}">+</button>
            </div>
        </div>
    `).join('');

    const available = dailyMenu.filter(item => !(item.name in editDraft));
    const addRow = available.length ? `
        <div class="content-item add-item-row">
            <select id="add-item-select" aria-label="Add pizza to order">
                ${available.map(item => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</option>`).join('')}
            </select>
            <button class="btn-secondary" data-action="add-item">Add</button>
        </div>` : '';

    const empty = rows ? '' : '<p class="empty-cart">Add at least one pizza</p>';
    return rows + empty + addRow;
}

async function handleOrderAction(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn || !currentOrder) return;

    switch (btn.dataset.action) {
        case 'start-edit':
            editDraft = Object.fromEntries(currentOrder.contents.map(i => [i.name, i.quantity]));
            renderOrder();
            break;
        case 'cancel-edit':
            editDraft = null;
            renderOrder();
            break;
        case 'edit-qty': {
            const name = btn.dataset.name;
            const next = editDraft[name] + Number(btn.dataset.delta);
            if (next <= 0) {
                delete editDraft[name];
            } else {
                editDraft[name] = next;
            }
            renderOrder();
            break;
        }
        case 'add-item': {
            const select = document.getElementById('add-item-select');
            if (select && select.value) editDraft[select.value] = 1;
            renderOrder();
            break;
        }
        case 'save-edit':
            await saveOrderEdit();
            break;
        case 'cancel-order':
            if (window.confirm('Cancel this order?')) {
                await updateOrder({ status: 'CANCELED' }, 'Order canceled');
            }
            break;
    }
}

async function saveOrderEdit() {
    const contents = Object.entries(editDraft).map(([name, quantity]) => ({ name, quantity }));
    await updateOrder({ contents }, 'Order updated');
}

async function updateOrder(changes, successMessage) {
    const { ok, body } = await api(`/orders/${encodeURIComponent(currentOrder.id)}`, { method: 'PUT', body: changes });
    if (!ok) {
        showNotification(`Failed to update order: ${body.message}`, 'error');
        return;
    }
    displayOrderDetails(body.data);
    showNotification(successMessage, 'success');
}

// ---------- Recent orders ----------

function getRecentOrders() {
    try {
        const ids = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
    } catch (e) {
        return [];
    }
}

function rememberOrder(id) {
    const ids = [id, ...getRecentOrders().filter(existing => existing !== id)].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
    renderRecentOrders();
}

function forgetOrder(id) {
    localStorage.setItem(RECENT_KEY, JSON.stringify(getRecentOrders().filter(existing => existing !== id)));
    renderRecentOrders();
}

function renderRecentOrders() {
    const ids = getRecentOrders();
    if (ids.length === 0) {
        recentOrders.innerHTML = '';
        recentOrders.style.display = 'none';
        return;
    }
    recentOrders.innerHTML = `
        <span class="recent-label">Recent orders:</span>
        ${ids.map(id => `<button class="chip" data-order-id="${escapeHtml(id)}">${escapeHtml(id)}</button>`).join('')}
        <button class="chip chip-clear" data-clear-recent>Clear</button>
    `;
    recentOrders.style.display = 'flex';
}
