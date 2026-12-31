// Only fixed mail-provider hosts, with TLS, are allowed by the connection check.
const hosts=new Set(["smtp.gmail.com","smtp-relay.gmail.com","smtp.mail.yahoo.com","smtp.mail.yahoo.co.in","smtp.zoho.in","smtppro.zoho.in","smtp.zoho.com","smtppro.zoho.com","smtp.zoho.eu","smtppro.zoho.eu","smtp.office365.com","smtp-mail.outlook.com"]);
type SavedMailSettings={system_email?:unknown;email_app_password?:unknown;smtp_host?:unknown;smtp_port?:unknown;smtp_secure?:unknown};
export function smtpHealthConfig(settings:SavedMailSettings|null){
  if(!settings||typeof settings.system_email!=="string"||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(settings.system_email)||typeof settings.email_app_password!=="string"||!settings.email_app_password.trim())return null;
  const host=typeof settings.smtp_host==="string"&&settings.smtp_host.trim()?settings.smtp_host.trim().toLowerCase():"smtp.gmail.com";
  const port=Number(settings.smtp_port??587);
  const secure=settings.smtp_secure===true;
  if(!hosts.has(host)||![465,587].includes(port)||(port===465)!==secure)return null;
  return {host,port,secure,requireTLS:!secure,auth:{user:settings.system_email,password:settings.email_app_password},connectionTimeout:6000,greetingTimeout:6000,socketTimeout:8000};
}
