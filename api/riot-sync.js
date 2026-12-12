const PLATFORM_BY_REGION = {
  euw1: 'euw1',
  eun1: 'eun1',
  na1: 'na1',
  kr: 'kr',
};

const ROUTING_BY_REGION = {
  euw1: 'europe',
  eun1: 'europe',
  na1: 'americas',
  kr: 'asia',
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = process.env.RIOT_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta RIOT_API_KEY en Vercel' });
  }

  const { gameName, tagLine, region = 'euw1', count = 5 } = req.body || {};
  if (!gameName || !tagLine) {
    return res.status(400).json({ error: 'Faltan gameName o tagLine' });
  }

  const cleanName = String(gameName).trim();
  const cleanTag = String(tagLine).trim();
  const regKey = String(region).toLowerCase().trim();
  const platform = PLATFORM_BY_REGION[regKey] || 'euw1';
  const routing = ROUTING_BY_REGION[regKey] || 'europe';

  const headers = { 'X-Riot-Token': apiKey };

  try {
    const accUrl = `https://${routing}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(cleanName)}/${encodeURIComponent(cleanTag)}`;
    const accRes = await fetch(accUrl, { headers });
    if (!accRes.ok) {
      if (accRes.status === 404) {
        return res.status(404).json({ error: `El jugador ${cleanName}#${cleanTag} no existe en Riot.` });
      }
      if (accRes.status === 429) {
        return res.status(429).json({ error: 'Rate limit de Riot API alcanzado. Espera unos segundos.' });
      }
      const errText = await accRes.text();
      return res.status(accRes.status).json({ error: `Riot account-v1: ${errText}` });
    }

    const account = await accRes.json();
    const puuid = account.puuid;

    const summonerUrl = `https://${platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`;
    const leagueUrl = `https://${platform}.api.riotgames.com/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`;
    const idsUrl = `https://${routing}.api.riotgames.com/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?queue=420&start=0&count=${Math.min(Math.max(Number(count) || 5, 1), 10)}`;

    const [summonerRes, leagueRes, idsRes] = await Promise.all([
      fetch(summonerUrl, { headers }),
      fetch(leagueUrl, { headers }),
      fetch(idsUrl, { headers }),
    ]);

    const summoner = summonerRes.ok ? await summonerRes.json() : null;
    const entries = leagueRes.ok ? await leagueRes.json() : [];
    const soloQ = Array.isArray(entries)
      ? entries.find((e) => e.queueType === 'RANKED_SOLO_5x5')
      : null;

    const matchIds = idsRes.ok ? await idsRes.json() : [];

    const matchDetails = await Promise.all(
      matchIds.map(async (matchId) => {
        const mRes = await fetch(
          `https://${routing}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(matchId)}`,
          { headers }
        );
        if (!mRes.ok) return null;
        const mJson = await mRes.json();
        const p = mJson?.info?.participants?.find((item) => item.puuid === puuid);
        if (!p) return null;

        return {
          riot_match_id: matchId,
          champion: p.championName || 'Desconocido',
          role: p.teamPosition || p.individualPosition || 'MID',
          cs: (Number(p.totalMinionsKilled) || 0) + (Number(p.neutralMinionsKilled) || 0),
          result: p.win ? 'WIN' : 'LOSS',
          kills: p.kills ?? 0,
          deaths: p.deaths ?? 0,
          assists: p.assists ?? 0,
          created_at: new Date(
            mJson.info.gameEndTimestamp || mJson.info.gameCreation || Date.now()
          ).toISOString(),
        };
      })
    );
    

    const recentMatches = matchDetails.filter(Boolean);

    return res.status(200).json({
      puuid,
      gameName: account.gameName,
      tagLine: account.tagLine,
      profileIconId: summoner?.profileIconId ?? null,
      soloQ: soloQ
        ? {
            tier: soloQ.tier,
            rank: soloQ.rank,
            leaguePoints: soloQ.leaguePoints,
            wins: soloQ.wins,
            losses: soloQ.losses,
          }
        : null,
      recentMatches,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error consultando Riot API' });
  }
}