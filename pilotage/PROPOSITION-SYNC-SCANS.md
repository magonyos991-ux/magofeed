# Proposition : synchroniser les vrais scans dans Firebase (18/12/2026)

Statut : **PROPOSITION**, rien n'est déployé. Les règles Firestore ne sont pas modifiées.
Décision attendue d'Ilias avant tout code serveur.

## Aujourd'hui (branche exp/vitrine)
- Une **vue** (ouvrir une fiche) : `magoVues`, sur le téléphone ; elle alimente le compteur
  communautaire `stats/scanCounts` (popularité), comme depuis toujours.
- Un **vrai scan** (code-barre ou photo reconnus, `recordScan`) : `magoScansReels`, sur le téléphone seulement.
- L'**acquis** d'avant la séparation : figé dans `magoScanBase`.
- Limite : un scan fait sur un téléphone n'existe pas sur un autre, et se perd si la personne efface Safari.

## Ce que je propose
1. **Un document par code et par personne** : `users/{uid}/scans/{code}`.
   L'identifiant du document EST le code normalisé (chiffres seuls, 8 à 14) : un même code
   scanné dix fois reste UN document. Les doublons sont impossibles par construction.
   Champs : `code`, `drinkId` (ou null), `premier` (heure serveur), `dernier` (heure serveur), `n`.
   Aucune position, aucune photo, aucun texte libre.
2. **Règles** (à écrire et éprouver dans `tests-regles`, avec Ilias) :
   - lecture et écriture par le propriétaire seul (`request.auth.uid == uid`), compte non anonyme ;
   - création : champs exacts, `premier == request.time`, code de 8 à 14 chiffres avec **clé de contrôle EAN valide** ;
   - mise à jour : seulement `n + 1` et `dernier`, au plus une fois toutes les 30 secondes par code ;
   - le client n'écrit jamais de points, de badge ni de compteur global (règle existante, inchangée).
3. **Une Cloud Function** déclenchée à la création d'un scan :
   - incrémente `userStats.scansReels` (champ serveur) et le compteur communautaire des vrais scans
     `stats/scansReels/{code}` (agrégé, sans uid) ;
   - **plafond anti-abus** : au-delà de 150 nouveaux codes par jour et par personne, le scan est gardé
     mais ne compte plus (ni badge, ni points, ni tendance), et l'admin le voit ;
   - c'est elle, et elle seule, qui attribue les points et le badge Scanneur.
4. **Reprise de l'existant**, une seule fois, à la connexion : les codes de `magoScansReels` sont créés
   avec la même règle (doublons impossibles). L'acquis `magoScanBase` est envoyé à une fonction
   appelable qui le plafonne (500) et l'écrit une fois dans `userStats.scanBaseHist`. Rien n'est remis à zéro.
5. **Sans compte** : tout reste sur le téléphone, comme aujourd'hui ; la reprise se fait à la création du compte.

## Ce que ça demande
- Écrire et éprouver les règles (banc `functions-a-deployer/tests-regles`), puis la fonction.
- Un déploiement serveur (`serveur.yml`, quoi=tout) : **décision d'Ilias**.
- Côté app : la lecture des scans synchronisés dans le profil collectionneur.

## Questions pour Ilias
- Le plafond : 150 nouveaux codes par jour te paraît-il juste ?
- Les tendances communautaires doivent-elles montrer les vrais scans, les vues, ou les deux ?
