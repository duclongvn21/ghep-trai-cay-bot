// Trinh sát (Scout): thu thập cơ hội từ các API công khai.
// Mỗi nguồn trả về [{ id, source, title, url, pay, text, postedAt }]
const UA = { "User-Agent": "ai-team-job-scout/1.0" };
const strip = (html = "") =>
  html.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
// Mô tả việc chỉ giữ phần đầu cho gọn; link gốc luôn được giữ để xem đủ.
const clip = (s, n = 1500) => (s.length > n ? s.slice(0, n) + "…" : s);

async function getJSON(url, headers = {}) {
  const res = await fetch(url, { headers: { ...UA, ...headers } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

export async function remoteok() {
  const data = await getJSON("https://remoteok.com/api");
  return data.filter((j) => j.id).slice(0, 50).map((j) => ({
    id: `remoteok:${j.id}`, source: "RemoteOK", title: `${j.position} @ ${j.company}`,
    url: j.url, pay: j.salary_min ? `$${j.salary_min}-${j.salary_max}/năm` : "",
    text: clip(`${(j.tags || []).join(", ")}. ${strip(j.description)}`), postedAt: j.date,
  }));
}

export async function remotive() {
  const data = await getJSON("https://remotive.com/api/remote-jobs?limit=50");
  return data.jobs.map((j) => ({
    id: `remotive:${j.id}`, source: "Remotive", title: `${j.title} @ ${j.company_name}`,
    url: j.url, pay: j.salary || "", text: clip(`${j.job_type}. ${strip(j.description)}`),
    postedAt: j.publication_date,
  }));
}

export async function hnHiring() {
  const stories = await getJSON(
    "https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=5"
  );
  const story = stories.hits.find((h) => /who is hiring/i.test(h.title));
  if (!story) return [];
  const c = await getJSON(
    `https://hn.algolia.com/api/v1/search?tags=comment,story_${story.objectID}&hitsPerPage=100`
  );
  return c.hits
    .filter((h) => h.parent_id == story.objectID && /remote/i.test(h.comment_text || ""))
    .map((h) => {
      const text = strip(h.comment_text);
      return {
        id: `hn:${h.objectID}`, source: "HN Who is hiring", title: text.split("|")[0].slice(0, 100),
        url: `https://news.ycombinator.com/item?id=${h.objectID}`, pay: "", text: clip(text),
        postedAt: h.created_at,
      };
    });
}

export async function githubBounties() {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const q = encodeURIComponent('label:bounty,"💎 Bounty" state:open is:issue no:assignee');
  const data = await getJSON(
    `https://api.github.com/search/issues?q=${q}&sort=created&order=desc&per_page=40`, headers
  );
  return data.items.map((i) => ({
    id: `gh:${i.id}`, source: "GitHub bounty", title: i.title, url: i.html_url,
    pay: (i.body || "").match(/\$\s?\d[\d,]*/)?.[0] || "",
    text: clip(strip(i.body || "")), postedAt: i.created_at,
  }));
}

export async function redditForHire() {
  const data = await getJSON("https://www.reddit.com/r/forhire/new.json?limit=50");
  return data.data.children
    .map((c) => c.data)
    .filter((p) => /\[hiring\]/i.test(p.title))
    .map((p) => ({
      id: `reddit:${p.id}`, source: "r/forhire", title: p.title,
      url: `https://www.reddit.com${p.permalink}`, pay: p.title.match(/\$\s?\d[\d,.]*/)?.[0] || "",
      text: clip(p.selftext || ""), postedAt: new Date(p.created_utc * 1000).toISOString(),
    }));
}

export const FETCHERS = { remoteok, remotive, hnHiring, githubBounties, redditForHire };
