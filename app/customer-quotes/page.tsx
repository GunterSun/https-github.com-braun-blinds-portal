"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Value = { fieldKey: string; totalSixteenths: number };
type Option = { id: string; labelEn: string; labelZh: string; priceDelta: number };
type Quote = {
  id: number;
  quoteNumber: string;
  version: number;
  status: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  installationFee: number;
  shippingFee: number;
  depositRequired: number;
  total: number;
  balance: number;
  terms: string;
  validUntil: string;
  renderingUrls: string[];
  options: Option[];
  selectedOptionIds: string[];
  documentSha256: string;
  signedAt: string | null;
  source: {
    property: { name: string };
    room: { name: string };
    window: { code: string };
    measurement: { version: number; values: Value[] };
    design: { version: number; combinationType: string };
  };
};

const inches = (n: number) => {
  const whole = Math.floor(n / 16);
  const r = ((n % 16) + 16) % 16;
  return r === 0 ? `${whole}"` : `${whole ? `${whole} ` : ""}${r}/16"`;
};

const DIM_LABELS: Record<string, [string, string]> = {
  width_left: ["左宽", "Width L"],
  width_center: ["中宽", "Width C"],
  width_right: ["右宽", "Width R"],
  height_left: ["左高", "Height L"],
  height_center: ["中高", "Height C"],
  height_right: ["右高", "Height R"],
};

export default function CustomerQuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [message, setMessage] = useState("");
  const [signing, setSigning] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [signature, setSignature] = useState("");
  const [accepted, setAccepted] = useState(false);

  const t = useMemo(
    () =>
      lang === "zh"
        ? {
            title: "报价审核与电子签署",
            intro: "尺寸、设计版本、效果图、产品价格、税费、安装费和运输费均来自同一不可变正式报价版本。",
            properties: "返回客户门户",
            print: "打印 / 保存 PDF",
            empty: "尚无已签发报价单。",
            saved: "✓ 配置选择已保存",
            saveError: "保存选择失败",
            signed: "✓ 报价已签署并永久锁定",
            signError: "签署失败，请重试",
            subtotal: "产品小计",
            discount: "折扣优惠",
            tax: "销售税",
            installation: "安装费",
            shipping: "运输费",
            options: "已选升级配置",
            total: "报价总计",
            deposit: "应付定金",
            balance: "安装尾款",
            valid: "有效期至",
            name: "签署人姓名（印刷体）",
            signature: "输入完整法定签名",
            accept: "我确认并接受此报价版本、已选配置、价格、条款及电子签名法律披露。",
            review: "审核条款并电子签署",
            sign: "确认签署并锁定此版本",
            cancel: "取消",
            signedLabel: "已完成电子签署",
            before: "现状 / Existing",
            option: "设计效果图 / Option",
          }
        : {
            title: "Quote Review & E-Signature",
            intro: "Measurements, design version, renderings, pricing, tax, installation, and shipping are locked to one immutable Quote version.",
            properties: "Customer Portal",
            print: "Print / Save PDF",
            empty: "No issued Quotes yet.",
            saved: "✓ Selection saved",
            saveError: "Unable to save selection",
            signed: "✓ Quote signed and locked",
            signError: "Signature failed",
            subtotal: "Product subtotal",
            discount: "Discount",
            tax: "Tax",
            installation: "Installation",
            shipping: "Shipping",
            options: "Selected upgrades",
            total: "Grand Total",
            deposit: "Deposit required",
            balance: "Balance due",
            valid: "Valid until",
            name: "Printed legal name",
            signature: "Type full legal signature",
            accept: "I accept this exact Quote version, selected options, prices, terms, and electronic-signature disclosure.",
            review: "Review Disclosure & Sign",
            sign: "Sign & Lock Exact Version",
            cancel: "Cancel",
            signedLabel: "Signed & Locked",
            before: "Existing / 现状",
            option: "Rendering / 效果图",
          },
    [lang],
  );

  const statusLabel = (s: string) =>
    ({
      issued: lang === "zh" ? "已签发待确认" : "Issued",
      option_selected: lang === "zh" ? "已选配置" : "Option Selected",
      signed: lang === "zh" ? "已签署锁定" : "Signed",
      declined: lang === "zh" ? "已拒绝" : "Declined",
    })[s] || s;

  const load = () =>
    fetch("/api/v4/customer-quotes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setQuotes(d.quotes || []));

  useEffect(() => {
    void load();
  }, []);

  const select = async (q: Quote, id: string) => {
    const selected = q.selectedOptionIds.includes(id)
      ? q.selectedOptionIds.filter((x) => x !== id)
      : [...q.selectedOptionIds, id];
    const r = await fetch("/api/v4/customer-quotes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quoteId: q.id, selectedOptionIds: selected }),
    });
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? t.saved : d.error || t.saveError);
    if (r.ok) await load();
  };

  const sign = async (q: Quote) => {
    const r = await fetch("/api/v4/customer-quotes/sign", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": `sign-${crypto.randomUUID()}-${crypto.randomUUID()}`,
      },
      body: JSON.stringify({
        quoteId: q.id,
        printedName: name,
        signatureText: signature,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        acceptDisclaimer: accepted,
      }),
    });
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? t.signed : d.error || t.signError);
    if (r.ok) {
      setSigning(null);
      setName("");
      setSignature("");
      setAccepted(false);
      await load();
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] print:bg-white print:p-0 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm print:bg-white print:p-0 print:text-[#143e34]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CLIENT QUOTES
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t.title}</h1>
            <p className="mt-1 text-xs text-[#cde0d8] print:text-[#55665f]">{t.intro}</p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold print:hidden">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-xl border border-white/25 px-3.5 py-2 text-white hover:bg-white/10"
            >
              {lang === "zh" ? "English" : "中文"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]"
            >
              🖨 {t.print}
            </button>
            <Link
              href="/customer-portal"
              className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20"
            >
              ← {t.properties}
            </Link>
          </nav>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f] print:hidden">
            {message}
          </div>
        )}

        {!quotes.length && (
          <section className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-sm text-[#64736c]">
            {t.empty}
          </section>
        )}

        {quotes.map((q) => {
          const chosen = q.options
            .filter((o) => q.selectedOptionIds.includes(o.id))
            .reduce((s, o) => s + o.priceDelta, 0);
          const final = q.total;
          const values = new Map(q.source.measurement.values.map((v) => [v.fieldKey, v.totalSixteenths]));
          return (
            <section
              key={q.id}
              className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs print:break-inside-avoid print:border-0 print:px-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-4">
                <div>
                  <div className="font-mono text-[11px] text-[#7a8780]">
                    {q.quoteNumber} · V{q.version} · SHA {q.documentSha256.slice(0, 12)}…
                  </div>
                  <h2 className="mt-1 font-serif text-2xl text-[#143e34]">
                    {q.source.property.name} · {q.source.room.name} / {q.source.window.code}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5d6e67]">
                    {q.source.design.combinationType} · Design V{q.source.design.version} · Measure V{q.source.measurement.version}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    q.status === "signed"
                      ? "bg-[#e3f3eb] text-[#17603f]"
                      : "bg-[#fdf4df] text-[#8c6115]"
                  }`}
                >
                  {statusLabel(q.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {(["width_left", "width_center", "width_right", "height_left", "height_center", "height_right"] as const).map(
                  (k) => (
                    <div key={k} className="rounded-xl bg-[#f4f7f5] px-3 py-2.5">
                      <div className="text-[10px] font-semibold uppercase text-[#6e7e77]">
                        {lang === "zh" ? DIM_LABELS[k][0] : DIM_LABELS[k][1]}
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-[#143e34]">
                        {values.has(k) ? inches(values.get(k)!) : "—"}
                      </div>
                    </div>
                  ),
                )}
              </div>

              {q.renderingUrls.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {q.renderingUrls.map((url, i) => (
                    <figure key={url} className="overflow-hidden rounded-xl border border-[#e3eae6] bg-[#fafbfa]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={lang === "zh" ? `已批准效果图 ${i + 1}` : `Approved rendering ${i + 1}`}
                        className="aspect-[16/10] w-full object-cover"
                      />
                      <figcaption className="py-1.5 text-center text-[11px] font-semibold text-[#5c6d66]">
                        {i === 0 ? t.before : t.option}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}

              {q.options.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {q.options.map((o) => {
                    const isSelected = q.selectedOptionIds.includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        disabled={q.status === "signed"}
                        onClick={() => void select(q, o.id)}
                        className={`rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                          isSelected
                            ? "border-[#143e34] bg-[#143e34] text-white"
                            : "border-[#d6ddd9] bg-[#f7faf8] text-[#1a332b] hover:border-[#143e34]"
                        } ${!isSelected ? "print:hidden" : ""}`}
                      >
                        <div className="font-bold">{lang === "zh" ? o.labelZh : o.labelEn}</div>
                        <div className="text-[11px] opacity-85">
                          {o.priceDelta >= 0 ? "+" : ""}
                          {q.currency} {o.priceDelta.toFixed(2)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="ml-auto w-full max-w-md space-y-1.5 rounded-2xl border border-[#e3eae6] bg-[#fafbfa] p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#5e6e67]">{t.subtotal}</span>
                  <strong>{q.currency} {q.subtotal.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5e6e67]">{t.discount}</span>
                  <strong>−{q.currency} {q.discountAmount.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5e6e67]">{t.tax}</span>
                  <strong>{q.currency} {q.taxAmount.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5e6e67]">{t.installation}</span>
                  <strong>{q.currency} {q.installationFee.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5e6e67]">{t.shipping}</span>
                  <strong>{q.currency} {(q.shippingFee ?? 0).toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5e6e67]">{t.options}</span>
                  <strong>{q.currency} {chosen.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between border-t border-[#d6ddd9] pt-2 text-base font-bold text-[#143e34]">
                  <span>{t.total}</span>
                  <span>{q.currency} {final.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-1 text-[#1c6b4e]">
                  <span>{t.deposit}</span>
                  <strong>{q.currency} {q.depositRequired.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between text-[#b45439]">
                  <span>{t.balance}</span>
                  <strong>{q.currency} {(final - q.depositRequired).toFixed(2)}</strong>
                </div>
              </div>

              <div className="rounded-xl bg-[#f6f4ee] px-4 py-3 text-xs text-[#4f5f58]">
                <strong>{t.valid}:</strong> {q.validUntil} · {q.terms}
              </div>

              {q.status !== "signed" ? (
                <div className="print:hidden">
                  {signing === q.id ? (
                    <div className="space-y-3 rounded-2xl border border-[#b9d6c8] bg-[#eef5f1] p-4 text-xs">
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          placeholder={t.name}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2.5 text-sm"
                        />
                        <input
                          placeholder={t.signature}
                          value={signature}
                          onChange={(e) => setSignature(e.target.value)}
                          className="rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2.5 font-serif text-sm italic"
                        />
                      </div>
                      <label className="flex items-start gap-2 font-semibold text-[#174636]">
                        <input
                          type="checkbox"
                          checked={accepted}
                          onChange={(e) => setAccepted(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>{t.accept}</span>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!name || !signature || !accepted}
                          onClick={() => void sign(q)}
                          className="rounded-xl bg-[#143e34] px-5 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
                        >
                          {t.sign}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSigning(null)}
                          className="rounded-xl border border-[#cfd7d2] bg-white px-4 py-2.5 font-semibold text-[#45564f]"
                        >
                          {t.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSigning(q.id)}
                      className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]"
                    >
                      ✍️ {t.review}
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-bold text-[#17603f]">
                  ✓ {t.signedLabel} {q.signedAt && new Date(q.signedAt).toLocaleString(lang === "zh" ? "zh-CN" : "en-US")}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
