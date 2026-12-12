# DESIGN

Valeurs **lues dans app.css le 11/12/2026**, pas recopiées d'un souvenir.

## Identité
- Logo : « M » arrondi sur fond noir, point doré #c69a57. Validé par Moha (ami designer), qui conseille **3 couleurs maximum**. [demandé]
- Police : **Space Grotesk** partout (font-family:inherit ailleurs).
- Fond clair `--app-bg:#f4f2ee` (crème), texte `--s1:#1a1714`. Fond sombre `#151210`.
- Action principale `--cta-bg:#e67e22` (orange). Statuts : ok `#166534`, alerte `#92400e`, danger `#b91c1c`.
- Rayons : app 46px, cartes 20px, champs 15px, puces en pilule.
- Thèmes : clair / sombre / auto. [demandé]

## Ce qu'Ilias veut [demandé]
- **Zéro émoji dans l'interface** (puces, réglages, icônes). De **vrais logos** de marques, pas des monogrammes.
- Carte « façon appli VTC » : tuiles CARTO clair/sombre, pins avec initiale d'enseigne, animation d'apparition, point bleu pulsant.
- Carte **honnête à 3 niveaux** : vert coché = l'a ; « ? » orange = possible ; rouge ✕ = ne l'a pas. Légende toujours visible (les boutons zoom ont été déplacés pour ne pas la cacher).
- Tout bouton doit être **à sa place logique** (ex. outil photos déplacé de la fiche boisson vers la fiche magasin : « la pièce ne colle pas »).
- iPhone d'abord : encoche, safe-area, boutons ≥ 44 px.

## Animations et zones denses [validé par Ilias le 11/12]
- Expressif mais **sans vibration** : un seul pop (échelle 0 → 1,12 → 1, ~260 ms), aucune chute, aucun rebond répété, aucune rotation.
- Arrivée d'un groupe de pins : **0,25 s au total**, quel que soit leur nombre.
- Zone dense : jamais de pin posé sur un autre. **Pas de bulle noire à chiffre** (refusée le 11/12). **Choisi le 11/12 : petits points pour tous + gros pin pour ceux qui ont la boisson + pile « +N » quand deux gros pins se touchent.**

## Règle anti-fade [demandé 12/12]
« transparent, fade, pas attirant » : pas de voile d'opacité sur la carte, pas de gris sur gris, points pleins avec
contour blanc 2,5 px et ombre, magasin sans enseigne en or #c69a57, « +N » sur orange #e67e22.

## Écarts connus à vérifier [déduit]
- Émojis : **mesuré le 11/12, aucun émoji pictographique dans index.html** ; seuls restent des symboles typographiques (✓ ×37, ✕ ×37, ★ ×13, ⛶ ×4, ☆ ×3). Conforme. (Une première version de ce fichier affirmait le contraire de mémoire : c'était faux.)
- Nombre de couleurs réellement utilisées > 3 (orange CTA + or + vert/ambre/rouge de statut) : les couleurs de statut comptent-elles ? [inconnu]

## Méthode
- Toute direction nouvelle = **trois pistes en maquettes**, choix motivé par FEEDBACK.md, captures avant/après dans le résumé. Depuis le 11/12 au soir, Ilias délègue le choix (« tout solo ») ; l'identité de marque (logo, couleurs de marque, police) reste à lui.
- Régression visuelle : captures Playwright 390×844 clair + sombre, comparées à main (outils/captures-ecrans.mjs, tâche T-003).
