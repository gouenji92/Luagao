export type Product = {
  id: string; seller: string; brand: string; name: string; description: string;
  price: number; unit: string; image: string; active: boolean;
};
export type Cart = Record<string, number>;
export type Line = Pick<Product, "id" | "name" | "unit" | "price"> & { qty: number };
export type Group = { seller: string; brand: string; items: Line[] };
export type Order = Group & {
  id: string; customer: string; phone: string; address: string;
  created: { toDate(): Date } | null; state: "pending" | "confirmed" | "declined";
};
export const money = (n: number) => n.toLocaleString("vi-VN") + " ₫";
export const total = (items: Line[]) => items.reduce((sum, item) => sum + item.price * item.qty, 0);
export const MAX_ITEMS = 6;

export function groupCart(products: Product[], cart: Cart) {
  const groups = new Map<string, Group>();
  if (Object.keys(cart).length > MAX_ITEMS) throw Error("Giỏ vượt giới hạn.");
  for (const [id, qty] of Object.entries(cart)) {
    const p = products.find(item => item.id === id && item.active);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > 999) throw Error("Kiểm tra lại giỏ hàng.");
    const group = groups.get(p.seller) ?? { seller: p.seller, brand: p.brand, items: [] as Line[] };
    group.items.push({ id, name: p.name, price: p.price, unit: p.unit, qty });
    groups.set(p.seller, group);
  }
  return Array.from(groups.values());
}


const displayItems = [
  ["Giống lúa ST25", "túi 5 kg", "Hạt giống đóng túi 5 kg, có hướng dẫn gieo sạ trên bao bì."],
  ["Bình tưới phun sương", "bình", "Dung tích 2 lít, đầu phun điều chỉnh từ tia nước đến sương mịn."],
  ["Phân hữu cơ vi sinh", "bao 20 kg", "Dạng viên, đóng bao 20 kg, dùng để bón lót và cải tạo đất."],
  ["Găng tay làm vườn", "đôi", "Lòng bàn tay phủ cao su, cổ tay co giãn. Cỡ M và L."],
  ["Khay gieo mạ 60 lỗ", "khay", "Khay nhựa tái sử dụng, có lỗ thoát nước ở đáy từng bầu."],
  ["Gạo thơm ST25", "túi 5 kg", "Gạo hạt dài, đóng túi 5 kg. Bảo quản nơi khô ráo, thoáng mát."],
] as const;

export function catalogItems(products: Product[]) {
  const live = products.filter(p=>p.active);
  const names = new Set(live.map(p=>p.name.trim().toLowerCase()));
  const display = displayItems.map(([name,unit,description],artIndex)=>({
    id: "display-"+artIndex, name, unit, description, artIndex, active:false as const,
  })).filter(p=>!names.has(p.name.toLowerCase()));
  return [...live,...display];
}
