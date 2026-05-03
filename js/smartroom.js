/* ═══════════════════════════════════════════════════════════════
   SMARTROOM.JS — Gestion de l'état de la chambre intelligente
   Équivalent de lib/providers/smart_room_provider.dart (Flutter)
   
   Gère : lumière, température, stores, mode, synchronisation Supabase
   ═══════════════════════════════════════════════════════════════ */

// ─── ÉTAT GLOBAL DE LA SMART ROOM ─────────────────────────────
const SmartRoom = {
  lightOn:     true,
  temperature: 22,
  blindsOpen:  false,
  mode:        'night',
  smartRoomId: null,
  roomNumber:  '312',
  checkinTime: null,

  // Minuterie de "debounce" : évite d'envoyer trop de requêtes Supabase
  // quand l'utilisateur modifie rapidement la température
  _debounceTimer: null,

  // ── Réinitialisation (au moment du check-out) ────────────────
  reset() {
    this.lightOn     = true;
    this.temperature = 22;
    this.blindsOpen  = false;
    this.mode        = 'night';
    this.smartRoomId = null;
    this.roomNumber  = '312';
    this.checkinTime = null;
    clearTimeout(this._debounceTimer);
  },

  // ── Setters qui déclenchent la synchronisation ───────────────

  toggleLight() {
    this.lightOn = !this.lightOn;
    this._updateUI();
    this._sync();
  },

  setTemperature(t) {
    // Limites : entre 16°C et 30°C
    this.temperature = Math.max(16, Math.min(30, t));
    this._updateUI();
    this._sync();
  },

  toggleBlinds() {
    this.blindsOpen = !this.blindsOpen;
    this._updateUI();
    this._sync();
  },

  // ── Modes intelligents ───────────────────────────────────────
  // Identique à setMode() dans SmartRoomProvider Flutter
  setMode(m) {
    this.mode = m;
    switch (m) {
      case 'night':
        this.lightOn     = false;
        this.temperature = 20;
        this.blindsOpen  = false;
        break;
      case 'sleep':
        this.lightOn     = false;
        this.temperature = 19;
        this.blindsOpen  = false;
        break;
      case 'work':
        this.lightOn     = true;
        this.temperature = 22;
        this.blindsOpen  = true;
        break;
    }
    this._updateUI();
    this._sync();
  },

  // ── Mise à jour de l'interface Smart Room ───────────────────
  // Appelée à chaque changement d'état pour mettre à jour les éléments DOM
  _updateUI() {
    const tempDisplay   = document.getElementById('temp-display');
    const lightDisplay  = document.getElementById('light-display');
    const blindsDisplay = document.getElementById('blinds-display');
    const lightToggle   = document.getElementById('light-toggle');
    const blindsToggle  = document.getElementById('blinds-toggle');
    const infoTemp      = document.getElementById('info-temp');
    const infoMode      = document.getElementById('info-mode');

    if (tempDisplay)   tempDisplay.textContent   = `${this.temperature}°C`;
    if (lightDisplay)  lightDisplay.textContent  = this.lightOn ? 'On' : 'Off';
    if (blindsDisplay) blindsDisplay.textContent = this.blindsOpen ? 'Open' : 'Closed';
    if (lightToggle)   lightToggle.checked        = this.lightOn;
    if (blindsToggle)  blindsToggle.checked       = this.blindsOpen;
    if (infoTemp)      infoTemp.textContent       = `${this.temperature}°C`;
    if (infoMode)      infoMode.textContent       = this.mode.charAt(0).toUpperCase() + this.mode.slice(1);

    // Mise à jour des boutons de mode (active/inactive)
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === this.mode);
    });
  },

  // ── Synchronisation avec Supabase (avec debounce 500ms) ─────
  // Évite de surcharger l'API si l'utilisateur change la temp rapidement
  _sync() {
    if (!this.smartRoomId) return; // Pas de smart room active

    clearTimeout(this._debounceTimer);
    this._debounceTimer = setTimeout(async () => {
      try {
        await apiUpdateSmartRoom(this.smartRoomId, {
          light_on:    this.lightOn,
          temperature: this.temperature,
          blinds_open: this.blindsOpen,
          mode:        this.mode,
        });
      } catch {
        // Erreur silencieuse — les contrôles continuent de fonctionner hors ligne
        console.warn('Smart Room sync failed (offline mode)');
      }
    }, 500);
  }
};

// ─── INITIALISATION DE LA PAGE SMART ROOM ─────────────────────
// Attache tous les événements aux boutons et toggles du Smart Room
function initSmartRoomPage() {
  // ── Contrôle de la température ──────────────────────────────
  document.getElementById('temp-minus')
    ?.addEventListener('click', () => SmartRoom.setTemperature(SmartRoom.temperature - 1));

  document.getElementById('temp-plus')
    ?.addEventListener('click', () => SmartRoom.setTemperature(SmartRoom.temperature + 1));

  // ── Toggle de la lumière ─────────────────────────────────────
  document.getElementById('light-toggle')
    ?.addEventListener('change', () => SmartRoom.toggleLight());

  // ── Toggle des stores ────────────────────────────────────────
  document.getElementById('blinds-toggle')
    ?.addEventListener('change', () => SmartRoom.toggleBlinds());

  // ── Boutons de modes intelligents ────────────────────────────
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => SmartRoom.setMode(btn.dataset.mode));
  });

  // ── Boutons d'onglets (Controls / Requests / Info) ───────────
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;

      // Mise à jour des boutons d'onglets
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Affichage du bon panneau
      document.getElementById('tab-controls').style.display  = tabId === 'controls'  ? 'block' : 'none';
      document.getElementById('tab-requests').style.display  = tabId === 'requests'  ? 'block' : 'none';
      document.getElementById('tab-info').style.display      = tabId === 'info'      ? 'block' : 'none';
    });
  });

  // ── Sélecteur de type de requête (Cleaning / Complaint / Food) ──
  document.querySelectorAll('.req-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.type;

      // Boutons actifs
      document.querySelectorAll('.req-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Affichage du bon panneau de requête
      ['cleaning', 'complaint', 'food_order'].forEach(t => {
        const panel = document.getElementById(`req-panel-${t}`);
        if (panel) panel.style.display = t === type ? 'block' : 'none';
      });

      // Cache le message de succès si on change de type
      const successMsg = document.getElementById('req-success-msg');
      if (successMsg) successMsg.style.display = 'none';
    });
  });

  // ── Bouton de nettoyage ──────────────────────────────────────
  document.getElementById('cleaning-btn')
    ?.addEventListener('click', () => sendRoomServiceRequest('cleaning', {
      subject: 'Cleaning request'
    }));

  // ── Bouton de plainte ────────────────────────────────────────
  document.getElementById('complaint-btn')
    ?.addEventListener('click', () => {
      const subject = document.getElementById('complaint-subject').value.trim();
      const details = document.getElementById('complaint-details').value.trim();
      if (!subject) { alert('Please enter a subject.'); return; }
      sendRoomServiceRequest('complaint', { subject, details });
    });

  // ── Bouton commande de nourriture ─────────────────────────────
  document.getElementById('food-order-btn')
    ?.addEventListener('click', () => {
      // Récupère les items du panier depuis le DOM
      const cartItems = [];
      document.querySelectorAll('.food-item').forEach(el => {
        const qty = parseInt(el.dataset.qty || '0');
        if (qty > 0) {
          cartItems.push({
            name:  el.dataset.name,
            price: parseInt(el.dataset.price),
            qty
          });
        }
      });

      if (cartItems.length === 0) {
        alert('Please add items to your order.');
        return;
      }

      sendRoomServiceRequest('food_order', {
        subject: 'Food order',
        items:   cartItems
      });
    });

  // ── Boutons de check-out ─────────────────────────────────────
  document.getElementById('smartroom-checkout-btn')
    ?.addEventListener('click', () => Router.go('checkout'));

  document.getElementById('smartroom-checkout-btn-2')
    ?.addEventListener('click', () => Router.go('checkout'));

  // ── Génération du menu nourriture ────────────────────────────
  renderFoodMenu();

  // ── Mise à jour initiale de l'interface ──────────────────────
  SmartRoom._updateUI();
  updateSmartRoomHeader();
}

// ─── GÉNÉRATION DU MENU NOURRITURE ────────────────────────────
// Crée dynamiquement les éléments du menu à partir de FOOD_MENU (config.js)
function renderFoodMenu() {
  const menuEl = document.getElementById('food-menu');
  if (!menuEl) return;

  menuEl.innerHTML = FOOD_MENU.map((item, i) => `
    <div class="food-item" data-name="${item.name}" data-price="${item.price}" data-qty="0" id="food-item-${i}">
      <div>
        <div class="food-item-name">${item.name}</div>
        <div class="food-item-price">${item.price} DT</div>
      </div>
      <div class="food-item-controls">
        <button class="food-qty-btn" onclick="updateFoodQty(${i}, -1)">−</button>
        <span class="food-qty" id="food-qty-${i}">0</span>
        <button class="food-qty-btn" onclick="updateFoodQty(${i}, 1)">+</button>
      </div>
    </div>
  `).join('');
}

// ─── MISE À JOUR DE LA QUANTITÉ D'UN ITEM ─────────────────────
function updateFoodQty(index, delta) {
  const item = document.getElementById(`food-item-${index}`);
  const qtyEl = document.getElementById(`food-qty-${index}`);
  if (!item || !qtyEl) return;

  let qty = parseInt(item.dataset.qty || '0') + delta;
  qty = Math.max(0, qty);
  item.dataset.qty = qty;
  qtyEl.textContent = qty;

  updateCartSummary();
}

// ─── MISE À JOUR DU RÉSUMÉ DU PANIER ──────────────────────────
function updateCartSummary() {
  const cartSummary = document.getElementById('cart-summary');
  const cartItemsEl = document.getElementById('cart-items');
  const cartTotal   = document.getElementById('cart-total-amount');

  let total = 0;
  const lines = [];

  document.querySelectorAll('.food-item').forEach(el => {
    const qty = parseInt(el.dataset.qty || '0');
    if (qty > 0) {
      const price = parseInt(el.dataset.price);
      total += qty * price;
      lines.push(`<div class="price-line"><span>${el.dataset.name} ×${qty}</span><span>${qty * price} DT</span></div>`);
    }
  });

  if (lines.length > 0) {
    cartSummary.style.display = 'block';
    cartItemsEl.innerHTML = lines.join('');
    cartTotal.textContent = `${total} DT`;
  } else {
    cartSummary.style.display = 'none';
  }
}

// ─── ENVOI D'UNE REQUÊTE DE SERVICE ───────────────────────────
async function sendRoomServiceRequest(type, { subject = null, details = null, items = null } = {}) {
  if (!Auth.isLoggedIn || !Auth.user) {
    alert('Please sign in to send a request.');
    return;
  }

  // Désactivation des boutons pendant l'envoi
  const btn = document.getElementById(`${type.replace('_order','')}-btn`) ||
              document.getElementById('food-order-btn');
  if (btn) btn.disabled = true;

  try {
    await apiCreateRoomServiceRequest({
      user_id:       Auth.user.id,
      smart_room_id: SmartRoom.smartRoomId,
      request_type:  type,
      subject,
      details,
      items:         items ? JSON.stringify(items) : null,
      status:        'pending',
    });

    // Afficher le message de succès
    const msg = document.getElementById('req-success-msg');
    if (msg) {
      msg.style.display = 'block';
      setTimeout(() => { msg.style.display = 'none'; }, 3000);
    }

    // Réinitialiser les champs
    if (type === 'complaint') {
      document.getElementById('complaint-subject').value = '';
      document.getElementById('complaint-details').value = '';
    }
    if (type === 'food_order') {
      // Vider le panier
      document.querySelectorAll('.food-item').forEach(el => {
        el.dataset.qty = '0';
        const i = el.id.replace('food-item-', '');
        const qtyEl = document.getElementById(`food-qty-${i}`);
        if (qtyEl) qtyEl.textContent = '0';
      });
      updateCartSummary();
    }

  } catch (e) {
    alert(`Failed to send request: ${e.message}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ─── MISE À JOUR DE L'EN-TÊTE DE LA SMART ROOM ────────────────
function updateSmartRoomHeader() {
  const nameEl  = document.getElementById('smartroom-name');
  const hotelEl = document.getElementById('smartroom-hotel');
  const infoRoom = document.getElementById('info-room');
  const infoHotel = document.getElementById('info-hotel');
  const infoCheckin = document.getElementById('info-checkin-time');

  if (nameEl)  nameEl.textContent  = `Room ${SmartRoom.roomNumber}`;
  if (hotelEl) hotelEl.textContent = Auth.activeHotelName || 'Ophelia Hotel';
  if (infoRoom)  infoRoom.textContent  = SmartRoom.roomNumber;
  if (infoHotel) infoHotel.textContent = Auth.activeHotelName || 'Ophelia Hotel';
  if (infoCheckin && SmartRoom.checkinTime) {
    infoCheckin.textContent = new Date(SmartRoom.checkinTime).toLocaleString();
  }
}
