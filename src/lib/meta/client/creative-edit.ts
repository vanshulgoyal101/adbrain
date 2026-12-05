import { MetaError } from "../errors";
import { CREATIVE_OPT_OUT_FORM } from "../creative-opt-out";
import { whatsappWelcomeMessage } from "./whatsapp-opening";

/** #775: the words an owner can change on a launched ad. Pictures and CTA come later (#744). */
export type AdCopyEdit = {
  headline?: string;
  message?: string;
  description?: string;
  whatsappGreeting?: { autofill: string; greeting: string };
};

export type StoredCreative = { name?: string; object_story_spec?: Record<string, unknown>; asset_feed_spec?: Record<string, unknown>; url_tags?: string };

/**
 * #775: the `adcreatives` form for an edited copy of a launched ad's creative. Starts from the
 * creative exactly as Meta stores it (images, 9:16 rules, Page and Instagram ids are kept) and
 * changes only the edited words, in whichever shape the ad was launched (single image or placement).
 */
export function editedCreativeForm(creative: StoredCreative, edit: AdCopyEdit): Record<string, string> {
  const text = (value: string | undefined) => value?.trim() || undefined;
  const headline = text(edit.headline), message = text(edit.message), description = text(edit.description);
  if (!headline && !message && !description && !edit.whatsappGreeting) throw new MetaError("Change at least one part of the ad before saving.");
  const welcome = edit.whatsappGreeting ? whatsappWelcomeMessage(edit.whatsappGreeting) : undefined;
  const name = (headline ?? creative.name ?? "AdBrain creative").slice(0, 90);
  // #2598: a website ad keeps its UTM tags, so visits after an edit still credit the campaign.
  const urlTags: Record<string, string> = creative.url_tags ? { url_tags: creative.url_tags } : {};
  if (creative.asset_feed_spec) {
    const feed = structuredClone(creative.asset_feed_spec) as Record<string, unknown> & { additional_data?: Record<string, unknown> };
    if (message) feed.bodies = [{ text: message }];
    if (headline) feed.titles = [{ text: headline }];
    if (description) feed.descriptions = [{ text: description }];
    if (welcome) {
      if (!feed.additional_data?.page_welcome_message) throw new MetaError("This ad has no WhatsApp message to change.");
      feed.additional_data = { ...feed.additional_data, page_welcome_message: welcome };
    }
    return { name, object_story_spec: JSON.stringify(creative.object_story_spec ?? {}), asset_feed_spec: JSON.stringify(feed), ...urlTags, ...CREATIVE_OPT_OUT_FORM };
  }
  const story = structuredClone(creative.object_story_spec ?? {}) as { link_data?: Record<string, unknown> };
  if (!story.link_data) throw new MetaError("This ad's format can't be edited in AdBrain yet.");
  if (message) story.link_data.message = message;
  if (headline) story.link_data.name = headline;
  if (description) story.link_data.description = description;
  if (welcome) {
    if (!story.link_data.page_welcome_message) throw new MetaError("This ad has no WhatsApp message to change.");
    story.link_data.page_welcome_message = welcome;
  }
  return { name, object_story_spec: JSON.stringify(story), ...urlTags, ...CREATIVE_OPT_OUT_FORM };
}

