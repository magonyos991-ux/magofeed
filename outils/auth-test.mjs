import { JWT } from "google-auth-library";
const c = JSON.parse(process.env.COMPTE), P = "magofeed-test";
if (c.project_id !== P) { console.error("REFUS : la cle n'est pas celle du projet de test"); process.exit(1); }
const j = new JWT({ email: c.client_email, key: c.private_key, scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const B = "https://identitytoolkit.googleapis.com/admin/v2/projects/" + P;
const lire = async u => { try { return (await j.request({ url: u })).data; } catch (e) { return { erreur: e.response ? e.response.status + " " + (e.response.data?.error?.message || "") : String(e.message).slice(0, 120) }; } };
const k = await lire(B + "/config"), g = await lire(B + "/defaultSupportedIdpConfigs");
console.log("ETAT " + JSON.stringify({ erreur: k.erreur, email: k.signIn?.email, anonyme: k.signIn?.anonymous, domaines: k.authorizedDomains, enumeration: k.emailPrivacyConfig, erreurIdp: g.erreur, fournisseurs: (g.defaultSupportedIdpConfigs || []).map(x => ({ nom: x.name.split("/").pop(), actif: !!x.enabled, client: !!x.clientId })) }));
try { const r = await j.request({ url: `https://cloudresourcemanager.googleapis.com/v1/projects/${P}:testIamPermissions`, method: "POST", data: { permissions: ["firebaseauth.configs.get", "firebaseauth.configs.update", "clientauthconfig.clients.create"] } }); console.log("DROITS " + JSON.stringify(r.data.permissions || [])); } catch (e) { console.log("DROITS inconnus " + (e.response?.status || "")); }
