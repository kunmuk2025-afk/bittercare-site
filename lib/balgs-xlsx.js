// BALGS oder_sample.xlsx, Sheet1, exact A:J header order. No customer/card secrets in source.
// Minimal, uncompressed OOXML workbook, compatible with Worker runtimes.
export const BALGS_HEADERS=Object.freeze(["받는분","받는분 연락처1","받는분 연락처2","우편번호","주소","배송요청 사항","sku","상품명","수량","판매가"]);
const enc=new TextEncoder();
const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG="http://schemas.openxmlformats.org/package/2006/relationships";
const escape=value=>String(value??"").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const CRC_TABLE=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=c&1?(c>>>1)^0xedb88320:c>>>1;return c>>>0;});
function crc(bytes){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^CRC_TABLE[(c^b)&255];return (c^0xffffffff)>>>0;}
function header(size,fields){const a=new Uint8Array(size),v=new DataView(a.buffer);for(const [o,n,x] of fields)n===2?v.setUint16(o,x,true):v.setUint32(o,x,true);return a;}
function zip(files){let offset=0,centralSize=0;const parts=[],central=[];for(const [name,data] of Object.entries(files)){const fn=enc.encode(name),b=enc.encode(data),c=crc(b);
 const local=header(30,[[0,4,0x04034b50],[4,2,20],[12,2,33],[14,4,c],[18,4,b.length],[22,4,b.length],[26,2,fn.length]]);
 const dir=header(46,[[0,4,0x02014b50],[4,2,20],[6,2,20],[14,2,33],[16,4,c],[20,4,b.length],[24,4,b.length],[28,2,fn.length],[42,4,offset]]);
 parts.push(local,fn,b);central.push(dir,fn);offset+=local.length+fn.length+b.length;centralSize+=dir.length+fn.length;}
 const n=Object.keys(files).length,end=header(22,[[0,4,0x06054b50],[8,2,n],[10,2,n],[12,4,centralSize],[16,4,offset]]);
 const out=new Uint8Array(offset+centralSize+end.length);let p=0;for(const b of [...parts,...central,end]){out.set(b,p);p+=b.length;}return out;
}
export function balgsWorkbook(order,sku){
 const qty=order.qty,total=order.amount;
 if(!Number.isInteger(qty)||qty<1||qty>5||!Number.isSafeInteger(total)||total!==qty*order.unit_price||order.shipping!==0||!["BC5M01","BC10M01"].includes(sku)||!order.name||!/^01\d{8,9}$/.test(order.tel)||!/^\d{5}$/.test(order.zip)||!order.address)throw Error("invalid fulfillment");
 // BALGS confirmed 판매가 = order total (free shipping); optional fields absent in checkout remain empty.
 const rows=[BALGS_HEADERS,[order.name,order.tel,"",order.zip,[order.address,order.detail].filter(Boolean).join(" "),"",sku,"비터케어 강아지 물어뜯기 방지 쓴맛 스티커 "+order.sku+"M",qty,total]];
 const strings=[],indices=new Map();let count=0;
 const strIndex=x=>{count++;const s=String(x);if(!indices.has(s)){indices.set(s,strings.length);strings.push(s);}return indices.get(s);};
 const rowsXml=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((x,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof x==="number"?'<c r="'+ref+'"><v>'+x+'</v></c>':'<c r="'+ref+'" t="s"><v>'+strIndex(x)+'</v></c>';}).join("")+'</row>').join("");
 const files={
  "[Content_Types].xml":XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
  "_rels/.rels":XML+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  "xl/workbook.xml":XML+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
  "xl/_rels/workbook.xml.rels":XML+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+REL+'/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
  "xl/worksheets/sheet1.xml":XML+'<worksheet xmlns="'+NS+'"><dimension ref="A1:J2"/><sheetData>'+rowsXml+'</sheetData></worksheet>',
  "xl/sharedStrings.xml":XML+'<sst xmlns="'+NS+'" count="'+count+'" uniqueCount="'+strings.length+'">'+strings.map(s=>'<si><t xml:space="preserve">'+escape(s)+'</t></si>').join("")+'</sst>'
 };return zip(files);
}
