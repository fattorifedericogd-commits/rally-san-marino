/** Il browser può tenere per un po' la pagina di ieri. Il gioco chiede al sito qual è la versione pubblicata e, se la propria è più vecchia, si riapre con un indirizzo mai visto prima. */
declare const __VERSIONE__: string;
export const VERSIONE: string = typeof __VERSIONE__ === 'string' ? __VERSIONE__ : '';
/** Indirizzo da aprire, oppure null se la versione è già quella giusta. Non insiste se è già stato aperto con quella versione. */
export function indirizzoNuovo(attuale: string, pubblicata: unknown, indirizzo: string): string | null {
  if (typeof pubblicata !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(pubblicata) || !attuale || pubblicata <= attuale) return null;
  const u = new URL(indirizzo); if (u.searchParams.get('v') === pubblicata) return null; u.searchParams.set('v', pubblicata); return u.href;
}
/** Vero se la pagina sta per riaprirsi. Senza rete, o se il sito tarda, si gioca con quello che c'è. */
export async function aggiorna(): Promise<boolean> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}versione.json?${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(2500) }); if (!r.ok) return false;
    const n = indirizzoNuovo(VERSIONE, ((await r.json()) as { versione?: unknown }).versione, location.href); if (!n) return false; location.replace(n); return true;
  } catch { return false; }
}
/** Data leggibile, mostrata nel menu. */
export const dataVersione = (): string => (VERSIONE ? new Date(`${VERSIONE}Z`).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
