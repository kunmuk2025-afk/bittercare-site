(()=>{"use strict";
const $=s=>document.querySelector(s), form=$("#checkout"), delivery=$("#delivery"), btn=$("#pay"), stat=$("#shop-status"), error=$("#pay-error"), pg=$("#pg-form");
const prices={"5":21800,"10":29800},officialDiscountPerUnit=1000;let config={enabled:false,shipping:0},busy=false;
const won=n=>n.toLocaleString("ko-KR")+"원";
const selected=()=>new FormData(form).get("sku")||"5";
function render(){const qty=Number($("#qty").value),sub=prices[selected()]*qty,discount=officialDiscountPerUnit*qty;const discountEl=$("#extra-discount");$("#subtotal").textContent=won(discountEl?sub+discount:sub);if(discountEl)discountEl.textContent="−"+won(discount);$("#shipping").textContent=config.shipping===0?"0원":won(config.shipping);$("#total").textContent=won(sub+(config.shipping||0));}
const params=new URLSearchParams(location.search),test=params.get("test")==="1";if(["5","10"].includes(params.get("size")))form.querySelector('input[name="sku"][value="'+params.get("size")+'"]').checked=true;
if(/^[1-5]$/.test(params.get("qty")||""))$("#qty").value=params.get("qty");
if(test){
 document.querySelector(".bc-guest-note").hidden=true;
 const details=document.querySelector("#product-details");if(details)details.hidden=true;
 document.querySelector("main h1").textContent="관리자 카드결제 검증";
 document.querySelector(".bc-lead").textContent="관리자 전용 실제 카드 승인·취소 검증입니다. 상품은 발송하지 않습니다. 일반 고객은 이용할 수 없습니다.";
 form.querySelector('input[value="5"]').checked=true;form.querySelector('input[value="10"]').disabled=true;$("#qty").value="1";$("#qty").disabled=true;
 delivery.querySelector("legend").textContent="관리자 검증 결제";
 delivery.querySelector(".bc-note").textContent="관리자 본인 연락처는 NICEPAY 결제 인증에만 사용하며 주문 DB에는 저장하지 않습니다. 배송은 발생하지 않습니다.";
 delivery.querySelector(".bc-delivery-note").hidden=true;
 $("#address-picker").hidden=true;
 for(const input of delivery.querySelectorAll("input"))if(input.name!=="tel"&&input.name!=="agree"){input.disabled=true;const label=input.closest("label");if(label)label.hidden=true;}
 const agree=delivery.querySelector('input[name="agree"]');agree.parentNode.lastChild.textContent=" 실제 카드로 21,800원을 결제하고 NICEPAY에서 취소·환불을 확인합니다. 상품은 발송하지 않습니다.";
}

const addressInput=$("#delivery-address"),zipInput=$("#delivery-zip"),addressButton=$("#address-search"),addressDialog=$("#address-dialog"),addressFrame=$("#address-frame"),addressFeedback=$("#address-feedback"),manualZip=$("#manual-zip-field");
const detailInput=form.querySelector('input[name="detail"]');
function addressMessage(message){addressFeedback.textContent=message;addressFeedback.hidden=!message;}
function manualAddress(){
 if(addressDialog.open)addressDialog.close();
 addressInput.readOnly=false;addressInput.placeholder="기본 주소 직접 입력";
 zipInput.type="text";zipInput.required=true;manualZip.hidden=false;
 addressMessage("직접 입력하는 경우 기본 주소와 5자리 우편번호를 입력해 주세요.");
 addressInput.focus();
}
function searchAddress(){
 if(test||!config.enabled||addressDialog.open)return;
 if(typeof addressDialog.showModal!=="function"){manualAddress();return;}
 addressDialog.showModal();
 addressFrame.src="https://www.bittercare.com/address-search?v=20261226-isolated";
}
addressButton.addEventListener("click",searchAddress);
addressInput.addEventListener("click",()=>{if(addressInput.readOnly)searchAddress();});
addressInput.addEventListener("keydown",e=>{if(addressInput.readOnly&&(e.key==="Enter"||e.key===" ")){e.preventDefault();searchAddress();}});
$("#address-close").addEventListener("click",()=>addressDialog.close());
$("#address-manual").addEventListener("click",manualAddress);
$("#address-direct").addEventListener("click",manualAddress);
addressDialog.addEventListener("close",()=>{addressFrame.removeAttribute("src");});
window.addEventListener("message",e=>{
 if(!addressDialog.open||e.source!==addressFrame.contentWindow||e.origin!=="https://www.bittercare.com")return;
 const d=e.data;if(!d||d.type!=="bc-address-selected"||typeof d.zip!=="string"||!/^\d{5}$/.test(d.zip)||typeof d.address!=="string")return;
 const value=d.address.trim();
 if(value.length<5||value.length>180||/[\u0000-\u001f\u007f]/.test(value))return;
 if(addressInput.value!==value&&detailInput.value)detailInput.value="";
 addressInput.value=value;addressInput.readOnly=true;addressInput.placeholder="도로명주소를 검색해 주세요";
 zipInput.value=d.zip;zipInput.type="hidden";zipInput.required=false;manualZip.hidden=true;
 addressMessage("");addressDialog.close();detailInput.focus();
});
function validAddress(){return /^\d{5}$/.test(zipInput.value)&&addressInput.value.trim().length>=5&&addressInput.value.trim().length<=180;}

form.addEventListener("change",render);render();
async function readJSON(r){if(!r.ok)throw new Error("서비스를 이용할 수 없습니다. 잠시 후 다시 시도해 주세요.");return r.json();}
async function init(){try{const c=await readJSON(await fetch(test?"/api/admin/shop/admin-test-config":"/api/shop/config",test?{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",cache:"no-store"}:{cache:"no-store"}));if(c.prices?.["5"]!==prices["5"]||c.prices?.["10"]!==prices["10"]||c.shipping!==0)throw Error("price mismatch");config=c;render();if(c.enabled){stat.textContent=test?"검증 전용 · 실제 결제 / 배송 없음":"신용·체크카드 · 간편결제 | NICEPAY 결제창에서 수단을 선택해 주세요.";delivery.hidden=false;delivery.disabled=false;$("#seller").hidden=test;btn.disabled=false;btn.textContent=test?"검증 결제 21,800원":"카드·간편결제 하기";}else stat.textContent="현재 결제를 이용할 수 없습니다. 페이지를 새로고침한 후 다시 시도해 주세요."; }catch{stat.textContent="현재 결제를 이용할 수 없습니다. 페이지를 새로고침한 후 다시 시도해 주세요.";}}
let sdkPromise;
function loadSDK(){if(typeof window.goPay==="function")return Promise.resolve();return sdkPromise||(sdkPromise=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://web.nicepay.co.kr/v3/webstd/js/nicepay-3.0.js";s.onload=()=>typeof window.goPay==="function"?resolve():reject(Error("PG SDK"));s.onerror=()=>reject(Error("PG SDK"));document.head.append(s);}));}
window.nicepaySubmit=()=>HTMLFormElement.prototype.submit.call(pg);
window.nicepayClose=()=>{busy=false;btn.disabled=!config.enabled;error.textContent="결제창을 닫았습니다. 실제 승인 여부는 결제 결과에서 확인해 주세요.";};
form.addEventListener("submit",async e=>{e.preventDefault();if(!config.enabled||busy)return;if(!test&&!validAddress()){addressMessage("배송 주소를 검색해 선택해 주세요.");if(addressInput.readOnly)searchAddress();else addressInput.focus();return;}busy=true;btn.disabled=true;error.textContent="";try{const mobile=/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);if(!mobile)await loadSDK();const payload=Object.fromEntries(new FormData(form));payload.qty=test?1:Number(payload.qty);payload.expectedAmount=prices[payload.sku]*payload.qty+(config.shipping||0);if(test)payload.testConfirmed=payload.agree==="yes";const response=await fetch(test?"/api/admin/shop/admin-test-create":"/api/shop/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});if(response.status===409){busy=false;config.enabled=false;btn.disabled=true;error.textContent="판매 가격 또는 결제 조건이 변경되었습니다. 페이지를 새로고침하고 금액을 다시 확인해 주세요.";return;}const r=await readJSON(response);if(Number(r.fields?.Amt)!==payload.expectedAmount)throw Error("signed amount mismatch");pg.replaceChildren();for(const [name,value] of Object.entries(r.fields)){const input=document.createElement("input");input.type="hidden";input.name=name;input.value=String(value);pg.append(input);}if(mobile){pg.action='https://web.nicepay.co.kr/v3/v3Payment.jsp';pg.acceptCharset='euc-kr';HTMLFormElement.prototype.submit.call(pg);}else{pg.action='/api/shop/return';pg.acceptCharset='UTF-8';window.goPay(pg);}}catch{busy=false;btn.disabled=false;error.textContent="결제창을 열지 못했습니다. 결제 완료 여부를 확인 후 다시 시도해 주세요.";sdkPromise=undefined;}});
async function result(){const id=params.get("order");if(!id)return;const panel=$("#result");panel.hidden=false;panel.textContent="주문 결과 확인 중입니다.";try{const r=await readJSON(await fetch("/api/shop/status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({order:id})}));const states={paid:"결제가 완료되었습니다.",preparing:"상품을 준비 중입니다.",shipped:"상품을 발송했습니다.",cancelled:"결제가 취소되었습니다.",failed:"결제가 완료되지 않았습니다.",pending:"결제 승인이 확인되지 않았습니다.",review:"결제 확인 중입니다. 중복 결제하지 마시고 문의해 주세요.",approving:"결제 확인 중입니다. 중복 결제하지 마세요."};const h=document.createElement("h2");h.textContent=(r.test?"[검증 · 배송 없음] ":"")+(states[r.status]||"주문 상태 확인 중");const p=document.createElement("p");p.textContent="주문번호: "+id;const summary=document.createElement("p");summary.textContent="비터케어 "+r.sku+"M × "+r.qty+"개 · 결제 금액 "+won(r.amount)+" · 기본 배송비 무료 (제주·도서산간 별도)";const help=document.createElement("p");help.textContent="주문번호를 보관해 주세요. 주문 및 결제 확인서가 필요하면 bittercare@naver.com으로 주문번호와 함께 문의해 주세요.";panel.replaceChildren(h,p,summary,help);if(r.tracking){const t=document.createElement("p");t.textContent="배송정보: "+r.tracking;panel.append(t);}}catch{panel.textContent="주문 확인이 지연됩니다. 주문번호 "+id+"로 고객 문의를 이용해 주세요.";}}
init();result();
})();
