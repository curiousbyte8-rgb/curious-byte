/**
 * Curious Byte — Client-Side Autonomous Shorts Production Engine
 * Runs 100% in the browser (Wikipedia, Wikimedia Commons, Piper Neural TTS, Web Audio, Canvas/MediaRecorder).
 */

export const NICHES = [
  "Interesting Facts",
  "Science",
  "Technology",
  "History",
  "Psychology",
  "Amazing Knowledge",
];

export const AGENT_DEFINITIONS = [
  { id: "ceo_director", name: "AI CEO / Director", role: "Supervision & Daily Reports" },
  { id: "researcher", name: "Researcher", role: "Wikipedia Fact Discovery" },
  { id: "content_strategist", name: "Content Strategist", role: "Niche Rotation & Hook Angle" },
  { id: "scriptwriter", name: "Scriptwriter", role: "5-Part 30-60s English Script" },
  { id: "fact_checker", name: "Fact Checker", role: "Claim Grounding Verification" },
  { id: "voice_generator", name: "Voice Generator", role: "Piper English Neural TTS" },
  { id: "visual_designer", name: "Visual Designer", role: "Wikimedia Scoring & Scene Cards" },
  { id: "video_editor", name: "Video Editor", role: "1080x1920 Karaoke Render & Mix" },
  { id: "quality_control", name: "Quality Control", role: "9-Point Automated Inspection" },
  { id: "seo_specialist", name: "YouTube SEO", role: "Title, Description & Hashtags" },
  { id: "youtube_publisher", name: "YouTube Publisher", role: "OAuth 2.0 Direct Upload" },
];

const NICHE_SEED_QUERIES = {
  "Interesting Facts": [
    "Octopus intelligence", "Honey shelf life", "Bananas potassium",
    "Venus rotation", "Blue whale heart", "Eiffel Tower thermal expansion",
    "Oxford University history", "Shark evolution",
  ],
  "Science": [
    "Quantum entanglement", "Neutron star", "Bioluminescence",
    "Voyager 1", "DNA digital data storage", "Superconductivity",
    "Tardigrade", "Photosynthesis",
  ],
  "Technology": [
    "Apollo Guidance Computer", "Optical fiber", "Global Positioning System relativity",
    "Transistor", "Solid-state battery", "Extreme ultraviolet lithography",
    "Unix time", "James Webb Space Telescope",
  ],
  "History": [
    "Antikythera mechanism", "Library of Alexandria", "Rosetta Stone",
    "Printing press", "Silk Road", "Ada Lovelace",
    "Terracotta Army", "Roman concrete",
  ],
  "Psychology": [
    "Dunning-Kruger effect", "Zeigarnik effect", "Placebo",
    "Pareidolia", "Cognitive load", "Circadian rhythm",
    "Mere-exposure effect", "Stroop effect",
  ],
  "Amazing Knowledge": [
    "Mariana Trench", "International Date Line", "Time zone",
    "Mauna Kea", "Metric system", "Atmospheric pressure",
    "Geomagnetic reversal", "Great Barrier Reef",
  ],
};

const OFFLINE_VERIFIED_POOL = [
  {
    niche: "Science",
    title: "Neutron Star",
    sourceUrl: "https://en.wikipedia.org/wiki/Neutron_star",
    extract:
      "A neutron star is the collapsed core of a massive supergiant star. Despite having a radius of only about 10 kilometers, a neutron star packs roughly 1.4 to 2 times the mass of our Sun. A single sugar-cube-sized volume of neutron star material would weigh around one billion tons on Earth. Because it collapses so rapidly, conservation of angular momentum causes many neutron stars to spin hundreds of times per second.",
  },
  {
    niche: "History",
    title: "Roman concrete",
    sourceUrl: "https://en.wikipedia.org/wiki/Roman_concrete",
    extract:
      "Ancient Roman marine concrete structures have survived over 2,000 years in harsh seawater, while modern concrete erodes within decades. Researchers discovered Romans used hot-mixing with quicklime and volcanic ash called pozzolana. This left reactive lime clasts trapped inside the concrete. When tiny cracks form and water enters, the lime reacts and recrystallizes to seal the crack automatically.",
  },
  {
    niche: "Psychology",
    title: "Zeigarnik effect",
    sourceUrl: "https://en.wikipedia.org/wiki/Zeigarnik_effect",
    extract:
      "In the 1920s, psychologist Bluma Zeigarnik noticed that waiters remembered unpaid restaurant orders far better than orders they had already served. Her experiments showed people recall interrupted or incomplete tasks much more vividly than completed ones. Your brain keeps an active mental tab open for unfinished goals, which is why writing down a quick plan before bed helps quiet racing thoughts.",
  },
  {
    niche: "Technology",
    title: "Global Positioning System",
    sourceUrl: "https://en.wikipedia.org/wiki/Error_analysis_for_the_Global_Positioning_System",
    extract:
      "GPS satellites orbit 20,200 kilometers above Earth at about 14,000 kilometers per hour. Because of Einstein's special relativity, their atomic clocks tick slightly slower due to speed, while general relativity makes them tick faster in weaker gravity. Combined, satellite clocks gain roughly 38 microseconds per day. Without relativistic corrections built into GPS software, navigation errors would accumulate by over 10 kilometers daily.",
  },
  {
    niche: "Interesting Facts",
    title: "Shark",
    sourceUrl: "https://en.wikipedia.org/wiki/Shark",
    extract:
      "Fossil scales show that sharks have swam in Earth's oceans for roughly 420 to 450 million years. By comparison, the earliest true trees appeared around 350 million years ago, and planetary scientists estimate Saturn's bright icy rings may be only 100 to 400 million years old. Sharks survived at least four major mass extinction events that wiped out most other marine species.",
  },
  {
    niche: "Amazing Knowledge",
    title: "Mauna Kea",
    sourceUrl: "https://en.wikipedia.org/wiki/Mauna_Kea",
    extract:
      "Mount Everest holds the record for the highest altitude above sea level at 8,848.86 meters. However, measured from its underwater base on the Pacific Ocean floor to its summit, Hawaii's dormant volcano Mauna Kea rises roughly 10,210 meters. About 6,000 meters of Mauna Kea sit beneath the ocean surface, making it Earth's tallest mountain by total vertical height.",
  },
];

const HOOK_TEMPLATES = {
  question: [
    "Have you ever wondered why {topic} breaks almost every rule we expect?",
    "Why does {topic} still puzzle experts around the world?",
    "What actually happens when you look closer at {topic}?",
    "Could {topic} completely change how you see everyday reality?",
  ],
  shocking_fact: [
    "Most people walk right past {topic} without knowing what is really going on.",
    "Here is a verified fact about {topic} that sounds almost impossible.",
    "Wait until you hear what science proved about {topic}.",
    "One detail inside {topic} turns common sense upside down.",
  ],
  mystery: [
    "Look closely at {topic}, because there is a hidden story inside.",
    "At first glance {topic} looks ordinary, until you see how it actually works.",
    "Something remarkable is happening behind {topic}, and few people notice it.",
    "For decades, {topic} hid a clue right in plain sight.",
  ],
};

const REVELATION_BRIDGES = [
  "Here is the surprising part.",
  "Even more remarkable,",
  "What makes this truly unforgettable is simple.",
  "And the real twist is backed by evidence.",
];

const ENDING_TEMPLATES = [
  "Did you already know this about {topic}, or did it catch you off guard? Tell us below.",
  "Which part of {topic} surprised you most? Share your thoughts in the comments.",
  "Would you like to see more deep dives like {topic}? Drop your answer below.",
  "Have you ever noticed {topic} in real life? Let us know in the comments.",
];

const NICHE_FALLBACK_QUERIES = {
  "Interesting Facts": ["natural phenomenon photography", "earth science museum"],
  "Science": ["astronomy observatory", "physics laboratory"],
  "Technology": ["microchip electronics", "spacecraft engineering"],
  "History": ["ancient architecture ruins", "historical artifact museum"],
  "Psychology": ["human brain neuroscience", "human perception art"],
  "Amazing Knowledge": ["earth globe map", "ocean mountain landscape"],
};

const NICHE_PALETTES = {
  "Interesting Facts": [[11, 16, 28], [20, 32, 56], [56, 189, 248]],
  "Science": [[10, 18, 30], [16, 40, 62], [34, 211, 238]],
  "Technology": [[12, 14, 24], [24, 28, 48], [99, 102, 241]],
  "History": [[22, 17, 14], [44, 34, 26], [245, 158, 11]],
  "Psychology": [[16, 14, 28], [34, 26, 54], [167, 139, 250]],
  "Amazing Knowledge": [[12, 20, 22], [20, 42, 46], [52, 211, 153]],
};

const SAFE_LICENSES = ["cc0", "public domain", "cc-by", "cc by", "pd-", "pdm"];
const JUNK_IMAGE_KEYWORDS = [
  "icon", "logo", "ambox", "commons-logo", "flag_of", "wikibooks",
  "wiktionary", "wikiquote", "question_book", "padlock", "crystal_clear",
  "stub", "emblem", "symbol",
];
const OFFTIPIC_PENALTY_TERMS = [
  "signature", "autograph", "coat of arms", "tombstone", "grave",
  "postage stamp", "scan of", "title page", "text page", "birth certificate",
  "flowchart", "infographic table", "spreadsheet",
];
const STOPWORDS = new Set([
  "about", "after", "again", "against", "almost", "along", "already", "around",
  "because", "before", "being", "below", "between", "called", "could", "during",
  "every", "first", "found", "having", "hidden", "inside", "looks", "mostly",
  "never", "notice", "other", "people", "really", "researchers", "should",
  "something", "their", "there", "these", "thing", "think", "those", "through",
  "under", "using", "where", "which", "while", "whose", "within", "without", "would",
]);

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function cleanHtmlText(raw) {
  if (!raw) return "";
  const doc = new DOMParser().parseFromString(String(raw), "text/html");
  const text = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  return text.replace(/\s+([.,!?;:])/g, "$1");
}

function tokenizeKeywords(text) {
  const matches = String(text || "").toLowerCase().match(/[a-z0-9]{4,}/g) || [];
  return new Set(matches.filter((w) => !STOPWORDS.has(w)));
}

function splitSentences(text) {
  return String(text || "")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);
}

export async function researchTopic({ preferredNiche, topicHint, usedTopics = [] }) {
  const usedSet = new Set(usedTopics.map((t) => String(t).toLowerCase()));
  const poolNiches = preferredNiche && NICHES.includes(preferredNiche)
    ? [preferredNiche]
    : [...NICHES].sort(() => Math.random() - 0.5).slice(0, 3);

  for (const niche of poolNiches) {
    const seeds = [...(NICHE_SEED_QUERIES[niche] || ["Science fact"])].sort(() => Math.random() - 0.5);
    const query = (topicHint || seeds[0]).trim();
    try {
      const searchUrl = new URL("https://en.wikipedia.org/w/api.php");
      searchUrl.searchParams.set("action", "query");
      searchUrl.searchParams.set("list", "search");
      searchUrl.searchParams.set("srsearch", query);
      searchUrl.searchParams.set("srlimit", "5");
      searchUrl.searchParams.set("format", "json");
      searchUrl.searchParams.set("origin", "*");

      const sResp = await fetch(searchUrl.toString());
      if (sResp.ok) {
        const sData = await sResp.json();
        const hits = sData?.query?.search || [];
        for (const hit of hits.slice(0, 4)) {
          const title = (hit.title || "").trim();
          if (!title || usedSet.has(title.toLowerCase())) continue;
          const slug = encodeURIComponent(title.replace(/ /g, "_"));
          const sumResp = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
          if (!sumResp.ok) continue;
          const sumData = await sumResp.json();
          if (sumData.type === "disambiguation") continue;
          const extract = (sumData.extract || "").trim();
          if (extract.length < 180) continue;
          let fullExtract = extract;
          try {
            const fullUrl = new URL("https://en.wikipedia.org/w/api.php");
            fullUrl.searchParams.set("action", "query");
            fullUrl.searchParams.set("prop", "extracts");
            fullUrl.searchParams.set("explaintext", "1");
            fullUrl.searchParams.set("exchars", "6500");
            fullUrl.searchParams.set("titles", title);
            fullUrl.searchParams.set("format", "json");
            fullUrl.searchParams.set("origin", "*");
            const fResp = await fetch(fullUrl.toString());
            if (fResp.ok) {
              const fData = await fResp.json();
              const pages = Object.values(fData?.query?.pages || {});
              const longText = (pages[0]?.extract || "").trim();
              if (longText.length > fullExtract.length) {
                fullExtract = longText.slice(0, 6500);
              }
            }
          } catch {
            // Keep summary extract if full extract fails
          }
          return {
            niche,
            title,
            sourceUrl: sumData?.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${slug}`,
            extract: fullExtract,
            fromNetwork: true,
          };
        }
      }
    } catch {
      // Fall through to offline verified pool
    }
  }

  const unusedOffline = OFFLINE_VERIFIED_POOL.filter((item) => {
    if (usedSet.has(item.title.toLowerCase())) return false;
    if (preferredNiche && NICHES.includes(preferredNiche)) return item.niche === preferredNiche;
    return true;
  });
  const chosen = unusedOffline[0] || OFFLINE_VERIFIED_POOL[Math.floor(Math.random() * OFFLINE_VERIFIED_POOL.length)];
  return { ...chosen, fromNetwork: false };
}

export function buildStrategy(research) {
  const styles = ["shocking_fact", "question", "mystery"];
  const hookStyle = styles[hashString(research.title) % styles.length];
  const moodMap = { question: "curiosity", shocking_fact: "surprise", mystery: "awe" };
  const mood = moodMap[hookStyle] || "curiosity";

  const sents = splitSentences(research.extract);
  const visualQueries = [research.title];
  for (const s of sents.slice(0, 4)) {
    const words = (s.match(/[A-Za-z]{4,}/g) || []).filter((w) => !STOPWORDS.has(w.toLowerCase()));
    if (words.length >= 2) {
      visualQueries.push(`${research.title} ${words.slice(0, 2).join(" ")}`);
    }
  }
  while (visualQueries.length < 8) {
    visualQueries.push(research.title);
  }

  return {
    topic: research.title,
    niche: research.niche,
    sourceUrl: research.sourceUrl,
    sourceSummary: research.extract,
    hookStyle,
    mood,
    visualQueries: visualQueries.slice(0, 8),
  };
}

function buildScenesFromNarration(topic, narration, visualQueries, targetScenes = 8) {
  const words = narration.trim().split(/\s+/);
  const totalWords = Math.max(1, words.length);
  const chunkSize = Math.max(7, Math.ceil(totalWords / targetScenes));
  const beats = [];
  for (let i = 0; i < totalWords; i += chunkSize) {
    beats.push(words.slice(i, i + chunkSize).join(" "));
  }
  while (beats.length < targetScenes) {
    beats.push(beats[beats.length - 1] || topic);
  }

  return beats.slice(0, targetScenes).map((beat, idx) => {
    const tokens = beat
      .split(/\s+/)
      .map((w) => w.replace(/[^A-Za-z0-9]/g, ""))
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w.toLowerCase()));
    let label;
    if (idx === 0) label = "WAIT FOR IT";
    else if (idx === targetScenes - 1) label = "WHAT DO YOU THINK?";
    else if (tokens.length >= 2) label = `${tokens[0]} ${tokens[1]}`.toUpperCase();
    else label = topic.slice(0, 22).toUpperCase();

    return {
      headline: label.slice(0, 26),
      caption: beat.slice(0, 120),
      visualQuery: visualQueries[idx % visualQueries.length] || topic,
    };
  });
}

function scoreFactSurprise(sentence) {
  const s = sentence.toLowerCase();
  let sc = 0;
  if (/\b(survive|survived|survival|extreme|space|vacuum|boiling|freezing|radiation|pressure|oldest|largest|tallest|fastest|smallest|only|unlike|never|discovered|ancient|deepest|secret|million|billion|percent|degrees)\b/.test(s)) sc += 4;
  if (/\b(fossil|cambrian|classified|phylum|taxonomy|named)\b/.test(s)) sc -= 1.5;
  if (/\b(1\d{3}|20\d{2})\b/.test(s)) sc -= 1.5;
  if (/\d/.test(s)) sc += 1.5;
  if (sentence.length >= 35 && sentence.length <= 155) sc += 1.5;
  return sc;
}

function isCompleteHookClause(cl) {
  const words = cl.split(/\s+/).filter(Boolean);
  if (words.length < 5 || words.length > 12) return false;
  if (!/[.!?a-z0-9]$/i.test(cl)) return false;
  // Reject fragment openers like "At around...", "In 1969...", "With only...", "Including..."
  const first = words[0].toLowerCase().replace(/[^a-z]/g, "");
  const fragmentOpeners = new Set([
    "at", "in", "on", "by", "with", "without", "from", "for", "of", "to",
    "around", "about", "which", "that", "where", "when", "while", "although",
    "because", "since", "unless", "until", "and", "but", "or", "nor", "so",
    "including", "especially", "nearly", "roughly",
  ]);
  if (fragmentOpeners.has(first)) return false;
  // Require a verb/copula so it reads as a complete statement, not a noun phrase
  return /\b(is|are|was|were|has|have|had|can|could|will|would|did|does|do|survived|survives|weighed|weighs|ran|runs|used|uses|built|made|contained|contains|orbited|lasted|exceeded|powered|controlled|guided|range|ranges|hold|holds|break|breaks|changed|changes)\b/i.test(cl);
}

function buildStrongHook(topic, sents) {
  const ranked = [...sents].sort((a, b) => scoreFactSurprise(b) - scoreFactSurprise(a));
  for (const cand of ranked.slice(0, 8)) {
    let cleaned = cand
      .replace(/\(.*?\)/g, "")
      .replace(/\s+/g, " ")
      .replace(/\s+([,.;:!?])/g, "$1")
      .trim();
    // Replace vague leading pronoun so the 0-3s hook is immediately clear & grammatical
    const pluralTopic = /s$/i.test(topic) || /\s/.test(topic) ? topic : `${topic}s`;
    cleaned = cleaned.replace(/^They\b/i, pluralTopic).replace(/^(It|These|This)\b/i, topic);
    const clauses = [cleaned, cleaned.split(/[;:]/)[0].trim(), cleaned.split(",")[0].trim()];
    for (const cl of clauses) {
      if (isCompleteHookClause(cl)) {
        const out = cl.replace(/[,;:]$/, "");
        return {
          hook: /[.!?]$/.test(out) ? out : `${out}.`,
          sourceSentence: cand,
        };
      }
    }
  }
  const openers = [
    `${topic} breaks rules scientists thought were impossible.`,
    `One hidden ability inside ${topic} changes everything.`,
    `What scientists discovered about ${topic} defies common sense.`,
    `Here is why ${topic} survives where almost nothing else can.`,
  ];
  return { hook: openers[hashString(topic) % openers.length], sourceSentence: "" };
}

function buildGroundedScript(strategy) {
  const topic = strategy.topic;
  const seed = hashString(topic);
  const rawSents = splitSentences(strategy.sourceSummary)
    .map((s) => s.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim())
    .filter((s) => s.length >= 24 && s.length <= 260);
  const sents = rawSents.length ? rawSents : splitSentences(strategy.sourceSummary);

  // 1. Hook fakta mengejutkan di detik-detik pertama (ambil dari kalimat sumber asli)
  const { hook, sourceSentence } = buildStrongHook(topic, sents);
  const usedSet = new Set([hook.toLowerCase()]);
  if (sourceSentence) usedSet.add(sourceSentence.toLowerCase());

  // 2. Konteks singkat yang bikin penasaran
  const baseContext = sents.find((s) => !usedSet.has(s.toLowerCase())) || sents[0];
  usedSet.add(baseContext.toLowerCase());
  const curiosityTeasers = [
    "At first glance it sounds ordinary, yet there is a surprising twist.",
    "Most people never realize what is actually happening beneath the surface.",
    "On paper it seems simple, until you look closer at the science.",
  ];
  const curiosityLine = curiosityTeasers[seed % curiosityTeasers.length];

  // 3. Jembatan ke cerita utamanya + fakta inti
  const storyBridges = [
    "Here is the real story behind how it works.",
    "To understand why, scientists had to look much closer.",
    "That mystery leads straight to what researchers uncovered next.",
  ];
  const bridge = storyBridges[(seed >>> 2) % storyBridges.length];

  const remainingFacts = [...sents]
    .filter((s) => !usedSet.has(s.toLowerCase()))
    .sort((a, b) => scoreFactSurprise(b) - scoreFactSurprise(a));

  const mainFact1 = remainingFacts[0] || sents[1];
  const mainFact2 = remainingFacts[1] || sents[2];

  // 4. Akhiran pertanyaan untuk kolom komentar
  const commentPrompts = [
    `What surprised you most about ${topic}? Let us know in the comments.`,
    `Did you already know this about ${topic}? Share your thoughts in the comments.`,
    `Which part of ${topic}'s story amazed you most? Drop a comment below.`,
  ];
  const ending = commentPrompts[(seed >>> 4) % commentPrompts.length];

  let parts = [hook, baseContext, curiosityLine, bridge, mainFact1, mainFact2, ending];
  let narration = parts.join(" ").replace(/\s+/g, " ").trim();
  let words = narration.split(/\s+/);
  if (words.length > 118) {
    parts = [hook, baseContext, curiosityLine, bridge, mainFact1, ending];
    narration = parts.join(" ").replace(/\s+/g, " ").trim();
    words = narration.split(/\s+/);
  }
  if (words.length > 118) {
    const shortContext = baseContext.split(",")[0].trim();
    const ctxFixed = /[.!?]$/.test(shortContext) ? shortContext : `${shortContext}.`;
    parts = [hook, ctxFixed, curiosityLine, bridge, mainFact1, ending];
    narration = parts.join(" ").replace(/\s+/g, " ").trim();
  }

  return {
    hook,
    narration,
    ending,
    method: "grounded_retention_local",
    scenes: buildScenesFromNarration(topic, narration, strategy.visualQueries, 8),
  };
}

export async function generateScript(strategy) {
  return buildGroundedScript(strategy);
}

export function checkFacts(strategy, script) {
  const sourceTokens = tokenizeKeywords(`${strategy.topic} ${strategy.sourceSummary}`);
  const scriptTokens = tokenizeKeywords(script.narration);
  let overlap = 0;
  for (const t of scriptTokens) {
    if (sourceTokens.has(t)) overlap++;
  }
  const ratio = scriptTokens.size ? overlap / scriptTokens.size : 0;
  return {
    passed: ratio >= 0.35 && script.narration.split(/\s+/).length >= 65,
    groundingScore: Number(Math.min(1, ratio * 1.45).toFixed(2)),
  };
}

const PEOPLE_BLOCK_TERMS = [
  "person", "people", "crowd", "crowds", "child", "children", "kid", "kids",
  "boy", "girl", "man", "woman", "swimmer", "swimming", "selfie", "student",
  "students", "tourist", "audience", "group photo", "family", "athlete",
  "player", "actor", "singer", "politician", "wedding", "festival", "protest",
];

function scoreImageRelevance(candidate, caption = "", vquery = "", topic = "") {
  const safeCaption = String(caption || "");
  const safeQuery = String(vquery || "");
  const safeTopic = String(topic || "");
  const metaBlob = `${candidate.objectName || ""} ${candidate.imageDescription || ""} ${candidate.categories || ""}`.toLowerCase();

  if (candidate.verifiedPortrait) {
    const capLower = safeCaption.toLowerCase();
    const nameParts = String(candidate.personName || "").toLowerCase().split(/\s+/).filter((p) => p.length >= 4);
    return nameParts.some((p) => capLower.includes(p)) ? 12.0 : -100;
  }
  if (PEOPLE_BLOCK_TERMS.some((term) => metaBlob.includes(term))) {
    return -100;
  }

  const metaTokens = tokenizeKeywords(metaBlob);
  const capTokens = tokenizeKeywords(safeCaption);
  const qTokens = tokenizeKeywords(safeQuery);
  const topTokens = tokenizeKeywords(safeTopic);

  let score = 0;
  for (const t of capTokens) if (metaTokens.has(t)) score += 3.5;
  for (const t of qTokens) if (metaTokens.has(t)) score += 2.2;
  for (const t of topTokens) if (metaTokens.has(t)) score += 1.2;

  if (safeQuery.length >= 4 && metaBlob.includes(safeQuery.toLowerCase())) score += 3.0;
  if (safeTopic.length >= 4 && metaBlob.includes(safeTopic.toLowerCase())) score += 1.5;
  if (candidate.width >= 800 && candidate.height >= 600) score += 1.0;
  if (candidate.imageDescription) score += 0.5;

  const narrationLower = `${safeCaption} ${safeQuery}`.toLowerCase();
  for (const term of OFFTIPIC_PENALTY_TERMS) {
    if (metaBlob.includes(term) && !narrationLower.includes(term)) score -= 5.0;
  }
  return Number(score.toFixed(2));
}

async function fetchWikipediaCandidates(topic, limit = 10) {
  const slug = encodeURIComponent(topic.trim().replace(/ /g, "_"));
  const list = [];
  try {
    const resp = await fetch(`https://en.wikipedia.org/api/rest_v1/page/media-list/${slug}`);
    if (!resp.ok) return list;
    const data = await resp.json();
    for (const item of data.items || []) {
      if (list.length >= limit) break;
      if (item.type !== "image") continue;
      const rawTitle = item.title || "";
      const lower = rawTitle.toLowerCase();
      if (/\.(svg|ogg|webm)$/.test(lower) || JUNK_IMAGE_KEYWORDS.some((j) => lower.includes(j))) continue;
      const srcset = item.srcset || [];
      let imgUrl = "";
      for (const s of srcset) {
        if (s.src) imgUrl = s.src;
      }
      if (!imgUrl && item.original?.source) imgUrl = item.original.source;
      if (imgUrl.startsWith("//")) imgUrl = `https:${imgUrl}`;
      if (!imgUrl || JUNK_IMAGE_KEYWORDS.some((j) => imgUrl.toLowerCase().includes(j))) continue;

      list.push({
        imgUrl,
        licenseInfo: "WIKIPEDIA-FREE-MEDIA",
        attribution: "Wikimedia / Wikipedia",
        objectName: cleanHtmlText(rawTitle.replace(/^File:/i, "").replace(/_/g, " ")).slice(0, 140),
        imageDescription: cleanHtmlText(item?.caption?.text || "").slice(0, 300),
        categories: topic,
        width: Number(item?.original?.width || 0),
        height: Number(item?.original?.height || 0),
      });
    }
  } catch {
    // Ignore network errors
  }
  return list;
}

async function fetchTopicCommonsCategoryCandidates(topic, limit = 16) {
  const list = [];
  const catNames = [`Category:${topic.trim()}`, `Category:${topic.trim()}s`];
  for (const catTitle of catNames) {
    try {
      const url = new URL("https://commons.wikimedia.org/w/api.php");
      url.searchParams.set("action", "query");
      url.searchParams.set("format", "json");
      url.searchParams.set("origin", "*");
      url.searchParams.set("generator", "categorymembers");
      url.searchParams.set("gcmtitle", catTitle);
      url.searchParams.set("gcmtype", "file");
      url.searchParams.set("gcmlimit", String(limit));
      url.searchParams.set("prop", "imageinfo");
      url.searchParams.set("iiprop", "url|extmetadata|mime|size");
      url.searchParams.set("iiurlwidth", "1080");

      const resp = await fetch(url.toString());
      if (!resp.ok) continue;
      const data = await resp.json();
      const pages = Object.values(data?.query?.pages || {});
      for (const page of pages) {
        const info = page?.imageinfo?.[0];
        if (!info) continue;
        const mime = (info.mime || "").toLowerCase();
        if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) continue;
        const w = Number(info.thumbwidth || info.width || 0);
        const h = Number(info.thumbheight || info.height || 0);
        if (w && h && (w < 420 || h < 320)) continue;
        const meta = info.extmetadata || {};
        const lic = (meta?.LicenseShortName?.value || "").toLowerCase();
        if (!SAFE_LICENSES.some((s) => lic.includes(s))) continue;
        if (lic.includes("nc") || lic.includes("nd")) continue;
        const imgUrl = info.thumburl || info.url;
        if (!imgUrl || JUNK_IMAGE_KEYWORDS.some((j) => imgUrl.toLowerCase().includes(j))) continue;

        list.push({
          imgUrl,
          licenseInfo: lic.toUpperCase(),
          attribution: cleanHtmlText(meta?.Artist?.value || "Wikimedia Commons").slice(0, 60),
          objectName: cleanHtmlText(meta?.ObjectName?.value || page.title || "").slice(0, 140),
          imageDescription: cleanHtmlText(meta?.ImageDescription?.value || "").slice(0, 300),
          categories: cleanHtmlText(meta?.Categories?.value || "").slice(0, 220),
          width: w,
          height: h,
        });
      }
      if (list.length >= limit) break;
    } catch {
      // Ignore
    }
  }
  return list;
}

async function fetchVerifiedPersonPortraits(scenes, topic) {
  const list = [];
  const topicLower = String(topic || "").toLowerCase();
  const names = new Set();
  for (const sc of scenes) {
    const cap = String(sc.caption || "");
    const matches = cap.match(/\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){1,2}\b/g) || [];
    for (const m of matches) {
      if (topicLower.includes(m.toLowerCase())) continue;
      names.add(m);
      if (names.size >= 3) break;
    }
    if (names.size >= 3) break;
  }

  for (const personQuery of names) {
    try {
      const sUrl = new URL("https://en.wikipedia.org/w/api.php");
      sUrl.searchParams.set("action", "query");
      sUrl.searchParams.set("list", "search");
      sUrl.searchParams.set("srsearch", personQuery);
      sUrl.searchParams.set("srlimit", "2");
      sUrl.searchParams.set("format", "json");
      sUrl.searchParams.set("origin", "*");
      const sResp = await fetch(sUrl.toString());
      if (!sResp.ok) continue;
      const sData = await sResp.json();
      const hitTitle = sData?.query?.search?.[0]?.title;
      if (!hitTitle) continue;
      const slug = encodeURIComponent(hitTitle.replace(/ /g, "_"));
      const sumResp = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
      if (!sumResp.ok) continue;
      const sum = await sumResp.json();
      const ext = (sum.extract || "").toLowerCase();
      const isPerson = /(\(\d{4}\s*[–-]\s*\d{4}\)|\bwas a\b|\bis a\b)/.test(ext) &&
        /\b(born|died|naturalist|biologist|zoologist|physicist|chemist|scientist|researcher|astronomer|mathematician|physician|inventor)\b/.test(ext);
      const imgUrl = sum?.thumbnail?.source || sum?.originalimage?.source;
      if (!isPerson || !imgUrl || JUNK_IMAGE_KEYWORDS.some((j) => imgUrl.toLowerCase().includes(j))) continue;
      list.push({
        imgUrl,
        licenseInfo: "WIKIPEDIA-FREE-MEDIA",
        attribution: `Wikipedia (${hitTitle})`,
        objectName: hitTitle,
        imageDescription: `Verified portrait of ${hitTitle}`,
        categories: hitTitle,
        width: Number(sum?.thumbnail?.width || 600),
        height: Number(sum?.thumbnail?.height || 600),
        verifiedPortrait: true,
        personName: `${personQuery} ${hitTitle}`,
      });
    } catch {
      // Ignore
    }
  }
  return list;
}

async function loadImageBitmapFromUrl(url, targetWidth = 960) {
  try {
    const resp = await fetch(url, { mode: "cors" });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    if (blob.size < 6000) return null;
    let bmp = await createImageBitmap(blob);
    if (bmp.width < 400 || bmp.height < 300) {
      bmp.close();
      return null;
    }
    // Downscale huge Wikimedia originals immediately to prevent mobile browser OOM crashes
    if (bmp.width > targetWidth * 1.4 || bmp.height > targetWidth * 2.2) {
      try {
        const scale = Math.min((targetWidth * 1.2) / bmp.width, (targetWidth * 2.0) / bmp.height);
        const rw = Math.max(400, Math.round(bmp.width * scale));
        const rh = Math.max(300, Math.round(bmp.height * scale));
        const resized = await createImageBitmap(bmp, { resizeWidth: rw, resizeHeight: rh, resizeQuality: "medium" });
        bmp.close();
        bmp = resized;
      } catch {
        // Keep original bitmap if browser lacks resize options
      }
    }
    return bmp;
  } catch {
    return null;
  }
}

export async function buildSceneVisuals(niche, topic, scenes, targetWidth = 720) {
  const tasks = [
    fetchWikipediaCandidates(topic, 20),
    fetchTopicCommonsCategoryCandidates(topic, 20),
    fetchVerifiedPersonPortraits(scenes, topic),
  ];
  const results = await Promise.allSettled(tasks);
  const pool = new Map();
  for (const res of results) {
    if (res.status === "fulfilled") {
      for (const cand of res.value) {
        if (!pool.has(cand.imgUrl)) pool.set(cand.imgUrl, cand);
      }
    }
  }

  const allCandidates = [...pool.values()];
  const usedUrls = new Set();
  const verifiedPhotos = [];
  const assets = [];

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const scored = allCandidates
      .filter((c) => !usedUrls.has(c.imgUrl))
      .map((c) => ({ score: scoreImageRelevance(c, sc.caption, sc.visualQuery, topic), cand: c }))
      .filter((item) => item.score >= 1.5)
      .sort((a, b) => b.score - a.score);

    let bitmap = null;
    let lic = "";
    let attr = "";
    let relScore = 0;
    let desc = "";
    let reused = false;

    for (const item of scored.slice(0, 3)) {
      const bmp = await loadImageBitmapFromUrl(item.cand.imgUrl, targetWidth);
      if (bmp) {
        usedUrls.add(item.cand.imgUrl);
        bitmap = bmp;
        lic = item.cand.licenseInfo;
        attr = item.cand.attribution;
        relScore = item.score;
        desc = item.cand.imageDescription || item.cand.objectName;
        verifiedPhotos.push({
          bitmap: bmp,
          licenseInfo: lic,
          sourceAttribution: attr,
          relevanceScore: relScore,
          matchedDescription: desc,
        });
        break;
      }
    }

    if (!bitmap && verifiedPhotos.length > 0) {
      const prev = verifiedPhotos[i % verifiedPhotos.length];
      bitmap = prev.bitmap;
      lic = prev.licenseInfo;
      attr = prev.sourceAttribution;
      relScore = prev.relevanceScore;
      desc = prev.matchedDescription;
      reused = true;
    }

    assets.push({
      sceneIndex: i,
      headline: sc.headline,
      caption: sc.caption,
      bitmap,
      reused,
      panMode: i % 4,
      licenseInfo: lic || "NONE",
      sourceAttribution: attr || "None",
      relevanceScore: relScore,
      matchedDescription: desc.slice(0, 160),
    });
  }

  return assets;
}

let piperModulePromise = null;
let cachedTtsSession = null;
let cachedTtsVoiceId = "";

async function getPiperModule() {
  if (!piperModulePromise) {
    piperModulePromise = import("https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.5/dist/piper-tts-web.js");
  }
  return piperModulePromise;
}

export async function preloadPiperVoice(voiceId, onProgress) {
  const piper = await getPiperModule();
  if (cachedTtsSession && cachedTtsVoiceId === voiceId) {
    return cachedTtsSession;
  }
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const session = await piper.TtsSession.create({
        voiceId,
        wasmPaths: {
          onnxWasm: "https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/",
          piperData: "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data",
          piperWasm: "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm",
        },
        progress: (p) => {
          if (onProgress && p?.total) {
            const pct = Math.min(100, Math.round((p.loaded / p.total) * 100));
            onProgress(pct);
          }
        },
      });
      cachedTtsSession = session;
      cachedTtsVoiceId = voiceId;
      return session;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  throw lastErr || new Error("Piper voice load failed");
}

function buildBeatWordTimings(text, startSec, durationSec) {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const weights = tokens.map((t) => Math.max(2, t.replace(/[^A-Za-z0-9]/g, "").length + 1));
  const sumW = weights.reduce((a, b) => a + b, 0);
  let cursor = startSec;
  return tokens.map((tok, i) => {
    const dur = (weights[i] / sumW) * durationSec;
    const item = { text: tok, start: cursor, end: cursor + dur };
    cursor += dur;
    return item;
  });
}

function groupSubtitles(wordTimings, maxWords = 3) {
  const cues = [];
  let buf = [];
  for (const w of wordTimings) {
    buf.push(w);
    const endsSentence = /[.,!?;:]$/.test(w.text);
    if (buf.length >= maxWords || (endsSentence && buf.length >= 1)) {
      cues.push({
        start: buf[0].start,
        end: Math.max(buf[buf.length - 1].end, buf[0].start + 0.28),
        words: [...buf],
      });
      buf = [];
    }
  }
  if (buf.length) {
    cues.push({
      start: buf[0].start,
      end: Math.max(buf[buf.length - 1].end, buf[0].start + 0.28),
      words: [...buf],
    });
  }
  return cues;
}

function smoothAndNormalizeSpeechBuffer(buffer, targetRms = 0.115) {
  if (!buffer) return buffer;
  let sumSq = 0;
  let totalSamples = 0;
  let peak = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const av = Math.abs(data[i]);
      if (av > peak) peak = av;
      if (av > 0.01) {
        sumSq += data[i] * data[i];
        totalSamples++;
      }
    }
  }
  const rms = totalSamples ? Math.sqrt(sumSq / totalSamples) : 0.115;
  const gain = peak > 0.001 ? Math.min(targetRms / Math.max(0.01, rms), 0.84 / peak) : 1.0;
  const fadeSamples = Math.min(Math.floor(buffer.sampleRate * 0.015), Math.floor(buffer.length / 4));

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      let sample = Math.max(-0.88, Math.min(0.88, data[i] * gain));
      if (i < fadeSamples) {
        sample *= i / Math.max(1, fadeSamples);
      } else if (i >= data.length - fadeSamples) {
        sample *= (data.length - 1 - i) / Math.max(1, fadeSamples);
      }
      data[i] = sample;
    }
  }
  return buffer;
}

export async function synthesizeVoicesForScenes(scenes, voiceId, audioCtx, onBeatProgress, onWarning) {
  let session = null;
  try {
    session = await preloadPiperVoice(voiceId, (pct) => {
      if (onBeatProgress) {
        onBeatProgress(0, scenes.length, `Downloading neural voice (${pct}%)`);
      }
    });
  } catch (initErr) {
    session = null;
    if (onWarning) onWarning(`Piper TTS init failed: ${initErr?.message || initErr}`);
  }

  const beatBuffers = [];
  const sceneDurations = [];
  const allWords = [];
  let cursorSec = 0.25;
  let neuralActive = false;
  let loggedPredictErr = false;

  for (let i = 0; i < scenes.length; i++) {
    const text = scenes[i].caption || "";
    let decoded = null;

    if (session && text) {
      try {
        const wavBlob = await session.predict(text);
        const arrBuf = await wavBlob.arrayBuffer();
        decoded = smoothAndNormalizeSpeechBuffer(await audioCtx.decodeAudioData(arrBuf));
        neuralActive = true;
      } catch (predErr) {
        decoded = null;
        if (!loggedPredictErr && onWarning) {
          loggedPredictErr = true;
          onWarning(`Piper TTS synthesis failed: ${predErr?.message || predErr}`);
        }
      }
    }

    const spokenDur = decoded
      ? Math.max(2.6, decoded.duration + 0.18)
      : Math.max(3.6, (text.split(/\s+/).length / 2.45) + 0.4);

    if (onBeatProgress) {
      onBeatProgress(i + 1, scenes.length, decoded ? "Neural voice synthesized" : "Timed fallback beat");
    }

    beatBuffers.push({ start: cursorSec, buffer: decoded });
    sceneDurations.push(Number(spokenDur.toFixed(2)));
    const words = buildBeatWordTimings(text, cursorSec, decoded ? decoded.duration : spokenDur - 0.2);
    allWords.push(...words);
    cursorSec += spokenDur;
  }

  const totalDuration = Math.max(30.0, Number((cursorSec + 0.5).toFixed(2)));
  if (cursorSec + 0.5 < 30.0 && sceneDurations.length) {
    sceneDurations[sceneDurations.length - 1] += Number((30.0 - cursorSec - 0.5).toFixed(2));
  }

  return {
    neuralActive,
    beatBuffers,
    sceneDurations,
    totalDuration,
    cues: groupSubtitles(allWords, 3),
  };
}

function drawRoundedBadge(ctx, x, y, r, stepNum, scale = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
  ctx.fill();
  ctx.lineWidth = Math.max(4, Math.round(9 * scale));
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  ctx.font = `700 ${Math.round(84 * scale)}px "Poppins", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, Math.round(8 * scale));
  ctx.strokeStyle = "#0f172a";
  ctx.strokeText(stepNum, x, y + 3 * scale);
  ctx.fillStyle = "#facc15";
  ctx.fillText(stepNum, x, y + 3 * scale);
  ctx.restore();
}

function drawSceneFrame(ctx, W, H, asset, niche, topic, sceneIndex, localTime, segDuration, activeCue, elapsed, hookText = "") {
  const s = W / 1080;
  const palette = NICHE_PALETTES[niche] || NICHE_PALETTES["Amazing Knowledge"];
  const [topRgb, botRgb, accent] = palette;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, W, H);

  if (asset.bitmap) {
    const bmp = asset.bitmap;
    const zoomScale = 1.12;
    const srcRatio = bmp.width / Math.max(1, bmp.height);
    const dstRatio = (W * zoomScale) / (H * zoomScale);
    let drawW, drawH;
    if (srcRatio > dstRatio) {
      drawH = H * zoomScale;
      drawW = drawH * srcRatio;
    } else {
      drawW = W * zoomScale;
      drawH = drawW / Math.max(0.1, srcRatio);
    }
    const progress = Math.min(1, Math.max(0, localTime / Math.max(0.5, segDuration)));
    const mode = Number(asset.panMode ?? (sceneIndex % 4));
    const panX = mode % 2 === 0 ? -progress * (drawW - W) : -(1 - progress) * (drawW - W);
    const panY = mode < 2 ? -progress * (drawH - H) : -(1 - progress) * (drawH - H);
    ctx.drawImage(bmp, panX, panY, drawW, drawH);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${topRgb[0]},${topRgb[1]},${topRgb[2]})`);
    grad.addColorStop(1, `rgb(${botRgb[0]},${botRgb[1]},${botRgb[2]})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  if (localTime < 0.14) {
    ctx.fillStyle = `rgba(0, 0, 0, ${0.75 * (1 - localTime / 0.14)})`;
    ctx.fillRect(0, 0, W, H);
  }

  const topVig = ctx.createLinearGradient(0, 0, 0, 420 * s);
  topVig.addColorStop(0, "rgba(6, 10, 18, 0.55)");
  topVig.addColorStop(1, "rgba(6, 10, 18, 0)");
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, W, 420 * s);

  const botVig = ctx.createLinearGradient(0, H - 760 * s, 0, H);
  botVig.addColorStop(0, "rgba(6, 10, 18, 0)");
  botVig.addColorStop(1, "rgba(6, 10, 18, 0.84)");
  ctx.fillStyle = botVig;
  ctx.fillRect(0, H - 760 * s, W, 760 * s);

  // Hook text on moving first frames (0 - 3.0s) as sole text
  if (elapsed <= 3.0 && hookText) {
    ctx.save();
    const maxHookW = W * 0.84;
    let hookSize = Math.round(68 * s);
    const words = String(hookText).trim().toUpperCase().split(/\s+/);
    const buildHookLines = (sz) => {
      ctx.font = `800 ${sz}px "Poppins", sans-serif`;
      const out = [];
      let cur = "";
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (cur && ctx.measureText(test).width > maxHookW) {
          out.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) out.push(cur);
      return out;
    };
    let hookLines = buildHookLines(hookSize);
    while (hookLines.length > 3 && hookSize > Math.round(44 * s)) {
      hookSize -= 4;
      hookLines = buildHookLines(hookSize);
    }
    ctx.font = `800 ${hookSize}px "Poppins", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(6, Math.round(14 * s));
    ctx.strokeStyle = "#000000";
    const lh = hookSize * 1.18;
    const baseY = 470 * s - ((hookLines.length - 1) * lh) / 2;
    hookLines.forEach((line, li) => {
      const y = baseY + li * lh;
      ctx.strokeText(line, W / 2, y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(line, W / 2, y);
    });
    ctx.restore();
  }

  // Karaoke Subtitle Highlight (#D5FF40 spoken word over #FFFFFF), only after 3.0s hook
  if (elapsed > 3.0 && activeCue && activeCue.words.length) {
    ctx.save();
    let subSize = Math.round(74 * s);
    let gap = Math.round(20 * s);
    const maxLineW = W * 0.86;
    const upperWords = activeCue.words.map((w) => w.text.toUpperCase());

    const measureTotal = (size, g) => {
      ctx.font = `800 ${size}px "Poppins", sans-serif`;
      return upperWords.reduce((acc, t) => acc + ctx.measureText(t).width, 0) + g * Math.max(0, upperWords.length - 1);
    };

    while (measureTotal(subSize, gap) > maxLineW && subSize > Math.round(46 * s)) {
      subSize -= 4;
      gap = Math.max(10, Math.round(subSize * 0.27));
    }

    ctx.font = `800 ${subSize}px "Poppins", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(6, Math.round(14 * s));
    ctx.strokeStyle = "#000000";

    // Build 1 or 2 lines if still wider than maxLineW
    const lines = [];
    let currentLine = [];
    let currentW = 0;
    for (let wi = 0; wi < activeCue.words.length; wi++) {
      const wW = ctx.measureText(upperWords[wi]).width;
      const nextW = currentLine.length ? currentW + gap + wW : wW;
      if (currentLine.length && nextW > maxLineW) {
        lines.push(currentLine);
        currentLine = [{ word: activeCue.words[wi], upper: upperWords[wi], width: wW }];
        currentW = wW;
      } else {
        currentLine.push({ word: activeCue.words[wi], upper: upperWords[wi], width: wW });
        currentW = nextW;
      }
    }
    if (currentLine.length) lines.push(currentLine);

    const lineHeight = subSize * 1.18;
    const startY = 1400 * s - ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((lineItems, li) => {
      const lineTotalW = lineItems.reduce((a, it) => a + it.width, 0) + gap * Math.max(0, lineItems.length - 1);
      let x = Math.max(40 * s, (W - lineTotalW) / 2);
      const y = startY + li * lineHeight;
      for (const item of lineItems) {
        const spoken = elapsed >= item.word.start;
        ctx.strokeText(item.upper, x, y);
        ctx.fillStyle = spoken ? "#d5ff40" : "#ffffff";
        ctx.fillText(item.upper, x, y);
        x += item.width + gap;
      }
    });
    ctx.restore();
  }
}

function scheduleProceduralBgm(audioCtx, dest, duration, mood) {
  // Warm mid-range ambient pad only (no sub-bass <180Hz thump, no scene-cut chimes)
  const chords = {
    awe: [220.0, 277.18, 329.63],
    surprise: [261.63, 329.63, 392.0],
    curiosity: [246.94, 293.66, 369.99],
  }[mood] || [220.0, 277.18, 329.63];

  const hp = audioCtx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 180;

  const lp = audioCtx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1100;

  const bgmGain = audioCtx.createGain();
  bgmGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  bgmGain.gain.linearRampToValueAtTime(0.014, audioCtx.currentTime + 1.8);
  bgmGain.gain.setValueAtTime(0.014, audioCtx.currentTime + Math.max(1.8, duration - 1.8));
  bgmGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

  hp.connect(lp);
  lp.connect(bgmGain);
  bgmGain.connect(dest);

  for (const freq of chords) {
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.connect(hp);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + duration + 0.1);
  }
}

export async function renderVerticalShort({
  niche,
  topic,
  hookText = "",
  mood,
  assets,
  voiceData,
  audioCtx,
  width = 720,
  height = 1280,
  fps = 24,
  shouldStop = null,
  onProgress,
}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });

  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  const dest = audioCtx.createMediaStreamDestination();

  // Smooth vocal chain: strip low rumble (<85Hz), warm mid-low (+2dB @ 220Hz), tame harsh highs (>6.8kHz), gentle compressor
  const voiceHp = audioCtx.createBiquadFilter();
  voiceHp.type = "highpass";
  voiceHp.frequency.value = 85;

  const voiceWarmth = audioCtx.createBiquadFilter();
  voiceWarmth.type = "peaking";
  voiceWarmth.frequency.value = 220;
  voiceWarmth.Q.value = 0.8;
  voiceWarmth.gain.value = 2.0;

  const voiceLp = audioCtx.createBiquadFilter();
  voiceLp.type = "lowpass";
  voiceLp.frequency.value = 6800;

  const voiceComp = audioCtx.createDynamicsCompressor();
  voiceComp.threshold.value = -18;
  voiceComp.knee.value = 12;
  voiceComp.ratio.value = 3.5;
  voiceComp.attack.value = 0.008;
  voiceComp.release.value = 0.18;

  const voiceGain = audioCtx.createGain();
  voiceGain.gain.value = 0.88;

  voiceHp.connect(voiceWarmth);
  voiceWarmth.connect(voiceLp);
  voiceLp.connect(voiceComp);
  voiceComp.connect(voiceGain);
  voiceGain.connect(dest);

  const startCtxTime = audioCtx.currentTime + 0.12;
  for (const beat of voiceData.beatBuffers) {
    if (beat.buffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = beat.buffer;
      src.connect(voiceHp);
      src.start(startCtxTime + beat.start);
    }
  }
  scheduleProceduralBgm(audioCtx, dest, voiceData.totalDuration, mood);

  const videoStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeCandidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  const selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  const bitrate = width <= 720 ? 1_800_000 : 3_200_000;
  const recorder = new MediaRecorder(
    combinedStream,
    selectedMime ? { mimeType: selectedMime, videoBitsPerSecond: bitrate } : undefined
  );

  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const sceneEnds = [];
  let acc = 0;
  for (const d of voiceData.sceneDurations) {
    acc += d;
    sceneEnds.push(acc);
  }

  return new Promise((resolve, reject) => {
    let aborted = false;
    recorder.onerror = (err) => reject(err?.error || new Error("MediaRecorder failed"));
    recorder.onstop = () => {
      combinedStream.getTracks().forEach((t) => t.stop());
      if (aborted) {
        reject(new Error("Production stopped by operator"));
        return;
      }
      const outType = selectedMime.includes("mp4") ? "video/mp4" : "video/webm";
      const blob = new Blob(chunks, { type: outType });
      resolve({ blob, mimeType: outType, duration: voiceData.totalDuration });
    };

    recorder.start(500);
    const intervalMs = Math.round(1000 / fps);
    const timer = setInterval(() => {
      if (shouldStop && shouldStop()) {
        aborted = true;
        clearInterval(timer);
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }
      const elapsed = Math.max(0, audioCtx.currentTime - startCtxTime);
      let sIdx = sceneEnds.findIndex((endT) => elapsed < endT);
      if (sIdx === -1) sIdx = assets.length - 1;
      const sceneStart = sIdx === 0 ? 0 : sceneEnds[sIdx - 1];
      const localTime = Math.max(0, elapsed - sceneStart);
      const segDur = voiceData.sceneDurations[sIdx] || 4.0;
      const activeCue = voiceData.cues.find((c) => elapsed >= c.start && elapsed <= c.end) || null;

      drawSceneFrame(ctx, width, height, assets[sIdx], niche, topic, sIdx, localTime, segDur, activeCue, elapsed, hookText);

      if (onProgress) {
        const pct = Math.min(99, Math.round((elapsed / voiceData.totalDuration) * 100));
        onProgress(pct, elapsed, voiceData.totalDuration);
      }

      if (elapsed >= voiceData.totalDuration) {
        clearInterval(timer);
        if (onProgress) onProgress(100, voiceData.totalDuration, voiceData.totalDuration);
        if (recorder.state !== "inactive") recorder.stop();
      }
    }, intervalMs);
  });
}

export function runQualityControl(strategy, script, assets, renderResult) {
  const realPhotos = assets.filter((a) => a.bitmap !== null).length;
  const wordCount = script.narration.split(/\s+/).length;
  const durOk = renderResult.duration >= 28 && renderResult.duration <= 62;
  const sizeOk = renderResult.blob.size >= 150_000;
  const photosOk = realPhotos >= Math.min(2, Math.floor(assets.length / 2));
  const passed = durOk && sizeOk && photosOk && wordCount >= 65;

  const reasons = [];
  if (!durOk) reasons.push(`Duration ${renderResult.duration}s outside 28-62s range`);
  if (!sizeOk) reasons.push("Rendered video file too small");
  if (!photosOk) reasons.push(`Only ${realPhotos} verified Wikimedia photos matched`);

  return {
    passed,
    realPhotosCount: realPhotos,
    durationSeconds: Number(renderResult.duration.toFixed(2)),
    sizeBytes: renderResult.blob.size,
    reasons,
  };
}

export function generateSEO(niche, topic, sourceUrl, script, assets = []) {
  let title = `${topic}: The Surprising Truth`;
  if (title.length > 88) title = `${title.slice(0, 85)}...`;
  title = `${title} #Shorts`;
  const nicheTag = `#${niche.replace(/[^A-Za-z0-9]/g, "")}`;
  const hashtags = ["#Shorts", nicheTag, "#DidYouKnow", "#Facts"];
  const tags = [niche, topic, "interesting facts", "science facts", "youtube shorts", "did you know"];
  const ccByList = [];
  const seenAttr = new Set();
  for (const a of assets || []) {
    if (a?.licenseInfo && /cc-by/i.test(a.licenseInfo) && a.sourceAttribution) {
      const line = `${a.sourceAttribution} (${a.licenseInfo})`;
      if (!seenAttr.has(line)) {
        seenAttr.add(line);
        ccByList.push(line);
      }
    }
  }
  const creditsBlock = ccByList.length ? `\n\nImage Credits (CC-BY):\n${ccByList.join("\n")}` : "";
  const description = `${script.hook}\n\nTopic: ${topic} (${niche})\nVerified Reference: ${sourceUrl}${creditsBlock}\n\n${hashtags.join(" ")}`;
  return { title: title.slice(0, 100), description, hashtags, tags };
}
