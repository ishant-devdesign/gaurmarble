import { inquiryShareFields, type InquiryShare } from "../inquiry/whatsapp-share.ts";

/** The approved template's literal body. Keep this identical in WhatsApp Manager. */
export const INQUIRY_ALERT_TEMPLATE_BODY = "Gaur Marble & Granite — Website inquiry\nName: {{1}}\nEmail: {{2}}\nPhone: {{3}}\nSelected stones: {{4}}\nProject notes: {{5}}\nCustomer-provided details; verify before acting.\nFull inquiry: https://gaurmarble.com/admin/messages";
const E164 = /^\+[1-9]\d{7,14}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const WHATSAPP_TIMEOUT_MS = 6000;
const MAX_RESPONSE_BYTES = 8192;

export type AlertConfig = {
  recipient: string;
  phoneNumberId: string;
  accessToken: string;
  graphVersion: string;
  templateName: string;
  language: string;
};
export type AlertConfiguration = { state:"disabled" | "invalid" } | { state:"ready"; config:AlertConfig };
export type AlertOutcome = "skipped" | "accepted" | "failed" | "unknown";
type ProviderOutcome = Exclude<AlertOutcome,"skipped">;
export type AlertLedger = {
  claim: (requestId:string, skip:boolean) => Promise<unknown>;
  finish: (requestId:string, status:ProviderOutcome) => Promise<unknown>;
};

/** Server-only env validation. Explicit human verification flags prevent
 * accidentally enabling outbound notifications with unfinished setup. */
export function getWhatsAppAlertConfig(env: Readonly<Record<string,string|undefined>> = process.env): AlertConfiguration {
  if (typeof window!=="undefined" || env.GAUR_WHATSAPP_ALERT_ENABLED !== "true") return {state:"disabled"};
  const recipient=env.GAUR_WHATSAPP_ALERT_RECIPIENT?.trim() ?? "";
  const phoneNumberId=env.GAUR_WHATSAPP_PHONE_NUMBER_ID?.trim() ?? "";
  const accessToken=env.GAUR_WHATSAPP_ACCESS_TOKEN?.trim() ?? "";
  const graphVersion=env.GAUR_WHATSAPP_GRAPH_VERSION?.trim() ?? "";
  const templateName=env.GAUR_WHATSAPP_TEMPLATE_NAME?.trim() ?? "";
  const language=env.GAUR_WHATSAPP_TEMPLATE_LANGUAGE?.trim() ?? "";
  if (env.GAUR_WHATSAPP_RECIPIENT_VERIFIED !== "true" || env.GAUR_WHATSAPP_TEMPLATE_APPROVED !== "true" ||
      !E164.test(recipient) || !/^[1-9]\d{4,24}$/.test(phoneNumberId) ||
      !/^[\x21-\x7e]{16,4096}$/.test(accessToken) || !/^v[1-9]\d?\.\d$/.test(graphVersion) ||
      !/^[a-z0-9_]{1,128}$/.test(templateName) || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language)) return {state:"invalid"};
  return {state:"ready",config:{recipient,phoneNumberId,accessToken,graphVersion,templateName,language}};
}

/** Template variables are non-empty, bounded and single-line. Character caps
 * keep the entire filled template below 1024 UTF-16 units, including labels.
 * Content is still customer-provided; full details stay in the private inbox. */
function boundedText(text:string,max:number,fallback:string) {
  const normalized=text.replace(/[\r\n\t]+/g," ").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
  if (!normalized) return fallback;
  if (normalized.length<=max) return normalized;
  return normalized.slice(0,max-1).replace(/[\uD800-\uDBFF]$/,"").trimEnd()+"…";
}

export function inquiryAlertTemplateValues(inquiry:InquiryShare):string[] {
  const {name,email,phone,stones,notes}=inquiryShareFields(inquiry);
  return [boundedText(name,80,"Not provided"),boundedText(email,254,"Not provided"),boundedText(phone,40,"Not provided"),
    boundedText(stones.replace(/\n/g,"; "),220,"None selected"),boundedText(notes,180,"No project notes")];
}

async function providerAccepted(response:Response):Promise<boolean> {
  if (!response.body) return false;
  const reader=response.body.getReader();
  const chunks:Uint8Array[]=[]; let length=0;
  try {
    for(;;) {
      const part=await reader.read();
      if(part.done) break;
      length+=part.value.byteLength;
      if(length>MAX_RESPONSE_BYTES) return false;
      chunks.push(part.value);
    }
    const bytes=new Uint8Array(length);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    const parsed=JSON.parse(new TextDecoder().decode(bytes));
    const id=parsed?.messages?.[0]?.id;
    return Array.isArray(parsed?.messages) && parsed.messages.length===1 && typeof id==="string" && /^wamid\.[A-Za-z0-9_+\/=.-]{1,512}$/.test(id);
  } catch { return false; }
  finally { void reader.cancel().catch(()=>{}); }
}

/** Only the fixed Graph HTTPS endpoint can receive these fields. No redirect,
 * arbitrary callback number, raw provider response, or automatic retry. */
export async function sendWhatsAppTemplate(config:AlertConfig,inquiry:InquiryShare,fetchImpl:typeof fetch=fetch):Promise<ProviderOutcome> {
  if(typeof window!=="undefined") return "failed";
  try {
    // Validate again at the network boundary, including test/injected inputs.
    const validated=getWhatsAppAlertConfig({GAUR_WHATSAPP_ALERT_ENABLED:"true",GAUR_WHATSAPP_RECIPIENT_VERIFIED:"true",GAUR_WHATSAPP_TEMPLATE_APPROVED:"true",GAUR_WHATSAPP_ALERT_RECIPIENT:config.recipient,GAUR_WHATSAPP_PHONE_NUMBER_ID:config.phoneNumberId,GAUR_WHATSAPP_ACCESS_TOKEN:config.accessToken,GAUR_WHATSAPP_GRAPH_VERSION:config.graphVersion,GAUR_WHATSAPP_TEMPLATE_NAME:config.templateName,GAUR_WHATSAPP_TEMPLATE_LANGUAGE:config.language});
    if(validated.state!=="ready") return "failed";
    const c=validated.config;
    const response=await fetchImpl(`https://graph.facebook.com/${c.graphVersion}/${c.phoneNumberId}/messages`,{
      method:"POST",headers:{Authorization:`Bearer ${c.accessToken}`,"Content-Type":"application/json"},
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(WHATSAPP_TIMEOUT_MS),
      body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:c.recipient.slice(1),type:"template",
        template:{name:c.templateName,language:{code:c.language},components:[{type:"body",parameters:inquiryAlertTemplateValues(inquiry).map(text=>({type:"text",text}))}]}}),
    });
    if(!response.ok) {
      void response.body?.cancel().catch(()=>{});
      // Explicit 4xx rejection is failed; 408/5xx may have been processed.
      return response.status>=400&&response.status<500&&response.status!==408?"failed":"unknown";
    }
    return await providerAccepted(response)?"accepted":"unknown";
  } catch { return "unknown"; }
}

/** Exactly one attempt, only after the inquiry was saved. The DB claim is
 * authoritative. Timeouts and uncertain claims never cause a resend.
 * Disabled has no DB/network dependency; missing migration fails closed. */
export async function notifyStoredInquiryByWhatsApp(options:{
  requestId:string;
  inquiry:InquiryShare;
  configuration:AlertConfiguration;
  ledger:AlertLedger;
  warn?:()=>void;
  send?:(config:AlertConfig,inquiry:InquiryShare)=>Promise<ProviderOutcome>;
}):Promise<AlertOutcome> {
  if(options.configuration.state==="disabled"||!UUID.test(options.requestId))return "skipped";
  const warning=()=>{try{options.warn?.();}catch{/* never interrupt inquiry */}};
  try{
    const claim=await options.ledger.claim(options.requestId,options.configuration.state==="invalid");
    if(claim!=="claimed" || options.configuration.state!=="ready")return "skipped";
    let result:ProviderOutcome;
    try {
      result=await (options.send??sendWhatsAppTemplate)(options.configuration.config,options.inquiry);
      if(result!=="accepted"&&result!=="failed"&&result!=="unknown") result="unknown";
    } catch { result="unknown"; }
    if(result!=="accepted")warning();
    try{if(await options.ledger.finish(options.requestId,result)!==true)warning();}catch{warning();}
    return result;
  }catch{warning();return "skipped";}
}
