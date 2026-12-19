const decode=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)));
let cache={};
// Emergency outage fallback: issuer's PUBLIC verification keys fetched directly
// from its official /cdn-cgi/access/certs endpoint on 2026-12-19.
// Never accept an unlisted key ID or keep this fallback after its deadline.
// The normal path always attempts the live JWKS first, so rotation is automatic
// whenever the endpoint is reachable. This snapshot is not a credential.
const emergencyIssuer="https://shy-bar-59bf.cloudflareaccess.com";
const emergencyUntil=Date.parse("2026-12-26T00:00:00Z");
const emergencyKeys=[
 {kid:"1db89d1178633f86681e446b8ed3bc3fe122c72bcd4a2277826d1800a93a0bb2",kty:"RSA",alg:"RS256",use:"sig",e:"AQAB",n:"yGt9IErcC-ILp76hy_tk4UHnyF9Ts_v9tyOukzNTMmCYHuBQnM6RMeh1fptvYJNLYnAY65N7LT72N9g_fRjRdUXWk_L3-E-hL6G7vEcLO-NYm-ddND4DaF7DdEIHIu9fx7lBVc7o92ymD5qgASbOMLCEIb4lEaExtjfrf3I7R6wfCcc7myB-0Rf8HE4grJXI-XNYeLPHq--E6l7aj83UCRU0bxzsQjuV_sqhmA65lQlFql8JFiTcJhMCXQx6STxj6aNhrCKbfcwo6VbCyS19QtdJgo8iN1hEFwI3nN4GFXG5pYogxombbVJjBHIqzu_Hw0Eqck9-ihqeBTtRhQYzyw"},
 {kid:"2cf41c38dbcb6d6b3718b083ef9f5dffec959b73b7893c9bdab05c8d6cdaded6",kty:"RSA",alg:"RS256",use:"sig",e:"AQAB",n:"oIixK-W0LI2qRzC8-Bp4jJZuRRV57QNqU50aUqFgVpmt3KsOlJPkqYHgBgKAeMXTnCoFXbOVs-9O8lyZrxcSC5MS7XHw_Cd8yWRYB7Pk1vNH2LJ3c704S1BoXjhX9ZbGsLp666Ct7pWZRDVPoPdjLDEOUn_LAVd3aRcmfnDB6WFfb_uCEW--u4A1vNHWsPowXylh43tsvCKldAJYAdeuXBa2HUw60fXJ4AoqqqXpJbdtT2ixp2txdhfsIyWEA-0KXWhW6Q49-o_gFXoWGq4EjskPj45KoeNjKwebixYDnIGvvM2tWLwraNUy-4JM3BOXLmzcWiSjkaaMmPbEGI8Mzw"}
];
// Never report identities, tokens, keys, or configuration values.
const rejected=code=>({ok:false,code});
export async function checkAccess(request,env){
 let stage="A01";
 try{
  const origin=new URL(request.url).origin;
  const issuer=(env.ACCESS_ISSUER||"").trim().replace(/\/$/,"");
  const audience=(env.ACCESS_AUD||"").trim();
  if(origin!==env.ADMIN_ORIGIN||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!audience||env.ADMIN_EMAIL!=="bittercare@naver.com")return rejected("A01");
  // The assertion header is preferred. A browser's application cookie is a
  // fallback only if the header is absent; both require full verification.
  const header=request.headers.get("Cf-Access-Jwt-Assertion");
  const cookies=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).filter(x=>x.startsWith("CF_Authorization="));
  const jwt=header||(cookies.length===1?cookies[0].slice("CF_Authorization=".length):"");
  if(!jwt||jwt.length>12000)return rejected("A02");
  stage="A03";
  const parts=jwt.split(".");if(parts.length!==3)return rejected(stage);
  const h=parse(parts[0]),p=parse(parts[1]),now=Math.floor(Date.now()/1000);
  if(h.alg!=="RS256"||typeof h.kid!=="string"||p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.includes(audience)||p.email!==env.ADMIN_EMAIL||!Number.isFinite(p.exp)||p.exp<=now||!Number.isFinite(p.iat)||p.iat>now+60||(p.nbf!==undefined&&(!Number.isFinite(p.nbf)||p.nbf>now+60)))return rejected(stage);
  stage="A04";
  let keys;
  if(cache.issuer===issuer&&cache.until>Date.now()&&cache.keys?.some(k=>k.kid===h.kid))keys=cache.keys;
  else {
   try{
    // Endpoint is fixed by trusted server configuration, never by JWT claims.
    const endpoint=issuer+"/cdn-cgi/access/certs";
    const res=await fetch(endpoint);
    if(res.ok&&(!res.url||res.url===endpoint)){
     const data=await res.json();
     if(Array.isArray(data.keys)){keys=data.keys;cache={issuer,keys,until:Date.now()+300000};}
    }else console.warn("BitterCare JWKS unavailable",res.status);
   }catch(err){console.warn("BitterCare JWKS fetch failed",err?.name||"Error");}
   if(!keys&&issuer===emergencyIssuer&&Date.now()<emergencyUntil){
    keys=emergencyKeys;
    console.warn("BitterCare JWKS emergency snapshot in use; refresh required before 2026-12-26");
   }
   if(!keys)return rejected(stage);
  }
  stage="A05";
  const jwk=keys.find(k=>k.kid===h.kid&&k.kty==="RSA");if(!jwk)return rejected(stage);
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]))?{ok:true}:rejected(stage);
 }catch{return rejected(stage);}
}
export async function verifyAccess(request,env){return (await checkAccess(request,env)).ok;}
