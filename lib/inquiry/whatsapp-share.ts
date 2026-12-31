import { quoteText, type QuoteItem } from "./validation.ts";

export type InquiryShare = {
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  quote_items?: QuoteItem[] | null;
};

export const INQUIRY_SHARE_TITLE = "Gaur Marble & Granite — Website inquiry";

/** Shared with the manual WhatsApp draft. Manual sharing still previews every detail. */
export function inquiryShareFields(inquiry: InquiryShare) {
  return {
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone || "",
    stones: inquiry.quote_items?.length ? quoteText(inquiry.quote_items) : "",
    notes: inquiry.message || "",
  };
}

export function inquiryShareText(inquiry: InquiryShare) {
  const {name,email,phone,stones,notes}=inquiryShareFields(inquiry);
  return [INQUIRY_SHARE_TITLE,`Name: ${name}`,`Email: ${email}`,phone?`Phone: ${phone}`:"",stones?"Selected stones:\n"+stones:"",notes?"Project notes:\n"+notes:""].filter(Boolean).join("\n\n");
}
