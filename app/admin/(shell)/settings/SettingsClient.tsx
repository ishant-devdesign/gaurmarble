"use client";
import {DeviceSetup} from "@/components/admin/DeviceUnlockPanel";
import PushNotifications from "@/components/admin/PushNotifications";

import LoginSessions from "@/components/admin/LoginSessions";
import { useEffect, useState } from "react";
import CustomButton from "@/components/ui/CustomButton";
import { useAlert } from "@/components/ui/AlertProvider";
import revealStyles from "@/components/ui/skeleton/Skeleton.module.css";
import StyledCheckbox from "@/components/ui/StyledCheckbox";
import { ChevronDown, Eye, EyeOff } from "lucide-react";

/* ---------------- types ---------------- */

type Settings = {
  id?: string;
  system_email?: string;
  email_app_password?: string;
  smtp_host?: string;
  smtp_port?: number;
  smtp_secure?: boolean;
  from_name?: string;
  reply_to?: string | null;
  provider?: "gmail" | "outlook" | "yahoo" | "zoho" | "custom";
};

const PROVIDER_OPTIONS: { value: Settings["provider"]; label: string }[] = [
  { value: "gmail", label: "Gmail (Google App password)" },
  { value: "outlook", label: "Outlook / Microsoft" },
  { value: "yahoo", label: "Yahoo" },
  { value: "zoho", label: "Zoho" },
  { value: "custom", label: "Custom / Other" },
];

/* ---------------- helpers ---------------- */

function formatPasswordForProvider(
  provider: Settings["provider"],
  raw: string,
) {
  const cleaned = raw.replace(/\s+/g, "");
  if (!cleaned) return "";

  if (provider === "gmail") {
    return (cleaned.match(/.{1,4}/g) ?? []).join(" ");
  }

  if (provider === "outlook" || provider === "yahoo" || provider === "zoho") {
    if (cleaned.length >= 12 && cleaned.length <= 32) {
      return (cleaned.match(/.{1,4}/g) ?? []).join(" ");
    }
    return cleaned;
  }

  return cleaned;
}

/* ---------------- UI bits ---------------- */

function Input({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  type?: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="block text-sm mb-2">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border py-3 px-6 text-2xl border-input-border bg-input-background outline-none"
      />
    </div>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  provider,
  showPassword,
  setShowPassword,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  provider: Settings["provider"];
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
}) {
  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    const formatted = formatPasswordForProvider(
      provider,
      text.replace(/\s+/g, ""),
    );
    e.preventDefault();
    onChange(formatted);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = formatPasswordForProvider(
      provider,
      e.target.value.replace(/\s+/g, ""),
    );
    onChange(formatted);
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="block text-sm mb-2">{label}</label>

      <div className="relative">
        <input
          onPaste={handlePaste}
          onChange={handleChange}
          value={value}
          type={showPassword ? "text" : "password"}
          placeholder={provider === "gmail" ? "aaaa bbbb cccc dddd" : ""}
          className="w-full rounded-full border py-3 px-6 text-2xl border-input-border bg-input-background outline-none pr-12"
        />

        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full hover:bg-gray-100"
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      <div className="text-xs text-muted-foreground">
        App passwords are formatted automatically for readability. A new password is required when changing the mailbox or SMTP host.
      </div>
    </div>
  );
}

function ProviderSelect({
  value,
  onChange,
}: {
  value: Settings["provider"];
  onChange: (v: Settings["provider"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = PROVIDER_OPTIONS.find((o) => o.value === value);

  return (
    <div className="flex flex-col gap-1 relative">
      <label className="block text-sm mb-2">Mail Provider</label>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded-full border py-3 text-left px-6 text-2xl border-input-border bg-input-background
                   flex items-center justify-between whitespace-nowrap"
      >
        <span className="w-full overflow-hidden">{selected?.label}</span>
        <ChevronDown className="opacity-60" />
      </button>

      {open && (
        <div
          className="absolute z-50 top-[calc(100%+8px)] left-0 w-full rounded-3xl
                        border border-input-border bg-card-background shadow-xl overflow-hidden"
        >
          {PROVIDER_OPTIONS.map((o) => {
            const active = o.value === value;
            return (
              <button
                key={o.value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-6 py-4 text-lg ${
                  active
                    ? "bg-foreground text-background"
                    : "hover:bg-input-background"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- main ---------------- */

export default function SettingsClient({
  initialSettings,
}: {
  initialSettings: Settings;
}) {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [tab,setTab]=useState<"mail"|"sessions"|"device"|"notifications">("mail");
  const showAlert = useAlert();
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    try {
      const res = await fetch("/api/admin/settings/get");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error);

      const s: Settings = {
        ...json.settings,
        provider: json.settings?.provider ?? "gmail",
      };

      s.email_app_password = formatPasswordForProvider(
        s.provider,
        s.email_app_password ?? "",
      );

      setSettings(s);
    } catch {
      showAlert("Failed to load settings", "error");
    }
  }

  const [mailCheck,setMailCheck]=useState<{busy:boolean;message:string;success:boolean}>({busy:false,message:"",success:false});
  async function verifyMail(){
    setMailCheck({busy:true,message:"",success:false});
    try{
      const result=await fetch("/api/admin/settings/verify-mail",{method:"POST"});
      const data=await result.json().catch(()=>null);
      setMailCheck({busy:false,message:result.ok&&data?.success?data.message:data?.error||"Could not verify the mail connection.",success:result.ok&&data?.success===true});
    }catch{setMailCheck({busy:false,message:"Could not verify the mail connection.",success:false});}
  }

  async function saveSettings() {
    if (!settings) return;
    setSaving(true);

    try {
      const res = await fetch("/api/admin/settings/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          email_app_password: (settings.email_app_password ?? "").replace(
            /\s+/g,
            "",
          ),
        }),
      });

      if (!res.ok) { const data=await res.json().catch(()=>null); throw new Error(typeof data?.error==="string"?data.error:"Failed to save settings"); }
      showAlert("Settings saved", "success");
      loadSettings();
    } catch (error) {
      showAlert(error instanceof Error?error.message:"Failed to save settings", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col p-1 md:p-3 flex-1 min-h-0 min-w-0 w-full h-full overflow-hidden">
      {/* Title always visible */}
      <div className="shrink-0 text-4xl sm:text-5xl md:text-7xl font-light py-1">Settings</div>

      <div className="grid grid-cols-2 md:flex shrink-0 gap-1 mt-2 md:mt-3 bg-input-background p-1 rounded-3xl md:rounded-full w-full md:w-fit max-w-full" aria-label="Settings sections">
        <button aria-pressed={tab==="mail"} onClick={()=>setTab("mail")} className={`min-h-11 px-2 sm:px-4 md:px-5 py-2 rounded-full text-sm text-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent ${tab==="mail"?"bg-black text-white":""}`}>Email settings</button>
        <button aria-pressed={tab==="sessions"} onClick={()=>setTab("sessions")} className={`min-h-11 px-2 sm:px-4 md:px-5 py-2 rounded-full text-sm text-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent ${tab==="sessions"?"bg-black text-white":""}`}>Login sessions</button>
        <button aria-pressed={tab==="device"} onClick={()=>setTab("device")} className={`min-h-11 px-2 sm:px-4 md:px-5 py-2 rounded-full text-sm text-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent ${tab==="device"?"bg-black text-white":""}`}>Device unlock</button>
        <button aria-pressed={tab==="notifications"} onClick={()=>setTab("notifications")} className={`min-h-11 px-2 sm:px-4 md:px-5 py-2 rounded-full text-sm text-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent ${tab==="notifications"?"bg-black text-white":""}`}>Notifications</button>
      </div>
      <div key={tab} data-settings-scroll className={`${revealStyles.reveal} flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden mt-3`}>
        {tab==="sessions"&&<LoginSessions/>}
        {tab==="device"&&<DeviceSetup/>}
        {tab==="notifications"&&<PushNotifications/>}
        {tab==="mail"&&settings && (
          <div className="flex flex-col gap-4 max-w-xl">
            <ProviderSelect
              value={settings.provider}
              onChange={(p) => setSettings({ ...settings, provider: p })}
            />

            <Input
              label="System Email"
              value={settings.system_email ?? ""}
              onChange={(v) => setSettings({ ...settings, system_email: v })}
            />

            <PasswordInput
              label="New Email App Password (leave blank to keep existing)"
              value={settings.email_app_password ?? ""}
              onChange={(v) =>
                setSettings({ ...settings, email_app_password: v })
              }
              provider={settings.provider}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
            />

            <Input
              label="From Name"
              value={settings.from_name ?? ""}
              onChange={(v) => setSettings({ ...settings, from_name: v })}
            />

            <Input
              label="Reply To"
              value={settings.reply_to ?? ""}
              onChange={(v) => setSettings({ ...settings, reply_to: v })}
            />

            <div className="grid md:grid-cols-2 gap-4">
              <Input
                label="SMTP Host"
                value={settings.smtp_host ?? ""}
                onChange={(v) => setSettings({ ...settings, smtp_host: v })}
              />

              <Input
                label="SMTP Port"
                type="number"
                value={String(settings.smtp_port ?? 587)}
                onChange={(v) =>
                  setSettings({ ...settings, smtp_port: Number(v) })
                }
              />
            </div>

            <label className="flex items-center gap-3">
              <StyledCheckbox
                checked={!!settings.smtp_secure}
                onChange={() =>
                  setSettings({
                    ...settings,
                    smtp_secure: !settings.smtp_secure,
                  })
                }
              />
              <span className="text-sm">Use secure SMTP (SSL)</span>
            </label>

            <section className="rounded-3xl border border-input-border bg-white p-4 space-y-2">
              <h2 className="text-lg font-medium">Mail connection check</h2>
              <p className="text-sm text-neutral-600">Owner only. Verify the saved SMTP login without sending an email. Save any intended changes first.</p>
              <button type="button" disabled={saving||mailCheck.busy} onClick={()=>void verifyMail()} className="rounded-full border border-input-border bg-background px-4 py-3 text-sm hover:bg-black hover:text-white disabled:opacity-50">{mailCheck.busy?"Checking connection…":"Check saved connection"}</button>
              {mailCheck.message&&<p role="status" className={`text-sm ${mailCheck.success?"text-green-800":"text-amber-800"}`}>{mailCheck.message}</p>}
            </section>

            <CustomButton
              disabled={saving}
              onClick={saveSettings}
              className="rounded-full w-fit px-6"
            >
              {saving ? "Saving…" : "Save settings"}
            </CustomButton>
          </div>
        )}
      </div>
    </div>
  );
}
