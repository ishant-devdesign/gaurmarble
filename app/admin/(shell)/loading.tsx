"use client";
import { usePathname } from "next/navigation";
import AdminRouteSkeleton,{adminRoute} from "@/components/admin/AdminRouteSkeleton";
export default function AdminLoading(){return <AdminRouteSkeleton route={adminRoute(usePathname())}/>;}
