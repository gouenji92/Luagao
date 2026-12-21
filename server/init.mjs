import { openStore } from "./store.mjs";
import { ApiError,provision } from "./auth.mjs";

const db=openStore();
try {
  const chunks=[];
  for await(const chunk of process.stdin) chunks.push(chunk);
  const data=JSON.parse(Buffer.concat(chunks).toString("utf8").replace(/^\uFEFF/,""));
  await provision(db,{...data,role:"commune_officer"});
  console.log("Đã tạo cán bộ đầu tiên. Mở http://127.0.0.1:3210 để đăng nhập khi dịch vụ đang chạy.");
} catch(error) {
  console.error(error instanceof ApiError ? error.message : "Không thể khởi tạo tài khoản.");
  process.exitCode=1;
} finally {db.close();}
