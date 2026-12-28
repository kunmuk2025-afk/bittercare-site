// Public discovery and quote surface. Read-only: no personal data or PG secrets,
// no order creation, no stock reservation, and no substitute for NICEPAY authorization.
import { PRICES, price, enabled, BALGS_SKUS } from "./shop-api.js";
const BASE="https://bittercare.com";
const IMAGE=BASE+"/assets/img/product-photo-v20.webp";
const POLICY=BASE+"/api/shop/policy";
const SUPPORT="bittercare@naver.com";
const BRAND="BitterCare";
const sizes=["5","10"];
const validQty=x=>typeof x==="string"&&/^[1-5]$/.test(x);
const validSize=x=>sizes.includes(x);
const checkout=(size,qty=1)=>BASE+"/shop?size="+size+"&qty="+qty;
const productName=size=>"비터케어 강아지 물어뜯기 관리 쓴맛 스티커 "+size+"M (폭 25mm)";
const description="가구 모서리·문틀·테이블 다리 등 반복 접촉 부위에 필요한 길이만큼 잘라 붙이는 투명 쓴맛 행동 관리 보조 스티커. 직접 맛보이지 말고 보호자가 반응을 살피며 대체 씹기와 함께 사용하세요. 강아지마다 반응이 다릅니다.";
const shipping={
 country:"KR", standard_fee:0, currency:"KRW",
 remote_surcharge:"additional_fee_requires_confirmation",
 note:"기본 배송비 무료. 제주·도서산간은 추가 배송비가 발생하므로 결제 전 고객센터 확인 필요.",
 dispatch_business_days:{min:1,max:3}, carrier:"한진택배"
};
const returns={days:7,change_of_mind_fee:6000,exchange_fee:6000,currency:"KRW",defect_or_wrong_item_fee_paid_by:"seller",policy_url:POLICY, note:"관계 법령 및 판매 조건 우선. 최초 무료배송 기준 단순 변심 왕복 반품비 6,000원."};
function item(size,open){
 return {id:BALGS_SKUS[size],size_m:Number(size),width_mm:25,name:productName(size),description,brand:BRAND,image_url:IMAGE,price:PRICES[size],currency:"KRW",unit_price_per_meter:PRICES[size]/Number(size),condition:"new", checkout_enabled:open,inventory_status:"not_realtime_verified",checkout_url:checkout(size),quantity:{min:1,max:5}};
}
function schema(open){
 const products=sizes.map(size=>{
 const p={"@type":"Product","@id":BASE+"/shop#product-"+size+"m",name:productName(size),description,sku:BALGS_SKUS[size],image:IMAGE,brand:{"@type":"Brand",name:BRAND},size:size+" m",additionalProperty:{"@type":"PropertyValue",name:"폭",value:25,unitText:"mm"},url:BASE+"/shop?size="+size};
 // Do not manufacture inventory counts/availability or nationwide zero shipping.
 if(open)p.offers={"@type":"Offer",url:BASE+"/shop?size="+size,price:PRICES[size],priceCurrency:"KRW",itemCondition:"https://schema.org/NewCondition",seller:{"@type":"Organization","@id":"https://www.bittercare.com/#organization",name:"주식회사 건묵",url:"https://www.bittercare.com/"},hasMerchantReturnPolicy:{"@type":"MerchantReturnPolicy",applicableCountry:"KR",returnPolicyCategory:"https://schema.org/MerchantReturnFiniteReturnWindow",merchantReturnDays:7,returnMethod:"https://schema.org/ReturnByMail",returnFees:"https://schema.org/ReturnShippingFees",returnShippingFeesAmount:{"@type":"MonetaryAmount",value:6000,currency:"KRW"},merchantReturnLink:POLICY}};
 return p;
 });
 return {"@context":"https://schema.org","@type":"ProductGroup","@id":BASE+"/shop#product-group",name:"비터케어 강아지 물어뜯기 관리 쓴맛 스티커",description,brand:{"@type":"Brand",name:BRAND},image:IMAGE,productGroupID:"BC-ORIGINAL-25MM",variesBy:"https://schema.org/size",hasVariant:products};
}
function publicResponse(request,value,status=200){
 return new Response(request.method==="HEAD"?null:JSON.stringify(value,null,2),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Access-Control-Allow-Origin":"*","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, follow"}});
}
export const commercePath=path=>path==="/shop/catalog.json"||path==="/shop/quote.json";
export async function commerceRequest(request,env){
 const u=new URL(request.url);
 if(!["GET","HEAD"].includes(request.method))return publicResponse(request,{error:"method_not_allowed"},405);
 const open=enabled(env,request);
 if(u.pathname==="/shop/catalog.json"){
  if(u.search)return publicResponse(request,{error:"unexpected_parameters"},400);
  return publicResponse(request,{version:1,merchant:{name:"주식회사 건묵",brand:BRAND,website:BASE,support_email:SUPPORT},currency:"KRW",checkout_enabled:open,guest_checkout:true,payment:{provider:"NICEPAY",flow:"merchant_browser_checkout",authorization_required:true,methods:["card","merchant_enabled_easy_pay"]},shipping,returns,products:sizes.map(s=>item(s,open)),quote_url:BASE+"/shop/quote.json?size=5&qty=1&region=standard",instructions_url:BASE+"/llms.txt"});
 }
 if([...u.searchParams.keys()].some(k=>!["size","qty","region"].includes(k))||["size","qty","region"].some(k=>u.searchParams.getAll(k).length>1))return publicResponse(request,{error:"unexpected_parameters"},400);
 const size=u.searchParams.get("size"),qty=u.searchParams.get("qty")??"1",region=u.searchParams.get("region")??"unknown";
 if(!validSize(size)||!validQty(qty)||!["standard","remote","unknown"].includes(region))return publicResponse(request,{error:"invalid_quote",size_allowed:sizes,qty_min:1,qty_max:5,region_allowed:["standard","remote","unknown"]},400);
 const n=Number(qty),amount=price(size,n,0);
 return publicResponse(request,{product:item(size,open),quantity:n,currency:"KRW",items_total:amount,standard_shipping_fee:0,total_with_standard_shipping:amount,region,shipping_confirmation_required:region!=="standard",total:region==="standard"?amount:null,checkout_enabled:open,checkout_url:checkout(size,n),quote_only:true,does_not_reserve_inventory:true,policy_url:POLICY,shipping_note:shipping.note});
}
// Server-render the selected option and quantity so crawlers and agents do not
// need JS merely to read the current selection. The payment still uses the existing form.
export async function renderShop(request,env,response){
 if(request.method!=="GET"||response.status!==200||!response.headers.get("Content-Type")?.includes("text/html"))return response;
 const u=new URL(request.url),special=u.searchParams.has("order")||u.searchParams.has("test");
 const h=new Headers(response.headers);h.set("Cache-Control","no-store");
 if(special){h.set("X-Robots-Tag","noindex, nofollow, noarchive");return new Response(response.body,{status:response.status,headers:h});}
 h.delete("Content-Length");h.delete("ETag");h.delete("Content-Encoding");
 const size=validSize(u.searchParams.get("size"))?u.searchParams.get("size"):"5";
 const qty=validQty(u.searchParams.get("qty"))?Number(u.searchParams.get("qty")):1;
 const won=n=>n.toLocaleString("ko-KR")+"원",amount=price(size,qty,0);
 let html=await response.text();
 html=html.replace("<!-- BC_PRODUCT_DATA -->",'<script type="application/ld+json">'+JSON.stringify(schema(enabled(env,request))).replace(/</g,"\\u003c")+"</script>");
 if(size==="10")html=html.replace('name="sku" value="5" checked','name="sku" value="5"').replace('name="sku" value="10"','name="sku" value="10" checked');
 html=html.replace('<option>'+qty+'</option>','<option selected>'+qty+'</option>');
 html=html.replace(/(<strong id="subtotal">)[^<]+/,(_,tag)=>tag+won(amount+1000*qty)).replace(/(<strong id="extra-discount">)[^<]+/,(_,tag)=>tag+"−"+won(1000*qty)).replace(/(<strong id="total" aria-live="polite">)[^<]+/,(_,tag)=>tag+won(amount));
 return new Response(html,{status:response.status,headers:h});
}
