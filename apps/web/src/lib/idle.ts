/**
 * Déconnexion automatique après une période sans activité, sur le site web (espaces membre, dirigeants et Finances).
 * L'application mobile n'est pas concernée : elle passe par l'API, qui ne vérifie pas l'inactivité.
 * Fichier sans « server-only » : utilisé par le navigateur (minuterie) et par le serveur (vérification de la session).
 */

/** Durée sans activité après laquelle le compte est déconnecté. */
export const IDLE_TIMEOUT = 15 * 60_000;

/** Avertissement affiché avant la déconnexion, avec un bouton « Rester connecté ». */
export const IDLE_WARNING = 60_000;

/** Le navigateur signale l'activité au serveur au plus une fois par minute. */
export const ACTIVITY_PING = 60_000;

/**
 * Marge côté serveur : la dernière activité enregistrée peut avoir jusqu'à deux minutes de retard
 * (signal du navigateur toutes les minutes, écriture en base au plus toutes les minutes).
 * Sans elle, le serveur couperait une session encore active à l'écran.
 */
export const IDLE_SERVER_GRACE = 2 * 60_000;
