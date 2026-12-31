import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

export const DEVICE_COOKIE = "gmg_admin_device";
export const DEVICE_LEASE_MS = 120_000;
export const PIN_ATTEMPT_LIMIT = 5;
export const pinPattern = /^\d{4}$/;
const scryptAsync=promisify(scrypt);

export type DeviceRow = {
  session_id:string;
  device_hash:string;
  enabled:boolean;
  dismissed:boolean;
  pin_hash:string|null;
  credential_id:string|null;
  credential_key:string|null;
  credential_counter:number;
  challenge:string|null;
  challenge_kind:"register"|"authenticate"|null;
  challenge_expires_at:string|null;
  unlock_until:string|null;
  lock_version:number;
  pin_attempts:number;
};
export function deviceHash(secret:string) {
  return createHash("sha256").update(secret).digest("hex");
}
export function deviceSecret() { return randomBytes(32).toString("base64url"); }
export async function currentDeviceHash() {
  const secret=(await cookies()).get(DEVICE_COOKIE)?.value;
  return typeof secret==="string"&&/^[A-Za-z0-9_-]{43}$/.test(secret)?deviceHash(secret):null;
}
export async function getDeviceRow(service:SupabaseClient,sessionId:string):Promise<DeviceRow|null>{
  const {data,error}=await service.from("admin_device_unlock").select("*").eq("session_id",sessionId).maybeSingle();
  if(error)throw error;
  return data as DeviceRow|null;
}
export function isDeviceUnlocked(row:DeviceRow|null,hash:string|null,now=Date.now()){
  return !row?.enabled||Boolean(hash&&hash===row.device_hash&&row.unlock_until&&Date.parse(row.unlock_until)>now);
}
export function deviceStatus(row:DeviceRow|null,hash:string|null){
  return {
    enabled:row?.enabled??false,
    dismissed:row?.dismissed??false,
    locked:!isDeviceUnlocked(row,hash),
    devicePresent:Boolean(row&&hash===row.device_hash),
    canUsePin:Boolean(row?.pin_hash&&row.pin_attempts<PIN_ATTEMPT_LIMIT&&hash===row.device_hash),
    hasPin:Boolean(row?.pin_hash),
    hasWebAuthn:Boolean(row?.credential_id),
    attemptsRemaining:Math.max(0,PIN_ATTEMPT_LIMIT-(row?.pin_attempts??0)),
    leaseMs:row?.unlock_until?Math.max(0,Date.parse(row.unlock_until)-Date.now()):0,
  };
}
// Bind even a four-digit low-entropy PIN to the per-login high-entropy
// HttpOnly device secret hash and a server-only pepper (not the DB contents).
// A stolen verifier alone cannot be tested without the server secret.
function pinInput(pin:string,sessionId:string,secretHash:string) {
  const pepper=process.env.ADMIN_DEVICE_PIN_PEPPER||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!pepper)throw new Error("PIN protection unavailable");
  return JSON.stringify([pin,sessionId,secretHash,pepper]);
}
export async function makePinHash(pin:string,sessionId:string,hash:string){
  if(!pinPattern.test(pin))throw new TypeError("Use exactly four digits");
  const salt=randomBytes(16);
  const derived=await scryptAsync(pinInput(pin,sessionId,hash),salt,32) as Buffer;
  return `scrypt1:${salt.toString("hex")}:${derived.toString("hex")}`;
}
export async function verifyPinHash(pin:string,sessionId:string,hash:string,stored:string){
  if(!pinPattern.test(pin)||!/^scrypt1:[a-f0-9]{32}:[a-f0-9]{64}$/.test(stored))return false;
  const [,salt,digest]=stored.split(":");
  const candidate=await scryptAsync(pinInput(pin,sessionId,hash),Buffer.from(salt,"hex"),32) as Buffer;
  return timingSafeEqual(candidate,Buffer.from(digest,"hex"));
}
// Use an explicit RP origin, never an arbitrary Host/forwarded header in production.
// Preview/test builds may opt in with ADMIN_DEVICE_UNLOCK_ORIGIN; localhost is
// supported only when Node is not in production or explicitly configured.
export function deviceRelyingParty(origin:string|null) {
  const expected=new URL(process.env.ADMIN_DEVICE_UNLOCK_ORIGIN||"https://gaurmarble.com");
  if(expected.pathname!=="/"||expected.search||expected.hash||expected.username||expected.password||!(expected.protocol==="https:"||(expected.hostname==="localhost"&&expected.protocol==="http:")))throw new Error("Invalid device unlock origin");
  if(origin!==expected.origin)throw new TypeError("Device unlock is only available on the configured site");
  return {expectedOrigin:expected.origin,rpID:expected.hostname};
}
