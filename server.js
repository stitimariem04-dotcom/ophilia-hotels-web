/* ═══════════════════════════════════════════════════════════════
   SERVER.JS — Serveur Node.js avec Express
   
   Ce serveur a deux rôles :
   1. Servir les fichiers statiques du site web (HTML, CSS, JS)
   2. Fournir une API minimale si besoin (tout le reste est géré 
      directement par Supabase côté client)
   
   DÉMARRAGE : node server.js
   Le site sera accessible sur http://localhost:3000
   ═══════════════════════════════════════════════════════════════ */

// ─── IMPORTS ──────────────────────────────────────────────────
const express = require('express');   // Framework web
const path    = require('path');      // Gestion des chemins de fichiers
const cors    = require('cors');      // Autoriser les requêtes cross-origin

// ─── CONFIGURATION ────────────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 4000;

// ─── MIDDLEWARES ──────────────────────────────────────────────

// CORS : permet au frontend (Supabase SDK) de faire des requêtes
app.use(cors());

// Parser JSON pour les requêtes POST/PUT
app.use(express.json());

// Servir les fichiers statiques depuis le dossier courant
// Cela inclut index.html, admin.html, css/, js/
app.use(express.static(path.join(__dirname)));

// ─── ROUTES ───────────────────────────────────────────────────

/**
 * Route principale → index.html
 * Toutes les URLs non reconnues reviennent à l'accueil (SPA)
 */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

/**
 * Route admin → admin.html
 */
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

/**
 * Health check — utile pour vérifier que le serveur est actif
 * GET /api/health → { status: "ok", timestamp: "..." }
 */
app.get('/api/health', (req, res) => {
  res.json({
    status:    'ok',
    app:       'Ophelia Hotels',
    version:   '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Fallback SPA : toutes les routes inconnues renvoient index.html
 * Cela permet la navigation directe vers une URL (ex: /hotel/seaside)
 */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ─── DÉMARRAGE DU SERVEUR ─────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ┌────────────────────────────────────────┐
  │       OPHELIA HOTELS — SERVER          │
  │                                        │
  │  ✓ Running at http://localhost:${PORT}   │
  │  ✓ Admin Panel : http://localhost:${PORT}/admin │
  │                                        │
  │  Backend : Node.js + Express           │
  │  Database: Supabase (PostgreSQL)       │
  └────────────────────────────────────────┘
  `);
});

// Gestion des erreurs non capturées
process.on('unhandledRejection', (err) => {
  console.error('Unhandled promise rejection:', err);
});
