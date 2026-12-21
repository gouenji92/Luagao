"use client";

import { useRef, useState, type FormEvent } from "react";
import { signOut } from "firebase/auth";
import { collection, doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { Empty, Products, GroupLines, useBasket } from "./ShopCatalog";
import { ShoppingBasket, ClipboardList, ShoppingCart, Store, UserRound, Wheat } from "lucide-react";
import { groupCart, MAX_ITEMS, money, total, type Product, type Order } from "@/lib/shop";
import { useFeed, useShop } from "@/lib/use-shop";
import { Editor, Login, field, type Run } from "./ShopForms";

const storageKey = "luagao.shop.cart.v1";
const tabs = [["browse","Sản phẩm",ShoppingBasket],["orders","Đơn mua",ClipboardList],
  ["seller","Doanh nghiệp",Store],["account","Tài khoản",UserRound]] as const;
type View = typeof tabs[number][0] | "cart" | "sales";

function Orders({rows,confirm}:{rows:Order[];confirm?:(id:string,state:string)=>void}) {
  const labels = {pending:"Chờ xác nhận",confirmed:"Đã xác nhận",declined:"Đã từ chối"};
  if (!rows.length) return <Empty title="Chưa có đơn hàng" info="Đơn mới sẽ xuất hiện tại đây."/>;
  return <div className="tiles">{[...rows].sort((a,b)=>Number(b.created?.toDate())-Number(a.created?.toDate())).map(o=>
    <article key={o.id} className="panel stack">
      <div className="bar"><strong>{o.brand}</strong><span className="pill">{labels[o.state]}</span></div>
      <p className="muted">#{o.id.slice(-7)} · {o.created?.toDate().toLocaleString("vi-VN") ?? "Đang gửi"}</p>
      {o.items.map((l,i)=><div key={i} className="bar line"><span>{l.name} × {l.qty} {l.unit}</span><b>{money(l.price*l.qty)}</b></div>)}
      <p className="amount">{money(total(o.items))} · COD</p>
      <p>{o.customer} · {o.phone}<br/>{o.address}</p>
      {confirm && o.state==="pending" && <div className="actions">
        <button className="main" onClick={()=>confirm(o.id,"confirmed")}>Xác nhận đơn</button>
        <button onClick={()=>confirm(o.id,"declined")}>Từ chối</button>
      </div>}
    </article>)}</div>;
}

function errorMessage(err:unknown) {
  if (err instanceof Error && err.message==="image") return "Ảnh không hợp lệ. Chọn ảnh JPG, PNG hoặc WebP dưới 8 MB.";
  const code = (err as {code?:string})?.code;
  if (code==="auth/email-already-in-use") return "Email này đã có tài khoản. Hãy đăng nhập.";
  if (code==="auth/operation-not-allowed") return "Dự án chưa bật đăng nhập bằng email và mật khẩu.";
  if (code?.startsWith("auth/")) return "Không đăng nhập hoặc đăng ký được. Kiểm tra email, mật khẩu và kết nối.";
  if (code==="permission-denied") return "Không thể lưu. Kiểm tra quyền tài khoản, giá và tình trạng sản phẩm.";
  return "Thao tác chưa thành công. Hãy kiểm tra kết nối và thử lại.";
}

export function Shop() {
  const {client,user,brand,error} = useShop();
  const {cart,change,warning} = useBasket(storageKey);
  const [view,setView] = useState<View>("browse");
  const [editing,setEditing] = useState<Product>();
  const [notice,setNotice] = useState({text:"",bad:false});
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const catalog = useFeed<Product>(client,"shopProducts","active",true);
  const owned = useFeed<Product>(client,"shopProducts","seller",brand && view==="seller" ? user?.uid ?? "" : "");
  const orders = useFeed<Order>(client,"shopOrders",view==="sales" ? "seller" : "buyer",
    view==="orders" || (view==="sales" && brand) ? user?.uid ?? "" : "");
  const ids = Object.keys(cart);
  const count = Object.values(cart).reduce((a,b)=>a+b,0);
  const available = catalog.rows.filter(p=>cart[p.id]);
  const missing = ids.filter(id=>!available.some(p=>p.id===id));
  const groups = missing.length ? [] : groupCart(available,cart);
  const own = groups.some(g=>g.seller===user?.uid);
  const feed = view==="orders" || view==="sales" ? orders : view==="seller" ? owned : catalog;
  const login = !user && !["browse","cart"].includes(view);
  const show = (next:View)=>{window.scrollTo(0,0);setNotice({text:"",bad:false});setView(next);setEditing(undefined);};
  const fail = (text:string)=>setNotice({text,bad:true});

  const run:Run = async(task,success)=>{
    if (lock.current) return;
    if (!navigator.onLine) return fail("Đang ngoại tuyến. Hãy kết nối mạng trước khi gửi.");
    lock.current = true;
    setBusy(true);
    setNotice({text:"Đang xử lý…",bad:false});
    const timer = window.setTimeout(()=>fail("Đang chờ máy chủ xác nhận. Đừng gửi lại đơn."),15000);
    try {await task();setNotice({text:success,bad:false});}
    catch(err){fail(errorMessage(err));}
    finally {window.clearTimeout(timer);lock.current=false;setBusy(false);}
  };

  function adjust(id:string,qty:number) {
    if (!cart[id] && ids.length>=MAX_ITEMS) return fail("Mỗi lần đặt tối đa 6 mặt hàng khác nhau.");
    if (qty>999) return fail("Tối đa 999 đơn vị mỗi sản phẩm.");
    const next = {...cart};
    if (qty>0) next[id]=qty;
    else delete next[id];
    change(next);
    setNotice({text:view==="browse" ? "Đã thêm vào giỏ hàng." : "",bad:false});
  }
  function checkout(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client || !user || !groups.length || own) return;
    const data = new FormData(e.currentTarget);
    const contact = {customer:field(data,"customer"),phone:field(data,"phone"),address:field(data,"address")};
    if (!contact.customer || !contact.address) return fail("Vui lòng nhập đủ tên và địa chỉ.");
    run(async()=>{
      const batch = writeBatch(client.db);
      for (const group of groups) {
        // Reverse time prefix keeps newest orders first without a composite index.
        const id = (9999999999999-Date.now())+"-"+doc(collection(client.db,"shopOrders")).id;
        batch.set(doc(client.db,"shopOrders",id),{...group,...contact,buyer:user.uid,state:"pending",created:serverTimestamp()});
      }
      await batch.commit();
      change({});
      show("orders");
    },"Đặt hàng thành công. Vui lòng chờ doanh nghiệp xác nhận.");
  }

  function basket() {
    if (!count) return <Empty title="Giỏ hàng đang trống" info="Chọn Sản phẩm để thêm hàng vào giỏ."/>;
    return <div className="split">
      <div className="stack">
        {missing.map(id=><div key={id} className="panel stack">Sản phẩm chưa tải hoặc đã ngừng bán.
          <button onClick={()=>adjust(id,0)}>Bỏ khỏi giỏ</button></div>)}
        <GroupLines groups={groups} adjust={adjust}/>

      </div>
      {!missing.length && (own ? <p className="notice error">Hãy bỏ sản phẩm của chính bạn trước khi đặt.</p> :
        user ? <form className="panel stack" onSubmit={checkout} key={user.uid}>
          <h2>Thông tin nhận hàng</h2>
          <label>Họ và tên<input required name="customer" autoComplete="name" maxLength={80}/></label>
          <label>Số điện thoại<input required type="tel" name="phone" autoComplete="tel" placeholder="10 chữ số, bắt đầu bằng 0" pattern="0[0-9]{9}"/></label>
          <label>Địa chỉ giao hàng<input required name="address" autoComplete="street-address" maxLength={240}/></label>
          <div className="bar line">Tổng tiền hàng <b className="amount">{money(groups.reduce((sum,g)=>sum+total(g.items),0))}</b></div>
          <p className="muted">Trả tiền khi nhận hàng (COD). Phí giao hàng thỏa thuận với từng doanh nghiệp. Thông tin nhận hàng được gửi cho {groups.length} bên bán.</p>
          <button className="main">Đặt hàng ({groups.length} đơn)</button>
        </form> : client && <Login auth={client.auth} run={run}/>)}
    </div>;
  }

  function vendor() {
    if (!user || !client) return null;
    if (!brand) return <div className="panel stack">
      <h2>Đăng ký quyền bán hàng</h2>
      <p>Gửi tên doanh nghiệp và mã tài khoản dưới đây cho quản trị viên Luagao để được duyệt.</p>
      <p>Mã tài khoản (UID) · <strong className="mono-code">{user.uid}</strong></p>
    </div>;
    return <div className="stack">
      <div className="bar"><h2>{brand}</h2><button onClick={()=>show(view==="sales"?"seller":"sales")}>
        {view==="sales"?"Quản lý sản phẩm":"Đơn cần xử lý"}</button></div>
      {view==="sales" ? !orders.loading && !orders.error && <Orders rows={orders.rows} confirm={(id,state)=>
        run(()=>updateDoc(doc(client.db,"shopOrders",id),{state}),"Đã cập nhật đơn hàng.")}/> :
        <div className="split">
          <Editor key={editing?.id ?? "new"} product={editing} seller={user.uid} db={client.db} brand={brand} run={run} done={()=>setEditing(undefined)}/>
          <div className="stack"><h3>Sản phẩm của bạn</h3>
            {!owned.loading && !owned.error && !owned.rows.length && <p>Chưa đăng sản phẩm nào.</p>}
            {owned.rows.map(p=><div className="panel stack" key={p.id}>
              <div className="bar"><strong>{p.name}</strong><span className="pill">{p.active?"Đang bán":"Đã ẩn"}</span></div>
              <p>{money(p.price)} / {p.unit}</p>
              <div className="actions"><button onClick={()=>{setEditing(p);window.scrollTo(0,0);}}>Sửa</button>
                <button disabled={!!editing} onClick={()=>run(()=>updateDoc(doc(client.db,"shopProducts",p.id),{active:!p.active}),"Đã cập nhật trạng thái.")}>
                  {p.active?"Ẩn sản phẩm":"Mở bán"}</button></div>
            </div>)}
          </div>
        </div>}
    </div>;
  }

  const useList = !login && view!=="account" && (!(view==="seller" || view==="sales") || !!brand);
  const issue = error || (useList && feed.error);
  return <div className="market">
    <fieldset disabled={busy} className="min-w-0">
      <header className="banner">
        <div><div className="actions text-xs font-bold tracking-widest text-amber-300"><Wheat size={18}/>ĐỒNG TIẾN · ST25</div>
          <h1>Gian hàng nông nghiệp</h1><p className="text-emerald-50">Mua trực tiếp từ doanh nghiệp · Trả tiền khi nhận hàng</p></div>
        <button className="cart" onClick={()=>show("cart")}><ShoppingCart size={19}/>Giỏ hàng ({count})</button>
      </header>
      <nav className="tabs" aria-label="Gian hàng">
        {tabs.map(([id,label,Icon])=><button key={id} aria-pressed={view===id || (id==="seller" && view==="sales")} onClick={()=>show(id)}>
          <Icon size={17}/>{label}</button>)}
      </nav>
      {(issue || notice.text) && <p role="status" className={"notice sticky top-16 z-10 "+(issue || notice.bad?"error":"")}>{issue || notice.text}</p>}
      {warning && <p role="alert" className="notice error">{warning}</p>}
      {view==="cart" && <h2 className="mb-4">Giỏ hàng</h2>}
      {view==="orders" && <h2 className="mb-4">Đơn mua của tôi</h2>}
      {login && client && <Login run={run} auth={client.auth}/>}
      {user && client && view==="account" && <div className="panel stack"><h2>{user.email}</h2>
        <p>Mã tài khoản · {user.uid}</p>
        <button onClick={()=>run(()=>signOut(client.auth),"Đã đăng xuất.")}>Đăng xuất</button></div>}
      {useList && view!=="browse" && feed.loading && !issue && <p role="status">Đang tải dữ liệu…</p>}
      {view==="browse" && <Products products={catalog.rows} add={p=>adjust(p.id,(cart[p.id]??0)+1)}/>}
      {view==="cart" && !catalog.loading && !catalog.error && basket()}
      {view==="orders" && user && !orders.loading && !orders.error && <Orders rows={orders.rows}/>}
      {(view==="seller" || view==="sales") && vendor()}
      {useList && feed.more && <button className="mt-4" onClick={feed.more}>Tải thêm</button>}
    </fieldset>
  </div>;
}
