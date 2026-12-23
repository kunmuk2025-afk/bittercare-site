(()=>{"use strict";const $=s=>document.querySelector(s);let busy=false,last="";const status=$("#shop-status"),box=$("#orders");const txt=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e;};const names={paid:"결제완료",preparing:"배송 준비",shipped:"발송 완료",review:"PG 확인 필요",approving:"승인 확인 중",cancelled:"취소",failed:"실패"};async function call(route,data){const r=await fetch("/api/admin/shop/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});if(!r.ok)throw Error("request");return r.json();}let cached=null;
const fmt=n=>Number(n||0).toLocaleString("ko-KR");
const testOrder=o=>o.id.startsWith("BT");
const review=o=>["review","approving"].includes(o.status);
function selectView(view){for(const name of ["shop","analytics","inbox"])$("#view-"+name).hidden=name!==view;for(const b of document.querySelectorAll("[data-view]")){if(b.dataset.view===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}}
for(const b of document.querySelectorAll("[data-view]"))b.onclick=()=>selectView(b.dataset.view);
for(const b of document.querySelectorAll("[data-order-summary]"))b.onclick=()=>{$("#order-kind").value="real";$("#order-filter").value=b.dataset.orderSummary;draw();};
for(const id of ["order-kind","order-filter"])$("#"+id).onchange=()=>draw();
$("#order-search").oninput=()=>draw();
function draw(){
 if(!cached)return;const d=cached;box.replaceChildren();
 const counts=d.counts||{};for(const k of ["paid","preparing","shipped"])$("#order-"+k).textContent=fmt(counts[k]??d.orders.filter(o=>!testOrder(o)&&o.status===k).length);
 $("#order-review").textContent=fmt((counts.review||0)+(counts.approving||0));
 const kind=$("#order-kind").value,filter=$("#order-filter").value,q=$("#order-search").value.trim().toLowerCase();
 const rows=d.orders.filter(o=>(kind==="all"||(kind==="test"?testOrder(o):!testOrder(o)))&&(filter==="all"||(filter==="review"?review(o):o.status===filter))&&(!q||[o.id,o.name,o.tel].some(v=>String(v||"").toLowerCase().includes(q))));
 status.textContent="표시 "+rows.length+"건 · 조회 "+d.orders.length+"건 · "+new Date().toLocaleTimeString("ko-KR",{timeZone:"Asia/Seoul"});
 if(!rows.length){box.append(txt("p",kind==="test"?"표시할 검증 주문이 없습니다.":"선택한 조건의 주문이 없습니다."));box.firstChild.className="order-empty";return;}
 for(const o of rows){
 const a=txt("article","");const row=txt("div","");row.className="order-row";const left=txt("div","");const badge=txt("span",testOrder(o)?"검증 · 배송 금지":names[o.status]||o.status);badge.className="order-badge "+(testOrder(o)?"test":o.status);left.append(badge,txt("h3",o.sku+"M × "+o.qty+"개"),txt("p",o.id));left.lastChild.className="order-number";const right=txt("p",fmt(o.amount)+"원");right.className="order-total";row.append(left,right);a.append(row);
 const meta=txt("p",(testOrder(o)?(names[o.status]||o.status)+" · ":"")+new Date(o.created_at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})+" · "+(o.name||"수령 정보 없음")+(o.tracking?" · 발송 등록됨":""));meta.className="order-meta";a.append(meta);
 const info=txt("details","");info.append(txt("summary","주문 상세 · 배송 정보"));
 const orderInfo=[["수령인",o.name],["연락처",o.tel],["배송지",[o.zip,o.address,o.detail].filter(Boolean).join(" ")],["이메일",o.email],["PG 거래 ID",o.tid],["배송 정보",o.tracking],["주문 메일",({sent:"발송 완료",pending:"대기",sending:"발송 확인 중",review:"확인 필요"}[o.alert_state]||"기록 없음")]];
 for(const [label,value] of orderInfo){if(testOrder(o)&&["연락처","배송지","이메일"].includes(label))continue;const field=txt("p",label+": "+(value||"—"));field.className="detail-field";info.append(field);}
 a.append(info);
if(o.tid&&["paid","preparing","shipped","approving","review","cancelled"].includes(o.status)){
 const pg=txt("details","");pg.append(txt("summary","NICEPAY 거래 조회 · 취소 상태 반영"));
 const note=txt("p",'조회는 결제나 환불을 실행하지 않습니다. 전액 취소가 확인된 경우에만 상태를 반영하세요.');const query=txt("button","PG 거래 상태 조회");query.onclick=async()=>{query.disabled=true;try{const p=await call("admin-pg-status",{id:o.id});note.textContent="NICEPAY 조회: "+({approved:"승인",cancelled:"취소",not_found:"거래 없음"}[p.pgStatus]||"확인 필요");}catch{note.textContent="조회 실패. NICEPAY 관리자에서 확인하세요.";}finally{query.disabled=false;}};
 pg.append(note,query);
 if(o.status!=="cancelled"){const confirm=document.createElement("input");confirm.type="checkbox";const label=txt("label"," NICEPAY에서 전액 취소를 확인했으며 물류 등록/출고(또는 반품)를 확인·처리했습니다.");label.prepend(confirm);const reconcile=txt("button","취소 상태 반영");reconcile.onclick=async()=>{if(!confirm.checked){note.textContent="전액 취소와 물류 확인이 필요합니다.";return;}reconcile.disabled=true;try{await call("admin-reconcile-cancel",{id:o.id,confirmed:true});await refresh(true);}catch{note.textContent="취소 조회 또는 상태 반영 실패. 관리자에서 다시 확인하세요.";reconcile.disabled=false;}};pg.append(label,reconcile);}
 a.append(pg);
}
if(o.fulfillment_state==="queued"&&o.status!=="cancelled"){
const panel=txt("details","");panel.append(txt("summary",(o.exported_at?"엑셀 발급됨 · 실제 등록 미확인":"비에이로지스 등록 대기")+" · "+o.provider_sku));
const fields=[["주문번호",o.id],["SKU",o.provider_sku],["상품명","비터케어 강아지 물어뜯기 방지 쓴맛 스티커 "+o.sku+"M"],["수량",o.qty],["판매가(주문 총액)",o.amount],["배송비",o.shipping],["수령자",o.name],["연락처",o.tel],["주소",o.zip+" "+o.address+" "+o.detail]];
for(const [label,value] of fields)panel.append(txt("p",label+": "+value));
panel.append(txt("p","NICEPAY 승인 및 취소·환불 여부, 재고, 비에이로지스 기존 등록 여부(수령자·연락처·SKU·수량)를 확인하세요. 업로드 양식에 자사몰 주문번호 열이 없어 파일을 다시 올리면 중복 출고될 수 있습니다."));
if(!o.exported_at&&o.status==="paid"&&o.paid_at){
const verified=document.createElement("input");verified.type="checkbox";const verifyLabel=txt("label"," NICEPAY 결제 유효·재고·물류사 중복 여부를 확인함");verifyLabel.prepend(verified);
const download=txt("button","비에이 엑셀 1회 발급");download.onclick=async()=>{if(!verified.checked){status.textContent="확인 항목을 점검해 주세요.";return;}download.disabled=true;try{
const r=await fetch("/api/admin/shop/admin-export-balgs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:o.id,confirmed:true})});
if(!r.ok)throw Error("export");const url=URL.createObjectURL(await r.blob());const link=document.createElement("a");link.href=url;link.download="BALGS_"+o.id+".xlsx";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);await refresh(true);
}catch{await refresh(true);status.textContent="발급 결과 불확실. 다시 조회해 발급 기록과 다운로드를 확인하고, 중복 발급·업로드하지 마세요.";}};panel.append(verifyLabel,download);
}else if(o.exported_at){panel.append(txt("p","발급: "+new Date(o.exported_at).toLocaleString("ko-KR")+" · 이 파일은 한 번만 업로드하세요. 결과가 불명확하면 비에이로지스에서 실제 등록 여부를 대사하고 재업로드하지 마세요."));}
panel.append(txt("p","비에이로지스 주문 → 주문관리 → 엑셀 → 주문정보 일괄등록(파일 선택). 실제 등록된 물류사 주문번호를 확인한 후 아래에 기록하세요."));
const ref=document.createElement("input");ref.placeholder="비에이로지스 등록 주문번호";ref.maxLength=100;ref.setAttribute("aria-label","비에이로지스 등록 주문번호");
const check=document.createElement("input");check.type="checkbox";const label=txt("label"," 실제 주문 등록 및 중복/취소 여부 확인");label.prepend(check);
const ack=txt("button","물류사 등록 확인");ack.onclick=async()=>{if(!check.checked||!ref.value.trim()){status.textContent="실제 등록 여부와 물류사 주문번호를 확인해 주세요.";return;}ack.disabled=true;try{const r=await call("admin-confirm-logistics",{id:o.id,external_ref:ref.value.trim(),confirmed:true});if(!r.ok)throw Error("ack");await refresh(true);}catch{status.textContent="등록 확인 실패. 다시 조회해 주세요.";ack.disabled=false;}};
panel.append(ref,label,ack);a.append(panel);
}else if(o.fulfillment_state==="manual_confirmed"){a.append(txt("p","비에이로지스 등록 확인 · "+o.provider_sku+" · "+o.external_ref));}
else if(!o.id.startsWith("BT")&&["paid","preparing","shipped"].includes(o.status)){a.append(txt("p","물류 기록 미확인 · 관리자 대사 필요"));}
if(["paid","preparing"].includes(o.status)&&o.fulfillment_state==="manual_confirmed"){const controls=txt("div","");controls.className="bc-admin-controls";const track=document.createElement("input");track.placeholder="택배사 / 운송장 번호";track.maxLength=100;track.setAttribute("aria-label","택배사와 운송장 번호");const update=async(next)=>{try{const result=await call("admin-update",{id:o.id,status:next,tracking:track.value});if(!result.ok)throw Error("update");await refresh(true);}catch{status.textContent="상태 변경 실패. 주문을 다시 확인해 주세요.";}};if(o.status==="paid"){const prep=txt("button","배송 준비");prep.onclick=()=>update("preparing");controls.append(prep);}const ship=txt("button","발송 등록");ship.onclick=()=>{if(track.value.trim())update("shipped");else status.textContent="운송장 정보를 입력해 주세요.";};controls.append(track,ship);a.append(controls);}box.append(a);}
}
async function refresh(force=false){if(busy||$("#dashboard").hidden)return;busy=true;$("#shop-refresh").disabled=true;try{const d=await call("admin-list",{});const readiness=$("#shop-readiness");readiness.textContent=d.liveEnabled?"● 공식몰 카드결제 운영 중":d.testEnabled?"관리자 검증 모드 · 일반 결제 중지":"공식몰 결제 중지";readiness.dataset.live=String(d.liveEnabled);$("#shop-test-link").hidden=!d.testEnabled;const snapshot=JSON.stringify([d.orders,d.counts]);cached=d;if(force||snapshot!==last){last=snapshot;draw();}else{status.textContent=status.textContent.replace(/ · [^·]+$/," · "+new Date().toLocaleTimeString("ko-KR",{timeZone:"Asia/Seoul"}));}}catch{status.textContent="인증 또는 주문 조회 실패. 새로고침 후 다시 확인해 주세요.";cached=null;last="";box.replaceChildren();}finally{busy=false;$("#shop-refresh").disabled=false;}}

$("#shop-email-test").onclick=async()=>{const b=$("#shop-email-test");b.disabled=true;try{await call("admin-test-email",{confirmed:true});$("#shop-tools-status").textContent="테스트 메일 발송 API 접수 완료 · 네이버 받은편지함에서 실제 수신을 확인하세요.";}catch{$("#shop-tools-status").textContent="메일 발송 결과 불확실 · 받은편지함 확인 후 필요 시 다시 시도하세요.";}finally{b.disabled=false;}};
$("#shop-refresh").onclick=()=>refresh(true);document.addEventListener("bc-admin-ready",()=>refresh(true));document.addEventListener("bc-admin-logout",()=>{last="";cached=null;box.replaceChildren();$("#order-search").value="";$("#order-kind").value="real";$("#order-filter").value="all";selectView("shop");});setInterval(()=>{if(!$("#shop-panel").contains(document.activeElement)&&!box.querySelector("details[open]"))refresh();},30000);})();
