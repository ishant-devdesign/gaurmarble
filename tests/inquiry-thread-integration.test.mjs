// Run after building with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321.
// All DB and SMTP traffic stays on loopback; all identities are synthetic.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer as httpServer } from "node:http";
import { createServer as tlsServer } from "node:tls";
import { mkdtempSync,readFileSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn,execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
const ADMIN = "fixture-admin@gmail.com";
const database = [];
const mail = [];
const patches = [];
const recipientCheck = [];
const tlsDir=mkdtempSync(path.join(tmpdir(),"gaur-smtp-fixture-"));
const key=path.join(tlsDir,"key.pem"),cert=path.join(tlsDir,"cert.pem");
execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=smtp.gmail.com","-addext","subjectAltName=DNS:smtp.gmail.com"],{stdio:"ignore"});
const smtp = tlsServer({key:readFileSync(key),cert:readFileSync(cert),minVersion:"TLSv1.2"},socket => {
 assert.equal(socket.encrypted,true);
 let buffer="", dataMode=false, recipient="", headers=[];
 socket.setEncoding("utf8");
 socket.write("220 local SMTP fixture\r\n");
 socket.on("data",chunk=>{
  buffer+=chunk;
  let idx;
  while((idx=buffer.indexOf("\r\n"))>=0){
   const line=buffer.slice(0,idx); buffer=buffer.slice(idx+2);
   if(dataMode){
    if(line==="."){
      dataMode=false;
      const messageId=headers.find(line=>/^Message-ID:/i.test(line))?.replace(/^Message-ID:\s*/i,"");
      mail.push({recipient,messageId,subject:headers.find(line=>/^Subject:/i.test(line))});
      headers=[];socket.write("250 fixture accepted and queued\r\n");
    } else headers.push(line);
    continue;
   }
   if(/^EHLO|^HELO/i.test(line)) socket.write("250-local SMTP fixture\r\n250 AUTH PLAIN\r\n");
   else if(/^AUTH PLAIN/i.test(line)) socket.write("235 Authenticated fixture\r\n");
   else if(/^MAIL FROM:/i.test(line)) socket.write("250 Sender accepted\r\n");
   else if(/^RCPT TO:/i.test(line)){
    recipient=line.match(/<([^>]+)>/)?.[1]??"";
    if(recipient!==ADMIN){
      const latest=database.at(-1);
      recipientCheck.push({recipient,status:latest?.notification_status,id:latest?.notification_message_id});
    }
    socket.write(recipient==="partial@example.invalid"?"550 Fixture rejection\r\n":"250 Recipient accepted\r\n");
   } else if(/^DATA$/i.test(line)){ dataMode=true;headers=[];socket.write("354 End data with <CRLF>.<CRLF>\r\n");}
   else if(/^QUIT/i.test(line)){socket.end("221 Goodbye\r\n");}
   else socket.write("250 OK\r\n");
  }
 });
 socket.on("error",()=>{});
});
const db=httpServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1:54321");
 const send=(data,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
 if(url.pathname==="/rest/v1/system_settings")return send({system_email:ADMIN,email_app_password:"fixture-only",smtp_host:"smtp.gmail.com",smtp_port:465,smtp_secure:true,from_name:"Fixture"});
 if(url.pathname==="/rest/v1/contact_messages"){
  if(req.method==="GET")return send(database.filter(row=>row.request_id===url.searchParams.get("request_id")?.slice(3)).map(row=>({request_hash:row.request_hash})));
  if(req.method==="HEAD"){res.writeHead(200,{"Content-Range":"0-0/0"});return res.end();}
  let raw="";for await(const chunk of req)raw+=chunk;
  const body=JSON.parse(raw);
  if(req.method==="POST"){database.push(body);return send({},201);}
  if(req.method==="PATCH"){
   const row=database.find(r=>r.request_id===url.searchParams.get("request_id")?.slice(3));
   Object.assign(row,body);patches.push({...body,request_id:row.request_id});return send({},204);
  }
 }
 return send({error:"Unexpected local fixture request"},404);
});
test("actual production contact route sends over mock local SMTP, persists admin ID before customer RCPT and retains it on partial failure",{timeout:90000},async()=>{
 db.listen(54321,"127.0.0.1");smtp.listen(54323,"127.0.0.1");
 await Promise.all([once(db,"listening"),once(smtp,"listening")]);
 const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-only",SUPABASE_SERVICE_ROLE_KEY:"test-only",NEXT_TELEMETRY_DISABLED:"1",NODE_EXTRA_CA_CERTS:cert,NODE_OPTIONS:`${process.env.NODE_OPTIONS??""} --require=${fileURLToPath(new URL("./smtp-loopback-fixture.cjs",import.meta.url))}`},stdio:["ignore","pipe","pipe"]});
 let logs="";app.stdout.on("data",x=>logs+=x);app.stderr.on("data",x=>logs+=x);
 try{
  for(let i=0;i<100;i++){try{if((await fetch("http://127.0.0.1:54322/")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const submit=async email=>{
   const body={requestId:randomUUID(),name:"Fixture Contact",email,phone:"",message:"Synthetic local SMTP test",items:[]};
   const response=await fetch("http://127.0.0.1:54322/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   assert.equal(response.status,200);assert.deepEqual(await response.json(),{success:true});return body;
  };
  const first=await submit("complete@example.invalid");
  assert.equal(mail.length,2);assert.equal(mail[0].recipient,ADMIN);assert.equal(mail[1].recipient,"complete@example.invalid");
  assert.notEqual(mail[0].messageId,mail[1].messageId);
  const complete=database.find(row=>row.request_id===first.requestId);
  assert.equal(complete.notification_status,"sent");
  assert.equal(complete.notification_mailbox_provider,"gmail");
  assert.equal(complete.notification_message_id,mail[0].messageId);
  assert.deepEqual(recipientCheck[0],{recipient:"complete@example.invalid",status:"admin_sent",id:mail[0].messageId});
  assert.equal(patches[0].notification_status,"admin_sent");
  const second=await submit("partial@example.invalid");
  assert.equal(mail.length,3);assert.equal(mail[2].recipient,ADMIN);
  const partial=database.find(row=>row.request_id===second.requestId);
  assert.equal(partial.notification_status,"admin_sent");
  assert.equal(partial.notification_message_id,mail[2].messageId);
  assert.deepEqual(recipientCheck[1],{recipient:"partial@example.invalid",status:"admin_sent",id:mail[2].messageId});
  const retry=await fetch("http://127.0.0.1:54322/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(first)});
  assert.deepEqual(await retry.json(),{success:true,duplicate:true});assert.equal(mail.length,3);
 }catch(err){throw new Error(`Local SMTP integration failed: ${err.message}\n${logs}`);}
 finally{app.kill("SIGTERM");db.closeAllConnections();db.close();smtp.close();rmSync(tlsDir,{recursive:true,force:true});}
});
