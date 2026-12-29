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

function scoreImageRelevance(candidate, caption = "", vquery = "", topic = "", preferLandscape = false) {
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
  if (preferLandscape && candidate.width > 0 && candidate.height > 0) {
    const ratio = candidate.width / candidate.height;
    if (ratio >= 1.25) score += 3.5;
    else if (ratio < 0.9) score -= 1.5;
  }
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

export async function synthesizeVoicesForScenes(scenes, voiceId, audioCtx, onBeatProgress, onWarning, minTotalDuration = 30.0) {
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

  const totalDuration = Math.max(minTotalDuration, Number((cursorSec + 0.35).toFixed(2)));
  if (minTotalDuration > 0 && cursorSec + 0.35 < minTotalDuration && sceneDurations.length) {
    sceneDurations[sceneDurations.length - 1] += Number((minTotalDuration - cursorSec - 0.35).toFixed(2));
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

// ============================================================================
// LONG VIDEO MODE (16:9 Horizontal, Chapter-Based WebCodecs + Mediabunny, 3 Promo Shorts)
// ============================================================================

const MEDIABUNNY_CDN_URLS = [
  "https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm",
  "https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.mjs",
];
let mediabunnyModulePromise = null;

async function getMediabunnyModule() {
  if (!mediabunnyModulePromise) {
    mediabunnyModulePromise = (async () => {
      let lastErr = null;
      for (const u of MEDIABUNNY_CDN_URLS) {
        try {
          return await import(u);
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error("Failed to load Mediabunny");
    })();
  }
  return mediabunnyModulePromise;
}

export function isWebCodecsSupported() {
  return (
    typeof VideoEncoder !== "undefined" &&
    typeof AudioEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof AudioData !== "undefined"
  );
}

async function resolveEnglishWikipediaTitle(query) {
  const trySearch = async (lang, q) => {
    const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    u.searchParams.set("action", "query");
    u.searchParams.set("list", "search");
    u.searchParams.set("srsearch", q);
    u.searchParams.set("srlimit", "5");
    u.searchParams.set("format", "json");
    u.searchParams.set("origin", "*");
    const r = await fetch(u.toString());
    if (!r.ok) {
      throw new Error(`Wikipedia ${lang} search HTTP ${r.status}`);
    }
    const d = await r.json();
    return (d?.query?.search || []).map((x) => String(x.title || "").trim()).filter(Boolean);
  };

  let hits = await trySearch("en", query);
  if (hits.length) return hits;

  // Fallback: opensearch on en.wikipedia.org
  try {
    const ou = new URL("https://en.wikipedia.org/w/api.php");
    ou.searchParams.set("action", "opensearch");
    ou.searchParams.set("search", query);
    ou.searchParams.set("limit", "5");
    ou.searchParams.set("format", "json");
    ou.searchParams.set("origin", "*");
    const or = await fetch(ou.toString());
    if (or.ok) {
      const od = await or.json();
      if (Array.isArray(od?.[1])) {
        hits = od[1].map((x) => String(x || "").trim()).filter(Boolean);
        if (hits.length) return hits;
      }
    }
  } catch {
    // Continue to id.wikipedia fallback
  }

  // If user typed a non-English topic (e.g. Indonesian "Hiu"), resolve its English Wikipedia equivalent
  const idHits = await trySearch("id", query);
  for (const idTitle of idHits.slice(0, 3)) {
    const lu = new URL("https://id.wikipedia.org/w/api.php");
    lu.searchParams.set("action", "query");
    lu.searchParams.set("prop", "langlinks");
    lu.searchParams.set("titles", idTitle);
    lu.searchParams.set("lllang", "en");
    lu.searchParams.set("format", "json");
    lu.searchParams.set("origin", "*");
    const lr = await fetch(lu.toString());
    if (!lr.ok) continue;
    const ld = await lr.json();
    const pages = Object.values(ld?.query?.pages || {});
    const enTitle = pages[0]?.langlinks?.[0]?.["*"];
    if (enTitle) hits.push(enTitle);
  }
  return hits;
}

/**
 * Long-mode research: NEVER uses OFFLINE_VERIFIED_POOL (Revision 4).
 * Fetches full-article Wikipedia text via CORS-safe w/api.php and throws explicitly on failure.
 */
export async function researchLongTopic({ preferredNiche, topicHint, usedTopics = [] }) {
  const usedSet = new Set(usedTopics.map((t) => String(t).toLowerCase()));
  const poolNiches = preferredNiche && NICHES.includes(preferredNiche)
    ? [preferredNiche]
    : [...NICHES].sort(() => Math.random() - 0.5);

  let lastError = null;
  const skipReasons = [];
  const maxNiches = topicHint ? 1 : poolNiches.length;
  for (let ni = 0; ni < maxNiches; ni++) {
    const niche = poolNiches[ni];
    const seeds = topicHint
      ? [topicHint.trim()]
      : [...(NICHE_SEED_QUERIES[niche] || ["Science fact"])].sort(() => Math.random() - 0.5).slice(0, 3);

    for (const query of seeds) {
      if (!query) continue;
      try {
        let hits = await resolveEnglishWikipediaTitle(query);
        if (!hits.length && topicHint) {
          hits = [query];
        }
        if (!hits.length) {
          skipReasons.push(`no hits for "${query}"`);
          continue;
        }
        for (const title of hits.slice(0, 5)) {
          if (!title) continue;
          if (!topicHint && usedSet.has(title.toLowerCase())) {
            skipReasons.push(`used "${title}"`);
            continue;
          }

          // Single CORS-safe w/api.php call for full extract + canonical URL + disambiguation check
          const fullUrl = new URL("https://en.wikipedia.org/w/api.php");
          fullUrl.searchParams.set("action", "query");
          fullUrl.searchParams.set("prop", "extracts|info|pageprops");
          fullUrl.searchParams.set("inprop", "url");
          fullUrl.searchParams.set("explaintext", "1");
          fullUrl.searchParams.set("redirects", "1");
          fullUrl.searchParams.set("titles", title);
          fullUrl.searchParams.set("format", "json");
          fullUrl.searchParams.set("origin", "*");
          const fResp = await fetch(fullUrl.toString());
          if (!fResp.ok) throw new Error(`Wikipedia extract HTTP ${fResp.status}`);
          const fData = await fResp.json();
          const page = Object.values(fData?.query?.pages || {})[0];
          if (!page || page.missing !== undefined || page.pageprops?.disambiguation !== undefined) {
            skipReasons.push(`missing/disambig "${title}"`);
            continue;
          }

          let longText = (page.extract || "").trim();
          if (longText.length < 220) {
            skipReasons.push(`short(${longText.length}) "${title}"`);
            continue;
          }
          const resolvedTitle = page.title || title;
          const slug = encodeURIComponent(resolvedTitle.replace(/ /g, "_"));
          const relatedSources = [];

          // If main article is shorter than ~1,200 words, fetch up to 2 directly related Wikipedia articles
          if (longText.split(/\s+/).length < 1200) {
            try {
              const linkUrl = new URL("https://en.wikipedia.org/w/api.php");
              linkUrl.searchParams.set("action", "query");
              linkUrl.searchParams.set("prop", "links");
              linkUrl.searchParams.set("titles", resolvedTitle);
              linkUrl.searchParams.set("plnamespace", "0");
              linkUrl.searchParams.set("pllimit", "10");
              linkUrl.searchParams.set("format", "json");
              linkUrl.searchParams.set("origin", "*");
              const lResp = await fetch(linkUrl.toString());
              if (lResp.ok) {
                const lData = await lResp.json();
                const linkPages = Object.values(lData?.query?.pages || {});
                const candidates = (linkPages[0]?.links || []).map((x) => x.title).filter(Boolean).slice(0, 4);
                for (const relTitle of candidates) {
                  if (relatedSources.length >= 2) break;
                  const rUrl = new URL("https://en.wikipedia.org/w/api.php");
                  rUrl.searchParams.set("action", "query");
                  rUrl.searchParams.set("prop", "extracts");
                  rUrl.searchParams.set("explaintext", "1");
                  rUrl.searchParams.set("titles", relTitle);
                  rUrl.searchParams.set("format", "json");
                  rUrl.searchParams.set("origin", "*");
                  const rr = await fetch(rUrl.toString());
                  if (!rr.ok) continue;
                  const rd = await rr.json();
                  const rp = Object.values(rd?.query?.pages || {})[0];
                  const rt = (rp?.extract || "").trim();
                  if (rt.split(/\s+/).length >= 180) {
                    const relSlug = encodeURIComponent(relTitle.replace(/ /g, "_"));
                    relatedSources.push({
                      title: relTitle,
                      url: `https://en.wikipedia.org/wiki/${relSlug}`,
                    });
                    longText += `\n\n== Related: ${relTitle} ==\n${rt.slice(0, 12000)}`;
                  }
                }
              }
            } catch {
              // Keep main article if related fetch fails
            }
          }

          return {
            niche,
            title: resolvedTitle,
            sourceUrl: page.fullurl || `https://en.wikipedia.org/wiki/${slug}`,
            relatedSources,
            extract: longText.slice(0, 60000),
            fromNetwork: true,
          };
        }
      } catch (err) {
        lastError = err;
      }
    }
  }

  const diag = lastError
    ? `: ${lastError.message}`
    : ` (${skipReasons.slice(0, 3).join("; ") || "no qualifying Wikipedia article found"})`;
  throw new Error(
    `Long Video source fetch failed${diag}. Long mode requires live Wikipedia sources.`
  );
}

function parseArticleSections(fullText, topic) {
  const lines = String(fullText || "").split(/\r?\n/);
  const sections = [];
  let currentTitle = "Overview";
  let buf = [];

  const flush = () => {
    const joined = buf.join(" ").replace(/\s+/g, " ").trim();
    if (joined.length >= 60) {
      const sents = splitSentences(joined)
        .map((s) => s.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim())
        .filter((s) => s.length >= 26 && s.length <= 360);
      if (sents.length) {
        sections.push({ heading: currentTitle, sentences: sents });
      }
    }
    buf = [];
  };

  const skipHeadings = new Set([
    "see also", "references", "external links", "further reading", "notes", "bibliography", "sources",
  ]);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const hMatch = line.match(/^={2,4}\s*(.+?)\s*={2,4}$/);
    if (hMatch) {
      flush();
      const h = hMatch[1].trim();
      currentTitle = skipHeadings.has(h.toLowerCase()) ? "__SKIP__" : h;
      continue;
    }
    if (currentTitle !== "__SKIP__" && line) {
      buf.push(line);
    }
  }
  flush();

  if (!sections.length) {
    const fallbackSents = splitSentences(fullText)
      .map((s) => s.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim())
      .filter((s) => s.length >= 24 && s.length <= 240);
    if (fallbackSents.length) {
      sections.push({ heading: topic, sentences: fallbackSents });
    }
  }
  return sections;
}

function splitBeatsForChapter(text, topic, visualQueryHint) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // 140-150 WPM ~= 2.4 words/sec -> 5-8s per beat ~= 12-18 words per visual beat
  const targetWordsPerBeat = 15;
  const beats = [];
  for (let i = 0; i < words.length; i += targetWordsPerBeat) {
    const slice = words.slice(i, i + targetWordsPerBeat);
    if (slice.length < 6 && beats.length > 0) {
      beats[beats.length - 1] += " " + slice.join(" ");
    } else {
      beats.push(slice.join(" "));
    }
  }
  return beats.map((b) => ({
    caption: b.trim(),
    visualQuery: visualQueryHint || topic,
  }));
}

/**
 * Generates a structured Long Video script:
 * hook -> mainQuestion -> 3-5 chapters -> climax -> answer (marked isAnswer: true) -> closing.
 * Never repeats or fabricates sentences to pad duration; reports shortfallWarning if source is shorter.
 */
export function generateLongScript(strategy, targetMinutes = 4) {
  const topic = strategy.topic;
  const clampedTargetMin = Math.min(8, Math.max(1, Number(targetMinutes) || 4));
  // Piper neural voice speaks ~150-160 WPM; target 150 WPM (capped at 1140 words for <= 8:00)
  const targetWords = Math.min(1140, Math.round(clampedTargetMin * 150));
  const sections = parseArticleSections(strategy.sourceSummary, topic);

  const allUniqueSents = [];
  const seenSent = new Set();
  for (const sec of sections) {
    for (const s of sec.sentences) {
      const key = s.toLowerCase();
      if (!seenSent.has(key)) {
        seenSent.add(key);
        allUniqueSents.push({ heading: sec.heading, text: s });
      }
    }
  }

  if (allUniqueSents.length < 4) {
    throw new Error(`Insufficient verified sentences in Wikipedia article for "${topic}".`);
  }

  const plainSents = allUniqueSents.map((x) => x.text);
  const { hook, sourceSentence } = buildStrongHook(topic, plainSents);
  const usedKeys = new Set([hook.toLowerCase()]);
  if (sourceSentence) usedKeys.add(sourceSentence.toLowerCase());

  const mainQuestion = `Why does ${topic} work in a way that still surprises modern scientists?`;
  const introFactObj = allUniqueSents.find((x) => !usedKeys.has(x.text.toLowerCase())) || allUniqueSents[0];
  usedKeys.add(introFactObj.text.toLowerCase());

  const remaining = allUniqueSents.filter((x) => !usedKeys.has(x.text.toLowerCase()));
  const totalAvailableWords = remaining.reduce((acc, x) => acc + x.text.split(/\s+/).length, 0) +
    hook.split(/\s+/).length + mainQuestion.split(/\s+/).length + introFactObj.text.split(/\s+/).length + 45;

  let shortfallWarning = "";
  if (totalAvailableWords < targetWords * 0.78) {
    const estMin = Math.max(0.5, totalAvailableWords / 145).toFixed(1);
    shortfallWarning = `Wikipedia article for "${topic}" only had enough non-repeated facts for ~${estMin} min (${totalAvailableWords} words vs ${targetWords} target). Built shorter video without padding.`;
  }

  const desiredWords = Math.min(targetWords, Math.min(1160, totalAvailableWords));
  const chapters = [];

  // Chapter 0: Hook + Main Question + Context
  const introText = `${hook} ${mainQuestion} ${introFactObj.text}`.trim();
  chapters.push({
    chapterIndex: 0,
    title: "The Mystery",
    role: "hook_intro",
    isAnswer: false,
    isClosing: false,
    narration: introText,
    beats: splitBeatsForChapter(introText, topic, topic),
  });

  // Middle chapters (3-5 chapters depending on available facts & target duration)
  const midTargetCount = clampedTargetMin <= 1 ? 3 : Math.min(5, Math.max(3, Math.round(clampedTargetMin * 0.65)));
  let wordBudgetUsed = introText.split(/\s+/).length;

  // Reserve ~35% of remaining facts for Climax + Answer
  const reserveForEnd = Math.min(remaining.length, Math.max(2, Math.floor(remaining.length * 0.28)));
  const middlePool = remaining.slice(0, Math.max(0, remaining.length - reserveForEnd));
  const endPool = remaining.slice(Math.max(0, remaining.length - reserveForEnd));

  const perMidTarget = clampedTargetMin <= 1
    ? 18
    : Math.max(28, Math.floor((desiredWords * 0.58) / midTargetCount));
  let mpIdx = 0;
  for (let c = 0; c < midTargetCount && mpIdx < middlePool.length; c++) {
    const chunkSents = [];
    let chWords = 0;
    let heading = middlePool[mpIdx].heading || `Chapter ${c + 1}`;
    if (heading === "Overview") heading = `${topic}: Key Evidence`;
    while (mpIdx < middlePool.length && (chWords < perMidTarget || chunkSents.length === 0)) {
      chunkSents.push(middlePool[mpIdx].text);
      chWords += middlePool[mpIdx].text.split(/\s+/).length;
      mpIdx++;
      if (clampedTargetMin <= 1 || wordBudgetUsed + chWords >= desiredWords - 60) break;
    }
    if (chunkSents.length) {
      const chText = chunkSents.join(" ");
      wordBudgetUsed += chWords;
      chapters.push({
        chapterIndex: chapters.length,
        title: heading.slice(0, 38),
        role: "chapter",
        isAnswer: false,
        isClosing: false,
        narration: chText,
        beats: splitBeatsForChapter(chText, topic, `${topic} ${heading}`),
      });
    }
  }

  // Climax chapter (most surprising unused facts, bounded by remaining word budget)
  const sortedEnd = [...endPool].sort((a, b) => scoreFactSurprise(b.text) - scoreFactSurprise(a.text));
  const remainingBudget = Math.max(40, desiredWords - wordBudgetUsed - 20);
  const climaxBudget = clampedTargetMin <= 1 ? 25 : Math.max(35, Math.floor(remainingBudget * 0.5));
  const answerBudget = clampedTargetMin <= 1 ? 25 : Math.max(35, remainingBudget - climaxBudget);

  const climaxSents = [];
  let climaxWords = 0;
  let endIdx = 0;
  while (endIdx < sortedEnd.length && (climaxWords < climaxBudget || climaxSents.length === 0)) {
    const t = sortedEnd[endIdx].text;
    climaxSents.push(t);
    climaxWords += t.split(/\s+/).length;
    endIdx++;
    if (clampedTargetMin <= 1) break;
  }
  if (climaxSents.length) {
    const climaxText = `Here is the turning point. ${climaxSents.join(" ")}`;
    chapters.push({
      chapterIndex: chapters.length,
      title: "The Turning Point",
      role: "climax",
      isAnswer: false,
      isClosing: false,
      narration: climaxText,
      beats: splitBeatsForChapter(climaxText, topic, topic),
    });
  }

  // Answer + Closing chapter (explicitly marked isAnswer: true so Promo Shorts NEVER leak it — Revision 6)
  const answerSents = [];
  let answerWords = 0;
  while (endIdx < sortedEnd.length && (answerWords < answerBudget || answerSents.length === 0)) {
    const t = sortedEnd[endIdx].text;
    answerSents.push(t);
    answerWords += t.split(/\s+/).length;
    endIdx++;
    if (clampedTargetMin <= 1) break;
  }
  const answerCore = answerSents.length
    ? answerSents.join(" ")
    : `Together, those verified properties explain why ${topic} behaves so differently from what most people expect.`;
  const closingQuestion = `Which part of ${topic}'s story surprised you the most? Share your thoughts in the comments.`;
  const answerText = `So here is the real answer. ${answerCore} ${closingQuestion}`;
  chapters.push({
    chapterIndex: chapters.length,
    title: "The Answer",
    role: "answer_closing",
    isAnswer: true,
    isClosing: true,
    narration: answerText,
    beats: splitBeatsForChapter(answerText, topic, topic),
  });

  const fullNarration = chapters.map((ch) => ch.narration).join(" ");
  return {
    hook,
    mainQuestion,
    closingQuestion,
    narration: fullNarration,
    wordCount: fullNarration.split(/\s+/).filter(Boolean).length,
    targetMinutes: clampedTargetMin,
    shortfallWarning,
    chapters,
    method: "grounded_long_chapters",
  };
}

/**
 * Fetches verified landscape-prioritized visuals for Long Video beats, preserving sourceUrl & license metadata.
 */
export async function buildLongSceneVisuals(niche, topic, beats, targetWidth = 1280) {
  const tasks = [
    fetchWikipediaCandidates(topic, 28),
    fetchTopicCommonsCategoryCandidates(topic, 28),
    fetchVerifiedPersonPortraits(beats, topic),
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
  const verifiedMeta = [];
  const descriptors = [];

  for (let i = 0; i < beats.length; i++) {
    const sc = beats[i];
    const scored = allCandidates
      .filter((c) => !usedUrls.has(c.imgUrl))
      .map((c) => ({ score: scoreImageRelevance(c, sc.caption, sc.visualQuery, topic, true), cand: c }))
      .filter((item) => item.score >= 1.2)
      .sort((a, b) => b.score - a.score);

    let chosen = null;
    for (const item of scored.slice(0, 3)) {
      let w = Number(item.cand.width || 0);
      let h = Number(item.cand.height || 0);
      if (w < 400 || h < 300) {
        const bmp = await loadImageBitmapFromUrl(item.cand.imgUrl, targetWidth);
        if (!bmp) continue;
        w = bmp.width;
        h = bmp.height;
        bmp.close();
      }
      usedUrls.add(item.cand.imgUrl);
      chosen = {
        imgUrl: item.cand.imgUrl,
        licenseInfo: item.cand.licenseInfo || "WIKIPEDIA-FREE-MEDIA",
        sourceAttribution: item.cand.attribution || "Wikimedia / Wikipedia",
        relevanceScore: item.score,
        matchedDescription: (item.cand.imageDescription || item.cand.objectName || "").slice(0, 160),
        width: w,
        height: h,
        reused: false,
      };
      verifiedMeta.push(chosen);
      break;
    }

    if (!chosen && verifiedMeta.length > 0) {
      const prev = verifiedMeta[i % verifiedMeta.length];
      chosen = { ...prev, reused: true };
    }

    descriptors.push({
      beatIndex: i,
      caption: sc.caption,
      panMode: i % 4,
      ...(chosen || {
        imgUrl: "",
        licenseInfo: "NONE",
        sourceAttribution: "None",
        relevanceScore: 0,
        matchedDescription: "",
        width: targetWidth,
        height: Math.round((targetWidth * 9) / 16),
        reused: false,
      }),
    });
  }

  return descriptors;
}

function drawLongSceneFrame(ctx, W, H, asset, niche, topic, chapterTitle, localTime, segDuration, activeCue, elapsed, chapterElapsed, hookText = "") {
  const s = W / 1280;
  const palette = NICHE_PALETTES[niche] || NICHE_PALETTES["Amazing Knowledge"];
  const [topRgb, botRgb] = palette;

  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, W, H);

  if (asset?.bitmap) {
    const bmp = asset.bitmap;
    const srcRatio = bmp.width / Math.max(1, bmp.height);
    const dstRatio = W / H;
    const progress = Math.min(1, Math.max(0, localTime / Math.max(0.5, segDuration)));
    const mode = Number(asset.panMode ?? 0);

    if (srcRatio >= 1.1) {
      // Dedicated 16:9 landscape Ken Burns
      const zoomScale = 1.08;
      let drawW, drawH;
      if (srcRatio > dstRatio) {
        drawH = H * zoomScale;
        drawW = drawH * srcRatio;
      } else {
        drawW = W * zoomScale;
        drawH = drawW / Math.max(0.1, srcRatio);
      }
      const panX = mode % 2 === 0 ? -progress * (drawW - W) : -(1 - progress) * (drawW - W);
      const panY = mode < 2 ? -progress * (drawH - H) : -(1 - progress) * (drawH - H);
      ctx.drawImage(bmp, panX, panY, drawW, drawH);
    } else {
      // Portrait/square source inside 16:9: soft darkened ambient fill (no per-frame CPU blur) + crisp centered framed image
      ctx.save();
      ctx.globalAlpha = 0.20;
      const bgH = W / Math.max(0.1, srcRatio);
      ctx.drawImage(bmp, 0, -(bgH - H) / 2, W, bgH);
      ctx.restore();
      ctx.fillStyle = "rgba(9, 9, 11, 0.52)";
      ctx.fillRect(0, 0, W, H);

      const frameH = H * 0.84;
      const frameW = frameH * srcRatio;
      const scale = 1.0 + 0.03 * progress;
      const fw = frameW * scale;
      const fh = frameH * scale;
      const fx = (W - fw) / 2;
      const fy = (H - fh) / 2 - 14 * s;
      ctx.drawImage(bmp, fx, fy, fw, fh);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = Math.max(2, Math.round(3 * s));
      ctx.strokeRect(fx, fy, fw, fh);
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, `rgb(${topRgb[0]},${topRgb[1]},${topRgb[2]})`);
    grad.addColorStop(1, `rgb(${botRgb[0]},${botRgb[1]},${botRgb[2]})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // Bottom legibility gradient for 16:9 captions
  const botVig = ctx.createLinearGradient(0, H * 0.62, 0, H);
  botVig.addColorStop(0, "rgba(6, 10, 18, 0)");
  botVig.addColorStop(1, "rgba(6, 10, 18, 0.88)");
  ctx.fillStyle = botVig;
  ctx.fillRect(0, H * 0.62, W, H * 0.38);

  // Chapter title badge in top-left for first 3.5s of each chapter
  if (chapterElapsed <= 3.5 && chapterTitle) {
    ctx.save();
    const label = `${chapterTitle}`.toUpperCase().slice(0, 40);
    ctx.font = `700 ${Math.round(24 * s)}px "Poppins", sans-serif`;
    const padX = Math.round(18 * s);
    const boxW = Math.min(W * 0.65, ctx.measureText(label).width + padX * 2);
    const boxH = Math.round(44 * s);
    ctx.fillStyle = "rgba(9, 9, 11, 0.82)";
    ctx.fillRect(36 * s, 32 * s, boxW, boxH);
    ctx.strokeStyle = "#d5ff40";
    ctx.lineWidth = Math.max(2, Math.round(3 * s));
    ctx.strokeRect(36 * s, 32 * s, boxW, boxH);
    ctx.fillStyle = "#d5ff40";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 36 * s + padX, 32 * s + boxH / 2);
    ctx.restore();
  }

  // Hook headline on opening 3.2s
  if (elapsed <= 3.2 && hookText) {
    ctx.save();
    const maxW = W * 0.78;
    let fSize = Math.round(46 * s);
    ctx.font = `800 ${fSize}px "Poppins", sans-serif`;
    const words = String(hookText).trim().toUpperCase().split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (cur && ctx.measureText(test).width > maxW) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(5, Math.round(10 * s));
    ctx.strokeStyle = "#000000";
    const lh = fSize * 1.2;
    const baseY = H * 0.48 - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, li) => {
      const y = baseY + li * lh;
      ctx.strokeText(ln, W / 2, y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(ln, W / 2, y);
    });
    ctx.restore();
  }

  // 16:9 Karaoke Subtitle at bottom safe zone
  if (elapsed > 3.2 && activeCue && activeCue.words.length) {
    ctx.save();
    let subSize = Math.round(42 * s);
    let gap = Math.round(12 * s);
    const maxLineW = W * 0.84;
    const upperWords = activeCue.words.map((w) => w.text.toUpperCase());
    ctx.font = `800 ${subSize}px "Poppins", sans-serif`;
    while (
      upperWords.reduce((a, t) => a + ctx.measureText(t).width, 0) + gap * Math.max(0, upperWords.length - 1) > maxLineW &&
      subSize > Math.round(28 * s)
    ) {
      subSize -= 2;
      gap = Math.max(8, Math.round(subSize * 0.28));
      ctx.font = `800 ${subSize}px "Poppins", sans-serif`;
    }
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(4, Math.round(9 * s));
    ctx.strokeStyle = "#000000";

    const totalW = upperWords.reduce((a, t) => a + ctx.measureText(t).width, 0) + gap * Math.max(0, upperWords.length - 1);
    let x = Math.max(40 * s, (W - totalW) / 2);
    const y = H * 0.86;
    for (let wi = 0; wi < activeCue.words.length; wi++) {
      const spoken = elapsed >= activeCue.words[wi].start;
      ctx.strokeText(upperWords[wi], x, y);
      ctx.fillStyle = spoken ? "#d5ff40" : "#ffffff";
      ctx.fillText(upperWords[wi], x, y);
      x += ctx.measureText(upperWords[wi]).width + gap;
    }
    ctx.restore();
  }
}

async function mixChapterOfflineAudio(voiceData, mood) {
  const sampleRate = 48000;
  const totalSamples = Math.max(sampleRate, Math.ceil(voiceData.totalDuration * sampleRate));
  const offCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

  const hp = offCtx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 85;
  const warmth = offCtx.createBiquadFilter();
  warmth.type = "peaking";
  warmth.frequency.value = 220;
  warmth.Q.value = 0.8;
  warmth.gain.value = 2.0;
  const lp = offCtx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 6800;
  const comp = offCtx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 12;
  comp.ratio.value = 3.5;
  const vGain = offCtx.createGain();
  vGain.gain.value = 0.88;

  hp.connect(warmth);
  warmth.connect(lp);
  lp.connect(comp);
  comp.connect(vGain);
  vGain.connect(offCtx.destination);

  for (const beat of voiceData.beatBuffers) {
    if (beat.buffer) {
      const src = offCtx.createBufferSource();
      src.buffer = beat.buffer;
      src.connect(hp);
      src.start(beat.start);
    }
  }

  scheduleProceduralBgm(offCtx, offCtx.destination, voiceData.totalDuration, mood);
  return await offCtx.startRendering();
}

/**
 * Encodes ONE chapter via WebCodecs (VideoEncoder + AudioEncoder) into transferable packets
 * for IndexedDB persistence & single-pass Mediabunny muxing.
 */
export async function encodeLongChapterWebCodecs({
  chapter,
  chapterAssets,
  voiceId,
  niche,
  topic,
  mood,
  width = 1280,
  height = 720,
  fps = 24,
  chapterStartOffsetSec = 0,
  hookText = "",
  audioCtx,
  shouldAbort = null,
  onProgress = null,
  onWarning = null,
}) {
  if (!isWebCodecsSupported()) {
    throw new Error("WebCodecs is not supported in this browser.");
  }

  // Synthesize speech for this chapter ONLY (minTotalDuration=0 so chapters have zero padding)
  const voiceData = await synthesizeVoicesForScenes(chapter.beats, voiceId, audioCtx, null, onWarning, 0);
  // Adjust totalDuration to exact sum of beats for seamless chapter stitching (do NOT pad each chapter to 30s!)
  const exactDur = Math.max(2.5, Number(voiceData.sceneDurations.reduce((a, b) => a + b, 0).toFixed(2)));
  voiceData.totalDuration = exactDur;
  voiceData.cues = groupSubtitles(
    voiceData.cues.flatMap((c) => c.words),
    4
  );

  // Load ImageBitmaps ONLY for this chapter's beats, then close them in finally{}
  const loadedAssets = [];
  const bmpCache = new Map();
  try {
    for (const desc of chapterAssets) {
      let bmp = null;
      if (desc.imgUrl) {
        if (bmpCache.has(desc.imgUrl)) {
          bmp = bmpCache.get(desc.imgUrl);
        } else {
          bmp = await loadImageBitmapFromUrl(desc.imgUrl, width);
          if (bmp) bmpCache.set(desc.imgUrl, bmp);
        }
      }
      loadedAssets.push({ ...desc, bitmap: bmp });
    }

    const mixedAudio = await mixChapterOfflineAudio(voiceData, mood);
    const sampleRate = mixedAudio.sampleRate;
    const ch0 = mixedAudio.getChannelData(0);
    const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;

    // Determine supported WebCodecs video & audio configs
    const mb = await getMediabunnyModule();
    const videoCodec = (await mb.getFirstEncodableVideoCodec(["avc", "vp9", "vp8"], { width, height })) || "avc";
    const audioCodec = (await mb.getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate })) || "opus";

    const avcCodec = width >= 1920 ? "avc1.42E028" : "avc1.42E01F";
    const webCodecsVideoMap = { avc: avcCodec, vp9: "vp09.00.10.08", vp8: "vp8" };
    const webCodecsAudioMap = { aac: "mp4a.40.2", opus: "opus" };
    const vCodecStr = webCodecsVideoMap[videoCodec] || avcCodec;
    const aCodecStr = webCodecsAudioMap[audioCodec] || "opus";

    let encoderFailure = null;
    const videoPackets = [];
    let videoDecoderConfig = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        const buf = new Uint8Array(chunk.byteLength);
        chunk.copyTo(buf);
        if (meta?.decoderConfig && !videoDecoderConfig) videoDecoderConfig = meta.decoderConfig;
        videoPackets.push({
          data: buf.buffer,
          type: chunk.type,
          timestampSec: chunk.timestamp / 1_000_000,
          durationSec: (chunk.duration || Math.round(1_000_000 / fps)) / 1_000_000,
        });
      },
      error: (err) => {
        encoderFailure = err;
      },
    });
    videoEncoder.configure({
      codec: vCodecStr,
      width,
      height,
      bitrate: width >= 1920 ? 4_500_000 : 2_400_000,
      framerate: fps,
    });

    const audioPackets = [];
    let audioDecoderConfig = null;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        const buf = new Uint8Array(chunk.byteLength);
        chunk.copyTo(buf);
        if (meta?.decoderConfig && !audioDecoderConfig) audioDecoderConfig = meta.decoderConfig;
        audioPackets.push({
          data: buf.buffer,
          type: chunk.type,
          timestampSec: chunk.timestamp / 1_000_000,
          durationSec: (chunk.duration || 20_000) / 1_000_000,
        });
      },
      error: (err) => {
        encoderFailure = err;
      },
    });
    audioEncoder.configure({
      codec: aCodecStr,
      sampleRate,
      numberOfChannels: 2,
      bitrate: 128_000,
    });

    // Encode audio in 2048-sample chunks with backpressure so mobile hardware encoders don't overflow
    const blockSamples = 2048;
    for (let offset = 0; offset < mixedAudio.length; offset += blockSamples) {
      if (encoderFailure) throw encoderFailure;
      if (shouldAbort && shouldAbort()) throw new Error("Chapter paused or stopped");
      const count = Math.min(blockSamples, mixedAudio.length - offset);
      const planar = new Float32Array(count * 2);
      planar.set(ch0.subarray(offset, offset + count), 0);
      planar.set(ch1.subarray(offset, offset + count), count);
      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate,
        numberOfFrames: count,
        numberOfChannels: 2,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();
      if (audioEncoder.encodeQueueSize > 16) {
        await new Promise((r) => setTimeout(r, 8));
      }
    }

    // Encode video frames at exact 1/fps cadence
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });

    const sceneEnds = [];
    let acc = 0;
    for (const d of voiceData.sceneDurations) {
      acc += d;
      sceneEnds.push(acc);
    }

    const totalFrames = Math.max(1, Math.round(exactDur * fps));
    const frameDurUs = Math.round(1_000_000 / fps);

    for (let f = 0; f < totalFrames; f++) {
      if (shouldAbort && shouldAbort()) throw new Error("Chapter paused or stopped");
      const localElapsed = f / fps;
      let sIdx = sceneEnds.findIndex((endT) => localElapsed < endT);
      if (sIdx === -1) sIdx = loadedAssets.length - 1;
      const sceneStart = sIdx === 0 ? 0 : sceneEnds[sIdx - 1];
      const localTime = Math.max(0, localElapsed - sceneStart);
      const segDur = voiceData.sceneDurations[sIdx] || 4.0;
      const activeCue = voiceData.cues.find((c) => localElapsed >= c.start && localElapsed <= c.end) || null;

      drawLongSceneFrame(
        ctx,
        width,
        height,
        loadedAssets[sIdx],
        niche,
        topic,
        chapter.title,
        localTime,
        segDur,
        activeCue,
        chapterStartOffsetSec + localElapsed,
        localElapsed,
        hookText
      );

      const frame = new VideoFrame(canvas, { timestamp: f * frameDurUs, duration: frameDurUs });
      videoEncoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
      frame.close();

      if (videoEncoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 12));
      }
      if (onProgress && f % fps === 0) {
        onProgress(Math.min(99, Math.round((f / totalFrames) * 100)));
      }
    }

    await videoEncoder.flush();
    await audioEncoder.flush();
    videoEncoder.close();
    audioEncoder.close();

    const lastV = videoPackets[videoPackets.length - 1];
    const lastA = audioPackets[audioPackets.length - 1];
    const actualDur = Math.max(
      exactDur,
      lastV ? lastV.timestampSec + lastV.durationSec : 0,
      lastA ? lastA.timestampSec + lastA.durationSec : 0
    );

    return {
      chapterIndex: chapter.chapterIndex,
      title: chapter.title,
      durationSec: Number(actualDur.toFixed(6)),
      neuralActive: voiceData.neuralActive,
      cuesCount: voiceData.cues.length,
      videoCodec,
      audioCodec,
      videoDecoderConfig,
      audioDecoderConfig,
      videoPackets,
      audioPackets,
    };
  } finally {
    for (const bmp of bmpCache.values()) {
      try { bmp.close(); } catch {}
    }
  }
}

/**
 * Muxes all chapter WebCodecs packets ONCE with sequential timestamps via Mediabunny (Revision 1).
 */
export async function muxLongChaptersMediabunny(chapterRecords, onProgress = null) {
  if (!chapterRecords.length) throw new Error("No chapters to mux.");
  const mb = await getMediabunnyModule();
  const first = chapterRecords[0];
  const useWebM = first.videoCodec === "vp8" || first.videoCodec === "vp9";
  const format = useWebM
    ? new mb.WebMOutputFormat()
    : new mb.Mp4OutputFormat({ fastStart: "in-memory" });
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format, target });

  const videoSource = new mb.EncodedVideoPacketSource(first.videoCodec);
  const audioSource = new mb.EncodedAudioPacketSource(first.audioCodec);
  output.addVideoTrack(videoSource);
  output.addAudioTrack(audioSource);

  await output.start();

  let offsetSec = 0;
  let maxVideoTs = -1e-6;
  let maxAudioTs = -1e-6;
  let sentVideoMeta = false;
  let sentAudioMeta = false;
  const totalChapters = chapterRecords.length;

  for (let ci = 0; ci < totalChapters; ci++) {
    const ch = chapterRecords[ci];
    let chapterEndSec = offsetSec + (Number(ch.durationSec) || 0);

    for (const vp of ch.videoPackets) {
      const rawTs = Math.max(0, Number(vp.timestampSec) || 0) + offsetSec;
      const ts = rawTs <= maxVideoTs ? maxVideoTs + 0.000001 : rawTs;
      const dur = Math.max(0.001, Number(vp.durationSec) || 1 / 24);
      maxVideoTs = ts;
      chapterEndSec = Math.max(chapterEndSec, ts + dur);

      const pkt = new mb.EncodedPacket(new Uint8Array(vp.data), vp.type, ts, dur);
      if (!sentVideoMeta && ch.videoDecoderConfig) {
        await videoSource.add(pkt, { decoderConfig: ch.videoDecoderConfig });
        sentVideoMeta = true;
      } else {
        await videoSource.add(pkt);
      }
    }

    for (const ap of ch.audioPackets) {
      const rawTs = Math.max(0, Number(ap.timestampSec) || 0) + offsetSec;
      const ts = rawTs <= maxAudioTs ? maxAudioTs + 0.000001 : rawTs;
      const dur = Math.max(0.001, Number(ap.durationSec) || 0.02);
      maxAudioTs = ts;
      chapterEndSec = Math.max(chapterEndSec, ts + dur);

      const pkt = new mb.EncodedPacket(new Uint8Array(ap.data), ap.type, ts, dur);
      if (!sentAudioMeta && ch.audioDecoderConfig) {
        await audioSource.add(pkt, { decoderConfig: ch.audioDecoderConfig });
        sentAudioMeta = true;
      } else {
        await audioSource.add(pkt);
      }
    }

    offsetSec = Math.max(chapterEndSec, maxVideoTs + 0.001, maxAudioTs + 0.001);
    if (onProgress) onProgress(Math.round(((ci + 1) / totalChapters) * 100));
  }

  await output.finalize();
  const mimeType = useWebM ? "video/webm" : "video/mp4";
  const blob = new Blob([target.buffer], { type: mimeType });
  return {
    blob,
    mimeType,
    duration: Number(offsetSec.toFixed(2)),
    muxer: "mediabunny-webcodecs",
  };
}

/**
 * Fallback single-pass MediaRecorder renderer if browser lacks WebCodecs.
 */
export async function renderLongFallbackMediaRecorder({
  longScript,
  allAssets,
  voiceId,
  niche,
  topic,
  mood,
  width = 1280,
  height = 720,
  fps = 24,
  audioCtx,
  shouldStop = null,
  onProgress = null,
  onWarning = null,
}) {
  const allBeats = longScript.chapters.flatMap((ch) =>
    ch.beats.map((b) => ({ ...b, chapterTitle: ch.title }))
  );
  const voiceData = await synthesizeVoicesForScenes(allBeats, voiceId, audioCtx, null, onWarning);
  const exactDur = Math.min(480, Math.max(2.5, Number(voiceData.sceneDurations.reduce((a, b) => a + b, 0).toFixed(2))));
  voiceData.totalDuration = exactDur;

  const bmpCache = new Map();
  const loadedAssets = [];
  try {
    for (const desc of allAssets) {
      let bmp = null;
      if (desc.imgUrl) {
        if (bmpCache.has(desc.imgUrl)) bmp = bmpCache.get(desc.imgUrl);
        else {
          bmp = await loadImageBitmapFromUrl(desc.imgUrl, width);
          if (bmp) bmpCache.set(desc.imgUrl, bmp);
        }
      }
      loadedAssets.push({ ...desc, bitmap: bmp });
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (audioCtx.state === "suspended") await audioCtx.resume();

    const dest = audioCtx.createMediaStreamDestination();
    const vGain = audioCtx.createGain();
    vGain.gain.value = 0.88;
    vGain.connect(dest);
    const startCtxTime = audioCtx.currentTime + 0.12;
    for (const beat of voiceData.beatBuffers) {
      if (beat.buffer) {
        const src = audioCtx.createBufferSource();
        src.buffer = beat.buffer;
        src.connect(vGain);
        src.start(startCtxTime + beat.start);
      }
    }
    scheduleProceduralBgm(audioCtx, dest, exactDur, mood);

    const stream = new MediaStream([...canvas.captureStream(fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const mime = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2_400_000 } : undefined);
    const chunks = [];
    recorder.ondataavailable = (ev) => { if (ev.data?.size) chunks.push(ev.data); };

    const sceneEnds = [];
    let acc = 0;
    for (const d of voiceData.sceneDurations) { acc += d; sceneEnds.push(acc); }

    return await new Promise((resolve, reject) => {
      let aborted = false;
      recorder.onerror = (e) => reject(e?.error || new Error("MediaRecorder fallback failed"));
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (aborted) return reject(new Error("Stopped by operator"));
        const outType = mime.includes("mp4") ? "video/mp4" : "video/webm";
        resolve({
          blob: new Blob(chunks, { type: outType }),
          mimeType: outType,
          duration: exactDur,
          muxer: "mediarecorder-fallback",
          limitationNote: "WebCodecs unavailable: rendered in single pass via MediaRecorder (no cross-refresh chapter resume).",
        });
      };
      recorder.start(500);
      const timer = setInterval(() => {
        if (shouldStop && shouldStop()) {
          aborted = true; clearInterval(timer);
          if (recorder.state !== "inactive") recorder.stop();
          return;
        }
        const elapsed = Math.max(0, audioCtx.currentTime - startCtxTime);
        let sIdx = sceneEnds.findIndex((endT) => elapsed < endT);
        if (sIdx === -1) sIdx = loadedAssets.length - 1;
        const sceneStart = sIdx === 0 ? 0 : sceneEnds[sIdx - 1];
        const activeCue = voiceData.cues.find((c) => elapsed >= c.start && elapsed <= c.end) || null;
        drawLongSceneFrame(
          ctx, width, height, loadedAssets[sIdx], niche, topic,
          allBeats[sIdx]?.chapterTitle || topic, Math.max(0, elapsed - sceneStart),
          voiceData.sceneDurations[sIdx] || 5, activeCue, elapsed, elapsed, longScript.hook
        );
        if (onProgress) onProgress(Math.min(99, Math.round((elapsed / exactDur) * 100)));
        if (elapsed >= exactDur) {
          clearInterval(timer);
          if (onProgress) onProgress(100);
          if (recorder.state !== "inactive") recorder.stop();
        }
      }, Math.round(1000 / fps));
    });
  } finally {
    for (const bmp of bmpCache.values()) { try { bmp.close(); } catch {} }
  }
}

/**
 * Extracts 3 non-spoiler promotional vertical Shorts (30-45s) from the Long script.
 * Revision 6: Strictly excludes any chapter marked isAnswer or isClosing so the answer is NEVER leaked.
 */
export function buildPromoShortsFromLongScript(longScript, topic) {
  const safeChapters = (longScript.chapters || []).filter((ch) => !ch.isAnswer && !ch.isClosing);
  const safeSents = [];
  for (const ch of safeChapters) {
    for (const s of splitSentences(ch.narration)) {
      if (s === longScript.hook || s === longScript.mainQuestion) continue;
      if (!safeSents.includes(s)) safeSents.push(s);
    }
  }
  const cta = "Watch the full video.";
  const mid1 = safeChapters[1]?.narration || safeSents.slice(2, 5).join(" ");
  const climaxCh = safeChapters.find((ch) => ch.role === "climax") || safeChapters[safeChapters.length - 1];
  const unexpected = climaxCh?.narration || safeSents.slice(-3).join(" ");

  const buildClip = (angle, hook, body) => {
    const bodySents = splitSentences(body).filter((s) => s.length >= 16);
    const chosen = [];
    let wCount = hook.split(/\s+/).length + cta.split(/\s+/).length;
    for (const s of bodySents) {
      const sw = s.split(/\s+/).length;
      if (chosen.length >= 1 && wCount + sw > 85) break;
      chosen.push(s);
      wCount += sw;
      if (wCount >= 68) break;
    }
    const cleanBody = chosen.length
      ? chosen.join(" ")
      : `${String(body || "").trim().replace(/[.!?]+$/, "")}.`;
    const narration = `${hook} ${cleanBody} ${cta}`.replace(/\s+/g, " ").trim();
    return {
      angle,
      hook,
      narration,
      ending: cta,
      scenes: buildScenesFromNarration(topic, narration, [topic], 8),
    };
  };

  return [
    buildClip("Surprising Moment", longScript.hook, mid1),
    buildClip("Unanswered Question", longScript.mainQuestion, safeSents.slice(1, 5).join(" ")),
    buildClip("Unexpected Fact", `${topic} hides an unexpected twist.`, unexpected),
  ];
}

/**
 * Separate Long Video QC (16:9, <= 480s, shortfallWarning does NOT fail QC — Revision 5).
 */
export function runLongQualityControl(longJob, renderResult, width, height, totalBeats, totalCues, realPhotosCount) {
  const ratioOk = Math.abs(width / Math.max(1, height) - 16 / 9) < 0.05;
  const durOk = renderResult.duration > 0 && renderResult.duration <= 480;
  const sizeOk = renderResult.blob.size >= 150_000;
  const cuesOk = totalCues >= Math.max(4, Math.floor(totalBeats * 0.5));
  const photosOk = realPhotosCount >= 1;

  const targetSec = Math.max(1, Number(longJob.targetMinutes || 4) * 60);
  const minRequiredSec = targetSec * 0.80;
  const underTarget80 = renderResult.duration < minRequiredSec;

  const reasons = [];
  if (!ratioOk) reasons.push(`Aspect ratio ${width}x${height} is not 16:9`);
  if (!durOk) reasons.push(`Duration ${renderResult.duration}s exceeds 8:00 (480s) limit`);
  if (!sizeOk) reasons.push("Rendered Long Video file too small");
  if (!cuesOk) reasons.push("Caption cues out of sync or missing");
  if (!photosOk) reasons.push("No verified Wikimedia photos matched");

  const warnings = [];
  const sw = longJob.shortfallWarning || longJob.script?.shortfallWarning;
  if (sw) warnings.push(sw);
  if (underTarget80) {
    warnings.push(`Duration ${renderResult.duration}s is below 80% of ${longJob.targetMinutes}m target (${minRequiredSec.toFixed(0)}s). Status: Perlu ditinjau.`);
  }

  const passed = reasons.length === 0 && !underTarget80;
  const needsReview = reasons.length === 0 && underTarget80;

  return {
    passed,
    needsReview,
    statusLabel: passed ? "PASS" : needsReview ? "Perlu ditinjau" : "FAIL",
    ratio: `${width}x${height}`,
    durationSeconds: Number(renderResult.duration.toFixed(2)),
    sizeBytes: renderResult.blob.size,
    realPhotosCount,
    warnings,
    reasons,
  };
}

/**
 * Separate Promo Short QC (9:16, 25-48s, ends with "Watch the full video", never leaks answer).
 */
export function runPromoShortQualityControl(promoScript, assets, renderResult, answerText = "") {
  const realPhotos = assets.filter((a) => a.bitmap !== null).length;
  const durOk = renderResult.duration >= 25 && renderResult.duration <= 48;
  const hasCta = /watch the full video/i.test(promoScript.narration || "");
  const answerLeak = answerText && answerText.length > 35 && promoScript.narration.includes(answerText.slice(0, 35));
  const reasons = [];
  if (!durOk) reasons.push(`Promo duration ${renderResult.duration}s outside 25-48s`);
  if (!hasCta) reasons.push('Missing "Watch the full video" ending');
  if (answerLeak) reasons.push("Promo Short leaked the answer");
  if (realPhotos < 1) reasons.push("No verified photos in Promo Short");
  return {
    passed: reasons.length === 0,
    durationSeconds: Number(renderResult.duration.toFixed(2)),
    sizeBytes: renderResult.blob.size,
    reasons,
  };
}

/**
 * Long SEO: YouTube description strictly <= 5,000 chars (Revision 3).
 * Trims number of unique image credits if needed, never stripping required license attribution text.
 */
export function generateLongSEO(niche, topic, sourceUrl, longScript, assets = [], relatedSources = []) {
  const title = `${topic}: The Full Story Explained`.slice(0, 100);
  const nicheTag = `#${niche.replace(/[^A-Za-z0-9]/g, "")}`;
  const hashtags = [nicheTag, "#Science", "#History", "#CuriousByte"];
  const tags = [niche, topic, "documentary", "deep dive", "facts"];

  const chapterLines = (longScript.chapters || []).map((ch, idx) => `${idx + 1}. ${ch.title}`).join("\n");
  const relatedLines = (relatedSources || []).length
    ? `\nRelated References:\n${relatedSources.map((r) => `- ${r.title}: ${r.url}`).join("\n")}`
    : "";
  const baseHeader = `${longScript.hook}\n\n${longScript.mainQuestion}\n\nChapters:\n${chapterLines}\n\nVerified Source: ${sourceUrl}${relatedLines}`;
  const footer = `\n\n${hashtags.join(" ")}`;

  const uniqueCredits = [];
  const seen = new Set();
  for (const a of assets || []) {
    if (!a?.imgUrl || seen.has(a.imgUrl)) continue;
    seen.add(a.imgUrl);
    const lic = String(a.licenseInfo || "").trim();
    const attr = String(a.sourceAttribution || "").trim();
    if (/cc-by|cc by/i.test(lic) && attr) {
      uniqueCredits.push(`- ${attr} (${lic}) — ${a.imgUrl}`);
    } else if (lic && lic !== "NONE") {
      uniqueCredits.push(`- ${attr || "Wikimedia"} (${lic})`);
    }
  }

  let creditsSection = "";
  const maxLen = 5000;
  for (const line of uniqueCredits) {
    const candidateHeader = creditsSection ? `${creditsSection}\n${line}` : `\n\nImage Credits:\n${line}`;
    if (baseHeader.length + candidateHeader.length + footer.length <= maxLen) {
      creditsSection = candidateHeader;
    } else {
      break; // Reduce number of unique images rather than stripping required license attribution
    }
  }

  const description = `${baseHeader}${creditsSection}${footer}`.slice(0, maxLen);
  return { title, description, hashtags, tags };
}
