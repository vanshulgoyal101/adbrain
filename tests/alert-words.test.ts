import { describe, expect, it } from "vitest";
import { dailyResultsParams } from "@/lib/alerts/daily-results";
import { leadAlertParams } from "@/lib/alerts/lead-alerts";
import { resultsText } from "@/lib/alerts/reply-text";

// #3218: the words moved to the `alerts` message namespace; the sent text is recorded from before the move.
const ad = (o: object) => ({ name: "Ad", results: 0, spend: 0, clicks: 0, costPerResult: null, whatsappOpens: null, ...o }) as never;
const day = (campaigns: { whatsapp: boolean; ads: never[] }[], language: "en" | "hi") => dailyResultsParams({ businessName: "Biz", day: "2026-12-03", campaigns }, language);
const week = (language: "en" | "hi", total: number, ads: object) => resultsText({ language, total, real: 1, booked: 0, ...ads });
const lead = (language: "en" | "hi") => leadAlertParams("B", { id: "1", meta_lead_id: "1", full_name: null, phone: null, field_data: [], form_name: null, campaignName: null }, language);

describe("owner alert words", () => {
  it("daily results, English", () => {
    expect(day([{ whatsapp: false, ads: [ad({ results: 1, spend: 100 })] }], "en")).toEqual(["Biz","Thu 3 Dec","100","1","₹100 each","'Ad' (1 person)"]);
    expect(day([{ whatsapp: true, ads: [ad({ results: 3, spend: 900, name: "" })] }], "en")).toEqual(["Biz","Thu 3 Dec","900","3","₹300 each","'Unnamed ad' (3 people)"]);
    expect(day([{ whatsapp: true, ads: [ad({ spend: 50, clicks: 4, whatsappOpens: 5 })] }], "en")).toEqual(["Biz","Thu 3 Dec","50","0","none yet","'Ad' (5 WhatsApp taps)"]);
    expect(day([{ whatsapp: false, ads: [ad({ spend: 50, clicks: 1 })] }], "en")).toEqual(["Biz","Thu 3 Dec","50","0","none yet","'Ad' (1 click)"]);
  });
  it("daily results, Hindi", () => {
    expect(day([{ whatsapp: false, ads: [ad({ results: 1, spend: 100 })] }], "hi")).toEqual(["Biz","गुरु 3 दिस॰","100","1","₹100 प्रति व्यक्ति","'Ad' (1 व्यक्ति)"]);
    expect(day([{ whatsapp: true, ads: [ad({ results: 3, spend: 900, name: "" })] }], "hi")).toEqual(["Biz","गुरु 3 दिस॰","900","3","₹300 प्रति व्यक्ति","'बिना नाम का विज्ञापन' (3 लोग)"]);
    expect(day([{ whatsapp: true, ads: [ad({ spend: 50, clicks: 4, whatsappOpens: 5 })] }], "hi")).toEqual(["Biz","गुरु 3 दिस॰","50","0","अभी कोई नहीं","'Ad' (5 WhatsApp टैप)"]);
    expect(day([{ whatsapp: false, ads: [ad({ spend: 50, clicks: 9 })] }], "hi")).toEqual(["Biz","गुरु 3 दिस॰","50","0","अभी कोई नहीं","'Ad' (9 क्लिक)"]);
  });
  it("the week reply, English", () => {
    expect(week("en", 0, {})).toBe("No enquiries were logged in AdBrain in the last 7 days.");
    expect(week("en", 1, { spend: 1200, chats: 1, real_all: 1 })).toBe("Last 7 days: 1 enquiry, 1 real, 0 booked or customer. Ads so far: ₹1,200 spent, 1 chat, 1 real enquiry (₹1,200 each). Full details are in AdBrain.");
    expect(week("en", 4, { spend: 700, chats: 9, real_all: 2 })).toBe("Last 7 days: 4 enquiries, 1 real, 0 booked or customer. Ads so far: ₹700 spent, 9 chats, 2 real enquiries (₹350 each). Full details are in AdBrain.");
  });
  it("the week reply, Hindi", () => {
    expect(week("hi", 0, {})).toBe("पिछले 7 दिनों में AdBrain में कोई पूछताछ दर्ज नहीं हुई।");
    expect(week("hi", 1, { spend: 1200, chats: 1, real_all: 1 })).toBe("पिछले 7 दिनों में 1 पूछताछ: 1 असली, 0 बुक/ग्राहक। अब तक विज्ञापन: ₹1,200 खर्च, 1 चैट, 1 असली पूछताछ (₹1,200 प्रति असली)। पूरा ब्योरा AdBrain में देखें।");
    expect(week("hi", 4, { spend: 700, chats: 9, real_all: 2 })).toBe("पिछले 7 दिनों में 4 पूछताछ: 1 असली, 0 बुक/ग्राहक। अब तक विज्ञापन: ₹700 खर्च, 9 चैट, 2 असली पूछताछ (₹350 प्रति असली)। पूरा ब्योरा AdBrain में देखें।");
  });
  it("a lead alert with nothing given", () => {
    expect(lead("en")).toEqual(["B","not given","not given","not given","not given"]);
    expect(lead("hi")).toEqual(["B","नहीं दिया","नहीं दिया","नहीं दिया","नहीं दिया"]);
  });
});
