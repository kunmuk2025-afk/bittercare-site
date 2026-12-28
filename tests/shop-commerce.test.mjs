import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {commerceRequest,renderShop} from "../lib/shop-commerce.js";
import {PRICES,price} from "../lib/shop-api.js";
const host="https://bittercare.com",env={SHOP_DB:{prepare(){throw new Error("Catalog must not access orders");}},SHOP_ENABLED:"true",SHOP_PG_APPROVED:"true",SHOP_LIVE_VERIFIED:"true",SHOP_ORIGIN:host,NICEPAY_MID:"SRTEST0001",NICEPAY_MERCHANT_KEY:"mock-secret-not-production-1234567890",ACCESS_AUD:"mock-aud",ADMIN_PATH:"/mock-private-path",EMAIL_API_TOKEN:"mock-email-token",EMAIL_ACCOUNT_ID:"1234567890abcdef1234567890abcdef",EMAIL_FROM:"notifications@bittercare.com",SHOP_POLICY:"MOCK ONLY ".repeat(12),SHOP_POLICY_REVIEWED:"true"};
const req=(path,method="GET")=>new Request(host+path,{method});
const r=await commerceRequest(req("/shop/catalog.json"),env),cat=await r.json();
assert.equal(cat.checkout_enabled,true);
assert.deepEqual(cat.products.map(p=>[p.size_m,p.price,p.unit_price_per_meter]),[[5,21800,4360],[10,29800,2980]]);
assert(!JSON.stringify(cat).includes(env.NICEPAY_MERCHANT_KEY));assert(!JSON.stringify(cat).includes(env.ADMIN_PATH));
assert.equal(cat.products[0].inventory_status,"not_realtime_verified");assert.equal(cat.shipping.standard_fee,0);
assert.equal(r.headers.get("Cache-Control"),"no-store");
const disabled=await (await commerceRequest(req("/shop/catalog.json"),{...env,SHOP_ENABLED:"false"})).json();
assert.equal(disabled.checkout_enabled,false);
for(const size of ["5","10"])for(const qty of [1,2,3,4,5]){
 const q=await (await commerceRequest(req("/shop/quote.json?size="+size+"&qty="+qty+"&region=standard"),env)).json();
 assert.equal(q.total,price(size,qty,0));assert(q.checkout_url.endsWith("size="+size+"&qty="+qty));assert(q.quote_only);
}
for(const region of ["remote","unknown"]){const q=await (await commerceRequest(req("/shop/quote.json?size=5&region="+region),env)).json();assert.equal(q.total,null);assert.equal(q.shipping_confirmation_required,true);}
for(const query of ["size=5&qty=6","size=toString","size=5&qty=0","size=5&qty=1.5","size=5&qty=1&qty=2","size=5&address=x","size=5&amount=1","size=5&region=planet"])assert.equal((await commerceRequest(req("/shop/quote.json?"+query),env)).status,400);
assert.equal((await commerceRequest(req("/shop/catalog.json","POST"),env)).status,405);
assert.equal(await (await commerceRequest(req("/shop/catalog.json","HEAD"),env)).text(),"");
const source=readFileSync(new URL("../shop.html",import.meta.url),"utf8");
const resp=()=>new Response(source,{headers:{"Content-Type":"text/html; charset=utf-8"}});
const page=await (await renderShop(req("/shop?size=10&qty=3"),env,resp())).text();
assert(page.includes('name="sku" value="10" checked'));assert(page.includes('<option selected>3</option>'));
assert(page.includes('id="subtotal">92,400원'));assert(page.includes('id="extra-discount">−3,000원'));assert(page.includes('id="total" aria-live="polite">89,400원'));
const markup=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
assert.equal(markup["@type"],"ProductGroup");assert.deepEqual(markup.hasVariant.map(p=>p.offers.price),Object.values(PRICES));assert(!("availability" in markup.hasVariant[0].offers));
const stopped=await (await renderShop(req("/shop"),{...env,SHOP_ENABLED:"false"},resp())).text();assert(!JSON.parse(stopped.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]).hasVariant[0].offers);
const order=await renderShop(req("/shop?order=invalid"),env,resp());assert.match(order.headers.get("X-Robots-Tag"),/noindex/);assert(!(await order.text()).includes('type="application/ld+json"'));
assert(source.includes('공식몰 추가 할인 적용 시 21,800원'));assert(source.includes('공식몰 추가 할인 적용 시 29,800원'));
console.log("PASS: public catalog, exact server quote, price/quantity deep links, remote fee uncertainty, checkout gates, no secrets/no DB, schema and noindex order result.");
