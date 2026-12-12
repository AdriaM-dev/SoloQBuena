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

function toTotalLp(tier, division, lp = 0) {
  const upperTier = (tier || 'GOLD').toUpperCase();
  const base = TIER_BASE[upperTier] ?? 1200;
  const isApex = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(upperTier);
  const divBonus = isApex ? 0 : (DIVISION_STEP[division] ?? 0);
  const numericLp = Number(lp) || 0;
  return base + divBonus + numericLp;
}

function formatRank(totalLp) {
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

function getTierFromTotalLp(totalLp) {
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

export default function App() {
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncingPlayerId, setSyncingPlayerId] = useState(null);
  const [toast, setToast] = useState(null);

  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [showAddMatch, setShowAddMatch] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);
  const [filterPlayerId, setFilterPlayerId] = useState('all');

  const [playerForm, setPlayerForm] = useState({
    name: '',
    tag: 'EUW',
    role: 'MID',
    main_champ: '',
    initial_tier: 'GOLD',
    initial_division: 'I',
    initial_lp: 0,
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

  const showNotice = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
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

  const enrichedPlayers = useMemo(() => {
    const matchesByPlayer = new Map();
    for (const m of matches) {
      const list = matchesByPlayer.get(m.player_id) || [];
      list.push(m);
      matchesByPlayer.set(m.player_id, list);
    }

    const computed = players.map((p) => {
      const pMatches = (matchesByPlayer.get(p.id) || []).slice().sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      );

      const initialTotalLp = toTotalLp(
        p.initial_tier,
        p.initial_division,
        p.initial_lp
      );

      let runningLp = initialTotalLp;
      const historyPoints = [{ label: 'Inicio', lp: runningLp, delta: 0, result: null }];

      let wins = 0;
      let totalKills = 0;
      let totalDeaths = 0;
      let totalAssists = 0;

      pMatches.forEach((m, idx) => {
        const delta = Number(m.lp_delta) || 0;
        runningLp = Math.max(0, runningLp + delta);
        if (m.result === 'WIN') wins += 1;
        totalKills += Number(m.kills) || 0;
        totalDeaths += Number(m.deaths) || 0;
        totalAssists += Number(m.assists) || 0;

        historyPoints.push({
          label: `P${idx + 1}`,
          lp: runningLp,
          delta,
          result: m.result,
          champion: m.champion,
        });
      });

      const games = pMatches.length;
      const losses = games - wins;
      const winrate = games > 0 ? Math.round((wins / games) * 100) : 0;
      const lpGained = runningLp - initialTotalLp;
      const avgKda =
        totalDeaths === 0
          ? (totalKills + totalAssists).toFixed(2)
          : ((totalKills + totalAssists) / totalDeaths).toFixed(2);

      return {
        ...p,
        initialTotalLp,
        currentLp: runningLp,
        lpGained,
        games,
        wins,
        losses,
        winrate,
        avgKda,
        rankLabel: formatRank(runningLp),
        initialRankLabel: formatRank(initialTotalLp),
        currentTier: getTierFromTotalLp(runningLp),
        historyPoints,
        recentMatches: pMatches.slice().reverse(),
      };
    });

    return computed.sort((a, b) => {
      if (b.currentLp !== a.currentLp) return b.currentLp - a.currentLp;
      return b.lpGained - a.lpGained;
    });
  }, [players, matches]);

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

  const applyRiotPayload = async (playerRow, riotData, currentMatchesList = matches) => {
    const existingIds = new Set(
      currentMatchesList.map((m) => m.riot_match_id).filter(Boolean)
    );

    const newMatches = (riotData.recentMatches || [])
      .filter((m) => m.riot_match_id && !existingIds.has(m.riot_match_id))
      .map((m) => ({
        player_id: playerRow.id,
        riot_match_id: m.riot_match_id,
        champion: m.champion || 'Desconocido',
        result: m.result === 'WIN' ? 'WIN' : 'LOSS',
        lp_delta: m.result === 'WIN' ? 20 : -18,
        kills: Number(m.kills) || 0,
        deaths: Number(m.deaths) || 0,
        assists: Number(m.assists) || 0,
        notes: `${m.role || 'MID'} · ${m.cs ?? 0} CS · Riot`,
        created_at: m.created_at || new Date().toISOString(),
      }));

    if (newMatches.length > 0) {
      const { error: insertError } = await supabase
        .from('matches')
        .insert(newMatches);
      if (insertError) throw insertError;
    }

    const firstRole = riotData.recentMatches?.[0]?.role;
    const detectedRole =
      firstRole && firstRole !== 'INVALID' ? firstRole : playerRow.role || 'MID';
    const topChamp =
      riotData.recentMatches?.[0]?.champion || playerRow.main_champ || 'Lee Sin';

    const playerUpdate = {
      name: riotData.gameName || playerRow.name,
      tag: riotData.tagLine || playerRow.tag,
      role: detectedRole,
      main_champ: topChamp,
    };

    if (riotData.soloQ) {
      playerUpdate.initial_tier = riotData.soloQ.tier;
      playerUpdate.initial_division = riotData.soloQ.rank;
      playerUpdate.initial_lp = Number(riotData.soloQ.leaguePoints) || 0;
    }

    const { error: updateError } = await supabase
      .from('players')
      .update(playerUpdate)
      .eq('id', playerRow.id);
    if (updateError) throw updateError;

    return newMatches.length;
  };

  const fetchRiotAccount = async (gameName, tagLine, count = 5) => {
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

  const handleSyncRiotPlayer = async (player, e) => {
    if (e) e.stopPropagation();
    if (!supabase || !player) return;

    setSyncingPlayerId(player.id);
    try {
      const riotData = await fetchRiotAccount(player.name, player.tag, 5);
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

  const handleCreatePlayer = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    if (!playerForm.name.trim() || !playerForm.tag.trim()) {
      showNotice('error', 'Indica Nombre de invocador y Tag.');
      return;
    }

    setSyncing(true);
    try {
      const cleanName = playerForm.name.trim();
      const cleanTag = playerForm.tag.trim().toUpperCase();
      const riotData = await fetchRiotAccount(cleanName, cleanTag, 5);

      const firstRole = riotData.recentMatches?.[0]?.role;
      const detectedRole =
        firstRole && firstRole !== 'INVALID' ? firstRole : playerForm.role;

      const { data: createdPlayer, error: pError } = await supabase
        .from('players')
        .insert([
          {
            name: riotData.gameName || cleanName,
            tag: riotData.tagLine || cleanTag,
            role: detectedRole,
            main_champ:
              riotData.recentMatches?.[0]?.champion ||
              playerForm.main_champ.trim() ||
              'Lee Sin',
            initial_tier: riotData.soloQ?.tier || playerForm.initial_tier,
            initial_division: riotData.soloQ?.rank || playerForm.initial_division,
            initial_lp: Number(riotData.soloQ?.leaguePoints) || 0,
          },
        ])
        .select()
        .single();

      if (pError) throw pError;

      const addedCount = await applyRiotPayload(createdPlayer, riotData, matches);

      setPlayerForm({
        name: '',
        tag: 'EUW',
        role: 'MID',
        main_champ: '',
        initial_tier: 'GOLD',
        initial_division: 'I',
        initial_lp: 0,
      });
      setShowAddPlayer(false);
      setMatchForm((prev) => ({ ...prev, player_id: createdPlayer.id }));
      showNotice(
        'success',
        `Detectado ${createdPlayer.name}#${createdPlayer.tag} (${addedCount} partidas importadas).`
      );
      await loadData(true);
    } catch (err) {
      showNotice('error', err.message || 'Error al detectar el jugador en Riot.');
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    if (!matchForm.player_id) {
      showNotice('error', 'Selecciona un jugador.');
      return;
    }

    const rawDelta = Math.abs(Number(matchForm.lp_delta) || 0);
    const signedDelta = matchForm.result === 'WIN' ? rawDelta : -rawDelta;

    const { error } = await supabase.from('matches').insert([
      {
        player_id: matchForm.player_id,
        champion: matchForm.champion.trim() || 'Ahri',
        result: matchForm.result,
        lp_delta: signedDelta,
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

  const chartSeries = useMemo(() => {
    return enrichedPlayers.slice(0, 5);
  }, [enrichedPlayers]);

  const chartBounds = useMemo(() => {
    const allLp = chartSeries.flatMap((p) => p.historyPoints.map((pt) => pt.lp));
    if (allLp.length === 0) return { min: 1000, max: 1600 };
    const minVal = Math.min(...allLp);
    const maxVal = Math.max(...allLp);
    const pad = Math.max(50, Math.round((maxVal - minVal) * 0.15));
    return {
      min: Math.max(0, minVal - pad),
      max: maxVal + pad,
    };
  }, [chartSeries]);

  const maxStepsInChart = useMemo(() => {
    return Math.max(1, ...chartSeries.map((p) => p.historyPoints.length - 1));
  }, [chartSeries]);

  const getChartCoords = (stepIdx, lpVal) => {
    const width = 640;
    const height = 220;
    const padLeft = 48;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const x =
      padLeft + (maxStepsInChart === 0 ? 0 : (stepIdx / maxStepsInChart) * plotW);
    const span = Math.max(1, chartBounds.max - chartBounds.min);
    const norm = (lpVal - chartBounds.min) / span;
    const y = padTop + (1 - Math.min(1, Math.max(0, norm))) * plotH;
    return { x, y };
  };

  const isApexTier = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(
    playerForm.initial_tier
  );

  return (
    <div className="min-h-screen bg-[#060B13] text-[#F0E6D2] selection:bg-[#C89B3C]/30 selection:text-[#F0E6D2]">
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border text-sm shadow-xl backdrop-blur ${
            toast.type === 'error'
              ? 'bg-red-950/90 border-red-500/50 text-red-200'
              : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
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

      <header className="border-b border-[#C89B3C]/25 bg-[#09101D]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#C89B3C] to-[#785A28] flex items-center justify-center text-[#060B13] shadow-lg shadow-[#C89B3C]/15">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-wide text-[#F0E6D2]">
                  SOLOQ CHALLENGE
                </h1>
                <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0AC8B9]/15 text-[#0AC8B9] border border-[#0AC8B9]/30">
                  Live Sync
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Clasificación compartida, evolución de LP e historial de partidas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => loadData(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-slate-300 text-xs sm:text-sm transition"
              title="Actualizar datos"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin text-[#0AC8B9]' : ''}`} />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddPlayer(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0AC8B9]/50 bg-[#0AC8B9]/10 hover:bg-[#0AC8B9]/20 text-[#0AC8B9] text-sm font-medium transition"
            >
              <Users className="w-4 h-4" />
              <span>Añadir jugador</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (players.length === 0) {
                  showNotice('error', 'Primero añade al menos un jugador.');
                  setShowAddPlayer(true);
                  return;
                }
                setShowAddMatch(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#C89B3C] to-[#B08328] hover:from-[#D6AA4B] hover:to-[#C09030] text-[#060B13] text-sm font-semibold shadow-md shadow-[#C89B3C]/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar partida</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0A1220] p-12 text-center text-slate-400">
            Cargando datos del reto desde Supabase...
          </div>
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-800/90 bg-[#0A1220] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Participantes
                </div>
                <div className="mt-1 text-2xl font-bold text-[#F0E6D2]">
                  {enrichedPlayers.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-[#0A1220] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Partidas registradas
                </div>
                <div className="mt-1 text-2xl font-bold text-[#0AC8B9]">
                  {matches.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-[#0A1220] p-4">
                <div className="text-xs text-slate-400 uppercase tracking-wider">
                  Líder actual
                </div>
                <div className="mt-1 text-lg font-bold text-[#C89B3C] truncate">
                  {enrichedPlayers[0]
                    ? `${enrichedPlayers[0].name} #${enrichedPlayers[0].tag}`
                    : 'Sin datos'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-[#0A1220] p-4">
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
              <div className="xl:col-span-7 rounded-2xl border border-[#C89B3C]/25 bg-[#0A1220] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-[#C89B3C]" />
                    <h2 className="font-bold text-base sm:text-lg text-[#F0E6D2]">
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
                      Todavía no hay jugadores registrados en el reto.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddPlayer(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C89B3C] text-[#060B13] text-sm font-semibold"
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
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                                index === 0
                                  ? 'bg-[#C89B3C] text-[#060B13]'
                                  : index === 1
                                    ? 'bg-slate-300 text-slate-900'
                                    : index === 2
                                      ? 'bg-amber-700 text-amber-100'
                                      : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              #{index + 1}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-[#F0E6D2] truncate">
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
                                <span style={{ color: tierColor }} className="font-medium">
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
                            <button
                              type="button"
                              disabled={syncingPlayerId === p.id}
                              onClick={(e) => handleSyncRiotPlayer(p, e)}
                              className="px-2.5 py-1 rounded-lg border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 hover:bg-[#0AC8B9]/20 text-[#0AC8B9] text-xs font-medium disabled:opacity-50 transition"
                              title="Sincronizar partidas con Riot API"
                            >
                              {syncingPlayerId === p.id ? 'Sync...' : 'Sync Riot'}
                            </button>

                            <div className="text-right">
                              <div className="font-bold text-sm text-[#F0E6D2]">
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

              <div className="xl:col-span-5 rounded-2xl border border-slate-800/90 bg-[#0A1220] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#0AC8B9]" />
                      <h2 className="font-bold text-base text-[#F0E6D2]">
                        Progreso de puntuación
                      </h2>
                    </div>
                    <span className="text-xs text-slate-400">Top 5</span>
                  </div>

                  {chartSeries.length === 0 ? (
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
                            chartBounds.min + ratio * (chartBounds.max - chartBounds.min)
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

                        {chartSeries.map((player, pIdx) => {
                          const color =
                            TIER_COLORS[player.currentTier] ||
                            ['#C89B3C', '#0AC8B9', '#60A5FA', '#A855F7', '#F43F5E'][
                              pIdx % 5
                            ];
                          const points = player.historyPoints.map((pt, sIdx) =>
                            getChartCoords(sIdx, pt.lp)
                          );
                          const pathD = points
                            .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
                            .join(' ');

                          return (
                            <g key={player.id}>
                              <path
                                d={pathD}
                                fill="none"
                                stroke={color}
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
                                  fill={color}
                                  stroke="#0A1220"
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
                  {chartSeries.map((player, pIdx) => {
                    const color =
                      TIER_COLORS[player.currentTier] ||
                      ['#C89B3C', '#0AC8B9', '#60A5FA', '#A855F7', '#F43F5E'][
                        pIdx % 5
                      ];
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => setSelectedPlayerId(player.id)}
                        className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span>{player.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800/90 bg-[#0A1220] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-[#0AC8B9]" />
                  <h2 className="font-bold text-base sm:text-lg text-[#F0E6D2]">
                    Historial de partidas
                  </h2>
                </div>

                <select
                  value={filterPlayerId}
                  onChange={(e) => setFilterPlayerId(e.target.value)}
                  className="bg-[#060B13] border border-slate-700 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-[#C89B3C]"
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
                    const isWin = m.result === 'WIN';
                    const delta = Number(m.lp_delta) || 0;
                    return (
                      <div
                        key={m.id}
                        className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-900/50 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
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
                            <div className="text-sm font-medium text-[#F0E6D2] truncate">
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
                            className={`text-sm font-bold ${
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
          <div className="w-full max-w-md rounded-2xl border border-[#C89B3C]/35 bg-[#0A1220] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F0E6D2]">
                Detectar jugador en Riot
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPlayer(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePlayer} className="space-y-3.5">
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C89B3C]"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Rol respaldo
                  </label>
                  <select
                    value={playerForm.role}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, role: e.target.value })
                    }
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="TOP">TOP</option>
                    <option value="JGL">JGL</option>
                    <option value="MID">MID</option>
                    <option value="ADC">ADC</option>
                    <option value="SUP">SUP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Campeón respaldo
                  </label>
                  <input
                    type="text"
                    value={playerForm.main_champ}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, main_champ: e.target.value })
                    }
                    placeholder="Auto con Riot"
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Liga respaldo
                  </label>
                  <select
                    value={playerForm.initial_tier}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        initial_tier: e.target.value,
                      })
                    }
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    {TIERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    División
                  </label>
                  <select
                    disabled={isApexTier}
                    value={isApexTier ? 'I' : playerForm.initial_division}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        initial_division: e.target.value,
                      })
                    }
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-40"
                  >
                    {DIVISIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    LP respaldo
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={playerForm.initial_lp}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, initial_lp: e.target.value })
                    }
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPlayer(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={syncing}
                  className="px-4 py-2 rounded-lg bg-[#C89B3C] text-[#060B13] text-sm font-semibold hover:bg-[#D6AA4B] disabled:opacity-50"
                >
                  {syncing ? 'Buscando en Riot...' : 'Buscar y guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddMatch && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C89B3C]/35 bg-[#0A1220] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F0E6D2]">Registrar partida</h3>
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
                  className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-2.5 py-2 text-sm text-white"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-2.5 py-2 text-sm text-white"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-2.5 py-2 text-sm text-white"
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
                    className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-2.5 py-2 text-sm text-white"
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
                  className="w-full rounded-lg bg-[#060B13] border border-slate-700 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddMatch(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#C89B3C] text-[#060B13] text-sm font-semibold hover:bg-[#D6AA4B]"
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
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0A1220] p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#F0E6D2]">
                {selectedPlayer.name} #{selectedPlayer.tag}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPlayerId(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <p className="text-sm text-slate-300">
              Rango inicial: <strong>{selectedPlayer.initialRankLabel}</strong> · Rango
              actual: <strong className="text-[#0AC8B9]">{selectedPlayer.rankLabel}</strong>
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <div className="bg-[#060B13] p-3 rounded-lg border border-slate-800">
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

              <div className="bg-[#060B13] p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400">Winrate</div>
                <div className="font-bold text-[#F0E6D2]">
                  {selectedPlayer.winrate}% ({selectedPlayer.games} partidas)
                </div>
              </div>

              <div className="bg-[#060B13] p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400">KDA Medio</div>
                <div className="font-bold text-[#F0E6D2]">{selectedPlayer.avgKda}</div>
              </div>

              <div className="bg-[#060B13] p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400">Campeón principal</div>
                <div className="font-bold text-[#F0E6D2]">{selectedPlayer.main_champ}</div>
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
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-white"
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