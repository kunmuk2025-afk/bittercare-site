const decode=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)));
let cache={};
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
  if(cache.issuer!==issuer||cache.until<Date.now()||!cache.keys?.some(k=>k.kid===h.kid)){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),7500);
   let res,data;
   try{res=await fetch(issuer+"/cdn-cgi/access/certs",{redirect:"error",signal:controller.signal});if(!res.ok)return rejected(stage);data=await res.json();}
   finally{clearTimeout(timer)}
   if(!Array.isArray(data.keys))return rejected(stage);
   cache={issuer,keys:data.keys,until:Date.now()+300000};
  }
  stage="A05";
  const jwk=cache.keys?.find(k=>k.kid===h.kid&&k.kty==="RSA");if(!jwk)return rejected(stage);
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]))?{ok:true}:rejected(stage);
 }catch{return rejected(stage);}
}
export async function verifyAccess(request,env){return (await checkAccess(request,env)).ok;}
