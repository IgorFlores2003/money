import { useCallback, useEffect, useMemo, useState } from "react";
import { brl, personBalances, type Transaction } from "../../../shared/finance";
import { api, post } from "../../api";
import { monthLabel } from "../../../shared/finance";
import { ask, ErrorNote, PageHeader, Spinner, Stat } from "../../components";
import { useAction } from "../../hooks/useAction";
import { useStore } from "../../store";
import Friends from "./Friends";
import PersonCard from "./PersonCard";

/** Quem me deve e a quem eu devo, somando tudo em aberto de todos os meses. */
export default function People() {
  const { transactions, reload } = useStore();
  const [open, setOpen] = useState<Transaction[] | null>(null);
  const [selected, setSelected] = useState("");
  const [month, setMonth] = useState(""); // "" = todos os meses
  const { error, setError, run } = useAction();

  const load = useCallback(
    () => api<Transaction[]>("people").then(setOpen).catch((e) => setError((e as Error).message)),
    [setError],
  );
  // Recarrega quando o mês muda ou algo é lançado.
  useEffect(() => {
    void load();
  }, [load, transactions]);

  async function settle(person: string, balance: number) {
    const ok = await ask(
      month ? `Quitar ${monthLabel(month)} com ${person}?` : `Quitar tudo com ${person}?`,
      [{ label: "Marcar tudo como pago", value: "yes" }],
      balance > 0 ? `${person} te pagou ${brl(balance)}.` : `Você pagou ${brl(-balance)} a ${person}.`,
    );
    if (!ok) return;
    await run(async () => {
      await post("people/settle", { person, month: month || undefined });
      await Promise.all([load(), reload()]);
    });
  }

  const months = useMemo(() => [...new Set((open ?? []).map((t) => t.month))].sort(), [open]);
  if (!open) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  const shown = month ? open.filter((t) => t.month === month) : open;
  const people = personBalances(shown);
  const owed = people.filter((p) => p.balance > 0).reduce((t, p) => t + p.balance, 0);
  const owe = people.filter((p) => p.balance < 0).reduce((t, p) => t - p.balance, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Pessoas" />
      <div className="grid grid-cols-2 gap-3">
        <Stat card size="lg" label="Me devem" value={brl(owed)} tone="pos" />
        <Stat card size="lg" label="Eu devo" value={brl(owe)} tone="neg" />
      </div>
      <select className="field" aria-label="Mês" value={month} onChange={(e) => setMonth(e.target.value)}>
        <option value="">Todos os meses</option>
        {months.map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </select>
      <ErrorNote>{error}</ErrorNote>
      <Friends />
      {people.length === 0 ? (
        <p className="card py-10 text-center text-ink-500">
          Nada em aberto. Ao lançar uma despesa ou receita, escolha “Devo a alguém” ou “Alguém me deve”.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {people.map((p) => (
            <PersonCard
              key={p.person}
              balance={p}
              items={shown.filter((t) => t.person?.trim().toLowerCase() === p.person.toLowerCase())}
              expanded={selected === p.person}
              onToggle={() => setSelected(selected === p.person ? "" : p.person)}
              onSettle={() => settle(p.person, p.balance)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
