import fs from "node:fs";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((l) => !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

const client = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
);

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);

const categoryArg = typeof args.category === "string" ? args.category : "";
const inStockOnly = Boolean(args["in-stock"]);
const overwriteAuto = Boolean(args["overwrite-auto"]);
const dryRun = Boolean(args["dry-run"]);
const limit = Number(args.limit) || 200;

function cleanName(name) {
  return name
    .replace(/^Дитяче Харчування\s+/i, "")
    .replace(/^нек\s+/i, "Снек ")
    .replace(/^пюре\s+/i, "Пюре ")
    .replace(/Равлие/gi, "Равлик")
    .replace(/\b(Украина|Україна|США|Польша|Италия|Італія|Германия|Німеччина|Іспанія|Турция)\b/gi, "")
    .replace(/\b\d{2}\/\d{2}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractWeightGrams(name) {
  const m = /(\d+)\s*(г|гр|g|мл|ml)\b/i.exec(name);
  return m ? Number(m[1]) : null;
}

function extractKeywords(clean) {
  return clean
    .toLowerCase()
    .split(/[\s+\-.,/()]+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        !/^(дит|дитяче|дитяча|равлик|боб|bob|snail|roll|фруктові|натуральні)$/i.test(w) &&
        !/^\d+(г|гр|g|мл|ml)?$/i.test(w),
    );
}

function detectImageType(buf) {
  if (buf.length < 16) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8) return { ext: "jpg", mime: "image/jpeg" };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    return { ext: "png", mime: "image/png" };
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  )
    return { ext: "webp", mime: "image/webp" };
  return null;
}

async function fetchWithTimeout(url, opts = {}, ms = 9000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      ...opts,
      signal: ctrl.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "*/*",
        ...(opts.headers || {}),
      },
    });
  } finally {
    clearTimeout(t);
  }
}

// Block watermarked marketplaces (prom.ua stores often overlay text) and social/stock sites
const BAD_DOMAINS =
  /shutterstock|dreamstime|istockphoto|alamy|depositphotos|123rf|openfoodfacts|olx\.|shafa\.|instagram\.|facebook\.|fbcdn\.|tiktok\.|youtube\.|ytimg\.|pinterest\.|ukrposhta|prom\.ua|big\.ua|crafta\.|listex\.info/i;

const TOP_STUDIO_DOMAINS =
  /rozetka\.com\.ua|maudau\.com\.ua|epicentrk\.ua|varus\.ua|silpo\.ua|atbmarket\.com|zakaz\.ua|fozzyshop\.ua|novus\.online|auchan\.ua|bob-snail\.com/i;

const CLEAN_STUDIO_DOMAINS =
  /rozetka\.com\.ua|maudau\.com\.ua|epicentrk\.ua|eva\.ua|varus\.ua|silpo\.ua|atbmarket\.com|zakaz\.ua|fozzyshop\.ua|novus\.online|auchan\.ua|makeup\.com\.ua|biotus\.ua|iherb\.com|bob-snail\.com|apteka911\.ua|liki\.ua|dobavki\.ua/i;

const FLAVORS = [
  "яблук",
  "груш",
  "малин",
  "полуниц",
  "манго",
  "чорниц",
  "смород",
  "персик",
  "ожин",
  "ананас",
  "банан",
  "дин",
  "абрикос",
  "гарбуз",
  "слив",
  "чорнослив",
  "хурм",
  "гуав",
  "кокос",
];

function scoreCandidate(item, keywords, weightGrams) {
  const { url, title = "", pageUrl = "" } = item;
  let score = 0;
  if (TOP_STUDIO_DOMAINS.test(url)) score += 50;
  else if (CLEAN_STUDIO_DOMAINS.test(url)) score += 15;
  else return -999;

  if (/\.png(\?|$)/i.test(url)) score += 6;
  if (/\/section\/|\/category\/|banner|logo|icon/i.test(url)) return -999;
  if (/thumb|small|_s\.|_xs\.|100x100|150x150/i.test(url)) score -= 30;

  const hay = `${title} ${pageUrl} ${url}`.toLowerCase();

  // Reject conflicting flavors (e.g., product is Банан-Смородина, image says Яблуко)
  const kwJoined = keywords.join(" ");
  for (const fl of FLAVORS) {
    if (!kwJoined.includes(fl) && hay.includes(fl)) {
      return -999;
    }
  }

  // Check conflicting weight in title/url (e.g. product is 20g, image says 60g or 120g)
  if (weightGrams) {
    const foundWeights = [...hay.matchAll(/\b(\d+)\s*(г|гр|g|мл|ml)\b/gi)].map((m) =>
      Number(m[1]),
    );
    if (foundWeights.length > 0) {
      if (foundWeights.includes(weightGrams)) {
        score += 35;
      } else {
        return -999;
      }
    }
  }

  let matchedKw = 0;
  for (const kw of keywords) {
    if (hay.includes(kw)) {
      matchedKw++;
      score += 20;
    }
  }

  // Require full or near-full keyword match
  if (keywords.length >= 2 && matchedKw < keywords.length - 1) {
    return -999;
  }

  return score;
}

async function searchBingImages(query, keywords, weightGrams, whiteBg = true) {
  try {
    const qft = whiteBg
      ? "&qft=+filterui:imagesize-medium+filterui:color2-FGcls_WHITE"
      : "&qft=+filterui:imagesize-medium";
    const url = `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=1&count=25&adlt=moderate${qft}`;
    const r = await fetchWithTimeout(url, {
      headers: { "Accept-Language": "uk-UA,uk;q=0.9,en;q=0.8" },
    });
    if (!r.ok) return [];
    const html = await r.text();
    const items = [];
    const re = /murl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const u = m[1].replace(/\\u002f/gi, "/");
      if (BAD_DOMAINS.test(u)) continue;
      const slice = html.slice(
        Math.max(0, m.index - 400),
        Math.min(html.length, m.index + 500),
      );
      const tMatch = /t&quot;:&quot;([^&"]+)&quot;/.exec(slice);
      const pMatch = /purl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/.exec(slice);
      const cand = {
        url: u,
        title: tMatch ? tMatch[1] : "",
        pageUrl: pMatch ? pMatch[1].replace(/\\u002f/gi, "/") : "",
      };
      const sc = scoreCandidate(cand, keywords, weightGrams);
      if (sc > 0) items.push({ ...cand, score: sc });
    }
    return items.sort((a, b) => b.score - a.score).map((x) => x.url);
  } catch {
    return [];
  }
}

async function downloadValidImage(urls) {
  for (const url of urls.slice(0, 6)) {
    try {
      const r = await fetchWithTimeout(url);
      if (!r.ok) continue;
      const arr = new Uint8Array(await r.arrayBuffer());
      if (arr.length < 10 * 1024 || arr.length > 5 * 1024 * 1024) continue;
      const buf = Buffer.from(arr);
      const info = detectImageType(buf);
      if (!info) continue;
      return { buf, ...info, sourceUrl: url };
    } catch {
      continue;
    }
  }
  return null;
}

(async () => {
  let q = client
    .from("products")
    .select("id,name,gtin,category,image,stock")
    .order("stock", { ascending: false });
  if (categoryArg) q = q.eq("category", categoryArg);
  const { data: allRows, error } = await q;
  if (error) throw error;

  const rows = allRows
    .filter((p) => {
      if (categoryArg && p.category !== categoryArg) return false;
      if (inStockOnly && !(p.stock > 0)) return false;
      const isPlaceholder =
        !p.image ||
        p.image === "/images/no-photo.svg" ||
        p.image === "/images/chia.jpg";
      const isAuto = p.image && p.image.includes("/storage/v1/object/public/products/auto/");
      return isPlaceholder || (overwriteAuto && isAuto);
    })
    .slice(0, limit);

  console.log(`Found ${rows.length} products needing images.`);

  let ok = 0;
  let miss = 0;

  for (const p of rows) {
    const clean = cleanName(p.name);
    const weightGrams = extractWeightGrams(clean);
    const keywords = extractKeywords(clean);
    const realGtin =
      p.gtin && /^\d{12,13}$/.test(p.gtin) && !/^(29|99)/.test(p.gtin)
        ? p.gtin
        : "";
    let candidates = [];

    if (realGtin) {
      candidates = await searchBingImages(
        `${realGtin} ${clean}`,
        keywords,
        weightGrams,
        true,
      );
    }
    if (!candidates.length) {
      candidates = await searchBingImages(clean, keywords, weightGrams, true);
    }
    if (!candidates.length) {
      candidates = await searchBingImages(clean, keywords, weightGrams, false);
    }

    const img = await downloadValidImage(candidates);
    if (!img) {
      console.log(`MISS: ${p.id} | ${clean}`);
      miss++;
      continue;
    }

    if (dryRun) {
      console.log(`DRY OK: ${p.id} | ${clean} -> ${img.sourceUrl}`);
      ok++;
      continue;
    }

    const storagePath = `auto/${p.id}-${crypto.randomUUID().slice(0, 8)}.${img.ext}`;
    const { error: upErr } = await client.storage
      .from("products")
      .upload(storagePath, img.buf, {
        contentType: img.mime,
        upsert: true,
      });
    if (upErr) {
      console.log(`UPLOAD ERR: ${p.id} | ${upErr.message}`);
      miss++;
      continue;
    }
    const { data: pub } = client.storage
      .from("products")
      .getPublicUrl(storagePath);

    const { error: dbErr } = await client
      .from("products")
      .update({ image: pub.publicUrl })
      .eq("id", p.id);
    if (dbErr) {
      console.log(`DB ERR: ${p.id} | ${dbErr.message}`);
      miss++;
      continue;
    }
    console.log(`OK: ${p.id} | ${clean} <- ${img.sourceUrl}`);
    ok++;
  }

  console.log(`DONE! Found & uploaded: ${ok}, Missed: ${miss}`);
})();
