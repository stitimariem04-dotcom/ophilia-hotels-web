/* ═══════════════════════════════════════════════════════════════
   API.JS — Toutes les fonctions d'accès à Supabase
   Équivalent de lib/services/supabase_service.dart
   
   IMPORTANT : Ce fichier initialise le client Supabase une seule
   fois et expose toutes les fonctions async nécessaires.
   ═══════════════════════════════════════════════════════════════ */

// ─── INITIALISATION DU CLIENT SUPABASE ────────────────────────
// Le SDK Supabase est chargé depuis CDN dans index.html
// createClient est disponible via window.supabase

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ════════════════════════════════════════════════════════════════
// AUTHENTIFICATION
// ════════════════════════════════════════════════════════════════

/**
 * Connexion avec CIN et mot de passe
 * Le CIN sert d'email sous la forme "cin@ophelia.local"
 * Sauf pour l'admin qui utilise admin@ophelia-hotels.com
 *
 * @param {string} cin      - CIN 8 chiffres ou "admin"
 * @param {string} password - Mot de passe
 * @returns {{ user, profile, error }}
 */
async function apiSignIn(cin, password) {
  try {
    // Construction de l'email à partir du CIN (même logique que Flutter)
    const email = cin === 'admin'
      ? 'admin@ophelia-hotels.com'
      : `${cin}@ophelia.local`;

    // Authentification Supabase
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };

    // Récupération du profil (contient is_admin, first_name, etc.)
    const profile = await apiGetProfile(data.user.id);
    return { user: data.user, profile };

  } catch (e) {
    return { error: e.message };
  }
}

/**
 * Inscription d'un nouvel utilisateur
 *
 * @param {object} data - { cin, first_name, last_name, address, date_of_birth, password }
 * @returns {{ user, error }}
 */
async function apiSignUp({ cin, first_name, last_name, address, date_of_birth, password }) {
  try {
    const email = `${cin}@ophelia.local`;

    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: { cin, first_name, last_name, address, date_of_birth }
      }
    });

    if (error) return { error: error.message };
    return { user: data.user };

  } catch (e) {
    return { error: e.message };
  }
}

/**
 * Déconnexion
 */
async function apiSignOut() {
  await db.auth.signOut();
}

/**
 * Écoute les changements d'état d'authentification
 * @param {function} callback - (session) => void
 */
function apiOnAuthChange(callback) {
  db.auth.onAuthStateChange((event, session) => {
    callback(session);
  });
}

/**
 * Récupère la session courante
 * @returns {object|null} session
 */
async function apiGetSession() {
  const { data } = await db.auth.getSession();
  return data.session;
}

// ════════════════════════════════════════════════════════════════
// PROFILS UTILISATEURS
// ════════════════════════════════════════════════════════════════

/**
 * Récupère le profil d'un utilisateur par son ID
 * @param {string} userId - UUID de l'utilisateur
 * @returns {object|null} profile
 */
async function apiGetProfile(userId) {
  try {
    const { data } = await db
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    return data;
  } catch {
    return null;
  }
}

/**
 * Récupère tous les profils (admin uniquement)
 * @returns {Array} liste des profils
 */
async function apiGetAllProfiles() {
  const { data } = await db
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  return data || [];
}

// ════════════════════════════════════════════════════════════════
// RÉSERVATIONS
// ════════════════════════════════════════════════════════════════

/**
 * Crée une réservation dans Supabase
 * @param {object} payload - Toutes les données de la réservation
 * @returns {string} ID de la réservation créée
 */
async function apiCreateReservation(payload) {
  const { data, error } = await db
    .from('reservations')
    .insert(payload)
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return data.id;
}

/**
 * Récupère toutes les réservations (admin uniquement)
 * Inclut le profil de l'utilisateur (first_name, last_name, cin)
 * @returns {Array}
 */
async function apiGetAllReservations() {
  const { data } = await db
    .from('reservations')
    .select('*, profiles(first_name, last_name, cin)')
    .order('created_at', { ascending: false });
  return data || [];
}

/**
 * Met à jour le statut d'une réservation
 * @param {string} id     - UUID de la réservation
 * @param {string} status - Nouveau statut
 */
async function apiUpdateReservationStatus(id, status) {
  await db
    .from('reservations')
    .update({ status })
    .eq('id', id);
}

// ════════════════════════════════════════════════════════════════
// SMART ROOM STATES
// ════════════════════════════════════════════════════════════════

/**
 * Active une Smart Room (au moment du check-in)
 * @param {object} data - Données de la smart room
 * @returns {string} ID de la smart room créée
 */
async function apiActivateSmartRoom(data) {
  const { data: result, error } = await db
    .from('smart_room_states')
    .insert(data)
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return result.id;
}

/**
 * Met à jour l'état d'une Smart Room (température, lumière, etc.)
 * @param {string} id   - UUID de la smart room
 * @param {object} data - Champs à mettre à jour
 */
async function apiUpdateSmartRoom(id, data) {
  await db
    .from('smart_room_states')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id);
}

/**
 * Désactive une Smart Room (au moment du check-out)
 * @param {string} smartRoomId - UUID
 */
async function apiDeactivateSmartRoom(smartRoomId) {
  await db
    .from('smart_room_states')
    .update({
      is_active: false,
      checked_out_at: new Date().toISOString(),
    })
    .eq('id', smartRoomId);
}

/**
 * Récupère toutes les Smart Rooms actives (admin)
 * @returns {Array}
 */
async function apiGetAllActiveSmartRooms() {
  const { data } = await db
    .from('smart_room_states')
    .select('*, profiles(first_name, last_name, cin)')
    .eq('is_active', true)
    .order('updated_at', { ascending: false });
  return data || [];
}

// ════════════════════════════════════════════════════════════════
// ROOM SERVICE REQUESTS
// ════════════════════════════════════════════════════════════════

/**
 * Crée une requête de service (cleaning, complaint, food_order)
 * @param {object} data - Données de la requête
 */
async function apiCreateRoomServiceRequest(data) {
  const { error } = await db
    .from('room_service_requests')
    .insert(data);
  if (error) throw new Error(error.message);
}

/**
 * Récupère toutes les requêtes (admin uniquement)
 * @returns {Array}
 */
async function apiGetAllRoomServiceRequests() {
  const { data } = await db
    .from('room_service_requests')
    .select('*, profiles(first_name, last_name, cin)')
    .order('created_at', { ascending: false });
  return data || [];
}

/**
 * Met à jour le statut d'une requête
 * @param {string} id     - UUID de la requête
 * @param {string} status - Nouveau statut
 */
async function apiUpdateRequestStatus(id, status) {
  await db
    .from('room_service_requests')
    .update({ status })
    .eq('id', id);
}

// ════════════════════════════════════════════════════════════════
// STATISTIQUES ADMIN
// ════════════════════════════════════════════════════════════════

/**
 * Calcule les statistiques globales pour l'onglet Overview
 * Équivalent de getAdminStats() dans supabase_service.dart
 * @returns {{ total_reservations, active_stays, pending_requests, total_users, total_revenue }}
 */
async function apiGetAdminStats() {
  // On fait 4 requêtes en parallèle pour la performance
  const [reservations, activeRooms, pendingRequests, users] = await Promise.all([
    db.from('reservations').select('total_price, status'),
    db.from('smart_room_states').select('id').eq('is_active', true),
    db.from('room_service_requests').select('id').eq('status', 'pending'),
    db.from('profiles').select('id').eq('is_admin', false),
  ]);

  // Calcul du revenu total
  const resList = reservations.data || [];
  const totalRevenue = resList.reduce((sum, r) => sum + (r.total_price || 0), 0);

  return {
    total_reservations: resList.length,
    active_stays:       (activeRooms.data  || []).length,
    pending_requests:   (pendingRequests.data || []).length,
    total_users:        (users.data || []).length,
    total_revenue:      totalRevenue,
  };
}
