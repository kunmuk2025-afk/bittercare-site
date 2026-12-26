import {balgsWorkbook} from "./balgs-xlsx.js";
// NICEPAY SIR / Youngcart legacy MID + MerchantKey integration, adapted to Cloudflare Pages/D1.
// No credentials or historical database contents belong in this repository.
export const PRICES=Object.freeze({"5":21800,"10":29800});
// Confirmed against BALGS consignment stock in the merchant dashboard.
export const BALGS_SKUS=Object.freeze({"5":"BC5M01","10":"BC10M01"});
const HDR={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...HDR,"Content-Type":"application/json; charset=utf-8"}});
const okOrder=x=>typeof x==="string"&&/^B[CT][A-F0-9]{32}$/.test(x);
const isTest=id=>typeof id==="string"&&id.startsWith("BT");
const str=(x,max)=>typeof x==="string"?x.trim().slice(0,max):"";
const shopPolicy=e=>e.SHOP_POLICY
 .replace("[개인정보 처리] 주문 계약 이행","[주소 검색] 주소검색을 이용하면 카카오 우편번호 서비스에서 검색어를 처리합니다. 수령인 이름·전화번호·상세주소 등 주문 입력란 정보는 해당 검색 서비스에 전달하지 않습니다.\n\n[개인정보 처리] 주문 계약 이행")
 .replace("NICEPAY 카드 결제 승인 및 주문 접수 확인 시","NICEPAY 결제(신용·체크카드 및 가맹점에 등록된 간편결제) 승인과 주문 접수 확인 시")
 .replace("대한민국 내 무료배송.","기본 배송비 무료 (제주·도서산간 지역은 추가 배송비가 발생합니다).")
 .replace("기본 배송비는 무료입니다. 제주·도서산간 지역은 추가 배송비가 있으니 결제 전 고객센터에 문의해 주세요.","기본 배송비 무료 (제주·도서산간 지역은 추가 배송비가 발생합니다).")
 .replace("단순 변심은 상품 수령일 등 법령상 기산일부터 7일 이내, 표시·광고나 계약 내용과 다른 상품은 공급일로부터 3개월 이내 및 그 사실을 알거나 알 수 있었던 날부터 30일 이내 청약철회할 수 있습니다. 소비자 귀책 훼손 또는 사용에 따른 현저한 가치 감소 등 법령상 제한 사유는 예외입니다(내용 확인을 위한 포장 훼손 제외). 단순 변심 반품 편도 3,000원(최초 무료배송 왕복 6,000원), 교환 왕복 6,000원. 하자·오배송은 판매자 부담. 한진택배 반품지: (10881) 경기도 파주시 회동길 480 (아트팩토리엔제이에프) B동 307호. 고객센터에 접수 후 안내에 따라 보내주세요. 출고 전 취소도 고객센터로 요청해 주세요. 반품 수령일 등 법정 기산일부터 3영업일 이내 원 결제수단으로 환불하며 카드사 반영 시점은 다를 수 있습니다.","교환·반품에 관하여 관계 법령이 판매자가 정한 조건보다 우선합니다.\n- 지정 택배사: 한진택배\n- 단순 변심 반품 배송비: 편도 3,000원 (최초 배송비가 무료인 경우 6,000원)\n- 단순 변심 교환 배송비: 왕복 6,000원\n- 반품 주소: (10881) 경기도 파주시 회동길 480 (아트팩토리엔제이에프) B동 307호\n\n[교환·반품 신청 기간 및 방법]\n먼저 고객센터에 연락하여 반품 사유, 택배사, 배송비, 반품지 등을 확인한 후 안내에 따라 상품을 보내 주세요.\n단순 변심은 상품 수령일 등 법령상 기산일부터 7일 이내 신청할 수 있으며 구매자가 배송비를 부담합니다. 표시·광고 또는 계약 내용과 다른 상품은 공급일로부터 3개월 이내 및 그 사실을 알거나 알 수 있었던 날부터 30일 이내 청약철회할 수 있습니다. 상품 하자·오배송·계약 내용과 다른 이행은 판매자가 반품·교환 배송비를 부담합니다.\n\n[교환·반품 제한]\n신청 가능 기간 경과, 구매자 책임에 따른 상품의 멸실·훼손(상품 내용을 확인하기 위한 포장 훼손 제외), 사용 또는 일부 소비 등에 따른 현저한 상품 가치 감소 등 관계 법령에서 인정하는 청약철회 제한 사유에 해당하는 경우 교환·반품이 제한될 수 있습니다.\n\n[취소·환불]\n출고 전 취소도 고객센터로 요청해 주세요. 반품 수령일 등 법정 기산일부터 3영업일 이내 원 결제수단으로 환불하며 카드사 반영 시점은 다를 수 있습니다.");
const ship=()=>0;
const validPolicy=e=>typeof e.SHOP_POLICY==="string"&&e.SHOP_POLICY.trim().length>=80&&e.SHOP_POLICY_REVIEWED==="true";
const origin=e=>typeof e.SHOP_ORIGIN==="string"?e.SHOP_ORIGIN.replace(/\/$/,""):"";
const pgConfigured=(e,r)=>Boolean(e.SHOP_PG_APPROVED==="true"&&e.SHOP_DB&&/^SR[A-Za-z0-9]{8}$/.test(e.NICEPAY_MID||"")&&typeof e.NICEPAY_MERCHANT_KEY==="string"&&e.NICEPAY_MERCHANT_KEY.length>=32&&origin(e)===new URL(r.url).origin&&/^https:\/\//.test(origin(e))&&e.ACCESS_AUD&&e.ADMIN_PATH&&emailConfigured(e));
const emailConfigured=e=>Boolean(/^[a-f0-9]{32}$/.test(e.EMAIL_ACCOUNT_ID||"")&&e.EMAIL_API_TOKEN&&e.EMAIL_FROM==="notifications@bittercare.com");
export function enabled(e,r){return e.SHOP_ENABLED==="true"&&e.SHOP_TEST_ENABLED!=="true"&&e.SHOP_LIVE_VERIFIED==="true"&&validPolicy(e)&&pgConfigured(e,r);}
// An authenticated, non-fulfillment admin test uses no delivery PII; it may validate PG before public customer policy approval.
// The public checkout independently requires the reviewed policy and explicit live verification.
function testEnabled(e,r){return e.SHOP_ENABLED==="false"&&e.SHOP_TEST_ENABLED==="true"&&pgConfigured(e,r);}
export async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,"0")).join("");}
function eq(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
function edi(){return new Date(Date.now()+9*3600000).toISOString().slice(0,19).replace(/\D/g,"");}
export function price(sku,qty,shipping){if(!Object.hasOwn(PRICES,sku)||!Number.isInteger(qty)||qty<1||qty>5||!Number.isSafeInteger(shipping)||shipping<0)throw Error("invalid cart");return PRICES[sku]*qty+shipping;}
export function safePGUrl(url,kind){const allowed=new Set(["dc1-api.nicepay.co.kr","dc2-api.nicepay.co.kr","webapi.nicepay.co.kr","pg-api.nicepay.co.kr"]);try{const u=new URL(url);const path=kind==="pay"?"/webapi/pay_process.jsp":"/webapi/cancel_process.jsp";return u.protocol==="https:"&&allowed.has(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.pathname===path?u.href:null;}catch{return null;}}
function amountMatches(x,n){return typeof x==="string"&&/^\d{1,12}$/.test(x)&&Number(x)===n;}
// Never follow a redirect containing a signed request or email API token.
async function postJSON(url,options){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const r=await fetch(url,{...options,method:"POST",redirect:"manual",signal:controller.signal});if(!r.ok)throw Error("remote response");return await r.json();}finally{clearTimeout(timer);}
}
async function requestPG(url,params){return postJSON(url,{headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(params)});}
async function inquire(e,row){
 if(!/^SR[A-Za-z0-9]{8}$/.test(e.NICEPAY_MID||"")||!e.NICEPAY_MERCHANT_KEY||!row?.tid||row.tid.length>64)throw Error("missing transaction");
 const t=edi(),tid=row.tid,mid=e.NICEPAY_MID;
 const j=await requestPG("https://webapi.nicepay.co.kr/webapi/inquery/trans_status.jsp",{TID:tid,MID:mid,EdiDate:t,SignData:await hash(tid+mid+t+e.NICEPAY_MERCHANT_KEY),CharSet:"utf-8",EdiType:"JSON"});
 if(j.ResultCode!=="0000"||j.TID!==tid||!["0","1","9"].includes(j.Status))throw Error("unverified inquiry");
 return ({0:"approved",1:"cancelled",9:"not_found"})[j.Status];
}
// Bound memory even when the request has no Content-Length.
async function readLimited(r,maxChars){
 const maxBytes=maxChars*3;
 if(Number(r.headers.get("Content-Length"))>maxBytes)return null;
 const reader=r.body?.getReader();
 if(!reader)return "";
 const decoder=new TextDecoder();
 let bytes=0,text="";
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>maxBytes){await reader.cancel();return null;}
   text+=decoder.decode(value,{stream:true});
   if(text.length>maxChars){await reader.cancel();return null;}
  }
  text+=decoder.decode();
  return text.length<=maxChars?text:null;
 }finally{reader.releaseLock();}
}
async function parseJSON(r){if(!r.headers.get("Content-Type")?.includes("application/json"))throw Error("type");const raw=await readLimited(r,10000);if(raw===null)throw Error("size");return JSON.parse(raw);}
function sameOrigin(r){return r.headers.get("Origin")===new URL(r.url).origin;}
const getOrder=(e,id)=>e.SHOP_DB.prepare("SELECT * FROM shop_orders WHERE id=?").bind(id).first();
const redirect=(r,id)=>new Response(null,{status:303,headers:{...HDR,Location:new URL("/shop?"+(isTest(id)?"test=1&":"")+"order="+encodeURIComponent(okOrder(id)?id:"invalid"),r.url).href}});
function validText(x,min,max){return typeof x==="string"&&x.trim().length>=min&&x.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(x);}
async function create(r,e,test=false){if(!(test?testEnabled(e,r):enabled(e,r)))return json({error:"checkout_disabled"},503);if(!sameOrigin(r))return json({error:"origin"},403);
 const d=await parseJSON(r),sku=d.sku,qty=d.qty;let amount;
 if(test&&(sku!=="5"||qty!==1||d.testConfirmed!==true))return json({error:"one 5M test only"},400);
 try{amount=price(sku,qty,ship(e));}catch{return json({error:"cart"},400);}
 // Never begin a transaction if a stale checkout has displayed a different amount. The server still computes the price.
 if(!Number.isSafeInteger(d.expectedAmount)||d.expectedAmount!==amount)return json({error:"price_changed"},409);
 const tel=str(d.tel,30).replace(/[- ]/g,"");
 if(!/^01\d{8,9}$/.test(tel)||(!test&&(!validText(d.name,1,40)||!/^\d{5}$/.test(d.zip||"")||!validText(d.address,5,180)||(d.detail&&!validText(d.detail,1,100))||(d.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))||String(d.email||"").length>100||d.agree!=="yes")))return json({error:"delivery"},400);
 // Do not start payment if the fulfillment migration is absent.
 try{await e.SHOP_DB.prepare("SELECT order_id,provider_sku,state FROM shop_fulfillment LIMIT 0").all();await e.SHOP_DB.prepare("SELECT order_id,exported_at FROM shop_fulfillment_exports LIMIT 0").all();await e.SHOP_DB.prepare("SELECT order_id,state FROM shop_order_alerts LIMIT 0").all();}catch{return json({error:"fulfillment_setup_required"},503);}
 const id=(test?"BT":"BC")+crypto.randomUUID().replace(/-/g,"").toUpperCase();const now=Date.now();
 await e.SHOP_DB.prepare("INSERT INTO shop_orders(id,sku,qty,unit_price,shipping,amount,name,tel,zip,address,detail,email,status,created_at,updated_at,policy_revision) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,sku,qty,PRICES[sku],ship(e),amount,test?"관리자 검증(발송금지)":d.name.trim(),test?"":tel,test?"":d.zip,test?"":d.address.trim(),test?"":str(d.detail,100),test?"":str(d.email,100),"pending",now,now,await hash(test?"BitterCare admin-only PG verification v1; no fulfillment":shopPolicy(e))).run();
 const t=edi(),amt=String(amount),mid=e.NICEPAY_MID,k=e.NICEPAY_MERCHANT_KEY;
 // NICEPAY standard CARD window also presents merchant-enabled easy pay methods; its CARD/3001 approval verification remains mandatory.
 // ASCII product name avoids EUC-KR encoding differences; buyer delivery information stays in our DB.
 return json({fields:{GoodsName:"BitterCare "+sku+"M x"+qty,Amt:amt,MID:mid,EdiDate:t,Moid:id,SignData:await hash(t+mid+amt+k),PayMethod:"CARD",ReturnURL:origin(e)+"/api/shop/return",BuyerTel:tel,GoodsCl:"1",TransType:"0",NpLang:"KO",CharSet:"utf-8"}});
}
async function callback(r,e,context){if(origin(e)!==new URL(r.url).origin||!e.SHOP_DB||!e.NICEPAY_MID||!e.NICEPAY_MERCHANT_KEY)return json({error:"unavailable"},503);
 const raw=await readLimited(r,20000);if(raw===null)return json({error:"size"},400);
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
   e.SHOP_DB.prepare("INSERT INTO shop_fulfillment(order_id,provider,provider_sku,state,queued_at) SELECT id,'balgs',?,'queued',? FROM shop_orders WHERE id=? AND status='paid' AND tid=? AND substr(id,1,2)='BC' ON CONFLICT(order_id) DO NOTHING").bind(BALGS_SKUS[row.sku],now,id,tid),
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
async function lookup(r,e){if(!e.SHOP_DB||origin(e)!==new URL(r.url).origin||!sameOrigin(r))return json({error:"unavailable"},403);const d=await parseJSON(r);if(!okOrder(d.order))return json({error:"order"},400);const row=await getOrder(e,d.order);if(!row)return json({error:"order"},404);return json({status:row.status,amount:row.amount,sku:row.sku,qty:row.qty,tracking:row.tracking||null,test:isTest(row.id)});}
async function sendEmail(e,subject,text){
 if(!emailConfigured(e))throw Error("configuration");
 const data=await postJSON("https://api.cloudflare.com/client/v4/accounts/"+e.EMAIL_ACCOUNT_ID+"/email/sending/send",{headers:{"Authorization":"Bearer "+e.EMAIL_API_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({from:e.EMAIL_FROM,to:["bittercare@naver.com"],subject,text})});
 if(data.success!==true)throw Error("email not accepted");
}
async function sendAlert(e,id){
 try{
  const row=await getOrder(e,id);
  if(!row?.paid_at||!["paid","preparing","shipped"].includes(row.status))return;
  const lock=await e.SHOP_DB.prepare("UPDATE shop_order_alerts SET state='sending',updated_at=? WHERE order_id=? AND state='pending'").bind(Date.now(),id).run();
  if(lock.meta?.changes!==1)return;
  let state="review";
  try{
   const test=isTest(id);
   await sendEmail(e,test?"[비터케어] 검증 결제 (발송 금지)":"[비터케어] 신규 주문 접수",(test?"관리자 검증 결제 — 실제 출고 금지":"결제 완료")+": "+id+"\n상품: "+row.sku+"M × "+row.qty+"개\n배송비: 0원\n결제 금액: "+row.amount+"원\n관리자 페이지(저장된 주소)에서 상세 주문을 확인하세요.");
   state="sent";
  }catch{/* ambiguous delivery: don't blindly duplicate */}
  await e.SHOP_DB.prepare("UPDATE shop_order_alerts SET state=?,updated_at=? WHERE order_id=? AND state='sending'").bind(state,Date.now(),id).run();
 }catch{/* durable state remains for manual reconciliation */}
}
async function admin(r,e,route,authenticated){if(!e.SHOP_DB||authenticated!==true||!sameOrigin(r))return json({error:"unauthorized"},401);
 if(route==="admin-test-config")return json({enabled:testEnabled(e,r),prices:PRICES,shipping:0});
 if(route==="admin-test-create")return create(r,e,true);
 if(route==="admin-test-email"){
  const d=await parseJSON(r);if(d.confirmed!==true)return json({error:"confirmation"},409);
  try{await sendEmail(e,"[비터케어] 주문 알림 연결 테스트","비터케어 공식몰 주문 알림 연결 테스트입니다. 실제 주문이나 결제는 발생하지 않았습니다.");return json({ok:true});}catch{return json({error:"email acceptance uncertain"},502);}
 }
 if(route==="admin-list"){let data=await e.SHOP_DB.prepare("SELECT o.id,o.sku,o.qty,o.amount,o.unit_price,o.shipping,o.name,o.tel,o.zip,o.address,o.detail,o.email,o.tid,o.status,o.tracking,o.created_at,o.paid_at,f.provider_sku,f.state AS fulfillment_state,f.external_ref,x.exported_at,a.state AS alert_state FROM shop_orders o LEFT JOIN shop_fulfillment f ON f.order_id=o.id LEFT JOIN shop_fulfillment_exports x ON x.order_id=o.id LEFT JOIN shop_order_alerts a ON a.order_id=o.id WHERE o.status!='pending' ORDER BY CASE WHEN f.state='queued' AND o.status='paid' THEN 0 ELSE 1 END, CASE WHEN f.state='queued' AND o.status='paid' THEN o.created_at ELSE -o.created_at END LIMIT 100").all();const counts=await e.SHOP_DB.prepare("SELECT status,COUNT(*) AS n FROM shop_orders WHERE substr(id,1,2)='BC' GROUP BY status").all();return json({orders:data.results||[],testEnabled:testEnabled(e,r),liveEnabled:enabled(e,r),counts:Object.fromEntries(counts.results.map(x=>[x.status,x.n]))});}
 const d=await parseJSON(r),row=okOrder(d.id)?await getOrder(e,d.id):null;if(!row)return json({error:"order"},404);
 if(route==="admin-pg-status"||route==="admin-reconcile-cancel"){
   if(!row.tid||!["paid","preparing","shipped","approving","review","cancelled"].includes(row.status))return json({error:"no transaction"},409);
   let pgStatus;try{pgStatus=await inquire(e,row);}catch{return json({error:"PG inquiry failed"},502);}
   if(route==="admin-pg-status")return json({pgStatus});
   // Read-only inquiry does not return the refund amount. Operator must verify FULL cancellation in PG portal and stop/resolve shipping.
   if(d.confirmed!==true||pgStatus!=="cancelled")return json({error:"full cancellation not verified"},409);
   if(row.status==="cancelled")return json({ok:true});
   const result=await e.SHOP_DB.prepare("UPDATE shop_orders SET status='cancelled',updated_at=? WHERE id=? AND status=? AND updated_at=?").bind(Date.now(),row.id,row.status,row.updated_at).run();
   return json({ok:result.meta?.changes===1},result.meta?.changes===1?200:409);
 }
 if(isTest(row.id))return json({error:"test order cannot be fulfilled"},409);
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
 if(r.method==="GET"&&route==="policy")return new Response(validPolicy(e)?shopPolicy(e):"공식몰 판매자 정보 및 거래 조건은 검토 중입니다. 카드결제는 아직 활성화되지 않았습니다.",{headers:{...HDR,"Content-Type":"text/plain; charset=utf-8"}});
 if(r.method==="POST"&&route==="create")return await create(r,e);
 if(r.method==="POST"&&route==="return")return await callback(r,e,context);
 if(r.method==="POST"&&route==="status")return await lookup(r,e);
 if(r.method==="POST"&&["admin-list","admin-update","admin-confirm-logistics","admin-export-balgs","admin-test-config","admin-test-create","admin-test-email","admin-pg-status","admin-reconcile-cancel"].includes(route))return await admin(r,e,route,adminAuthenticated);
 return json({error:"not found"},404);
 }catch{return json({error:"request failed"},400);}}


