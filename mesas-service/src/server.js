require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool, iniciarBanco } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const STATUS_VALIDOS = ['livre', 'ocupada', 'reservada'];
const inteiroPositivo = (v) => Number.isInteger(Number(v)) && Number(v) > 0 && v !== '' && v !== null;
const erro = (res, status, mensagem) => res.status(status).json({ erro: mensagem });

app.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) return erro(res, 400, 'id inválido');
  next();
});

app.get('/health', (req, res) => res.json({ servico: 'mesas', status: 'ok' }));

// ---------- Cadastrar mesas ----------
app.post('/mesas', async (req, res) => {
  const { numero, capacidade, status = 'livre' } = req.body;
  if (!inteiroPositivo(numero)) return erro(res, 400, 'numero deve ser um inteiro maior que zero');
  if (!inteiroPositivo(capacidade)) return erro(res, 400, 'capacidade deve ser um inteiro maior que zero');
  if (!STATUS_VALIDOS.includes(status)) return erro(res, 400, 'status deve ser livre, ocupada ou reservada');
  try {
    const r = await pool.query(
      'INSERT INTO mesas (numero, capacidade, status) VALUES ($1,$2,$3) RETURNING *',
      [numero, capacidade, status]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) {
    if (e.code === '23505') return erro(res, 409, 'já existe uma mesa com esse número');
    console.error(e); erro(res, 500, 'erro interno');
  }
});

// ---------- Listar todas as mesas ----------
app.get('/mesas', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM mesas ORDER BY numero');
    res.json(r.rows);
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Consultar disponibilidade ----------
// (precisa ficar ANTES de /mesas/:numero)
app.get('/mesas/disponiveis', async (req, res) => {
  try {
    const r = await pool.query("SELECT * FROM mesas WHERE status = 'livre' ORDER BY numero");
    res.json(r.rows);
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Consultar mesa por número ----------
app.get('/mesas/:numero', async (req, res) => {
  if (!/^\d+$/.test(req.params.numero)) return erro(res, 400, 'número inválido');
  try {
    const r = await pool.query('SELECT * FROM mesas WHERE numero = $1', [req.params.numero]);
    if (!r.rows.length) return erro(res, 404, 'mesa não encontrada');
    res.json(r.rows[0]);
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Atualizar informações das mesas ----------
app.put('/mesas/:id', async (req, res) => {
  const { numero, capacidade } = req.body;
  if (numero !== undefined && !inteiroPositivo(numero)) return erro(res, 400, 'numero inválido');
  if (capacidade !== undefined && !inteiroPositivo(capacidade)) return erro(res, 400, 'capacidade inválida');
  try {
    const r = await pool.query(
      'UPDATE mesas SET numero = COALESCE($1, numero), capacidade = COALESCE($2, capacidade) WHERE id = $3 RETURNING *',
      [numero ?? null, capacidade ?? null, req.params.id]
    );
    if (!r.rows.length) return erro(res, 404, 'mesa não encontrada');
    res.json(r.rows[0]);
  } catch (e) {
    if (e.code === '23505') return erro(res, 409, 'já existe uma mesa com esse número');
    console.error(e); erro(res, 500, 'erro interno');
  }
});

// ---------- Alterar status da mesa (livre, ocupada ou reservada) ----------
app.patch('/mesas/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!STATUS_VALIDOS.includes(status)) return erro(res, 400, 'status deve ser livre, ocupada ou reservada');
  try {
    const r = await pool.query('UPDATE mesas SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
    if (!r.rows.length) return erro(res, 404, 'mesa não encontrada');
    res.json(r.rows[0]);
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Excluir mesas ----------
app.delete('/mesas/:id', async (req, res) => {
  try {
    const r = await pool.query('DELETE FROM mesas WHERE id = $1 RETURNING id', [req.params.id]);
    if (!r.rows.length) return erro(res, 404, 'mesa não encontrada');
    res.status(204).end();
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

const PORT = process.env.PORT || 3002;
iniciarBanco()
  .then(() => app.listen(PORT, () => console.log(`Serviço de Mesas rodando na porta ${PORT}`)))
  .catch((e) => { console.error('Falha ao iniciar o banco:', e.message); process.exit(1); });
