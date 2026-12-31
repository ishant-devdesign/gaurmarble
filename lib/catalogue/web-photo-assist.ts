// Shared limits and untrusted provider response parsing. No credentials or remote calls here.
export const WEB_PHOTO_EDGE=768;
export const WEB_PHOTO_BYTES=320*1024;
export const WEB_RESPONSE_BYTES=512*1024;
export type WebPhotoReferences={entities:string[];pages:{url:string;title:string}[];similar:string[]};
const plain=(v:unknown,max=180)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max):"";
function referenceUrl(v:unknown):string|null{
 if(typeof v!=="string"||v.length>2000)return null;
 try{const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||u.port||!u.hostname.includes(".")||/^\d|\[|\]/.test(u.hostname)||/\.(?:local|localhost|internal|lan|test)$/.test(u.hostname))return null;return u.href}catch{return null}
}
const list=(v:unknown)=>Array.isArray(v)?v.slice(0,20):[];
export function parseWebReferences(raw:unknown):WebPhotoReferences{
 if(!raw||typeof raw!=="object")throw Error("Invalid response.");
 const responses=(raw as {responses?:unknown}).responses;if(!Array.isArray(responses)||responses.length!==1||!responses[0]||typeof responses[0]!=="object"||responses[0].error)throw Error("Invalid response.");
 const annotation=responses[0].webDetection;if(!annotation||typeof annotation!=="object")return {entities:[],pages:[],similar:[]};
 const entities=[...new Set([...list(annotation.bestGuessLabels).map(x=>plain(x?.label)),...list(annotation.webEntities).map(x=>plain(x?.description))].filter(Boolean))].slice(0,8);
 const pages:{url:string;title:string}[]=[],seen=new Set<string>();for(const item of list(annotation.pagesWithMatchingImages)){const url=referenceUrl(item?.url);if(url&&!seen.has(url)){seen.add(url);pages.push({url,title:plain(item?.pageTitle)||new URL(url).hostname});if(pages.length===6)break}}
 const similar=[...new Set(list(annotation.visuallySimilarImages).map(x=>referenceUrl(x?.url)).filter((x):x is string=>Boolean(x)))].slice(0,6);
 return {entities,pages,similar};
}
export async function readBounded(body:ReadableStream<Uint8Array>|null,max:number):Promise<Uint8Array>{
 if(!body)throw Error("Missing body.");const reader=body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();throw Error("Body too large.")}chunks.push(value)}}finally{reader.releaseLock()}
 const out=new Uint8Array(total);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.byteLength}return out;
}
/** Accept only a bounded canvas-style JPEG without APP metadata beyond thumbnail-free JFIF.
 * Scans marker segments and entropy scans, rejects trailing bytes and embedded metadata.
 */
export function validateWebJpeg(b:Uint8Array):boolean{
 if(b.length<32||b.length>WEB_PHOTO_BYTES||b[0]!==255||b[1]!==216)return false;
 let i=2,frame=false,scan=false,entropy=false;
 while(i<b.length){
  if(entropy){while(i<b.length&&b[i]!==255)i++;if(i>=b.length)return false;}
  if(b[i++]!==255)return false;while(i<b.length&&b[i]===255)i++;const marker=b[i++];if(marker===undefined)return false;
  if(entropy&&(marker===0||(marker>=208&&marker<=215)))continue;
  entropy=false;
  if(marker===217)return frame&&scan&&i===b.length;
  if(marker===216||marker===0||marker===1||marker>=208&&marker<=215||i+2>b.length)return false;
  const len=(b[i]<<8)|b[i+1],start=i+2,end=i+len;if(len<2||end>b.length)return false;
  if(marker>=224&&marker<=239){
   if(marker!==224||len!==16||String.fromCharCode(...b.slice(start,start+5))!=="JFIF\0"||b[end-2]!==0||b[end-1]!==0)return false;
  }else if(marker===254)return false;
  else if(marker===192||marker===194){if(frame||len<8||b[start]!==8)return false;const h=(b[start+1]<<8)|b[start+2],w=(b[start+3]<<8)|b[start+4];if(!w||!h||w>WEB_PHOTO_EDGE||h>WEB_PHOTO_EDGE)return false;frame=true}
  else if(marker===218){if(!frame)return false;scan=true;entropy=true;}
  else if(![196,219,221].includes(marker))return false;
  i=end;
 }
 return false;
}
/** Canvas encoders can attach a colour profile. Strip every APP/COM segment before the first scan;
 * the strict validator below also rejects metadata embedded later or appended to the file. */
export function stripCanvasJpegMetadata(b:Uint8Array):Uint8Array{
 if(b.length<4||b[0]!==255||b[1]!==216)throw Error("Invalid JPEG.");
 const parts=[b.slice(0,2)];let i=2;
 while(i<b.length){const start=i;if(b[i++]!==255)throw Error("Invalid JPEG.");while(i<b.length&&b[i]===255)i++;const marker=b[i++];if(marker===218){parts.push(b.slice(start));const result=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length}if(!validateWebJpeg(result))throw Error("JPEG could not be prepared safely.");return result}
  if(i+2>b.length)throw Error("Invalid JPEG.");const len=(b[i]<<8)|b[i+1],end=i+len;if(len<2||end>b.length)throw Error("Invalid JPEG.");if(!((marker>=224&&marker<=239)||marker===254))parts.push(b.slice(start,end));i=end;
 }
 throw Error("Invalid JPEG.");
}
