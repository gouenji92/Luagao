"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { PackageOpen, ShoppingCart, Store, Trash2, Wheat } from "lucide-react";
import { illustration } from "@/lib/shop-art";
import { catalogItems, MAX_ITEMS, money, total, type Cart, type Product, type Group } from "@/lib/shop";

export function Empty({title,info}:{title:string;info:string}) {
  return <div className="panel stack empty"><PackageOpen size={64}/><h3>{title}</h3><p className="muted">{info}</p></div>;
}

export function Products({products,add}:{products:Product[];add:(p:Product)=>void}) {
  const [search,setSearch] = useState("");
  const found = catalogItems(products).filter(p => [p.name,"brand" in p ? p.brand : "",p.description].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="stack">
    <div className="bar"><h2>Danh mục sản phẩm</h2><div className="w-full sm:max-w-sm">
      <input type="search" aria-label="Tìm sản phẩm" placeholder="Tìm sản phẩm, doanh nghiệp…" value={search} onChange={e=>setSearch(e.target.value)}/>
    </div></div>
    {!found.length && <Empty title="Chưa tìm thấy sản phẩm" info="Thử tìm theo tên sản phẩm hoặc doanh nghiệp khác."/>}
    <div className="tiles">{found.map(p=><article key={p.id} className="panel flex flex-col gap-3">
      {"artIndex" in p ? <Image width={640} height={400} className="photo" src={illustration(p.artIndex)} alt={p.name} unoptimized/> :
        p.image ? <Image width={640} height={400} className="photo" src={p.image} alt={p.name} unoptimized/> :
        <div className="photo"><Wheat size={48}/></div>}
      {"brand" in p ? <span className="muted flex items-center gap-2"><Store size={16}/>{p.brand}</span> :
        <div className="bar"><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">Chưa mở bán</span>
          <span className="muted">{p.unit}</span></div>}
      <h3>{p.name}</h3><p className="muted flex-1 whitespace-pre-wrap">{p.description}</p>
      {"price" in p && <>
        <p><span className="amount">{money(p.price)}</span> / {p.unit}</p>
        <button className="main" onClick={()=>add(p)}><ShoppingCart size={17}/>Thêm vào giỏ</button>
      </>}
    </article>)}</div>
  </div>;
}

export function useBasket(storageKey:string) {
  const [cart,setCart] = useState<Cart>({});
  const [warning,setWarning] = useState("");
  useEffect(()=>{
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      const entries = Object.entries(parsed).filter(([id,q])=>/^[A-Za-z0-9]{20}$/.test(id) && Number.isInteger(q) && Number(q)>0 && Number(q)<=999);
      setCart(Object.fromEntries(entries.slice(0,MAX_ITEMS)) as Cart);
    } catch {setWarning("Không đọc được giỏ đã lưu trên máy.");}
  },[storageKey]);
  function change(next:Cart) {
    setCart(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setWarning("");}
    catch {setWarning("Trình duyệt không lưu được giỏ hàng trên máy.");}
  }
  return {cart,change,warning};
}

export function GroupLines({groups,adjust}:{groups:Group[];adjust:(id:string,qty:number)=>void}) {
  return <>
        {groups.map(group=><section key={group.seller} className="panel stack">
          <h3>{group.brand}</h3>
          {group.items.map(l=><div key={l.id} className="line stack">
            <div className="bar"><b>{l.name}</b><span>{money(l.price)} / {l.unit}</span></div>
            <div className="bar"><div className="actions">
              <button aria-label={"Giảm "+l.name} disabled={l.qty===1} onClick={()=>adjust(l.id,l.qty-1)}>−</button>
              <b>{l.qty}</b><button aria-label={"Tăng "+l.name} onClick={()=>adjust(l.id,l.qty+1)}>+</button>
              <button aria-label={"Xóa "+l.name} onClick={()=>adjust(l.id,0)}><Trash2 size={17}/></button>
            </div><strong>{money(l.qty*l.price)}</strong></div>
          </div>)}
          <div className="line bar">Tiền hàng <b>{money(total(group.items))}</b></div>
        </section>)}
  </>;
}
