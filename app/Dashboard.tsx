"use client";

import { useState } from "react";
import { Plus, Check } from "lucide-react";
import { useItems } from "@/lib/use-items";
import Shell from "./Shell";

const stages = ["NEW", "ACTIVE", "WON", "LOST"] as const;
type Stage = typeof stages[number];
type Lead = {
  id: string; name: string; project: string; contact: string; amount: number;
  stage: Stage; version: number; history: { id: string; stage: Stage; note: string; createdAt: string }[];
};

export default function Dashboard({ en }: { en: boolean }) {
  const [query, setQuery] = useState("");
  const { items, sync, pending, error } = useItems<Lead>(en);
  const labels = en ? { NEW: "New", ACTIVE: "In progress", WON: "Won", LOST: "Lost" } :
    { NEW: "Новые", ACTIVE: "В работе", WON: "Сделка", LOST: "Отказ" };
  const locale = en ? "en-GB" : "ru-RU";
  const money = (value: number) => value.toLocaleString(locale) + " ₽";
  const visible = items.filter(row => [row.name, row.contact, row.project].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const sum = (...selected: Stage[]) => money(visible.filter(row => selected.includes(row.stage)).reduce((total, row) => total + row.amount, 0));
  return <Shell en={en} title={en ? "Sales pipeline" : "Воронка заявок"}
    stats={[[en ? "Open value" : "В работе и новых", sum("NEW", "ACTIVE")],
      [en ? "Won value" : "Сумма сделок", sum("WON")], [en ? "Leads" : "Заявки", visible.length]]}
    refresh={() => sync()} pending={pending} error={error}>
    <div className="line">
      <label>{en ? "Search leads" : "Поиск по заявкам"}
        <input type="search" placeholder={en ? "Name, contact, project" : "Имя, контакт, проект"} value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <details className="panel">
        <summary>{en ? "New lead" : "Добавить заявку"}</summary>
        <form onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = Object.fromEntries(new FormData(form));
          if (await sync({ ...data, amount: Number(data.amount) })) {
            form.reset();
            form.closest("details")!.open = false;
            setQuery("");
          }
        }}>
          <div className="grid">
            <label>{en ? "Client" : "Клиент"}<input name="name" required maxLength={120} /></label>
            <label>{en ? "Contact" : "Контакт"}<input name="contact" required maxLength={120} /></label>
            <label>{en ? "Project" : "Проект"}<input name="project" required maxLength={120} /></label>
            <label>{en ? "Budget, ₽" : "Бюджет, ₽"}<input name="amount" type="number" min="0" max="1000000000" required /></label>
          </div>
          <button disabled={pending}><Plus aria-hidden />{en ? "Add" : "Добавить"}</button>
        </form>
      </details>
    </div>
    {query && !visible.length && <p role="status">{en ? "No matches" : "Совпадений нет"}</p>}
    <div className="board">
      {stages.map(stage => {
        const leads = visible.filter(item => item.stage === stage);
        return <section className="column" key={stage}>
          <div className="line"><h3>{labels[stage]}</h3><span className="pill">{leads.length}</span></div>
          {!leads.length && <p className="empty">{en ? "No leads" : "Нет заявок"}</p>}
          {leads.map(lead => <article className="ticket" key={lead.id}>
            <h3>{lead.project}</h3><p>{lead.name}</p><b>{money(lead.amount)}</b>
            <details>
              <summary>{en ? "Details & history" : "Карточка и история"}</summary>
              <p>{lead.contact}</p>
              <form key={lead.version} onSubmit={async event => {
                event.preventDefault();
                const form = event.currentTarget;
                await sync({ id: lead.id, version: lead.version, ...Object.fromEntries(new FormData(form)) });
              }}>
                <label>{en ? "Stage" : "Статус"}
                  <select name="stage" defaultValue={lead.stage}>{stages.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select>
                </label>
                <label>{en ? "Note" : "Комментарий"}<textarea name="note" maxLength={500} /></label>
                <button disabled={pending}><Check aria-hidden />{en ? "Save" : "Сохранить"}</button>
              </form>
              {lead.history.map(entry => <div key={entry.id} className="row">
                <small>{new Date(entry.createdAt).toLocaleString(locale)} · {labels[entry.stage]}</small>
                <p>{entry.note}</p>
              </div>)}
            </details>
          </article>)}
        </section>;
      })}
    </div>
  </Shell>;
}
