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
