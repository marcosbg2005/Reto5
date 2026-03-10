const express = require('express');
const AparcamientoDAO = require('../database/aparcamiento-dao.js');
const UsuarioDAO = require('../database/usuario-dao.js');
const router = express.Router();

const aparcamientoDB = new AparcamientoDAO('./database/datos.sqlite');
const usuarioDB = new UsuarioDAO('./database/datos.sqlite');

router.get('/', (req, res) => res.render('index', { title: 'Localizador de Vehículos' }));
router.get('/historial', (req, res) => res.render('historial', { title: 'Historial' }));
router.get('/login', (req, res) => res.render('login', { title: 'Iniciar Sesión' }));

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  let user = usuarioDB.obtenerPorUsername(username);

  if (!user) {
    const id = usuarioDB.crear(username, password);
    user = { id, username };
  } else if (user.password !== password) {
    return res.render('login', { title: 'Iniciar Sesión', error: 'Contraseña incorrecta' });
  }

  req.session.user = { id: user.id, username: user.username };
  res.redirect('/');
});

router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

router.post('/api/aparcamientos', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Modo local' });
  const { lat, lng, timestamp } = req.body;
  const id = aparcamientoDB.crear(req.session.user.id, lat, lng, timestamp);
  res.json({ success: true, insertId: id });
});

router.get('/api/aparcamientos', (req, res) => {
  if (!req.session.user) return res.json([]);
  res.json(aparcamientoDB.obtenerPorUsuario(req.session.user.id));
});

module.exports = router;