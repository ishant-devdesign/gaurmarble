// lib/email/templates.ts
import fs from "fs/promises";
import path from "path";
import ejs from "ejs";
import juice from "juice";

export async function renderTemplate(name: string, data: Record<string, any>) {
  const file = path.join(process.cwd(), "emails", "templates", `${name}.ejs`);
  const raw = await fs.readFile(file, "utf8");
  // Render with EJS. Use <%= %> in templates to escape user content.
  const rendered = ejs.render(raw, data);
  // Juice inlines CSS for better client compatibility
  const inlined = juice(rendered);
  return inlined;
}
