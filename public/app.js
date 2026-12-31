const STORAGE_KEY = 'drp_session';

const state = {
  token: null,
  user: null,
  riders: [],
  deliveries: [],
  allDeliveries: [],
  activeView: 'deliveries',
  isLoading: false,
  selectedRiderFilter: null,
  pendingConfirmAction: null,
};

const el = (id) => document.getElementById(id);

const isDispatcher = () => state.user?.role === 'dispatcher';

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const getInitials = (name) => {
  const parts = String(name || 'U').trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();
};

const getAvatarTone = (seed) => {
  const str = String(seed || '');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % 5;
  }
  return `avatar-tone-${Math.abs(hash)}`;
};

const shortRef = (id) => (id ? `#${String(id).slice(-6).toUpperCase()}` : '#------');

const formatDatePart = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const formatTimePart = (iso) => {
  if (!iso) return '';
  return `${new Date(iso).toISOString().slice(11, 16)} UTC`;
};

const formatFullUtc = (iso) => {
  if (!iso) return '—';
  return `${formatDatePart(iso)} · ${formatTimePart(iso)}`;
};

const toDatetimeLocalUtc = (iso) => {
  if (!iso) return '';
  return new Date(iso).toISOString().slice(0, 16);
};

/* =========================
   Toast Notifications
========================= */
const ICONS = {
  check:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>',
  alert:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>',
  close:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
  clock:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  truck:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  edit:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>',
  trash:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
  checkSm:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  arrowRight:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
};

const getDeliveredActor = (delivery) => {
  if (delivery?.deliveredBy?.name) return delivery.deliveredBy;
  if (delivery?.rider?.name) return delivery.rider;
  return null;
};

const showToast = (message, type = 'success', title = '') => {
  const container = el('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const heading = title || (type === 'error' ? 'Unable to complete' : 'Done');
  toast.innerHTML = `
    <span class="toast-icon">${type === 'error' ? ICONS.alert : ICONS.check}</span>
    <div class="toast-content">
      <div class="toast-title">${escapeHtml(heading)}</div>
      <div class="toast-msg">${escapeHtml(message)}</div>
    </div>
    <button class="toast-close" type="button" aria-label="Dismiss">${ICONS.close}</button>
  `;
  toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
  container.appendChild(toast);

  setTimeout(() => {
    if (toast.parentNode) toast.remove();
  }, 4200);
};

/* =========================
   API Helper & Session
========================= */
const apiFetch = async (path, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    if (res.status === 401 && path !== '/api/auth/login') {
      clearSession();
    }
    throw err;
  }

  return data;
};

const getErrorHeading = (err) => {
  if (err.status === 403) return 'Access restricted';
  if (err.status === 409) return 'Rule conflict';
  if (err.status === 400) return 'Check input';
  if (err.status === 401) return 'Authentication failed';
  return 'Request failed';
};

const saveSession = (token, user) => {
  state.token = token;
  state.user = user;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
  renderShell();
};

const clearSession = () => {
  state.token = null;
  state.user = null;
  state.riders = [];
  state.deliveries = [];
  state.allDeliveries = [];
  state.activeView = 'deliveries';
  state.selectedRiderFilter = null;
  currentStatusFilter = '';
  if (el('searchInput')) el('searchInput').value = '';
  if (el('sortFilter')) el('sortFilter').value = '';
  closeAllOverlays();
  localStorage.removeItem(STORAGE_KEY);
  renderShell();
};

const loadStoredSession = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      state.token = parsed.token;
      state.user = parsed.user;
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
};

/* =========================
   Overlay & Scroll Lock
========================= */
const OVERLAY_IDS = ['detailDrawer', 'deliveryModal', 'riderModal', 'confirmModal'];

const syncScrollLock = () => {
  const anyOpen = OVERLAY_IDS.some((id) => !el(id).classList.contains('hidden'));
  document.body.style.overflow = anyOpen ? 'hidden' : '';
};

const closeAllOverlays = () => {
  OVERLAY_IDS.forEach((id) => el(id).classList.add('hidden'));
  state.pendingConfirmAction = null;
  syncScrollLock();
};

/* =========================
   Shell & Navigation
========================= */
const updateTopbarCopy = () => {
  const dispatcher = isDispatcher();
  const isDeliveries = state.activeView === 'deliveries';

  el('pageTitle').textContent = isDeliveries ? 'Deliveries' : 'Riders';
  if (isDeliveries) {
    el('pageSubtitle').textContent = dispatcher
      ? 'Schedule orders, assign riders, and monitor route status.'
      : 'Inspect assigned routes, riders, and delivery progress.';
  } else {
    el('pageSubtitle').textContent = dispatcher
      ? 'Manage fleet details and daily 10-route rider capacity.'
      : 'Review each rider’s workload, assigned routes, and status.';
  }

  el('openNewDeliveryBtn').classList.toggle('hidden', !dispatcher || !isDeliveries);
  el('openNewRiderBtn').classList.toggle('hidden', !dispatcher || isDeliveries);
  el('riderColHeader').textContent = dispatcher ? 'Assign Rider' : 'Assigned Rider';
};

const renderShell = () => {
  const loggedIn = Boolean(state.token && state.user);
  el('authView').classList.toggle('hidden', loggedIn);
  el('appView').classList.toggle('hidden', !loggedIn);

  if (loggedIn) {
    el('userAvatar').textContent = getInitials(state.user.name);
    el('userNameText').textContent = state.user.name;
    el('userRoleBadge').textContent = state.user.role;
    switchView(state.activeView);
  }
};

const switchView = (viewName) => {
  state.activeView = viewName;
  document.querySelectorAll('.nav-item, .mobile-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  el('view-deliveries').classList.toggle('hidden', viewName !== 'deliveries');
  el('view-riders').classList.toggle('hidden', viewName !== 'riders');
  updateTopbarCopy();
};

/* =========================
   Rendering Helpers
========================= */
const renderRiderOptionsHtml = (selectedId) =>
  state.riders
    .map(
      (r) =>
        `<option value="${r._id}" ${r._id === selectedId ? 'selected' : ''}>${escapeHtml(r.name)}</option>`
    )
    .join('');

const renderDeliveries = () => {
  const tbody = el('deliveriesTableBody');
  const empty = el('deliveriesEmpty');
  const wrap = el('deliveriesTableWrap');
  const loading = el('deliveriesLoading');
  const dispatcher = isDispatcher();

  loading.classList.add('hidden');

  if (state.deliveries.length === 0) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    wrap.classList.add('hidden');
    el('tableCountText').textContent = `0 of ${state.allDeliveries.length} deliveries`;
    return;
  }

  empty.classList.add('hidden');
  wrap.classList.remove('hidden');

  tbody.innerHTML = state.deliveries
    .map((d) => {
      const isDelivered = d.status === 'delivered';
      const assignedRiderId = d.rider?._id || d.rider || '';
      const deliveredActor = isDelivered ? getDeliveredActor(d) : null;

      let riderCell;
      if (isDelivered) {
        riderCell = deliveredActor
          ? `
            <div class="rider-inline">
              <span class="avatar avatar-sm ${getAvatarTone(d.rider?._id || deliveredActor.name)}">${escapeHtml(getInitials(deliveredActor.name))}</span>
              <div class="rider-inline-text">
                <span class="rider-inline-name">Delivered by ${escapeHtml(deliveredActor.name)}</span>
                <span class="rider-inline-vehicle">${escapeHtml(deliveredActor.vehicle || 'Vehicle N/A')}</span>
              </div>
            </div>
          `
          : '<span class="status-badge status-delivered">Delivered</span>';
      } else if (dispatcher) {
        riderCell = `
          <div class="assign-control">
            <div class="select-wrap">
              <select data-assign-select="${d._id}" aria-label="Select rider">
                <option value="">Unassigned</option>
                ${renderRiderOptionsHtml(assignedRiderId)}
              </select>
            </div>
            <button class="btn btn-secondary btn-xs" data-assign-btn="${d._id}" type="button">Assign</button>
          </div>
        `;
      } else {
        riderCell = d.rider?.name
          ? `
            <div class="rider-inline">
              <span class="avatar avatar-sm ${getAvatarTone(d.rider._id || d.rider.name)}">${escapeHtml(getInitials(d.rider.name))}</span>
              <div class="rider-inline-text">
                <span class="rider-inline-name">${escapeHtml(d.rider.name)}</span>
                <span class="rider-inline-vehicle">${escapeHtml(d.rider.vehicle || 'Vehicle N/A')}</span>
              </div>
            </div>
          `
          : '<span class="unassigned-chip">Unassigned</span>';
      }

      let actionsHtml;
      if (isDelivered) {
        actionsHtml = `
          <button class="btn btn-ghost btn-xs" data-view-delivery="${d._id}" type="button" title="User cannot remove or reassign the rider">Details</button>
        `;
      } else if (dispatcher) {
        actionsHtml = `
          <button class="btn btn-ghost btn-xs" data-view-delivery="${d._id}" type="button">Details</button>
          ${
            d.status === 'assigned' && assignedRiderId
              ? `<button class="icon-btn success" data-deliver-btn="${d._id}" type="button" title="Mark as delivered" aria-label="Mark as delivered">${ICONS.checkSm}</button>`
              : ''
          }
          <button class="icon-btn" data-edit-delivery="${d._id}" type="button" title="Edit delivery" aria-label="Edit delivery">${ICONS.edit}</button>
          <button class="icon-btn danger" data-delete-delivery="${d._id}" type="button" title="Delete delivery" aria-label="Delete delivery">${ICONS.trash}</button>
        `;
      } else {
        actionsHtml = `<button class="btn btn-secondary btn-xs" data-view-delivery="${d._id}" type="button">Details</button>`;
      }

      return `
        <tr>
          <td>
            <button class="route-cell-btn is-${escapeHtml(d.status)}" data-view-delivery="${d._id}" type="button">
              <span class="route-rail" aria-hidden="true">
                <span class="rail-dot"></span>
                <span class="rail-line"></span>
                <span class="rail-end"></span>
              </span>
              <span class="route-texts">
                <span class="route-line">${escapeHtml(d.pickupAddress)}</span>
                <span class="route-drop">${escapeHtml(d.dropAddress)}</span>
              </span>
            </button>
          </td>
          <td>
            <div class="schedule-date">${escapeHtml(formatDatePart(d.deliveryDate))}</div>
            <div class="schedule-time">${escapeHtml(formatTimePart(d.deliveryDate))}</div>
          </td>
          <td>
            <span class="status-badge status-${escapeHtml(d.status)}">${escapeHtml(d.status)}</span>
          </td>
          <td>${riderCell}</td>
          <td class="text-right">
            <div class="row-actions">${actionsHtml}</div>
          </td>
        </tr>
      `;
    })
    .join('');

  const showing = state.deliveries.length;
  const total = state.allDeliveries.length;
  el('tableCountText').textContent =
    showing === total
      ? `${total} ${total === 1 ? 'delivery' : 'deliveries'}`
      : `Showing ${showing} of ${total} deliveries`;
};

const renderRiders = () => {
  const grid = el('ridersGrid');
  const empty = el('ridersEmpty');
  const dispatcher = isDispatcher();

  const loadByRider = {};
  const deliveriesByRider = {};
  let totalAssigned = 0;
  let totalDeliveredByFleet = 0;

  for (const d of state.allDeliveries) {
    const riderId = d.rider?._id || d.rider;
    if (!riderId) continue;
    totalAssigned += 1;
    if (d.status === 'delivered') totalDeliveredByFleet += 1;

    deliveriesByRider[riderId] = deliveriesByRider[riderId] || [];
    deliveriesByRider[riderId].push(d);

    if (d.deliveryDate) {
      const day = new Date(d.deliveryDate).toISOString().slice(0, 10);
      loadByRider[riderId] = loadByRider[riderId] || {};
      loadByRider[riderId][day] = (loadByRider[riderId][day] || 0) + 1;
    }
  }

  let ridersAtCap = 0;
  for (const rider of state.riders) {
    const counts = Object.values(loadByRider[rider._id] || {});
    if (counts.some((c) => c >= 10)) ridersAtCap += 1;
  }

  el('fleetTotalRiders').textContent = state.riders.length;
  el('fleetAssignedCount').textContent = totalAssigned;
  el('fleetAtCapCount').textContent = ridersAtCap;
  el('fleetDeliveredCount').textContent = totalDeliveredByFleet;

  if (state.riders.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  grid.innerHTML = state.riders
    .map((rider) => {
      const riderDeliveries = deliveriesByRider[rider._id] || [];
      const days = Object.entries(loadByRider[rider._id] || {}).sort();

      const capacityHtml = days.length
        ? days
            .map(([day, count]) => {
              const pct = Math.min(100, Math.round((count / 10) * 100));
              const isFull = count >= 10;
              const isHigh = !isFull && count >= 8;
              const cls = isFull ? 'full' : isHigh ? 'high' : '';
              const badge = isFull
                ? '<span class="cap-tag full">Cap full</span>'
                : isHigh
                  ? '<span class="cap-tag high">Near cap</span>'
                  : '';

              return `
                <div class="capacity-row">
                  <div class="capacity-meta">
                    <span>${escapeHtml(day)}${badge}</span>
                    <span>${count} / 10</span>
                  </div>
                  <div class="capacity-track">
                    <div class="capacity-fill ${cls}" style="width: ${pct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('')
        : `
          <div class="capacity-row">
            <div class="capacity-meta"><span>Daily capacity</span><span>0 / 10</span></div>
            <div class="capacity-track"><div class="capacity-fill" style="width: 0%"></div></div>
          </div>
        `;

      const previewHtml = riderDeliveries.length
        ? `
          <div class="route-preview-list">
            ${riderDeliveries
              .slice(0, 3)
              .map(
                (d) => `
                  <button class="preview-row" data-preview-delivery="${d._id}" type="button">
                    <span class="preview-text">${escapeHtml(d.pickupAddress)} &rarr; ${escapeHtml(d.dropAddress)}</span>
                    <span class="mini-dot-label ${d.status === 'delivered' ? 'done' : 'open'}">
                      ${d.status === 'delivered' ? 'Delivered' : 'Open'}
                    </span>
                  </button>
                `
              )
              .join('')}
            ${
              riderDeliveries.length > 3
                ? `<span class="rider-more">+${riderDeliveries.length - 3} more assigned route${riderDeliveries.length - 3 === 1 ? '' : 's'}</span>`
                : ''
            }
          </div>
        `
        : '<div class="rider-more">No routes assigned yet.</div>';

      return `
        <article class="rider-card">
          <div class="rider-card-head">
            <div class="rider-identity">
              <span class="avatar avatar-lg ${getAvatarTone(rider._id || rider.name)}">${escapeHtml(getInitials(rider.name))}</span>
              <div>
                <h3 class="rider-name">${escapeHtml(rider.name)}</h3>
                <div class="rider-meta">
                  <span>${escapeHtml(rider.vehicle)}</span>
                  <span>&middot;</span>
                  <span class="rider-phone">${escapeHtml(rider.phone)}</span>
                </div>
              </div>
            </div>
            <span class="rider-count-pill">${riderDeliveries.length} ${riderDeliveries.length === 1 ? 'route' : 'routes'}</span>
          </div>

          <div class="capacity-section">${capacityHtml}</div>
          ${previewHtml}

          <div class="rider-card-footer">
            <button class="btn btn-secondary btn-sm" data-open-rider-deliveries="${rider._id}" type="button">
              <span>View all routes</span>
              ${ICONS.arrowRight}
            </button>
            ${
              dispatcher
                ? `
                  <div class="rider-admin-btns">
                    <button class="icon-btn" data-edit-rider="${rider._id}" type="button" title="Edit rider" aria-label="Edit rider">${ICONS.edit}</button>
                    <button class="icon-btn danger" data-delete-rider="${rider._id}" type="button" title="Delete rider" aria-label="Delete rider">${ICONS.trash}</button>
                  </div>
                `
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');
};

/* =========================
   Data Fetching
========================= */
let currentStatusFilter = '';

const setStatusFilter = (status) => {
  currentStatusFilter = status || '';
  document.querySelectorAll('[data-status-pill]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.statusPill === currentStatusFilter);
  });
};

const refreshData = async ({ showSpinner = false } = {}) => {
  if (!state.token) return;
  if (state.isLoading) return;
  state.isLoading = true;
  el('refreshIcon').classList.add('spinning');
  if (showSpinner) {
    el('deliveriesLoading').classList.remove('hidden');
    el('deliveriesTableWrap').classList.add('hidden');
    el('deliveriesEmpty').classList.add('hidden');
  }

  try {
    const params = new URLSearchParams();
    const search = el('searchInput').value.trim();
    const sort = el('sortFilter').value;
    if (search) params.set('search', search);
    if (currentStatusFilter) params.set('status', currentStatusFilter);
    if (sort) params.set('sort', sort);
    const qs = params.toString() ? `?${params.toString()}` : '';

    const [ridersRes, filteredRes, allRes] = await Promise.all([
      apiFetch('/api/riders'),
      apiFetch(`/api/deliveries${qs}`),
      qs ? apiFetch('/api/deliveries') : Promise.resolve(null),
    ]);

    state.riders = ridersRes.data || [];
    const fetchedFiltered = filteredRes.data || [];
    state.allDeliveries = allRes ? allRes.data || [] : fetchedFiltered;

    // Apply optional rider filter when viewing routes from the Riders tab
    state.deliveries = state.selectedRiderFilter
      ? fetchedFiltered.filter((d) => (d.rider?._id || d.rider) === state.selectedRiderFilter._id)
      : fetchedFiltered;

    renderStatsAndFilters();
    renderDeliveries();
    renderRiders();
  } catch (err) {
    el('deliveriesLoading').classList.add('hidden');
    showToast(err.message, 'error', getErrorHeading(err));
  } finally {
    state.isLoading = false;
    el('refreshIcon').classList.remove('spinning');
  }
};

const renderStatsAndFilters = () => {
  const list = state.allDeliveries;
  const pending = list.filter((d) => d.status === 'pending').length;
  const assigned = list.filter((d) => d.status === 'assigned').length;
  const delivered = list.filter((d) => d.status === 'delivered').length;

  el('statTotal').textContent = list.length;
  el('statPending').textContent = pending;
  el('statAssigned').textContent = assigned;
  el('statDelivered').textContent = delivered;

  el('navCountDeliveries').textContent = list.length;
  el('navCountRiders').textContent = state.riders.length;

  const hasSearch = Boolean(el('searchInput').value.trim());
  const hasSort = Boolean(el('sortFilter').value);
  const hasRider = Boolean(state.selectedRiderFilter);

  el('statCardTotal').classList.toggle('active-filter', currentStatusFilter === '' && !hasSearch && !hasRider);
  el('statCardPending').classList.toggle('active-filter', currentStatusFilter === 'pending');
  el('statCardAssigned').classList.toggle('active-filter', currentStatusFilter === 'assigned');
  el('statCardDelivered').classList.toggle('active-filter', currentStatusFilter === 'delivered');

  el('activeRiderChip').classList.toggle('hidden', !hasRider);
  if (hasRider) {
    el('activeRiderChipLabel').textContent = `Rider: ${state.selectedRiderFilter.name}`;
  }

  document.querySelectorAll('[data-status-pill]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.statusPill === currentStatusFilter);
  });

  el('resetFiltersBtn').classList.toggle('hidden', !(currentStatusFilter || hasSearch || hasSort || hasRider));
};

/* =========================
   Single Delivery Drawer
========================= */
const openDetailDrawer = (delivery) => {
  el('detailRefBadge').textContent = shortRef(delivery._id);

  const isDelivered = delivery.status === 'delivered';
  const isAssigned = delivery.status === 'assigned';
  const dispatcher = isDispatcher();
  const actor = isDelivered ? getDeliveredActor(delivery) : delivery.rider;

  const completionClass = isDelivered ? 'delivered' : isAssigned ? 'open' : 'pending';
  const completionTitle = isDelivered
    ? 'Delivered'
    : isAssigned
      ? 'Not Delivered (Assigned)'
      : 'Not Delivered (Pending)';
  const completionDesc = isDelivered
    ? actor
      ? `Delivered by ${actor.name}. User cannot remove or reassign the rider.`
      : 'User cannot remove or reassign the rider.'
    : isAssigned
      ? 'Assigned to a rider and awaiting completion.'
      : 'Waiting for a dispatcher to assign a rider.';

  const riderCard = actor
    ? `
      <div class="detail-rider-card">
        <span class="avatar avatar-lg ${getAvatarTone(delivery.rider?._id || actor.name)}">${escapeHtml(getInitials(actor.name))}</span>
        <div>
          <div class="detail-rider-name">${escapeHtml(actor.name)}</div>
          <div class="detail-rider-meta">${escapeHtml(actor.vehicle || 'Vehicle N/A')} &middot; <span class="rider-phone">${escapeHtml(actor.phone || 'No phone')}</span></div>
        </div>
      </div>
      ${
        isDelivered && delivery.deliveredAt
          ? `<div class="detail-delivered-meta"><span>Completed at</span><span class="assigned-date">${escapeHtml(formatFullUtc(delivery.deliveredAt))}</span></div>`
          : ''
      }
    `
    : '<span class="unassigned-chip">No rider assigned yet</span>';

  const assignInline =
    dispatcher && !isDelivered
      ? `
        <div class="drawer-assign-row">
          <div class="select-wrap">
            <select id="drawerAssignSelect" aria-label="Select rider to assign">
              <option value="">Select rider...</option>
              ${renderRiderOptionsHtml(delivery.rider?._id || delivery.rider || '')}
            </select>
          </div>
          <button id="drawerAssignBtn" class="btn btn-primary btn-sm" type="button">
            ${delivery.rider ? 'Reassign' : 'Assign'}
          </button>
        </div>
      `
      : '';

  el('detailDrawerBody').innerHTML = `
    <div class="detail-section">
      <div class="detail-section-label">Route &amp; Schedule</div>
      <div class="detail-timeline">
        <div class="timeline-point">
          <span class="timeline-marker origin"></span>
          <div>
            <div class="timeline-role">Pickup</div>
            <div class="timeline-address">${escapeHtml(delivery.pickupAddress)}</div>
          </div>
        </div>
        <div class="timeline-point">
          <span class="timeline-marker dest ${isDelivered ? 'done' : ''}"></span>
          <div>
            <div class="timeline-role">Drop-off</div>
            <div class="timeline-address">${escapeHtml(delivery.dropAddress)}</div>
          </div>
        </div>
      </div>
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:0.78rem;color:var(--text-muted);font-weight:500">Scheduled window</span>
        <span class="assigned-date">${escapeHtml(formatFullUtc(delivery.deliveryDate))}</span>
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-label">${isDelivered ? 'Delivered By' : 'Assigned Rider'}</div>
      ${riderCard}
      ${assignInline}
    </div>

    <div class="detail-section">
      <div class="detail-section-label">Delivery Status</div>
      <div class="completion-card ${completionClass}">
        <span>${isDelivered ? ICONS.check : isAssigned ? ICONS.truck : ICONS.clock}</span>
        <div>
          <div class="completion-title">${completionTitle}</div>
          <div class="completion-desc">${escapeHtml(completionDesc)}</div>
        </div>
      </div>
    </div>
  `;

  if (dispatcher && !isDelivered) {
    el('drawerAssignBtn').addEventListener('click', async () => {
      const riderId = el('drawerAssignSelect').value;
      if (!riderId) {
        showToast('Please select a rider first.', 'error', 'Missing selection');
        return;
      }
      try {
        const res = await apiFetch(`/api/deliveries/${delivery._id}/assign`, {
          method: 'PATCH',
          body: { riderId },
        });
        showToast(res.message || 'Rider assigned.', 'success', 'Route updated');
        await refreshData();
        const updated = state.allDeliveries.find((d) => d._id === delivery._id);
        if (updated) openDetailDrawer(updated);
      } catch (err) {
        showToast(err.message, 'error', getErrorHeading(err));
      }
    });
  }

  const footer = el('detailDrawerFooter');
  footer.innerHTML = '';

  if (isDelivered) {
    const ruleNote = document.createElement('span');
    ruleNote.className = 'drawer-lock-note';
    ruleNote.textContent = 'User cannot remove or reassign the rider';
    footer.appendChild(ruleNote);
  } else if (dispatcher) {
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-ghost';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => {
      closeDetailDrawer();
      openDeliveryModal(delivery);
    });
    footer.appendChild(editBtn);

    if (delivery.status === 'assigned' && delivery.rider) {
      const completeBtn = document.createElement('button');
      completeBtn.type = 'button';
      completeBtn.className = 'btn btn-secondary';
      completeBtn.textContent = 'Mark Delivered';
      completeBtn.addEventListener('click', async () => {
        try {
          await apiFetch(`/api/deliveries/${delivery._id}`, {
            method: 'PUT',
            body: { status: 'delivered' },
          });
          showToast('Order marked as delivered.', 'success', 'Completed');
          await refreshData();
          const updated = state.allDeliveries.find((d) => d._id === delivery._id);
          if (updated) openDetailDrawer(updated);
        } catch (err) {
          showToast(err.message, 'error', getErrorHeading(err));
        }
      });
      footer.appendChild(completeBtn);
    }
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-primary';
  closeBtn.textContent = 'Close';
  closeBtn.addEventListener('click', closeDetailDrawer);
  footer.appendChild(closeBtn);

  el('detailDrawer').classList.remove('hidden');
  syncScrollLock();
};

const closeDetailDrawer = () => {
  el('detailDrawer').classList.add('hidden');
  syncScrollLock();
};

/* =========================
   Create / Edit Modals
========================= */
const syncDeliveryRiderRequirement = () => {
  const status = el('deliveryStatus').value;
  const riderSelect = el('deliveryRiderSelect');
  const hint = el('deliveryRiderHint');
  const needsRider = status === 'assigned' || status === 'delivered';
  riderSelect.required = needsRider;
  hint.textContent =
    status === 'delivered'
      ? 'Required. Once delivered, user cannot remove or reassign the rider.'
      : status === 'assigned'
        ? 'Required for assigned orders.'
        : 'Optional for pending orders. Selecting a rider switches status to Assigned.';
};

const openDeliveryModal = (delivery = null) => {
  if (delivery && delivery.status === 'delivered') {
    showToast('User cannot remove or reassign the rider after delivery.', 'error', 'Rule conflict');
    return;
  }
  const canClaimDelivered = Boolean(delivery && delivery.status === 'assigned' && delivery.rider);
  const deliveredOption = el('deliveryStatus').querySelector('option[value="delivered"]');
  if (deliveredOption) {
    deliveredOption.disabled = !canClaimDelivered;
    deliveredOption.hidden = !canClaimDelivered;
  }
  const selectedRiderId = delivery?.rider?._id || delivery?.rider || '';
  el('deliveryRiderSelect').innerHTML = `<option value="">Unassigned</option>${renderRiderOptionsHtml(selectedRiderId)}`;
  el('deliveryRiderSelect').value = selectedRiderId;
  el('deliveryEditId').value = delivery ? delivery._id : '';
  el('pickupAddress').value = delivery ? delivery.pickupAddress : '';
  el('dropAddress').value = delivery ? delivery.dropAddress : '';
  el('deliveryDate').value = delivery
    ? toDatetimeLocalUtc(delivery.deliveryDate)
    : '2026-12-15T18:00';
  el('deliveryStatus').value = delivery ? delivery.status : 'pending';
  syncDeliveryRiderRequirement();
  el('deliveryModalTitle').textContent = delivery ? 'Edit Delivery' : 'New Delivery';
  el('deliverySubmitBtn').textContent = delivery ? 'Save Changes' : 'Create Delivery';
  el('deliveryModal').classList.remove('hidden');
  syncScrollLock();
  el('pickupAddress').focus();
};

const closeDeliveryModal = () => {
  el('deliveryModal').classList.add('hidden');
  syncScrollLock();
};

const openRiderModal = (rider = null) => {
  el('riderEditId').value = rider ? rider._id : '';
  el('riderName').value = rider ? rider.name : '';
  el('riderPhone').value = rider ? rider.phone : '';
  el('riderVehicle').value = rider ? rider.vehicle : '';
  el('riderModalTitle').textContent = rider ? 'Edit Rider' : 'Add Rider';
  el('riderSubmitBtn').textContent = rider ? 'Save Changes' : 'Add Rider';
  el('riderModal').classList.remove('hidden');
  syncScrollLock();
  el('riderName').focus();
};

const closeRiderModal = () => {
  el('riderModal').classList.add('hidden');
  syncScrollLock();
};

/* =========================
   Delete Confirm Modal
========================= */
const openConfirmModal = ({ title, text, confirmLabel = 'Delete', onConfirm }) => {
  el('confirmModalTitle').textContent = title;
  el('confirmModalText').textContent = text;
  el('confirmAcceptBtn').textContent = confirmLabel;
  state.pendingConfirmAction = onConfirm;
  el('confirmModal').classList.remove('hidden');
  syncScrollLock();
};

const closeConfirmModal = () => {
  el('confirmModal').classList.add('hidden');
  state.pendingConfirmAction = null;
  syncScrollLock();
};

/* =========================
   Event Wiring
========================= */
// Auth mode tabs (Sign in / Create account)
const setAuthMode = (mode) => {
  const isRegister = mode === 'register';
  el('showLoginTab').classList.toggle('active', !isRegister);
  el('showLoginTab').setAttribute('aria-selected', String(!isRegister));
  el('showRegisterTab').classList.toggle('active', isRegister);
  el('showRegisterTab').setAttribute('aria-selected', String(isRegister));
  el('loginForm').classList.toggle('hidden', isRegister);
  el('registerForm').classList.toggle('hidden', !isRegister);
  el('authHeadingTitle').textContent = isRegister ? 'Create account' : 'Sign in';
  el('authHeadingSubtitle').textContent = isRegister
    ? 'A valid role passkey is required to register as a dispatcher or rider.'
    : 'Enter your credentials to access the dispatch workspace.';
};

const syncRegisterPasskeyLabel = () => {
  const role = el('regRole').value;
  const label = role === 'dispatcher' ? 'Dispatcher' : 'Rider';
  el('regPasskeyLabel').textContent = `${label} passkey`;
  el('regPasskey').placeholder = `Enter ${label.toLowerCase()} passkey`;
  el('regPasskeyHint').textContent = `Required to register a ${label} account. Ask your administrator for the role passkey.`;
};

el('showLoginTab').addEventListener('click', () => setAuthMode('login'));
el('showRegisterTab').addEventListener('click', () => setAuthMode('register'));
el('regRole').addEventListener('change', syncRegisterPasskeyLabel);

// Password visibility toggles
const toggleVisibility = (inputId, btnId, iconId, kindLabel) => {
  const input = el(inputId);
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';
  el(btnId).setAttribute('aria-label', isPassword ? `Hide ${kindLabel}` : `Show ${kindLabel}`);
  el(btnId).setAttribute('title', isPassword ? `Hide ${kindLabel}` : `Show ${kindLabel}`);
  el(iconId).innerHTML = isPassword
    ? '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>'
    : '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>';
};

el('togglePasswordBtn').addEventListener('click', () => {
  toggleVisibility('loginPassword', 'togglePasswordBtn', 'eyeIcon', 'password');
});

el('togglePasskeyBtn').addEventListener('click', () => {
  toggleVisibility('regPasskey', 'togglePasskeyBtn', 'passkeyEyeIcon', 'passkey');
});

// Quick fill demo accounts
el('fillDispatcherBtn').addEventListener('click', () => {
  el('loginEmail').value = 'dispatcher@delivery.com';
  el('loginPassword').value = 'Dispatch@123';
  el('loginEmail').focus();
});

el('fillRiderBtn').addEventListener('click', () => {
  el('loginEmail').value = 'rider@delivery.com';
  el('loginPassword').value = 'Rider@123';
  el('loginEmail').focus();
});

// Login submit
el('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = el('loginSubmitBtn');
  btn.disabled = true;
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: {
        email: el('loginEmail').value.trim(),
        password: el('loginPassword').value,
      },
    });
    saveSession(res.token, res.user);
    showToast(`Welcome back, ${res.user.name}.`, 'success', 'Signed in');
    await refreshData({ showSpinner: true });
  } catch (err) {
    showToast(err.message, 'error', getErrorHeading(err));
  } finally {
    btn.disabled = false;
  }
});

// Create account submit
el('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = el('registerSubmitBtn');
  btn.disabled = true;
  try {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: {
        name: el('regName').value.trim(),
        email: el('regEmail').value.trim(),
        password: el('regPassword').value,
        role: el('regRole').value,
        rolePasskey: el('regPasskey').value,
      },
    });
    el('loginEmail').value = res.user.email;
    el('loginPassword').value = '';
    el('registerForm').reset();
    syncRegisterPasskeyLabel();
    setAuthMode('login');
    showToast(`Account created as ${res.user.role}. Please sign in.`, 'success', 'Account ready');
  } catch (err) {
    showToast(err.message, 'error', getErrorHeading(err));
  } finally {
    btn.disabled = false;
  }
});

// Sign out
el('logoutBtn').addEventListener('click', () => {
  clearSession();
  showToast('Your session has ended.', 'success', 'Signed out');
});
el('mobileLogoutBtn').addEventListener('click', () => {
  clearSession();
  showToast('Your session has ended.', 'success', 'Signed out');
});

// Navigation
document.querySelectorAll('.nav-item, .mobile-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

// Refresh
el('refreshBtn').addEventListener('click', () => refreshData());

// KPI cards (filter the deliveries table below)
el('statCardTotal').addEventListener('click', () => {
  state.selectedRiderFilter = null;
  setStatusFilter('');
  el('searchInput').value = '';
  refreshData();
});

el('statCardPending').addEventListener('click', () => {
  state.selectedRiderFilter = null;
  setStatusFilter('pending');
  refreshData();
});

el('statCardAssigned').addEventListener('click', () => {
  state.selectedRiderFilter = null;
  setStatusFilter('assigned');
  refreshData();
});

el('statCardDelivered').addEventListener('click', () => {
  state.selectedRiderFilter = null;
  setStatusFilter('delivered');
  refreshData();
});

el('activeRiderChip').addEventListener('click', () => {
  state.selectedRiderFilter = null;
  refreshData();
});

// Segmented status filter
document.querySelectorAll('[data-status-pill]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setStatusFilter(btn.dataset.statusPill);
    refreshData();
  });
});

// Live debounced search
let searchTimer = null;
el('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => refreshData(), 220);
});

el('sortFilter').addEventListener('change', () => refreshData());

el('resetFiltersBtn').addEventListener('click', () => {
  state.selectedRiderFilter = null;
  el('searchInput').value = '';
  el('sortFilter').value = '';
  setStatusFilter('');
  refreshData();
});

// Detail Drawer events
el('closeDetailDrawer').addEventListener('click', closeDetailDrawer);

// Delivery Modal events
el('openNewDeliveryBtn').addEventListener('click', () => openDeliveryModal());
el('closeDeliveryModal').addEventListener('click', closeDeliveryModal);
el('cancelDeliveryModal').addEventListener('click', closeDeliveryModal);
el('deliveryStatus').addEventListener('change', syncDeliveryRiderRequirement);
el('deliveryRiderSelect').addEventListener('change', () => {
  if (el('deliveryRiderSelect').value && el('deliveryStatus').value === 'pending') {
    el('deliveryStatus').value = 'assigned';
    syncDeliveryRiderRequirement();
  }
});

el('deliveryForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = el('deliveryEditId').value;
  const rawDate = el('deliveryDate').value;
  const status = el('deliveryStatus').value;
  const rider = el('deliveryRiderSelect').value || null;

  if ((status === 'assigned' || status === 'delivered') && !rider) {
    showToast(`Select a rider before setting status to ${status}.`, 'error', 'Rider required');
    el('deliveryRiderSelect').focus();
    return;
  }

  const payload = {
    pickupAddress: el('pickupAddress').value.trim(),
    dropAddress: el('dropAddress').value.trim(),
    deliveryDate: rawDate ? `${rawDate}:00.000Z` : '',
    status,
    rider,
  };

  const btn = el('deliverySubmitBtn');
  btn.disabled = true;
  try {
    await apiFetch(editId ? `/api/deliveries/${editId}` : '/api/deliveries', {
      method: editId ? 'PUT' : 'POST',
      body: payload,
    });
    closeDeliveryModal();
    showToast(editId ? 'Delivery changes saved.' : 'New delivery added to schedule.');
    await refreshData();
  } catch (err) {
    showToast(err.message, 'error', getErrorHeading(err));
  } finally {
    btn.disabled = false;
  }
});

// Rider Modal events
el('openNewRiderBtn').addEventListener('click', () => openRiderModal());
el('closeRiderModal').addEventListener('click', closeRiderModal);
el('cancelRiderModal').addEventListener('click', closeRiderModal);

el('riderForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = el('riderEditId').value;
  const payload = {
    name: el('riderName').value.trim(),
    phone: el('riderPhone').value.trim(),
    vehicle: el('riderVehicle').value.trim(),
  };

  const btn = el('riderSubmitBtn');
  btn.disabled = true;
  try {
    await apiFetch(editId ? `/api/riders/${editId}` : '/api/riders', {
      method: editId ? 'PUT' : 'POST',
      body: payload,
    });
    closeRiderModal();
    showToast(editId ? 'Rider profile updated.' : 'Rider added to your fleet.');
    await refreshData();
  } catch (err) {
    showToast(err.message, 'error', getErrorHeading(err));
  } finally {
    btn.disabled = false;
  }
});

// Confirm Modal events
el('confirmCancelBtn').addEventListener('click', closeConfirmModal);
el('confirmAcceptBtn').addEventListener('click', async () => {
  const action = state.pendingConfirmAction;
  closeConfirmModal();
  if (typeof action === 'function') {
    await action();
  }
});

// Deliveries Table delegation
el('deliveriesTableBody').addEventListener('click', async (e) => {
  const detailBtn = e.target.closest('[data-view-delivery]');
  if (detailBtn) {
    const delivery = state.deliveries.find((d) => d._id === detailBtn.dataset.viewDelivery);
    if (delivery) openDetailDrawer(delivery);
    return;
  }

  const assignBtn = e.target.closest('[data-assign-btn]');
  if (assignBtn) {
    const id = assignBtn.dataset.assignBtn;
    const riderId = document.querySelector(`[data-assign-select="${id}"]`)?.value;
    if (!riderId) {
      showToast('Select a rider from the dropdown first.', 'error', 'Missing rider');
      return;
    }
    assignBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/deliveries/${id}/assign`, {
        method: 'PATCH',
        body: { riderId },
      });
      showToast(res.message || 'Rider assigned.', 'success', 'Assigned');
      await refreshData();
    } catch (err) {
      showToast(err.message, 'error', getErrorHeading(err));
    } finally {
      assignBtn.disabled = false;
    }
    return;
  }

  const deliverBtn = e.target.closest('[data-deliver-btn]');
  if (deliverBtn) {
    try {
      await apiFetch(`/api/deliveries/${deliverBtn.dataset.deliverBtn}`, {
        method: 'PUT',
        body: { status: 'delivered' },
      });
      showToast('Delivery marked as delivered.', 'success', 'Completed');
      await refreshData();
    } catch (err) {
      showToast(err.message, 'error', getErrorHeading(err));
    }
    return;
  }

  const editBtn = e.target.closest('[data-edit-delivery]');
  if (editBtn) {
    const delivery = state.deliveries.find((d) => d._id === editBtn.dataset.editDelivery);
    if (delivery) openDeliveryModal(delivery);
    return;
  }

  const deleteBtn = e.target.closest('[data-delete-delivery]');
  if (deleteBtn) {
    const id = deleteBtn.dataset.deleteDelivery;
    const target = state.deliveries.find((d) => d._id === id);
    if (target?.status === 'delivered') {
      showToast('User cannot remove or reassign the rider after delivery.', 'error', 'Rule conflict');
      return;
    }
    openConfirmModal({
      title: 'Delete delivery?',
      text: target
        ? `Remove route "${target.pickupAddress} → ${target.dropAddress}" permanently?`
        : 'This delivery will be permanently removed.',
      confirmLabel: 'Delete delivery',
      onConfirm: async () => {
        try {
          await apiFetch(`/api/deliveries/${id}`, { method: 'DELETE' });
          showToast('Delivery removed from schedule.', 'success', 'Deleted');
          await refreshData();
        } catch (err) {
          showToast(err.message, 'error', getErrorHeading(err));
        }
      },
    });
  }
});

// Riders Grid delegation
el('ridersGrid').addEventListener('click', (e) => {
  const previewBtn = e.target.closest('[data-preview-delivery]');
  if (previewBtn) {
    const delivery = state.allDeliveries.find((d) => d._id === previewBtn.dataset.previewDelivery);
    if (delivery) openDetailDrawer(delivery);
    return;
  }

  const viewRiderBtn = e.target.closest('[data-open-rider-deliveries]');
  if (viewRiderBtn) {
    const rider = state.riders.find((r) => r._id === viewRiderBtn.dataset.openRiderDeliveries);
    if (rider) {
      state.selectedRiderFilter = { _id: rider._id, name: rider.name };
      setStatusFilter('');
      el('searchInput').value = '';
      switchView('deliveries');
      refreshData();
    }
    return;
  }

  const editBtn = e.target.closest('[data-edit-rider]');
  if (editBtn) {
    const rider = state.riders.find((r) => r._id === editBtn.dataset.editRider);
    if (rider) openRiderModal(rider);
    return;
  }

  const deleteBtn = e.target.closest('[data-delete-rider]');
  if (deleteBtn) {
    const id = deleteBtn.dataset.deleteRider;
    const rider = state.riders.find((r) => r._id === id);
    openConfirmModal({
      title: 'Remove rider?',
      text: rider
        ? `Delete ${rider.name} (${rider.vehicle}) from your fleet?`
        : 'This rider will be permanently removed.',
      confirmLabel: 'Delete rider',
      onConfirm: async () => {
        try {
          await apiFetch(`/api/riders/${id}`, { method: 'DELETE' });
          showToast('Rider removed from fleet.', 'success', 'Deleted');
          await refreshData();
        } catch (err) {
          showToast(err.message, 'error', getErrorHeading(err));
        }
      },
    });
  }
});

// Backdrop click & Escape handling (topmost layer first)
[
  ['confirmModal', closeConfirmModal],
  ['deliveryModal', closeDeliveryModal],
  ['riderModal', closeRiderModal],
  ['detailDrawer', closeDetailDrawer],
].forEach(([id, closeFn]) => {
  el(id).addEventListener('click', (e) => {
    if (e.target === el(id)) closeFn();
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!el('confirmModal').classList.contains('hidden')) return closeConfirmModal();
  if (!el('deliveryModal').classList.contains('hidden')) return closeDeliveryModal();
  if (!el('riderModal').classList.contains('hidden')) return closeRiderModal();
  if (!el('detailDrawer').classList.contains('hidden')) return closeDetailDrawer();
});

// Init
loadStoredSession();
renderShell();
if (state.token) {
  refreshData({ showSpinner: true });
}
