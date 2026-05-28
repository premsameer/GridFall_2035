export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    res.status(200).json({ scores: [] });
    return;
  }

  const response = await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(["ZREVRANGE", "namma-grid:leaderboard", "0", "9", "WITHSCORES"])
  });

  const data = await response.json();
  res.status(200).json({ scores: parseLeaderboard(data?.result || []) });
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
