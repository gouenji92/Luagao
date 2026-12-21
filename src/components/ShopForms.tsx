"use client";

import { useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, type Auth } from "firebase/auth";
import { collection, doc, setDoc, type Firestore } from "firebase/firestore";
import { type Product } from "@/lib/shop";

export type Run = (task:()=>Promise<void>, success:string)=>void;
export const field = (data: FormData,key:string)=>String(data.get(key) ?? "").trim();

export function Login({auth,run}:{auth:Auth;run:Run}) {
  const [register,setRegister] = useState(false);
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const login = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    run(async()=>{await login(auth,field(data,"email"),String(data.get("password")));},
      register ? "Đã tạo tài khoản." : "Đã đăng nhập.");
  }
  return <form onSubmit={submit} className="panel stack mx-auto w-full max-w-md">
    <h2>{register ? "Tạo tài khoản" : "Đăng nhập"}</h2>
    <p className="muted">Dùng tài khoản để đặt hàng hoặc quản lý sản phẩm của doanh nghiệp.</p>
    <label>Email<input name="email" type="email" autoComplete="email" required /></label>
    <label>Mật khẩu<input name="password" type="password" minLength={register ? 8 : 1} placeholder={register ? "Tối thiểu 8 ký tự" : ""} autoComplete={register ? "new-password" : "current-password"} required /></label>
    <button className="main">{register ? "Đăng ký" : "Đăng nhập"}</button>
    <button type="button" onClick={()=>setRegister(!register)}>{register ? "Đã có tài khoản? Đăng nhập" : "Tạo tài khoản mới"}</button>
  </form>;
}

async function compress(file:File) {
  if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>8000000)
    throw Error("image");
  const image = await createImageBitmap(file).catch(()=>{throw Error("image");});
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("image");
    for (const size of [720,540,400,280,180]) {
      const ratio = Math.min(1,size/Math.max(image.width,image.height));
      canvas.width = Math.max(1,Math.round(image.width*ratio));
      canvas.height = Math.max(1,Math.round(image.height*ratio));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const url = canvas.toDataURL("image/jpeg",0.78);
      if (url.length <= 65000) return url;
    }
    throw Error("image");
  } finally {image.close();}
}

type EditorProps = {db:Firestore; seller:string; brand:string; product?:Product; run:Run; done:()=>void};
export function Editor({db,seller,brand,product,run,done}:EditorProps) {
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("photo") as File;
    run(async()=>{
      const image = file.size ? await compress(file) : product?.image ?? "";
      const ref = product ? doc(db,"shopProducts",product.id) : doc(collection(db,"shopProducts"));
      await setDoc(ref,{seller,brand,image,active:product?.active ?? true,
        name:field(data,"name"),unit:field(data,"unit"),description:field(data,"description"),price:Number(data.get("price"))});
      form.reset();
      done();
    },product ? "Đã cập nhật sản phẩm." : "Đã đăng sản phẩm.");
  }
  return <form className="panel stack" onSubmit={submit}>
    <h2>{product ? "Sửa sản phẩm" : "Đăng sản phẩm"}</h2>
    <label>Tên sản phẩm<input name="name" required maxLength={100} defaultValue={product?.name} placeholder="VD: Giống lúa ST25" /></label>
    <div className="grid grid-cols-2 gap-3">
      <label>Giá bán (đồng)<input name="price" required type="number" min={1} max={1000000000} defaultValue={product?.price} /></label>
      <label>Đơn vị bán<input name="unit" required maxLength={24} placeholder="kg, bao, chai…" defaultValue={product?.unit} /></label>
    </div>
    <label>Mô tả<textarea name="description" rows={3} maxLength={800} defaultValue={product?.description} /></label>
    <label>Ảnh sản phẩm<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    <p className="muted">JPG, PNG hoặc WebP, tối đa 8 MB. Ảnh sẽ được nén trước khi đăng.{product && " Để trống để giữ ảnh cũ."}</p>
    <button className="main">{product ? "Lưu thay đổi" : "Đăng bán"}</button>
    {product && <button type="button" onClick={done}>Hủy sửa</button>}
  </form>;
}
