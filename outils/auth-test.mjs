import { JWT } from "google-auth-library";
const c = JSON.parse(process.env.COMPTE), P = "magofeed-test";
if (c.project_id !== P) { console.error("REFUS : la cle n'est pas celle du projet de test"); process.exit(1); }
const j = new JWT({ email: c.client_email, key: c.private_key, scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const B = "https://identitytoolkit.googleapis.com/admin/v2/projects/" + P;
const lire = async u => { try { return (await j.request({ url: u })).data; } catch (e) { return { erreur: e.response ? e.response.status + " " + (e.response.data?.error?.message || "") : String(e.message).slice(0, 120) }; } };
const k = await lire(B + "/config"), g = await lire(B + "/defaultSupportedIdpConfigs");
console.log("ETAT " + JSON.stringify({ erreur: k.erreur, email: k.signIn?.email, anonyme: k.signIn?.anonymous, domaines: k.authorizedDomains, enumeration: k.emailPrivacyConfig, erreurIdp: g.erreur, fournisseurs: (g.defaultSupportedIdpConfigs || []).map(x => ({ nom: x.name.split("/").pop(), actif: !!x.enabled, client: !!x.clientId })) }));
/* Demande d'Ilias du 26/12/2026 : pouvoir creer un compte Magofeed sur le site de TEST. */
if (!k.signIn?.email?.enabled) { await j.request({ url: B + "/config?updateMask=signIn.email.enabled,signIn.email.passwordRequired", method: "PATCH", data: { signIn: { email: { enabled: true, passwordRequired: true } } } }); }
console.log("APRES e-mail actif : " + !!(await lire(B + "/config")).signIn?.email?.enabled);
/* Menage : seulement mes comptes d'essai (essai-xxxxxxxxxx@example.com). */
const l = (await j.request({ url: "https://identitytoolkit.googleapis.com/v1/projects/" + P + "/accounts:query", method: "POST", data: { returnUserInfo: true, limit: 500 } })).data.userInfo || [];
const aMoi = l.filter(x => /^essai-[0-9a-f]{10}@example\.com$/.test(x.email || "")), D = "https://firestore.googleapis.com/v1/projects/" + P + "/databases/(default)/documents/users/";
/* Le premier passage a supprime le compte sans ses donnees : on retrouve son profil par son debut d'uid. */
const q = (await j.request({ url: D.slice(0, -7) + ":runQuery", method: "POST", data: { structuredQuery: { from: [{ collectionId: "users" }], where: { fieldFilter: { field: { fieldPath: "pseudo" }, op: "EQUAL", value: { stringValue: "Puma Nocturne 922" } } } } } })).data;
const ids = new Set(aMoi.map(x => x.localId)); q.forEach(x => { const u = x.document?.name.split("/").pop(); if (u && u.startsWith("WOHuiV")) ids.add(u); });
for (const u of ids) { for (const d of ["/prive/gouts", "/prive/favoris", "/scans/5449000000996", "/scans/5449000054227", ""]) await j.request({ url: D + u + d, method: "DELETE" }); }
for (const x of aMoi) await j.request({ url: "https://identitytoolkit.googleapis.com/v1/projects/" + P + "/accounts:delete", method: "POST", data: { localId: x.localId } });
console.log("APRES menage : " + ids.size + " profil(s) d'essai, " + aMoi.length + " compte(s)");
