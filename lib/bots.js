// Crawlers and scrapers this site does not want. Honest crawlers obey robots.txt; the rest are refused in middleware.js.
// Search engines (Google, Bing, DuckDuckGo) and link-preview bots (WhatsApp, Facebook, X, LinkedIn, Slack) are NOT listed.

// AI training and data-harvesting crawlers
export const AI_CRAWLERS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot", "Google-Extended",
  "PerplexityBot", "Perplexity-User", "Bytespider", "Amazonbot", "Applebot-Extended", "Meta-ExternalAgent", "meta-externalfetcher",
  "cohere-ai", "cohere-training-data-crawler", "Diffbot", "ImagesiftBot", "Omgilibot", "Omgili", "Timpibot", "YouBot", "AI2Bot",
  "Ai2Bot-Dolma", "Scrapy", "Webzio", "FriendlyCrawler", "img2dataset", "PetalBot", "SemrushBot", "AhrefsBot", "MJ12bot", "DotBot",
  "DataForSeoBot", "BLEXBot", "Barkrowler", "ZoominfoBot"
];

// Command-line tools, scraping libraries and headless browsers that announce themselves
const TOOLS = [
  "curl/", "wget/", "python-requests", "python-urllib", "python-httpx", "aiohttp", "Go-http-client", "libwww-perl", "Java/", "okhttp",
  "scrapy", "HTTrack", "WebCopier", "WebZIP", "SiteSucker", "Teleport", "HeadlessChrome", "PhantomJS", "puppeteer", "playwright",
  "selenium", "node-fetch", "undici", "axios/", "got (", "colly", "Apache-HttpClient", "Mechanize", "Nutch", "Heritrix"
];

const BLOCK = [...AI_CRAWLERS, ...TOOLS].map((s) => s.toLowerCase());

/** True when the request says it is one of the crawlers or tools above, or sends no user agent at all. */
export function isBlockedBot(userAgent) {
  const ua = String(userAgent || "").toLowerCase().trim();
  if (!ua) return true;
  return BLOCK.some((b) => ua.includes(b));
}
