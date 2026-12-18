const decode=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)));
let cache={};
export async function verifyAccess(request,env){
 try{
  const origin=new URL(request.url).origin;
  if(origin!==env.ADMIN_ORIGIN||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER||"")||!env.ACCESS_AUD||env.ADMIN_EMAIL!=="bittercare@naver.com")return false;
  const jwt=request.headers.get("Cf-Access-Jwt-Assertion");if(!jwt||jwt.length>12000)return false;
  const parts=jwt.split(".");if(parts.length!==3)return false;
  const h=parse(parts[0]),p=parse(parts[1]),now=Math.floor(Date.now()/1000);
  if(h.alg!=="RS256"||typeof h.kid!=="string"||p.iss!==env.ACCESS_ISSUER||!Array.isArray(p.aud)||!p.aud.includes(env.ACCESS_AUD)||p.email!==env.ADMIN_EMAIL||!Number.isFinite(p.exp)||p.exp<=now||!Number.isFinite(p.iat)||p.iat>now+60||(p.nbf!==undefined&&p.nbf>now))return false;
  if(cache.issuer!==env.ACCESS_ISSUER||cache.until<Date.now()||!cache.keys?.some(k=>k.kid===h.kid)){
   const res=await fetch(env.ACCESS_ISSUER+"/cdn-cgi/access/certs",{redirect:"error",signal:AbortSignal.timeout(5000)});if(!res.ok)return false;
   const data=await res.json();cache={issuer:env.ACCESS_ISSUER,keys:data.keys,until:Date.now()+300000};
  }
  const jwk=cache.keys?.find(k=>k.kid===h.kid&&k.kty==="RSA");if(!jwk)return false;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
 }catch{return false;}
}
