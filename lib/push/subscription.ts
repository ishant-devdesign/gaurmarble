import {inquiryAlertTemplateValues} from "../whatsapp/inquiry-alert.ts";
import type {InquiryShare} from "../inquiry/whatsapp-share.ts";
export type PushRegistration = {endpoint:string;keys:{p256dh:string;auth:string}};
export function parsePushRegistration(value:unknown):PushRegistration|null {
 if(!value||typeof value!=="object")return null;
 const x=value as Partial<PushRegistration>;const k=x.keys;
 if(typeof x.endpoint!=="string"||x.endpoint.length>2048||!k||typeof k.p256dh!=="string"||typeof k.auth!=="string")return null;
 try {
  const u=new URL(x.endpoint);
  const allowed=u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname==="web.push.apple.com"||u.hostname.endsWith(".push.apple.com")||u.hostname.endsWith(".notify.windows.com");
  if(!allowed||u.protocol!=="https:"||u.port||u.username||u.password||u.hash||u.search||u.pathname.length<2)return null;
  if(!/^[A-Za-z0-9_-]{87}$/.test(k.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(k.auth))return null;
  const point=Buffer.from(k.p256dh,"base64url"); if(point.length!==65||point[0]!==4||Buffer.from(k.auth,"base64url").length!==16)return null;
  return {endpoint:u.href,keys:{p256dh:k.p256dh,auth:k.auth}};
 } catch {return null;}
}
// Private is deliberately the default. Reuse exactly the bounded WhatsApp
// template fields, putting sender and concern first for small notification UI.
export const MAX_PUSH_PREVIEW_BYTES=3000;
export function inquiryPushPayload(requestId:string,inquiry?:InquiryShare|null) {
 const generic={title:"Gaur Marble & Granite",body:"New website inquiry. Tap to open.",requestId};
 if(!inquiry)return JSON.stringify(generic);
 try{
  const [name,email,phone,stones,notes]=inquiryAlertTemplateValues(inquiry);
  const body=[`Name: ${name}`,`Project notes: ${notes}`,`Selected stones: ${stones}`,`Email: ${email}`,`Phone: ${phone}`,"Tap to open full inquiry."].join("\n");
  const payload=JSON.stringify({...generic,body,preview:"detailed"});
  // Keep encrypted Web Push records well below common 4 KiB provider limits.
  return Buffer.byteLength(payload,"utf8")<=MAX_PUSH_PREVIEW_BYTES?payload:JSON.stringify(generic);
 }catch{return JSON.stringify(generic)}
}
