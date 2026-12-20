import { NextResponse } from "next/server";
import { requireAdmin, safeError } from "@/lib/server";

const BAD_DOMAINS =
  /shutterstock|dreamstime|istockphoto|alamy|depositphotos|123rf|openfoodfacts|olx\.|olxcdn|avatars\.mds\.yandex|shafa\.|instagram\.|facebook\.|fbcdn\.|tiktok\.|youtube\.|ytimg\.|pinterest\.|ukrposhta|anc\.ua/i;

function detectImageType(buf: Uint8Array) {
  if (buf.length < 16) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8)
    return { ext: "jpg", mime: "image/jpeg" };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    return { ext: "png", mime: "image/png" };
  if (
    new TextDecoder().decode(buf.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(buf.slice(8, 12)) === "WEBP"
  )
    return { ext: "webp", mime: "image/webp" };
  return null;
}

function cleanProductQuery(name: string) {
  return name
    .replace(/\b\d{2}[./]\d{2}(?:[./]\d{2,4})?\b/g, " ")
    .replace(
      /(?:^|\s)(?:Украина|Україна|США|Польща|Германия|Німеччина|Италия|Італія|Франція|Іспанія|Турція|Туреччина|по штучно|поштучно|по шт)(?=\s|$)/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchBingImages(
  searchQuery: string,
  seen: Set<string>,
  limit: number,
  whiteOnly: boolean,
) {
  const qft = whiteOnly
    ? "+filterui:imagesize-medium+filterui:color2-FGcls_WHITE"
    : "+filterui:imagesize-medium";
  const bingUrl = `https://www.bing.com/images/async?q=${encodeURIComponent(
    searchQuery,
  )}&first=1&count=20&adlt=moderate&qft=${qft}`;
  const r = await fetch(bingUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      "Accept-Language": "uk-UA,uk;q=0.9,en;q=0.8",
    },
  });
  const html = await r.text();
  const items: { url: string; thumb: string; title: string }[] = [];
  const re = /murl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/g;
  let m;
  while ((m = re.exec(html)) !== null && items.length < limit) {
    const u = m[1].replace(/\\u002f/gi, "/");
    if (BAD_DOMAINS.test(u) || seen.has(u)) continue;
    seen.add(u);
    const slice = html.slice(
      Math.max(0, m.index - 350),
      Math.min(html.length, m.index + 400),
    );
    const tMatch = /t&quot;:&quot;([^&"]+)&quot;/.exec(slice);
    const turlMatch = /turl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/.exec(slice);
    items.push({
      url: u,
      thumb: turlMatch ? turlMatch[1].replace(/\\u002f/gi, "/") : u,
      title: tMatch ? tMatch[1] : "",
    });
  }
  return items;
}

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const gtin = (searchParams.get("gtin") || "").trim();
    if (!q && !gtin) {
      return NextResponse.json({ items: [] });
    }

    const cleanedQ = cleanProductQuery(q);
    const seen = new Set<string>();
    const serperKey = process.env.SERPER_API_KEY;
    if (serperKey) {
      const serperSearch = async (sq: string, limit: number) => {
        const r = await fetch("https://google.serper.dev/images", {
          method: "POST",
          headers: {
            "X-API-KEY": serperKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ q: sq, gl: "ua", hl: "uk", num: 12 }),
        });
        if (!r.ok) return null;
        const j = await r.json();
        const out: { url: string; thumb: string; title: string }[] = [];
        for (const x of j.images || []) {
          if (out.length >= limit) break;
          if (!x.imageUrl || BAD_DOMAINS.test(x.imageUrl) || seen.has(x.imageUrl))
            continue;
          seen.add(x.imageUrl);
          out.push({
            url: x.imageUrl,
            thumb: x.thumbnailUrl || x.imageUrl,
            title: x.title || "",
          });
        }
        return out;
      };

      const items: { url: string; thumb: string; title: string }[] = [];
      let okAny = false;
      if (gtin) {
        const byGtin = await serperSearch(gtin, 8);
        if (byGtin) {
          okAny = true;
          items.push(...byGtin);
        }
      }
      if (cleanedQ && items.length < 12) {
        const byName = await serperSearch(cleanedQ, 12 - items.length);
        if (byName) {
          okAny = true;
          items.push(...byName);
        }
      }
      if (okAny) {
        return NextResponse.json({ items });
      }
    }

    const items: { url: string; thumb: string; title: string }[] = [];
    if (gtin) {
      items.push(...(await fetchBingImages(gtin, seen, 6, false)));
    }
    if (gtin && cleanedQ && items.length < 12) {
      items.push(
        ...(await fetchBingImages(
          `${gtin} ${cleanedQ}`,
          seen,
          12 - items.length,
          false,
        )),
      );
    }
    if (cleanedQ && items.length < 12) {
      items.push(
        ...(await fetchBingImages(cleanedQ, seen, 12 - items.length, true)),
      );
    }
    return NextResponse.json({ items });
  } catch (e) {
    const x = safeError(e);
    return NextResponse.json({ message: x.message }, { status: x.status });
  }
}

export async function POST(request: Request) {
  try {
    const { client } = await requireAdmin();
    const body = await request.json().catch(() => null);
    const url = typeof body?.url === "string" ? body.url : "";
    if (!/^https?:\/\//i.test(url)) {
      return NextResponse.json(
        { message: "Некоректне посилання на зображення." },
        { status: 400 },
      );
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      },
    }).finally(() => clearTimeout(timer));
    if (!r.ok) {
      return NextResponse.json(
        { message: "Не вдалося завантажити вибране фото." },
        { status: 400 },
      );
    }
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > 5 * 1024 * 1024) {
      return NextResponse.json(
        { message: "Зображення більше 5 МБ." },
        { status: 400 },
      );
    }
    const info = detectImageType(bytes);
    if (!info) {
      return NextResponse.json(
        { message: "Підтримуються лише JPG, PNG або WebP." },
        { status: 400 },
      );
    }
    const path = `${crypto.randomUUID()}.${info.ext}`;
    const { error } = await client.storage
      .from("products")
      .upload(path, bytes, { contentType: info.mime, upsert: false });
    if (error) throw error;
    const { data } = client.storage.from("products").getPublicUrl(path);
    return NextResponse.json({ url: data.publicUrl });
  } catch (e) {
    const x = safeError(e);
    return NextResponse.json({ message: x.message }, { status: x.status });
  }
}
