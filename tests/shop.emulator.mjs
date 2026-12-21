import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, updateDoc, serverTimestamp, collection, writeBatch, setLogLevel } from "firebase/firestore";

const projectId = "demo-luagao";
const apps = [];
setLogLevel("silent");
async function account() {
  const app = initializeApp({projectId, apiKey:"demo-only"}, crypto.randomUUID());
  apps.push(app);
  const auth = getAuth(app);
  const db = getFirestore(app);
  connectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});
  connectFirestoreEmulator(db,"127.0.0.1",8080);
  const {user} = await createUserWithEmailAndPassword(auth, crypto.randomUUID()+"@example.test",crypto.randomUUID());
  return {db,uid:user.uid};
}
const denied = promise => assert.rejects(promise, e=> e.code==="permission-denied");
try {
  const [seller,buyer,other] = await Promise.all([account(),account(),account()]);
  for (const {uid} of [seller,other]) {
    const res = await fetch("http://127.0.0.1:8080/v1/projects/demo-luagao/databases/(default)/documents/shopSellers/"+uid,{
      method:"PATCH",headers:{Authorization:"Bearer owner","Content-Type":"application/json"},
      body:JSON.stringify({fields:{name:{stringValue:"HTX thử nghiệm"},enabled:{booleanValue:true}}})});
    assert.ok(res.ok);
  }
  const ref = doc(collection(seller.db,"shopProducts"));
  const product = {seller:seller.uid,brand:"HTX thử nghiệm",name:"Giống lúa",unit:"kg",price:12000,description:"",image:"",active:true};
  await denied(setDoc(doc(buyer.db,"shopSellers",buyer.uid),{enabled:true,name:"HTX"}));
  await denied(setDoc(doc(buyer.db,ref.path),{...product,seller:buyer.uid}));
  await setDoc(ref,product);
  await denied(updateDoc(doc(other.db,ref.path),{price:1}));
  const line = {id:ref.id,name:product.name,unit:"kg",price:12000,qty:2};
  const order = {buyer:buyer.uid,seller:seller.uid,brand:product.brand,items:[line],customer:"Người thử",phone:"0900000000",address:"Địa chỉ thử",state:"pending",created:serverTimestamp()};
  const target = doc(collection(buyer.db,"shopOrders"));
  await denied(setDoc(target,{...order,items:[{...line,price:1}]}));
  await denied(setDoc(target,{...order,seller:other.uid}));
  await denied(setDoc(target,{...order,items:[line,{...line,qty:-1}]}));
  const batch = writeBatch(buyer.db);
  batch.set(target,order);
  batch.set(doc(collection(buyer.db,"shopOrders")),{...order,items:[]});
  await denied(batch.commit());
  await setDoc(target,order);
  await denied(getDoc(doc(other.db,target.path)));
  await denied(updateDoc(target,{state:"confirmed"}));
  await denied(updateDoc(doc(seller.db,target.path),{state:"confirmed",phone:"0900000001"}));
  await updateDoc(doc(seller.db,target.path),{state:"confirmed"});
  assert.equal((await getDoc(target)).data().state,"confirmed");
  const six = [line];
  for(let i=1;i<6;i++) {
    const extra = doc(collection(seller.db,"shopProducts"));
    await setDoc(extra,product);
    six.push({...line,id:extra.id});
  }
  await setDoc(doc(collection(buyer.db,"shopOrders")),{...order,items:six});
  await denied(setDoc(doc(collection(buyer.db,"shopOrders")),{...order,items:[...six,line]}));
  await updateDoc(ref,{active:false});
  await denied(getDoc(doc(buyer.db,ref.path)));
  await denied(setDoc(doc(collection(buyer.db,"shopOrders")),order));
  console.log("PASS shop emulator: seller isolation, checkout, price, privacy, confirmation, hidden items");
} finally { await Promise.all(apps.map(deleteApp)); }
