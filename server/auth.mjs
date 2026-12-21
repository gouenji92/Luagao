import { argon2, createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { transaction } from "./store.mjs";

const derive = promisify(argon2);
const lifetime = 8*3600;
const hash = value=>createHash("sha256").update(value).digest("hex");
const loginPattern = /^[a-z0-9][a-z0-9._-]{2,47}$/;
const roles = ["commune_officer","coop_tech","farmer","customer"];
export class ApiError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
export function check(condition,status=400,message="Thông tin không hợp lệ.") {
  if(!condition) throw new ApiError(status,message);
}
export function officer(user){
  check(user.role==="commune_officer",403,"Chỉ cán bộ xã được thực hiện thao tác này.");
}

function key(password,salt) {
  return derive("argon2id",{message:Buffer.from(password),nonce:salt,parallelism:1,tagLength:32,memory:19456,passes:2});
}
export async function provision(db,{login,name,role,password},actor=null) {
  check(typeof login==="string" && loginPattern.test(login) && typeof name==="string" &&
    name.trim().length>=2 && name.length<=80 && roles.includes(role));
  check(typeof password==="string" && password.trim().length>=12 && password.length<=128,400,"Mật khẩu cần từ 12 đến 128 ký tự.");
  const salt=randomBytes(16);
  const digest=await key(password,salt);
  const stored=["argon2id",salt.toString("hex"),digest.toString("hex")].join("$");
  const id=randomUUID();
  return transaction(db,()=>{
    if (actor) {
      const current=db.prepare("SELECT role FROM accounts WHERE id=? AND enabled=1").get(actor.id);
      check(current?.role==="commune_officer",403,"Không có quyền tạo tài khoản.");
    } else {
      check(!db.prepare("SELECT 1 FROM accounts LIMIT 1").get(),409,"Đã có tài khoản đầu tiên.");
      check(role==="commune_officer");
    }
    check(!db.prepare("SELECT id FROM accounts WHERE login=?").get(login),409,"Tên đăng nhập đã tồn tại.");
    db.prepare("INSERT INTO accounts VALUES(?,?,?,?,?,1)").run(id,login,name.trim(),role,stored);
    return {id};
  });
}

export function session(db,req,required=true) {
  const raw=/(?:^|; *)ops_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie??"")?.[1];
  const user=raw && db.prepare(`SELECT a.id,a.name,a.role FROM sessions s JOIN accounts a ON a.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>? AND a.enabled=1`).get(hash(raw),Date.now());
  if(!user && !required) return null;
  check(user,401,"Vui lòng đăng nhập lại.");
  return {user,tokenHash:hash(raw)};
}

function cookie(res,value,seconds) {
  res.setHeader("Set-Cookie","ops_session="+value+"; HttpOnly; SameSite=Strict; Path=/api/ops; Max-Age="+seconds);
}

export function signOut(db,res,tokenHash){
  db.prepare("DELETE FROM sessions WHERE token_hash=?").run(tokenHash);
  cookie(res,"",0);
}

export function makeLogin(db){
  const attempts = new Map();
  let windowStart=Date.now();
  let running=0;
  return async function login(res,{login,password}) {
    check(typeof login==="string" && loginPattern.test(login) && typeof password==="string" && password.length<=128);
    if(Date.now()-windowStart>=60000){attempts.clear();windowStart=Date.now();}
    const count=attempts.get(login)??0;
    check(count<8 && attempts.size<128 && running<4,429,"Thử lại sau một phút.");
    attempts.set(login,count+1);
    const a=db.prepare("SELECT id,name,role,password_hash FROM accounts WHERE login=? AND enabled=1").get(login);
    const [,salt,digest]=a?.password_hash.split("$")??[];
    running++;
    let value;
    try {value=await key(password,salt ? Buffer.from(salt,"hex") : randomBytes(16));}
    finally {running--;}
    check(a && timingSafeEqual(value,Buffer.from(digest,"hex")),401,"Sai tài khoản hoặc mật khẩu.");
    const token=randomBytes(32).toString("hex");
    transaction(db,()=>{
      check(db.prepare("SELECT 1 FROM accounts WHERE id=? AND enabled=1").get(a.id),401,"Sai tài khoản hoặc mật khẩu.");
      db.prepare("DELETE FROM sessions WHERE expires_at<=?").run(Date.now());
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(hash(token),a.id,Date.now()+lifetime*1000);
    });
    attempts.delete(login);
    cookie(res,token,lifetime);
    return {id:a.id,name:a.name,role:a.role};
  };
}
