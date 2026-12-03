require('dotenv').config();
const fs = require('fs'), path = require('path'), mysql = require('mysql2/promise');
(async () => {
  const c = await mysql.createConnection({ host: process.env.DB_HOST, port: +process.env.DB_PORT || 3306,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8').replace(/^--.*$/gm, '');
  for (const s of sql.split(';').map(x => x.trim()).filter(Boolean)) await c.query(s);
  // Upgrade only the capacity limits; this does not alter invitation or RSVP rows.
  const [[server]] = await c.query('SELECT VERSION() AS version');
  const dropCheck = /mariadb/i.test(server.version) ? 'DROP CONSTRAINT' : 'DROP CHECK';
  await c.query(`ALTER TABLE capacity
    ${dropCheck} chk_alloc,
    ${dropCheck} chk_conf,
    ADD CONSTRAINT chk_alloc CHECK (allocated BETWEEN 0 AND 200),
    ADD CONSTRAINT chk_conf CHECK (confirmed BETWEEN 0 AND 200 AND confirmed <= allocated)`);
  console.log('Base de données à jour.'); await c.end();
})().catch(e => { console.error('Échec :', e.message); process.exit(1); });
