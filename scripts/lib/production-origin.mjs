// The canonical production host (#3658). adbrain.vanshul.com and www.adbrain.ca 308-redirect here, and
// probes that sign in or send Authorization must not follow a cross-host redirect, so they target it directly.
export const PRODUCTION_HOST = "adbrain.ca";
export const PRODUCTION_ORIGIN = `https://${PRODUCTION_HOST}`;
