export function migrate(execute, columns, log = console.log) {
 for (const [table, definitions] of Object.entries(columns)) {
  const result = execute("PRAGMA table_info(" + table + ")");
  const existing = new Set(result[0].results.map(row => row.name));
  if (!existing.size) throw new Error("Missing table " + table + "; apply base schema first");
  for (const definition of definitions) {
   const name = definition.split(" ")[0];
   if (!existing.has(name)) {
    execute("ALTER TABLE " + table + " ADD COLUMN " + definition);
    log("Added", table, name);
   }
  }
  // NULL marks rows awaiting initialization. Retry even if ALTER succeeded
  // previously, while preserving every explicitly chosen mode.
  if (table === "trip_guide_slots") {
   execute("UPDATE trip_guide_slots SET time_mode=CASE kind WHEN 'flex' THEN 'flexible' WHEN 'main' THEN 'preferred' ELSE 'fixed' END WHERE time_mode IS NULL");
  }
 }
}
