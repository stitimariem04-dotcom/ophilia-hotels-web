/* ═══════════════════════════════════════════════════════════════
   AUTH.JS — Gestion de l'état d'authentification
   Équivalent de lib/providers/auth_provider.dart (Flutter)
   
   Gère : connexion, déconnexion, profil utilisateur, séjour actif
   ═══════════════════════════════════════════════════════════════ */

// ─── ÉTAT GLOBAL DE L'AUTHENTIFICATION ────────────────────────
// Cet objet est la "source de vérité" pour l'état de l'utilisateur
// (Équivalent du ChangeNotifier en Flutter)

const Auth = {
  user:               null,    // Objet user Supabase (id, email)
  profile:            null,    // Profil DB (first_name, is_admin, cin, etc.)
  isLoggedIn:         false,
  isAdmin:            false,
  hasActiveStay:      false,   // L'utilisateur est-il actuellement en séjour ?
  activeReservationId:null,    // ID de la réservation active
  activeHotelName:    null,    // Nom de l'hôtel du séjour actif
  loading:            false,
  error:              null,

  // ── Connexion ────────────────────────────────────────────────
  async signIn(cin, password) {
    this.loading = true;
    this.error   = null;
    updateNavbar();

    const result = await apiSignIn(cin, password);

    if (result.error) {
      this.error   = result.error;
      this.loading = false;
      updateNavbar();
      return false;
    }

    // Mise à jour de l'état avec les données reçues
    this.user      = result.user;
    this.profile   = result.profile;
    this.isLoggedIn = true;
    this.isAdmin   = result.profile?.is_admin === true;
    this.loading   = false;

    updateNavbar();

    // Redirection admin
    if (this.isAdmin) {
      window.location.href = 'admin.html';
      return true;
    }

    return true;
  },

  // ── Inscription ──────────────────────────────────────────────
  async signUp(formData) {
    this.loading = true;
    this.error   = null;
    updateNavbar();

    const result = await apiSignUp(formData);

    if (result.error) {
      this.error   = result.error;
      this.loading = false;
      updateNavbar();
      return false;
    }

    // Après inscription, on connecte automatiquement l'utilisateur
    if (result.user) {
      const profileResult = await apiGetProfile(result.user.id);
      this.user      = result.user;
      this.profile   = profileResult;
      this.isLoggedIn = true;
      this.isAdmin   = false;
    }

    this.loading = false;
    updateNavbar();
    return true;
  },

  // ── Déconnexion ──────────────────────────────────────────────
  async signOut() {
    await apiSignOut();
    this.user                = null;
    this.profile             = null;
    this.isLoggedIn          = false;
    this.isAdmin             = false;
    this.hasActiveStay       = false;
    this.activeReservationId = null;
    this.activeHotelName     = null;

    // Réinitialisation du Smart Room
    SmartRoom.reset();
    updateNavbar();
  },

  // ── Séjour actif (appelé après paiement d'une chambre) ──────
  setActiveStay(active, reservationId = null, hotelName = null) {
    this.hasActiveStay       = active;
    this.activeReservationId = active ? reservationId : null;
    this.activeHotelName     = active ? hotelName : null;
    updateNavbar();
  },

  // ── Efface les erreurs ───────────────────────────────────────
  clearError() {
    this.error = null;
  }
};

// ─── INITIALISATION AU DÉMARRAGE ──────────────────────────────
// Vérifie si une session existe déjà (utilisateur déjà connecté)
async function initAuth() {
  const session = await apiGetSession();
  if (session) {
    Auth.user      = session.user;
    Auth.profile   = await apiGetProfile(session.user.id);
    Auth.isLoggedIn = true;
    Auth.isAdmin   = Auth.profile?.is_admin === true;
  }
  updateNavbar();
}

// ─── MISE À JOUR DE LA NAVBAR ─────────────────────────────────
// Cette fonction synchronise l'affichage de la navbar avec l'état Auth
// Appelée à chaque changement d'état (connexion, déconnexion, etc.)
function updateNavbar() {
  const authButtons = document.getElementById('auth-buttons');
  const userMenu    = document.getElementById('user-menu');
  const userAvatar  = document.getElementById('user-avatar');
  const dropdownName= document.getElementById('dropdown-name');
  const btnAdmin    = document.getElementById('btn-admin-panel');
  const myStayBtn   = document.getElementById('nav-mystay-btn');

  if (!authButtons) return; // On n'est peut-être pas sur index.html

  if (Auth.isLoggedIn && Auth.profile) {
    // Utilisateur connecté → afficher avatar, cacher les boutons Sign In/Up
    authButtons.style.display = 'none';
    userMenu.style.display    = 'block';

    // Première lettre du prénom dans l'avatar
    const initial = (Auth.profile.first_name || '?')[0].toUpperCase();
    userAvatar.textContent  = initial;
    dropdownName.textContent = Auth.profile.first_name || 'User';

    // Bouton Admin Panel visible uniquement si admin
    if (btnAdmin) {
      btnAdmin.style.display = Auth.isAdmin ? 'block' : 'none';
    }

    // Bouton "My Stay" visible si séjour actif
    if (myStayBtn) {
      myStayBtn.style.display = Auth.hasActiveStay ? 'inline-flex' : 'none';
    }

  } else {
    // Non connecté → afficher Sign In / Sign Up
    authButtons.style.display = 'flex';
    userMenu.style.display    = 'none';
    if (myStayBtn) myStayBtn.style.display = 'none';
  }
}

// ─── ÉVÉNEMENTS DE LA NAVBAR ──────────────────────────────────
// Ces listeners sont attachés une fois que le DOM est prêt (dans app.js)
function initNavbarEvents() {
  // Logo → retour à l'accueil
  document.getElementById('nav-logo')
    ?.addEventListener('click', () => Router.go('home'));

  // Bouton Home
  document.getElementById('nav-home-btn')
    ?.addEventListener('click', () => Router.go('home'));

  // Bouton Contact → scroll vers le footer (depuis n'importe quelle page)
  document.getElementById('nav-contact-btn')
    ?.addEventListener('click', () => {
      // S'assurer que la page d'accueil est visible (footer est rattaché à elle)
      Router.go('home');
      // Petit délai pour laisser le DOM s'afficher avant le scroll
      setTimeout(() => {
        const footer = document.getElementById('site-footer');
        if (footer) footer.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    });

  // Bouton "My Stay" → va au check-in
  document.getElementById('nav-mystay-btn')
    ?.addEventListener('click', () => Router.go('checkin'));

  // Bouton Sign In
  document.getElementById('nav-signin-btn')
    ?.addEventListener('click', () => Router.go('signin'));

  // Bouton Sign Up
  document.getElementById('nav-signup-btn')
    ?.addEventListener('click', () => Router.go('signup'));

  // Bouton Admin Panel (depuis le menu déroulant)
  document.getElementById('btn-admin-panel')
    ?.addEventListener('click', () => {
      window.location.href = 'admin.html';
    });

  // Bouton Sign Out
  document.getElementById('btn-signout')
    ?.addEventListener('click', async () => {
      await Auth.signOut();
      Router.go('home');
    });

  // Clic sur l'avatar → ouvrir/fermer le menu déroulant
  document.getElementById('user-avatar')
    ?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('user-dropdown').style.display =
        document.getElementById('user-dropdown').style.display === 'block' ? 'none' : 'block';
    });

  // Clic ailleurs → fermer le menu déroulant
  document.addEventListener('click', () => {
    const dd = document.getElementById('user-dropdown');
    if (dd) dd.style.display = 'none';
  });
}
