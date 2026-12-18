import {balgsWorkbook} from "./balgs-xlsx.js";
// NICEPAY SIR / Youngcart legacy MID + MerchantKey integration, adapted to Cloudflare Pages/D1.
// No credentials or historical database contents belong in this repository.
export const PRICES=Object.freeze({"5":22800,"10":30800});
// Confirmed against BALGS consignment stock in the merchant dashboard.
export const BALGS_SKUS=Object.freeze({"5":"BC5M01","10":"BC10M01"});
const HDR={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...HDR,"Content-Type":"application/json; charset=utf-8"}});
const okOrder=x=>typeof x==="string"&&/^BC[A-F0-9]{32}$/.test(x);
const str=(x,max)=>typeof x==="string"?x.trim().slice(0,max):"";
// User-confirmed free shipping for all domestic direct-store orders.
const ship=()=>0;
const validPolicy=e=>typeof e.SHOP_POLICY==="string"&&e.SHOP_POLICY.trim().length>=80&&e.SHOP_POLICY_REVIEWED==="true";
const origin=e=>typeof e.SHOP_ORIGIN==="string"?e.SHOP_ORIGIN.replace(/\/$/,""):"";
export function enabled(e,r){return e.SHOP_ENABLED==="true"&&e.SHOP_DB&&/^SR[A-Za-z0-9]{8}$/.test(e.NICEPAY_MID||"")&&typeof e.NICEPAY_MERCHANT_KEY==="string"&&e.NICEPAY_MERCHANT_KEY.length>=32&&validPolicy(e)&&origin(e)===new URL(r.url).origin&&/^https:\/\//.test(origin(e))&&typeof e.ACCESS_AUD==="string"&&typeof e.ADMIN_PATH==="string"&&typeof e.EMAIL_API_TOKEN==="string"&&typeof e.EMAIL_ACCOUNT_ID==="string"&&typeof e.EMAIL_FROM==="string"?true:false;}
export async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,"0")).join("");}
function eq(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
function edi(){return new Date(Date.now()+9*3600000).toISOString().slice(0,19).replace(/\D/g,"");}
export function price(sku,qty,shipping){if(!Object.hasOwn(PRICES,sku)||!Number.isInteger(qty)||qty<1||qty>5||!Number.isSafeInteger(shipping)||shipping<0)throw Error("invalid cart");return PRICES[sku]*qty+shipping;}
export function safePGUrl(url,kind){const allowed=new Set(["dc1-api.nicepay.co.kr","dc2-api.nicepay.co.kr","webapi.nicepay.co.kr","pg-api.nicepay.co.kr"]);try{const u=new URL(url);const path=kind==="pay"?"/webapi/pay_process.jsp":"/webapi/cancel_process.jsp";return u.protocol==="https:"&&allowed.has(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.pathname===path?u.href:null;}catch{return null;}}
function amountMatches(x,n){return typeof x==="string"&&/^\d{1,12}$/.test(x)&&Number(x)===n;}
async function requestPG(url,params){const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(params),redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("pg failure");return JSON.parse(await r.text());}
async function parseJSON(r){if(!r.headers.get("Content-Type")?.includes("application/json"))throw Error("type");const raw=await r.text();if(raw.length>10000)throw Error("size");return JSON.parse(raw);}
function sameOrigin(r){return r.headers.get("Origin")===new URL(r.url).origin;}
const getOrder=(e,id)=>e.SHOP_DB.prepare("SELECT * FROM shop_orders WHERE id=?").bind(id).first();
const redirect=(r,id)=>new Response(null,{status:303,headers:{...HDR,Location:new URL("/shop?order="+encodeURIComponent(okOrder(id)?id:"invalid"),r.url).href}});
function validText(x,min,max){return typeof x==="string"&&x.trim().length>=min&&x.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(x);}
async function create(r,e){if(!enabled(e,r))return json({error:"checkout_disabled"},503);if(!sameOrigin(r))return json({error:"origin"},403);
 const d=await parseJSON(r),sku=d.sku,qty=d.qty;let amount;
 try{amount=price(sku,qty,ship(e));}catch{return json({error:"cart"},400);}
 const tel=str(d.tel,30).replace(/[- ]/g,"");
 if(!validText(d.name,1,40)||!/^01\d{8,9}$/.test(tel)||!/^\d{5}$/.test(d.zip||"")||!validText(d.address,5,180)||(d.detail&&!validText(d.detail,1,100))||(d.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))||String(d.email||"").length>100||d.agree!=="yes")return json({error:"delivery"},400);
 // Do not start payment if the fulfillment migration is absent.
 try{await e.SHOP_DB.prepare("SELECT order_id,provider_sku,state FROM shop_fulfillment LIMIT 0").all();await e.SHOP_DB.prepare("SELECT order_id,exported_at FROM shop_fulfillment_exports LIMIT 0").all();await e.SHOP_DB.prepare("SELECT order_id,state FROM shop_order_alerts LIMIT 0").all();}catch{return json({error:"fulfillment_setup_required"},503);}
 const id="BC"+crypto.randomUUID().replace(/-/g,"").toUpperCase();const now=Date.now();
 await e.SHOP_DB.prepare("INSERT INTO shop_orders(id,sku,qty,unit_price,shipping,amount,name,tel,zip,address,detail,email,status,created_at,updated_at,policy_revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,sku,qty,PRICES[sku],ship(e),amount,d.name.trim(),tel,d.zip,d.address.trim(),str(d.detail,100),str(d.email,100),"pending",now,now,await hash(e.SHOP_POLICY)).run();
 const t=edi(),amt=String(amount),mid=e.NICEPAY_MID,k=e.NICEPAY_MERCHANT_KEY;
 // ASCII product name avoids EUC-KR encoding differences; buyer delivery information stays in our DB.
 return json({fields:{GoodsName:"BitterCare "+sku+"M x"+qty,Amt:amt,MID:mid,EdiDate:t,Moid:id,SignData:await hash(t+mid+amt+k),PayMethod:"CARD",ReturnURL:origin(e)+"/api/shop/return",BuyerTel:tel,GoodsCl:"1",TransType:"0",NpLang:"KO",CharSet:"utf-8"}});
}
async function callback(r,e,context){if(origin(e)!==new URL(r.url).origin||!e.SHOP_DB||!e.NICEPAY_MID||!e.NICEPAY_MERCHANT_KEY)return json({error:"unavailable"},503);
 const raw=await r.text();if(raw.length>20000)return json({error:"size"},400);
 const p=new URLSearchParams(raw),id=p.get("Moid")||"";
 if(!okOrder(id))return json({error:"order"},400);
 const row=await getOrder(e,id);if(!row)return json({error:"not found"},404);
 if(row.status!=="pending")return redirect(r,id);
 if(p.get("AuthResultCode")!=="0000")return redirect(r,id); // never mutate order from an unsigned failure response
 const mid=e.NICEPAY_MID,k=e.NICEPAY_MERCHANT_KEY,token=p.get("AuthToken")||"",tid=p.get("TxTid")||"",amt=p.get("Amt")||"";
 const payUrl=safePGUrl(p.get("NextAppURL"),"pay"),cancelUrl=safePGUrl(p.get("NetCancelURL"),"cancel");
 if(p.get("MID")!==mid||p.get("PayMethod")!=="CARD"||!amountMatches(amt,row.amount)||!token||!tid||token.length>128||tid.length>64||!payUrl||!cancelUrl||!eq((p.get("Signature")||"").toLowerCase(),await hash(token+mid+amt+k)))return json({error:"invalid authentication"},400);
 // D1 compare-and-set + unique TID prevents concurrent duplicate approvals.
 const lock=await e.SHOP_DB.prepare("UPDATE shop_orders SET status='approving',tid=?,updated_at=? WHERE id=? AND status='pending'").bind(tid,Date.now(),id).run();if(lock.meta?.changes!==1)return redirect(r,id);
 const payload=async(net=false)=>{const t=edi();return {TID:tid,AuthToken:token,MID:mid,Amt:amt,EdiDate:t,SignData:await hash(token+mid+amt+t+k),CharSet:"utf-8",EdiType:"JSON",...(net?{NetCancel:"1"}:{})};};
 let attempted=false;
 try{attempted=true;const result=await requestPG(payUrl,await payload());const ra=String(result.Amt??"");
 if(result.ResultCode==="3001"&&result.PayMethod==="CARD"&&result.MID===mid&&result.Moid===id&&result.TID===tid&&amountMatches(ra,row.amount)&&eq(String(result.Signature||"").toLowerCase(),await hash(tid+mid+ra+k))){
 // Persist the verified approval and a single BALGS outbox record atomically.
 // BALGS has no free custom API; fulfillment is by authorized Excel upload, not an external API call.
 const now=Date.now();
 const [saved]=await e.SHOP_DB.batch([
   e.SHOP_DB.prepare("UPDATE shop_orders SET status='paid',paid_at=?,updated_at=? WHERE id=? AND status='approving' AND tid=?").bind(now,now,id,tid),
   e.SHOP_DB.prepare("INSERT INTO shop_fulfillment(order_id,provider,provider_sku,state,queued_at) SELECT id,'balgs',?,'queued',? FROM shop_orders WHERE id=? AND status='paid' AND tid=? ON CONFLICT(order_id) DO NOTHING").bind(BALGS_SKUS[row.sku],now,id,tid),
   e.SHOP_DB.prepare("INSERT INTO shop_order_alerts(order_id,state,created_at,updated_at) SELECT id,'pending',?,? FROM shop_orders WHERE id=? AND status='paid' AND tid=? ON CONFLICT(order_id) DO NOTHING").bind(now,now,id,tid)
 ]);
 if(saved.meta?.changes!==1)throw Error("persist");const delivery=sendAlert(e,id);if(context?.waitUntil)context.waitUntil(delivery);else await delivery;return redirect(r,id);
 }
 // Non-success or inconsistent response: reconcile via NICEPAY network cancellation; no blind retry.
 throw Error("unverified response");
 }catch{let current;try{current=await getOrder(e,id);}catch{return redirect(r,id);}if(["paid","preparing","shipped"].includes(current?.status))return redirect(r,id);
 let state="review";
 if(attempted){try{const cr=await requestPG(cancelUrl,await payload(true)),ca=String(cr.CancelAmt??"");if(cr.ResultCode==="2001"&&cr.MID===mid&&cr.TID===tid&&amountMatches(ca,row.amount)&&eq(String(cr.Signature||"").toLowerCase(),await hash(tid+mid+ca+k)))state="cancelled";}catch{/* admin reconciliation required */}}
 try{await e.SHOP_DB.prepare("UPDATE shop_orders SET status=?,updated_at=? WHERE id=? AND status='approving'").bind(state,Date.now(),id).run();}catch{/* unresolved state remains approving */}return redirect(r,id);}
}
async function lookup(r,e){if(!e.SHOP_DB||!sameOrigin(r))return json({error:"unavailable"},403);const d=await parseJSON(r);if(!okOrder(d.order))return json({error:"order"},400);const row=await getOrder(e,d.order);if(!row)return json({error:"order"},404);return json({status:row.status,amount:row.amount,sku:row.sku,qty:row.qty,tracking:row.tracking||null});}
async function sendAlert(e,id){
 try{
  const row=await getOrder(e,id);
  if(!row?.paid_at||!["paid","preparing","shipped"].includes(row.status))return;
  const lock=await e.SHOP_DB.prepare("UPDATE shop_order_alerts SET state='sending',updated_at=? WHERE order_id=? AND state='pending'").bind(Date.now(),id).run();
  if(lock.meta?.changes!==1)return;
  let state="review";
  try{
   if(!/^[a-f0-9]{32}$/.test(e.EMAIL_ACCOUNT_ID||"")||!e.EMAIL_API_TOKEN||!/^notifications@bittercare\.com$/.test(e.EMAIL_FROM||""))throw Error("configuration");
   const response=await fetch("https://api.cloudflare.com/client/v4/accounts/"+e.EMAIL_ACCOUNT_ID+"/email/sending/send",{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{"Authorization":"Bearer "+e.EMAIL_API_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({from:e.EMAIL_FROM,to:["bittercare@naver.com"],subject:"[비터케어] 신규 주문 접수",text:"결제 완료: "+id+"\n상품: "+row.sku+"M × "+row.qty+"개\n배송비: 0원\n결제 금액: "+row.amount+"원\n관리자 페이지(저장된 주소)에서 상세 주문을 확인하세요."})});
   const data=await response.json();if(response.ok&&data.success===true)state="sent";
  }catch{/* ambiguous delivery: don't blindly duplicate */}
  await e.SHOP_DB.prepare("UPDATE shop_order_alerts SET state=?,updated_at=? WHERE order_id=? AND state='sending'").bind(state,Date.now(),id).run();
 }catch{/* durable state remains for manual reconciliation */}
}
async function admin(r,e,route,authenticated){if(!e.SHOP_DB||authenticated!==true||!sameOrigin(r))return json({error:"unauthorized"},401);
 if(route==="admin-list"){let data=await e.SHOP_DB.prepare("SELECT o.id,o.sku,o.qty,o.amount,o.unit_price,o.shipping,o.name,o.tel,o.zip,o.address,o.detail,o.email,o.tid,o.status,o.tracking,o.created_at,o.paid_at,f.provider_sku,f.state AS fulfillment_state,f.external_ref,x.exported_at,a.state AS alert_state FROM shop_orders o LEFT JOIN shop_fulfillment f ON f.order_id=o.id LEFT JOIN shop_fulfillment_exports x ON x.order_id=o.id LEFT JOIN shop_order_alerts a ON a.order_id=o.id WHERE o.status!='pending' ORDER BY CASE WHEN f.state='queued' AND o.status='paid' THEN 0 ELSE 1 END, CASE WHEN f.state='queued' AND o.status='paid' THEN o.created_at ELSE -o.created_at END LIMIT 100").all();const counts=await e.SHOP_DB.prepare("SELECT status,COUNT(*) AS n FROM shop_orders GROUP BY status").all();return json({orders:data.results||[],counts:Object.fromEntries(counts.results.map(x=>[x.status,x.n]))});}
 const d=await parseJSON(r),row=okOrder(d.id)?await getOrder(e,d.id):null;if(!row)return json({error:"order"},404);
 if(route==="admin-export-balgs"){
   // The operator has to reconcile NICEPAY approval/cancellation and existing BALGS orders.
   if(d.confirmed!==true||row.status!=="paid"||!row.paid_at)return json({error:"invalid export confirmation"},409);
   const f=await e.SHOP_DB.prepare("SELECT * FROM shop_fulfillment WHERE order_id=?").bind(row.id).first();
   if(f?.state!=="queued"||f.provider_sku!==BALGS_SKUS[row.sku])return json({error:"not queued"},409);
   const workbook=balgsWorkbook(row,f.provider_sku);
   const result=await e.SHOP_DB.prepare("INSERT INTO shop_fulfillment_exports(order_id,exported_at) SELECT f.order_id,? FROM shop_fulfillment f JOIN shop_orders o ON o.id=f.order_id WHERE f.order_id=? AND f.state='queued' AND o.status='paid' AND o.paid_at IS NOT NULL ON CONFLICT(order_id) DO NOTHING").bind(Date.now(),row.id).run();
   if(result.meta?.changes!==1)return json({error:"already issued or no longer eligible"},409);
   return new Response(workbook,{headers:{...HDR,"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="BALGS_'+row.id+'.xlsx"'}});
 }
 if(route==="admin-confirm-logistics"){
   // A human confirms actual submission in BALGS after checking cancellation and duplicate orders.
   if(d.confirmed!==true||!validText(d.external_ref,1,100)||!row.paid_at||!["paid","preparing"].includes(row.status))return json({error:"invalid confirmation"},409);
   const u=await e.SHOP_DB.prepare("UPDATE shop_fulfillment SET state='manual_confirmed',external_ref=?,confirmed_at=? WHERE order_id=? AND state='queued' AND EXISTS (SELECT 1 FROM shop_orders WHERE id=? AND status IN ('paid','preparing') AND paid_at IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM shop_fulfillment WHERE external_ref=?)").bind(d.external_ref.trim(),Date.now(),row.id,row.id,d.external_ref.trim()).run();
   return json({ok:u.meta?.changes===1},u.meta?.changes===1?200:409);
 }
 const f=await e.SHOP_DB.prepare("SELECT state FROM shop_fulfillment WHERE order_id=?").bind(row.id).first();
 if(f?.state!=="manual_confirmed")return json({error:"fulfillment_unconfirmed"},409);
 const allowed={paid:["preparing","shipped"],preparing:["shipped"],shipped:[]};if(!allowed[row.status]?.includes(d.status))return json({error:"unallowed transition"},409);
 const tracking=d.status==="shipped"?str(d.tracking,100):"";if(d.status==="shipped"&&!tracking)return json({error:"tracking required"},400);
 const u=await e.SHOP_DB.prepare("UPDATE shop_orders SET status=?,tracking=?,updated_at=? WHERE id=? AND status=?").bind(d.status,tracking,Date.now(),d.id,row.status).run();return json({ok:u.meta?.changes===1});
}
export async function onRequest({request:r,env:e,context,adminAuthenticated=false}){try{
 const route=new URL(r.url).pathname.replace(/\/$/,"").split("/").pop();
 if(r.method==="GET"&&route==="config")return json({enabled:enabled(e,r),prices:PRICES,shipping:ship(e)});
 if(r.method==="GET"&&route==="policy")return new Response(validPolicy(e)?e.SHOP_POLICY:"공식몰 판매자 정보 및 거래 조건은 검토 중입니다. 카드결제는 아직 활성화되지 않았습니다.",{headers:{...HDR,"Content-Type":"text/plain; charset=utf-8"}});
 if(r.method==="POST"&&route==="create")return await create(r,e);
 if(r.method==="POST"&&route==="return")return await callback(r,e,context);
 if(r.method==="POST"&&route==="status")return await lookup(r,e);
 if(r.method==="POST"&&["admin-list","admin-update","admin-confirm-logistics","admin-export-balgs"].includes(route))return await admin(r,e,route,adminAuthenticated);
 return json({error:"not found"},404);
 }catch{return json({error:"request failed"},400);}}


