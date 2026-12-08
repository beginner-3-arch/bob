/**
 * Lumi Server — seed script (Spec 09)
 *
 * Initializes the single-file SQLite database and seeds:
 *   • 30 anonymous students (seed-student-1 … seed-student-30) in CS204
 *   • Andi (andi-seed) — CS204, badminton, thursday-19:00
 *   • Andi's open match-request for CS204 · "BFS lab 3"
 *   • 3 online presence entries for CS204 · "BFS lab 3" (instant demo)
 */
import { openDatabase, seedDemoData, DEFAULT_DB_PATH } from "./db.js";

const dbPath = process.env.LUMI_DB_PATH || DEFAULT_DB_PATH;
const db = openDatabase(dbPath);
seedDemoData(db);

const profileCount = db.prepare("SELECT COUNT(*) AS cnt FROM profiles").get().cnt;
const instantCount = db
  .prepare("SELECT COUNT(*) AS cnt FROM instant_presence WHERE course_code = 'CS204' AND topic = 'BFS lab 3'")
  .get().cnt;

db.close();

console.log(`[seed] SQLite ready at ${dbPath}`);
console.log(`[seed] Profiles: ${profileCount} (30 anon students + Andi)`);
console.log(`[seed] Instant online (CS204 · BFS lab 3): ${instantCount}`);
console.log("[seed] Done. Run `npm run dev` to start the server.");
