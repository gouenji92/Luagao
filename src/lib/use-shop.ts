"use client";

import { useEffect, useState } from "react";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, onAuthStateChanged, type User } from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, getFirestore, limit, onSnapshot, query, where } from "firebase/firestore";

async function connectShop() {
  const response = await fetch("/__/firebase/init.json", { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error("Firebase Hosting");
  const config = await response.json();
  const app = initializeApp(config,"market");
  const db = getFirestore(app);
  const auth = getAuth(app);
  if (location.hostname === "127.0.0.1" && config.projectId === "demo-luagao") {
    connectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});
    connectFirestoreEmulator(db,"127.0.0.1",8080);
  }
  return {db,auth};
}

type Connection = Awaited<ReturnType<typeof connectShop>>;
let connection: Promise<Connection> | undefined;

export function useShop() {
  const [client,setClient] = useState<Connection>();
  const [user,setUser] = useState<User | null>(null);
  const [brand,setBrand] = useState("");
  const [error,setError] = useState("");
  useEffect(() => {
    let active = true;
    connection ??= connectShop();
    connection.then(c => { if (active) setClient(c); }).catch(() => {
      connection = undefined;
      if (active) setError("Không kết nối được gian hàng. Hãy tải lại trang.");
    });
    return () => {active = false;};
  },[]);
  useEffect(() => {
    if (!client) return;
    return onAuthStateChanged(client.auth, u => {setBrand(""); setUser(u); setError("");});
  },[client]);
  useEffect(() => {
    if (!user || !client) return;
    return onSnapshot(doc(client.db,"shopSellers",user.uid),snap => {
      setBrand(snap.data()?.enabled === true ? snap.data()?.name : "");
    },()=>setError("Không kiểm tra được quyền bán hàng."));
  },[client,user]);
  return {client,user,brand,error};
}

export function useFeed<T>(client: Connection | undefined, path: string, field: string, value: string | boolean) {
  const [count,setCount] = useState(24);
  const [data,setData] = useState<{key:string; rows:T[]; error?:string}>();
  const key = JSON.stringify([path,field,value]);
  useEffect(() => {
    if (!client || !value) return;
    const ref = query(collection(client.db,path),where(field,"==",value),limit(count));
    return onSnapshot(ref,{includeMetadataChanges:true},snap => {
      if (snap.metadata.fromCache && !snap.metadata.hasPendingWrites) return;
      const rows = snap.docs.map(d=>({...d.data(),id:d.id} as T));
      setData({key,rows});
    },()=>setData({key,rows:[],error:"Không tải được danh sách. Hãy kiểm tra kết nối và quyền truy cập."}));
  },[client,path,field,value,count,key]);
  const current = data?.key === key && value ? data : undefined;
  return {rows:current?.rows ?? [],loading:!current,error:current?.error,
    more:current?.rows.length === count ? ()=>setCount(n=>n+24) : undefined};
}
