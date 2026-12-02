// Read-only check of the live data after a deploy; deploy.sh pipes this into the running container.
// It prints counts only, never names or amounts, and exits 1 if something is inconsistent.
const { DatabaseSync } = require('node:sqlite')

const db = new DatabaseSync(process.env.DATABASE_PATH || '/data/wedding.db', { readOnly: true })
const one = sql => db.prepare(sql).get()
const count = sql => one(`SELECT count(*) n FROM (${sql})`).n

const problems = {
  'database integrity': one('PRAGMA integrity_check').integrity_check === 'ok' ? 0 : 1,
  'broken references': db.prepare('PRAGMA foreign_key_check').all().length,
  'invitations without a campaign': count('SELECT 1 FROM invitations WHERE campaign_id NOT IN (SELECT id FROM campaigns)'),
  'budget options without a cost': count('SELECT 1 FROM budget_quotes WHERE line_id NOT IN (SELECT id FROM budget_lines)'),
  'costs with two chosen options': count('SELECT line_id FROM budget_quotes WHERE chosen = 1 GROUP BY line_id HAVING count(*) > 1'),
  'budget options in the wrong campaign': count('SELECT 1 FROM budget_quotes q JOIN budget_lines l ON l.id = q.line_id WHERE l.campaign_id <> q.campaign_id'),
  'cost changes pointing nowhere': count('SELECT 1 FROM budget_quote_effects WHERE quote_id NOT IN (SELECT id FROM budget_quotes) OR line_id NOT IN (SELECT id FROM budget_lines)'),
}

console.log(`Data: schema ${one('PRAGMA user_version').user_version}, ${count('SELECT 1 FROM campaigns')} campaigns, ${count('SELECT 1 FROM invitations')} invitations, ${count('SELECT 1 FROM budget_lines')} budget lines.`)
const found = Object.entries(problems).filter(([, n]) => n > 0)
if (found.length) {
  for (const [what, n] of found) console.error(`PROBLEM: ${what} (${n})`)
  process.exit(1)
}
console.log('Data check passed.')
