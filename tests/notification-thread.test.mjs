import test from "node:test";
import assert from "node:assert/strict";
import { mailboxProvider, mailboxHome, normalizeMessageId, notificationThreadLink, inquirySubject, newReplyLink, smtpAccepted, sendInquiryNotifications } from "../lib/email/notification-thread.ts";

test("only fixed real provider mailbox destinations, Gmail rfc822msgid exact search safely encoded", () => {
  assert.equal(mailboxProvider("smtp.gmail.com","office@custom.invalid"),"gmail");
  assert.equal(mailboxProvider("smtp.zoho.in","office@custom.invalid"),"zoho_in");
  assert.equal(mailboxProvider("smtp.mail.yahoo.com","office@custom.invalid"),"yahoo");
  assert.equal(mailboxProvider("smtp.office365.com","office@custom.invalid"),"outlook_work");
  assert.equal(mailboxProvider("smtp.evil-gmail.com","office@custom.invalid"),"custom");
  assert.equal(mailboxProvider("smtp.relay.invalid","office@gmail.com"),"gmail");
  assert.equal(mailboxHome("__proto__"),null);
  assert.equal(mailboxHome("https://untrusted.invalid"),null);
  const link = notificationThreadLink("gmail","<real-id+tag@fixture.invalid>");
  assert.equal(link.exactSearch,true);
  assert.equal(new URL(link.url).origin,"https://mail.google.com");
  assert.equal(decodeURIComponent(new URL(link.url).hash),"#search/rfc822msgid:real-id+tag@fixture.invalid");
  assert.deepEqual(notificationThreadLink("yahoo","<a@b.invalid>"),{name:"Open Yahoo Mail",url:"https://mail.yahoo.com/",exactSearch:false});
  assert.equal(notificationThreadLink("zoho_in","<a@b.invalid>").url,"https://mail.zoho.in/");
  assert.equal(notificationThreadLink("gmail",null).exactSearch,false);
  assert.equal(notificationThreadLink("custom","<a@b.invalid>"),null);
  const selected=new URL(notificationThreadLink("gmail","<real-id@fixture.invalid>","team@gmail.com").url);
  assert.equal(selected.searchParams.get("authuser"),"team@gmail.com");
  assert.equal(decodeURIComponent(selected.hash),"#search/rfc822msgid:real-id@fixture.invalid");
  assert.equal(new URL(notificationThreadLink("gmail","<real-id@fixture.invalid>","a@example.invalid?x=bad").url).searchParams.has("authuser"),false);
  assert.equal(new URL(notificationThreadLink("zoho_in","<a@b.invalid>","team@gmail.com").url).searchParams.has("authuser"),false);
});

test("reject malformed and injected Message-IDs, compose only deliberate new mail without headers", () => {
  assert.equal(normalizeMessageId("valid@fixture.invalid"),"<valid@fixture.invalid>");
  for(const value of [null,"",{}, "<abc@fixture.invalid>\r\nBcc: other@host","https://evil.invalid","a@example.invalid?query=other","x y@host","<x@y> & z", "a@"+ "b".repeat(600)])assert.equal(normalizeMessageId(value),null);
  assert.equal(newReplyLink("someone+tag@example.invalid"),"mailto:someone%2Btag@example.invalid");
  assert.equal(newReplyLink("test@example.invalid?subject=bad"),null);
  assert.equal(newReplyLink("test@example.invalid\r\nBcc: x"),null);
  assert.equal(inquirySubject(2,false),"New stone quote inquiry");
  assert.equal(inquirySubject(0,false),"New contact inquiry");
  assert.equal(inquirySubject(0,true,"Fixture User"),"New Contact Message from Fixture User");
});

test("SMTP success persists real admin Message-ID BEFORE acknowledgment, not customer ID", async () => {
  const steps=[];
  const result=await sendInquiryNotifications({
    adminRecipient:"team@example.invalid",customerRecipient:"customer@example.invalid",smtpHost:"smtp.zoho.in",
    sendAdmin:async()=>{steps.push("admin");return {accepted:["team@example.invalid"],messageId:"<original@fixture.invalid>"};},
    persistAdmin:async ref=>{steps.push(["persist",ref]);},
    sendCustomer:async()=>{steps.push("customer");return {accepted:["customer@example.invalid"],messageId:"<different@fixture.invalid>"};},
    warn:()=>steps.push("warn"),
  });
  const ref={notification_message_id:"<original@fixture.invalid>",notification_mailbox_provider:"zoho_in"};
  assert.deepEqual(steps,["admin",["persist",ref],"customer"]);
  assert.deepEqual(result,{notification_status:"sent",reference:ref});
});

test("customer acknowledgement fails: accepted existing admin reference is retained",async()=>{
  const steps=[];
  const result=await sendInquiryNotifications({
    adminRecipient:"team@gmail.com",customerRecipient:"customer@example.invalid",
    sendAdmin:async()=>({accepted:[{address:"TEAM@gmail.com"}],messageId:"<admin@fixture.invalid>"}),
    persistAdmin:async ref=>steps.push(ref.notification_message_id),
    sendCustomer:async()=>{throw Error("fixture failure");},
    warn:()=>steps.push("warning"),
  });
  assert.equal(result.notification_status,"admin_sent");
  assert.equal(result.reference.notification_message_id,"<admin@fixture.invalid>");
  assert.deepEqual(steps,["<admin@fixture.invalid>","warning"]);
});

test("admin rejection or failure cannot create an existing-thread link or send customer ack",async()=>{
  for(const fail of [false,true]) {
    let called=false;
    const result=await sendInquiryNotifications({
      adminRecipient:"team@example.invalid",customerRecipient:"customer@example.invalid",
      sendAdmin:async()=>{if(fail)throw Error("SMTP unavailable");return{accepted:["other@example.invalid"],messageId:"<not-accepted@fixture.invalid>"};},
      persistAdmin:async()=>{called=true;},sendCustomer:async()=>{called=true;return{};},warn:()=>{},
    });
    assert.deepEqual(result,{notification_status:"failed",reference:null});
    assert.equal(called,false);
  }
  assert.equal(smtpAccepted({accepted:[]},"team@example.invalid"),false);
});

test("database reference write failure still returns the SMTP ID for final retry; missing ID gets fallback",async()=>{
  let ordered=false;
  const result=await sendInquiryNotifications({
    adminRecipient:"team@gmail.com",customerRecipient:"customer@example.invalid",
    sendAdmin:async()=>({accepted:["team@gmail.com"],messageId:"<saved-after-retry@fixture.invalid>"}),
    persistAdmin:async()=>{ordered=true;throw Error("fixture DB failure");},
    sendCustomer:async()=>{assert.ok(ordered);return{accepted:["customer@example.invalid"]};},warn:()=>{},
  });
  assert.equal(result.notification_status,"sent");
  assert.equal(result.reference.notification_message_id,"<saved-after-retry@fixture.invalid>");
  const missing=await sendInquiryNotifications({adminRecipient:"team@gmail.com",customerRecipient:"customer@example.invalid",sendAdmin:async()=>({accepted:["team@gmail.com"]}),persistAdmin:async ref=>assert.equal(ref.notification_message_id,null),sendCustomer:async()=>({accepted:["customer@example.invalid"]}),warn:()=>{}});
  assert.equal(missing.notification_status,"sent");
  assert.equal(missing.reference.notification_message_id,null);
  assert.equal(notificationThreadLink(missing.reference.notification_mailbox_provider,missing.reference.notification_message_id).exactSearch,false);
});

test("legacy Gmail lookup targets the configured account and expected email, never a fabricated thread",()=>{
 const link=notificationThreadLink("gmail",null,"team@gmail.com",{subject:"New Contact Message from Fixture Customer",customerEmail:"customer@example.invalid",createdAt:"2026-12-31T20:00:00Z"});
 assert.equal(link.name,"Find inquiry in Gmail");assert.equal(link.exactSearch,false);
 const url=new URL(link.url);assert.equal(url.searchParams.get("authuser"),"team@gmail.com");
 assert.equal(decodeURIComponent(url.hash),'#search/subject:"New Contact Message from Fixture Customer" "customer@example.invalid" after:2026/12/30 before:2027/01/03');
 assert.equal(notificationThreadLink("gmail",null,"team@gmail.com",{subject:"New",customerEmail:"bad\r\n@example.invalid"}).name,"Open Gmail");
});
