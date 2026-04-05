const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'kaleido_secret_2026';

app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] }));
app.options('*', cors());
app.use(express.json());
app.use(express.static('public'));

// ── BASE DE DONNÉES ──
const db = new Database('./kaleido.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom TEXT NOT NULL,
    pseudo TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'reporter',
    thematique TEXT,
    bio TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titre TEXT NOT NULL,
    contenu TEXT NOT NULL,
    thematique TEXT NOT NULL,
    statut TEXT NOT NULL DEFAULT 'brouillon',
    reporter_id INTEGER NOT NULL,
    commentaire_chef TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (reporter_id) REFERENCES users(id)
  );
`);

// Créer le rédac chef par défaut
const chef = db.prepare('SELECT * FROM users WHERE role = ?').get('chef');
if (!chef) {
  const hash = bcrypt.hashSync('kaleido2026', 10);
  db.prepare('INSERT INTO users (nom, pseudo, password, role) VALUES (?, ?, ?, ?)').run('Jabbar', 'jabbar', hash, 'chef');
  console.log('Compte chef créé: jabbar / kaleido2026');
}

// ── AUTH MIDDLEWARE ──
function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Token invalide' }); }
}

function chefOnly(req, res, next) {
  if (req.user.role !== 'chef') return res.status(403).json({ error: 'Accès réservé au rédac chef' });
  next();
}

// ══════════════════════════════
// AUTH
// ══════════════════════════════
app.post('/api/auth/login', (req, res) => {
  const { pseudo, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE pseudo = ?').get(pseudo);
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Identifiants incorrects' });
  const token = jwt.sign({ id: user.id, pseudo: user.pseudo, role: user.role, nom: user.nom }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, nom: user.nom, pseudo: user.pseudo, role: user.role, thematique: user.thematique, bio: user.bio } });
});

// ══════════════════════════════
// ARTICLES
// ══════════════════════════════
app.get('/api/articles', auth, (req, res) => {
  const articles = req.user.role === 'chef'
    ? db.prepare('SELECT a.*, u.nom as reporter_nom, u.pseudo as reporter_pseudo, u.thematique as reporter_thematique FROM articles a JOIN users u ON a.reporter_id = u.id ORDER BY a.updated_at DESC').all()
    : db.prepare('SELECT a.*, u.nom as reporter_nom FROM articles a JOIN users u ON a.reporter_id = u.id WHERE a.reporter_id = ? ORDER BY a.updated_at DESC').all(req.user.id);
  res.json(articles);
});

app.get('/api/articles/publies', (req, res) => {
  const articles = db.prepare('SELECT a.id, a.titre, a.contenu, a.thematique, a.created_at, u.nom as reporter_nom, u.pseudo as reporter_pseudo, u.bio as reporter_bio FROM articles a JOIN users u ON a.reporter_id = u.id WHERE a.statut = ? ORDER BY a.updated_at DESC').all('publie');
  res.json(articles);
});

app.post('/api/articles', auth, (req, res) => {
  const { titre, contenu, thematique, statut = 'brouillon' } = req.body;
  if (!titre || !contenu || !thematique) return res.status(400).json({ error: 'Champs manquants' });
  const r = db.prepare('INSERT INTO articles (titre, contenu, thematique, statut, reporter_id, updated_at) VALUES (?, ?, ?, ?, ?, datetime("now"))').run(titre, contenu, thematique, statut, req.user.id);
  res.status(201).json(db.prepare('SELECT * FROM articles WHERE id = ?').get(r.lastInsertRowid));
});

app.put('/api/articles/:id', auth, (req, res) => {
  const a = db.prepare('SELECT * FROM articles WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Introuvable' });
  if (req.user.role !== 'chef' && a.reporter_id !== req.user.id) return res.status(403).json({ error: 'Non autorisé' });
  const { titre, contenu, thematique, statut, commentaire_chef } = req.body;
  db.prepare('UPDATE articles SET titre=COALESCE(?,titre), contenu=COALESCE(?,contenu), thematique=COALESCE(?,thematique), statut=COALESCE(?,statut), commentaire_chef=COALESCE(?,commentaire_chef), updated_at=datetime("now") WHERE id=?').run(titre, contenu, thematique, statut, commentaire_chef, req.params.id);
  res.json(db.prepare('SELECT a.*, u.nom as reporter_nom, u.pseudo as reporter_pseudo FROM articles a JOIN users u ON a.reporter_id = u.id WHERE a.id = ?').get(req.params.id));
});

app.delete('/api/articles/:id', auth, (req, res) => {
  const a = db.prepare('SELECT * FROM articles WHERE id = ?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'Introuvable' });
  if (req.user.role !== 'chef' && a.reporter_id !== req.user.id) return res.status(403).json({ error: 'Non autorisé' });
  db.prepare('DELETE FROM articles WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ══════════════════════════════
// REPORTERS
// ══════════════════════════════
app.get('/api/reporters', auth, chefOnly, (req, res) => {
  res.json(db.prepare('SELECT u.id, u.nom, u.pseudo, u.thematique, u.bio, u.created_at, COUNT(a.id) as nb_articles, SUM(CASE WHEN a.statut="publie" THEN 1 ELSE 0 END) as nb_publies FROM users u LEFT JOIN articles a ON a.reporter_id = u.id WHERE u.role="reporter" GROUP BY u.id ORDER BY u.nom').all());
});

app.post('/api/reporters', auth, chefOnly, (req, res) => {
  const { nom, pseudo, password, thematique } = req.body;
  if (!nom || !pseudo || !password) return res.status(400).json({ error: 'Champs manquants' });
  if (db.prepare('SELECT id FROM users WHERE pseudo = ?').get(pseudo)) return res.status(409).json({ error: 'Pseudo déjà pris' });
  const r = db.prepare('INSERT INTO users (nom, pseudo, password, role, thematique) VALUES (?, ?, ?, "reporter", ?)').run(nom, pseudo, bcrypt.hashSync(password, 10), thematique || '');
  res.status(201).json({ id: r.lastInsertRowid, nom, pseudo, thematique });
});

app.delete('/api/reporters/:id', auth, chefOnly, (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ? AND role = "reporter"').run(req.params.id);
  res.json({ success: true });
});

// ══════════════════════════════
// STATS & PROFIL
// ══════════════════════════════
app.get('/api/stats', auth, chefOnly, (req, res) => {
  res.json({
    total: db.prepare('SELECT COUNT(*) as n FROM articles').get().n,
    soumis: db.prepare('SELECT COUNT(*) as n FROM articles WHERE statut="soumis"').get().n,
    valide: db.prepare('SELECT COUNT(*) as n FROM articles WHERE statut="valide"').get().n,
    publie: db.prepare('SELECT COUNT(*) as n FROM articles WHERE statut="publie"').get().n,
    reporters: db.prepare('SELECT COUNT(*) as n FROM users WHERE role="reporter"').get().n
  });
});

app.put('/api/profil', auth, (req, res) => {
  const { bio, password } = req.body;
  if (password) db.prepare('UPDATE users SET password = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), req.user.id);
  if (bio !== undefined) db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(bio, req.user.id);
  res.json({ success: true });
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', message: 'Serveur Kaléido opérationnel' }));

app.listen(PORT, () => console.log(`Serveur Kaléido démarré sur le port ${PORT}`));
