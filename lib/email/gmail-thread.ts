import { ImapFlow } from "imapflow";
import { normalizeMessageId } from "./notification-thread.ts";

// Gmail documents X-GM-THRID as a decimal unsigned 64-bit value whose hex
// representation is used by the Gmail web interface and API.
export function gmailThreadUrl(decimal: unknown, mailbox: string): string | null {
  if (typeof decimal !== "string" || !/^\d{1,20}$/.test(decimal) || !/^[a-z0-9.+_-]+@(?:gmail|googlemail)\.com$/i.test(mailbox)) return null;
  const id = BigInt(decimal);
  if (id <= BigInt(0) || id > BigInt("18446744073709551615")) return null;
  const url = new URL("https://mail.google.com/mail/");
  url.searchParams.set("authuser",mailbox);
  return url.toString()+"#all/"+id.toString(16);
}

type Reference = {threadId?: string; headers?: Buffer};
export function verifiedThreadId(records: Reference[], expected: string): string | null {
  const id=normalizeMessageId(expected); if(!id)return null;
  const verified=new Set<string>();
  for(const record of records) {
    const header=record.headers?.toString("utf8").replace(/\r?\n[ \t]+/g," ");
    const match=header?.match(/^message-id:\s*([^\r\n]+)$/im);
    if(normalizeMessageId(match?.[1])===id&&record.threadId&&/^\d{1,20}$/.test(record.threadId))verified.add(record.threadId);
  }
  return verified.size===1?[...verified][0]:null;
}

/** Read-only, exact notification ID search. No messages, other headers, labels,
 * flags, customer text, bodies or attachments are retrieved or modified. */
export async function resolveGmailThread(mailbox:string,password:string,messageId:string):Promise<string|null> {
  const normalized=normalizeMessageId(messageId);
  if(!normalized||!password||!gmailThreadUrl("1",mailbox))return null;
  const expected: string = normalized;
  const client=new ImapFlow({host:"imap.gmail.com",port:993,secure:true,auth:{user:mailbox,pass:password},logger:false,logRaw:false,disableAutoIdle:true,tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},connectionTimeout:4500,greetingTimeout:4500,socketTimeout:6500});
  client.on("error",()=>{});
  let timer: ReturnType<typeof setTimeout>|undefined;
  async function search(path:string){
    const lock=await client.getMailboxLock(path,{readOnly:true});
    try{
      const uids=await client.search({header:{"Message-ID":expected}},{uid:true});
      if(!Array.isArray(uids)||uids.length===0||uids.length>8)return null;
      const matches=await client.fetchAll(uids,{threadId:true,headers:["Message-ID"]},{uid:true});
      return verifiedThreadId(matches,expected);
    } finally {lock.release();}
  }
  try {
    const run=async()=>{await client.connect();let result=await search("INBOX");if(result)return result;
      const folders=await client.list();const all=folders.find(folder=>folder.specialUse==="\\All");
      if(all?.path&&all.path!=="INBOX")result=await search(all.path);
      return result;};
    const found=await Promise.race([run(),new Promise<null>(resolve=>{timer=setTimeout(()=>{client.close();resolve(null);},9500);})]);
    return found?gmailThreadUrl(found,mailbox):null;
  }catch{return null;}finally{if(timer)clearTimeout(timer);client.close();}
}
