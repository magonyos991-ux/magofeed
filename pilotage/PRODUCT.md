# PRODUCT

## Publics
1. **Chercheur occasionnel** — veut UNE boisson, maintenant. Doit trouver en moins de 30 s. [déduit]
2. **Noyau passionné** — chasse, scanne, confirme chaque semaine ; recruté par TikTok/Instagram. [déduit 27/07]
3. **Commerçant** — revendique sa boutique, certifie son rayon (parcours complet, voir COMMERCANT.md). [demandé]
4. **Admin (Ilias)** — modère, importe, surveille (écran Administration, récap quotidien). [demandé]

## Boucle d'usage
Chercher une boisson → voir les magasins (vert / ? / rouge) → y aller (tracé à pied) →
confirmer ou signaler la rupture → points. Si absente partout : la **veille 🔔** prévient
quand quelqu'un la trouve (push). La veille est ce qui fait revenir l'app toute seule.

## D'où viennent les données
- Magasins : OpenStreetMap (Overpass, 3 miroirs) + Overture Maps en secours, auto-import quand une zone est vide.
- Rayons : enseignes connues → « vérifié catalogue enseigne » ; catégories → « possible » ; humains → confirmations, photos de frigo, scans.
- Boissons : catalogue data/drinks.js (~4 450) ; scan inconnu → pipeline IA (catalogue-ia.js) qui crée une fiche à vérifier.

## Argent
- Dons Ko-fi en place (sept. 2026). [demandé]
- Vérification commerçant payante via Stripe (verification-commercant.js). Détails : MONETISATION-decision.md.
- **Règle** : tout changement de modèle économique = décision d'Ilias.

## Problèmes produit connus (à travailler)
- **Ville vide** : une nouvelle ville n'a que des « possibles ». Partiellement réglé par l'auto-import et les sets d'enseignes.
- **Faux signalements** : anti-farm côté serveur (anti-farm.js, points jamais écrits par le client). Pas de score de fiabilité par contributeur [inconnu s'il est voulu].
- **Fréquence d'usage faible** (retour d'un ami, 27/07) : assumé, réponse = veille + QR partenaires.
