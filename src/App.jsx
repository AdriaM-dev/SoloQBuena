import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Users,
  History,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Award,
  Flame,
  Crosshair,
  Wheat,
  Crown,
  Layers,
  Star,
  Zap,
  Shield,
  Target,
  KeyRound,
  Lock,
  Copy,
  Check,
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
  '#F59E0B',
  '#0AC8B9',
  '#A855F7',
  '#34D399',
  '#F43F5E',
  '#60A5FA',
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
  kaisa: 'Kaisa',
};

const VERIFICATION_ICONS = [28, 29, 0, 1, 2, 7];
const DEFAULT_DDRAGON_VERSION = '16.24.1';
const FALLBACK_CHAMPION_IMG = `https://ddragon.leagueoflegends.com/cdn/${DEFAULT_DDRAGON_VERSION}/img/champion/Ahri.png`;

const TOURNAMENTS_STORAGE_KEY = 'soloq_challenge_tournaments_v2';
const ACTIVE_TOURNAMENT_STORAGE_KEY = 'soloq_challenge_active_tournament_v2';
const UNLOCKED_TOURNAMENTS_STORAGE_KEY = 'soloq_challenge_unlocked_tournaments_v1';
const PLAYER_TOURNAMENT_MAP_KEY = 'soloq_challenge_player_tournament_v2';
const PLAYER_ICONS_MAP_KEY = 'soloq_challenge_player_icons_v2';

const DEFAULT_TOURNAMENTS = [
  {
    id: 'default-soloq',
    name: 'SoloQ Principal',
    subtitle: 'Grupo público inicial de clasificación y LP',
    code: null,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

function generateTournamentCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i += 1) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SOLOQ-${part}`;
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignorar errores de cuota del navegador
  }
}

function getProfileIconUrl(iconId, version = DEFAULT_DDRAGON_VERSION) {
  const numeric = Number(iconId);
  const safeId = Number.isFinite(numeric) && numeric >= 0 ? numeric : 29;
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

function getStreaks(orderedMatches = []) {
  let currentWin = 0;
  let maxWin = 0;
  let currentLoss = 0;
  let maxLoss = 0;
  let currentHighKda = 0;
  let maxHighKda = 0;

  for (const m of orderedMatches) {
    const isWin = m.result === 'WIN' || m.win === true;
    const k = Number(m.kills) || 0;
    const d = Number(m.deaths) || 0;
    const a = Number(m.assists) || 0;
    const kda = d === 0 ? k + a : (k + a) / d;

    if (isWin) {
      currentWin += 1;
      if (currentWin > maxWin) maxWin = currentWin;
      currentLoss = 0;
    } else {
      currentLoss += 1;
      if (currentLoss > maxLoss) maxLoss = currentLoss;
      currentWin = 0;
    }

    if (kda >= 5) {
      currentHighKda += 1;
      if (currentHighKda > maxHighKda) maxHighKda = currentHighKda;
    } else {
      currentHighKda = 0;
    }
  }

  return { maxWin, maxLoss, maxHighKda };
}

export default function App() {
  const [tournaments, setTournaments] = useState(() =>
    readJsonStorage(TOURNAMENTS_STORAGE_KEY, DEFAULT_TOURNAMENTS)
  );
  const [activeTournamentId, setActiveTournamentId] = useState(() => {
    const savedId = localStorage.getItem(ACTIVE_TOURNAMENT_STORAGE_KEY);
    const list = readJsonStorage(TOURNAMENTS_STORAGE_KEY, DEFAULT_TOURNAMENTS);
    if (savedId && list.some((t) => t.id === savedId)) return savedId;
    return list[0]?.id || 'default-soloq';
  });
  const [unlockedTournamentIds, setUnlockedTournamentIds] = useState(() =>
    readJsonStorage(UNLOCKED_TOURNAMENTS_STORAGE_KEY, ['default-soloq'])
  );
  const [playerTournamentMap, setPlayerTournamentMap] = useState(() =>
    readJsonStorage(PLAYER_TOURNAMENT_MAP_KEY, {})
  );
  const [playerIconsMap, setPlayerIconsMap] = useState(() =>
    readJsonStorage(PLAYER_ICONS_MAP_KEY, {})
  );

  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncingPlayerId, setSyncingPlayerId] = useState(null);
  const [activeTab, setActiveTab] = useState('leaderboard');
  const [toast, setToast] = useState(null);
  const [ddragonVersion, setDdragonVersion] = useState(DEFAULT_DDRAGON_VERSION);
  const [copiedCode, setCopiedCode] = useState(false);

  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [showAddMatch, setShowAddMatch] = useState(false);
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [pendingTournamentModal, setPendingTournamentModal] = useState(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);
  const [filterPlayerId, setFilterPlayerId] = useState('all');

  const [verificationIconId, setVerificationIconId] = useState(29);
  const [detectedIconId, setDetectedIconId] = useState(null);

  const [tournamentForm, setTournamentForm] = useState({
    name: '',
    subtitle: '',
  });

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
    writeJsonStorage(TOURNAMENTS_STORAGE_KEY, tournaments);
  }, [tournaments]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_TOURNAMENT_STORAGE_KEY, activeTournamentId);
    } catch {
      // Ignorar
    }
  }, [activeTournamentId]);

  useEffect(() => {
    writeJsonStorage(UNLOCKED_TOURNAMENTS_STORAGE_KEY, unlockedTournamentIds);
  }, [unlockedTournamentIds]);

  useEffect(() => {
    writeJsonStorage(PLAYER_TOURNAMENT_MAP_KEY, playerTournamentMap);
  }, [playerTournamentMap]);

  useEffect(() => {
    writeJsonStorage(PLAYER_ICONS_MAP_KEY, playerIconsMap);
  }, [playerIconsMap]);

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

  const activeTournament = useMemo(
    () =>
      tournaments.find((t) => t.id === activeTournamentId) ||
      tournaments[0] ||
      DEFAULT_TOURNAMENTS[0],
    [tournaments, activeTournamentId]
  );

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      showNotice('success', `Código ${code} copiado.`);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showNotice('error', 'No se pudo copiar al portapapeles.');
    }
  };

  const handleSelectTournament = (tourney) => {
    if (tourney.id === activeTournament.id) return;
    const isUnlocked =
      !tourney.code || unlockedTournamentIds.includes(tourney.id);
    if (isUnlocked) {
      setActiveTournamentId(tourney.id);
      return;
    }
    setJoinCodeInput('');
    setPendingTournamentModal(tourney);
  };

  const handleUnlockTournament = (e) => {
    e.preventDefault();
    if (!pendingTournamentModal) return;
    const entered = joinCodeInput.trim().toUpperCase();
    const expected = String(pendingTournamentModal.code || '').toUpperCase();

    if (!entered || entered !== expected) {
      showNotice('error', 'Código incorrecto para entrar a este torneo.');
      return;
    }

    setUnlockedTournamentIds((prev) =>
      prev.includes(pendingTournamentModal.id)
        ? prev
        : [...prev, pendingTournamentModal.id]
    );
    setActiveTournamentId(pendingTournamentModal.id);
    showNotice(
      'success',
      `Acceso concedido a "${pendingTournamentModal.name}".`
    );
    setPendingTournamentModal(null);
    setJoinCodeInput('');
  };

  const assignPlayerToTournament = (playerId, tournamentId) => {
    setPlayerTournamentMap((prev) => ({
      ...prev,
      [playerId]: tournamentId,
    }));
  };

  const savePlayerIcon = (playerId, iconId) => {
    if (iconId === null || iconId === undefined) return;
    setPlayerIconsMap((prev) => ({
      ...prev,
      [playerId]: Number(iconId),
    }));
  };

  const getPlayerTournamentId = (playerId) => {
    return playerTournamentMap[playerId] || 'default-soloq';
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

      setPlayerIconsMap((prev) => {
        const next = { ...prev };
        for (const p of loadedPlayers) {
          if (p.profile_icon_id !== undefined && p.profile_icon_id !== null) {
            next[p.id] = Number(p.profile_icon_id);
          }
        }
        return next;
      });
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

  const tournamentPlayers = useMemo(() => {
    return players.filter(
      (p) => getPlayerTournamentId(p.id) === activeTournament.id
    );
  }, [players, playerTournamentMap, activeTournament.id]);

  const tournamentPlayerIds = useMemo(
    () => new Set(tournamentPlayers.map((p) => p.id)),
    [tournamentPlayers]
  );

  const tournamentMatches = useMemo(() => {
    return matches.filter((m) => tournamentPlayerIds.has(m.player_id));
  }, [matches, tournamentPlayerIds]);

  useEffect(() => {
    if (tournamentPlayers.length > 0) {
      setMatchForm((prev) => {
        const existsInTournament = tournamentPlayers.some(
          (p) => p.id === prev.player_id
        );
        return {
          ...prev,
          player_id: existsInTournament ? prev.player_id : tournamentPlayers[0].id,
        };
      });
    } else {
      setMatchForm((prev) => ({ ...prev, player_id: '' }));
    }
    setFilterPlayerId('all');
  }, [activeTournament.id, tournamentPlayers]);

  const handleCreateTournament = (e) => {
    e.preventDefault();
    const cleanName = tournamentForm.name.trim();
    if (!cleanName) return;

    const code = generateTournamentCode();
    const newT = {
      id: `tourney-${Date.now()}`,
      name: cleanName,
      subtitle:
        tournamentForm.subtitle.trim() || 'Grupo privado de SoloQ con código',
      code,
      createdAt: new Date().toISOString(),
    };

    setTournaments((prev) => [...prev, newT]);
    setUnlockedTournamentIds((prev) => [...prev, newT.id]);
    setActiveTournamentId(newT.id);
    setTournamentForm({ name: '', subtitle: '' });
    setShowCreateTournament(false);
    showNotice('success', `Torneo "${newT.name}" creado · Código: ${code}`);
  };

  const handleDeleteTournament = (tourneyId) => {
    if (tournaments.length <= 1) {
      showNotice('error', 'Debe existir al menos un torneo activo.');
      return;
    }
    const remaining = tournaments.filter((t) => t.id !== tourneyId);
    setTournaments(remaining);
    if (activeTournamentId === tourneyId) {
      setActiveTournamentId(remaining[0].id);
    }
    showNotice('success', 'Torneo eliminado.');
  };

  const openAddPlayerModal = () => {
    const randomIcon =
      VERIFICATION_ICONS[Math.floor(Math.random() * VERIFICATION_ICONS.length)];
    setVerificationIconId(randomIcon);
    setDetectedIconId(null);
    setShowAddPlayer(true);
  };

  const enrichedPlayers = useMemo(() => {
    const matchesByPlayer = new Map();
    for (const m of tournamentMatches) {
      const list = matchesByPlayer.get(m.player_id) || [];
      list.push(m);
      matchesByPlayer.set(m.player_id, list);
    }

    const computed = tournamentPlayers.map((p, idx) => {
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
      const champWins = new Map();

      pMatches.forEach((m, mIdx) => {
        const delta = Number(m.lp_delta ?? m.lp_change) || 0;
        runningLp = Math.max(0, runningLp + delta);
        const isWin = m.result === 'WIN' || m.win === true;
        if (isWin) wins += 1;
        totalKills += Number(m.kills) || 0;
        totalDeaths += Number(m.deaths) || 0;
        totalAssists += Number(m.assists) || 0;
        totalCs += extractCsFromNotes(m.notes);

        if (m.champion) {
          champCounts.set(m.champion, (champCounts.get(m.champion) || 0) + 1);
          if (isWin) {
            champWins.set(m.champion, (champWins.get(m.champion) || 0) + 1);
          }
        }

        historyPoints.push({
          label: `P${mIdx + 1}`,
          lp: runningLp,
          delta,
          result: isWin ? 'WIN' : 'LOSS',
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
      const streaks = getStreaks(pMatches);

      let mostPlayedChamp = p.main_champ || 'Ahri';
      if (champCounts.size > 0) {
        mostPlayedChamp = [...champCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      }

      let bestChampEntry = null;
      for (const [champ, totalGames] of champCounts.entries()) {
        const cWins = champWins.get(champ) || 0;
        const rate = Math.round((cWins / totalGames) * 100);
        if (
          !bestChampEntry ||
          rate > bestChampEntry.winrate ||
          (rate === bestChampEntry.winrate && totalGames > bestChampEntry.games)
        ) {
          bestChampEntry = {
            champion: champ,
            wins: cWins,
            games: totalGames,
            winrate: rate,
          };
        }
      }

      const lastFive = pMatches
        .slice(-5)
        .map((m) => m.result || (m.win ? 'WIN' : 'LOSS'));

      const iconId =
        playerIconsMap[p.id] ??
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
        totalKills,
        totalDeaths,
        totalAssists,
        distinctChampionsCount: champCounts.size,
        bestChampEntry,
        maxWinStreak: streaks.maxWin,
        maxLossStreak: streaks.maxLoss,
        maxHighKdaStreak: streaks.maxHighKda,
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
  }, [tournamentPlayers, tournamentMatches, playerIconsMap]);

  const generalStats = useMemo(() => {
    const totalGames = tournamentMatches.length;
    const totalWins = tournamentMatches.filter(
      (m) => m.result === 'WIN' || m.win === true
    ).length;
    const avgWinrate =
      totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

    const killsSum = tournamentMatches.reduce(
      (acc, m) => acc + (Number(m.kills) || 0),
      0
    );
    const deathsSum = tournamentMatches.reduce(
      (acc, m) => acc + (Number(m.deaths) || 0),
      0
    );
    const assistsSum = tournamentMatches.reduce(
      (acc, m) => acc + (Number(m.assists) || 0),
      0
    );
    const globalKda =
      deathsSum === 0
        ? (killsSum + assistsSum).toFixed(2)
        : ((killsSum + assistsSum) / deathsSum).toFixed(2);

    const csValues = tournamentMatches.map((m) => extractCsFromNotes(m.notes));
    const avgCsGlobal =
      csValues.length > 0
        ? Math.round(csValues.reduce((a, b) => a + b, 0) / csValues.length)
        : 0;

    const champFreq = new Map();
    for (const m of tournamentMatches) {
      if (m.champion) {
        champFreq.set(m.champion, (champFreq.get(m.champion) || 0) + 1);
      }
    }
    const topChampion =
      champFreq.size > 0
        ? [...champFreq.entries()].sort((a, b) => b[1] - a[1])[0]
        : null;

    return {
      totalGames,
      avgWinrate,
      globalKda,
      avgCsGlobal,
      topChampionName: topChampion ? topChampion[0] : 'Ahri',
      topChampionCount: topChampion ? topChampion[1] : 0,
    };
  }, [tournamentMatches]);

  const awards = useMemo(() => {
    if (enrichedPlayers.length === 0) return [];

    const withGames = enrichedPlayers.filter((p) => p.games > 0);
    const list = [];

    const bestClimb = [...enrichedPlayers].sort((a, b) => b.lpGained - a.lpGained)[0];
    if (bestClimb) {
      list.push({
        id: 'climb',
        title: 'Mayor Escalada',
        description: 'Más LP netos ganados en el torneo.',
        winners: [
          {
            player: bestClimb,
            champion: bestClimb.mostPlayedChamp,
            metric: `${bestClimb.lpGained >= 0 ? '+' : ''}${bestClimb.lpGained} LP`,
            detail: bestClimb.rankLabel,
          },
        ],
        accent: '#F59E0B',
        Icon: TrendingUp,
      });
    }

    const bestChampPool = withGames
      .filter((p) => p.bestChampEntry)
      .sort(
        (a, b) =>
          b.bestChampEntry.winrate - a.bestChampEntry.winrate ||
          b.bestChampEntry.games - a.bestChampEntry.games
      )
      .slice(0, 2);

    if (bestChampPool.length > 0) {
      list.push({
        id: 'main-character',
        title: 'Main Character',
        description: 'Mejor porcentaje de victorias con un campeón.',
        winners: bestChampPool.map((p) => ({
          player: p,
          champion: p.bestChampEntry.champion,
          metric: `${p.bestChampEntry.winrate}% de victorias`,
          detail: `${p.bestChampEntry.champion} · ${p.bestChampEntry.wins} de ${p.bestChampEntry.games}`,
        })),
        accent: '#A855F7',
        Icon: Star,
      });
    }

    const nonstopWinners = [...enrichedPlayers]
      .filter((p) => p.maxWinStreak > 0)
      .sort((a, b) => b.maxWinStreak - a.maxWinStreak)
      .slice(0, 3);

    if (nonstopWinners.length > 0) {
      list.push({
        id: 'nonstop',
        title: 'Nonstop',
        description: 'Racha de victorias consecutivas más larga.',
        winners: nonstopWinners.map((p) => ({
          player: p,
          champion: p.mostPlayedChamp,
          metric: `${p.maxWinStreak} ${p.maxWinStreak === 1 ? 'victoria seguida' : 'victorias seguidas'}`,
          detail: `${p.winrate}% WR total`,
        })),
        accent: '#0AC8B9',
        Icon: Flame,
      });
    }

    const kdaWinners = [...withGames]
      .sort((a, b) => b.kdaNumeric - a.kdaNumeric)
      .slice(0, 2);

    if (kdaWinners.length > 0) {
      list.push({
        id: 'kda-player',
        title: 'KDA Player',
        description: 'Mejor KDA promedio por partida.',
        winners: kdaWinners.map((p) => ({
          player: p,
          champion: p.mostPlayedChamp,
          metric: `KDA ${p.avgKda}`,
          detail: `${p.games} ${p.games === 1 ? 'partida' : 'partidas'}`,
        })),
        accent: '#34D399',
        Icon: Crosshair,
      });
    }

    const flyingWinners = [...enrichedPlayers]
      .filter((p) => p.maxHighKdaStreak > 0)
      .sort((a, b) => b.maxHighKdaStreak - a.maxHighKdaStreak)
      .slice(0, 2);

    if (flyingWinners.length > 0) {
      list.push({
        id: 'flying',
        title: 'Flying',
        description: 'Partidas seguidas con KDA de 5 o más.',
        winners: flyingWinners.map((p) => ({
          player: p,
          champion: p.mostPlayedChamp,
          metric: `${p.maxHighKdaStreak} seguidas con KDA 5+`,
          detail: `Media ${p.avgKda}`,
        })),
        accent: '#60A5FA',
        Icon: Zap,
      });
    }

    const farmWinners = [...enrichedPlayers]
      .filter((p) => p.avgCs > 0)
      .sort((a, b) => b.avgCs - a.avgCs)
      .slice(0, 2);

    if (farmWinners.length > 0) {
      list.push({
        id: 'cs-machine',
        title: 'CS Machine',
        description: 'Mayor media de súbditos por partida.',
        winners: farmWinners.map((p) => ({
          player: p,
          champion: p.mostPlayedChamp,
          metric: `${p.avgCs} CS medios`,
          detail: `${p.games} ${p.games === 1 ? 'partida' : 'partidas'}`,
        })),
        accent: '#FBBF24',
        Icon: Wheat,
      });
    }

    const lossStreakWinners = [...enrichedPlayers]
      .filter((p) => p.maxLossStreak >= 2)
      .sort((a, b) => b.maxLossStreak - a.maxLossStreak)
      .slice(0, 2);

    if (lossStreakWinners.length > 0) {
      list.push({
        id: 'c-queue',
        title: 'C Queue',
        description: 'Racha de derrotas consecutivas más larga.',
        winners: lossStreakWinners.map((p) => ({
          player: p,
          champion: p.mostPlayedChamp,
          metric: `${p.maxLossStreak} derrotas seguidas`,
          detail: 'Ánimo en la siguiente cola',
        })),
        accent: '#F43F5E',
        Icon: TrendingDown,
      });
    }

    return list;
  }, [enrichedPlayers]);

  const selectedPlayer = useMemo(
    () => enrichedPlayers.find((p) => p.id === selectedPlayerId) || null,
    [enrichedPlayers, selectedPlayerId]
  );

  const filteredMatches = useMemo(() => {
    const playerMap = new Map(tournamentPlayers.map((p) => [p.id, p]));
    return tournamentMatches
      .filter((m) => filterPlayerId === 'all' || m.player_id === filterPlayerId)
      .map((m) => ({
        ...m,
        player: playerMap.get(m.player_id),
      }));
  }, [tournamentMatches, tournamentPlayers, filterPlayerId]);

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

    if (riotData.profileIconId !== null && riotData.profileIconId !== undefined) {
      savePlayerIcon(playerRow.id, riotData.profileIconId);
    }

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

      assignPlayerToTournament(createdPlayer.id, activeTournament.id);
      if (riotData.profileIconId !== null && riotData.profileIconId !== undefined) {
        savePlayerIcon(createdPlayer.id, riotData.profileIconId);
      }

      const addedCount = await applyRiotPayload(createdPlayer, riotData, matches);

      setPlayerForm({ name: '', tag: '10074' });
      setShowAddPlayer(false);
      setMatchForm((prev) => ({ ...prev, player_id: createdPlayer.id }));
      showNotice(
        'success',
        `Verificado ${createdPlayer.name}#${createdPlayer.tag} en ${activeTournament.name} (${addedCount} partidas).`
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
    const selectedP = tournamentPlayers.find((p) => p.id === matchForm.player_id);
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
    <div className="min-h-screen bg-[#050811] text-[#F5EEDB] selection:bg-amber-400/25 selection:text-amber-100 relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.11),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(168,85,247,0.10),_transparent_50%)]" />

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

      <header className="border-b border-amber-400/20 bg-[#080D1A]/90 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-purple-700 p-[1px] shadow-lg shadow-amber-500/15">
              <div className="w-full h-full rounded-[15px] bg-[#090E1C] flex items-center justify-center text-amber-400">
                <Crown className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-purple-300 bg-clip-text text-transparent">
                  SOLOQ ARENA
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/30">
                  {activeTournament.name}
                </span>
                {activeTournament.code && (
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeTournament.code)}
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-200 border border-purple-400/35 hover:bg-purple-500/25 transition"
                    title="Copiar código del torneo"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{activeTournament.code}</span>
                    {copiedCode ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 text-purple-300" />
                    )}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400">
                {activeTournament.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#050811] p-1 rounded-xl border border-slate-800/90">
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeTab === 'leaderboard'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-[#050811] shadow-sm'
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
                  ? 'bg-gradient-to-r from-purple-500 to-cyan-400 text-[#050811] shadow-sm'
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
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 bg-[#0C1324] hover:bg-slate-800/80 text-slate-300 text-xs sm:text-sm transition"
              title="Actualizar datos desde Supabase"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncing ? 'animate-spin text-amber-400' : ''}`}
              />
              <span className="hidden sm:inline">Refrescar</span>
            </button>

            <button
              type="button"
              onClick={openAddPlayerModal}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-300 text-sm font-semibold transition"
            >
              <Users className="w-4 h-4" />
              <span>Añadir jugador</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (tournamentPlayers.length === 0) {
                  showNotice(
                    'error',
                    `Añade al menos un jugador a "${activeTournament.name}".`
                  );
                  openAddPlayerModal();
                  return;
                }
                setShowAddMatch(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-110 text-[#050811] text-sm font-bold shadow-lg shadow-amber-500/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar partida</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-800/70 bg-[#060A14]/95">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 overflow-x-auto">
            <div className="flex items-center gap-2 shrink-0">
              <Layers className="w-4 h-4 text-purple-400 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Torneos:
              </span>
              <div className="flex items-center gap-1.5">
                {tournaments.map((t) => {
                  const isActive = t.id === activeTournament.id;
                  const isUnlocked =
                    !t.code || unlockedTournamentIds.includes(t.id);
                  const countInGroup = players.filter(
                    (p) => getPlayerTournamentId(p.id) === t.id
                  ).length;

                  return (
                    <div
                      key={t.id}
                      className={`inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition ${
                        isActive
                          ? 'bg-purple-500/20 border-purple-400/60 text-purple-200 shadow-sm shadow-purple-500/20'
                          : 'bg-[#0B1222] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTournament(t)}
                        className="px-3 py-1.5 flex items-center gap-2"
                      >
                        {!isUnlocked && (
                          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span>{t.name}</span>
                        <span className="px-1.5 py-0.2 rounded-md bg-black/40 text-[10px] text-amber-300">
                          {countInGroup}
                        </span>
                      </button>
                      {tournaments.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTournament(t.id)}
                          className="pr-2 py-1.5 text-slate-500 hover:text-rose-400 transition"
                          title="Eliminar torneo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowCreateTournament(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-400/40 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 text-xs font-semibold shrink-0 transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Crear torneo</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 relative z-10">
        {loading ? (
          <div className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/90 p-12 text-center text-slate-400">
            Cargando datos del reto desde Supabase...
          </div>
        ) : activeTab === 'stats' ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-purple-400/25 bg-gradient-to-br from-[#121026] via-[#0C1222] to-[#080E1B] p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-400/35 flex items-center justify-center text-purple-300">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base sm:text-lg text-[#F5EEDB]">
                      Stats generales · {activeTournament.name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Panorama global de partidas, KDA, farmeo y campeón más pickeado
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-800/90 bg-[#070B16]/90 p-4">
                  <div className="text-xs text-slate-400 uppercase tracking-wider">
                    Winrate global
                  </div>
                  <div className="mt-1 text-2xl font-black text-emerald-400">
                    {generalStats.avgWinrate}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    En {generalStats.totalGames} partidas del grupo
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-[#070B16]/90 p-4">
                  <div className="text-xs text-slate-400 uppercase tracking-wider">
                    KDA medio del grupo
                  </div>
                  <div className="mt-1 text-2xl font-black text-cyan-300">
                    {generalStats.globalKda}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Rendimiento acumulado
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-[#070B16]/90 p-4">
                  <div className="text-xs text-slate-400 uppercase tracking-wider">
                    CS medio por partida
                  </div>
                  <div className="mt-1 text-2xl font-black text-amber-300">
                    {generalStats.avgCsGlobal}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Farmeo promedio registrado
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-[#070B16]/90 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400 uppercase tracking-wider">
                      Campeón top
                    </div>
                    <div className="mt-1 text-lg font-black text-purple-300 truncate">
                      {generalStats.topChampionName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {generalStats.topChampionCount}{' '}
                      {generalStats.topChampionCount === 1 ? 'partida' : 'partidas'}
                    </div>
                  </div>
                  <img
                    src={getChampionIconUrl(
                      generalStats.topChampionName,
                      ddragonVersion
                    )}
                    alt={generalStats.topChampionName}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                    }}
                    className="w-12 h-12 rounded-xl border border-purple-400/35 object-cover shrink-0 bg-slate-900"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-amber-400/20 bg-gradient-to-b from-[#131024] to-[#090E1B] p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base sm:text-lg text-[#F5EEDB]">
                      Premios de SoloQ
                    </h2>
                    <p className="text-xs text-slate-400">
                      Reconocimientos a los mejores y más destacados del torneo
                    </p>
                  </div>
                </div>
              </div>

              {awards.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400 rounded-xl border border-slate-800/80 bg-[#060A12]/60">
                  Añade jugadores y registra partidas en {activeTournament.name} para ver los premios.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {awards.map(
                    ({ id, title, description, winners, accent, Icon }) => (
                      <div
                        key={id}
                        className="rounded-2xl border border-slate-800/90 hover:border-amber-400/35 bg-[#120F22]/90 p-5 space-y-4 transition shadow-md"
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                            style={{
                              backgroundColor: `${accent}18`,
                              color: accent,
                              border: `1px solid ${accent}45`,
                            }}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-[#F5EEDB]">
                              {title}
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                              {description}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-slate-800/80">
                          {winners.map((w, wIdx) => (
                            <div
                              key={`${w.player.id}-${wIdx}`}
                              onClick={() => setSelectedPlayerId(w.player.id)}
                              className="flex items-center justify-between gap-3 rounded-xl p-2 -mx-2 hover:bg-white/[0.03] cursor-pointer transition"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={getProfileIconUrl(
                                    w.player.iconId,
                                    ddragonVersion
                                  )}
                                  alt={w.player.name}
                                  className="w-11 h-11 rounded-full border border-slate-700 object-cover shrink-0 bg-slate-900"
                                />
                                <div className="min-w-0">
                                  <div className="font-bold text-sm text-[#F5EEDB] truncate">
                                    {w.player.name}
                                  </div>
                                  <div
                                    className="text-xs font-extrabold truncate"
                                    style={{ color: accent }}
                                  >
                                    {w.metric}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {w.detail}
                                  </div>
                                </div>
                              </div>

                              <img
                                src={getChampionIconUrl(
                                  w.champion,
                                  ddragonVersion
                                )}
                                alt={w.champion}
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                                }}
                                title={w.champion}
                                className="w-9 h-9 rounded-lg border border-slate-700/80 object-cover shrink-0 bg-slate-900"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-cyan-400/20 bg-[#0B1120]/95 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-cyan-300" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F5EEDB]">
                    Línea temporal del torneo
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Evolución de puntuación partida a partida
                </span>
              </div>

              {allTimelineSeries.length === 0 ? (
                <div className="h-[240px] flex items-center justify-center text-sm text-slate-500">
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
                                stroke="#0B1120"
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
                          className="w-5 h-5 rounded-full object-cover"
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

            <section className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/95 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-amber-400" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F5EEDB]">
                    Tabla detallada de participantes
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Pulsa una fila para ver ficha completa
                </span>
              </div>

              {enrichedPlayers.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Aún no hay jugadores en este torneo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-800 text-slate-400 bg-[#060A12]/70">
                      <tr>
                        <th className="py-3 px-4">Jugador</th>
                        <th className="py-3 px-4">Liga actual</th>
                        <th className="py-3 px-4">W / L (WR)</th>
                        <th className="py-3 px-4">KDA</th>
                        <th className="py-3 px-4">CS med.</th>
                        <th className="py-3 px-4">Main</th>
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
                          <td className="py-3 px-4 font-semibold text-[#F5EEDB] whitespace-nowrap">
                            <div className="inline-flex items-center gap-2.5">
                              <img
                                src={getProfileIconUrl(p.iconId, ddragonVersion)}
                                alt={p.name}
                                className="w-8 h-8 rounded-full border border-slate-700 object-cover shrink-0 bg-slate-900"
                              />
                              <span>
                                {p.name} #{p.tag}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              style={{ color: TIER_COLORS[p.currentTier] || '#F59E0B' }}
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
                            <img
                              src={getChampionIconUrl(
                                p.mostPlayedChamp,
                                ddragonVersion
                              )}
                              alt={p.mostPlayedChamp}
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                              }}
                              title={p.mostPlayedChamp}
                              className="w-8 h-8 rounded-lg border border-slate-700/80 object-cover bg-slate-900"
                            />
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
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/90 p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Participantes en torneo
                </div>
                <div className="mt-1 text-2xl font-black text-[#F5EEDB]">
                  {enrichedPlayers.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/90 p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Partidas en torneo
                </div>
                <div className="mt-1 text-2xl font-black text-cyan-300">
                  {tournamentMatches.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/90 p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Líder actual
                </div>
                <div className="mt-1.5 flex items-center gap-2 min-w-0">
                  {enrichedPlayers[0] && (
                    <img
                      src={getProfileIconUrl(
                        enrichedPlayers[0].iconId,
                        ddragonVersion
                      )}
                      alt={enrichedPlayers[0].name}
                      className="w-7 h-7 rounded-full border border-amber-400/50 object-cover shrink-0"
                    />
                  )}
                  <span className="text-base sm:text-lg font-bold text-amber-300 truncate">
                    {enrichedPlayers[0]
                      ? `${enrichedPlayers[0].name} #${enrichedPlayers[0].tag}`
                      : 'Sin datos'}
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/90 p-4">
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
              <div className="xl:col-span-7 rounded-2xl border border-amber-400/25 bg-[#0B1120]/95 overflow-hidden shadow-xl">
                <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    <h2 className="font-bold text-base sm:text-lg text-[#F5EEDB]">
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
                      Todavía no hay jugadores en{' '}
                      <strong className="text-slate-200">{activeTournament.name}</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={openAddPlayerModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-[#050811] text-sm font-bold"
                    >
                      <Plus className="w-4 h-4" />
                      Añadir jugador al torneo
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/70">
                    {enrichedPlayers.map((p, index) => {
                      const tierColor = TIER_COLORS[p.currentTier] || '#F59E0B';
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
                                  ? 'bg-amber-400 text-[#050811]'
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
                              className="w-11 h-11 rounded-full border border-amber-400/35 object-cover shrink-0 bg-slate-900"
                            />

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[#F5EEDB] truncate">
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
                              src={getChampionIconUrl(
                                p.mostPlayedChamp,
                                ddragonVersion
                              )}
                              alt={p.mostPlayedChamp}
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                              }}
                              title={p.mostPlayedChamp}
                              className="hidden sm:block w-9 h-9 rounded-lg border border-slate-700/80 object-cover bg-slate-900"
                            />

                            <button
                              type="button"
                              disabled={syncingPlayerId === p.id}
                              onClick={(e) => handleSyncRiotPlayer(p, e)}
                              className="px-2.5 py-1.5 rounded-lg border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-300 text-xs font-semibold disabled:opacity-50 transition"
                              title="Sincronizar con Riot API"
                            >
                              {syncingPlayerId === p.id ? 'Sync...' : 'Sync Riot'}
                            </button>

                            <div className="text-right min-w-[74px]">
                              <div className="font-extrabold text-sm text-[#F5EEDB]">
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

              <div className="xl:col-span-5 rounded-2xl border border-slate-800/90 bg-[#0B1120]/95 p-5 flex flex-col justify-between shadow-xl">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-purple-300" />
                      <h2 className="font-bold text-base text-[#F5EEDB]">
                        Progreso de puntuación
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('stats')}
                      className="text-xs text-amber-300 hover:underline font-medium"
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
                                  stroke="#0B1120"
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

            <section className="rounded-2xl border border-slate-800/90 bg-[#0B1120]/95 overflow-hidden shadow-xl">
              <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-cyan-300" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F5EEDB]">
                    Historial de partidas
                  </h2>
                </div>

                <select
                  value={filterPlayerId}
                  onChange={(e) => setFilterPlayerId(e.target.value)}
                  className="bg-[#060A12] border border-slate-700 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-amber-400"
                >
                  <option value="all">Todos los jugadores</option>
                  {tournamentPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} #{p.tag}
                    </option>
                  ))}
                </select>
              </div>

              {filteredMatches.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No hay partidas registradas en este torneo con el filtro actual.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/70">
                  {filteredMatches.map((m) => {
                    const isWin = m.result === 'WIN' || m.win === true;
                    const delta = Number(m.lp_delta ?? m.lp_change) || 0;
                    const playerIcon =
                      m.player &&
                      (playerIconsMap[m.player.id] ??
                        m.player.profile_icon_id ??
                        29);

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
                            title={m.champion}
                            className="w-11 h-11 rounded-xl border border-slate-700/90 object-cover shrink-0 bg-slate-900"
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

                          <div className="flex items-center gap-2 min-w-0">
                            {m.player && (
                              <img
                                src={getProfileIconUrl(
                                  playerIcon,
                                  ddragonVersion
                                )}
                                alt={m.player.name}
                                className="w-6 h-6 rounded-full border border-slate-700 object-cover shrink-0 bg-slate-900"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#F5EEDB] truncate">
                                {m.player
                                  ? `${m.player.name} #${m.player.tag}`
                                  : 'Jugador'}
                              </div>
                              <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                                <span>
                                  KDA {formatKda(m.kills, m.deaths, m.assists)}
                                </span>
                                {m.notes && (
                                  <>
                                    <span>·</span>
                                    <span className="truncate max-w-xs">
                                      {m.notes}
                                    </span>
                                  </>
                                )}
                              </div>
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

      {showCreateTournament && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-purple-400/35 bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-purple-300" />
                <h3 className="text-lg font-bold text-[#F5EEDB]">
                  Crear torneo con código
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateTournament(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTournament} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Nombre del torneo
                </label>
                <input
                  type="text"
                  required
                  value={tournamentForm.name}
                  onChange={(e) =>
                    setTournamentForm({ ...tournamentForm, name: e.target.value })
                  }
                  placeholder="Ej. SoloQ Amigos Invierno"
                  className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Descripción corta (opcional)
                </label>
                <input
                  type="text"
                  value={tournamentForm.subtitle}
                  onChange={(e) =>
                    setTournamentForm({
                      ...tournamentForm,
                      subtitle: e.target.value,
                    })
                  }
                  placeholder="Ej. Solo para los del Discord"
                  className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              <div className="rounded-xl border border-amber-400/30 bg-[#060A12] p-3 text-xs text-slate-300">
                Al crearlo se generará automáticamente un{' '}
                <strong className="text-amber-300">código único</strong> para que
                otros puedan entrar a este torneo.
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateTournament(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-amber-400 text-[#050811] text-sm font-bold"
                >
                  Generar y crear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pendingTournamentModal && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-bold text-[#F5EEDB]">
                  Entrar a {pendingTournamentModal.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingTournamentModal(null);
                  setJoinCodeInput('');
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUnlockTournament} className="space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                Introduce el código de acceso del torneo para ver su clasificación,
                partidas y premios.
              </p>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Código del torneo
                </label>
                <input
                  type="text"
                  required
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  placeholder="SOLOQ-XXXXXX"
                  className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm font-mono uppercase text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingTournamentModal(null);
                    setJoinCodeInput('');
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-400 text-[#050811] text-sm font-bold hover:bg-amber-300"
                >
                  Entrar al torneo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddPlayer && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-bold text-[#F5EEDB]">
                  Añadir a {activeTournament.name}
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
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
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
                    className="w-full rounded-xl bg-[#060A12] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-cyan-400/35 bg-[#060A12] p-3.5 text-xs flex items-center gap-3.5">
                <img
                  src={getProfileIconUrl(verificationIconId, ddragonVersion)}
                  alt="Icono de perfil requerido en LoL"
                  className="w-14 h-14 rounded-full border border-cyan-400/50 object-cover shrink-0 bg-slate-900"
                />
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-cyan-300">
                    Pon este icono de perfil en el cliente del LoL
                  </div>
                  <p className="text-slate-400 leading-relaxed">
                    Equipa esta imagen en tu perfil de League of Legends y pulsa{' '}
                    <strong className="text-white">Verificar y guardar</strong>.
                  </p>
                  {detectedIconId !== null && (
                    <div className="flex items-center gap-2 pt-1 text-slate-300">
                      <img
                        src={getProfileIconUrl(detectedIconId, ddragonVersion)}
                        alt="Icono detectado en tu cuenta"
                        className="w-6 h-6 rounded-full border border-slate-700 object-cover shrink-0"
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
                  className="px-4 py-2 rounded-xl bg-amber-400 text-[#050811] text-sm font-bold hover:bg-amber-300 disabled:opacity-50"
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
          <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F5EEDB]">Registrar partida</h3>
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
                  {tournamentPlayers.map((p) => (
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
                  className="px-4 py-2 rounded-xl bg-amber-400 text-[#050811] text-sm font-bold hover:bg-amber-300"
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
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0B1120] p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getProfileIconUrl(selectedPlayer.iconId, ddragonVersion)}
                  alt={selectedPlayer.name}
                  className="w-12 h-12 rounded-full border border-amber-400/50 object-cover shrink-0 bg-slate-900"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-[#F5EEDB] truncate">
                    {selectedPlayer.name} #{selectedPlayer.tag}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Rango en Riot: <strong>{selectedPlayer.riotRankLabel}</strong>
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#060A12] p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400">Torneo asignado:</span>
              <select
                value={getPlayerTournamentId(selectedPlayer.id)}
                onChange={(e) =>
                  assignPlayerToTournament(selectedPlayer.id, e.target.value)
                }
                className="bg-[#0B1120] border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-purple-200 font-semibold"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-sm text-slate-300">
              Puntuación actual:{' '}
              <strong className="text-cyan-300">{selectedPlayer.rankLabel}</strong>
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">Balance LP</div>
                <div
                  className={`font-bold ${
                    selectedPlayer.lpGained >= 0
                      ? 'text-cyan-300'
                      : 'text-rose-400'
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
                <div className="font-bold text-[#F5EEDB]">
                  {selectedPlayer.winrate}% ({selectedPlayer.games} partidas)
                </div>
              </div>

              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">KDA Medio / CS</div>
                <div className="font-bold text-[#F5EEDB]">
                  {selectedPlayer.avgKda} · {selectedPlayer.avgCs} CS
                </div>
              </div>

              <div className="bg-[#060A12] p-3 rounded-xl border border-slate-800">
                <div className="text-xs text-slate-400">Campeón más jugado</div>
                <div className="mt-1 flex items-center gap-2 font-bold text-[#F5EEDB]">
                  <img
                    src={getChampionIconUrl(
                      selectedPlayer.mostPlayedChamp,
                      ddragonVersion
                    )}
                    alt={selectedPlayer.mostPlayedChamp}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CHAMPION_IMG;
                    }}
                    className="w-7 h-7 rounded-lg object-cover"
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