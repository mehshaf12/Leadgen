// Shared between the editor, the server writer, and the offline preview. No credentials here.
export const channels = ["WhatsApp", "Call", "Email"] as const;
export const tones = ["Friendly", "Direct", "Formal"] as const;
export const languages = ["English", "Roman Urdu", "Urdu"] as const;
export type Brief = {
  channel: typeof channels[number];
  tone: typeof tones[number];
  language: typeof languages[number];
  offer: string;
};
export const defaultBrief: Brief = { channel: "WhatsApp", tone: "Friendly", language: "English", offer: "" };
export type Opener = Brief & { businessId: string; name: string; text: string; source: "ai" | "template" };
export type Listing = { id: string; name: string; category: string; city: string; website: string | null };
export type DraftRequest = Brief & { businessId: string; previous: string };

export function parseDraftRequest(value: unknown): DraftRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Partial<DraftRequest>;
  if (typeof data.businessId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(data.businessId) ||
      !data.channel || !channels.includes(data.channel) || !data.tone || !tones.includes(data.tone) ||
      !data.language || !languages.includes(data.language) || typeof data.offer !== "string" ||
      data.offer.length > 180 || (data.previous !== undefined && (typeof data.previous !== "string" || data.previous.length > 900))) return null;
  return { businessId: data.businessId, channel: data.channel, tone: data.tone, language: data.language,
    offer: data.offer.trim(), previous: data.previous?.trim() || "" };
}

// Strip contact details and control characters from free text before using it as model context.
export function plain(value: string, size: number) {
  return value.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+|\+?\d[\d ().-]{6,}\d/gi," ")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g," ")
    .replace(/\s+/g," ").trim().slice(0, size);
}

function businessQuestion(lead: Listing) {
  const category = lead.category.toLowerCase();
  if (/clinic|dent|physio|salon|spa\b|barber/.test(category))
    return ["What’s the easiest way for someone new to book an appointment?", "Who handles first-time booking enquiries?"];
  if (/restaurant|cafe|café|bakery|food|pizza|cater/.test(category))
    return ["Where should someone look for your current menu and ordering options?", "Who handles questions about orders at the moment?"];
  if (/repair|plumb|clean|electric|contract|construct|paint/.test(category))
    return ["How do customers usually request an estimate?", "Who handles quote requests from new customers?"];
  if (/school|academy|tuition|training/.test(category))
    return ["How can a new student check the next intake dates?", "Who handles questions about enrolment?"];
  if (/estate|property|realtor/.test(category))
    return ["How do new buyers usually arrange a viewing?", "Who handles enquiries about available properties?"];
  return lead.website?.trim()
    ? ["How do you prefer new customers to get in touch after visiting your site?", "Who handles the first enquiry from a new customer?"]
    : ["What’s the best way for new customers to ask about your services?", "Who usually handles new customer enquiries?"];
}

// A clearly labelled, editable starting point when the provider is unavailable.
export function templateText(lead: Listing, brief: Brief, previous = ""): string {
  const name = plain(lead.name, 94) || "your team";
  const city = plain(lead.city, 48);
  const offer = plain(brief.offer, 145).replace(/[?!.]+$/g,"").replace(/^(?:I|we) (?:offer|provide|sell|do)\s+/i, "");
  const call = brief.channel === "Call", email = brief.channel === "Email";
  const direct = brief.tone === "Direct", formal = brief.tone === "Formal";
  const make = (alt: boolean) => {
    if (brief.language === "Urdu") {
      const intro = call ? "السلام علیکم، " + name + " کی ٹیم سے ایک مختصر بات کرنی تھی۔" : (formal ? "محترم " + name + " کی ٹیم، السلام علیکم۔" : "السلام علیکم، " + name + " کی ٹیم۔");
      const body = offer ? (alt ? offer + " کے بارے میں آپ کی ٹیم میں کس سے بات ہو سکتی ہے؟" :
        "میرے پاس " + offer + " کے حوالے سے ایک خیال ہے۔ کیا میں مختصر تفصیل بھیج دوں؟") :
        alt ? "نئے گاہکوں کے سوالات کون دیکھتا ہے؟" : "نئے گاہک آپ سے رابطہ کرنے کے لیے کون سا طریقہ استعمال کریں؟";
      return (email ? "موضوع: " + name + " کے لیے ایک سوال\n\n" : "") + (direct && !call ? name + "، " : intro + " ") + body;
    }
    if (brief.language === "Roman Urdu") {
      const intro = call ? "Assalam o alaikum, " + name + " ki team se ek chhoti si baat karni thi." :
        formal ? "Assalam o alaikum, " + name + " ki team se ek sawal tha." : direct ? name + " team," : "Salam " + name + " team!";
      const body = offer ? (alt ? offer + " ke baare mein aap ki team mein kis se baat ho sakti hai?" :
        offer + " ke hawale se ek idea hai. Kya main uski chhoti si misaal bhej doon?") :
        alt ? "Naye customers ke sawalat kaun dekhta hai?" : "Naye customers ke liye aap se rabta karne ka behtareen tareeqa kya hai?";
      return (email ? "Subject: " + name + " ke liye ek sawal\n\n" : "") + intro + " " + body;
    }
    const intro = call ? (formal ? "Hello, I’m calling about " : "Hi, I’m calling about ") + name + (city ? " in " + city : "") + "." :
      formal ? "Hello " + name + " team," : direct ? name + " team," : "Hi " + name + " team,";
    const question = businessQuestion(lead)[Number(alt)];
    const body = call && offer && !alt ? "Would now be a good time to discuss " + offer + "?" : offer ? (alt ? "Who would be the right person to ask about " + offer + "?" :
      direct ? "Can I share a quick example of " + offer + " for your team?" :
      formal ? "May I send a brief outline of how " + offer + " could work for your team?" :
      "Could I send a quick example of how " + offer + " could work for your team?") : question;
    return (email ? "Subject: " + (offer || "A question") + " for " + name + "\n\n" : "") + intro + (email ? "\n\n" : " ") + body;
  };
  return make(false) === previous.trim() ? make(true) : make(false);
}

