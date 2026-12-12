import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Users,
  Swords,
  History,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  BarChart3,
  ShieldCheck,
  Award,
  Flame,
  Crosshair,
  Wheat,
} from 'lucide-react';
import { supabase } from './supabaseClient';

const TIERS = [
  'IRON',
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM',
  'EMERALD',
  'DIAMOND',
  'MASTER',
  'GRANDMASTER',
  'CHALLENGER',
];

const DIVISIONS = ['IV', 'III', 'II', 'I'];

const TIER_BASE = {
  IRON: 0,
  BRONZE: 400,
  SILVER: 800,
  GOLD: 1200,
  PLATINUM: 1600,
  EMERALD: 2000,
  DIAMOND: 2400,
  MASTER: 2800,
  GRANDMASTER: 2800,
  CHALLENGER: 2800,
};

const DIVISION_STEP = {
  IV: 0,
  III: 100,
  II: 200,
  I: 300,
};

const TIER_COLORS = {
  IRON: '#6B7280',
  BRONZE: '#B45309',
  SILVER: '#94A3B8',
  GOLD: '#F59E0B',
  PLATINUM: '#06B6D4',
  EMERALD: '#10B981',
  DIAMOND: '#60A5FA',
  MASTER: '#A855F7',
  GRANDMASTER: '#EF4444',
  CHALLENGER: '#FACC15',
};

const SERIES_PALETTE = [
  '#C89B3C',
  '#0AC8B9',
  '#60A5FA',
  '#A855F7',
  '#F43F5E',
  '#34D399',
  '#FB923C',
  '#E879F9',
];

const CHAMPION_KEY_OVERRIDES = {
  wukong: 'MonkeyKing',
  chogath: 'Chogath',
  khazix: 'Khazix',
  kogmaw: 'KogMaw',
  reksai: 'RekSai',
  velkoz: 'Velkoz',
  leesin: 'LeeSin',
  masteryi: 'MasterYi',
  missfortune: 'MissFortune',
  tahmkench: 'TahmKench',
  twistedfate: 'TwistedFate',
  xinzhao: 'XinZhao',
  aurelionsol: 'AurelionSol',
  drmundo: 'DrMundo',
  jarvaniv: 'JarvanIV',
  renataglasc: 'Renata',
  nunuwillump: 'Nunu',
  nunu: 'Nunu',
  belveth: 'Belveth',
  ksante: 'KSante',
};

const VERIFICATION_ICONS = [28, 29, 0, 1, 2, 7];
const DEFAULT_DDRAGON_VERSION = '16.24.1';
const FALLBACK_CHAMPION_IMG = `https://ddragon.leagueoflegends.com/cdn/${DEFAULT_DDRAGON_VERSION}/img/champion/Ahri.png`;

function getProfileIconUrl(iconId, version = DEFAULT_DDRAGON_VERSION) {
  const safeId = Number.isFinite(Number(iconId)) && Number(iconId) >= 0 ? Number(iconId) : 29;
  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${safeId}.png`;
}

function getChampionIconUrl(championName, version = DEFAULT_DDRAGON_VERSION) {
  if (!championName) return FALLBACK_CHAMPION_IMG;
  const raw = String(championName).trim();
  const compact = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();

  if (CHAMPION_KEY_OVERRIDES[compact]) {
    return `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${CHAMPION_KEY_OVERRIDES[compact]}.png`;
  }

  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’.\s]/g, '');

  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${cleaned || 'Ahri'}.png`;
}

function normalizeRole(role) {
  if (!role || role === 'INVALID' || role === 'NONE' || role === 'UNKNOWN') {
    return 'MID';
  }
  return String(role).toUpperCase();
}

function toTotalLp(tier, division, lp = 0) {
  const upperTier = (tier || 'UNRANKED').toUpperCase();
  if (upperTier === 'UNRANKED') return Number(lp) || 0;
  const base = TIER_BASE[upperTier] ?? 1200;
  const isApex = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(upperTier);
  const divBonus = isApex ? 0 : (DIVISION_STEP[division] ?? 0);
  const numericLp = Number(lp) || 0;
  return base + divBonus + numericLp;
}

function formatRank(totalLp, tierOverride) {
  if (tierOverride === 'UNRANKED') {
    return `UNRANKED · ${Number(totalLp) || 0} LP`;
  }
  const safeLp = Math.max(0, Number(totalLp) || 0);
  if (safeLp >= 2800) {
    const masterLp = safeLp - 2800;
    if (safeLp >= 3400) return `CHALLENGER ${masterLp} LP`;
    if (safeLp >= 3100) return `GRANDMASTER ${masterLp} LP`;
    return `MASTER ${masterLp} LP`;
  }
  const tierIndex = Math.min(Math.floor(safeLp / 400), 6);
  const tier = TIERS[tierIndex];
  const withinTier = safeLp - tierIndex * 400;
  const divIndex = Math.min(Math.floor(withinTier / 100), 3);
  const division = DIVISIONS[divIndex];
  const lp = withinTier % 100;
  return `${tier} ${division} · ${lp} LP`;
}

function getTierFromTotalLp(totalLp, tierOverride) {
  if (tierOverride === 'UNRANKED') return 'SILVER';
  const safeLp = Math.max(0, Number(totalLp) || 0);
  if (safeLp >= 3400) return 'CHALLENGER';
  if (safeLp >= 3100) return 'GRANDMASTER';
  if (safeLp >= 2800) return 'MASTER';
  const tierIndex = Math.min(Math.floor(safeLp / 400), 6);
  return TIERS[tierIndex];
}

function formatKda(kills = 0, deaths = 0, assists = 0) {
  const k = Number(kills) || 0;
  const d = Number(deaths) || 0;
  const a = Number(assists) || 0;
  const ratio = d === 0 ? (k + a).toFixed(2) : ((k + a) / d).toFixed(2);
  return `${k}/${d}/${a} (${ratio})`;
}

function extractCsFromNotes(notes = '') {
  const match = String(notes).match(/(\d+)\s*CS/i);
  return match ? Number(match[1]) : 0;
}

function getMaxStreak(orderedMatches = []) {
  let current = 0;
  let best = 0;
  for (const m of orderedMatches) {
    if (m.result === 'WIN' || m.win === true) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export default function App() {
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncingPlayerId, setSyncingPlayerId] = useState(null);
  const [activeTab, setActiveTab] = useState('leaderboard');
  const [toast, setToast] = useState(null);
  const [ddragonVersion, setDdragonVersion] = useState(DEFAULT_DDRAGON_VERSION);

  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [showAddMatch, setShowAddMatch] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);
  const [filterPlayerId, setFilterPlayerId] = useState('all');

  const [verificationIconId, setVerificationIconId] = useState(29);
  const [detectedIconId, setDetectedIconId] = useState(null);

  const [playerForm, setPlayerForm] = useState({
    name: '',
    tag: '10074',
  });

  const [matchForm, setMatchForm] = useState({
    player_id: '',
    champion: '',
    result: 'WIN',
    lp_delta: 22,
    kills: 8,
    deaths: 3,
    assists: 7,
    notes: '',
  });

  useEffect(() => {
    fetch('https://ddragon.leagueoflegends.com/api/versions.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((versions) => {
        if (Array.isArray(versions) && versions[0]) {
          setDdragonVersion(versions[0]);
        }
      })
      .catch(() => {});
  }, []);

  const showNotice = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const loadData = async (isBackground = false) => {
    if (!supabase) {
      setLoading(false);
      showNotice(
        'error',
        'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el entorno.'
      );
      return;
    }
    if (isBackground) setSyncing(true);
    else setLoading(true);

    try {
      const [{ data: playersData, error: pError }, { data: matchesData, error: mError }] =
        await Promise.all([
          supabase.from('players').select('*').order('created_at', { ascending: true }),
          supabase.from('matches').select('*').order('created_at', { ascending: false }),
        ]);

      if (pError) throw pError;
      if (mError) throw mError;

      const loadedPlayers = playersData || [];
      const loadedMatches = matchesData || [];

      setPlayers(loadedPlayers);
      setMatches(loadedMatches);

      if (loadedPlayers.length > 0) {
        setMatchForm((prev) => ({
          ...prev,
          player_id: prev.player_id || loadedPlayers[0].id,
        }));
      }
    } catch (err) {
      showNotice('error', err.message || 'Error cargando datos desde Supabase.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    loadData();
    if (!supabase) return;

    const channel = supabase
      .channel('soloq-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players' },
        () => loadData(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches' },
        () => loadData(true)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const openAddPlayerModal = () => {
    const randomIcon =
      VERIFICATION_ICONS[Math.floor(Math.random() * VERIFICATION_ICONS.length)];
    setVerificationIconId(randomIcon);
    setDetectedIconId(null);
    setShowAddPlayer(true);
  };

  const enrichedPlayers = useMemo(() => {
    const matchesByPlayer = new Map();
    for (const m of matches) {
      const list = matchesByPlayer.get(m.player_id) || [];
      list.push(m);
      matchesByPlayer.set(m.player_id, list);
    }

    const computed = players.map((p, idx) => {
      const pMatches = (matchesByPlayer.get(p.id) || []).slice().sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      );

      const detectedTier = p.initial_tier || 'UNRANKED';
      const baseTotalLp = toTotalLp(
        detectedTier,
        p.initial_division,
        p.initial_lp
      );

      let runningLp = baseTotalLp;
      const historyPoints = [
        { label: 'Inicio', lp: runningLp, delta: 0, result: null },
      ];

      let wins = 0;
      let totalKills = 0;
      let totalDeaths = 0;
      let totalAssists = 0;
      let totalCs = 0;
      const champCounts = new Map();

      pMatches.forEach((m, mIdx) => {
        const delta = Number(m.lp_delta ?? m.lp_change) || 0;
        runningLp = Math.max(0, runningLp + delta);
        if (m.result === 'WIN' || m.win === true) wins += 1;
        totalKills += Number(m.kills) || 0;
        totalDeaths += Number(m.deaths) || 0;
        totalAssists += Number(m.assists) || 0;
        totalCs += extractCsFromNotes(m.notes);

        if (m.champion) {
          champCounts.set(m.champion, (champCounts.get(m.champion) || 0) + 1);
        }

        historyPoints.push({
          label: `P${mIdx + 1}`,
          lp: runningLp,
          delta,
          result: m.result,
          champion: m.champion,
        });
      });

      const games = pMatches.length;
      const losses = games - wins;
      const winrate = games > 0 ? Math.round((wins / games) * 100) : 0;
      const lpGained = runningLp - baseTotalLp;
      const kdaNumeric =
        totalDeaths === 0
          ? totalKills + totalAssists
          : (totalKills + totalAssists) / totalDeaths;
      const avgKda = kdaNumeric.toFixed(2);
      const avgCs = games > 0 ? Math.round(totalCs / games) : 0;
      const maxStreak = getMaxStreak(pMatches);

      let mostPlayedChamp = p.main_champ || 'Ahri';
      if (champCounts.size > 0) {
        mostPlayedChamp = [...champCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      }

      const lastFive = pMatches.slice(-5).map((m) => m.result || (m.win ? 'WIN' : 'LOSS'));
      const iconId =
        p.profile_icon_id ??
        p.profileIconId ??
        VERIFICATION_ICONS[idx % VERIFICATION_ICONS.length];

      return {
        ...p,
        iconId,
        seriesColor: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        baseTotalLp,
        currentLp: runningLp,
        lpGained,
        games,
        wins,
        losses,
        winrate,
        kdaNumeric,
        avgKda,
        avgCs,
        maxStreak,
        mostPlayedChamp,
        lastFive,
        rankLabel: formatRank(runningLp, detectedTier),
        riotRankLabel: formatRank(baseTotalLp, detectedTier),
        currentTier: getTierFromTotalLp(runningLp, detectedTier),
        historyPoints,
        recentMatches: pMatches.slice().reverse(),
      };
    });

    return computed.sort((a, b) => {
      if (b.currentLp !== a.currentLp) return b.currentLp - a.currentLp;
      return b.lpGained - a.lpGained;
    });
  }, [players, matches]);

  const awards = useMemo(() => {
    if (enrichedPlayers.length === 0) return [];

    const bestClimb = [...enrichedPlayers].sort((a, b) => b.lpGained - a.lpGained)[0];
    const bestWinrate = [...enrichedPlayers]
      .filter((p) => p.games > 0)
      .sort((a, b) => b.winrate - a.winrate || b.wins - a.wins)[0];
    const bestKda = [...enrichedPlayers]
      .filter((p) => p.games > 0)
      .sort((a, b) => b.kdaNumeric - a.kdaNumeric)[0];
    const bestFarm = [...enrichedPlayers]
      .filter((p) => p.avgCs > 0)
      .sort((a, b) => b.avgCs - a.avgCs)[0];
    const bestStreak = [...enrichedPlayers].sort((a, b) => b.maxStreak - a.maxStreak)[0];
    const mostGrind = [...enrichedPlayers].sort((a, b) => b.games - a.games)[0];

    const list = [];

    if (bestClimb) {
      list.push({
        id: 'climb',
        title: 'Mayor subida',
        subtitle: 'Más LP ganados en el reto',
        player: bestClimb,
        value: `${bestClimb.lpGained >= 0 ? '+' : ''}${bestClimb.lpGained} LP`,
        accent: '#C89B3C',
        Icon: TrendingUp,
      });
    }

    if (bestWinrate) {
      list.push({
        id: 'winrate',
        title: 'Rey del Winrate',
        subtitle: `${bestWinrate.wins}V - ${bestWinrate.losses}D`,
        player: bestWinrate,
        value: `${bestWinrate.winrate}% WR`,
        accent: '#10B981',
        Icon: Award,
      });
    }

    if (bestKda) {
      list.push({
        id: 'kda',
        title: 'Manos de seda',
        subtitle: 'Mejor KDA promedio',
        player: bestKda,
        value: `${bestKda.avgKda} KDA`,
        accent: '#0AC8B9',
        Icon: Crosshair,
      });
    }

    if (bestStreak && bestStreak.maxStreak > 0) {
      list.push({
        id: 'streak',
        title: 'Racha imparable',
        subtitle: 'Victorias consecutivas',
        player: bestStreak,
        value: `${bestStreak.maxStreak} seguidas`,
        accent: '#F59E0B',
        Icon: Flame,
      });
    }

    if (bestFarm) {
      list.push({
        id: 'farm',
        title: 'Aspiradora de súbditos',
        subtitle: 'Mejor media de CS',
        player: bestFarm,
        value: `${bestFarm.avgCs} CS`,
        accent: '#60A5FA',
        Icon: Wheat,
      });
    }

    if (mostGrind && mostGrind.games > 0) {
      list.push({
        id: 'grind',
        title: 'Vicio en SoloQ',
        subtitle: 'Más partidas disputadas',
        player: mostGrind,
        value: `${mostGrind.games} partidas`,
        accent: '#A855F7',
        Icon: Swords,
      });
    }

    return list;
  }, [enrichedPlayers]);

  const selectedPlayer = useMemo(
    () => enrichedPlayers.find((p) => p.id === selectedPlayerId) || null,
    [enrichedPlayers, selectedPlayerId]
  );

  const filteredMatches = useMemo(() => {
    const playerMap = new Map(players.map((p) => [p.id, p]));
    return matches
      .filter((m) => filterPlayerId === 'all' || m.player_id === filterPlayerId)
      .map((m) => ({
        ...m,
        player: playerMap.get(m.player_id),
      }));
  }, [matches, players, filterPlayerId]);

  const fetchRiotAccount = async (gameName, tagLine, count = 3) => {
    const res = await fetch('/api/riot-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameName: String(gameName).trim(),
        tagLine: String(tagLine).trim(),
        region: 'euw1',
        count,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se encontró el jugador en Riot API.');
    }
    return data;
  };

  const applyRiotPayload = async (playerRow, riotData, currentMatchesList = matches) => {
    const existingIds = new Set(
      currentMatchesList.map((m) => m.riot_match_id).filter(Boolean)
    );

    const newMatches = (riotData.recentMatches || [])
      .filter((m) => m.riot_match_id && !existingIds.has(m.riot_match_id))
      .map((m) => {
        const cleanRole = normalizeRole(m.role);
        const isWin = m.result === 'WIN';
        const lpDelta = isWin ? 20 : -18;
        return {
          player_id: playerRow.id,
          riot_match_id: m.riot_match_id,
          champion: m.champion || 'Desconocido',
          role: cleanRole,
          win: isWin,
          result: isWin ? 'WIN' : 'LOSS',
          lp_delta: lpDelta,
          lp_change: lpDelta,
          kills: Number(m.kills) || 0,
          deaths: Number(m.deaths) || 0,
          assists: Number(m.assists) || 0,
          notes: `${cleanRole} · ${m.cs ?? 0} CS · Riot`,
          created_at: m.created_at || new Date().toISOString(),
        };
      });

    if (newMatches.length > 0) {
      const { error: insertError } = await supabase
        .from('matches')
        .insert(newMatches);
      if (insertError) throw insertError;
    }

    const detectedRole = normalizeRole(
      riotData.recentMatches?.[0]?.role || playerRow.role || 'MID'
    );
    const topChamp =
      riotData.recentMatches?.[0]?.champion || playerRow.main_champ || 'Lee Sin';

    const playerUpdate = {
      name: riotData.gameName || playerRow.name,
      tag: riotData.tagLine || playerRow.tag,
      role: detectedRole,
      main_champ: topChamp,
      initial_tier: riotData.soloQ?.tier || 'UNRANKED',
      initial_division: riotData.soloQ?.rank || 'I',
      initial_lp: Number(riotData.soloQ?.leaguePoints) || 0,
    };

    const { error: updateError } = await supabase
      .from('players')
      .update(playerUpdate)
      .eq('id', playerRow.id);
    if (updateError) throw updateError;

    return newMatches.length;
  };

  const handleVerifyAndCreatePlayer = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    if (!playerForm.name.trim() || !playerForm.tag.trim()) {
      showNotice('error', 'Indica el Nombre de invocador y el Tag.');
      return;
    }

    setSyncing(true);
    try {
      const cleanName = playerForm.name.trim();
      const cleanTag = playerForm.tag.trim();
      const riotData = await fetchRiotAccount(cleanName, cleanTag, 3);

      setDetectedIconId(riotData.profileIconId);

      if (Number(riotData.profileIconId) !== Number(verificationIconId)) {
        throw new Error(
          'El icono actual en el cliente del LoL no coincide con el icono requerido.'
        );
      }

      const detectedRole = normalizeRole(riotData.recentMatches?.[0]?.role);

      const { data: createdPlayer, error: pError } = await supabase
        .from('players')
        .insert([
          {
            name: riotData.gameName || cleanName,
            tag: riotData.tagLine || cleanTag,
            role: detectedRole,
            main_champ: riotData.recentMatches?.[0]?.champion || 'Lee Sin',
            initial_tier: riotData.soloQ?.tier || 'UNRANKED',
            initial_division: riotData.soloQ?.rank || 'I',
            initial_lp: Number(riotData.soloQ?.leaguePoints) || 0,
          },
        ])
        .select()
        .single();

      if (pError) throw pError;

      const addedCount = await applyRiotPayload(createdPlayer, riotData, matches);

      setPlayerForm({ name: '', tag: '10074' });
      setShowAddPlayer(false);
      setMatchForm((prev) => ({ ...prev, player_id: createdPlayer.id }));
      showNotice(
        'success',
        `Verificado ${createdPlayer.name}#${createdPlayer.tag} (${addedCount} partidas cargadas).`
      );
      await loadData(true);
    } catch (err) {
      showNotice('error', err.message || 'No se pudo verificar el jugador en Riot.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncRiotPlayer = async (player, e) => {
    if (e) e.stopPropagation();
    if (!supabase || !player) return;

    setSyncingPlayerId(player.id);
    try {
      const riotData = await fetchRiotAccount(player.name, player.tag, 3);
      const addedCount = await applyRiotPayload(player, riotData, matches);
      showNotice(
        'success',
        addedCount > 0
          ? `Sincronizadas ${addedCount} partidas nuevas de ${player.name}#${player.tag}.`
          : `${player.name}#${player.tag} ya está al día (0 partidas nuevas).`
      );
      await loadData(true);
    } catch (err) {
      showNotice('error', err.message || 'No se pudo sincronizar con Riot.');
    } finally {
      setSyncingPlayerId(null);
    }
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    if (!matchForm.player_id) {
      showNotice('error', 'Selecciona un jugador.');
      return;
    }

    const isWin = matchForm.result === 'WIN';
    const rawDelta = Math.abs(Number(matchForm.lp_delta) || 0);
    const signedDelta = isWin ? rawDelta : -rawDelta;
    const selectedP = players.find((p) => p.id === matchForm.player_id);
    const fallbackRole = normalizeRole(selectedP?.role);

    const { error } = await supabase.from('matches').insert([
      {
        player_id: matchForm.player_id,
        champion: matchForm.champion.trim() || 'Ahri',
        role: fallbackRole,
        win: isWin,
        result: isWin ? 'WIN' : 'LOSS',
        lp_delta: signedDelta,
        lp_change: signedDelta,
        kills: Number(matchForm.kills) || 0,
        deaths: Number(matchForm.deaths) || 0,
        assists: Number(matchForm.assists) || 0,
        notes: matchForm.notes.trim(),
      },
    ]);

    if (error) {
      showNotice('error', error.message);
      return;
    }

    setMatchForm((prev) => ({
      ...prev,
      champion: '',
      notes: '',
    }));
    setShowAddMatch(false);
    showNotice('success', 'Partida registrada y leaderboard actualizado.');
    loadData(true);
  };

  const handleDeleteMatch = async (matchId) => {
    if (!supabase) return;
    const { error } = await supabase.from('matches').delete().eq('id', matchId);
    if (error) {
      showNotice('error', error.message);
      return;
    }
    showNotice('success', 'Partida eliminada.');
    loadData(true);
  };

  const handleDeletePlayer = async (playerId) => {
    if (!supabase) return;
    const { error } = await supabase.from('players').delete().eq('id', playerId);
    if (error) {
      showNotice('error', error.message);
      return;
    }
    if (selectedPlayerId === playerId) setSelectedPlayerId(null);
    if (filterPlayerId === playerId) setFilterPlayerId('all');
    showNotice('success', 'Jugador eliminado.');
    loadData(true);
  };

  const allTimelineSeries = useMemo(() => {
    return enrichedPlayers;
  }, [enrichedPlayers]);

  const timelineBounds = useMemo(() => {
    const allLp = allTimelineSeries.flatMap((p) => p.historyPoints.map((pt) => pt.lp));
    if (allLp.length === 0) return { min: 1000, max: 1600 };
    const minVal = Math.min(...allLp);
    const maxVal = Math.max(...allLp);
    const pad = Math.max(50, Math.round((maxVal - minVal) * 0.15));
    return {
      min: Math.max(0, minVal - pad),
      max: maxVal + pad,
    };
  }, [allTimelineSeries]);

  const maxTimelineSteps = useMemo(() => {
    return Math.max(1, ...allTimelineSeries.map((p) => p.historyPoints.length - 1));
  }, [allTimelineSeries]);

  const getTimelineCoords = (stepIdx, lpVal, width = 760, height = 250) => {
    const padLeft = 52;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 32;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const x =
      padLeft + (maxTimelineSteps === 0 ? 0 : (stepIdx / maxTimelineSteps) * plotW);
    const span = Math.max(1, timelineBounds.max - timelineBounds.min);
    const norm = (lpVal - timelineBounds.min) / span;
    const y = padTop + (1 - Math.min(1, Math.max(0, norm))) * plotH;
    return { x, y };
  };

  return (
    <div className="min-h-screen bg-[#060A12] text-[#F2EAD8] selection:bg-[#C89B3C]/30 selection:text-[#F2EAD8]">
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm shadow-2xl backdrop-blur-md ${
            toast.type === 'error'
              ? 'bg-red-950/95 border-red-500/50 text-red-200'
              : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <header className="border-b border-[#C89B3C]/20 bg-[#080F1C]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D6AC4B] via-[#C89B3C] to-[#7C5A22] flex items-center justify-center text-[#060A12] shadow-lg shadow-[#C89B3C]/20">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-wide text-[#F2EAD8]">
                  SOLOQ CHALLENGE
                </h1>
                <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#0AC8B9]/10 text-[#0AC8B9] border border-[#0AC8B9]/30">
                  Live Ladder
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Liga privada entre amigos · Riot ID, iconos, campeones y premios
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-[#060A12] p-1 rounded-xl border border-slate-800/90">
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeTab === 'leaderboard'
                  ? 'bg-gradient-to-r from-[#D6AC4B] to-[#C89B3C] text-[#060A12] shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>Clasificación</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeTab === 'stats'
                  ? 'bg-[#0AC8B9] text-[#060A12] shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Stats & Premios</span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => loadData(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 bg-[#0B1424] hover:bg-slate-800/80 text-slate-300 text-xs sm:text-sm transition"
              title="Actualizar datos desde Supabase"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncing ? 'animate-spin text-[#0AC8B9]' : ''}`}
              />
              <span className="hidden sm:inline">Refrescar</span>
            </button>

            <button
              type="button"
              onClick={openAddPlayerModal}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 hover:bg-[#0AC8B9]/20 text-[#0AC8B9] text-sm font-medium transition"
            >
              <Users className="w-4 h-4" />
              <span>Añadir jugador</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (players.length === 0) {
                  showNotice('error', 'Primero añade al menos un jugador.');
                  openAddPlayerModal();
                  return;
                }
                setShowAddMatch(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#D6AC4B] to-[#B7892B] hover:from-[#E0B95C] hover:to-[#C69635] text-[#060A12] text-sm font-bold shadow-md shadow-[#C89B3C]/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar partida</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {loading ? (
          <div className="rounded-2xl border border-slate-800/90 bg-[#0B1322] p-12 text-center text-slate-400">
            Cargando datos del reto desde Supabase...
          </div>
        ) : activeTab === 'stats' ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#C89B3C]/25 bg-gradient-to-b from-[#0E182B] to-[#09101D] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#C89B3C]/15 border border-[#C89B3C]/35 flex items-center justify-center text-[#C89B3C]">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base sm:text-lg text-[#F2EAD8]">
                      Premios y mejores stats del reto
                    </h2>
                    <p className="text-xs text-slate-400">
                      Quién manda en cada categoría estadística
                    </p>
                  </div>
                </div>
              </div>

              {awards.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400 rounded-xl border border-slate-800/80 bg-[#060A12]/60">
                  Añade jugadores y registra partidas para repartir los premios de stats.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {awards.map(({ id, title, subtitle, player, value, accent, Icon }) => (
                    <div
                      key={id}
                      onClick={() => setSelectedPlayerId(player.id)}
                      className="rounded-xl border border-slate-800/90 hover:border-[#C89B3C]/45 bg-[#070D19]/90 p-4 cursor-pointer transition flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            {title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {subtitle}
                          </div>
                        </div>
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${accent}18`,
                            color: accent,
                            border: `1px solid ${accent}40`,
                          }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={getProfileIconUrl(player.iconId, ddragonVersion)}
                            alt={`Icono de ${player.name}`}
                            className="w-10 h-10 rounded-xl border border-slate-700 object-cover shrink-0 bg-slate-900"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#F2EAD8] truncate">
                              {player.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              #{player.tag} · {player.mostPlayedChamp}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <img
                            src={getChampionIconUrl(player.mostPlayedChamp, ddragonVersion)}
                            alt={player.mostPlayedChamp}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                            }}
                            className="w-9 h-9 rounded-lg border border-slate-700/80 object-cover bg-slate-900"
                          />
                          <span
                            className="text-sm font-extrabold whitespace-nowrap"
                            style={{ color: accent }}
                          >
                            {value}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#0AC8B9]/25 bg-[#0B1322] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0AC8B9]" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F2EAD8]">
                    Línea temporal de todos los participantes
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Evolución de puntuación partida a partida
                </span>
              </div>

              {allTimelineSeries.length === 0 ? (
                <div className="h-[250px] flex items-center justify-center text-sm text-slate-500">
                  Añade jugadores para ver la línea temporal.
                </div>
              ) : (
                <>
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox="0 0 760 250"
                      className="w-full min-w-[540px] h-[250px] select-none"
                    >
                      {[0, 0.5, 1].map((ratio, idx) => {
                        const y = 20 + (1 - ratio) * 198;
                        const val = Math.round(
                          timelineBounds.min +
                            ratio * (timelineBounds.max - timelineBounds.min)
                        );
                        return (
                          <g key={idx}>
                            <line
                              x1="52"
                              y1={y}
                              x2="740"
                              y2={y}
                              stroke="#1E293B"
                              strokeDasharray="4 4"
                            />
                            <text
                              x="46"
                              y={y + 4}
                              textAnchor="end"
                              className="fill-slate-500 text-[10px]"
                            >
                              {val}
                            </text>
                          </g>
                        );
                      })}

                      {allTimelineSeries.map((player) => {
                        const points = player.historyPoints.map((pt, sIdx) =>
                          getTimelineCoords(sIdx, pt.lp, 760, 250)
                        );
                        const pathD = points
                          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
                          .join(' ');

                        return (
                          <g key={player.id}>
                            <path
                              d={pathD}
                              fill="none"
                              stroke={player.seriesColor}
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            {points.map((pt, i) => (
                              <circle
                                key={i}
                                cx={pt.x}
                                cy={pt.y}
                                r="3.5"
                                fill={player.seriesColor}
                                stroke="#0B1322"
                                strokeWidth="1.5"
                              />
                            ))}
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap gap-2.5">
                    {allTimelineSeries.map((player) => (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => setSelectedPlayerId(player.id)}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#060A12] border border-slate-800 hover:border-slate-600 text-xs text-slate-200 transition"
                      >
                        <img
                          src={getProfileIconUrl(player.iconId, ddragonVersion)}
                          alt={player.name}
                          className="w-5 h-5 rounded-md object-cover"
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: player.seriesColor }}
                        />
                        <span className="font-medium">
                          {player.name} #{player.tag}
                        </span>
                        <span className="text-slate-400">({player.currentLp} pts)</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800/90 bg-[#0B1322] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[#C89B3C]" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F2EAD8]">
                    Estadísticas por participante
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Pulsa una fila para ver ficha completa
                </span>
              </div>

              {enrichedPlayers.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Aún no hay jugadores para mostrar estadísticas.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-800 text-slate-400 bg-[#060A12]/60">
                      <tr>
                        <th className="py-3 px-4">Jugador</th>
                        <th className="py-3 px-4">Liga actual (Riot)</th>
                        <th className="py-3 px-4">W / L (WR)</th>
                        <th className="py-3 px-4">KDA</th>
                        <th className="py-3 px-4">CS med.</th>
                        <th className="py-3 px-4">Campeón main</th>
                        <th className="py-3 px-4">Últimas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {enrichedPlayers.map((p) => (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPlayerId(p.id)}
                          className="hover:bg-slate-900/70 cursor-pointer transition"
                        >
                          <td className="py-3 px-4 font-semibold text-[#F2EAD8] whitespace-nowrap">
                            <div className="inline-flex items-center gap-2.5">
                              <img
                                src={getProfileIconUrl(p.iconId, ddragonVersion)}
                                alt={p.name}
                                className="w-8 h-8 rounded-lg border border-slate-700 object-cover shrink-0 bg-slate-900"
                              />
                              <span>
                                {p.name} #{p.tag}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              style={{ color: TIER_COLORS[p.currentTier] || '#C89B3C' }}
                              className="font-semibold"
                            >
                              {p.rankLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-200">
                            {p.wins}W - {p.losses}L ({p.winrate}%)
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-200">
                            {p.avgKda}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-300">
                            {p.avgCs}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="inline-flex items-center gap-2 text-[#0AC8B9] font-medium">
                              <img
                                src={getChampionIconUrl(p.mostPlayedChamp, ddragonVersion)}
                                alt={p.mostPlayedChamp}
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                                }}
                                className="w-7 h-7 rounded-md border border-slate-700 object-cover shrink-0 bg-slate-900"
                              />
                              <span>{p.mostPlayedChamp}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              {p.lastFive.length === 0 ? (
                                <span className="text-slate-500">—</span>
                              ) : (
                                p.lastFive.map((res, rIdx) => (
                                  <span
                                    key={rIdx}
                                    className={`w-5 h-5 rounded text-[11px] font-bold flex items-center justify-center ${
                                      res === 'WIN'
                                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                                    }`}
                                  >
                                    {res === 'WIN' ? 'V' : 'D'}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1322] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Participantes
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#F2EAD8]">
                  {enrichedPlayers.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1322] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Partidas registradas
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#0AC8B9]">
                  {matches.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1322] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Líder actual
                </div>
                <div className="mt-1.5 flex items-center gap-2 min-w-0">
                  {enrichedPlayers[0] && (
                    <img
                      src={getProfileIconUrl(enrichedPlayers[0].iconId, ddragonVersion)}
                      alt={enrichedPlayers[0].name}
                      className="w-7 h-7 rounded-lg border border-[#C89B3C]/40 object-cover shrink-0"
                    />
                  )}
                  <span className="text-base sm:text-lg font-bold text-[#C89B3C] truncate">
                    {enrichedPlayers[0]
                      ? `${enrichedPlayers[0].name} #${enrichedPlayers[0].tag}`
                      : 'Sin datos'}
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1322] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Mayor subida neta
                </div>
                <div className="mt-1 text-lg font-bold text-emerald-400 truncate">
                  {enrichedPlayers.length > 0
                    ? (() => {
                        const best = [...enrichedPlayers].sort(
                          (a, b) => b.lpGained - a.lpGained
                        )[0];
                        return `${best.name} (${best.lpGained >= 0 ? '+' : ''}${best.lpGained} LP)`;
                      })()
                    : 'Sin datos'}
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-7 rounded-2xl border border-[#C89B3C]/25 bg-[#0B1322] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-[#C89B3C]" />
                    <h2 className="font-bold text-base sm:text-lg text-[#F2EAD8]">
                      Clasificación en vivo
                    </h2>
                  </div>
                  <span className="text-xs text-slate-400">
                    Pulsa un jugador para ver su detalle
                  </span>
                </div>

                {enrichedPlayers.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-slate-400 text-sm">
                      Todavía no hay jugadores verificados en el reto.
                    </p>
                    <button
                      type="button"
                      onClick={openAddPlayerModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C89B3C] text-[#060A12] text-sm font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      Añadir primer jugador
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/70">
                    {enrichedPlayers.map((p, index) => {
                      const tierColor = TIER_COLORS[p.currentTier] || '#C89B3C';
                      return (
                        <div
                          key={p.id}
                          onClick={() => setSelectedPlayerId(p.id)}
                          className="px-5 py-3.5 hover:bg-slate-900/70 cursor-pointer transition flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                                index === 0
                                  ? 'bg-[#C89B3C] text-[#060A12]'
                                  : index === 1
                                    ? 'bg-slate-300 text-slate-900'
                                    : index === 2
                                      ? 'bg-amber-700 text-amber-100'
                                      : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              #{index + 1}
                            </div>

                            <img
                              src={getProfileIconUrl(p.iconId, ddragonVersion)}
                              alt={p.name}
                              className="w-11 h-11 rounded-xl border border-slate-700/90 object-cover shrink-0 bg-slate-900"
                            />

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[#F2EAD8] truncate">
                                  {p.name}
                                </span>
                                <span className="text-xs text-slate-400">
                                  #{p.tag}
                                </span>
                                <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                                  {p.role}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                <span style={{ color: tierColor }} className="font-semibold">
                                  {p.rankLabel}
                                </span>
                                <span>·</span>
                                <span>
                                  {p.wins}W - {p.losses}L ({p.winrate}%)
                                </span>
                                <span>·</span>
                                <span>KDA {p.avgKda}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <img
                              src={getChampionIconUrl(p.mostPlayedChamp, ddragonVersion)}
                              alt={p.mostPlayedChamp}
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                              }}
                              title={`Campeón main: ${p.mostPlayedChamp}`}
                              className="hidden sm:block w-9 h-9 rounded-lg border border-slate-700/80 object-cover bg-slate-900"
                            />

                            <button
                              type="button"
                              disabled={syncingPlayerId === p.id}
                              onClick={(e) => handleSyncRiotPlayer(p, e)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 hover:bg-[#0AC8B9]/20 text-[#0AC8B9] text-xs font-semibold disabled:opacity-50 transition"
                              title="Sincronizar con Riot API"
                            >
                              {syncingPlayerId === p.id ? 'Sync...' : 'Sync Riot'}
                            </button>

                            <div className="text-right min-w-[74px]">
                              <div className="font-extrabold text-sm text-[#F2EAD8]">
                                {p.currentLp} pts
                              </div>
                              <div
                                className={`text-xs font-semibold flex items-center justify-end gap-0.5 ${
                                  p.lpGained >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {p.lpGained >= 0 ? (
                                  <TrendingUp className="w-3.5 h-3.5" />
                                ) : (
                                  <TrendingDown className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {p.lpGained >= 0 ? `+${p.lpGained}` : p.lpGained} LP
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="xl:col-span-5 rounded-2xl border border-slate-800/90 bg-[#0B1322] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#0AC8B9]" />
                      <h2 className="font-bold text-base text-[#F2EAD8]">
                        Progreso de puntuación
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('stats')}
                      className="text-xs text-[#0AC8B9] hover:underline font-medium"
                    >
                      Ver stats y premios →
                    </button>
                  </div>

                  {allTimelineSeries.length === 0 ? (
                    <div className="h-[220px] flex items-center justify-center text-xs text-slate-500">
                      Añade jugadores y partidas para ver la gráfica.
                    </div>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <svg
                        viewBox="0 0 640 220"
                        className="w-full h-[220px] select-none"
                      >
                        {[0, 0.5, 1].map((ratio, idx) => {
                          const y = 18 + (1 - ratio) * 172;
                          const val = Math.round(
                            timelineBounds.min +
                              ratio * (timelineBounds.max - timelineBounds.min)
                          );
                          return (
                            <g key={idx}>
                              <line
                                x1="48"
                                y1={y}
                                x2="622"
                                y2={y}
                                stroke="#1E293B"
                                strokeDasharray="4 4"
                              />
                              <text
                                x="42"
                                y={y + 4}
                                textAnchor="end"
                                className="fill-slate-500 text-[10px]"
                              >
                                {val}
                              </text>
                            </g>
                          );
                        })}

                        {allTimelineSeries.slice(0, 5).map((player) => {
                          const points = player.historyPoints.map((pt, sIdx) =>
                            getTimelineCoords(sIdx, pt.lp, 640, 220)
                          );
                          const pathD = points
                            .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
                            .join(' ');

                          return (
                            <g key={player.id}>
                              <path
                                d={pathD}
                                fill="none"
                                stroke={player.seriesColor}
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              {points.map((pt, i) => (
                                <circle
                                  key={i}
                                  cx={pt.x}
                                  cy={pt.y}
                                  r="3.5"
                                  fill={player.seriesColor}
                                  stroke="#0B1322"
                                  strokeWidth="1.5"
                                />
                              ))}
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap gap-3">
                  {allTimelineSeries.slice(0, 5).map((player) => (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => setSelectedPlayerId(player.id)}
                      className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: player.seriesColor }}
                      />
                      <span>{player.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800/90 bg-[#0B1322] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-[#0AC8B9]" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F2EAD8]">
                    Historial de partidas
                  </h2>
                </div>

                <select
                  value={filterPlayerId}
                  onChange={(e) => setFilterPlayerId(e.target.value)}
                  className="bg-[#060A12] border border-slate-700 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-[#C89B3C]"
                >
                  <option value="all">Todos los jugadores</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} #{p.tag}
                    </option>
                  ))}
                </select>
              </div>

              {filteredMatches.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No hay partidas registradas con el filtro actual.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/70">
                  {filteredMatches.map((m) => {
                    const isWin = m.result === 'WIN' || m.win === true;
                    const delta = Number(m.lp_delta ?? m.lp_change) || 0;
                    return (
                      <div
                        key={m.id}
                        className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-900/50 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={getChampionIconUrl(m.champion, ddragonVersion)}
                            alt={m.champion || 'Campeón'}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                            }}
                            className="w-10 h-10 rounded-xl border border-slate-700/90 object-cover shrink-0 bg-slate-900"
                          />

                          <span
                            className={`px-2.5 py-1 rounded-md text-xs font-bold shrink-0 ${
                              isWin
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {isWin ? 'VICTORIA' : 'DERROTA'}
                          </span>

                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#F2EAD8] truncate">
                              {m.player ? `${m.player.name} #${m.player.tag}` : 'Jugador'}{' '}
                              <span className="text-slate-400 font-normal">
                                con <strong className="text-slate-200">{m.champion}</strong>
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                              <span>KDA {formatKda(m.kills, m.deaths, m.assists)}</span>
                              {m.notes && (
                                <>
                                  <span>·</span>
                                  <span className="truncate max-w-xs">{m.notes}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <span
                            className={`text-sm font-extrabold ${
                              delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {delta >= 0 ? `+${delta} LP` : `${delta} LP`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteMatch(m.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                            title="Eliminar partida"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {showAddPlayer && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C89B3C]/35 bg-[#0B1322] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#0AC8B9]" />
                <h3 className="text-lg font-bold text-[#F2EAD8]">
                  Verificar y añadir jugador
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddPlayer(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVerifyAndCreatePlayer} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">
                    Nombre de invocador
                  </label>
                  <input
                    type="text"
                    required
                    value={playerForm.name}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, name: e.target.value })
                    }
                    placeholder="Ej. SpinerMonkey"
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tag</label>
                  <input
                    type="text"
                    required
                    value={playerForm.tag}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, tag: e.target.value })
                    }
                    placeholder="10074"
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#0AC8B9]/35 bg-[#060A12] p-3.5 text-xs flex items-center gap-3.5">
                <img
                  src={getProfileIconUrl(verificationIconId, ddragonVersion)}
                  alt="Icono de perfil requerido en LoL"
                  className="w-14 h-14 rounded-xl border border-[#0AC8B9]/50 object-cover shrink-0 bg-slate-900"
                />
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-[#0AC8B9]">
                    Pon este icono de perfil en el cliente del LoL
                  </div>
                  <p className="text-slate-400 leading-relaxed">
                    Equipa esta imagen en tu perfil de League of Legends y pulsa{' '}
                    <strong className="text-white">Verificar y guardar</strong>. La liga y
                    partidas se detectarán automáticamente.
                  </p>
                  {detectedIconId !== null && (
                    <div className="flex items-center gap-2 pt-1 text-slate-300">
                      <img
                        src={getProfileIconUrl(detectedIconId, ddragonVersion)}
                        alt="Icono detectado en tu cuenta"
                        className="w-6 h-6 rounded border border-slate-700 object-cover shrink-0"
                      />
                      <span>Último icono leído en tu cuenta</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPlayer(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={syncing}
                  className="px-4 py-2 rounded-xl bg-[#C89B3C] text-[#060A12] text-sm font-semibold hover:bg-[#D6AA4B] disabled:opacity-50"
                >
                  {syncing ? 'Verificando...' : 'Verificar y guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddMatch && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C89B3C]/35 bg-[#0B1322] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F2EAD8]">Registrar partida</h3>
              <button
                type="button"
                onClick={() => setShowAddMatch(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMatch} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Jugador</label>
                <select
                  value={matchForm.player_id}
                  onChange={(e) =>
                    setMatchForm({ ...matchForm, player_id: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} #{p.tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Resultado
                  </label>
                  <select
                    value={matchForm.result}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, result: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="WIN">Victoria (+LP)</option>
                    <option value="LOSS">Derrota (-LP)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Cambio de LP
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={matchForm.lp_delta}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, lp_delta: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-4 sm:col-span-1">
                  <label className="block text-xs text-slate-400 mb-1">
                    Campeón
                  </label>
                  <input
                    type="text"
                    value={matchForm.champion}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, champion: e.target.value })
                    }
                    placeholder="Ahri"
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-2.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">K</label>
                  <input
                    type="number"
                    min="0"
                    value={matchForm.kills}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, kills: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-2.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">D</label>
                  <input
                    type="number"
                    min="0"
                    value={matchForm.deaths}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, deaths: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-2.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">A</label>
                  <input
                    type="number"
                    min="0"
                    value={matchForm.assists}
                    onChange={(e) =>
                      setMatchForm({ ...matchForm, assists: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-2.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Nota opcional
                </label>
                <input
                  type="text"
                  value={matchForm.notes}
                  onChange={(e) =>
                    setMatchForm({ ...matchForm, notes: e.target.value })
                  }
                  placeholder="Ej. Promo / partida muy ajustada"
                  className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddMatch(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#C89B3C] text-[#060A12] text-sm font-semibold hover:bg-[#D6AA4B]"
                >
                  Registrar partida
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedPlayer && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0B1322] p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getProfileIconUrl(selectedPlayer.iconId, ddragonVersion)}
                  alt={selectedPlayer.name}
                  className="w-12 h-12 rounded-xl border border-[#C89B3C]/40 object-cover shrink-0 bg-slate-900"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-[#F2EAD8] truncate">
                    {selectedPlayer.name} #{selectedPlayer.tag}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Rango detectado en Riot: <strong>{selectedPlayer.riotRankLabel}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPlayerId(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-300">
              Puntuación actual:{' '}
              <strong className="text-[#0AC8B9]">{selectedPlayer.rankLabel}</strong>
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">Balance LP</div>
                <div
                  className={`font-bold ${
                    selectedPlayer.lpGained >= 0 ? 'text-[#0AC8B9]' : 'text-rose-400'
                  }`}
                >
                  {selectedPlayer.lpGained >= 0
                    ? `+${selectedPlayer.lpGained}`
                    : selectedPlayer.lpGained}{' '}
                  LP
                </div>
              </div>

              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">Winrate</div>
                <div className="font-bold text-[#F2EAD8]">
                  {selectedPlayer.winrate}% ({selectedPlayer.games} partidas)
                </div>
              </div>

              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">KDA Medio / CS</div>
                <div className="font-bold text-[#F2EAD8]">
                  {selectedPlayer.avgKda} · {selectedPlayer.avgCs} CS
                </div>
              </div>

              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">Campeón más jugado</div>
                <div className="mt-1 flex items-center gap-2 font-bold text-[#F2EAD8]">
                  <img
                    src={getChampionIconUrl(
                      selectedPlayer.mostPlayedChamp,
                      ddragonVersion
                    )}
                    alt={selectedPlayer.mostPlayedChamp}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                    }}
                    className="w-6 h-6 rounded object-cover"
                  />
                  <span>{selectedPlayer.mostPlayedChamp}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-800">
              <button
                type="button"
                onClick={() => handleDeletePlayer(selectedPlayer.id)}
                className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar jugador
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlayerId(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}