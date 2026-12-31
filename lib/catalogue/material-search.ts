// Wikimedia's official Action API: https://www.mediawiki.org/wiki/API:Search
// One explicit text query, no image, account details or custom endpoint.
import { readBounded } from "./web-photo-assist";

export const MATERIAL_SEARCH_MAX_BYTES=1024;
const MAX_RESPONSE=48*1024;
export const MATERIAL_SEARCH_LIMIT=5;
export type MaterialSearchResult={id:number;title:string;snippet:string;href:string};
export type MaterialSearchResponse={results:MaterialSearchResult[]};

export function validateMaterialQuery(input:unknown):string|null {
 if(typeof input!=="string")return null;
 const cleaned=input.normalize("NFKC").trim().replace(/\s+/g," ");
 // Names only: no email, URL syntax, search operators, or apparent phone number.
 if(cleaned.length<2||cleaned.length>120||!/^[-\p{L}\p{M}\p{N} .'’()]+$/u.test(cleaned)||!/[\p{L}]/u.test(cleaned)||/(?:\d[^\p{L}]*){7}/u.test(cleaned)||/\b(?:https?|www)\b/i.test(cleaned))return null;
 return cleaned;
}

export function materialSearchUrl(name:string):URL {
 const validated=validateMaterialQuery(name);
 if(!validated)throw Error("Enter only a stone name.");
 // Quotes are not accepted by validation, so no caller-supplied search operators.
 const search='"'+validated+'" stone';
 const endpoint=new URL("https://en.wikipedia.org/w/api.php");
 endpoint.search=new URLSearchParams({action:"query",list:"search",srsearch:search,srnamespace:"0",srlimit:String(MATERIAL_SEARCH_LIMIT),srprop:"snippet",format:"json",formatversion:"2",utf8:"1",maxlag:"5"}).toString();
 return endpoint;
}
function plain(input:unknown,limit:number){
 if(typeof input!=="string")return "";
 return input.slice(0,4096)
  .replace(/<[^>]*>/g," ")
  .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39|#160);/gi,value=>({"&amp;":"&","&lt;":" ","&gt;":" ","&quot;":'"',"&apos;":"'","&nbsp;":" ","&#39;":"'","&#160;":" "} as Record<string,string>)[value.toLowerCase()]??" ")
  .replace(/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi," ")
  .replace(/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ")
  .replace(/\s+/g," ").trim().slice(0,limit);
}
export function parseMaterialSearch(payload:unknown):MaterialSearchResponse{
 const data=payload as {query?:{search?:unknown};error?:unknown}|null;
 if(data?.error||!Array.isArray(data?.query?.search))throw Error("Reference search temporarily unavailable.");
 const results:MaterialSearchResult[]=[];
 for(const value of data.query.search){
  if(!value||typeof value!=="object"||value.ns!==0||!Number.isSafeInteger(value.pageid)||value.pageid<=0||results.some(result=>result.id===value.pageid))continue;
  const title=plain(value.title,160),snippet=plain(value.snippet,300).split(" ").slice(0,23).join(" ");
  if(!title||!snippet)continue;
  results.push({id:value.pageid,title,snippet,href:"https://en.wikipedia.org/?curid="+value.pageid});
  if(results.length===MATERIAL_SEARCH_LIMIT)break;
 }
 return {results};
}
export async function requestMaterialSearch(name:string,fetcher:typeof fetch=fetch):Promise<MaterialSearchResponse>{
 const response=await fetcher(materialSearchUrl(name),{headers:{"User-Agent":"GaurMarbleMaterialReference/1.0 (https://gaurmarble.com/contact)","Accept":"application/json"},signal:AbortSignal.timeout(5500),redirect:"error",cache:"no-store"});
 if(!response.ok||!response.headers.get("content-type")?.includes("application/json")||Number(response.headers.get("content-length"))>MAX_RESPONSE)throw Error("Reference search temporarily unavailable.");
 const bytes=await readBounded(response.body,MAX_RESPONSE);
 return parseMaterialSearch(JSON.parse(new TextDecoder().decode(bytes)));
}
