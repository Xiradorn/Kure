// Test-only builder for a historical SQLite fixture. Never imported by Kure runtime.
const fs=require('node:fs');const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
function fixture(root){
 fs.mkdirSync(root,{recursive:true});const db=new DatabaseSync(path.join(root,'finance.db'));
 db.exec(`
 PRAGMA user_version=2;
 CREATE TABLE users(id TEXT PRIMARY KEY, username TEXT, password_hash TEXT, role TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE accounts(id TEXT PRIMARY KEY,name TEXT,type TEXT DEFAULT 'bank',opening_cents INTEGER,archived INTEGER DEFAULT 0,track_balance INTEGER DEFAULT 1,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE invoices(id TEXT PRIMARY KEY,direction TEXT,counterpart TEXT,vat_number TEXT,number TEXT,issue_date TEXT,due_date TEXT,total_cents INTEGER,source TEXT DEFAULT 'manual',review_required INTEGER DEFAULT 0,file_name TEXT,file_sha256 TEXT,file_path TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE transactions(id TEXT PRIMARY KEY,account_id TEXT,invoice_id TEXT,occurred_on TEXT,amount_cents INTEGER,kind TEXT,category TEXT DEFAULT 'Altro',description TEXT,tax_relevant INTEGER DEFAULT 0,transfer_group TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);
 CREATE TABLE fiscal_profiles(year INTEGER PRIMARY KEY,coefficient REAL,income_tax_rate REAL,inps_rate REAL,deductible_inps_cents INTEGER DEFAULT 0,note TEXT DEFAULT '');
 `);
 return db;
}
module.exports={fixture};
