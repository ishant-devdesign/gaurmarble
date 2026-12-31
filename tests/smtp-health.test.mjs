import test from "node:test";
import assert from "node:assert/strict";
import {smtpHealthConfig,validateMailSettingsUpdate} from "../lib/email/smtp-health.ts";
const base={system_email:"test@gmail.com",email_app_password:"fixture",smtp_host:"smtp.gmail.com",smtp_port:587,smtp_secure:false};
test("SMTP health checks require exact allowlisted hosts and TLS",()=>{
 const config=smtpHealthConfig(base);
 assert.equal(config.host,"smtp.gmail.com");assert.equal(config.requireTLS,true);
 assert.equal(smtpHealthConfig({...base,smtp_port:465,smtp_secure:true}).secure,true);
 for(const changed of [{smtp_host:"127.0.0.1"},{smtp_host:"smtp.gmail.com.evil.invalid"},{smtp_host:"https://smtp.gmail.com"},{smtp_port:25},{smtp_port:465,smtp_secure:false},{smtp_port:587,smtp_secure:true},{email_app_password:""},{system_email:"bad\naddress@gmail.com"}])assert.equal(smtpHealthConfig({...base,...changed}),null);
});

test("mail mutation validation rejects arbitrary destinations and header recipients",()=>{
 const input={...base,from_name:"Gaur",reply_to:"reply@example.invalid"};
 assert.equal(validateMailSettingsUpdate(input)?.host,"smtp.gmail.com");
 for(const changed of [{smtp_host:"attacker.invalid"},{smtp_port:25},{smtp_secure:true},{from_name:"bad\r\nBcc: attacker@example.invalid"},{reply_to:"foo,bar@example.invalid"},{system_email:"foo,bar@example.invalid"},{email_app_password:"bad\r\nsecret"}])assert.equal(validateMailSettingsUpdate({...input,...changed}),null);
 assert.equal(smtpHealthConfig({...base,reply_to:"foo,bar@example.invalid"}),null);
 assert.equal(smtpHealthConfig(base).tls.rejectUnauthorized,true);
 assert.equal(smtpHealthConfig(base).tls.minVersion,"TLSv1.2");
});
