"use client";

import { useEffect, useMemo, useState } from "react";
import type { PortalLocale } from "@/lib/us-storefront-catalog";

type FabricEntry = { code: string; url: string };

const SERIES_FILTERS = [
  { key: "ALL", en: "All 110 Roller & Zebra Fabrics", zh: "全部 110 款卷帘/斑马帘色卡" },
  { key: "JL", en: "JL Roller Shades", zh: "JL 卷帘面料" },
  { key: "FWB", en: "FWB Zebra Shades", zh: "FWB 斑马帘" },
  { key: "MSB", en: "MSB Zebra Shades", zh: "MSB 斑马帘" },
  { key: "MFB", en: "MFB Zebra Shades", zh: "MFB 75%遮光斑马" },
  { key: "SS", en: "SSL / SSB Zebra Shades", zh: "SSL / SSB 斑马帘" },
  { key: "YSL", en: "YSL / XKL Zebra Shades", zh: "YSL / XKL 斑马帘" },
];

export function VisualFabricGallery({ lang }: { lang: PortalLocale }) {
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  const [fabrics, setFabrics] = useState<FabricEntry[]>([]);
  const [series, setSeries] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<FabricEntry | null>(null);

  useEffect(() => {
    fetch("/media/fabrics-manifest.json")
      .then((res) => (res.ok ? res.json() : []))
      .then((list: FabricEntry[]) => {
        if (Array.isArray(list)) setFabrics(list);
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fabrics.filter((f) => {
      if (series === "SS" && !f.code.startsWith("SSL") && !f.code.startsWith("SSB")) return false;
      else if (series === "YSL" && !f.code.startsWith("YSL") && !f.code.startsWith("XKL")) return false;
      else if (series !== "ALL" && series !== "SS" && series !== "YSL" && !f.code.startsWith(series)) return false;
      if (q && !f.code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [fabrics, series, search]);

  const visible = expanded ? filtered : filtered.slice(0, 18);

  if (fabrics.length === 0) return null;

  return (
    <section className="border-t border-[#e5dfd4] bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b7630]">
              {t("VISUAL SWATCH LIBRARY", "高清实拍面料色卡总库")}
            </span>
            <h2 className="mt-2 font-serif text-3xl text-[#143e34]">
              {t(`Browse ${fabrics.length} Roller & Zebra Fabric Swatches`, `在线浏览 ${fabrics.length} 款原厂卷帘与斑马帘高清色卡`)}
            </h2>
            <p className="mt-1 text-xs text-[#64736c]">
              {t(
                "Click any fabric swatch to inspect weave texture up close — ideal for homeowners & trade designers.",
                "点击任意色卡即可放大查看真实布纹质感，支持按型号前缀一键筛选。",
              )}
            </p>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search code e.g. JL2606, FWB06...", "搜索色号如 JL2606、FWB06...")}
            className="w-60 rounded-lg border border-[#d6ddd9] bg-[#fafbfa] px-3 py-2 text-xs outline-none focus:border-[#143e34]"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {SERIES_FILTERS.map((sf) => (
            <button
              key={sf.key}
              type="button"
              onClick={() => {
                setSeries(sf.key);
                setExpanded(false);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                series === sf.key
                  ? "bg-[#143e34] text-white"
                  : "border border-[#dce3de] bg-[#f8faf8] text-[#45564f] hover:border-[#143e34]"
              }`}
            >
              {isZh ? sf.zh : sf.en}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-9">
          {visible.map((f) => (
            <button
              key={f.code}
              type="button"
              onClick={() => setPreview(f)}
              className="group overflow-hidden rounded-xl border border-[#e3ded3] bg-[#faf8f4] text-left transition hover:border-[#143e34] hover:shadow-md"
            >
              <div className="aspect-square w-full overflow-hidden bg-[#eae5da]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={f.url}
                  alt={f.code}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                />
              </div>
              <div className="px-2 py-1.5 text-center font-mono text-[11px] font-bold text-[#143e34]">{f.code}</div>
            </button>
          ))}
        </div>

        {filtered.length > 18 && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="rounded-xl border border-[#143e34] px-6 py-2.5 text-xs font-bold text-[#143e34] transition hover:bg-[#143e34] hover:text-white"
            >
              {expanded
                ? t("Show Fewer Swatches", "收起部分色卡")
                : t(`View All ${filtered.length} Swatches`, `展开全部 ${filtered.length} 款面料色卡`)}
            </button>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setPreview(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt={preview.code} className="max-h-[420px] w-full object-cover" />
            <div className="flex items-center justify-between p-4">
              <div>
                <div className="font-mono text-lg font-bold text-[#143e34]">{preview.code}</div>
                <div className="text-xs text-[#64736c]">
                  {t("Braun International Real Fabric Swatch", "博朗国际实拍原厂面料色卡")}
                </div>
              </div>
              <div className="flex gap-2">
                <a
                  href="/trade"
                  className="rounded-lg bg-[#143e34] px-3.5 py-2 text-xs font-bold text-white"
                >
                  {t("Order in Trade Grid", "去批发下单")}
                </a>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-semibold"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

