require('dotenv').config();
const { Pool } = require('pg');

// Em serviços de nuvem (Render, Railway, Neon...) a conexão exige SSL.
const usaSSL = process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: usaSSL ? { rejectUnauthorized: false } : false,
});

async function iniciarBanco() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS itens (
      id SERIAL PRIMARY KEY,
      nome VARCHAR(100) NOT NULL UNIQUE,
      quantidade NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
      unidade VARCHAR(20) NOT NULL DEFAULT 'un',
      limite_minimo NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (limite_minimo >= 0)
    )
  `);
}

module.exports = { pool, iniciarBanco };
