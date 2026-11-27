"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type PackageRow = {
  id: string;
  length: string;
  width: string;
  height: string;
  weight: string;
};

const emptyPackage = (id: string): PackageRow => ({
  id,
  length: "82",
  width: "5",
  height: "3",
  weight: "",
});

export default function ShippingPage() {
  const [packages, setPackages] = useState<PackageRow[]>(() => {
    if (typeof window === "undefined") return [emptyPackage("PKG-1"), emptyPackage("PKG-2")];
    try {
      const parsed = JSON.parse(localStorage.getItem("braun-shipping-draft-v1") || "null");
      if (Array.isArray(parsed?.packages) && parsed.packages.length > 0) return parsed.packages;
    } catch {
      // ignore
    }
    return [emptyPackage("PKG-1"), emptyPackage("PKG-2")];
  });

  const [destination, setDestination] = useState(() => {
    const def = { name: "", company: "", address: "", city: "", state: "CA", zip: "" };
    if (typeof window === "undefined") return def;
    try {
      const parsed = JSON.parse(localStorage.getItem("braun-shipping-draft-v1") || "null");
      if (parsed?.destination) return { ...def, ...parsed.destination };
    } catch {
      // ignore
    }
    return def;
  });

  const [service, setService] = useState(() => {
    if (typeof window === "undefined") return "cheapest";
    try {
      const parsed = JSON.parse(localStorage.getItem("braun-shipping-draft-v1") || "null");
      return parsed?.service || "cheapest";
    } catch {
      return "cheapest";
    }
  });
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const dimensional = useMemo(
    () =>
      packages.map((pkg) => {
        const l = Number(pkg.length) || 0;
        const w = Number(pkg.width) || 0;
        const h = Number(pkg.height) || 0;
        return Math.ceil((l * w * h) / 139);
      }),
    [packages],
  );

  const hasLongPackage = packages.some((pkg) => Number(pkg.length) >= 48);
  const totalActualWeight = packages.reduce((s, p) => s + (Number(p.weight) || 0), 0);
  const totalBillableWeight = packages.reduce((s, p, idx) => s + Math.max(Number(p.weight) || 0, dimensional[idx] || 0), 0);
  const allReady = packages.every((pkg) => Number(pkg.weight) > 0) && destination.zip.length >= 5;

  function updatePackage(id: string, field: keyof PackageRow, value: string) {
    setPackages((rows) => rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
    setSaved(false);
  }

  function saveDraft() {
    try {
      localStorage.setItem(
        "braun-shipping-draft-v1",
        JSON.stringify({ packages, destination, service, savedAt: new Date().toISOString() }),
      );
      setSaved(true);
    } catch {
      // ignore
    }
  }

  const copySummary = async () => {
    const text = [
      `BRAUN BLINDS SHIPMENT SPECS (From Ontario, CA 91761)`,
      `Ship To: ${destination.name || "—"} ${destination.company ? `(${destination.company})` : ""}`,
      `Address: ${destination.address || "—"}, ${destination.city || "—"}, ${destination.state} ${destination.zip}`,
      `Service: ${service.toUpperCase()}`,
      ...packages.map(
        (p, i) => `Box ${i + 1}: ${p.length}"L × ${p.width}"W × ${p.height}"H | Actual ${p.weight || "?"} lb | Dim ${dimensional[i]} lb`,
      ),
      `Total Boxes: ${packages.length} | Actual: ${totalActualWeight.toFixed(1)} lb | Est Billable: ${totalBillableWeight.toFixed(1)} lb`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · SHIPPING &amp; LONG-PACKAGE CALCULATOR
            </div>
            <h1 className="mt-1 font-serif text-3xl">包裹尺寸、体积重与超长件发货工作台</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              自动计算每箱体积重（L×W×H / 139）与 48 英寸以上超长件提醒，一键复制发给货代或打开 Pirate Ship 比价。
            </p>
          </div>
          <Link href="/logistics" className="rounded-lg bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34]">
            超长杆 LTL 货运比价 →
          </Link>
        </header>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">STEP 1 · DESTINATION</div>
              <h2 className="mt-1 font-serif text-xl text-[#143e34]">收货地址 / Ship To</h2>
              <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                <label className="font-bold">
                  客户姓名 / Name
                  <input value={destination.name} onChange={(e) => setDestination({ ...destination, name: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                </label>
                <label className="font-bold">
                  公司 / Company
                  <input value={destination.company} onChange={(e) => setDestination({ ...destination, company: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                </label>
                <label className="font-bold sm:col-span-2">
                  详细街道地址 / Street Address
                  <input value={destination.address} onChange={(e) => setDestination({ ...destination, address: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                </label>
                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <label className="font-bold">
                    城市 / City
                    <input value={destination.city} onChange={(e) => setDestination({ ...destination, city: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                  </label>
                  <label className="font-bold">
                    州 / State
                    <input value={destination.state} maxLength={2} onChange={(e) => setDestination({ ...destination, state: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                  </label>
                  <label className="font-bold">
                    邮编 / ZIP *
                    <input value={destination.zip} onChange={(e) => setDestination({ ...destination, zip: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                  </label>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">STEP 2 · PACKAGES</div>
                  <h2 className="mt-0.5 font-serif text-xl text-[#143e34]">包裹尺寸与重量 ({packages.length} 箱)</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPackages((rows) => [...rows, emptyPackage(`PKG-${rows.length + 1}`)])}
                  className="rounded-lg bg-[#143e34] px-3.5 py-2 text-xs font-bold text-white"
                >
                  + 增加一箱
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {packages.map((pkg, index) => (
                  <div key={pkg.id} className="rounded-xl border border-[#e3ded3] bg-[#faf8f4] p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-[#143e34]">
                        第 {index + 1} 箱 <span className="ml-1 font-mono text-[#8a9892]">{pkg.id}</span>
                      </div>
                      {packages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPackages((rows) => rows.filter((row) => row.id !== pkg.id))}
                          className="rounded bg-[#fbece8] px-2 py-0.5 text-[11px] font-bold text-[#9e3622]"
                        >
                          删除
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-5">
                      <label className="font-semibold">
                        长 L (in)
                        <input inputMode="decimal" value={pkg.length} onChange={(e) => updatePackage(pkg.id, "length", e.target.value)} className="mt-1 w-full rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                      </label>
                      <label className="font-semibold">
                        宽 W (in)
                        <input inputMode="decimal" value={pkg.width} onChange={(e) => updatePackage(pkg.id, "width", e.target.value)} className="mt-1 w-full rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                      </label>
                      <label className="font-semibold">
                        高 H (in)
                        <input inputMode="decimal" value={pkg.height} onChange={(e) => updatePackage(pkg.id, "height", e.target.value)} className="mt-1 w-full rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                      </label>
                      <label className="font-semibold">
                        实重 (lb) *
                        <input inputMode="decimal" placeholder="必填" value={pkg.weight} onChange={(e) => updatePackage(pkg.id, "weight", e.target.value)} className="mt-1 w-full rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                      </label>
                      <div className="rounded-lg border border-[#e3eae6] bg-white p-2 text-center">
                        <div className="text-[10px] text-[#64736c]">估算体积重</div>
                        <div className="font-serif text-lg font-bold text-[#143e34]">{dimensional[index]} lb</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {hasLongPackage && (
                <div className="mt-4 rounded-xl border border-[#e9d5a1] bg-[#fdf8e8] p-3 text-xs text-[#72561e]">
                  <strong>⚠ 超长件提醒：</strong>当前包裹长度 ≥ 48 英寸。下单前建议对比 UPS、FedEx、Pirate Ship 与 LTL 专线并核对超长附加费。
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">STEP 3 · SERVICE LEVEL</div>
              <h2 className="mt-0.5 font-serif text-xl text-[#143e34]">运输时效要求</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {[
                  ["cheapest", "最省钱", "Cheapest available"],
                  ["ground", "陆运经济", "Ground / economy"],
                  ["next-day", "次日加急", "Next business day"],
                ].map(([k, zh, en]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setService(k)}
                    className={`rounded-xl border p-3.5 text-left text-xs transition ${
                      service === k ? "border-[#143e34] bg-[#eef5f1] font-bold text-[#143e34]" : "border-[#e0ddd5] bg-white text-[#55665f]"
                    }`}
                  >
                    <div className="text-sm font-bold">{zh}</div>
                    <div className="mt-0.5 text-[11px] font-normal text-[#64736c]">{en}</div>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-16 space-y-4 rounded-2xl border border-[#ded9ce] bg-white p-6 shadow-sm">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">SHIPMENT SUMMARY</div>
              <h2 className="font-serif text-2xl text-[#143e34]">发货汇总</h2>
              <dl className="divide-y divide-[#eeeae2] text-xs">
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#64736c]">目的地</dt>
                  <dd className="font-bold">
                    {destination.city || "—"}, {destination.state} {destination.zip || "—"}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#64736c]">总箱数</dt>
                  <dd className="font-bold">{packages.length} 箱</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#64736c]">最长单箱</dt>
                  <dd className="font-bold">{Math.max(...packages.map((p) => Number(p.length) || 0))} in</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#64736c]">实重 / 估算计费重</dt>
                  <dd className="font-bold text-[#143e34]">
                    {totalActualWeight.toFixed(1)} / {totalBillableWeight.toFixed(1)} lb
                  </dd>
                </div>
              </dl>

              {!allReady && (
                <div className="rounded-xl bg-[#fdf0ec] p-3 text-xs font-semibold text-[#9e3622]">
                  请填写每一箱实际重量与 5 位收货邮编以便准确比价。
                </div>
              )}

              <button type="button" onClick={saveDraft} className="w-full rounded-xl bg-[#143e34] py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]">
                {saved ? "✓ 已保存本机草稿" : "保存发货资料草稿"}
              </button>
              <button type="button" onClick={() => void copySummary()} className="w-full rounded-xl border border-[#d6ddd9] bg-[#f8faf8] py-2.5 text-xs font-bold text-[#143e34]">
                {copied ? "✓ 装箱单已复制" : "📋 复制装箱尺寸发给货代"}
              </button>
              <a
                href="https://ship.pirateship.com/ship"
                target="_blank"
                rel="noreferrer"
                className="block w-full rounded-xl bg-[#d6aa58] py-2.5 text-center text-xs font-bold text-[#143e34] hover:bg-[#e5bc6f]"
              >
                打开 Pirate Ship 实时比价 ↗
              </a>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
