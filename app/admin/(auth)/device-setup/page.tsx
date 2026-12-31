import {DeviceSetup} from "@/components/admin/DeviceUnlockPanel";
import PushNotifications from "@/components/admin/PushNotifications";
export default function Page(){
 return <main className="min-h-screen grid place-items-center p-4 bg-background">
  <div className="w-full max-w-5xl grid gap-4 lg:grid-cols-2 items-start">
   <DeviceSetup onboarding/>
   <PushNotifications/>
  </div>
 </main>;
}
