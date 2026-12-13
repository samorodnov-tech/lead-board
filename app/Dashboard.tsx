"use client";

import { useState } from "react";
import { Plus, Check } from "lucide-react";
import { useItems } from "@/lib/use-items";
import Shell from "./Shell";

const stages = ["NEW", "ACTIVE", "WON", "LOST"] as const;
type Stage = typeof stages[number];
type Lead = {
  id: string; name: string; project: string; contact: string; amount: number;
  followUp: string | null; stage: Stage; version: number; history: { id: string; stage: Stage; note: string; createdAt: string }[];
};

export default function Dashboard({ en }: { en: boolean }) {
  const [dragged, setDragged] = useState<Lead | null>(null);
  const [target, setTarget] = useState<Stage | null>(null);
  const [query, setQuery] = useState("");
  const { items, sync, pending, error } = useItems<Lead>(en);
  const labels = en ? { NEW: "New", ACTIVE: "In progress", WON: "Won", LOST: "Lost" } :
    { NEW: "Новые", ACTIVE: "В работе", WON: "Сделка", LOST: "Отказ" };
  const locale = en ? "en-GB" : "ru-RU";
  const money = (value: number) => value.toLocaleString(locale) + " ₽";
  const [dueOnly, setDueOnly] = useState(false);
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const due = items.filter(row => (row.stage === "NEW" || row.stage === "ACTIVE") && row.followUp && row.followUp <= today);
  const visible = (dueOnly ? due : items).filter(row => [row.name, row.contact, row.project].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const sum = (...selected: Stage[]) => money(visible.filter(row => selected.includes(row.stage)).reduce((total, row) => total + row.amount, 0));
  return <Shell en={en} title={en ? "Sales pipeline" : "Воронка заявок"}
    stats={[[en ? "Open value" : "В работе и новых", sum("NEW", "ACTIVE")],
      [en ? "Won value" : "Сумма сделок", sum("WON")], [en ? "Leads" : "Заявки", visible.length]]}
    refresh={() => sync()} pending={pending} error={error}>
    {!items.length && !pending && <section className="example line">
      <div><h2>{en ? "Studio pipeline" : "Заявки веб-студии"}</h2>
        <p>{en ? "Start with five fictional projects or add a lead below." : "Начните с пяти вымышленных проектов или добавьте свою заявку."}</p>
      </div>
      <button onClick={() => sync({ sample: en ? "en" : "ru" })}>{en ? "Load sample board" : "Загрузить пример"}</button>
    </section>}
    <div className="line">
      <label>{en ? "Search leads" : "Поиск по заявкам"}
        <input type="search" placeholder={en ? "Name, contact, project" : "Имя, контакт, проект"} value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <button className="quiet" aria-pressed={dueOnly} onClick={() => setDueOnly(!dueOnly)}>
        {dueOnly ? (en ? "Show all" : "Показать все") : (en ? "Follow up today" : "Связаться сегодня") + " · " + due.length}
      </button>
      <details className="panel">
        <summary>{en ? "New lead" : "Добавить заявку"}</summary>
        <form onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = Object.fromEntries(new FormData(form));
          if (await sync({ ...data, followUp: data.followUp || null, amount: Number(data.amount) })) {
            form.reset();
            form.closest("details")!.open = false;
            setQuery("");
            setDueOnly(false);
          }
        }}>
          <div className="grid">
            <label>{en ? "Client" : "Клиент"}<input name="name" required maxLength={120} /></label>
            <label>{en ? "Contact" : "Контакт"}<input name="contact" required maxLength={120} /></label>
            <label>{en ? "Project" : "Проект"}<input name="project" required maxLength={120} /></label>
            <label>{en ? "Budget, ₽" : "Бюджет, ₽"}<input name="amount" type="number" min="0" max="1000000000" required /></label>
          </div>
          <label>{en ? "Next contact" : "Следующий контакт"}<input type="date" name="followUp" /></label>
          <button disabled={pending}><Plus aria-hidden />{en ? "Add" : "Добавить"}</button>
        </form>
      </details>
    </div>
    {dueOnly && !due.length && <p role="status">{en ? "All follow-ups complete" : "На сегодня открытых задач нет"}</p>}
    {query && !visible.length && <p role="status">{en ? "No matches" : "Совпадений нет"}</p>}
    <p className="hint">{en ? "Drag a card to change stage or open it to edit the budget and add notes." :
      "Перетащите заявку на другой этап или откройте карточку, чтобы изменить бюджет и добавить комментарий."}</p>
    <div className="board">
      {stages.map(stage => {
        const leads = visible.filter(item => item.stage === stage);
        return <section className="column" key={stage} data-stage={stage} data-target={target === stage}
          onDragOver={event => {
            if (dragged && dragged.stage !== stage) {
              event.preventDefault();
              setTarget(stage);
            }
          }}
          onDrop={event => {
            event.preventDefault();
            if (dragged && dragged.stage !== stage) {
              void sync({ id: dragged.id, version: dragged.version, stage, note: "" });
            }
            setTarget(null);
            setDragged(null);
          }}>
          <div className="line"><h3>{labels[stage]}</h3><span className="pill">{leads.length}</span></div>
          <p className="subtotal">{sum(stage)}</p>
          {!leads.length && <p className="empty">{en ? "No leads" : "Нет заявок"}</p>}
          {leads.map(lead => <article className="ticket" key={lead.id}
            draggable={!pending}
            onDragStart={event => {
              event.dataTransfer.setData("text/plain", lead.id);
              setDragged(lead);
            }}
            onDragEnd={() => { setTarget(null); setDragged(null); }}>
            <h3>{lead.project}</h3><p>{lead.name}</p><b>{money(lead.amount)}</b>
            {lead.followUp && (stage === "NEW" || stage === "ACTIVE") && <span className={"pill " + (lead.followUp < today ? "issue" : "pass")}>
              {lead.followUp < today ? (en ? "Overdue" : "Просрочено") : (en ? "Contact" : "Связаться")} · {new Date(lead.followUp + "T12:00:00").toLocaleDateString(locale)}
            </span>}
            {lead.history[0]?.note && <p className="last-note">{lead.history[0].note}</p>}
            <details>
              <summary>{en ? "Details & history" : "Карточка и история"}</summary>
              <p>{lead.contact}</p>
              <form key={lead.version} onSubmit={async event => {
                event.preventDefault();
                const form = event.currentTarget;
                const values = new FormData(form);
                await sync({ id: lead.id, version: lead.version, stage: values.get("stage"),
                  followUp: values.get("followUp") || null, note: values.get("note"), amount: Number(values.get("amount")) });
              }}>
                <label>{en ? "Stage" : "Статус"}
                  <select name="stage" defaultValue={lead.stage}>{stages.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select>
                </label>
                <label>{en ? "Budget, ₽" : "Бюджет, ₽"}
                  <input type="number" name="amount" defaultValue={lead.amount} min="0" max="1000000000" required />
                </label>
                <label>{en ? "Next contact" : "Следующий контакт"}
                  <input name="followUp" type="date" defaultValue={lead.followUp ?? ""} />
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
