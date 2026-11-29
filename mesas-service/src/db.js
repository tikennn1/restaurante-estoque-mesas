require('dotenv').config();
const { Pool } = require('pg');

const usaSSL = process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: usaSSL ? { rejectUnauthorized: false } : false,
});

async function iniciarBanco() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS mesas (
      id SERIAL PRIMARY KEY,
      numero INTEGER NOT NULL UNIQUE CHECK (numero > 0),
      capacidade INTEGER NOT NULL CHECK (capacidade > 0),
      status VARCHAR(10) NOT NULL DEFAULT 'livre' CHECK (status IN ('livre','ocupada','reservada'))
    )
  `);
}

module.exports = { pool, iniciarBanco };
