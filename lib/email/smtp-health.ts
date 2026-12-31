// Only exact fixed mail-provider hosts are accepted on every mail-send path.
export const SMTP_HOSTS=["smtp.gmail.com","smtp-relay.gmail.com","smtp.mail.yahoo.com","smtp.mail.yahoo.co.in","smtp.zoho.in","smtppro.zoho.in","smtp.zoho.com","smtppro.zoho.com","smtp.zoho.eu","smtppro.zoho.eu","smtp.office365.com","smtp-mail.outlook.com"] as const;
const hosts=new Set<string>(SMTP_HOSTS);
const mailbox=/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
export function validMailAddress(value:unknown):value is string{return typeof value==="string"&&value.length<=254&&mailbox.test(value)}
export function validFromName(value:unknown):value is string{return typeof value==="string"&&value.length<=120&&!/[\u0000-\u001f\u007f]/.test(value)}
type SavedMailSettings={system_email?:unknown;email_app_password?:unknown;smtp_host?:unknown;smtp_port?:unknown;smtp_secure?:unknown;from_name?:unknown;reply_to?:unknown};
export function approvedSmtpEndpoint(settings:SavedMailSettings|null){
 if(!settings)return null;
 const host=typeof settings.smtp_host==="string"&&settings.smtp_host.trim()?settings.smtp_host.trim().toLowerCase():"smtp.gmail.com";
 const port=settings.smtp_port??587,secure=settings.smtp_secure===true;
 if(!hosts.has(host)||typeof port!=="number"||![465,587].includes(port)||(port===465)!==secure)return null;
 return {host,port,secure,requireTLS:!secure,tls:{rejectUnauthorized:true,minVersion:"TLSv1.2" as const},connectionTimeout:6000,greetingTimeout:6000,socketTimeout:8000};
}
export function smtpHealthConfig(settings:SavedMailSettings|null){
 if(!settings||!validMailAddress(settings.system_email)||typeof settings.email_app_password!=="string"||!settings.email_app_password.trim()||settings.email_app_password.length>1024)return null;
 if(settings.from_name!=null&&!validFromName(settings.from_name))return null;
 if(settings.reply_to!=null&&settings.reply_to!==""&&!validMailAddress(settings.reply_to))return null;
 const endpoint=approvedSmtpEndpoint(settings);if(!endpoint)return null;
 return {...endpoint,auth:{user:settings.system_email,password:settings.email_app_password}};
}
export function validateMailSettingsUpdate(raw:unknown){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const v=raw as Record<string,unknown>,email=typeof v.system_email==="string"?v.system_email.trim():"",host=typeof v.smtp_host==="string"?v.smtp_host.trim().toLowerCase():"";
 const password=typeof v.email_app_password==="string"?v.email_app_password.trim():"";
 const fromName=typeof v.from_name==="string"?v.from_name.trim():"",replyTo=typeof v.reply_to==="string"?v.reply_to.trim():"";
 if(!validMailAddress(email)||!host||!Number.isInteger(v.smtp_port)||typeof v.smtp_secure!=="boolean"||!approvedSmtpEndpoint({smtp_host:host,smtp_port:v.smtp_port,smtp_secure:v.smtp_secure})||!validFromName(fromName)||replyTo&&!validMailAddress(replyTo)||password.length>1024||/[\u0000-\u001f\u007f]/.test(password))return null;
 if(v.email_app_password!=null&&typeof v.email_app_password!=="string"||v.from_name!=null&&typeof v.from_name!=="string"||v.reply_to!=null&&typeof v.reply_to!=="string")return null;
 return {email,host,port:v.smtp_port as number,secure:v.smtp_secure as boolean,password:password||null,fromName,replyTo:replyTo||null};
}
