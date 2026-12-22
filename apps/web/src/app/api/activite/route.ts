import { getViewer } from "@/lib/session";

/**
 * Signal d'activité envoyé par le navigateur (au plus une fois par minute, pendant que le membre utilise la page) :
 * met à jour la dernière activité de la session. 401 si la session est déjà fermée.
 */
export async function POST() {
  const v = await getViewer();
  return new Response(null, { status: v ? 204 : 401 });
}
