require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool, iniciarBanco } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// ---------- funções auxiliares ----------
const ehNumero = (v) => v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v));
const erro = (res, status, mensagem) => res.status(status).json({ erro: mensagem });
const formatar = (i) => ({
  id: i.id,
  nome: i.nome,
  quantidade: Number(i.quantidade),
  unidade: i.unidade,
  limite_minimo: Number(i.limite_minimo),
  estoque_baixo: Number(i.quantidade) < Number(i.limite_minimo),
});

// Garante que :id é um inteiro; evita erro do banco com valores inválidos.
app.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) return erro(res, 400, 'id inválido');
  next();
});

app.get('/health', (req, res) => res.json({ servico: 'estoque', status: 'ok' }));

// ---------- Cadastrar itens no estoque ----------
app.post('/estoque', async (req, res) => {
  const { nome, quantidade = 0, unidade = 'un', limite_minimo = 0 } = req.body;
  if (!nome || !String(nome).trim()) return erro(res, 400, 'nome é obrigatório');
  if (!ehNumero(quantidade) || Number(quantidade) < 0) return erro(res, 400, 'quantidade inválida');
  if (!ehNumero(limite_minimo) || Number(limite_minimo) < 0) return erro(res, 400, 'limite_minimo inválido');
  try {
    const r = await pool.query(
      'INSERT INTO itens (nome, quantidade, unidade, limite_minimo) VALUES ($1,$2,$3,$4) RETURNING *',
      [String(nome).trim(), quantidade, unidade, limite_minimo]
    );
    res.status(201).json(formatar(r.rows[0]));
  } catch (e) {
    if (e.code === '23505') return erro(res, 409, 'já existe um item com esse nome');
    console.error(e); erro(res, 500, 'erro interno');
  }
});

// ---------- Listar todos os itens ----------
app.get('/estoque', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM itens ORDER BY nome');
    res.json(r.rows.map(formatar));
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Listar produtos com estoque baixo ----------
// (precisa ficar ANTES de /estoque/:id)
app.get('/estoque/baixo', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM itens WHERE quantidade < limite_minimo ORDER BY nome');
    res.json(r.rows.map(formatar));
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Consultar quantidade disponível ----------
app.get('/estoque/:id', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM itens WHERE id = $1', [req.params.id]);
    if (!r.rows.length) return erro(res, 404, 'item não encontrado');
    res.json(formatar(r.rows[0]));
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Verificar disponibilidade de ingredientes ----------
// GET /estoque/:id/disponibilidade?quantidade=2.5
app.get('/estoque/:id/disponibilidade', async (req, res) => {
  const { quantidade } = req.query;
  if (!ehNumero(quantidade) || Number(quantidade) <= 0) return erro(res, 400, 'informe uma quantidade maior que zero');
  try {
    const r = await pool.query('SELECT * FROM itens WHERE id = $1', [req.params.id]);
    if (!r.rows.length) return erro(res, 404, 'item não encontrado');
    const item = formatar(r.rows[0]);
    res.json({
      id: item.id,
      nome: item.nome,
      quantidade_pedida: Number(quantidade),
      quantidade_disponivel: item.quantidade,
      disponivel: item.quantidade >= Number(quantidade),
    });
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Atualizar informações dos itens ----------
app.put('/estoque/:id', async (req, res) => {
  const { nome, unidade, limite_minimo } = req.body;
  if (nome !== undefined && !String(nome).trim()) return erro(res, 400, 'nome inválido');
  if (limite_minimo !== undefined && (!ehNumero(limite_minimo) || Number(limite_minimo) < 0)) return erro(res, 400, 'limite_minimo inválido');
  try {
    const r = await pool.query(
      `UPDATE itens SET
         nome = COALESCE($1, nome),
         unidade = COALESCE($2, unidade),
         limite_minimo = COALESCE($3, limite_minimo)
       WHERE id = $4 RETURNING *`,
      [nome ? String(nome).trim() : null, unidade ?? null, limite_minimo ?? null, req.params.id]
    );
    if (!r.rows.length) return erro(res, 404, 'item não encontrado');
    res.json(formatar(r.rows[0]));
  } catch (e) {
    if (e.code === '23505') return erro(res, 409, 'já existe um item com esse nome');
    console.error(e); erro(res, 500, 'erro interno');
  }
});

// ---------- Adicionar quantidades ao estoque ----------
app.patch('/estoque/:id/adicionar', async (req, res) => {
  const { quantidade } = req.body;
  if (!ehNumero(quantidade) || Number(quantidade) <= 0) return erro(res, 400, 'quantidade deve ser maior que zero');
  try {
    const r = await pool.query('UPDATE itens SET quantidade = quantidade + $1 WHERE id = $2 RETURNING *', [quantidade, req.params.id]);
    if (!r.rows.length) return erro(res, 404, 'item não encontrado');
    res.json(formatar(r.rows[0]));
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

// ---------- Remover quantidades do estoque ----------
// Só remove se houver quantidade suficiente (operação atômica no banco).
app.patch('/estoque/:id/remover', async (req, res) => {
  const { quantidade } = req.body;
  if (!ehNumero(quantidade) || Number(quantidade) <= 0) return erro(res, 400, 'quantidade deve ser maior que zero');
  try {
    const r = await pool.query(
      'UPDATE itens SET quantidade = quantidade - $1 WHERE id = $2 AND quantidade >= $1 RETURNING *',
      [quantidade, req.params.id]
    );
    if (r.rows.length) return res.json(formatar(r.rows[0]));
    const existe = await pool.query('SELECT 1 FROM itens WHERE id = $1', [req.params.id]);
    if (!existe.rows.length) return erro(res, 404, 'item não encontrado');
    erro(res, 409, 'estoque insuficiente');
  } catch (e) { console.error(e); erro(res, 500, 'erro interno'); }
});

const PORT = process.env.PORT || 3001;
iniciarBanco()
  .then(() => app.listen(PORT, () => console.log(`Serviço de Estoque rodando na porta ${PORT}`)))
  .catch((e) => { console.error('Falha ao iniciar o banco:', e.message); process.exit(1); });
