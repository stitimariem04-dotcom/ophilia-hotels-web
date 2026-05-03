/* ═══════════════════════════════════════════════════════════════
   ADMIN.JS — Logique complète du tableau de bord administrateur
   Équivalent de lib/screens/admin_dashboard.dart (Flutter)

   Gère les 5 onglets :
   1. Overview   — statistiques globales
   2. Reservations — liste de toutes les réservations
   3. Smart Rooms — chambres actives
   4. Requests   — requêtes de service (cleaning, food, complaints)
   5. Users      — liste des utilisateurs
   ═══════════════════════════════════════════════════════════════ */

// ─── DONNÉES CHARGÉES ─────────────────────────────────────────
// Stockées en mémoire après le premier chargement
let adminData = {
  stats:        null,
  reservations: [],
  smartRooms:   [],
  requests:     [],
  users:        [],
};

// ─── ONGLET ACTIF ─────────────────────────────────────────────
let activeTab = 'overview';

// ════════════════════════════════════════════════════════════════
// CHARGEMENT DES DONNÉES ADMIN
// Équivalent de _load() dans _AdminDashboardState
// ════════════════════════════════════════════════════════════════
async function loadAdminData() {
  showLoading(true);
  hideError();

  try {
    // Chargement en parallèle (identique à Future.wait() dans Flutter)
    const [stats, reservations, smartRooms, requests, users] = await Promise.all([
      apiGetAdminStats(),
      apiGetAllReservations(),
      apiGetAllActiveSmartRooms(),
      apiGetAllRoomServiceRequests(),
      apiGetAllProfiles(),
    ]);

    // Stockage en mémoire
    adminData.stats        = stats;
    adminData.reservations = reservations;
    adminData.smartRooms   = smartRooms;
    adminData.requests     = requests;
    adminData.users        = users;

    // Afficher les données
    renderActiveTab();

  } catch (e) {
    showError(`Failed to load admin data: ${e.message}`);
  } finally {
    showLoading(false);
  }
}

// ─── RENDU DE L'ONGLET ACTIF ──────────────────────────────────
function renderActiveTab() {
  switch (activeTab) {
    case 'overview':      renderOverview();      break;
    case 'reservations':  renderReservations();  break;
    case 'smartrooms':    renderSmartRooms();    break;
    case 'requests':      renderRequests();      break;
    case 'users':         renderUsers();         break;
  }
}

// ════════════════════════════════════════════════════════════════
// ONGLET 1 : OVERVIEW — renderOverview()
// Équivalent de _OverviewTab dans admin_dashboard.dart
// ════════════════════════════════════════════════════════════════
function renderOverview() {
  const s = adminData.stats;
  if (!s) return;

  showPanel('overview');

  // Animation : compte progressif de 0 → valeur cible
  animateCount('stat-reservations', s.total_reservations);
  animateCount('stat-stays',        s.active_stays);
  animateCount('stat-requests',     s.pending_requests);
  animateCount('stat-users',        s.total_users);
  animateCount('stat-revenue',      s.total_revenue, ' DT');

  // Rejoue les animations reveal-up à chaque rendu
  document.querySelectorAll('#panel-overview .reveal-up').forEach(el => {
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  });
  document.querySelectorAll('#panel-overview .stat-bar-fill').forEach(el => {
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  });

  // Rendu des graphiques
  renderCharts();
}

// ════════════════════════════════════════════════════════════════
// GRAPHIQUES DU DASHBOARD
// ════════════════════════════════════════════════════════════════

const CHART_COLORS = {
  seaside:   '#4D0E13',
  evergreen: '#CDAA80',
  sahara:    '#C8A49F',
  fallback:  '#A8884E',
};

function renderCharts() {
  renderRevenueDonut();
  renderReservationsBars();
  renderRequestsHBars();
  renderStatusStack();
}

/**
 * Donut : revenu par hôtel
 */
function renderRevenueDonut() {
  // Agrège les revenus par hôtel
  const byHotel = {};
  for (const r of adminData.reservations) {
    const key = r.hotel_id || r.hotel_name || 'unknown';
    byHotel[key] = (byHotel[key] || 0) + (r.total_price || 0);
  }

  const entries = Object.entries(byHotel);
  const total = entries.reduce((s, [, v]) => s + v, 0);

  const segs = document.getElementById('donut-segments');
  const legend = document.getElementById('donut-legend');
  const totalEl = document.getElementById('donut-total');
  if (!segs) return;

  segs.innerHTML = '';
  legend.innerHTML = '';
  totalEl.textContent = formatNum(total);

  if (total === 0) {
    legend.innerHTML = '<div class="admin-empty" style="padding:1rem">No revenue yet</div>';
    return;
  }

  const CIRC = 2 * Math.PI * 80; // 502.65
  let offset = 0;

  entries.forEach(([key, val], i) => {
    const pct = val / total;
    const len = pct * CIRC;
    const color = CHART_COLORS[key] || CHART_COLORS.fallback;
    const hotelName = (HOTELS_NAMES[key] || key).replace(/^\w/, c => c.toUpperCase());

    // Segment SVG
    const seg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    seg.setAttribute('class', 'donut-segment');
    seg.setAttribute('cx', '100');
    seg.setAttribute('cy', '100');
    seg.setAttribute('r', '80');
    seg.setAttribute('stroke', color);
    seg.style.setProperty('--len', len);
    seg.style.setProperty('--d', `${i * 200}ms`);
    seg.style.strokeDashoffset = `-${offset}`;
    segs.appendChild(seg);

    offset += len;

    // Légende
    legend.innerHTML += `
      <div class="legend-row">
        <span class="legend-swatch" style="background:${color}"></span>
        <span class="legend-name">${hotelName}</span>
        <span class="legend-value">${formatNum(val)} DT</span>
      </div>
    `;
  });
}

// Map ID → Display name (fallback dynamique depuis HOTELS si dispo)
const HOTELS_NAMES = (typeof HOTELS !== 'undefined' && HOTELS)
  ? HOTELS.reduce((acc, h) => (acc[h.id] = h.name, acc), {})
  : { seaside: 'Seaside', evergreen: 'Evergreen', sahara: 'Sahara' };

/**
 * Bar chart : réservations par hôtel
 */
function renderReservationsBars() {
  const byHotel = {};
  for (const r of adminData.reservations) {
    const key = r.hotel_id || r.hotel_name || 'unknown';
    byHotel[key] = (byHotel[key] || 0) + 1;
  }

  const entries = Object.entries(byHotel);
  const max = Math.max(1, ...entries.map(([, v]) => v));

  const wrap = document.getElementById('bars-reservations');
  if (!wrap) return;

  if (entries.length === 0) {
    wrap.innerHTML = '<div class="admin-empty" style="margin:auto">No reservations yet</div>';
    return;
  }

  wrap.innerHTML = entries.map(([key, val], i) => {
    const heightPct = (val / max) * 75; // 75% max pour laisser place à la valeur en haut
    const name = (HOTELS_NAMES[key] || key).slice(0, 9);
    return `
      <div class="bar-col">
        <div class="bar-fill" style="--h:${heightPct}%; --d:${i * 150}ms">
          <span class="bar-value" style="--d:${i * 150}ms">${val}</span>
        </div>
        <span class="bar-label">${name}</span>
      </div>
    `;
  }).join('');
}

/**
 * Horizontal bars : requêtes par type
 */
function renderRequestsHBars() {
  const byType = { cleaning: 0, complaint: 0, food_order: 0 };
  for (const r of adminData.requests) {
    if (byType[r.request_type] !== undefined) byType[r.request_type]++;
  }

  const max = Math.max(1, ...Object.values(byType));
  const wrap = document.getElementById('hbars-requests');
  if (!wrap) return;

  wrap.innerHTML = Object.entries(byType).map(([type, val], i) => {
    const widthPct = (val / max) * 100;
    const label = type.replace('_', ' ');
    return `
      <div class="hbar-row">
        <span class="hbar-label">${label}</span>
        <div class="hbar-track">
          <div class="hbar-fill" style="--w:${widthPct}%; --d:${i * 200}ms"></div>
        </div>
        <span class="hbar-value">${val}</span>
      </div>
    `;
  }).join('');
}

/**
 * Status stack bar : répartition des réservations par statut
 */
function renderStatusStack() {
  const counts = {};
  for (const r of adminData.reservations) {
    const s = r.status || 'pending';
    counts[s] = (counts[s] || 0) + 1;
  }

  const total = Object.values(counts).reduce((s, v) => s + v, 0);
  const stack = document.getElementById('status-bar-stack');
  const legend = document.getElementById('status-legend');
  if (!stack) return;

  if (total === 0) {
    stack.innerHTML = '';
    legend.innerHTML = '<div class="admin-empty" style="padding:0.5rem">No reservations</div>';
    return;
  }

  const order = ['confirmed', 'active', 'completed', 'pending', 'in_progress', 'cancelled'];
  const colorMap = {
    confirmed:   '#2563EB',
    active:      '#16A34A',
    completed:   '#4D0E13',
    pending:     '#A8884E',
    in_progress: '#C8A49F',
    cancelled:   '#B91C1C',
  };
  const visible = order.filter(s => counts[s] > 0);

  stack.innerHTML = visible.map((s, i) => {
    const pct = (counts[s] / total) * 100;
    return `<div class="status-segment" data-status="${s}" style="--w:${pct}%; --d:${i * 150}ms" title="${s}: ${counts[s]}"></div>`;
  }).join('');

  legend.innerHTML = visible.map(s => `
    <div class="legend-row">
      <span class="legend-swatch" style="background:${colorMap[s]}"></span>
      <span class="legend-name">${s.replace('_', ' ')}</span>
      <span class="legend-value">${counts[s]}</span>
    </div>
  `).join('');
}

/**
 * Anime un compteur de 0 jusqu'à `target` sur ~1.2s
 * @param {string} id     - ID de l'élément à animer
 * @param {number} target - Valeur finale
 * @param {string} suffix - Suffixe à coller (" DT", "%", etc.)
 */
function animateCount(id, target, suffix = '') {
  const el = document.getElementById(id);
  if (!el) return;
  const duration = 1200;
  const start    = performance.now();
  const startVal = 0;

  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    // easing : cubic out
    const eased = 1 - Math.pow(1 - t, 3);
    const value = Math.round(startVal + (target - startVal) * eased);
    el.textContent = formatNum(value) + suffix;
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = formatNum(target) + suffix;
  }
  requestAnimationFrame(step);
}

// ════════════════════════════════════════════════════════════════
// ONGLET 2 : RÉSERVATIONS — renderReservations()
// Équivalent de _ReservationsTab dans admin_dashboard.dart
// ════════════════════════════════════════════════════════════════
function renderReservations() {
  const list = document.getElementById('reservations-list');

  if (adminData.reservations.length === 0) {
    list.innerHTML = '<div class="admin-empty">No reservations found</div>';
    showPanel('reservations');
    return;
  }

  list.innerHTML = adminData.reservations.map(r => {
    // Nom complet de l'invité (depuis le join profiles)
    const profile  = r.profiles || {};
    const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Unknown';

    // Dates ou infos selon le type de réservation
    const dateInfo = r.reservation_type === 'room'
      ? `${r.check_in || ''} → ${r.check_out || ''}`
      : `${r.booking_date || ''} (${r.persons || 0} pers.)`;

    return `
      <div class="res-card">
        <div class="res-card-header">
          <div>
            <div class="res-hotel">${r.hotel_name || '—'} — ${r.service_name || '—'}</div>
          </div>
          ${statusBadge(r.status)}
        </div>
        <div class="res-guest">${fullName} • CIN: ${profile.cin || '—'}</div>
        <div class="res-footer">
          <span class="res-dates">${dateInfo}</span>
          <span class="res-price">${formatNum(r.total_price)} DT</span>
        </div>
      </div>
    `;
  }).join('');

  showPanel('reservations');
}

// ════════════════════════════════════════════════════════════════
// ONGLET 3 : SMART ROOMS — renderSmartRooms()
// Équivalent de _SmartRoomsTab dans admin_dashboard.dart
// ════════════════════════════════════════════════════════════════
function renderSmartRooms() {
  const list = document.getElementById('smartrooms-list');

  if (adminData.smartRooms.length === 0) {
    list.innerHTML = '<div class="admin-empty">No active smart rooms</div>';
    showPanel('smartrooms');
    return;
  }

  list.innerHTML = adminData.smartRooms.map(r => {
    const profile  = r.profiles || {};
    const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Unknown';

    return `
      <div class="sr-card">
        <div class="sr-card-header">
          <span class="sr-room-name">Room ${r.room_number || '—'} — ${r.hotel_name || '—'}</span>
          <div class="sr-active-dot"></div>
        </div>
        <div class="sr-guest">${fullName} • CIN: ${profile.cin || '—'}</div>
        <div class="sr-chips">
          <span class="sr-chip">${r.temperature || '—'}°C</span>
          <span class="sr-chip">Light: ${r.light_on ? 'On' : 'Off'}</span>
          <span class="sr-chip">Blinds: ${r.blinds_open ? 'Open' : 'Closed'}</span>
          <span class="sr-chip">Mode: ${r.mode || 'normal'}</span>
        </div>
      </div>
    `;
  }).join('');

  showPanel('smartrooms');
}

// ════════════════════════════════════════════════════════════════
// ONGLET 4 : REQUESTS — renderRequests()
// Équivalent de _RequestsTab dans admin_dashboard.dart
// ════════════════════════════════════════════════════════════════
function renderRequests() {
  const list = document.getElementById('requests-list');

  if (adminData.requests.length === 0) {
    list.innerHTML = '<div class="admin-empty">No service requests</div>';
    showPanel('requests');
    return;
  }

  list.innerHTML = adminData.requests.map(r => {
    const profile  = r.profiles || {};
    const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Unknown';

    // Lettre selon le type de requête (sans emoji)
    const letters = { cleaning: 'C', complaint: 'X', food_order: 'F' };
    const icon  = letters[r.request_type] || '•';

    // Affichage des items de commande si c'est une commande de nourriture
    let itemsHtml = '';
    if (r.request_type === 'food_order' && r.items) {
      try {
        const items = typeof r.items === 'string' ? JSON.parse(r.items) : r.items;
        if (Array.isArray(items)) {
          itemsHtml = `<div class="req-details">${items.map(i => `${i.name} ×${i.qty}`).join(', ')}</div>`;
        }
      } catch { /* ignore JSON parse error */ }
    }

    // Date de création formatée
    const createdAt = r.created_at
      ? new Date(r.created_at).toLocaleString()
      : '—';

    return `
      <div class="req-card" id="req-${r.id}">
        <div class="req-icon-circle">${icon}</div>
        <div class="req-body">
          <div class="req-type">${(r.request_type || '').replace('_', ' ')}</div>
          <div class="req-subject">${r.subject || '(no subject)'}</div>
          <div class="req-guest">${fullName} • ${createdAt}</div>
          ${r.details ? `<div class="req-details">${r.details}</div>` : ''}
          ${itemsHtml}
          <div class="req-actions">
            ${statusBadge(r.status)}
            <!-- Boutons pour changer le statut -->
            ${r.status === 'pending' ? `
              <button class="req-action-btn in-progress"
                      onclick="updateRequest('${r.id}', 'in_progress')">
                Mark In Progress
              </button>
            ` : ''}
            ${r.status !== 'completed' && r.status !== 'cancelled' ? `
              <button class="req-action-btn complete"
                      onclick="updateRequest('${r.id}', 'completed')">
                Complete
              </button>
              <button class="req-action-btn cancel"
                      onclick="updateRequest('${r.id}', 'cancelled')">
                Cancel
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  showPanel('requests');
}

/**
 * Met à jour le statut d'une requête et recharge l'onglet
 * @param {string} id     - UUID de la requête
 * @param {string} status - Nouveau statut
 */
async function updateRequest(id, status) {
  try {
    await apiUpdateRequestStatus(id, status);

    // Mise à jour locale de la liste (évite un rechargement complet)
    const req = adminData.requests.find(r => r.id === id);
    if (req) req.status = status;
    renderRequests();

  } catch (e) {
    alert(`Failed to update request: ${e.message}`);
  }
}

// ════════════════════════════════════════════════════════════════
// ONGLET 5 : USERS — renderUsers()
// Équivalent de _UsersTab dans admin_dashboard.dart
// ════════════════════════════════════════════════════════════════
function renderUsers() {
  const list = document.getElementById('users-list');

  if (adminData.users.length === 0) {
    list.innerHTML = '<div class="admin-empty">No users found</div>';
    showPanel('users');
    return;
  }

  list.innerHTML = adminData.users.map(u => {
    const initial  = (u.first_name || '?')[0].toUpperCase();
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Unknown';
    const isAdmin  = u.is_admin === true;

    return `
      <div class="user-item">
        <!-- Avatar avec initiale et couleur selon le rôle -->
        <div class="user-avatar-circle ${isAdmin ? 'admin' : 'regular'}">
          ${initial}
        </div>
        <div class="user-info">
          <div class="user-name">${fullName}</div>
          <div class="user-cin">CIN: ${u.cin || '—'}</div>
        </div>
        ${isAdmin ? '<span class="admin-badge">ADMIN</span>' : ''}
      </div>
    `;
  }).join('');

  showPanel('users');
}

// ════════════════════════════════════════════════════════════════
// GESTION DE LA NAVIGATION PAR ONGLETS
// ════════════════════════════════════════════════════════════════

/**
 * Affiche un panneau et cache tous les autres
 * @param {string} tabId - "overview" | "reservations" | "smartrooms" | "requests" | "users"
 */
function showPanel(tabId) {
  // Cacher tous les panneaux
  document.querySelectorAll('.admin-panel').forEach(p => {
    p.style.display = 'none';
  });

  // Afficher le panneau actif
  const panel = document.getElementById(`panel-${tabId}`);
  if (panel) panel.style.display = 'block';
}

// ─── ÉTATS D'INTERFACE ─────────────────────────────────────────

function showLoading(show) {
  document.getElementById('admin-loading').style.display = show ? 'flex' : 'none';
  // Cacher tous les panneaux pendant le chargement
  if (show) document.querySelectorAll('.admin-panel').forEach(p => p.style.display = 'none');
}

function showError(msg) {
  const banner = document.getElementById('admin-error');
  document.getElementById('admin-error-msg').textContent = msg;
  banner.style.display = 'flex';
}

function hideError() {
  document.getElementById('admin-error').style.display = 'none';
}

// ─── VÉRIFICATION DE L'ACCÈS ADMIN ────────────────────────────
// Si l'utilisateur n'est pas connecté ou n'est pas admin → rediriger
async function checkAdminAccess() {
  // Initialiser le client Supabase
  const session = await db.auth.getSession();

  if (!session.data.session) {
    // Pas connecté → aller à l'accueil
    window.location.href = 'index.html';
    return false;
  }

  // Vérifier le profil
  const { data: profile } = await db
    .from('profiles')
    .select('is_admin')
    .eq('id', session.data.session.user.id)
    .single();

  if (!profile?.is_admin) {
    // Pas admin → aller à l'accueil
    window.location.href = 'index.html';
    return false;
  }

  return true;
}

// ════════════════════════════════════════════════════════════════
// INITIALISATION AU CHARGEMENT DU DOM (admin.html)
// ════════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {
  // 1. Vérifier l'accès admin
  const hasAccess = await checkAdminAccess();
  if (!hasAccess) return;

  // 2. Attacher les événements des onglets
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      // Mise à jour visuelle des onglets
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      // Changer d'onglet
      activeTab = tab.dataset.tab;
      renderActiveTab();
    });
  });

  // 3. Bouton de rafraîchissement
  document.getElementById('admin-refresh-btn').addEventListener('click', loadAdminData);

  // 4. Bouton de déconnexion
  document.getElementById('admin-logout-btn').addEventListener('click', async () => {
    await db.auth.signOut();
    window.location.href = 'index.html';
  });

  // 5. Bouton de réessai en cas d'erreur
  document.getElementById('admin-retry-btn').addEventListener('click', loadAdminData);

  // 6. Charger les données admin
  await loadAdminData();
});
