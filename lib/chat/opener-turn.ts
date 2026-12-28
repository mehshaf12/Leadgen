import type { State, Decision } from "@/lib/chat/intent";
import { prisma } from "@/lib/prisma";
import { defaultBrief, plain, type Brief, type DraftRequest } from "@/lib/chat/opener";
import { savedListing, writeOpener } from "@/lib/chat/opener-service";

const ordinalWords = ["first", "second", "third", "fourth", "fifth"];
const positionPattern = /\b(first|second|third|fourth|fifth|last)(?:\s+(?:one|result|business|lead|company))?\b|(?:#|\b(?:lead|option|number|result|business|for)\s*#?)(\d{1,3})(?:st|nd|rd|th)?\b/i;

const revisionPattern = /^(?:(?:please|now|can you|could you)\s+)*(?:make (?:it|that|this)|rewrite|rephrase|try (?:again|another)|shorter|another (?:one|version)|more (?:formal|casual|direct|friendly)|(?:in|use|switch to|change to|now in|do it in) (?:english|(?:roman )?urdu|whats\s?app|email)|change (?:it|the tone)|translate (?:it|that)|turn (?:it|this) into|(?:roman )?urdu (?:mein|main|me)|(?:thoda |thora )?short karo|add (?:a |an )?(?:cta|question|line)|remove (?:the )?(?:offer|pitch|greeting))\b/i;
const choiceReply = /^(?:use |choose |pick |for )?(?:the )?(?:(?:first|second|third|fourth|fifth|last)(?: one| result| lead)?|(?:(?:lead|option|number|result|business) )?#?(\d{1,3})(?:st|nd|rd|th)?)(?: please)?[.!]?$/i;
const sendOnly = /^(?:(?:please|can you|could you|now)\s+)*(?:send|email|whatsapp|text|deliver|forward) (?:it|this|that|them|the (?:message|opener|draft)|this (?:message|draft))\b/i;

function choiceName(text: string, state: State) {
  const exact = text.trim().toLowerCase();
  return state.choosingOpener?.names?.find(name=>name.toLowerCase()===exact);
}

export function wantsOpener(message: string, state: State) {
  const s = message.trim().replaceAll("’","'");
  if (/^(?:cancel|stop|don't|do not|never mind|forget)\b/i.test(s)) return false;
  if (/\b(?:make|create|draft|write|generate) (?:me )?(?:a )?(?:list|report|table|spreadsheet) of\b/i.test(s)) return false;
  if (state.lastOpener && (revisionPattern.test(s) || sendOnly.test(s) ||
      /^(?:same (?:one )?for|now (?:do |for )(?:the )?(?:first|second|third|fourth|fifth|last|lead|\d)|do the same for|(?:switch|change) (?:it )?to (?:a |an )?(?:call|email|whatsapp)|(?:english|urdu|roman urdu|direct|formal|friendly)(?: please)?[.!]?$)/i.test(s))) return true;
  if ((state.lastOpener || state.lastResultIds?.length) && /^(?:write|draft|make) (?:one|it) for\b/i.test(s)) return true;
  if (state.choosingOpener && (choiceReply.test(s) || choiceName(s,state))) return true;
  if (/\b(?:leads?|list|businesses|contacts?|records?|results?) (?:with|without|that have|having)\b|\b(?:email|whatsapp) (?:address(?:es)?|numbers?)\b/i.test(s) && !/\b(?:opener|draft|write|compose)\b/i.test(s)) return false;
  return /\b(?:opener|opening (?:line|message)|first (?:message|contact email)|cold (?:email|message|dm|call script)|outreach (?:message|draft|copy))\b/i.test(s) ||
    /\b(?:write|draft|create|compose|generate|make|craft|prepare|suggest|give me|help me write)\b.{0,62}\b(?:message|email|pitch|call script|whatsapp|dm|text|outreach|intro)\b/i.test(s) ||
    /\b(?:message|msg|email|pitch)\s+(?:likh|bana|draft)(?:o| do)?\b/i.test(s) ||
    /\bwhat (?:should|can) I (?:say|write|text)\b/i.test(s);
}

const displaySelect = { id:true, name:true, category:true, city:true, website:true, phone:true, rating:true } as const;

function settings(text: string, base: Brief): Brief {
  const offer = text.match(/\b(?:offering|pitching|selling|promoting|to offer|to sell|to pitch|I (?:offer|provide|sell|do)|we (?:offer|provide|sell|do)|my offer is|offer:)\s+(.{2,180})/i)?.[1]
    ?.split(/\s+(?:in (?:English|Roman Urdu|Urdu|a (?:friendly|formal|direct) tone)|for (?:the )?(?:first|second|third|fourth|fifth) (?:lead|one))\b|[.;\n]/i)[0];
  return {
    channel: /\b(?:e-?mail)\b/i.test(text) ? "Email" : /\b(?:phone|call)\b/i.test(text) ? "Call" : /\b(?:whats\s?app|text|dm)\b/i.test(text) ? "WhatsApp" : base.channel,
    language: /\broman\s*urdu\b/i.test(text) ? "Roman Urdu" : /\burdu\b|اردو/i.test(text) ? "Urdu" : /\benglish\b/i.test(text) ? "English" : base.language,
    tone: /\b(?:friendly|warmer|warm|casual|less formal)\b/i.test(text) ? "Friendly" : /\b(?:direct|shorter|concise|brief|short)\b/i.test(text) ? "Direct" : /\b(?:professional|formal)\b/i.test(text) ? "Formal" : base.tone,
    offer: /\b(?:without|remove|drop|skip) (?:my |the |any )?(?:offer|pitch)\b/i.test(text) ? "" : offer ? plain(offer, 180) : base.offer,
  };
}

function namedTarget(text: string, decision: Decision) {
  // A planner-supplied name needs literal evidence in the user's message.
  const supplied = decision.businessName?.trim();
  if (supplied && text.toLowerCase().includes(supplied.toLowerCase())) return supplied;
  const quoted = /(?:^|\b(?:to|for|called|named)\s+)["“]([^"”\n]{2,120})["”]/i.exec(text);
  const raw = quoted?.[1] || text.match(/\bfor\s+(.+?)\s*$/i)?.[1] || text.match(/\bto\s+(?!offer\b|sell\b|pitch\b|introduce\b)(.+?)\s*$/i)?.[1] || "";
  const name = raw.split(/[,;!?\n]|\.$|\s+(?:offering|selling|pitching|promoting|about|in (?:English|Urdu|Roman Urdu|a |an )|on WhatsApp|with (?:a |an )|that |please|and (?:make|mention)|to (?:sell|offer|pitch))\b/i)[0].trim().replace(/^the (?:company|business|lead) (?:named |called )?/i,"");
  if (/^(?:(?:my |this |that |the |a |an |one |these |those |saved |top |best |new |last |selected |current |of |all )*(?:business(?:es)?|leads?|customers?|clients?|prospects?|company|one|them|this|it|him|her|me|us|whatsapp|email|call)|this|that|them|him|her|it|me|us)$/i.test(name)) return "";
  return name.slice(0,120);
}

export async function openerTurn(message: string, old: State, decision: Decision, organizationId: string, signal: AbortSignal, selection?: DraftRequest) {
  // Preserve any pending discovery request. Drafting never approves, proposes or starts a job.
  const state: State = { ...old };
  if (!selection && sendOnly.test(message.trim())) return {state,reply:"I can draft and revise messages here. Nothing was sent. Review the text and use Copy opener to take it to your messaging app.",tool:null};
  const prior = old.lastOpener;
  const {channel, tone, language, offer} = selection ?? settings(message, old.choosingOpener || prior || defaultBrief);
  const brief: Brief = {channel, tone, language, offer:plain(offer,180)};
  const ids = old.lastResultIds?.slice(0,5) || [];
  const reference = message.replace(/\bfirst[- ](?:contact|touch|message|email|impression|line)\b/ig, "");
  const match = positionPattern.exec(reference);
  const shortReply = old.choosingOpener ? choiceReply.exec(message.trim()) : null;
  const position = shortReply?.[1] ? Number(shortReply[1])-1 : match ? (match[2] ? Number(match[2])-1 :
    match[1].toLowerCase() === "last" ? ids.length-1 : ordinalWords.indexOf(match[1].toLowerCase())) : null;
  const refining = !!prior && !old.choosingOpener && revisionPattern.test(message.trim()) && !/\bfor\s+/i.test(message);
  const chosenName = choiceName(message,old);
  const target = chosenName || (refining ? "" : namedTarget(message,decision));
  const explicitName = target && !/^(?:the )?(?:(?:first|second|third|fourth|fifth|last)(?: (?:one|result|lead|business|company))?|(?:lead|number|option|business|result)?\s*#?\d{1,3}(?:st|nd|rd|th)?)(?:$| (?:in|with|and|who|from|that|using)\b)/i.test(target);
  const index = explicitName || refining ? null : position;
  let id: string | undefined;
  if (selection) {
    // Explicit result-card actions take precedence, even for a card from an earlier search.
    id = selection.businessId;
  } else if (index !== null && ids[index]) {
    id = ids[index];
  } else if (index === null && (refining || (!target && prior && !old.choosingOpener))) {
    id = prior?.businessId;
  } else if (index === null && !target && ids.length === 1) {
    id = ids[0];
  } else {
    const requested = index === null ? target : "";
    // Literal substring matching, with LIKE wildcard characters escaped.
    const escaped = requested.replace(/[\\%_]/g, "\\$&");
    const rows = await prisma.business.findMany({
      where: { organizationId, ...(requested ? { ...(chosenName && ids.length ? {id:{in:ids}} : {}), name: { contains: escaped, mode: "insensitive" as const } } :
        ids.length ? { id: { in: ids } } : {}) },
      select: displaySelect, take: 6, orderBy: [{ createdAt: "desc" },{ id: "asc" }],
    });
    if (!requested && ids.length) rows.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
    const exact = requested && rows.length <= 5 ? rows.filter(row=>row.name.toLowerCase()===requested.toLowerCase()) : [];
    if (index === null && (exact.length === 1 || rows.length === 1)) id = (exact[0] || rows[0]).id;
    else {
      delete state.lastOpener;
      if (!rows.length) {
        delete state.choosingOpener;
        return {state,reply: requested ? "I couldn’t match that name to a saved lead. Show your saved leads and choose Draft opener on the right business." : "I couldn’t find a saved lead here. Save a business first, then choose Draft opener.", tool:null};
      }
      const items = rows.slice(0,5);
      state.choosingOpener = {...brief, names:items.map(row=>row.name.slice(0,160))};
      state.lastResultIds = items.map(row=>row.id);
      const reply = index !== null && ids.length ? "That position isn’t in the current list. Which business should I use?" :
        "Which business should I write to? Pick Draft opener below or reply with a number from 1 to " + items.length + ".";
      return {state,reply,tool:{name:"openerChoices",result:{items},brief}};
    }
  }
  const lead = id ? await savedListing(organizationId,id) : null;
  if (!lead) {
    delete state.lastOpener;
    return {state,reply:"That lead is no longer in your workspace. Choose another saved business.",tool:null};
  }
  const previous = selection?.previous ?? (prior && prior.businessId === lead.id ? prior.text : "");
  const opener = await writeOpener(lead,brief,signal,previous,selection ? "" : message);
  state.lastOpener = { ...brief, businessId: lead.id, text: opener.text };
  delete state.choosingOpener;
  const reply = opener.channel === "Call" ? "Here’s a call opener for " : "Here’s a draft for ";
  return { state, reply:reply + opener.name + ".", tool:{name:"draftOpener",opener} };
}

