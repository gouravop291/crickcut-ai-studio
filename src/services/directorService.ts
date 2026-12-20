import type {
  AppSettings,
  BatCrackPeak,
  DirectorLanguage,
  DirectorResponse,
  KeyframeItem,
  MomentType,
} from '../types';
import { generatePresetTimeline } from '../utils/fxPresets';
import { parseAndValidateDirectorJson } from '../utils/validatePlan';

export interface DirectorPromptInput {
  momentType: MomentType;
  userHint: string;
  language: DirectorLanguage;
  durationSec: number;
  mainHitSec: number;
  batCrackPeaks: BatCrackPeak[];
  musicBpm: number | null;
  musicDropSec: number;
  keyframes: KeyframeItem[];
  rewriteInstruction?: string;
}

export interface DirectorCallResult {
  plan: DirectorResponse;
  routedVia: string;
  rawText: string;
}

const SYSTEM_INSTRUCTION = `You are CrickCut AI, an elite cricket YouTube Shorts / Instagram Reels edit director.
Return ONLY strict raw JSON (no markdown fences, no commentary) matching this exact schema:
{
  "moment_type": "comeback" | "six" | "wicket" | "clutch" | "boundary" | "revenge",
  "comeback_mode": boolean,
  "hook_text": string (max 6 words, uppercase punchy),
  "title_suggestion": string,
  "tension_start_sec": number,
  "main_hit_sec": number,
  "captions": [
    {
      "id": string,
      "start": number,
      "end": number,
      "text": string,
      "style": "tension" | "impact" | "comeback" | "hook" | "stat",
      "position": "top" | "upper_mid" | "center" | "lower_mid",
      "animation": "pop" | "slam" | "slide_up" | "glow_fade" | "typewriter"
    }
  ],
  "effects": [
    {
      "id": string,
      "type": "flash" | "rgb_split" | "shake" | "slowmo_dip" | "punch_zoom" | "dark_grade" | "gold_pop" | "freeze_hit" | "beat_mute",
      "start": number,
      "end": number,
      "intensity": number (0..1)
    }
  ],
  "editor_notes": string (1-2 crisp lines)
}`;

export function buildDirectorPromptText(input: DirectorPromptInput): string {
  const peakSummary =
    input.batCrackPeaks.length > 0
      ? input.batCrackPeaks.map((p) => `${p.timeSec.toFixed(2)}s (score ${p.strength.toFixed(2)})`).join(', ')
      : 'None detected (use main_hit_sec)';

  return [
    `Create a viral 9:16 cricket comeback edit plan in language: ${input.language}.`,
    `Target moment type: ${input.momentType}.`,
    input.userHint.trim() ? `Creator match context: ${input.userHint.trim()}` : 'Creator match context: Dramatic cricket moment.',
    `Clip duration: ${input.durationSec.toFixed(2)}s.`,
    `Anchor main_hit_sec: ${input.mainHitSec.toFixed(2)}s.`,
    `Detected bat-crack peaks: ${peakSummary}.`,
    `Music BPM: ${input.musicBpm ?? 'Unknown'}, main bass drop: ${input.musicDropSec.toFixed(2)}s.`,
    input.rewriteInstruction?.trim() ? `Special rewrite instruction: ${input.rewriteInstruction.trim()}` : '',
    'Keep hook_text ultra punchy (<= 6 words). Use 3-5 timed captions and strong comeback FX centered on main_hit_sec. Return ONLY raw JSON.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildSmartRuleDirectorPlan(
  input: DirectorPromptInput,
  beatTimesSec: number[] = []
): DirectorResponse {
  const hit = Math.max(0.8, Math.min(input.durationSec - 0.8, input.mainHitSec));
  const dur = Math.max(2, input.durationSec);
  const tensionStart = Math.max(0, Number((hit - 3.0).toFixed(2)));
  const isHinglish = input.language === 'Hinglish';
  const isHindi = input.language === 'Hindi';

  const copy: Record<MomentType, { hook: string; tension: string; impact: string; payoff: string; title: string }> = {
    comeback: {
      hook: isHindi ? 'आखिरी ओवर... असंभव?' : isHinglish ? 'AAKHRI OVER... IMPOSSIBLE?' : 'FINAL OVER... IMPOSSIBLE?',
      tension: isHindi ? 'सब खत्म लग रहा था...' : isHinglish ? 'SAB KHATAM LAG RAHA THA...' : 'EVERYONE THOUGHT IT WAS OVER',
      impact: isHindi ? 'बूम! मॉन्स्टर सिक्स!' : isHinglish ? 'BOOM! 102M SIX!' : 'BOOM! 102M SIX',
      payoff: isHindi ? 'कमबैक पूरा हुआ!' : isHinglish ? 'COMEBACK COMPLETE!' : 'COMEBACK COMPLETE',
      title: 'Unbelievable Comeback Six | Cricket Edit',
    },
    six: {
      hook: isHinglish ? 'YEH BALL GAYI BAHAR!' : 'WAIT FOR THE SOUND',
      tension: isHinglish ? 'FULL TOSS... GHAAT!' : 'LOCKED IN. READY.',
      impact: isHinglish ? 'MASSIVE 6!' : 'OUTTA HERE! 6',
      payoff: isHinglish ? 'PURE TIMING' : 'PURE CLASS',
      title: 'Crisp Bat-Crack Six Edit | Beat Sync',
    },
    wicket: {
      hook: isHinglish ? 'STUMPS UDNE WALE HAIN' : 'ONE BALL CHANGES ALL',
      tension: isHinglish ? 'DEADLY LINE...' : 'EYES ON THE STUMPS',
      impact: isHinglish ? 'CLEAN BOWLED!' : 'TIMBER! WICKET!',
      payoff: isHinglish ? 'GAME CHANGER' : 'CLUTCH BREAKTHROUGH',
      title: 'Unplayable Delivery Wicket Edit',
    },
    clutch: {
      hook: isHinglish ? 'PRESSURE LEVEL: 100%' : 'CLUTCH OR GO HOME',
      tension: isHinglish ? 'SILENCE BEFORE STORM' : 'HOLD YOUR BREATH',
      impact: isHinglish ? 'ICE IN VEINS!' : 'CLUTCH HIT!',
      payoff: isHinglish ? 'MATCH WINNER' : 'PURE COMPOSURE',
      title: 'High Pressure Clutch Cricket Edit',
    },
    boundary: {
      hook: isHinglish ? 'GAP DEKHO BHAI!' : 'THREADED THE GAP',
      tension: isHinglish ? 'TIMING LOADED...' : 'WAIT FOR IT...',
      impact: isHinglish ? 'CRACKING FOUR!' : 'BULLET BOUNDARY!',
      payoff: isHinglish ? 'EFFORTLESS' : 'TEXTBOOK SHOT',
      title: 'Crisp Cover Drive Boundary Edit',
    },
    revenge: {
      hook: isHinglish ? 'UNHONE MAJAAK UDAYA THA' : 'THEY DOUBTED HIM',
      tension: isHinglish ? 'JAWAB READY HAI...' : 'NOW WATCH THIS',
      impact: isHinglish ? 'BADLA POORA!' : 'STATEMENT MADE!',
      payoff: isHinglish ? 'SILENCE THE CROWD' : 'CROWD SILENCED',
      title: 'Cricket Revenge Comeback Edit',
    },
  };

  const t = copy[input.momentType];
  const { fxCues } = generatePresetTimeline(
    input.momentType === 'revenge' ? 'revenge_hook' : 'comeback_gold',
    hit,
    dur,
    beatTimesSec
  );

  return {
    moment_type: input.momentType,
    comeback_mode: true,
    hook_text: t.hook,
    title_suggestion: t.title,
    tension_start_sec: tensionStart,
    main_hit_sec: Number(hit.toFixed(2)),
    captions: [
      {
        id: 'rule_cap_1',
        start: Number(Math.max(0, tensionStart).toFixed(2)),
        end: Number(Math.max(0.6, hit - 1.6).toFixed(2)),
        text: t.hook,
        style: 'hook',
        position: 'top',
        animation: 'pop',
      },
      {
        id: 'rule_cap_2',
        start: Number(Math.max(0.2, hit - 1.55).toFixed(2)),
        end: Number(Math.max(0.5, hit - 0.1).toFixed(2)),
        text: t.tension,
        style: 'tension',
        position: 'upper_mid',
        animation: 'slide_up',
      },
      {
        id: 'rule_cap_3',
        start: Number(hit.toFixed(2)),
        end: Number(Math.min(dur, hit + 1.8).toFixed(2)),
        text: t.impact,
        style: 'impact',
        position: 'center',
        animation: 'slam',
      },
      {
        id: 'rule_cap_4',
        start: Number(Math.min(dur - 0.4, hit + 1.9).toFixed(2)),
        end: Number(dur.toFixed(2)),
        text: t.payoff,
        style: 'comeback',
        position: 'lower_mid',
        animation: 'glow_fade',
      },
    ],
    effects: fxCues,
    editor_notes: 'Generated offline by Smart Rule Director using your detected bat-crack anchor and music drop.',
  };
}

export function getCorsTroubleshootingHint(baseUrl: string): string {
  const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const isHttpTarget = /^http:\/\//i.test(baseUrl);
  const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)/i.test(baseUrl);

  if (isHttpsPage && isHttpTarget && !isLocalhost) {
    return 'Mixed-content block detected (HTTPS page calling non-localhost HTTP IP). Use localhost on the same phone, enable CORS on FreeLLMAPI, use an HTTPS tunnel, or use Manual Copy-Paste Director below.';
  }
  return 'Could not reach FreeLLMAPI. Check that FreeLLMAPI is running in Termux, verify the URL/API key, enable CORS on FreeLLMAPI, or use Manual Copy-Paste / Smart Rule Director below.';
}

export async function testDirectorConnection(
  settings: AppSettings,
  apiKey: string
): Promise<{ ok: boolean; statusText: string; routedVia?: string }> {
  if (settings.directorMode === 'proxy') {
    try {
      const res = await fetch('/api/director', { method: 'GET' });
      const data = (await res.json()) as { configured?: boolean; requiresPasscode?: boolean };
      if (!res.ok) return { ok: false, statusText: `Proxy error (${res.status})` };
      return {
        ok: Boolean(data.configured),
        statusText: data.configured
          ? data.requiresPasscode
            ? 'Server Proxy ready (passcode required)'
            : 'Server Proxy connected'
          : 'Server Proxy env vars not configured on Vercel',
      };
    } catch {
      return { ok: false, statusText: 'Proxy endpoint unreachable (only active when deployed on Vercel).' };
    }
  }

  if (settings.directorMode === 'demo') {
    return { ok: true, statusText: 'Offline Demo / Smart Rule Director active.' };
  }

  const cleanBase = settings.baseUrl.replace(/\/+$/, '');
  try {
    const res = await fetch(`${cleanBase}/models`, {
      method: 'GET',
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    });
    const routedVia = res.headers.get('x-routed-via') || undefined;
    if (!res.ok) {
      return { ok: false, statusText: `Endpoint returned HTTP ${res.status}`, routedVia };
    }
    return { ok: true, statusText: `Connected to ${cleanBase} (HTTP ${res.status})`, routedVia };
  } catch {
    return { ok: false, statusText: getCorsTroubleshootingHint(cleanBase) };
  }
}

export async function requestVisionDirectorPlan(
  settings: AppSettings,
  apiKey: string,
  input: DirectorPromptInput,
  beatTimesSec: number[] = []
): Promise<DirectorCallResult> {
  if (settings.directorMode === 'demo') {
    return {
      plan: buildSmartRuleDirectorPlan(input, beatTimesSec),
      routedVia: 'smart-rule-offline',
      rawText: '',
    };
  }

  const promptText = buildDirectorPromptText(input);
  const contentParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
  > = [{ type: 'text', text: promptText }];

  for (const kf of input.keyframes.slice(0, 6)) {
    contentParts.push({
      type: 'image_url',
      image_url: { url: kf.dataUrl },
    });
  }

  const payload = {
    model: settings.modelOverride.trim() || 'auto',
    temperature: 0.35,
    messages: [
      { role: 'system', content: SYSTEM_INSTRUCTION },
      { role: 'user', content: contentParts },
    ],
  };

  let endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (settings.directorMode === 'proxy') {
    endpoint = '/api/director';
    if (settings.appPasscode) headers['x-app-passcode'] = settings.appPasscode;
  } else if (apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(getCorsTroubleshootingHint(settings.baseUrl));
  }

  const routedVia = res.headers.get('x-routed-via') || payload.model;
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`FreeLLMAPI HTTP ${res.status}: ${errText.slice(0, 220) || res.statusText}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };

  const content = json.choices?.[0]?.message?.content;
  const rawText =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.map((c) => c.text || '').join('\n')
        : '';

  if (!rawText.trim()) {
    throw new Error('Model returned an empty response. Try Smart Rule Director or retry.');
  }

  const plan = parseAndValidateDirectorJson(rawText, input.durationSec, input.mainHitSec);
  return { plan, routedVia, rawText };
}
