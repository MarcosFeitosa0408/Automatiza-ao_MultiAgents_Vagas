import { expect, it } from "vitest";
import { matchesPerson, revenueReport } from "./adminReport";

it("busca parte do nome sem distinguir acento ou maiúscula e também e-mail", () => {
  const person = { name: "José Marcos", email: "jose@example.invalid" };
  expect(matchesPerson(person, " JOSE ")).toBe(true);
  expect(matchesPerson(person, "MARCOS")).toBe(true);
  expect(matchesPerson(person, "example.invalid")).toBe(true);
  expect(matchesPerson(person, "Maria")).toBe(false);
});

it("separa teste e pendência, conta pessoas únicas e respeita a virada do mês em Brasília", () => {
  const entry = { userId: "a", amount: 1990, state: "PAID", environment: "production", confirmed_at: Date.parse("2026-12-01T02:59:00Z") / 1000 };
  const report = revenueReport([
    entry, { ...entry, amount: 2990 },
    { ...entry, userId: "b" },
    { ...entry, environment: "sandbox" },
    { ...entry, state: "WAITING" },
    { ...entry, confirmed_at: null },
    { ...entry, confirmed_at: Date.parse("2026-12-01T03:00:00Z") / 1000 },
  ], "2026-11");
  expect(report).toEqual({ days: [{ day: "2026-11-30", people: 2, payments: 3, amount: 6970 }],
    people: 2, payments: 3, amount: 6970, unknownCount: 1, unknownAmount: 1990, sandboxCount: 1 });
});
