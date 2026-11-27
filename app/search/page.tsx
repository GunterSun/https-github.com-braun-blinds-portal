"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Result = { type: "order" | "customer" | "address" | "invoice"; id: string; title: string; subtitle: string; href: string };
const labels: Record<Result["type"], string> = { order: "订单", customer: "客户", address: "地址", invoice: "Invoice" };

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async (value: string) => {
    const q = value.trim();
    if (q.length < 2) {
      setError("请至少输入 2 个字符");
      return;
    }
    setLoading(true);
    setError("");
    setSearched(true);
    try {
      const response = await fetch(`/api/v4/search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      if (response.status === 401) {
        location.href = "/login";
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "搜索失败");
      setResults(data.results || []);
      history.replaceState(null, "", `/search?q=${encodeURIComponent(q)}`);
    } catch (reason) {
      setResults([]);
      setError(reason instanceof Error ? reason.message : "搜索失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q") || "";
    if (initial.trim().length >= 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery(initial);
      void run(initial);
    }
  }, [run]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(query);
  };

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
            BRAUN INTERNATIONAL · GLOBAL D1 SEARCH
          </div>
          <h1 className="mt-1 font-serif text-3xl">全局智能搜索 · Global Search</h1>
          <p className="mt-1 text-xs text-[#cde0d8]">
            一次跨表搜索全部云端订单号、客户公司、联系人、手机号、邮箱、Invoice 与南加州施工地址。
          </p>
        </header>

        <form onSubmit={submit} className="flex gap-2 rounded-2xl border border-[#dedbd3] bg-white p-4 shadow-xs">
          <input
            autoFocus
            aria-label="全局搜索"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="输入订单号 (如 10001)、客户名 (Arcadia)、城市 (Irvine) 或手机号..."
            className="flex-1 rounded-xl border border-[#cfd7d2] px-4 py-2.5 text-sm outline-none focus:border-[#143e34]"
          />
          <button disabled={loading} className="rounded-xl bg-[#143e34] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749] disabled:opacity-45">
            {loading ? "搜索中…" : "搜索"}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#64736c]">快捷试搜：</span>
          {["10001", "Arcadia", "Irvine", "Claremont", "Newport", "Pasadena"].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setQuery(chip);
                void run(chip);
              }}
              className="rounded-full border border-[#d6ddd9] bg-white px-3 py-1 font-semibold text-[#143e34] hover:border-[#143e34] hover:bg-[#eef5f1]"
            >
              {chip}
            </button>
          ))}
        </div>

        {error && <div className="rounded-xl bg-[#fff0ec] p-3 text-xs font-semibold text-[#95392e]">{error}</div>}

        <section className="space-y-2.5">
          {results.map((result) => (
            <Link
              href={result.href}
              key={`${result.type}-${result.id}`}
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#dedbd3] bg-white p-4 text-xs shadow-xs transition hover:border-[#143e34] hover:bg-[#f6faf7]"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[#e8f2ee] px-2.5 py-1 text-[10px] font-bold text-[#143e34]">
                  {labels[result.type]}
                </span>
                <div>
                  <div className="text-sm font-bold text-[#143e34]">{result.title}</div>
                  <div className="text-[#64736c]">{result.subtitle || "—"}</div>
                </div>
              </div>
              <span className="font-bold text-[#9b7630]">打开 →</span>
            </Link>
          ))}
          {loading && <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">正在搜索云端数据库…</div>}
          {searched && !loading && !error && !results.length && (
            <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">未找到匹配的记录，请换一个关键词试试。</div>
          )}
        </section>
      </div>
    </main>
  );
}
