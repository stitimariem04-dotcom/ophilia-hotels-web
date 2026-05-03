/* ═══════════════════════════════════════════════════════════════
   APP.JS — Routeur SPA et logique de toutes les pages
   Équivalent de lib/screens/main_wrapper.dart + toutes les pages

   Ce fichier est chargé en dernier et orchestre toute l'application.
   Il gère :
   - Le routeur (navigation entre les pages)
   - L'affichage/masquage de la navbar
   - La logique de chaque page (Home, Hotel, Booking, Payment, etc.)
   ═══════════════════════════════════════════════════════════════ */

// ─── ÉTAT DE L'APPLICATION ─────────────────────────────────────
// Données partagées entre les pages (comme les variables de _MainWrapperState)
const AppState = {
  currentHotel:   null,    // HotelModel sélectionné
  currentService: null,    // ServiceModel sélectionné
  paymentData:    null,    // Données du formulaire de paiement
  activeFilter:   'all',   // Filtre de catégorie sur la page hôtel
};

// ─── ROUTEUR ──────────────────────────────────────────────────
// Contrôle quelle "page" (section) est visible
const Router = {
  // Pages qui masquent la navbar (fullscreen)
  FULLSCREEN_PAGES: ['smartroom', 'checkin', 'checkout', 'quiz'],

  /**
   * Navigue vers une page
   * @param {string} page - Nom de la page : 'home','hotel','signin','signup', etc.
   */
  go(page) {
    // Cacher toutes les pages
    document.querySelectorAll('.page').forEach(el => {
      el.style.display = 'none';
    });

    // Afficher la page cible
    const target = document.getElementById(`page-${page}`);
    if (target) {
      target.style.display = 'block';

      // Footer visible uniquement sur la home
      const footer = document.getElementById('site-footer');
      if (footer) footer.style.display = page === 'home' ? 'block' : 'none';

      // Gestion de la navbar : visible sauf pour les pages fullscreen
      const navbar = document.getElementById('navbar');
      if (this.FULLSCREEN_PAGES.includes(page)) {
        navbar.style.display = 'none';
      } else {
        navbar.style.display = 'flex';
        // Bouton "Home" visible sauf sur la page accueil
        const homeBtn = document.getElementById('nav-home-btn');
        if (homeBtn) homeBtn.style.display = page !== 'home' ? 'block' : 'none';
      }

      // Retourner au sommet de la page
      window.scrollTo(0, 0);
    }

    // Activer/désactiver la musique d'ambiance selon la page
    if (typeof Ambient !== 'undefined') Ambient.onPageChange(page);

    // Exécuter le code d'initialisation propre à cette page
    this._onPageEnter(page);
  },

  // Logique d'initialisation au moment où on arrive sur une page
  _onPageEnter(page) {
    switch (page) {
      case 'home':
        renderHomePage();
        break;
      case 'hotel':
        renderHotelPage();
        break;
      case 'roombook':
        renderRoomBookingPage();
        break;
      case 'servicebook':
        renderServiceBookingPage();
        break;
      case 'payment':
        renderPaymentPage();
        break;
      case 'signin':
        initSignInPage();
        break;
      case 'signup':
        initSignUpPage();
        break;
      case 'checkin':
        renderCheckinPage();
        break;
      case 'smartroom':
        initSmartRoomPage();
        updateSmartRoomHeader();
        SmartRoom._updateUI();
        break;
      case 'checkout':
        renderCheckoutPage();
        break;
      case 'quiz':
        renderQuizPage();
        break;
    }
  }
};

// ════════════════════════════════════════════════════════════════
// MUSIQUE D'AMBIANCE — boucle de 5s sur la page d'accueil
// ════════════════════════════════════════════════════════════════
const Ambient = {
  audio:        null,
  toggle:       null,
  loopDuration: 30,       // boucle de 30 secondes
  enabled:      true,     // état souhaité par l'utilisateur (par défaut on)
  ready:        false,    // un premier "play" autorisé a-t-il eu lieu ?

  init() {
    this.audio  = document.getElementById('ambient-audio');
    this.toggle = document.getElementById('music-toggle');
    if (!this.audio || !this.toggle) return;

    this.audio.volume = 0.35; // volume doux

    // Boucle 5s : à chaque mise à jour, si on dépasse 5s on revient à 0
    this.audio.addEventListener('timeupdate', () => {
      if (this.audio.currentTime >= this.loopDuration) {
        this.audio.currentTime = 0;
      }
    });

    // Restaurer la préférence sauvegardée
    const saved = localStorage.getItem('ambientMusic');
    if (saved === 'off') {
      this.enabled = false;
      this.toggle.classList.add('muted');
    }

    // Click sur le bouton : toggle on/off
    this.toggle.addEventListener('click', () => this.userToggle());

    // Première interaction utilisateur partout → autoriser la lecture
    const onFirstGesture = () => {
      this.ready = true;
      // Si on est sur la home et que la musique est activée, démarrer
      if (this.shouldPlay()) this.play();
      document.removeEventListener('pointerdown', onFirstGesture);
      document.removeEventListener('keydown', onFirstGesture);
    };
    document.addEventListener('pointerdown', onFirstGesture, { once: false });
    document.addEventListener('keydown',     onFirstGesture, { once: false });
  },

  shouldPlay() {
    // Active uniquement sur la home et si l'utilisateur le veut
    const homeVisible = document.getElementById('page-home')?.style.display !== 'none';
    return this.enabled && homeVisible && this.ready;
  },

  // Réagir à un changement de page
  onPageChange(page) {
    if (!this.audio) return;
    if (page === 'home') {
      this.toggle.style.display = 'flex';
      if (this.shouldPlay()) this.play();
    } else {
      this.toggle.style.display = 'none';
      this.pause();
    }
  },

  userToggle() {
    this.enabled = !this.enabled;
    this.toggle.classList.toggle('muted', !this.enabled);
    localStorage.setItem('ambientMusic', this.enabled ? 'on' : 'off');
    if (this.enabled) {
      this.ready = true; // ce click compte comme interaction utilisateur
      this.play();
    } else {
      this.pause();
    }
  },

  play() {
    if (!this.audio) return;
    const p = this.audio.play();
    if (p && p.catch) p.catch(() => { /* autoplay refusé : on attend une interaction */ });
  },

  pause() {
    if (this.audio) this.audio.pause();
  },
};

// Rejoue les animations "reveal" en réinitialisant la classe
function replayReveals(rootEl) {
  const root = rootEl || document;
  const els = root.querySelectorAll('.reveal');
  els.forEach(el => {
    el.classList.remove('revealed');
    // force un reflow pour relancer l'animation
    void el.offsetWidth;
    el.classList.add('revealed');
  });
}

// ════════════════════════════════════════════════════════════════
// PAGE ACCUEIL — renderHomePage()
// Équivalent de home_screen.dart
// ════════════════════════════════════════════════════════════════
function renderHomePage() {
  const grid = document.getElementById('hotels-grid');
  if (!grid) return;

  // Affiche le footer (caché sur les autres pages)
  const footer = document.getElementById('site-footer');
  if (footer) footer.style.display = 'block';

  // Génère les cartes des 3 hôtels depuis HOTELS (config.js)
  grid.innerHTML = HOTELS.map(hotel => {
    const colors = HOTEL_COLORS[hotel.id];
    return `
      <div class="hotel-card reveal" style="--d:${HOTELS.indexOf(hotel) * 150}ms" onclick="selectHotel('${hotel.id}')">
        <div class="hotel-card-img" style="background-image: url('${colors.cover}'); background-size: cover; background-position: center;">
          <div class="card-rating">★ ${hotel.rating}</div>
        </div>
        <div class="hotel-card-body">
          <div class="hotel-card-name">${hotel.name}</div>
          <div class="hotel-card-location">📍 ${hotel.location}</div>
          <div class="hotel-card-desc">${hotel.description}</div>
          <div class="hotel-card-cta">DISCOVER →</div>
        </div>
      </div>
    `;
  }).join('');

  // Lancer les animations d'apparition
  setTimeout(() => replayReveals(document.getElementById('page-home')), 30);
}

// Sélectionner un hôtel et aller sur la page de détail
function selectHotel(hotelId) {
  AppState.currentHotel = HOTELS.find(h => h.id === hotelId);
  AppState.activeFilter = 'all';
  Router.go('hotel');
}

// ════════════════════════════════════════════════════════════════
// PAGE DÉTAIL HÔTEL — renderHotelPage()
// Équivalent de hotel_detail_screen.dart
// ════════════════════════════════════════════════════════════════
function renderHotelPage() {
  const hotel = AppState.currentHotel;
  if (!hotel) { Router.go('home'); return; }

  const colors = HOTEL_COLORS[hotel.id];

  // En-tête de l'hôtel
  document.getElementById('hotel-detail-name').textContent     = hotel.name;
  document.getElementById('hotel-detail-location').textContent = hotel.location;
  document.getElementById('hotel-detail-desc').textContent     = hotel.description;
  document.getElementById('hotel-rating-badge').textContent    = `★ ${hotel.rating} / 5`;

  // Fond de l'en-tête : image de couverture nette (sans filtre)
  document.getElementById('hotel-hero-bg').style.cssText =
    `background-image: url('${colors.cover}'); background-size: cover; background-position: center;`;

  // Génération des filtres de catégories
  const categories = ['all', ...new Set(hotel.services.map(s => s.category))];
  const filterTabs = document.getElementById('hotel-filter-tabs');
  filterTabs.innerHTML = categories.map(cat => `
    <button class="filter-tab ${cat === AppState.activeFilter ? 'active' : ''}"
            onclick="filterServices('${cat}')">
      ${cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
    </button>
  `).join('');

  // Affichage des services filtrés
  renderServicesGrid(hotel, AppState.activeFilter);

  // Bouton retour
  document.getElementById('hotel-back-btn').onclick = () => Router.go('home');

  // Cacher le footer sur les pages internes (visible uniquement sur la home)
  const footer = document.getElementById('site-footer');
  if (footer) footer.style.display = 'none';

  setTimeout(() => replayReveals(document.getElementById('page-hotel')), 30);
}

// Filtre les services par catégorie
function filterServices(category) {
  AppState.activeFilter = category;
  // Mise à jour de l'onglet actif
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.classList.toggle('active', tab.textContent.trim() === (
      category === 'all' ? 'All' : category.charAt(0).toUpperCase() + category.slice(1)
    ));
  });
  renderServicesGrid(AppState.currentHotel, category);
}

// Génère la grille des services
function renderServicesGrid(hotel, filter) {
  const grid = document.getElementById('services-grid');
  const services = filter === 'all'
    ? hotel.services
    : hotel.services.filter(s => s.category === filter);

  grid.innerHTML = services.map((service, i) => `
    <div class="service-card reveal" style="--d:${i * 80}ms" onclick="selectService('${service.id}')">
      ${service.image ? `<div class="service-card-img" style="background-image: url('${service.image}')"></div>` : ''}
      <div class="service-card-body">
        <div class="service-card-header">
          <span class="service-category">${service.category}</span>
        </div>
        <div class="service-name">${service.name}</div>
        <div class="service-desc">${service.description}</div>
        <div class="service-footer">
          <span class="service-price">
            ${formatNum(service.price)} DT${service.bookable === 'room' ? '/night' : '/pers'}
          </span>
          <button class="service-book-btn">BOOK</button>
        </div>
      </div>
    </div>
  `).join('');

  setTimeout(() => replayReveals(grid), 20);
}

// Sélectionner un service et aller vers la bonne page de réservation
function selectService(serviceId) {
  const service = AppState.currentHotel.services.find(s => s.id === serviceId);
  AppState.currentService = service;

  if (!Auth.isLoggedIn) {
    // Pas connecté → aller à l'inscription
    Router.go('signup');
    return;
  }

  if (service.bookable === 'room') {
    Router.go('roombook');
  } else {
    Router.go('servicebook');
  }
}

// ════════════════════════════════════════════════════════════════
// PAGE RÉSERVATION CHAMBRE — renderRoomBookingPage()
// Équivalent de room_booking_screen.dart
// ════════════════════════════════════════════════════════════════
function renderRoomBookingPage() {
  const hotel   = AppState.currentHotel;
  const service = AppState.currentService;
  if (!hotel || !service) { Router.go('home'); return; }

  // Résumé du service
  document.getElementById('roombook-summary').innerHTML = `
    ${service.image ? `<div class="summary-img" style="background-image: url('${service.image}')"></div>` : ''}
    <div class="service-summary-name">${service.name}</div>
    <div class="hotel-card-location">${hotel.name}</div>
    <div class="service-summary-price">${formatNum(service.price)} DT/night</div>
  `;

  // Date minimale = aujourd'hui + 1 jour
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split('T')[0];

  document.getElementById('checkin-date').min    = minDate;
  document.getElementById('checkin-date').value  = '';
  document.getElementById('checkout-date').min   = minDate;
  document.getElementById('checkout-date').value = '';

  // Réinitialisation des compteurs
  document.getElementById('adults-count').textContent   = '2';
  document.getElementById('children-count').textContent = '0';
  document.getElementById('sport-check').checked = false;
  document.getElementById('spa-check').checked   = false;
  document.getElementById('price-summary').style.display = 'none';

  // Chips de formule
  const formulaKeys = Object.keys(FORMULA_PRICES);
  document.getElementById('formula-chips').innerHTML = formulaKeys.map(f => `
    <span class="chip ${f === 'All Inclusive' ? 'active' : ''}"
          onclick="selectFormula('${f}', this)">${f}</span>
  `).join('');

  // Compteurs adultes
  document.getElementById('adults-minus').onclick = () => {
    const el = document.getElementById('adults-count');
    el.textContent = Math.max(1, parseInt(el.textContent) - 1);
    updateRoomPrice();
  };
  document.getElementById('adults-plus').onclick = () => {
    const el = document.getElementById('adults-count');
    el.textContent = Math.min(10, parseInt(el.textContent) + 1);
    updateRoomPrice();
  };

  // Compteurs enfants
  document.getElementById('children-minus').onclick = () => {
    const el = document.getElementById('children-count');
    el.textContent = Math.max(0, parseInt(el.textContent) - 1);
    updateRoomPrice();
  };
  document.getElementById('children-plus').onclick = () => {
    const el = document.getElementById('children-count');
    el.textContent = Math.min(10, parseInt(el.textContent) + 1);
    updateRoomPrice();
  };

  // Changements de date
  document.getElementById('checkin-date').onchange  = updateRoomPrice;
  document.getElementById('checkout-date').onchange = updateRoomPrice;

  // Extras
  document.getElementById('sport-check').onchange = updateRoomPrice;
  document.getElementById('spa-check').onchange   = updateRoomPrice;

  // Bouton retour
  document.getElementById('roombook-back-btn').onclick = () => Router.go('hotel');

  // Bouton paiement
  document.getElementById('roombook-pay-btn').onclick = proceedRoomPayment;
}

// Sélectionner une formule (chips)
function selectFormula(formula, el) {
  document.querySelectorAll('#formula-chips .chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  updateRoomPrice();
}

// Calcule et affiche le prix de la réservation chambre
function updateRoomPrice() {
  const ci = new Date(document.getElementById('checkin-date').value);
  const co = new Date(document.getElementById('checkout-date').value);
  const adults   = parseInt(document.getElementById('adults-count').textContent);
  const children = parseInt(document.getElementById('children-count').textContent);
  const formula  = document.querySelector('#formula-chips .chip.active')?.textContent || 'All Inclusive';
  const sport    = document.getElementById('sport-check').checked;
  const spa      = document.getElementById('spa-check').checked;

  if (isNaN(ci) || isNaN(co) || co <= ci) {
    document.getElementById('price-summary').style.display = 'none';
    return;
  }

  const nights  = Math.round((co - ci) / (1000 * 60 * 60 * 24));
  const persons = adults + children;
  const fPrice  = FORMULA_PRICES[formula] || 0;
  const perNight = AppState.currentService.price;

  // Construction des lignes de prix
  const lines = [];
  lines.push({ label: `Room (${nights} nights × ${formatNum(perNight)} DT)`, amount: nights * perNight });
  if (fPrice > 0)
    lines.push({ label: `${formula} (${nights}n × ${persons}p × ${fPrice} DT)`, amount: nights * persons * fPrice });
  if (sport)
    lines.push({ label: `Sport (${persons} pers × 800 DT)`, amount: persons * 800 });
  if (spa)
    lines.push({ label: `Spa (${persons} pers × 1,200 DT)`, amount: persons * 1200 });

  const total = calcRoomTotal({ perNight, nights, adults, children, formula, sport, spa });

  // Affichage
  document.getElementById('price-summary').style.display = 'block';
  document.getElementById('price-lines').innerHTML =
    lines.map(l => `<div class="price-line"><span>${l.label}</span><span>${formatNum(l.amount)} DT</span></div>`).join('');
  document.getElementById('price-total').textContent = `${formatNum(total)} DT`;
  document.getElementById('roombook-pay-btn').textContent = `PROCEED TO PAYMENT — ${formatNum(total)} DT`;
}

// Aller au paiement pour une chambre
function proceedRoomPayment() {
  const ci = document.getElementById('checkin-date').value;
  const co = document.getElementById('checkout-date').value;
  if (!ci || !co || new Date(co) <= new Date(ci)) {
    alert('Please select valid check-in and check-out dates.');
    return;
  }

  const adults   = parseInt(document.getElementById('adults-count').textContent);
  const children = parseInt(document.getElementById('children-count').textContent);
  const formula  = document.querySelector('#formula-chips .chip.active')?.textContent || 'All Inclusive';
  const sport    = document.getElementById('sport-check').checked;
  const spa      = document.getElementById('spa-check').checked;
  const nights   = Math.round((new Date(co) - new Date(ci)) / (1000 * 60 * 60 * 24));
  const total    = calcRoomTotal({
    perNight: AppState.currentService.price,
    nights, adults, children, formula, sport, spa
  });

  AppState.paymentData = {
    type:             'room',
    hotel:            AppState.currentHotel.name,
    hotel_id:         AppState.currentHotel.id,
    service:          AppState.currentService.name,
    service_id:       AppState.currentService.id,
    service_category: AppState.currentService.category,
    price:            total,
    check_in:         ci,
    check_out:        co,
    adults,
    children,
    formula,
    sport,
    spa,
    nights,
  };

  Router.go('payment');
}

// ════════════════════════════════════════════════════════════════
// PAGE RÉSERVATION SERVICE — renderServiceBookingPage()
// Équivalent de service_booking_screen.dart
// ════════════════════════════════════════════════════════════════
function renderServiceBookingPage() {
  const hotel   = AppState.currentHotel;
  const service = AppState.currentService;
  if (!hotel || !service) { Router.go('home'); return; }

  // Résumé
  document.getElementById('servicebook-summary').innerHTML = `
    ${service.image ? `<div class="summary-img" style="background-image: url('${service.image}')"></div>` : ''}
    <div class="service-summary-name">${service.name}</div>
    <div class="hotel-card-location">${hotel.name}</div>
    <div class="service-summary-price">${formatNum(service.price)} DT/pers</div>
  `;

  // Date minimale
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById('service-booking-date').min   = tomorrow.toISOString().split('T')[0];
  document.getElementById('service-booking-date').value = '';
  document.getElementById('service-persons-count').textContent = '1';

  // Mise à jour du prix quand les données changent
  const updateServicePrice = () => {
    const persons = parseInt(document.getElementById('service-persons-count').textContent);
    const total = service.price * persons;
    document.getElementById('service-price-total').textContent = `${formatNum(total)} DT`;
    document.getElementById('servicebook-pay-btn').textContent = `PROCEED TO PAYMENT — ${formatNum(total)} DT`;
  };

  document.getElementById('service-persons-minus').onclick = () => {
    const el = document.getElementById('service-persons-count');
    el.textContent = Math.max(1, parseInt(el.textContent) - 1);
    updateServicePrice();
  };
  document.getElementById('service-persons-plus').onclick = () => {
    const el = document.getElementById('service-persons-count');
    el.textContent = Math.min(20, parseInt(el.textContent) + 1);
    updateServicePrice();
  };

  updateServicePrice();

  // Bouton retour
  document.getElementById('servicebook-back-btn').onclick = () => Router.go('hotel');

  // Bouton paiement
  document.getElementById('servicebook-pay-btn').onclick = () => {
    const date    = document.getElementById('service-booking-date').value;
    const persons = parseInt(document.getElementById('service-persons-count').textContent);
    if (!date) { alert('Please select a booking date.'); return; }

    AppState.paymentData = {
      type:             'service',
      hotel:            hotel.name,
      hotel_id:         hotel.id,
      service:          service.name,
      service_id:       service.id,
      service_category: service.category,
      price:            service.price * persons,
      booking_date:     date,
      persons,
    };
    Router.go('payment');
  };
}

// ════════════════════════════════════════════════════════════════
// PAGE PAIEMENT — renderPaymentPage()
// Équivalent de payment_screen.dart
// ════════════════════════════════════════════════════════════════
function renderPaymentPage() {
  const data = AppState.paymentData;
  if (!data) { Router.go('home'); return; }

  // Réinitialiser les vues
  document.getElementById('payment-form-view').style.display    = 'block';
  document.getElementById('payment-success-view').style.display = 'none';
  document.getElementById('payment-error').style.display        = 'none';

  // Afficher le total
  document.getElementById('payment-total').textContent = `${formatNum(data.price)} DT`;
  document.getElementById('pay-btn').textContent = `PAY ${formatNum(data.price)} DT`;

  // Effacer les champs
  ['card-name', 'card-number', 'card-expiry', 'card-cvv'].forEach(id => {
    document.getElementById(id).value = '';
  });

  // Formatage automatique du numéro de carte (XXXX XXXX XXXX XXXX)
  document.getElementById('card-number').oninput = (e) => {
    let v = e.target.value.replace(/\D/g, '').substring(0, 16);
    e.target.value = v.replace(/(.{4})/g, '$1 ').trim();
  };

  // Formatage automatique de la date d'expiration (MM/YY)
  document.getElementById('card-expiry').oninput = (e) => {
    let v = e.target.value.replace(/\D/g, '').substring(0, 4);
    if (v.length >= 2) v = v.substring(0, 2) + '/' + v.substring(2);
    e.target.value = v;
  };

  // Bouton retour
  document.getElementById('payment-back-btn').onclick = () => {
    Router.go(data.type === 'room' ? 'roombook' : 'servicebook');
  };

  // Bouton paiement
  document.getElementById('pay-btn').onclick = processPayment;
}

// Traitement du paiement
async function processPayment() {
  const name   = document.getElementById('card-name').value.trim();
  const card   = document.getElementById('card-number').value.replace(/\s/g, '');
  const expiry = document.getElementById('card-expiry').value.trim();
  const cvv    = document.getElementById('card-cvv').value.trim();

  // Validation simple
  if (!name || card.length < 16 || expiry.length < 5 || cvv.length < 3) {
    showPaymentError('Please fill in all card details correctly.');
    return;
  }

  if (!Auth.isLoggedIn || !Auth.user) {
    showPaymentError('Please sign in to complete payment.');
    return;
  }

  // Désactiver le bouton et afficher le chargement
  const btn = document.getElementById('pay-btn');
  btn.disabled = true;
  btn.textContent = 'Processing...';
  document.getElementById('payment-error').style.display = 'none';

  const data = AppState.paymentData;
  const isRoom = data.type === 'room';

  // Construction du payload de réservation (identique à payment_screen.dart)
  const payload = {
    user_id:           Auth.user.id,
    hotel_id:          data.hotel_id,
    hotel_name:        data.hotel,
    service_id:        data.service_id,
    service_name:      data.service,
    service_category:  data.service_category,
    reservation_type:  data.type,
    total_price:       data.price,
    status:            'confirmed',
  };

  if (isRoom) {
    Object.assign(payload, {
      check_in:      data.check_in,
      check_out:     data.check_out,
      adults:        data.adults,
      children:      data.children,
      formula:       data.formula,
      sport_package: data.sport,
      spa_package:   data.spa,
      nights:        data.nights,
    });
  } else {
    Object.assign(payload, {
      booking_date: data.booking_date,
      persons:      data.persons,
    });
  }

  let reservationId = null;
  let errorNote = null;

  try {
    reservationId = await apiCreateReservation(payload);
  } catch (e) {
    errorNote = `Payment saved locally but not synced: ${e.message}`;
  }

  // Passer en mode "succès"
  document.getElementById('payment-form-view').style.display    = 'none';
  document.getElementById('payment-success-view').style.display = 'flex';

  // Message de confirmation
  document.getElementById('payment-success-sub').textContent =
    isRoom ? 'QR Code sent to your email for check-in' : 'Confirmation saved to the database';

  if (errorNote) {
    const errNote = document.getElementById('payment-error-note');
    errNote.textContent = errorNote;
    errNote.style.display = 'block';
  }

  // Si c'est une chambre → activer le séjour
  if (isRoom) {
    Auth.setActiveStay(true, reservationId, data.hotel);
  }

  // Bouton "Back to Home"
  document.getElementById('payment-home-btn').onclick = () => {
    AppState.paymentData = null;
    Router.go('home');
  };
}

function showPaymentError(msg) {
  const el = document.getElementById('payment-error');
  el.textContent     = msg;
  el.style.display   = 'block';
}

// ════════════════════════════════════════════════════════════════
// PAGE SIGN IN — initSignInPage()
// Équivalent de sign_in_screen.dart
// ════════════════════════════════════════════════════════════════
function initSignInPage() {
  // Réinitialiser les champs
  document.getElementById('signin-cin').value = '';
  document.getElementById('signin-pw').value  = '';
  document.getElementById('signin-error').style.display = 'none';

  // Bouton Sign In
  document.getElementById('signin-btn').onclick = async () => {
    const cin      = document.getElementById('signin-cin').value.trim();
    const password = document.getElementById('signin-pw').value;

    // Validation
    if (!cin || !password) {
      showSignInError('Please enter your CIN and password.');
      return;
    }
    if (cin !== 'admin' && !/^\d{8}$/.test(cin)) {
      showSignInError('CIN must be exactly 8 digits.');
      return;
    }

    document.getElementById('signin-btn').disabled = true;
    document.getElementById('signin-btn').textContent = 'Signing in...';

    const ok = await Auth.signIn(cin, password);

    document.getElementById('signin-btn').disabled = false;
    document.getElementById('signin-btn').textContent = 'SIGN IN';

    if (!ok) {
      showSignInError(Auth.error || 'Invalid credentials.');
    } else if (!Auth.isAdmin) {
      Router.go('home');
    }
    // Si admin → redirection gérée dans Auth.signIn()
  };

  // Lien "No account? Sign Up"
  document.getElementById('go-signup').onclick = () => Router.go('signup');
}

function showSignInError(msg) {
  const el = document.getElementById('signin-error');
  el.textContent   = msg;
  el.style.display = 'block';
}

// ════════════════════════════════════════════════════════════════
// PAGE SIGN UP — initSignUpPage()
// Équivalent de sign_up_screen.dart
// ════════════════════════════════════════════════════════════════
function initSignUpPage() {
  // Réinitialiser
  ['signup-cin','signup-first','signup-last','signup-address','signup-pw','signup-pw2'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('signup-dob').value = '';
  document.getElementById('signup-error').style.display = 'none';

  // Bouton Submit
  document.getElementById('signup-btn').onclick = async () => {
    const cin    = document.getElementById('signup-cin').value.trim();
    const first  = document.getElementById('signup-first').value.trim();
    const last   = document.getElementById('signup-last').value.trim();
    const addr   = document.getElementById('signup-address').value.trim();
    const dob    = document.getElementById('signup-dob').value;
    const pw     = document.getElementById('signup-pw').value;
    const pw2    = document.getElementById('signup-pw2').value;

    // Validations identiques à Flutter
    if (!/^\d{8}$/.test(cin)) {
      showSignUpError('CIN must be exactly 8 digits.'); return;
    }
    if (!first || !last) {
      showSignUpError('Please enter your full name.'); return;
    }
    if (pw.length < 6) {
      showSignUpError('Password must be at least 6 characters.'); return;
    }
    if (pw !== pw2) {
      showSignUpError('Passwords do not match.'); return;
    }

    document.getElementById('signup-btn').disabled = true;
    document.getElementById('signup-btn').textContent = 'Creating account...';

    const ok = await Auth.signUp({
      cin,
      first_name:    first,
      last_name:     last,
      address:       addr || null,
      date_of_birth: dob || null,
      password:      pw,
    });

    document.getElementById('signup-btn').disabled = false;
    document.getElementById('signup-btn').textContent = 'SUBMIT';

    if (!ok) {
      showSignUpError(Auth.error || 'Registration failed.');
    } else {
      Router.go('home');
    }
  };

  // Bouton Reset
  document.getElementById('signup-reset-btn').onclick = () => {
    ['signup-cin','signup-first','signup-last','signup-address','signup-pw','signup-pw2'].forEach(id => {
      document.getElementById(id).value = '';
    });
    document.getElementById('signup-dob').value = '';
    document.getElementById('signup-error').style.display = 'none';
  };

  // Lien "Have an account?"
  document.getElementById('go-signin').onclick = () => Router.go('signin');
}

function showSignUpError(msg) {
  const el = document.getElementById('signup-error');
  el.textContent   = msg;
  el.style.display = 'block';
}

// ════════════════════════════════════════════════════════════════
// PAGE CHECK-IN — renderCheckinPage()
// Équivalent de check_in_screen.dart
// ════════════════════════════════════════════════════════════════
function renderCheckinPage() {
  // Réinitialiser les vues
  document.getElementById('checkin-scan-view').style.display    = 'flex';
  document.getElementById('checkin-success-view').style.display = 'none';
  document.getElementById('checkin-error').style.display        = 'none';

  document.getElementById('checkin-scan-btn').onclick = async () => {
    const btn = document.getElementById('checkin-scan-btn');
    btn.disabled    = true;
    btn.textContent = 'Processing...';
    document.getElementById('checkin-error').style.display = 'none';

    // Simulation du scan QR (délai de 2.5 secondes comme dans Flutter)
    await new Promise(res => setTimeout(res, 2500));

    if (!Auth.isLoggedIn || !Auth.user) {
      showCheckinError('Please sign in first.');
      btn.disabled = false;
      btn.textContent = 'SCAN QR CODE';
      return;
    }

    try {
      // Génération d'un numéro de chambre aléatoire entre 101 et 500
      const roomNumber = String(101 + Math.floor(Math.random() * 399));

      // Activation de la Smart Room dans Supabase
      const smartRoomId = await apiActivateSmartRoom({
        user_id:        Auth.user.id,
        reservation_id: Auth.activeReservationId,
        room_number:    roomNumber,
        hotel_name:     Auth.activeHotelName || 'Ophelia Hotel',
        light_on:       SmartRoom.lightOn,
        temperature:    SmartRoom.temperature,
        blinds_open:    SmartRoom.blindsOpen,
        mode:           SmartRoom.mode,
        is_active:      true,
      });

      // Mise à jour de l'état local
      SmartRoom.smartRoomId = smartRoomId;
      SmartRoom.roomNumber  = roomNumber;
      SmartRoom.checkinTime = new Date().toISOString();

      // Mettre à jour le statut de la réservation → "active"
      if (Auth.activeReservationId) {
        await apiUpdateReservationStatus(Auth.activeReservationId, 'active');
      }

      // Afficher l'écran de succès
      document.getElementById('checkin-scan-view').style.display    = 'none';
      document.getElementById('checkin-success-view').style.display = 'flex';
      document.getElementById('checkin-room-info').textContent =
        `Room ${roomNumber} — ${Auth.activeHotelName || 'Ophelia Hotel'}`;

      // Bouton "Enter Smart Room"
      document.getElementById('checkin-continue-btn').onclick = () => Router.go('smartroom');

    } catch (e) {
      showCheckinError(`Failed to activate smart room: ${e.message}`);
      btn.disabled = false;
      btn.textContent = 'SCAN QR CODE';
    }
  };
}

function showCheckinError(msg) {
  const el = document.getElementById('checkin-error');
  el.textContent   = msg;
  el.style.display = 'block';
}

// ════════════════════════════════════════════════════════════════
// PAGE CHECK-OUT — renderCheckoutPage()
// Équivalent de check_out_screen.dart
// ════════════════════════════════════════════════════════════════
function renderCheckoutPage() {
  document.getElementById('checkout-scan-view').style.display    = 'flex';
  document.getElementById('checkout-success-view').style.display = 'none';
  document.getElementById('checkout-error').style.display        = 'none';

  document.getElementById('checkout-scan-btn').onclick = async () => {
    const btn = document.getElementById('checkout-scan-btn');
    btn.disabled    = true;
    btn.textContent = 'Processing...';

    // Simulation du scan (2 secondes)
    await new Promise(res => setTimeout(res, 2000));

    let errorNote = null;

    try {
      // Désactiver la Smart Room dans Supabase
      if (SmartRoom.smartRoomId) {
        await apiDeactivateSmartRoom(SmartRoom.smartRoomId);
      }

      // Mettre le statut de la réservation à "completed"
      if (Auth.activeReservationId) {
        await apiUpdateReservationStatus(Auth.activeReservationId, 'completed');
      }

    } catch (e) {
      errorNote = `Checkout sync failed: ${e.message}`;
    }

    // Réinitialiser les états
    SmartRoom.reset();
    Auth.setActiveStay(false);

    // Afficher l'écran de succès
    document.getElementById('checkout-scan-view').style.display    = 'none';
    document.getElementById('checkout-success-view').style.display = 'flex';

    if (errorNote) {
      const el = document.getElementById('checkout-error-note');
      el.textContent   = errorNote;
      el.style.display = 'block';
    }

    // Bouton "Share your experience" → quiz de satisfaction
    document.getElementById('checkout-quiz-btn').onclick = () => {
      Router.go('quiz');
    };
  };
}

// ════════════════════════════════════════════════════════════════
// PAGE QUIZ DE SATISFACTION — renderQuizPage()
// 5 questions, chaque réponse vaut : Perfect=1★, Not bad=0.5★, Bad=0
// ════════════════════════════════════════════════════════════════
const QUIZ_QUESTIONS = [
  "How would you rate your overall stay?",
  "How would you rate the comfort and cleanliness of your room?",
  "How did you find the Smart Room experience?",
  "How would you rate the welcome and professionalism of our team?",
  "How was your dining experience at the hotel?",
];

const QUIZ_OPTIONS = [
  { label: 'Perfect',  value: 1.0 },
  { label: 'Not bad',  value: 0.5 },
  { label: 'Poor',     value: 0.0 },
];

const QuizState = {
  answers: [],   // valeur sélectionnée (1, 0.5, 0 ou null) par question
};

function renderQuizPage() {
  // Réinitialiser
  QuizState.answers = QUIZ_QUESTIONS.map(() => null);
  document.getElementById('quiz-form-view').style.display   = 'block';
  document.getElementById('quiz-result-view').style.display = 'none';
  updateQuizProgress();

  // Construire les questions
  const container = document.getElementById('quiz-questions');
  container.innerHTML = QUIZ_QUESTIONS.map((q, qi) => `
    <div class="quiz-question reveal" style="--d:${qi * 100}ms" data-q="${qi}">
      <div class="quiz-q-number">Question ${qi + 1} / 5</div>
      <p class="quiz-q-text">${q}</p>
      <div class="quiz-options">
        ${QUIZ_OPTIONS.map((opt, oi) => `
          <button class="quiz-option" data-q="${qi}" data-v="${opt.value}">
            <span class="quiz-option-label">${opt.label}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `).join('');

  // Sélection d'une option
  container.querySelectorAll('.quiz-option').forEach(btn => {
    btn.addEventListener('click', () => {
      const qi = parseInt(btn.dataset.q);
      const v  = parseFloat(btn.dataset.v);
      QuizState.answers[qi] = v;

      // Mise à jour visuelle : désactiver les autres options de cette question
      container.querySelectorAll(`.quiz-option[data-q="${qi}"]`).forEach(b => {
        b.classList.toggle('selected', parseFloat(b.dataset.v) === v);
      });
      updateQuizProgress();
    });
  });

  // Bouton submit
  document.getElementById('quiz-submit-btn').onclick = submitQuiz;

  // Bouton retour accueil
  document.getElementById('quiz-home-btn').onclick = () => {
    updateNavbar();
    Router.go('home');
  };

  setTimeout(() => replayReveals(document.getElementById('page-quiz')), 50);
}

function updateQuizProgress() {
  const answered = QuizState.answers.filter(a => a !== null).length;
  const pct = (answered / QUIZ_QUESTIONS.length) * 100;
  const bar = document.getElementById('quiz-progress-bar');
  if (bar) bar.style.width = `${pct}%`;
}

function submitQuiz() {
  if (QuizState.answers.some(a => a === null)) {
    alert('Please answer all 5 questions before submitting.');
    return;
  }

  const total = QuizState.answers.reduce((s, v) => s + v, 0);

  // Affichage des étoiles : pleines (1), demi (0.5), vides (0)
  const starsContainer = document.getElementById('quiz-stars-final');
  starsContainer.innerHTML = '';
  let displayed = 0;
  for (let i = 0; i < 5; i++) {
    let star;
    if (total - displayed >= 1) {
      star = '<span class="star full">★</span>';
      displayed += 1;
    } else if (total - displayed >= 0.5) {
      star = '<span class="star half"><span class="star-bg">★</span><span class="star-fg">★</span></span>';
      displayed += 0.5;
    } else {
      star = '<span class="star empty">★</span>';
    }
    starsContainer.innerHTML += star;
  }

  document.getElementById('quiz-score').textContent = `${total} / 5`;

  // Message personnalisé selon le score
  const msg = document.getElementById('quiz-thanks-msg');
  if (total >= 4.5) {
    msg.textContent = 'We are deeply honoured. Your enthusiasm fuels our pursuit of excellence.';
  } else if (total >= 3) {
    msg.textContent = 'Thank you for your kind words. We will keep refining every detail of your experience.';
  } else {
    msg.textContent = 'Thank you for your honesty. Every comment helps us elevate the Ophelia experience.';
  }

  // Transition
  document.getElementById('quiz-form-view').style.display   = 'none';
  document.getElementById('quiz-result-view').style.display = 'flex';
}

// ════════════════════════════════════════════════════════════════
// INITIALISATION GLOBALE (point d'entrée de l'application)
// ════════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {
  // 1. Initialiser l'authentification (vérifie la session existante)
  await initAuth();

  // 2. Attacher les événements de la navbar
  initNavbarEvents();

  // 3. Initialiser la musique d'ambiance
  Ambient.init();

  // 4. Afficher la page d'accueil
  Router.go('home');
});
