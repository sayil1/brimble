import Database from "better-sqlite3";


const db: any = new Database("database.sqlite");

db.prepare(`
  CREATE TABLE IF NOT EXISTS deployments(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    git_url TEXT NOT NULL,
    status TEXT CHECK( status IN ('PENDING', 'BUILDING', 'RUNNING', 'FAILED', 'DEPLOYING') ) DEFAULT 'PENDING',
    url       TEXT,
    port      TEXT,
    image_tag TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`).run();

db.prepare(`
CREATE TABLE IF NOT EXISTS logs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    deploy_id  TEXT NOT NULL,
    message    TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
`).run();
db.pragma('journal_mode = WAL');

export default db;