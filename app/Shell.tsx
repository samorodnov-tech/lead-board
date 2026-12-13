"use client";

import { RefreshCw, PanelsTopLeft } from "lucide-react";
import { base } from "@/lib/use-items";

type Props = {
  en: boolean;
  title: string;
  stats: [string, string | number][];
  error: string;
  pending: boolean;
  refresh: () => void;
  children: React.ReactNode;
};

export default function Shell({ en, title, stats, error, pending, refresh, children }: Props) {
  return <main className="leads" lang={en ? "en" : "ru"}>
    <header>
      <div className="brand"><PanelsTopLeft aria-hidden /> Lead Board</div>
      <div className="line">
        <a className="lang" href={base + (en ? "/?lang=ru" : "/?lang=en")}>{en ? "RU" : "EN"}</a>
        <button className="quiet" onClick={refresh} disabled={pending}><RefreshCw aria-hidden />
          {pending ? (en ? "Loading…" : "Загрузка…") : (en ? "Refresh" : "Обновить")}
        </button>
      </div>
    </header>
    <h1>{title}</h1>
    <div className="stats money">{stats.map(([key, value]) =>
      <div key={key}>{key}<b>{value}</b></div>)}</div>
    {error && <div role="alert" className="error">{error}</div>}
    {children}
    <p>{en ? "Your workspace is tied to this browser for 30 days. Use test data." :
       "Доступ к записям привязан к этому браузеру на 30 дней. Используйте тестовые данные."}</p>
  </main>;
}
