/* JOURNAL : ajoute une ligne JSON a pilotage/etat/journal.jsonl.
   Usage : node outils/moteur/journal.mjs debut_cycle tache=T-003 "note=..."
   C'est la seule memoire « machine » du moteur : budget du jour, historique
   des cycles, futures pages du Studio. On n'y ecrit que des faits mesures.
   Le cout en jetons n'est PAS lisible depuis une session : on note la duree et
   le nombre de cycles, et on ne fabrique pas de chiffre de consommation. */
import { appendFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const R = process.env.MAGO_RACINE || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const [type, ...kv] = process.argv.slice(2);
if (!type) { console.error("usage : journal.mjs TYPE cle=valeur ..."); process.exit(2); }
const l = { type, date: new Date().toISOString(), jour: new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Brussels" }) };
for (const x of kv) { const i = x.indexOf("="); if (i > 0) l[x.slice(0, i)] = x.slice(i + 1); }
mkdirSync(join(R, "pilotage", "etat"), { recursive: true });
appendFileSync(join(R, "pilotage", "etat", "journal.jsonl"), JSON.stringify(l) + "\n");
console.log(JSON.stringify(l));
