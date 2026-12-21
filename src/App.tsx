import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Film,
  Sparkles,
  PlaySquare,
  Type,
  Download,
  FolderArchive,
  Settings2,
} from 'lucide-react';
import type {
  AppSettings,
  DemoBeatId,
  DirectorLanguage,
  EditPlanV1,
  FxPresetId,
  KeyframeItem,
  MomentType,
  SensitivityLevel,
  TabId,
  ToastMessage,
} from './types';
import {
  DEFAULT_SETTINGS,
  getSettings,
  loadLocalApiKey,
  saveLocalApiKey,
  saveSettings,
} from './db/database';
import { createDemoEditPlan } from './data/demoScenario';
import { analyzeClipBatCracks, analyzeMusicBassDrop, getDemoBeatPreset } from './utils/audioAnalyzer';
import { AudioPreviewChain } from './utils/audioPreviewChain';
import { extractSmartKeyframes, generateDemoKeyframes, grabCurrentVideoFrame } from './utils/frameExtractor';
import { generatePresetTimeline } from './utils/fxPresets';
import { generateColabPythonScript } from './utils/colabScriptTemplate';
import { generateColabNotebookJson } from './utils/colabNotebookTemplate';
import { buildAutoHighlightSegments, scanVideoMotion } from './utils/highlightScorer';
import { parseAndValidateDirectorJson } from './utils/validatePlan';
import { buildSmartRuleDirectorPlan, requestVisionDirectorPlan } from './services/directorService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/Toast';
import { MediaUploadView } from './components/MediaUploadView';
import { DirectorView } from './components/DirectorView';
import { PreviewPlayer } from './components/PreviewPlayer';
import { CaptionsFxEditor } from './components/CaptionsFxEditor';
import { ExportView } from './components/ExportView';
import { VaultModal } from './components/VaultModal';
import { SettingsModal } from './components/SettingsModal';

function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeDemoWaveform(duration: number, hit: number): number[] {
  const bars = 240;
  return Array.from({ length: bars }, (_, i) => {
    const t = (i / bars) * duration;
    const dist = Math.abs(t - hit);
    if (dist < 0.14) return 0.98;
    if (t < hit) return Number((0.18 + 0.12 * Math.sin(t * 7)).toFixed(3));
    return Number((0.36 + 0.25 * Math.abs(Math.sin(t * 5.2))).toFixed(3));
  });
}

function CrickCutStudio() {
  const [activeTab, setActiveTab] = useState<TabId>('studio');
  const [plan, setPlan] = useState<EditPlanV1>(() => createDemoEditPlan());
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [apiKey, setApiKey] = useState<string>(() => loadLocalApiKey());
  const [sensitivity, setSensitivity] = useState<SensitivityLevel>('balanced');

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [demoBeatId, setDemoBeatId] = useState<DemoBeatId | null>('phonk_132');

  const [videoWaveform, setVideoWaveform] = useState<number[]>(() => makeDemoWaveform(10, 4.2));
  const [musicWaveform, setMusicWaveform] = useState<number[]>(() => getDemoBeatPreset('phonk_132').waveform);
  const [keyframes, setKeyframes] = useState<KeyframeItem[]>(() => generateDemoKeyframes(4.2));

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [warningText, setWarningText] = useState<string | null>(null);

  const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
  const [isAnalyzingMusic, setIsAnalyzingMusic] = useState(false);
  const [isExtractingFrames, setIsExtractingFrames] = useState(false);
  const [isScanningMotion, setIsScanningMotion] = useState(false);
  const [isDirectorLoading, setIsDirectorLoading] = useState(false);
  const [directorError, setDirectorError] = useState<string | null>(null);
  const [lastRoutedVia, setLastRoutedVia] = useState('demo-director');

  const [vaultOpen, setVaultOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioChainRef = useRef<AudioPreviewChain | null>(null);
  const lastDemoTickBeatRef = useRef<number>(-1);
  const demoCrackFiredRef = useRef<boolean>(false);

  if (!audioChainRef.current) {
    audioChainRef.current = new AudioPreviewChain();
  }

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    void getSettings().then((s) => {
      setSettings(s);
      setSensitivity(s.defaultSensitivity);
    });
  }, []);

  const latestUrlsRef = useRef<{ video: string | null; music: string | null; logo: string | null }>({
    video: null,
    music: null,
    logo: null,
  });
  useEffect(() => {
    latestUrlsRef.current = { video: videoUrl, music: musicUrl, logo: logoUrl };
  }, [videoUrl, musicUrl, logoUrl]);

  // Only revoke active object URLs & dispose AudioContext on TRUE component unmount
  useEffect(() => {
    return () => {
      if (latestUrlsRef.current.video) URL.revokeObjectURL(latestUrlsRef.current.video);
      if (latestUrlsRef.current.music) URL.revokeObjectURL(latestUrlsRef.current.music);
      if (latestUrlsRef.current.logo) URL.revokeObjectURL(latestUrlsRef.current.logo);
      audioChainRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && videoUrl) {
      videoRef.current.muted = false;
      try {
        videoRef.current.volume = Math.max(0, Math.min(1, plan.sync.clipAudioGain));
      } catch {
        // Ignore volume clamping error on iOS/older Android
      }
    }
  }, [videoUrl, plan.sync.clipAudioGain]);

  useEffect(() => {
    if (musicAudioRef.current && musicUrl) {
      musicAudioRef.current.muted = false;
      try {
        musicAudioRef.current.volume = Math.max(0, Math.min(1, plan.sync.musicAudioGain));
      } catch {
        // ignore
      }
    }
  }, [musicUrl, plan.sync.musicAudioGain]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      setCurrentTime((prev) => {
        let next = prev;
        if (!isDemoMode && videoRef.current) {
          next = videoRef.current.currentTime;
        } else {
          next = prev + dt;
        }

        if (next >= plan.trim.outSec) {
          next = plan.trim.inSec;
          demoCrackFiredRef.current = false;
          lastDemoTickBeatRef.current = -1;
          if (!isDemoMode && videoRef.current) {
            videoRef.current.currentTime = next;
          }
          if (musicAudioRef.current && musicUrl) {
            musicAudioRef.current.currentTime = Math.max(0, next + plan.sync.musicOffsetSec);
          }
        }

        if (isDemoMode && audioChainRef.current) {
          if (!demoCrackFiredRef.current && next >= plan.sync.mainHitSec) {
            demoCrackFiredRef.current = true;
            audioChainRef.current.triggerDemoBatCrack();
            audioChainRef.current.triggerDemoKick(true);
            audioChainRef.current.triggerSubBoom();
          }
          const beatIdx = plan.sync.beatTimesSec.findIndex((bt) => Math.abs(next - bt) < 0.045);
          if (beatIdx !== -1 && beatIdx !== lastDemoTickBeatRef.current) {
            lastDemoTickBeatRef.current = beatIdx;
            audioChainRef.current.triggerDemoKick(beatIdx === 0);
          }
        }

        const inDark = plan.fxCues.some((fx) => fx.type === 'dark_grade' && next >= fx.start && next <= fx.end);
        const inMute =
          plan.audioMaster.preHitMuteSec > 0 &&
          next >= plan.sync.mainHitSec - plan.audioMaster.preHitMuteSec &&
          next < plan.sync.mainHitSec;
        audioChainRef.current?.applyParameters(
          plan.audioMaster,
          plan.sync.clipAudioGain,
          plan.sync.musicAudioGain,
          next,
          plan.sync.mainHitSec,
          inDark,
          inMute
        );

        return next;
      });

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, isDemoMode, plan, musicUrl]);

  const handleTogglePlay = () => {
    audioChainRef.current?.ensureContext();
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);

    if (!isDemoMode && videoRef.current) {
      if (nextPlaying) {
        const vid = videoRef.current;
        if (vid.readyState === 0) vid.load();
        void vid.play().catch((err: unknown) => {
          // Fallback: retry muted so Android Chrome always starts video frames
          vid.muted = true;
          void vid.play().then(() => {
            notify('Video playing muted — tap the Sound icon to unmute.', 'info');
          }).catch((err2: unknown) => {
            const msg = err2 instanceof Error ? `${err2.name}: ${err2.message}` : (err instanceof Error ? err.name : 'Unsupported codec');
            notify(`Playback blocked (${msg}). Try an H.264 MP4 clip.`, 'error');
            setIsPlaying(false);
          });
        });
      } else {
        videoRef.current.pause();
      }
    }

    if (musicAudioRef.current && musicUrl) {
      if (nextPlaying) {
        musicAudioRef.current.currentTime = Math.max(0, currentTime + plan.sync.musicOffsetSec);
        void musicAudioRef.current.play().catch(() => {});
      } else {
        musicAudioRef.current.pause();
      }
    }
  };

  const handleSeek = (timeSec: number) => {
    const clamped = Math.max(0, Math.min(plan.sources.videoDurationSec, timeSec));
    setCurrentTime(clamped);
    demoCrackFiredRef.current = clamped > plan.sync.mainHitSec;
    if (!isDemoMode && videoRef.current) {
      try {
        videoRef.current.currentTime = clamped;
      } catch {
        // ignore
      }
    }
    if (musicAudioRef.current && musicUrl) {
      try {
        musicAudioRef.current.currentTime = Math.max(0, clamped + plan.sync.musicOffsetSec);
      } catch {
        // ignore
      }
    }
  };

  const runVideoAnalysis = async (file: File, sens: SensitivityLevel) => {
    setIsAnalyzingVideo(true);
    try {
      const res = await analyzeClipBatCracks(file, sens);
      setVideoWaveform(res.waveform);
      const strongestHit = res.peaks[0]?.timeSec ?? Number((res.durationSec * 0.5).toFixed(2));
      // Overpowered Auto-Cut: trim dead air around the best moment
      const autoIn = Number(Math.max(0, strongestHit - 2.8).toFixed(2));
      const autoOut = Number(Math.min(res.durationSec, Math.max(autoIn + 3.5, strongestHit + 3.4)).toFixed(2));
      const { fxCues, speedRamps } = generatePresetTimeline(
        plan.fxPreset,
        strongestHit,
        res.durationSec,
        plan.sync.beatTimesSec
      );
      const autoDirector = buildSmartRuleDirectorPlan(
        {
          momentType: plan.directorMeta.momentType,
          userHint: 'Auto-detected best cricket moment',
          language: settings.defaultLanguage,
          durationSec: res.durationSec,
          mainHitSec: strongestHit,
          batCrackPeaks: res.peaks,
          musicBpm: plan.sources.musicBpm,
          musicDropSec: plan.sync.musicDropSec,
          keyframes: [],
        },
        plan.sync.beatTimesSec
      );
      const autoSegments = buildAutoHighlightSegments(res.peaks, res.waveform, res.durationSec);
      setPlan((prev) => ({
        ...prev,
        sources: {
          ...prev.sources,
          videoFilename: file.name,
          videoDurationSec: Number(res.durationSec.toFixed(2)),
        },
        trim: { inSec: autoIn, outSec: autoOut },
        segments: autoSegments,
        sfxEnabled: true,
        sync: {
          ...prev.sync,
          mainHitSec: strongestHit,
          batCrackPeaks: res.peaks,
          musicOffsetSec: Number((prev.sync.musicDropSec - strongestHit).toFixed(2)),
        },
        directorMeta: {
          ...prev.directorMeta,
          hookText: autoDirector.hook_text,
          titleSuggestion: autoDirector.title_suggestion,
          editorNotes: autoDirector.editor_notes,
          routedVia: 'auto-scene-cut',
        },
        captions: autoDirector.captions,
        fxCues,
        speedRamps,
      }));
      setCurrentTime(autoIn);
      setLastRoutedVia('auto-scene-cut');
      if (videoRef.current) {
        try {
          videoRef.current.currentTime = autoIn;
        } catch {
          // ignore
        }
      }
      if (res.silent) {
        notify('Clip appears silent — use "Pin Playhead as Bat Hit" manually.', 'warning');
      } else if (res.durationSec > 120) {
        setWarningText(
          `Clip is ${res.durationSec.toFixed(0)}s long. Browser audio decoding works best under 120s on 8 GB RAM Android phones.`
        );
      } else {
        notify(`Detected ${res.peaks.length} bat-crack transient(s).`, 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Audio analysis failed.', 'error');
    } finally {
      setIsAnalyzingVideo(false);
    }
  };

  const handleSelectVideo = (file: File) => {
    setIsPlaying(false);
    const prevUrl = videoUrl;
    const nextUrl = URL.createObjectURL(file);
    setVideoUrl(nextUrl);
    setVideoFile(file);
    setIsDemoMode(false);
    setCurrentTime(0);
    setPlan((prev) => ({
      ...prev,
      sources: { ...prev.sources, videoFilename: file.name },
    }));
    notify(`Loaded clip: ${file.name} — scanning bat crack & sound…`, 'info');
    if (prevUrl) {
      window.setTimeout(() => URL.revokeObjectURL(prevUrl), 500);
    }

    if (file.size > 150 * 1024 * 1024) {
      setWarningText(
        `Clip is ${(file.size / (1024 * 1024)).toFixed(0)} MB. Very large recordings can slow mobile browsers — consider trimming first.`
      );
    } else {
      setWarningText(null);
    }
    void runVideoAnalysis(file, sensitivity);
  };

  const handleSelectMusic = async (file: File) => {
    if (musicUrl) URL.revokeObjectURL(musicUrl);
    const nextUrl = URL.createObjectURL(file);
    setMusicUrl(nextUrl);
    setDemoBeatId(null);
    setIsAnalyzingMusic(true);
    try {
      const res = await analyzeMusicBassDrop(file);
      setMusicWaveform(res.waveform);
      setPlan((prev) => ({
        ...prev,
        sources: {
          ...prev.sources,
          musicFilename: file.name,
          musicDurationSec: Number(res.durationSec.toFixed(2)),
          musicBpm: res.bpm,
        },
        sync: {
          ...prev.sync,
          musicDropSec: res.musicDropSec,
          beatTimesSec: res.beatTimesSec,
          musicOffsetSec: Number((res.musicDropSec - prev.sync.mainHitSec).toFixed(2)),
        },
      }));
      notify(`Music analyzed: ${res.bpm} BPM, bass drop at ${res.musicDropSec.toFixed(2)}s.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Music analysis failed.', 'error');
    } finally {
      setIsAnalyzingMusic(false);
    }
  };

  const handleSelectLogo = (file: File) => {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    setLogoUrl(URL.createObjectURL(file));
    setPlan((prev) => ({
      ...prev,
      sources: { ...prev.sources, logoFilename: file.name },
      watermark: { ...prev.watermark, enabled: true, type: 'logo' },
    }));
    notify(`Logo loaded: ${file.name}`, 'success');
  };

  const handleLoadDemo = () => {
    setIsPlaying(false);
    const demo = createDemoEditPlan();
    setPlan(demo);
    setIsDemoMode(true);
    setDemoBeatId('phonk_132');
    setVideoWaveform(makeDemoWaveform(demo.sources.videoDurationSec, demo.sync.mainHitSec));
    setMusicWaveform(getDemoBeatPreset('phonk_132').waveform);
    setKeyframes(generateDemoKeyframes(demo.sync.mainHitSec));
    setLastRoutedVia('demo-director');
    setCurrentTime(0);
    setWarningText(null);
    notify('Zero-Setup Demo Comeback loaded! Tap Play on Studio.', 'success');
  };

  const handleSelectDemoBeat = (id: DemoBeatId) => {
    const preset = getDemoBeatPreset(id);
    setDemoBeatId(id);
    setMusicWaveform(preset.waveform);
    setPlan((prev) => ({
      ...prev,
      sources: { ...prev.sources, musicFilename: `${id}.wav`, musicBpm: preset.bpm, musicDurationSec: preset.durationSec },
      sync: {
        ...prev.sync,
        beatTimesSec: preset.beatTimesSec,
        musicDropSec: preset.dropSec,
        musicOffsetSec: Number((preset.dropSec - prev.sync.mainHitSec).toFixed(2)),
      },
    }));
    notify(`Loaded ${preset.name}`, 'info');
  };

  const handleExtractKeyframes = async () => {
    if (isDemoMode || !videoUrl) {
      setKeyframes(generateDemoKeyframes(plan.sync.mainHitSec));
      notify('Generated 6 demo vision keyframes.', 'info');
      return;
    }
    setIsExtractingFrames(true);
    try {
      const frames = await extractSmartKeyframes(videoUrl, plan.sources.videoDurationSec, plan.sync.mainHitSec);
      setKeyframes(frames);
      notify(`Extracted ${frames.length} compressed JPEG keyframes (~768px).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Keyframe extraction failed.', 'error');
    } finally {
      setIsExtractingFrames(false);
    }
  };

  const handleRunVisionDirector = async (
    momentType: MomentType,
    hint: string,
    language: DirectorLanguage,
    rewriteInstruction?: string
  ) => {
    setIsDirectorLoading(true);
    setDirectorError(null);
    try {
      const result = await requestVisionDirectorPlan(
        settings,
        apiKey,
        {
          momentType,
          userHint: hint,
          language,
          durationSec: plan.sources.videoDurationSec,
          mainHitSec: plan.sync.mainHitSec,
          batCrackPeaks: plan.sync.batCrackPeaks,
          musicBpm: plan.sources.musicBpm,
          musicDropSec: plan.sync.musicDropSec,
          keyframes,
          rewriteInstruction,
        },
        plan.sync.beatTimesSec
      );
      setLastRoutedVia(result.routedVia);
      setPlan((prev) => ({
        ...prev,
        directorMeta: {
          momentType: result.plan.moment_type,
          comebackMode: result.plan.comeback_mode,
          hookText: result.plan.hook_text,
          titleSuggestion: result.plan.title_suggestion,
          editorNotes: result.plan.editor_notes,
          routedVia: result.routedVia,
          language,
        },
        sync: { ...prev.sync, mainHitSec: result.plan.main_hit_sec },
        captions: result.plan.captions,
        fxCues: result.plan.effects,
      }));
      notify(`Director plan updated via ${result.routedVia}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vision Director failed.';
      setDirectorError(msg);
      notify('Director request failed — check message or use Smart Rule Offline.', 'error');
    } finally {
      setIsDirectorLoading(false);
    }
  };

  const handleApplyRuleDirector = (momentType: MomentType, hint: string, language: DirectorLanguage) => {
    const res = buildSmartRuleDirectorPlan(
      {
        momentType,
        userHint: hint,
        language,
        durationSec: plan.sources.videoDurationSec,
        mainHitSec: plan.sync.mainHitSec,
        batCrackPeaks: plan.sync.batCrackPeaks,
        musicBpm: plan.sources.musicBpm,
        musicDropSec: plan.sync.musicDropSec,
        keyframes,
      },
      plan.sync.beatTimesSec
    );
    setLastRoutedVia('smart-rule-offline');
    setPlan((prev) => ({
      ...prev,
      directorMeta: {
        momentType: res.moment_type,
        comebackMode: res.comeback_mode,
        hookText: res.hook_text,
        titleSuggestion: res.title_suggestion,
        editorNotes: res.editor_notes,
        routedVia: 'smart-rule-offline',
        language,
      },
      captions: res.captions,
      fxCues: res.effects,
    }));
    notify('Applied offline Smart Rule comeback timeline.', 'success');
  };

  const handlePasteManualJson = (rawJson: string) => {
    try {
      const validated = parseAndValidateDirectorJson(rawJson, plan.sources.videoDurationSec, plan.sync.mainHitSec);
      setLastRoutedVia('manual-paste');
      setPlan((prev) => ({
        ...prev,
        directorMeta: {
          ...prev.directorMeta,
          momentType: validated.moment_type,
          comebackMode: validated.comeback_mode,
          hookText: validated.hook_text,
          titleSuggestion: validated.title_suggestion,
          editorNotes: validated.editor_notes,
          routedVia: 'manual-paste',
        },
        sync: { ...prev.sync, mainHitSec: validated.main_hit_sec },
        captions: validated.captions,
        fxCues: validated.effects,
      }));
      notify('Validated and applied pasted Director JSON!', 'success');
    } catch (err) {
      notify(err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON.', 'error');
    }
  };

  const handleCopyText = (text: string, label: string) => {
    try {
      void navigator.clipboard.writeText(text);
      notify(`${label} copied to clipboard.`, 'success');
    } catch {
      notify('Clipboard unavailable in this browser context.', 'warning');
    }
  };

  const handleSelectPreset = (presetId: FxPresetId) => {
    const { fxCues, speedRamps } = generatePresetTimeline(
      presetId,
      plan.sync.mainHitSec,
      plan.sources.videoDurationSec,
      plan.sync.beatTimesSec
    );
    setPlan((prev) => ({ ...prev, fxPreset: presetId, fxCues, speedRamps }));
    notify(`Preset switched to ${presetId.replace('_', ' ')}.`, 'info');
  };

  const statusBadge =
    settings.directorMode === 'local'
      ? { label: 'FREELLMAPI LOCAL', cls: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' }
      : settings.directorMode === 'proxy'
        ? { label: 'SERVER PROXY', cls: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300' }
        : { label: 'DEMO DIRECTOR', cls: 'bg-amber-500/15 border-amber-500/40 text-amber-300' };

  const navItems: Array<{ id: TabId; label: string; icon: typeof Film }> = [
    { id: 'media', label: 'Media', icon: Film },
    { id: 'director', label: 'Director', icon: Sparkles },
    { id: 'studio', label: 'Studio', icon: PlaySquare },
    { id: 'captions', label: 'Captions', icon: Type },
    { id: 'export', label: 'Export', icon: Download },
  ];

  return (
    <div className="min-h-screen bg-[#090C12] text-slate-100 flex flex-col">
      {musicUrl && <audio ref={musicAudioRef} src={musicUrl} preload="auto" />}

      <header className="sticky top-0 z-40 safe-pt bg-[#090C12]/90 backdrop-blur-md border-b border-slate-800/90">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center font-black text-slate-950 text-xs shadow-lg shadow-amber-500/20">
              CC
            </div>
            <div className="truncate">
              <div className="text-sm font-black tracking-tight leading-none">CrickCut AI</div>
              <div className="text-[10px] text-slate-400 mt-0.5 hidden sm:block">
                Cricket Auto-Edit Studio &amp; Colab Render Planner
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`hidden sm:inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-semibold ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              className="rounded-xl bg-[#111622] hover:bg-slate-800 border border-slate-800 p-2 text-amber-400 transition"
              title="Open Project Vault"
            >
              <FolderArchive className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-xl bg-[#111622] hover:bg-slate-800 border border-slate-800 p-2 text-slate-200 transition"
              title="FreeLLMAPI & Studio Settings"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 pt-4 pb-24 lg:pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`${activeTab === 'studio' ? 'block' : 'hidden'} lg:block lg:col-span-5 lg:sticky lg:top-20`}>
            <PreviewPlayer
              plan={plan}
              videoUrl={videoUrl}
              logoUrl={logoUrl}
              isDemoMode={isDemoMode}
              isPlaying={isPlaying}
              currentTime={currentTime}
              videoWaveform={videoWaveform}
              showSafeZone={settings.showSafeZone}
              videoRef={videoRef}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onToggleSafeZone={() => {
                const next = { ...settings, showSafeZone: !settings.showSafeZone };
                setSettings(next);
                void saveSettings(next);
              }}
              onUpdateCrop={(centerX, centerY) =>
                setPlan((prev) => ({ ...prev, crop9x16: { ...prev.crop9x16, centerX, centerY } }))
              }
              onJumpToHit={() => handleSeek(Math.max(0, plan.sync.mainHitSec - 0.6))}
            />
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="hidden lg:flex gap-1.5 rounded-2xl bg-[#111622] border border-slate-800 p-1.5">
              {navItems
                .filter((i) => i.id !== 'studio')
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id || (activeTab === 'studio' && item.id === 'media');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
                        active ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
            </div>

            {(activeTab === 'media' || activeTab === 'studio') && (
              <div className={activeTab === 'studio' ? 'hidden lg:block' : 'block'}>
                <MediaUploadView
                  plan={plan}
                  videoWaveform={videoWaveform}
                  musicWaveform={musicWaveform}
                  currentTime={currentTime}
                  sensitivity={sensitivity}
                  keyframes={keyframes}
                  isDemoMode={isDemoMode}
                  isAnalyzingVideo={isAnalyzingVideo}
                  isAnalyzingMusic={isAnalyzingMusic}
                  isExtractingFrames={isExtractingFrames}
                  isScanningMotion={isScanningMotion}
                  warningText={warningText}
                  demoBeatId={demoBeatId}
                  onSelectVideo={handleSelectVideo}
                  onSelectMusic={(f) => void handleSelectMusic(f)}
                  onSelectLogo={handleSelectLogo}
                  onLoadDemo={handleLoadDemo}
                  onSelectDemoBeat={handleSelectDemoBeat}
                  onChangeSensitivity={setSensitivity}
                  onReanalyzeVideo={() => {
                    if (videoFile) void runVideoAnalysis(videoFile, sensitivity);
                  }}
                  onSetMainHit={(t) => {
                    const { fxCues, speedRamps } = generatePresetTimeline(
                      plan.fxPreset,
                      t,
                      plan.sources.videoDurationSec,
                      plan.sync.beatTimesSec
                    );
                    setPlan((prev) => ({
                      ...prev,
                      sync: {
                        ...prev.sync,
                        mainHitSec: t,
                        musicOffsetSec: Number((prev.sync.musicDropSec - t).toFixed(2)),
                      },
                      fxCues,
                      speedRamps,
                    }));
                    notify(`Main bat hit anchored at ${t.toFixed(2)}s.`, 'success');
                  }}
                  onPinPlayheadHit={() => {
                    const t = Number(currentTime.toFixed(2));
                    const { fxCues, speedRamps } = generatePresetTimeline(
                      plan.fxPreset,
                      t,
                      plan.sources.videoDurationSec,
                      plan.sync.beatTimesSec
                    );
                    setPlan((prev) => ({
                      ...prev,
                      sync: {
                        ...prev.sync,
                        mainHitSec: t,
                        musicOffsetSec: Number((prev.sync.musicDropSec - t).toFixed(2)),
                        batCrackPeaks: [
                          { id: `manual_${Date.now()}`, timeSec: t, strength: 1, label: 'Pinned Manual Hit' },
                          ...prev.sync.batCrackPeaks.slice(0, 5),
                        ],
                      },
                      fxCues,
                      speedRamps,
                    }));
                    notify(`Pinned playhead (${t.toFixed(2)}s) as Main Bat Hit.`, 'success');
                  }}
                  onNudgeOffset={(delta) =>
                    setPlan((prev) => ({
                      ...prev,
                      sync: {
                        ...prev.sync,
                        musicOffsetSec: Number((prev.sync.musicOffsetSec + delta).toFixed(3)),
                      },
                    }))
                  }
                  onResetSync={() =>
                    setPlan((prev) => ({
                      ...prev,
                      sync: {
                        ...prev.sync,
                        musicOffsetSec: Number((prev.sync.musicDropSec - prev.sync.mainHitSec).toFixed(2)),
                      },
                    }))
                  }
                  onExtractKeyframes={() => void handleExtractKeyframes()}
                  onScanMotion={() => {
                    if (!videoUrl || isDemoMode) return;
                    setIsScanningMotion(true);
                    void scanVideoMotion(videoUrl, plan.sources.videoDurationSec)
                      .then((motion) => {
                        const segs = buildAutoHighlightSegments(
                          plan.sync.batCrackPeaks,
                          videoWaveform,
                          plan.sources.videoDurationSec,
                          motion
                        );
                        setPlan((prev) => ({
                          ...prev,
                          segments: segs,
                          trim: segs[0] ? { inSec: segs[0].start, outSec: segs[0].end } : prev.trim,
                        }));
                        notify(`Motion scan done — ranked ${segs.length} highlight cut(s).`, 'success');
                      })
                      .catch(() => notify('Motion scan failed on this codec.', 'warning'))
                      .finally(() => setIsScanningMotion(false));
                  }}
                  onToggleSegment={(segId) =>
                    setPlan((prev) => ({
                      ...prev,
                      segments: (prev.segments || []).map((s) =>
                        s.id === segId ? { ...s, included: !s.included } : s
                      ),
                    }))
                  }
                  onDeleteKeyframe={(id) => setKeyframes((prev) => prev.filter((k) => k.id !== id))}
                  onGrabCurrentFrame={() => {
                    if (videoRef.current && !isDemoMode) {
                      try {
                        const kf = grabCurrentVideoFrame(videoRef.current, 'Custom Grab');
                        setKeyframes((prev) => [...prev.slice(0, 5), kf]);
                        notify(`Grabbed frame at ${kf.timeSec.toFixed(2)}s.`, 'success');
                      } catch {
                        notify('Could not capture frame from video element.', 'error');
                      }
                    }
                  }}
                  onUpdateTrim={(inSec, outSec) => setPlan((prev) => ({ ...prev, trim: { inSec, outSec } }))}
                  onSeek={handleSeek}
                />
              </div>
            )}

            {activeTab === 'director' && (
              <DirectorView
                plan={plan}
                settings={settings}
                keyframes={keyframes}
                isLoading={isDirectorLoading}
                errorText={directorError}
                lastRoutedVia={lastRoutedVia}
                onRunVisionDirector={(m, h, l, r) => void handleRunVisionDirector(m, h, l, r)}
                onApplyRuleDirector={handleApplyRuleDirector}
                onPasteManualJson={handlePasteManualJson}
                onSelectPreset={handleSelectPreset}
                onOpenSettings={() => setSettingsOpen(true)}
                onCopyText={handleCopyText}
              />
            )}

            {activeTab === 'captions' && (
              <CaptionsFxEditor
                plan={plan}
                currentTime={currentTime}
                isPlaying={isPlaying}
                audioChain={audioChainRef.current}
                onUpdateCaptions={(captions) => setPlan((prev) => ({ ...prev, captions }))}
                onUpdateFxCues={(fxCues) => setPlan((prev) => ({ ...prev, fxCues }))}
                onUpdateHookMeta={(hookText, titleSuggestion) =>
                  setPlan((prev) => ({
                    ...prev,
                    directorMeta: { ...prev.directorMeta, hookText, titleSuggestion },
                  }))
                }
                onUpdateAudioMaster={(audioMaster) => setPlan((prev) => ({ ...prev, audioMaster }))}
                onUpdateGains={(clipAudioGain, musicAudioGain) =>
                  setPlan((prev) => ({ ...prev, sync: { ...prev.sync, clipAudioGain, musicAudioGain } }))
                }
                onUpdateWatermark={(watermark) => setPlan((prev) => ({ ...prev, watermark }))}
                onQuickRewrite={(instruction) =>
                  void handleRunVisionDirector(
                    plan.directorMeta.momentType,
                    'Rewrite existing comeback captions',
                    plan.directorMeta.language,
                    instruction
                  )
                }
                onCopyText={handleCopyText}
              />
            )}

            {activeTab === 'export' && (
              <ExportView
                plan={plan}
                onUpdateSources={(driveFolder, videoFilename, musicFilename) =>
                  setPlan((prev) => ({
                    ...prev,
                    sources: { ...prev.sources, driveFolder, videoFilename, musicFilename },
                  }))
                }
                onDownloadJson={() => {
                  downloadTextFile('edit_plan.json', JSON.stringify(plan, null, 2), 'application/json');
                  notify('Downloaded edit_plan.json', 'success');
                }}
                onDownloadColabScript={() => {
                  downloadTextFile('render_cricket_edit.py', generateColabPythonScript(plan), 'text/x-python');
                  notify('Downloaded render_cricket_edit.py', 'success');
                }}
                onDownloadNotebook={() => {
                  downloadTextFile('CrickCut_AI_Colab_Renderer.ipynb', generateColabNotebookJson(plan), 'application/x-ipynb+json');
                  notify('Downloaded CrickCut_AI_Colab_Renderer.ipynb', 'success');
                }}
                onCopyText={handleCopyText}
                onOpenVault={() => setVaultOpen(true)}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}
          </div>
        </div>
      </main>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 safe-pb bg-[#090C12]/95 backdrop-blur-md border-t border-slate-800">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
                  active ? 'text-amber-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <VaultModal
        open={vaultOpen}
        currentPlan={plan}
        onClose={() => setVaultOpen(false)}
        onLoadProject={(loaded, name) => {
          setPlan(loaded);
          notify(`Loaded "${name}" from Vault.`, 'success');
        }}
        onNotify={(text, type) => notify(text, type)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        apiKey={apiKey}
        onClose={() => setSettingsOpen(false)}
        onSave={(next, nextKey) => {
          setSettings(next);
          setApiKey(nextKey);
          saveLocalApiKey(nextKey);
          void saveSettings(next);
          notify('Settings saved locally.', 'success');
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
}

export default function App() {
  const emergencyExport = () => {
    downloadTextFile('crickcut_emergency_plan.json', JSON.stringify(createDemoEditPlan(), null, 2));
  };

  return (
    <ErrorBoundary onEmergencyExport={emergencyExport}>
      <CrickCutStudio />
    </ErrorBoundary>
  );
}
