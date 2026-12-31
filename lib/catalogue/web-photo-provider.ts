// Route-only provider adapter. No env reads or credentials in shared/client helpers.
import {WEB_RESPONSE_BYTES,parseWebReferences,readBounded,validateWebJpeg} from "./web-photo-assist";
export async function requestWebPhotoReferences(image:Uint8Array,key:string,send:typeof fetch=fetch){
 if(!key.trim()||!validateWebJpeg(image))throw Error("Invalid web lookup input.");
 const response=await send("https://vision.googleapis.com/v1/images:annotate",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key.trim()},body:JSON.stringify({requests:[{image:{content:Buffer.from(image).toString("base64")},features:[{type:"WEB_DETECTION",maxResults:8}]}]}),signal:AbortSignal.timeout(12000),redirect:"error",cache:"no-store"});
 if(!response.ok)throw Error("Provider unavailable.");
 const bytes=await readBounded(response.body,WEB_RESPONSE_BYTES);
 return parseWebReferences(JSON.parse(new TextDecoder().decode(bytes)));
}
