import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";

const project = "demo-luagao";
const host = process.env.FIRESTORE_EMULATOR_HOST;
const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (![host, auth].every(x => /^(127\.0\.0\.1|localhost):\d+$/.test(x || ""))) throw Error("Requires local Firebase emulators");
const root = `projects/${project}/databases/(default)/documents`;
const base = `http://${host}/v1/${root}`;
const raw = "WEB_DATA,NODE1,A,28.4,76.5,72,6.15,25.2,48200,5.4,185,18.2";
async function api(url, method, token, data) {
  return fetch(url,{method,headers:{"Content-Type":"application/json",...(token && {Authorization:`Bearer ${token}`})},
    ...(data && {body:JSON.stringify(data)})});
}
async function account() {
  const email = "gw01-" + randomBytes(16).toString("hex") + "@luast25-vlu.invalid";
  const password = randomBytes(32).toString("hex");
  const credentials = {email, password, returnSecureToken:true};
  const response=await api(`http://${auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test`,"POST",null,
    credentials);
  assert.equal(response.status,200);
  const created = await response.json();
  const login = await api(`http://${auth}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=test`,
    "POST", null, credentials);
  assert.equal(login.status, 200);
  const session = await login.json();
  assert.equal(session.localId, created.localId);
  return session;
}
test("Chỉ Master được duyệt ghi, khách chỉ xem danh sách giới hạn của GW01", async () => {
  const device=await account(), stranger=await account();
  const gateway="loraGateways/GW01";
  const doc=gateway+"/loraReceipts/e1";
  const fields={measuredAt:{timestampValue:new Date().toISOString()},nodeId:{integerValue:"1"},rawFrame:{stringValue:raw}};
  function commit(token, values=fields) {
    return api(base+":commit","POST",token,{writes:[{update:{name:root+"/"+doc,fields:values},
      updateTransforms:[{fieldPath:"receivedAt",setToServerValue:"REQUEST_TIME"}],currentDocument:{exists:false}}]});
  }
  assert.equal((await commit(device.idToken)).status,403);
  assert.equal((await commit(null)).status,403);
  const selfGrant = await api(base+"/"+gateway,"PATCH",device.idToken,
    {fields:{deviceUid:{stringValue:device.localId},enabled:{booleanValue:true}}});
  assert.equal(selfGrant.status,403);
  assert.equal((await api(base+"/"+gateway,"PATCH","owner",{fields:{deviceUid:{stringValue:device.localId},enabled:{booleanValue:true}}})).status,200);
  assert.equal((await commit(stranger.idToken)).status,403);
  assert.equal((await commit(device.idToken,{...fields,nodeId:{integerValue:"2"}})).status,403);
  assert.equal((await commit(device.idToken)).status,200);
  assert.ok(!(await commit(device.idToken)).ok);
  assert.equal((await api(base+"/"+doc,"DELETE",device.idToken)).status,403);
  assert.equal((await api(base+"/"+doc,"GET",stranger.idToken)).status,403);
  const result=await api(base+"/"+doc,"GET",device.idToken);
  assert.equal(result.status,200);
  const saved=(await result.json()).fields;
  assert.equal(saved.rawFrame.stringValue,raw);
  assert.ok(saved.receivedAt.timestampValue);
  const list = (id, limit) => api(base+"/loraGateways/"+id+":runQuery","POST",null,{
    structuredQuery:{from:[{collectionId:"loraReceipts"}],
      orderBy:[{field:{fieldPath:"receivedAt"},direction:"DESCENDING"}],limit}
  });
  assert.equal((await api(base+"/"+gateway,"GET",null)).status,403);
  assert.equal((await list("GW02",100)).status,403);
  assert.equal((await list("GW01",101)).status,403);
  const publicLog = await list("GW01",100);
  assert.equal(publicLog.status,200);
  assert.equal((await publicLog.json())[0].document.fields.rawFrame.stringValue,raw);
  const search={structuredQuery:{from:[{collectionId:"loraReceipts",allDescendants:true}],
    orderBy:[{field:{fieldPath:"receivedAt"},direction:"DESCENDING"}],limit:100}};
  assert.equal((await api(base+":runQuery","POST",stranger.idToken,search)).status,403);
  await api(base+"/loraViewers/"+stranger.localId,"PATCH","owner",{fields:{role:{stringValue:"can-bo-xa"}}});
  const view=await api(base+":runQuery","POST",stranger.idToken,search);
  assert.equal(view.status,200);
  assert.equal((await view.json())[0].document.fields.rawFrame.stringValue,raw);
});
