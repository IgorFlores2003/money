import { useCallback, useEffect, useState } from "react";
import { api, del, post } from "../../api";
import { ask, ErrorNote } from "../../components";
import { useAction } from "../../hooks/useAction";

export interface Friend {
  id: string;
  name: string;
  email: string;
  status: "invited" | "request" | "accepted";
  linked_user_id: string | null;
}

/** Pessoas vinculadas a outra conta: o que você lança com elas aparece lá (e vice-versa). */
export default function Friends({ onChange }: { onChange?: (friends: Friend[]) => void }) {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const { error, setError, run } = useAction();

  const load = useCallback(
    () =>
      api<Friend[]>("friends")
        .then((f) => {
          setFriends(f);
          onChange?.(f);
        })
        .catch((e) => setError((e as Error).message)),
    [setError, onChange],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const add = () =>
    run(async () => {
      await post("friends", { name, email });
      setName("");
      setEmail("");
      setAdding(false);
      await load();
    });

  const accept = (f: Friend) =>
    run(async () => {
      await post("friends/accept", { id: f.id });
      await load();
    });

  async function remove(f: Friend) {
    const ok = await ask(
      `Desvincular ${f.name}?`,
      [{ label: "Desvincular", value: "yes" }],
      "Os lançamentos já espelhados continuam, mas os novos não serão mais compartilhados.",
    );
    if (!ok) return;
    await run(async () => {
      await del(`friends/${f.id}`);
      await load();
    });
  }

  const label = (f: Friend) =>
    f.status === "accepted" ? "vinculada" : f.status === "request" ? "quer compartilhar com você" : "aguardando aceite";

  return (
    <section className="card flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Contas vinculadas</h2>
        <button className="btn-secondary" onClick={() => setAdding(!adding)}>
          {adding ? "Cancelar" : "Vincular pessoa"}
        </button>
      </div>
      <p className="text-sm text-ink-500">
        Vincule uma pessoa que também usa o app. Ao lançar com o nome dela, o lançamento aparece na conta dela,
        invertido (você deve → ela te deve), e o “pago” vale para os dois.
      </p>
      {adding && (
        <div className="flex flex-col gap-2">
          <input className="field" placeholder="Nome (como você chama)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <input className="field" type="email" placeholder="E-mail da conta dela" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn-primary" onClick={add} disabled={!name.trim() || !email.trim()}>
            Enviar convite
          </button>
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
      <ul className="flex flex-col gap-2">
        {friends.map((f) => (
          <li key={f.id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{f.name}</span>
              <span className="block truncate text-xs text-ink-500">
                {f.email} · {label(f)}
              </span>
            </span>
            {f.status === "request" && (
              <button className="btn-primary" onClick={() => accept(f)}>
                Aceitar
              </button>
            )}
            <button className="btn-secondary" onClick={() => remove(f)}>
              {f.status === "request" ? "Recusar" : "Remover"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
