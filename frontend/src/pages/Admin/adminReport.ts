export function matchesPerson(person: { name: string; email: string }, query: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return normalize(`${person.name} ${person.email}`).includes(normalize(query.trim()));
}

export function brazilDay(timestamp: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(timestamp * 1000));
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)!.value).join("-");
}

type Entry = { userId: string; amount: number; state: string; environment: string; confirmed_at?: number | null };
export function revenueReport(entries: Entry[], month: string) {
  const real = entries.filter((entry) => entry.state === "PAID" && entry.environment === "production");
  const unknown = real.filter((entry) => entry.confirmed_at == null);
  const selected = real.filter((entry) => entry.confirmed_at != null && brazilDay(entry.confirmed_at).startsWith(`${month}-`));
  const days = [...new Set(selected.map((entry) => brazilDay(entry.confirmed_at!)))].sort().reverse().map((day) => {
    const rows = selected.filter((entry) => brazilDay(entry.confirmed_at!) === day);
    return { day, people: new Set(rows.map((entry) => entry.userId)).size, payments: rows.length, amount: rows.reduce((total, entry) => total + entry.amount, 0) };
  });
  return { days, people: new Set(selected.map((entry) => entry.userId)).size, payments: selected.length,
    amount: selected.reduce((total, entry) => total + entry.amount, 0),
    unknownCount: unknown.length, unknownAmount: unknown.reduce((total, entry) => total + entry.amount, 0),
    sandboxCount: entries.filter((entry) => entry.state === "PAID" && entry.environment === "sandbox").length };
}
