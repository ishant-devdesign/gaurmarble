import { isIP } from "node:net";
export type SessionMetadata = {device:string;browser:string;os:string;ip:string|null;city:string|null;region:string|null;country:string|null};
type HeadersLike = Pick<Headers,"get">;
export function describeAgent(userAgent:string) {
 const ua=userAgent.slice(0,1024);
 const browser=/EdgA?\//i.test(ua)||/EdgiOS\//i.test(ua)?"Edge":/OPR\/|Opera/i.test(ua)?"Opera":/Firefox\/|FxiOS\//i.test(ua)?"Firefox":/Chrome\/|CriOS\//i.test(ua)?"Chrome":/Safari\//i.test(ua)?"Safari":"Unknown browser";
 const os=/Windows/i.test(ua)?"Windows":/iPhone|iPad|iPod/i.test(ua)?"iOS/iPadOS":/Android/i.test(ua)?"Android":/Macintosh|Mac OS X/i.test(ua)?"macOS":/CrOS/i.test(ua)?"ChromeOS":/Linux/i.test(ua)?"Linux":"Unknown OS";
 const device=/iPad|Tablet/i.test(ua)||(/Android/i.test(ua)&&!/Mobile/i.test(ua))?"Tablet":/Mobile|iPhone|iPod|Android/i.test(ua)?"Phone":ua?"Computer":"Unknown device";
 return {device,browser,os};
}
function safeLocation(value:string|null,max:number){
 if(!value)return null;
 try{const decoded=decodeURIComponent(value).trim();return decoded && decoded.length<=max && !/[\x00-\x1f\x7f]/.test(decoded)?decoded:null;}catch{return null;}
}
export function sessionMetadata(headers:HeadersLike, trustedVercel:boolean):SessionMetadata {
 const coarse=describeAgent(headers.get("user-agent")??"");
 if(!trustedVercel)return {...coarse,ip:null,city:null,region:null,country:null};
 const input=headers.get("x-vercel-forwarded-for")?.trim()??"";
 const ip=isIP(input)?input:null; // never trust a list or untrusted generic forwarding header
 const region=safeLocation(headers.get("x-vercel-ip-country-region"),16);
 const country=safeLocation(headers.get("x-vercel-ip-country"),2)?.toUpperCase()??null;
 return {...coarse,ip,city:safeLocation(headers.get("x-vercel-ip-city"),120),region:region&&/^[A-Za-z0-9-]+$/.test(region)?region:null,country:country&&/^[A-Z]{2}$/.test(country)?country:null};
}
