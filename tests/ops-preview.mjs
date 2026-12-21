import { openStore } from "../server/store.mjs";
import { provision } from "../server/auth.mjs";
import { serve } from "../server/serve.mjs";

const db=openStore(":memory:");
const password=process.env.OPS_PREVIEW_PASS;
delete process.env.OPS_PREVIEW_PASS;
if (!password) throw Error("Thiếu mật khẩu thử tạm thời.");
const officer=await provision(db,{login:"officer",name:"Cán bộ thử",role:"commune_officer",password});
for (const role of ["farmer","coop_tech","customer"]){
  await provision(db,{login:role,name:"Kiểm tra "+role,role,password},officer);
}
await serve(db,3211);
