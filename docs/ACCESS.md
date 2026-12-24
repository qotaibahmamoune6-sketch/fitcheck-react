# FitCheck — Qui peut voir et faire quoi (phase 40)

Les règles sont appliquées **par la base de données** (Supabase, règles par ligne), pas seulement par l'écran : une personne qui appelle l'API à la main obtient les mêmes refus. Elles sont dans `supabase/migrations/`. Ce document les résume ; il ne prouve pas à lui seul que le service est sûr (voir « Limites »).

Rôles : **visiteur** (sans compte), **membre** (connecté·e), **auteur** (membre qui a publié la story), **propriétaire** (de sa Squad, de ses collections).

## Règle de base : quand une story est visible

Une story est renvoyée à un membre seulement si **toutes** ces conditions sont vraies :
1. elle n'est pas expirée, pas supprimée, pas masquée par la modération ;
2. elle est Public, **ou** le membre en est l'auteur, **ou** l'auteur l'a mis·e dans sa Squad **et ils ont la même tranche d'âge** (15-17 ou 18+, proposition D24) ;
3. aucun des deux n'a bloqué l'autre (phase 42).

Tout ce qui touche une story (J'aime, réaction, enregistrement, rangement dans une collection, lecture d'un profil) repasse par cette règle.

## Tableau

| Donnée | Visiteur | Membre | Remarques |
|---|---|---|---|
| Profil (pseudo, couleur, bio) | rien | le sien ; celui d'un auteur dont il voit au moins une story ; celui des membres de sa Squad | **Pas d'annuaire** : impossible de lister tous les membres. Seule la bio est modifiable ; le pseudo ne change pas |
| E-mail | rien | le sien | Jamais exposé par l'API de données |
| Tranche d'âge, règles acceptées | rien | les siennes | Personne d'autre ne la lit ; elle sert au serveur (Squad) |
| Réglages (nom avec les réactions) | rien | les siens | Lecture et modification |
| Squad | rien | sa liste : lire, ajouter, retirer (50 max.) | Un membre ne sait pas qui l'a mis·e dans sa Squad. On ne peut pas s'ajouter dans la Squad d'un autre |
| Story | rien | selon la règle de base ; colonnes : format, audience, occasion, description, dates, auteur | Le **fuseau horaire** de l'auteur (indice de lieu), le chemin de photo et les champs de modération ne sont pas lisibles. Publication **seulement** par `publish_story` (contrôles, limite de 10 par 24 h, fin fixée par le serveur). Pas de modification ni suppression pour l'instant (phase 44) |
| J'aime / Passer | rien | les siens ; un par story visible, pas sur ses propres stories | L'auteur ne voit **jamais** qui a passé ou aimé |
| Réaction | rien | les siennes ; une par story visible, pas sur ses propres stories ; 60 envois/heure | L'auteur voit le type de chaque réaction par `reactions_on_my_story`, et le pseudo **seulement** si la personne l'a choisi |
| Blocages | rien | les siens : lire, bloquer (200 max.), débloquer | La personne bloquée ne lit pas qu'elle l'est. Le bloqueur lit encore le profil bloqué (pour débloquer ou signaler) |
| Signalements | rien | les siens : envoyer, relire la cible, la raison et le statut | La personne signalée ne voit rien. Les précisions ne sont relisibles par personne via l'API |
| Enregistrés, collections | rien | les siens seulement ; seulement des stories visibles ; 50 collections | Une story expirée disparaît des collections aussitôt |

## Ce qui a changé à la phase 40

- **Annuaire fermé.** Avant, tout membre connecté pouvait lister tous les pseudos et bios, mineurs compris. Maintenant un profil n'est lisible que dans les trois cas du tableau.
- **Fuseau horaire caché.** Il était lisible par toute personne qui voyait la story.
- **Squad entre tranches d'âge.** Une personne de 18+ et une de 15-17 peuvent figurer dans la liste l'une de l'autre, mais les stories Squad ne sont pas partagées entre elles. Le serveur ne renvoie aucune erreur à ce sujet : l'ajout « réussit », pour qu'on ne puisse pas deviner l'âge de quelqu'un en essayant. L'écran l'explique à tout le monde.
- **Gestion de la Squad dans l'app** : « Ajouter à ma Squad » sur le profil de quelqu'un (ouvert depuis un de ses looks), liste et « Retirer » dans Profil → Réglages → Mon compte. Pas de recherche par nom (choix d'origine : éviter le repérage de comptes).
- **Limite de 50 membres** par Squad, et un index pour la vérification « suis-je dans sa Squad ».

## Vérifié (test `react10.cjs`, comptes de test, données fictives effacées ensuite)

41 vérifications, toutes réussies : visiteur sans aucun accès aux 10 tables ni à la publication ; pas d'annuaire ; colonnes cachées ; impossible d'écrire une story sans `publish_story`, de modifier la story, la bio ou les réglages d'un autre, de se mettre dans la Squad d'un autre ou la sienne, de changer de pseudo ; Squad ajoutée depuis l'écran puis retirée, avec effet immédiat sur la visibilité ; 15-17 ans dans la Squad d'une 18+ : stories Squad non partagées, stories publiques toujours visibles ; axe sans violation sur le profil d'une personne, Mon compte et les réactions reçues.

## Limites (ce que ces règles ne règlent pas)

- **Le blocage** (phase 42) se remarque, et la personne bloquée peut créer un autre compte : il ne protège pas d'une personne déterminée.
- **Personne ne traite encore les signalements** (phase 43, décision D4).
- **Les stories publiques sont visibles par tous les membres**, de tous âges : une personne de 18+ voit les stories publiques des 15-17 ans et peut y réagir. Seule la modération (phases 41-43) peut traiter un comportement déplacé.
- **La tranche d'âge est déclarée**, pas vérifiée : la séparation des Squad ne vaut que ce que vaut la déclaration.
- **`pseudo_available`** répond, sans compte, si un pseudo existe : nécessaire pour l'inscription, mais cela permet de tester des pseudos un par un.
- L'**équipe** (accès au tableau de bord Supabase) voit tout, y compris les e-mails et les tranches d'âge. Qui y a accès est à décider (D4).
- Le service d'authentification n'a pas la **protection contre les mots de passe divulgués** activée (réglage du tableau de bord Supabase, offre payante selon le plan) : à décider avant le pilote.
- Les sauvegardes de la base gardent des copies de tout pendant leur durée de conservation.
