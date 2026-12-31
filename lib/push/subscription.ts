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
export function inquiryPushPayload(requestId:string) {
 return JSON.stringify({title:"Gaur Marble & Granite",body:"New website inquiry. Tap to open.",requestId});
}
