export const ORDER_STAGES = [
  { value: "draft", zh: "草稿", en: "Draft", badge: "bg-[#f1f3f2] text-[#4b5c55]" },
  { value: "quoted", zh: "已报价", en: "Quoted", badge: "bg-[#fdf4df] text-[#8c6115]" },
  { value: "confirmed", zh: "已签单收定金", en: "Confirmed", badge: "bg-[#e7f1fb] text-[#1c5286]" },
  { value: "in_production", zh: "广州生产中", en: "In Production", badge: "bg-[#ede8fb] text-[#52309b]" },
  { value: "ready_to_ship", zh: "完工待发", en: "Ready to Ship", badge: "bg-[#e4f3f6] text-[#175e70]" },
  { value: "shipped", zh: "DHL/海运在途", en: "Shipped", badge: "bg-[#dff2ea] text-[#176148]" },
  { value: "installation_scheduled", zh: "已排期安装", en: "Install Scheduled", badge: "bg-[#fdf1e6] text-[#9b4b15]" },
  { value: "installed", zh: "已安装完工", en: "Installed", badge: "bg-[#e1f5e9] text-[#17683e]" },
  { value: "completed", zh: "尾款结清", en: "Completed", badge: "bg-[#143e34] text-white" },
  { value: "on_hold", zh: "暂缓", en: "On Hold", badge: "bg-[#f6ece9] text-[#8c3d2d]" },
  { value: "cancelled", zh: "已取消", en: "Cancelled", badge: "bg-[#f2e8e8] text-[#993636]" },
] as const;

export function stageBadge(status: string) {
  const m = ORDER_STAGES.find((s) => s.value === status);
  return m ? { label: `${m.zh} · ${m.en}`, zh: m.zh, en: m.en, badge: m.badge } : { label: status, zh: status, en: status, badge: "bg-[#e8f2ee] text-[#1b5a47]" };
}

export function paymentBadge(status?: string) {
  if (status === "paid") return { label: "已结清 · Paid", badge: "bg-[#e1f5e9] text-[#17683e]" };
  if (status === "partial" || status === "partially_paid") return { label: "已付定金 · Partial", badge: "bg-[#fdf4df] text-[#8c6115]" };
  return { label: "未付款 · Unpaid", badge: "bg-[#fdeee9] text-[#b4432a]" };
}

export function googleMapsUrl(address?: string) {
  if (!address) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function dhlTrackingUrl(tracking?: string) {
  if (!tracking) return "";
  return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encodeURIComponent(tracking)}`;
}

