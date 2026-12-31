import { mutateMessages } from "@/lib/admin/message-mutation";
export async function POST(req: Request) { return mutateMessages(req,"permanent-delete"); }
