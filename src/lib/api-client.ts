// Usato dai componenti: classi dei pulsanti e chiamate alle route del sito.

export const PRIMARY =
  "px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-white disabled:opacity-60";
export const SECONDARY =
  "px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-60";
export const FIELD =
  "px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary";

/** Chiama una route e ne restituisce il JSON. In caso di errore lancia il messaggio del server. */
export async function callApi(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, {
    method,
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Operazione non riuscita. Riprova.");
  return data;
}
