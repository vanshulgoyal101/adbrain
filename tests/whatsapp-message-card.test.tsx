// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/app/(app)/brand/whatsapp-template-actions", () => ({ saveWhatsAppTemplate: save }));
import { WhatsAppMessageCard, WhatsAppPreview } from "@/components/whatsapp-message-card";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const suggested = {
  en: { greeting: "Hi! Thanks for messaging Solaride. Send this message and we'll reply here.", prefill: "Hi! I'd like a free solar site survey." },
  hi: { greeting: "नमस्ते! Solaride को मैसेज करने के लिए धन्यवाद।", prefill: "नमस्ते, मुझे मुफ़्त सर्वे चाहिए।" },
  hinglish: { greeting: "Namaste! Solaride ko message karne ke liye dhanyavaad.", prefill: "Namaste, mujhe free survey chahiye." },
  pa: { greeting: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ!", prefill: "ਮੈਨੂੰ ਜਾਣਕਾਰੀ ਚਾਹੀਦੀ ਹੈ।" },
};
const solaride = { greeting: "Hi! Thanks for messaging Solaride. This is your first step in getting free electricity.", opening: { kind: "prefill", prefill: "Can I get more info on this", callButton: true }, language: "en" };
const preview = () => screen.getByRole("figure", { name: "WhatsApp preview" });

beforeEach(() => { save.mockReset(); save.mockResolvedValue({ ok: true }); });

describe("WhatsApp message card (#840)", () => {
  it("starts from the suggested message and follows the language until the owner saves", () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} />);
    expect(screen.getByText("Suggested")).toBeInTheDocument();
    expect(within(preview()).getByText(suggested.en.greeting)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "hi" } });
    expect(within(preview()).getByText(suggested.hi.greeting)).toBeInTheDocument();
  });

  it("shows Solaride's saved message with Call now, and saves exactly what the preview shows", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={solaride} suggested={suggested} />);
    expect(screen.getByText("Your message")).toBeInTheDocument();
    expect(within(preview()).getByText("Call now")).toBeInTheDocument();
    expect(within(preview()).getByText("Can I get more info on this")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ businessId: "b1", template: solaride }));
    expect(await screen.findByText("Saved. New WhatsApp campaigns will use it.")).toBeInTheDocument();
  });

  // #1121: Quick questions have no pre-typed message, so AdBrain's welcome stops saying "Send this message".
  it("switches AdBrain's welcome to the questions wording and back, but never the owner's own words", () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} />);
    fireEvent.click(screen.getByLabelText("Quick questions"));
    expect(within(preview()).getByText("Hi! Thanks for messaging Solaride. Tap a question below and we'll reply here.")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("None"));
    expect(within(preview()).getByText(suggested.en.greeting)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Welcome message/), { target: { value: "Hi! Solaride here." } });
    fireEvent.click(screen.getByLabelText("Quick questions"));
    expect(within(preview()).getByText("Hi! Solaride here.")).toBeInTheDocument();
  });

  it("turns quick questions into tappable bubbles and drops the pre-typed message", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} />);
    fireEvent.click(screen.getByLabelText("Quick questions"));
    fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: "Free site survey" } });
    fireEvent.change(screen.getByLabelText("Question 2"), { target: { value: "Price for my home" } });
    expect(within(preview()).getByText("Price for my home")).toBeInTheDocument();
    expect(screen.queryByLabelText("Pre-typed message")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ businessId: "b1", template: expect.objectContaining({ opening: { kind: "ice_breakers", questions: ["Free site survey", "Price for my home"] } }) }));
  });

  it("editing a saved message says 'Unsaved changes' and keeps Reset (CPO, #840)", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={solaride} suggested={suggested} />);
    expect(screen.queryByRole("option", { name: "Auto (follows each ad)" })).toBeNull();
    fireEvent.change(screen.getByLabelText(/Welcome message/), { target: { value: "Hi! Solaride here." } });
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to suggested" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    expect(await screen.findByText("Your message")).toBeInTheDocument();
  });

  it("defaults to Auto until saved, and saves the words shown as English", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} />);
    expect(screen.getByLabelText("Language")).toHaveValue("auto");
    expect(screen.getByText(/Each campaign writes its message in its ad's language/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ businessId: "b1", template: expect.objectContaining({ language: "en", greeting: suggested.en.greeting }) }));
    expect(await screen.findByText("Your message")).toBeInTheDocument();
    expect(screen.getByLabelText("Language")).toHaveValue("en");
  });

  it("names the number Call now rings, and quick questions say there's no pre-typed message", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} firstOffer="Free solar site survey" callNumber={Promise.resolve("+91 ••••• 4842")} />);
    await act(async () => { fireEvent.click(screen.getByLabelText("Call now")); });
    expect(await screen.findByText("+91 ••••• 4842")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Quick questions"));
    expect(screen.getByText("Customers tap a question; there's no pre-typed message.")).toBeInTheDocument();
    expect(screen.getByLabelText("Question 1")).toHaveAttribute("placeholder", "e.g. Free solar site survey");
  });

  it("uses a neutral example when there's no short offer", () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} firstOffer={"x".repeat(60)} />);
    fireEvent.click(screen.getByLabelText("Quick questions"));
    expect(screen.getByLabelText("Question 1")).toHaveAttribute("placeholder", "e.g. What's the price?");
  });

  it("a failed save (network drop) keeps the card and the owner's words, and says to try again (#920)", async () => {
    save.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={solaride} suggested={suggested} />);
    fireEvent.change(screen.getByLabelText(/Welcome message/), { target: { value: "Hi! Solaride here." } });
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    expect(await screen.findByText("Couldn't save your WhatsApp message. Try again.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Welcome message/)).toHaveValue("Hi! Solaride here.");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  });

  it("shows a refusal next to the field it's about, and Reset goes back to the suggestion", async () => {
    save.mockResolvedValueOnce({ ok: false, field: "greeting", error: "\"guaranteed\": Meta often rejects this." });
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={solaride} suggested={suggested} />);
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("guaranteed");
    expect(screen.getByLabelText(/Welcome message/)).toHaveAttribute("aria-invalid", "true");
    // #976: the refusal renders before the save transition ends, while Reset is still disabled.
    const reset = screen.getByRole("button", { name: "Reset to suggested" });
    await waitFor(() => expect(reset).toBeEnabled());
    fireEvent.click(reset);
    await waitFor(() => expect(save).toHaveBeenLastCalledWith({ businessId: "b1", template: null }));
    expect(await screen.findByText("Suggested")).toBeInTheDocument();
    expect(within(preview()).getByText(suggested.en.greeting)).toBeInTheDocument();
  });

  // #905: suggested quick questions fill the empty boxes, follow the language until edited, and send nothing until saved.
  const questions = { en: ["Free site survey", "What's the price?", "Call me back"], hi: ["Free site survey", "कीमत क्या है?", "मुझे कॉल करें"],
    hinglish: ["Free site survey", "Price kya hai?", "Mujhe call karein"], pa: ["Free site survey", "ਕੀਮਤ ਕੀ ਹੈ?", "ਮੈਨੂੰ ਕਾਲ ਕਰੋ"] };
  const boxes = () => [1, 2, 3].map((n) => (screen.getByLabelText(`Question ${n}`) as HTMLInputElement).value);

  it("fills suggested quick questions, swaps them with the language, and saves only on Save (#905)", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} suggestedQuestions={questions} />);
    fireEvent.click(screen.getByLabelText("Quick questions"));
    expect(boxes()).toEqual(questions.en);
    expect(within(preview()).getByText("Call me back")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "hi" } });
    expect(boxes()).toEqual(questions.hi);
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save WhatsApp message" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ businessId: "b1",
      template: { greeting: suggested.hi.greeting, language: "hi", opening: { kind: "ice_breakers", questions: questions.hi } } }));
    // Once saved, they're the owner's questions: a later language switch leaves them alone.
    await screen.findByText("Saved. New WhatsApp campaigns will use it.");
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "pa" } });
    expect(boxes()).toEqual(questions.hi);
  });

  it("keeps the owner's own questions: an edit stops the language swap, and saved questions aren't replaced (#905)", () => {
    const { unmount } = render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} suggestedQuestions={questions} />);
    fireEvent.click(screen.getByLabelText("Quick questions"));
    fireEvent.change(screen.getByLabelText("Question 2"), { target: { value: "Price for my home" } });
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "hi" } });
    expect(boxes()).toEqual(["Free site survey", "Price for my home", "Call me back"]);
    unmount();
    const own = { greeting: "Hi!", language: "en", opening: { kind: "ice_breakers", questions: ["Roof check"] } };
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={own} suggested={suggested} suggestedQuestions={questions} />);
    expect(boxes()).toEqual(["Roof check", "", ""]);
  });
});


describe("WhatsApp preview (#847: what the customer's phone shows)", () => {
  const ad = { headline: "Free solar site survey in Mohali", imageUrl: null };
  it("puts the pre-typed message in the message box, quoting the ad the customer tapped", () => {
    render(<WhatsAppPreview businessName="Solaride" greeting="Hi! Solaride here." button="call" questions={[]} prefill="Can I get a free survey?" ad={ad} />);
    const phone = preview();
    expect(within(phone).getByText("Solaride")).toBeInTheDocument();
    expect(within(phone).getByText("Hi! Solaride here.")).toBeInTheDocument();
    expect(within(phone).getByText("Call now")).toBeInTheDocument();
    expect(within(phone).getByText("Can I get a free survey?")).toBeInTheDocument();
    expect(within(phone).getByText("Free solar site survey in Mohali")).toBeInTheDocument();
  });

  it("with quick questions, lists them to tap and leaves the message box empty", () => {
    render(<WhatsAppPreview businessName="Solaride" greeting="Tap a question below." button="questions" questions={["Price for my home?", "Call me back"]} prefill="" ad={ad} />);
    const phone = preview();
    expect(within(within(phone).getByRole("list", { name: "Questions to tap" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Price for my home?", "Call me back"]);
    expect(within(phone).queryByText("Free solar site survey in Mohali")).not.toBeInTheDocument();
    expect(phone).not.toHaveTextContent("Ready to send");
  });
});

describe("WhatsApp message card in Hindi (#1438)", () => {
  const words = { locale: "hi" as const, messages: hi.whatsappMessage };

  it("shows the card's labels, status and save result in Hindi", async () => {
    render(<WhatsAppMessageCard businessId="b1" businessName="Solaride" saved={null} suggested={suggested} words={words} callNumber={Promise.resolve("+91 ••••• 4842")} />);
    expect(screen.getByRole("heading", { name: "WhatsApp मैसेज" })).toBeInTheDocument();
    expect(screen.getByText("सुझाया गया")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "अपने-आप (हर विज्ञापन के हिसाब से)" })).toBeInTheDocument();
    expect(screen.getByRole("figure", { name: "WhatsApp झलक" })).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByLabelText("अभी कॉल करें")); });
    expect(await screen.findByText(/जो आपके पेज का WhatsApp है/)).toHaveTextContent("कॉल +91 ••••• 4842 पर आएँगी");
    fireEvent.click(screen.getByLabelText("झटपट सवाल"));
    expect(screen.getByLabelText("सवाल 1")).toHaveAttribute("placeholder", "जैसे: दाम क्या है?");
    expect(screen.getByLabelText("सवाल 2")).toHaveAttribute("placeholder", "ज़रूरी नहीं");
    fireEvent.click(screen.getByRole("button", { name: "WhatsApp मैसेज सेव करें" }));
    expect(await screen.findByText("सेव हो गया। नए WhatsApp कैंपेन इसी का इस्तेमाल करेंगे।")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "सुझाया गया मैसेज वापस लाएँ" })).toBeInTheDocument();
  });

  it("keeps the English words in the English messages", () => {
    expect(en.whatsappMessage.title).toBe("WhatsApp message");
    expect(Object.keys(hi.whatsappMessage)).toEqual(Object.keys(en.whatsappMessage));
  });
});
