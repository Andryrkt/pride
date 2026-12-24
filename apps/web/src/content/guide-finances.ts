/** Guide Finances (pages /aide/finances, réservées au comptable et aux dirigeants). Modifier les textes ici, sans toucher aux pages. */
import type { GuidePage } from "./guides";

export const GUIDE_FINANCES: GuidePage[] = [
  {
    slug: "espace-finances",
    title: "L'espace Finances : qui peut faire quoi",
    summary: "La comptabilité de l'association : journal, cotisations, dépenses, budget. Statuts, art. 21 et 22.",
    steps: [
      { text: "Le comptable arrive directement dans l'espace Finances quand il se connecte : c'est le seul espace qui lui est ouvert. Les dirigeants y accèdent depuis leur espace, avec « Finances » dans le menu." },
      { text: "Le tableau de bord montre le solde du journal, les recettes et les dépenses du mois, les dépenses en attente, les paiements à vérifier et les membres en retard.", image: "espace-1.png" },
      { text: "Enregistrer (recettes, encaissements, vérification des paiements, pièces de dépense, paiement) : le comptable et le Trésorier." },
      { text: "Signer une pièce de dépense : le Trésorier. La viser : un membre du conseil d'administration autre que celui qui a signé." },
      { text: "Les autres dirigeants consultent tout, sans rien modifier. L'administrateur du site consulte aussi, mais n'a aucun droit financier." },
    ],
    tips: [
      "Une écriture validée ne peut être ni modifiée ni supprimée (statuts, art. 21) : une erreur se corrige par une écriture de rectification.",
      "Tant que le poste de Trésorier est vacant, le Coordonnateur le remplace avec les mêmes droits. Un bandeau le lui rappelle en haut de l'espace Finances.",
      "Le comptable est désigné par le conseil d'administration ou l'administrateur, sur la fiche du membre (Registre des membres).",
    ],
    links: [{ label: "Espace Finances", href: "/finances" }],
  },
  {
    slug: "recettes",
    title: "Saisir une recette et corriger une erreur",
    summary: "Les cotisations et les aides s'inscrivent seules au journal. Les autres recettes (dons, participations…) se saisissent à la main.",
    steps: [
      { text: "Ouvrez « Journal comptable ». Dans « Nouvelle recette », renseignez la date, le libellé (ex. : don, participation à une formation), le compte et le montant en ariary." },
      { text: "Si la recette concerne une commission (par exemple l'argent qu'elle a collecté lors d'une formation), choisissez-la dans « Commission ». Ajoutez le numéro de pièce si vous en avez un (ex. : REC-0012)." },
      { text: "Cliquez sur « Enregistrer la recette ». L'écriture apparaît dans le journal avec la mention « Validée · verrouillée ».", image: "journal-1.png" },
      { text: "Une erreur ? Sur l'écriture concernée, indiquez le motif (ex. : montant erroné) et cliquez sur « Enregistrer la rectification ». Une écriture inverse du même montant annule l'effet de l'erreur ; les deux restent visibles." },
      { text: "Saisissez ensuite la bonne écriture, comme une nouvelle recette." },
    ],
    tips: [
      "Les dépenses ne se saisissent pas ici : elles passent par une pièce de dépense signée et visée (page « Dépenses : de la pièce au paiement »).",
      "Une écriture ne se rectifie qu'une fois, et une rectification ne se rectifie pas : en cas de nouvelle erreur, saisissez une nouvelle écriture.",
      "Le compte choisi sert au livre comptable et au suivi du budget. Les cotisations et les aides reçoivent leur compte automatiquement.",
    ],
    links: [{ label: "Journal comptable", href: "/finances/journal" }],
  },
  {
    slug: "especes",
    title: "Encaisser une cotisation en espèces",
    summary: "Le membre paie en main propre : vous enregistrez les mois réglés, il reçoit son reçu dans son espace.",
    steps: [
      { text: "Ouvrez « Encaisser en espèces ». Choisissez le membre dans la liste (nom et numéro de membre), puis cliquez sur « Afficher ses échéances »." },
      { text: "Cochez les mois que le membre vous règle, dans « Mois réglés en espèces ».", image: "especes-1.png" },
      { text: "Après avoir reçu l'argent, cliquez sur « Enregistrer le paiement en espèces »." },
      { text: "Le reçu est créé dans l'espace du membre (« Mes cotisations ») et la recette s'inscrit au journal comptable." },
    ],
    tips: [
      "« Ce membre est à jour de ses cotisations » : il n'y a rien à encaisser.",
      "Le reçu et l'écriture sont définitifs : vérifiez les mois cochés avant d'enregistrer.",
    ],
    links: [{ label: "Encaisser en espèces", href: "/finances/encaisser" }],
  },
  {
    slug: "paiements-mobile-money",
    title: "Numéros mobile money et paiements à vérifier",
    summary: "Les membres envoient l'argent aux numéros de l'association et le déclarent ; le comptable ou le Trésorier le vérifie avant le reçu.",
    steps: [
      { text: "Dans « Numéros mobile money », renseignez le numéro et le nom du titulaire pour chaque opérateur, puis « Enregistrer ». Sans numéro, l'opérateur n'est pas proposé aux membres. Réservé au Trésorier et au conseil d'administration.", image: "numeros-1.png" },
      { text: "À chaque déclaration, le comptable et le Trésorier reçoivent un e-mail. Ouvrez « Paiements à vérifier » : pour chaque paiement, le numéro d'envoi, le numéro de l'association, la référence et le montant." },
      { text: "Sur le compte de l'association, contrôlez la référence et le montant. La capture jointe (« Voir la capture jointe ») ne remplace pas ce contrôle." },
      { text: "Si l'argent est bien arrivé, cliquez sur « Argent reçu : confirmer » : le reçu est créé et la recette s'inscrit au journal." },
      { text: "Sinon, ouvrez « Refuser ce paiement », indiquez le motif du refus et cliquez sur « Refuser le paiement » : le membre est prévenu et ses mois redeviennent à payer." },
    ],
    tips: [
      "Personne ne vérifie son propre paiement : une autre personne doit s'en charger.",
      "Vérifiez chaque chiffre d'un numéro avant de l'enregistrer : l'argent des membres partira vers ce numéro. Chaque changement est tracé et signalé par e-mail à l'association.",
      "Les frais d'envoi sont à la charge du membre : le montant reçu doit correspondre aux mois déclarés.",
    ],
    links: [
      { label: "Paiements à vérifier", href: "/finances/verifier" },
      { label: "Numéros mobile money", href: "/finances/numeros" },
    ],
  },
  {
    slug: "depenses",
    title: "Dépenses : de la pièce au paiement",
    summary: "Statuts, art. 22 : toute dépense passe par une pièce signée par le Trésorier et visée par un membre du conseil d'administration, avant d'être payée.",
    steps: [
      { text: "Préparer (comptable ou Trésorier) : dans « Dépenses à viser », bloc « Nouvelle pièce de dépense », décrivez l'objet, choisissez la ligne du budget adopté, ou un compte « Hors budget », saisissez le montant ; si la dépense sert une activité du plan d'action, choisissez-la dans « Activité du plan d'action (facultatif) » (elle apparaîtra dans le suivi et l'évaluation) ; puis « Préparer la pièce ». Elle reçoit un numéro (PJ-0001…).", image: "depenses-1.png" },
      { text: "Aide de solidarité accordée : elle apparaît dans « Aides de solidarité accordées, pièce à préparer ». Cliquez sur « Préparer la pièce » : le montant et le compte « Aides de solidarité » sont repris, et la pièce est imputée à la ligne générale de ce compte si le budget en a une." },
      { text: "Signer : le Trésorier reçoit un e-mail, contrôle la pièce et clique sur « Signer (Trésorier) »." },
      { text: "Viser : les membres du conseil d'administration sont prévenus. Un membre du CA autre que le signataire clique sur « Viser (CA) »." },
      { text: "Payer : le comptable ou le Trésorier paie, puis clique sur « Enregistrer le paiement ». La dépense s'inscrit au journal ; pour une aide, le membre est prévenu qu'elle est versée." },
      { text: "Une pièce incomplète ? Avant le visa, indiquez le motif (ex. : facture manquante) et cliquez sur « Rejeter la pièce » : son auteur est prévenu." },
    ],
    tips: [
      "Un e-mail part à chaque étape vers la personne qui doit agir. Le tableau de bord de l'espace Finances montre aussi les « Dépenses en attente ».",
      "Une pièce qui dépasse sa ligne de budget affiche « dépassement de … » : c'est un avertissement, la pièce n'est pas bloquée. Le signataire et le membre du CA qui vise le voient.",
      "Celui qui a signé une pièce ne peut pas la viser, même s'il est membre du CA.",
    ],
    links: [{ label: "Dépenses à viser", href: "/finances/depenses" }],
  },
  {
    slug: "budget",
    title: "Préparer et faire adopter le budget",
    summary: "Un budget par année, préparé ligne par ligne, adopté par le conseil d'administration, puis comparé au réalisé.",
    steps: [
      { text: "Ouvrez « Budget » et cliquez sur « Préparer le budget » de l'année : un brouillon est créé." },
      { text: "Dans « Ajouter ou modifier une ligne », choisissez le compte (côté recettes ou dépenses), la commission ou « Général », une description (ex. : 4 ateliers de formation) et le montant prévu, puis « Enregistrer la ligne ».", image: "budget-1.png" },
      { text: "Une ligne par compte et par commission : saisir à nouveau le même compte pour la même commission remplace son montant. « Retirer » supprime une ligne du brouillon." },
      { text: "Les lignes générales sont saisies par le comptable, le Trésorier ou le Coordonnateur. Les responsables d'une commission saisissent les lignes de leur commission depuis leur espace membre (« Budget de ma commission »)." },
      { text: "Après la réunion du conseil d'administration, un membre du CA indique la date de la réunion et clique sur « Adopter le budget ». Le budget est alors verrouillé." },
      { text: "Le suivi compare, pour chaque ligne, le prévu, le réalisé, l'engagé (pièces en cours) et le reste. « Exporter le suivi (CSV) » l'ouvre dans un tableur." },
    ],
    tips: [
      "Pour changer un budget adopté, cliquez sur « Préparer un budget rectificatif » : il reprend les lignes, puis suit le même circuit d'adoption. L'ancienne version passe « Remplacé » et reste consultable.",
      "Chaque pièce de dépense est imputée à une ligne du budget adopté de l'année : sans budget adopté, les dépenses sont « Hors budget ».",
    ],
    links: [{ label: "Budget", href: "/finances/budget" }],
  },
  {
    slug: "livre-et-exports",
    title: "Livre comptable, retards et exports pour l'AG",
    summary: "Les chiffres à présenter à l'assemblée générale : totaux par compte, journal complet, cotisations en retard.",
    steps: [
      { text: "« Livre comptable » regroupe les écritures du journal par compte, avec le total de chaque compte. Choisissez l'exercice (l'année) en haut de la page.", image: "livre-1.png" },
      { text: "« Journal comptable » › « Exporter pour l'AG (CSV) » : toutes les écritures de l'exercice, à ouvrir dans un tableur pour le rapport financier." },
      { text: "« Paiements et retards » montre les 100 derniers paiements de cotisations et les membres qui ont au moins un mois impayé." },
    ],
    tips: [
      "Les écritures saisies avant la création des comptes apparaissent dans « Non classé (avant le livre) », sauf les cotisations.",
      "Le rapport financier validé peut être publié dans Documents officiels (type « Rapport d'activité ou financier »).",
    ],
    links: [
      { label: "Livre comptable", href: "/finances/livre" },
      { label: "Paiements et retards", href: "/finances/paiements" },
    ],
  },
];
