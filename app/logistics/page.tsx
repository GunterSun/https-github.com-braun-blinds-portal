"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Carrier = { name: string; kind: string; base: number; days: string; note: string };

const carriers: Carrier[] = [
  { name: "uShip", kind: "长件拼车平台", base: 76, days: "2–10个工作日", note: "单件超长杆、住宅地址可尝试回程车报价" },
  { name: "Freightquote", kind: "Broker比价平台", base: 82, days: "2–7个工作日", note: "适合同时比较多家 LTL 承运商" },
  { name: "Uber Freight LTL", kind: "数字货运平台", base: 88, days: "2–7个工作日", note: "在线询价、订舱与实时追踪" },
  { name: "Estes", kind: "LTL承运商", base: 94, days: "2–7个工作日", note: "西部及全国线路可重点比价" },
  { name: "Saia", kind: "LTL承运商", base: 98, days: "2–7个工作日", note: "西部、南部和中部线路常有竞争力" },
  { name: "R+L Carriers", kind: "LTL承运商", base: 101, days: "2–7个工作日", note: "全国 LTL 备选渠道" },
  { name: "XPO", kind: "LTL承运商", base: 104, days: "2–7个工作日", note: "全国网络，适合商业地址" },
  { name: "Old Dominion", kind: "LTL承运商", base: 108, days: "2–6个工作日", note: "时效与破损率口碑最佳，适合高价值货物" },
];

const contacts = [
  ["Old Dominion Fontana", "909-770-5339", "877-711-0901", "覆盖 Ontario 及 Rancho Cucamonga"],
  ["Saia Customer Service", "800-765-7242", "customerservice@saia.com", "全国 LTL 客服"],
  ["R+L Carriers", "800-543-5589", "—", "全国 LTL 客服"],
  ["Uber Freight LTL", "872-703-8100", "ltl-uf@uber.com", "数字 LTL 平台"],
  ["uShip", "800-698-7447", "support@uship.com", "长件拼车与住宅配送"],
];

const money = (n: number) => `$${Math.round(n).toLocaleString()}`;
const num = (v: string) => Math.max(0, Number(v) || 0);

function zoneFromZip(origin: string, destination: string) {
  const a = Number(origin.slice(0, 3));
  const b = Number(destination.slice(0, 3));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 3;
  const d = Math.abs(a - b);
  return d < 80 ? 1 : d < 180 ? 2 : d < 350 ? 3 : d < 550 ? 4 : 5;
}

export default function LogisticsPage() {
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [unit, setUnit] = useState<"kg" | "lb">("lb");
  const [quantity, setQuantity] = useState("1");
  const [originZip, setOriginZip] = useState("91761");
  const [destinationZip, setDestinationZip] = useState("");
  const [residential, setResidential] = useState(false);
  const [liftgate, setLiftgate] = useState(false);
  const [appointment, setAppointment] = useState(false);

  const L = num(length);
  const W = num(width);
  const H = num(height);
  const Q = Math.max(1, num(quantity));
  const lb = unit === "kg" ? num(weight) * 2.20462 : num(weight);
  const ready = L > 0 && W > 0 && H > 0 && lb > 0 && /^\d{5}$/.test(originZip) && /^\d{5}$/.test(destinationZip);
  const zone = zoneFromZip(originZip, destinationZip);

  const results = useMemo(() => {
    if (!ready) return [];
    const cubic = (L * W * H) / 1728;
    const lengthFactor = L > 108 ? 1.58 : L > 96 ? 1.28 : 1;
    const volumeFactor = Math.max(1, Math.sqrt(cubic / 6));
    const weightFactor = Math.max(1, Math.sqrt(lb / 25));
    const unitFactor = 1 + Math.max(0, Q - 1) * 0.22;
    const extras = (residential ? 68 : 0) + (liftgate ? 55 : 0) + (appointment ? 35 : 0);
    return carriers
      .map((c) => {
        const midpoint = (c.base + (zone - 1) * 36) * lengthFactor * volumeFactor * weightFactor * unitFactor + extras;
        const spread = c.name === "uShip" ? 0.28 : 0.18;
        return { ...c, low: midpoint * (1 - spread), high: midpoint * (1 + spread) };
      })
      .sort((a, b) => a.low - b.low);
  }, [ready, L, W, H, lb, Q, zone, residential, liftgate, appointment]);

  const mode = !L
    ? "请输入包装后的真实外箱长度。"
    : L > 108
      ? "超过普通快递 108 英寸上限：强烈建议走 LTL 零担、长件拼车，或改为分段拼接包装。"
      : L > 96
        ? "可尝试 UPS/FedEx 企业账号，但超长附加费可能使 LTL 更便宜。"
        : "适合对比 UPS/FedEx Ground 企业折扣与 LTL 报价。";

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · NATIONAL LTL LOGISTICS
            </div>
            <h1 className="mt-1 font-serif text-3xl">全美货运与超长窗帘杆 LTL 参考比价</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              默认起运地为加州安大略仓（91761），按真实外箱尺寸、毛重与住宅/尾板条件实时估算 8 家主流承运商价格区间。
            </p>
          </div>
          <Link href="/shipping" className="rounded-lg bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34]">
            小包裹 / 体积重工具 →
          </Link>
        </header>

        <div className="rounded-xl border-l-4 border-[#c99d46] bg-[#fff8e6] px-4 py-3 text-xs text-[#6d4f13]">
          <strong>提示：</strong>以下为预算参考区间，非承运商实时合同价；正式发货前请在对应平台复核最新报价与超长附加费。
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs lg:col-span-5">
            <h2 className="font-serif text-xl text-[#143e34]">01 · 输入货物资料</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <label className="font-bold">
                起运 ZIP (默认 91761)
                <input inputMode="numeric" maxLength={5} value={originZip} onChange={(e) => setOriginZip(e.target.value.replace(/\D/g, "").slice(0, 5))} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal" />
              </label>
              <label className="font-bold">
                目的 ZIP *
                <input inputMode="numeric" maxLength={5} value={destinationZip} onChange={(e) => setDestinationZip(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="例如 10001" className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal" />
              </label>
              <label className="font-bold">
                长度 L (in) *
                <input type="number" min="0" value={length} onChange={(e) => setLength(e.target.value)} placeholder="如 112" className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                宽度 W (in) *
                <input type="number" min="0" value={width} onChange={(e) => setWidth(e.target.value)} placeholder="如 8" className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                高度 H (in) *
                <input type="number" min="0" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="如 6" className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                件数 Qty
                <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                毛重 *
                <input type="number" min="0" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="手动输入" className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                重量单位
                <select value={unit} onChange={(e) => setUnit(e.target.value as "kg" | "lb")} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  <option value="lb">磅 lb</option>
                  <option value="kg">公斤 kg</option>
                </select>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#d6ddd9] px-3 py-1.5">
                <input type="checkbox" checked={residential} onChange={(e) => setResidential(e.target.checked)} /> 住宅地址 (+$68)
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#d6ddd9] px-3 py-1.5">
                <input type="checkbox" checked={liftgate} onChange={(e) => setLiftgate(e.target.checked)} /> 需要尾板 (+$55)
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#d6ddd9] px-3 py-1.5">
                <input type="checkbox" checked={appointment} onChange={(e) => setAppointment(e.target.checked)} /> 预约送货 (+$35)
              </label>
            </div>

            <div className={`mt-4 rounded-xl border-l-4 p-3.5 text-xs ${L > 108 ? "border-[#c15f32] bg-[#fff0e8] text-[#8d3316]" : "border-[#1f5b49] bg-[#edf5ef] text-[#174636]"}`}>
              <div className="font-bold">运输判断</div>
              <p className="mt-1">{mode}</p>
              {ready && (
                <div className="mt-1 text-[11px] opacity-80">
                  实际重量 {lb.toFixed(1)} lb · 体积 {((L * W * H) / 1728).toFixed(1)} ft³ · 估算分区 Zone {zone}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs lg:col-span-7">
            <h2 className="font-serif text-xl text-[#143e34]">02 · 参考比价（按低价排序）</h2>
            {!ready ? (
              <div className="mt-4 rounded-xl border border-dashed border-[#cfd7d2] bg-[#faf8f4] p-12 text-center text-xs text-[#64736c]">
                请在左侧填完尺寸、毛重及 5 位目的 ZIP Code，立即生成 8 家承运商参考区间。
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {results.map((r, i) => (
                  <div
                    key={r.name}
                    className={`rounded-2xl border p-4 text-xs ${i === 0 ? "border-2 border-[#143e34] bg-[#eef6f1]" : "border-[#e3ded3] bg-[#faf8f4]"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#143e34]">{r.name}</div>
                        <div className="text-[11px] text-[#64736c]">
                          {r.kind} · {r.days}
                        </div>
                      </div>
                      <div className="font-serif text-lg font-bold text-[#143e34]">
                        {money(r.low)}–{money(r.high)}
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-[#55665f]">{r.note}</p>
                    {i === 0 && <span className="mt-2 inline-block rounded-full bg-[#143e34] px-2 py-0.5 text-[10px] font-bold text-white">当前参考最低</span>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <h2 className="font-serif text-xl text-[#143e34]">03 · 南加州及全国 LTL 承运商直拨电话</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e0d5] text-[10px] uppercase text-[#64736c]">
                  <th className="py-2 pr-3">承运商</th>
                  <th className="py-2 pr-3">一键拨号</th>
                  <th className="py-2 pr-3">备用电话 / 邮箱</th>
                  <th className="py-2">适用场景</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {contacts.map(([name, tel, alt, note]) => (
                  <tr key={name}>
                    <td className="py-2.5 pr-3 font-bold text-[#143e34]">{name}</td>
                    <td className="py-2.5 pr-3">
                      <a href={`tel:${tel}`} className="font-mono font-bold text-[#1f5b49] hover:underline">
                        📞 {tel}
                      </a>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#55665f]">{alt}</td>
                    <td className="py-2.5 text-[#64736c]">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
