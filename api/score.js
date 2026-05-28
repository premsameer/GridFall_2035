export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { name, days, level, score } = req.body || {};
  const safeName = String(name || "Anonymous").slice(0, 24);
  const safeDays = Number.isFinite(Number(days)) ? Math.max(0, Math.floor(Number(days))) : 0;
  const safeLevel = Number.isFinite(Number(level)) ? Math.max(1, Math.floor(Number(level))) : 1;
  const safeScore = Number.isFinite(Number(score)) ? Math.max(0, Math.floor(Number(score))) : 0;

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    res.status(200).json({
      ok: true,
      mode: "fallback",
      scores: []
    });
    return;
  }

  const entry = {
    name: safeName,
    days: safeDays,
    level: safeLevel,
    score: safeScore,
    at: new Date().toISOString()
  };

  const member = JSON.stringify(entry);
  const key = "namma-grid:leaderboard";

  await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(["ZADD", key, String(safeDays), member])
  });

  const scores = await getTopScores(redisUrl, redisToken, key);
  res.status(200).json({ ok: true, scores });
}

async function getTopScores(redisUrl, redisToken, key) {
  const response = await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(["ZREVRANGE", key, "0", "9", "WITHSCORES"])
  });
  const data = await response.json();
  return parseLeaderboard(data?.result || []);
}

function parseLeaderboard(raw) {
  const scores = [];
  for (let i = 0; i < raw.length; i += 2) {
    try {
      const entry = JSON.parse(raw[i]);
      scores.push({ ...entry, days: Number(raw[i + 1] || entry.days || 0) });
    } catch (error) {
      scores.push({ name: "Anonymous", days: Number(raw[i + 1] || 0) });
    }
  }
  return scores;
}
