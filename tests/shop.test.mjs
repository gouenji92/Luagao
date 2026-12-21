import test from "node:test";
import assert from "node:assert/strict";
import { groupCart, total } from "../src/lib/shop.ts";
const items = ["A","B","A"].map((seller,i)=>({id:String(i),seller,brand:seller,price:2000,unit:"kg",name:"Lúa",active:true}));
test("giỏ chia theo người bán, cộng số lượng và tính giá theo sản phẩm",()=>{
 const groups=groupCart(items,{"0":3,"1":2,"2":1});
 assert.equal(groups.length,2);
 assert.equal(total(groups[0].items),8000);
 assert.equal(total(groups[1].items),4000);
});
test("chặn giỏ có hàng đã ẩn, thiếu, số lượng sai hoặc vượt giới hạn",()=>{
 for(const cart of [{"3":1},{"0":-1},{"0":1000},{"0":1.5},{"0":0},{"0":1,"1":1,"2":1,"3":1,"4":1,"5":1,"6":1}])
   assert.throws(()=>groupCart(items,cart));
 assert.throws(()=>groupCart([{...items[0],active:false}],{"0":1}));
});

test("sáu mặt hàng trưng bày không nhận đơn, ưu tiên hàng đang bán trùng tên", async()=>{
  const {catalogItems} = await import("../src/lib/shop.ts");
  const display = catalogItems([]);
  assert.equal(display.length,6);
  assert.ok(display.every(p=>!p.active && !p.price && !p.seller));
  assert.throws(()=>groupCart(display,{[display[0].id]:1}));
  const live = {...items[0],name:"  GIỐNG LÚA ST25 "};
  const result = catalogItems([live]);
  assert.equal(result.length,6);
  assert.equal(result[0],live);
});
