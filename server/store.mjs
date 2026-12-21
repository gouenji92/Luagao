import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function transaction(db, action) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = action();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function migrate(db) {
  transaction(db,()=>{
    for (const name of ["001-foundation","001-sqlite","001-seed","002-demo-ops"]) {
      db.exec(readFileSync(new URL("../db/"+name+".sql",import.meta.url),"utf8"));
    }
  });
}

export function openStore(path=".local/operations.sqlite") {
  if (path!==":memory:") mkdirSync(dirname(path),{recursive:true});
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON; PRAGMA busy_timeout=5000;");
  try { migrate(db); return db; }
  catch(error){db.close();throw error;}
}
