/* eslint-disable */
// Offline runtime smoke for M4 ANALYTICS (roadmap §M4 chunk 8 — "Analytics + conversion
// tracking: funnel events, drop-off, goal-selection, scroll-depth, CTA interactions;
// consent-compliant"; M0 §"error tracking + analytics/consent scaffolding"). Same
// require-hook technique as the m1/m2/m3/m4 smokes: transpile the real @/ modules on the
// fly so we exercise the ACTUAL event vocabulary, the ACTUAL provider-seam gate, and the
// ACTUAL observation predicates — and drive the ACTUAL locked stores through them.
//
// The AnalyticsBridge component (its React effects, the selector subscription, StrictMode
// behaviour) is DOM/runtime and is verified interactively on the user's Mac. What is
// node-testable, and what this closes, is the analytics CONTRACT:
//   - the EXACT five event names and EXACT payload shapes;
//   - that NO forbidden PII can appear in a payload (structural + source scan);
//   - the gate: no provider OR no consent ⇒ nothing emitted; both ⇒ emitted (opt-in);
//   - the observation predicates emit ONLY on discrete edges (no duplicate emission),
//     proven against hand-built snapshots AND the real conversion/personalization stores;
//   - NO per-frame analytics (the bridge reads scroll via a SELECTOR, never a raw
//     per-frame subscribe, and observes no per-frame field);
//   - NO provider/credentials invented, NO third-party script, cookie, storage, or
//     network call in the seam; the sink can never throw into the experience;
//   - the bridge OBSERVES existing signals only (existing CTA window events + existing
//     stores) and the bridge is mounted in the non-visual runtime.

// IMPORTANT: configure the M0 provider seam BEFORE requiring any @/ module, so that
// env.ts (read once at import) reports a configured provider and featureFlags.analytics
// is true — letting us exercise the ENABLED path. With no id, analytics is a no-op.
process.env.NEXT_PUBLIC_ANALYTICS_ID = 'test-analytics-id';

const path = require('path');
const fs = require('fs');
const Module = require('module');
const ts = require('typescript');

const SRC = path.resolve(__dirname, '..', 'src');

function resolveAlias(request) {
  if (!request.startsWith('@/')) return null;
  const base = path.join(SRC, request.slice(2));
  const cands = [base + '.ts', base + '.tsx', path.join(base, 'index.ts'), base];
  for (const c of cands) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
}

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  const aliased = resolveAlias(request);
  if (aliased) return aliased;
  return origResolve.call(this, request, parent, isMain, options);
};

function compileTs(module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  });
  module._compile(out.outputText, filename);
}
require.extensions['.ts'] = compileTs;
require.extensions['.tsx'] = compileTs;

// --- Imports (the real, pure/side-effect-safe modules — no JSX/DOM) ----------
const {
  ANALYTICS_EVENT_NAMES,
  ctaClick,
  conversionOpen,
  conversionClose,
  goalSelect,
  chapterView,
} = require('@/analytics/events');
const {
  shouldEmitAnalytics,
  setAnalyticsConsent,
  getAnalyticsConsent,
  isAnalyticsEnabled,
  track,
  getRecordedAnalyticsEvents,
  resetAnalytics,
} = require('@/analytics/analytics');
const {
  conversionTransitionEvent,
  goalTransitionEvent,
  chapterTransitionEvent,
} = require('@/analytics/observe');
const { featureFlags } = require('@/config/feature-flags');

// --- Source text (for static-contract assertions on the DOM/seam files) ------
// The static scans must test CODE, not prose: the analytics files carry honest
// doc-comments that NAME the very hazards the code avoids (e.g. "written EVERY FRAME
// by the Director (setProgress …)", "sets NO cookie, writes NO localStorage", the
// `email` conversion INTENT). Scanning raw text would false-positive on those
// explanations, so comments are stripped first — leaving strings, JSX, and imports
// intact (these files contain no `//`-bearing string literals or regex/division).
function stripComments(src) {
  let out = '';
  let state = 'code'; // code | line | block | sq | dq | tpl
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const c2 = src[i + 1];
    if (state === 'code') {
      if (c === '/' && c2 === '/') {
        state = 'line';
        i++;
      } else if (c === '/' && c2 === '*') {
        state = 'block';
        i++;
      } else if (c === "'") {
        state = 'sq';
        out += c;
      } else if (c === '"') {
        state = 'dq';
        out += c;
      } else if (c === '`') {
        state = 'tpl';
        out += c;
      } else {
        out += c;
      }
    } else if (state === 'line') {
      if (c === '\n') {
        state = 'code';
        out += c;
      }
    } else if (state === 'block') {
      if (c === '*' && c2 === '/') {
        state = 'code';
        i++;
      }
    } else if (state === 'sq' || state === 'dq' || state === 'tpl') {
      out += c;
      if (c === '\\') {
        out += c2 ?? '';
        i++;
      } else if (
        (state === 'sq' && c === "'") ||
        (state === 'dq' && c === '"') ||
        (state === 'tpl' && c === '`')
      ) {
        state = 'code';
      }
    }
  }
  return out;
}

const BRIDGE_SRC = stripComments(
  fs.readFileSync(path.join(SRC, 'analytics', 'analytics-bridge.tsx'), 'utf8'),
);
const SEAM_SRC = stripComments(
  fs.readFileSync(path.join(SRC, 'analytics', 'analytics.ts'), 'utf8'),
);
const EVENTS_SRC = stripComments(fs.readFileSync(path.join(SRC, 'analytics', 'events.ts'), 'utf8'));
const DOMCTRL_SRC = stripComments(
  fs.readFileSync(path.join(SRC, 'components', 'layout', 'dom-controllers.tsx'), 'utf8'),
);

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗ ' + msg);
  } else {
    console.log('  ✓ ' + msg);
  }
};

const keysOf = (o) => Object.keys(o).sort();
const sameArr = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const ALLOWED_PAYLOAD_KEYS = ['chapter', 'cta', 'goal', 'intent', 'name'];

// =============================================================================
// 1. EXACT event names — exactly the five the spec's five categories map to.
// =============================================================================
console.log('Exact event names (one per spec category, no more):');
assert(
  ANALYTICS_EVENT_NAMES.CTA_CLICK === 'cta_click',
  'CTA interactions → event name is exactly "cta_click"',
);
assert(
  ANALYTICS_EVENT_NAMES.CONVERSION_OPEN === 'conversion_open',
  'funnel events → event name is exactly "conversion_open"',
);
assert(
  ANALYTICS_EVENT_NAMES.CONVERSION_CLOSE === 'conversion_close',
  'drop-off → event name is exactly "conversion_close"',
);
assert(
  ANALYTICS_EVENT_NAMES.GOAL_SELECT === 'goal_select',
  'goal-selection → event name is exactly "goal_select"',
);
assert(
  ANALYTICS_EVENT_NAMES.CHAPTER_VIEW === 'chapter_view',
  'scroll-depth → event name is exactly "chapter_view"',
);
assert(
  Object.keys(ANALYTICS_EVENT_NAMES).length === 5,
  'exactly five event names are defined — no invented events',
);

// =============================================================================
// 2. EXACT payload shapes — each constructor yields exactly {name, <field>}.
// =============================================================================
console.log('\nExact payload shapes (closed enum payloads, no extra fields):');
assert(
  sameArr(keysOf(ctaClick('begin')), ['cta', 'name']) &&
    ctaClick('begin').name === 'cta_click' &&
    ctaClick('begin').cta === 'begin',
  'cta_click payload is exactly { name, cta }',
);
assert(
  sameArr(keysOf(conversionOpen('apply')), ['intent', 'name']) &&
    conversionOpen('apply').intent === 'apply',
  'conversion_open payload is exactly { name, intent }',
);
assert(
  sameArr(keysOf(conversionClose('email')), ['intent', 'name']) &&
    conversionClose('email').intent === 'email',
  'conversion_close payload is exactly { name, intent }',
);
assert(
  sameArr(keysOf(goalSelect('muscle')), ['goal', 'name']) && goalSelect('muscle').goal === 'muscle',
  'goal_select payload is exactly { name, goal }',
);
assert(
  sameArr(keysOf(chapterView('legacy')), ['chapter', 'name']) &&
    chapterView('legacy').chapter === 'legacy',
  'chapter_view payload is exactly { name, chapter }',
);

// =============================================================================
// 3. PII EXCLUSION — no payload can carry PII (structural + source scan).
// =============================================================================
console.log('\nPII exclusion (payloads are closed enums; no email / name / form values):');
const allSamples = [
  ctaClick('begin'),
  ctaClick('lead'),
  conversionOpen('apply'),
  conversionOpen('consult'),
  conversionOpen('info'),
  conversionClose('email'),
  goalSelect('fat-loss'),
  goalSelect('prep'),
  chapterView('arrival'),
  chapterView('decision'),
];
assert(
  allSamples.every((e) => keysOf(e).every((k) => ALLOWED_PAYLOAD_KEYS.includes(k))),
  'every payload key is in the allowed closed set {name,cta,intent,goal,chapter}',
);
const FORBIDDEN_PII = [
  'email',
  'firstName',
  'lastName',
  'fullName',
  'phone',
  'address',
  'message',
  'values',
  'password',
  'userId',
  'ip',
];
assert(
  allSamples.every((e) => FORBIDDEN_PII.every((k) => !(k in e))),
  'no payload contains any forbidden PII key (email/name/phone/values/…)',
);
assert(
  !/\b(email|firstName|lastName|phone|password|ApplicationValues)\b/.test(EVENTS_SRC),
  'events.ts source references no PII identifiers (only intent/goal/chapter/cta types)',
);

// =============================================================================
// 4. THE GATE (pure) — no provider OR no consent ⇒ never emit; both ⇒ emit.
// =============================================================================
console.log('\nGate truth table (provider AND consent both required):');
assert(shouldEmitAnalytics(false, false) === false, 'no provider + no consent ⇒ no emit');
assert(
  shouldEmitAnalytics(true, false) === false,
  'provider configured but NO consent ⇒ no emit (consent-compliant)',
);
assert(
  shouldEmitAnalytics(false, true) === false,
  'consent granted but NO provider ⇒ no emit (config-unavailable is safe)',
);
assert(shouldEmitAnalytics(true, true) === true, 'provider + consent ⇒ emit');
assert(
  featureFlags.analytics === true,
  'the provider dimension is wired to the M0 seam (featureFlags.analytics tracks NEXT_PUBLIC_ANALYTICS_ID)',
);

// =============================================================================
// 5. CONSENT (runtime, opt-in default) + track gating + never-throws.
// =============================================================================
console.log('\nConsent behaviour (opt-in by default) + track gating:');
resetAnalytics();
assert(getAnalyticsConsent() === false, 'consent defaults to FALSE (opt-in / privacy-first)');
assert(
  isAnalyticsEnabled() === false,
  'analytics disabled by default even with a provider configured (awaiting consent)',
);

let threw = false;
try {
  track(ctaClick('begin'));
  track(conversionOpen('apply'));
} catch (e) {
  threw = true;
}
assert(!threw, 'track() never throws, even while disabled');
assert(
  getRecordedAnalyticsEvents().length === 0,
  'nothing is recorded while consent is withheld (no emission before consent)',
);

setAnalyticsConsent(true);
assert(isAnalyticsEnabled() === true, 'granting consent enables emission (provider + consent)');

resetAnalytics();
setAnalyticsConsent(true);
const emitted = [
  ctaClick('begin'),
  conversionOpen('apply'),
  conversionClose('apply'),
  goalSelect('muscle'),
  chapterView('discipline'),
];
emitted.forEach((e) => track(e));
const recorded = getRecordedAnalyticsEvents();
assert(recorded.length === 5, 'all five events record once each when enabled (no drops)');
assert(
  recorded.map((e) => e.name).join(',') ===
    'cta_click,conversion_open,conversion_close,goal_select,chapter_view',
  'recorded events preserve name + order exactly',
);

// Revoking consent stops emission again (buffer unchanged).
setAnalyticsConsent(false);
track(ctaClick('lead'));
assert(
  getRecordedAnalyticsEvents().length === 5,
  'revoking consent immediately stops emission (buffer unchanged)',
);
resetAnalytics();
assert(
  getRecordedAnalyticsEvents().length === 0 && getAnalyticsConsent() === false,
  'resetAnalytics clears the buffer and consent',
);

// =============================================================================
// 6. OBSERVATION PREDICATES — discrete edges only (NO DUPLICATE EMISSION).
// =============================================================================
console.log('\nConversion predicate (funnel open / drop-off close; no double-count):');
assert(
  JSON.stringify(
    conversionTransitionEvent({ open: true, intent: 'apply' }, { open: false, intent: null }),
  ) === JSON.stringify(conversionOpen('apply')),
  'false→true edge emits conversion_open with the new intent',
);
assert(
  JSON.stringify(
    conversionTransitionEvent({ open: false, intent: null }, { open: true, intent: 'apply' }),
  ) === JSON.stringify(conversionClose('apply')),
  'true→false edge emits conversion_close with the PREVIOUS intent (close nulls intent)',
);
assert(
  conversionTransitionEvent({ open: true, intent: 'apply' }, { open: true, intent: 'apply' }) ===
    null,
  'open→open (no edge) emits nothing — no duplicate funnel event',
);
assert(
  conversionTransitionEvent({ open: true, intent: 'consult' }, { open: true, intent: 'apply' }) ===
    null,
  'intent change while open (no edge) emits nothing',
);
assert(
  conversionTransitionEvent({ open: false, intent: null }, { open: false, intent: null }) === null,
  'closed→closed emits nothing',
);

console.log('\nGoal predicate (real active choice only; not hydrate / not dismiss):');
assert(
  JSON.stringify(
    goalTransitionEvent(
      { goal: 'muscle', hasChosenGoal: true },
      { goal: null, hasChosenGoal: false },
    ),
  ) === JSON.stringify(goalSelect('muscle')),
  'setGoal (goal change + hasChosenGoal) emits goal_select',
);
assert(
  goalTransitionEvent(
    { goal: 'muscle', hasChosenGoal: false },
    { goal: null, hasChosenGoal: false },
  ) === null,
  'hydrateGoal replay (hasChosenGoal still false) emits nothing',
);
assert(
  goalTransitionEvent({ goal: null, hasChosenGoal: true }, { goal: null, hasChosenGoal: false }) ===
    null,
  'dismissGoalPrompt (goal unchanged) emits nothing',
);
assert(
  JSON.stringify(
    goalTransitionEvent(
      { goal: 'prep', hasChosenGoal: true },
      { goal: 'muscle', hasChosenGoal: true },
    ),
  ) === JSON.stringify(goalSelect('prep')),
  're-selecting a different goal emits goal_select for the new goal',
);
assert(
  goalTransitionEvent(
    { goal: 'muscle', hasChosenGoal: true },
    { goal: 'muscle', hasChosenGoal: true },
  ) === null,
  'no goal change emits nothing',
);

console.log('\nChapter predicate (discrete change only; dedupes repeats):');
assert(chapterTransitionEvent(null, null) === null, 'null active chapter emits nothing');
assert(
  JSON.stringify(chapterTransitionEvent('arrival', null)) ===
    JSON.stringify(chapterView('arrival')),
  'first non-null chapter emits chapter_view',
);
assert(
  chapterTransitionEvent('arrival', 'arrival') === null,
  'same chapter again emits nothing — no duplicate chapter_view (dedupe)',
);
assert(
  JSON.stringify(chapterTransitionEvent('discipline', 'arrival')) ===
    JSON.stringify(chapterView('discipline')),
  'a real chapter change emits chapter_view for the new chapter',
);

// =============================================================================
// 7. REAL-STORE INTEGRATION — predicates read the ACTUAL locked store shapes.
// =============================================================================
console.log('\nPredicates against the REAL locked stores (shape integration):');
try {
  const { useConversionStore } = require('@/stores/conversion-store');
  useConversionStore.getState().closeConversion();
  const prev0 = { ...useConversionStore.getState() };
  useConversionStore.getState().openConversion('apply');
  const state1 = { ...useConversionStore.getState() };
  assert(
    JSON.stringify(conversionTransitionEvent(state1, prev0)) ===
      JSON.stringify(conversionOpen('apply')),
    'driving the REAL conversion store open → predicate emits conversion_open apply',
  );
  useConversionStore.getState().closeConversion();
  const state2 = { ...useConversionStore.getState() };
  assert(
    JSON.stringify(conversionTransitionEvent(state2, state1)) ===
      JSON.stringify(conversionClose('apply')),
    'driving the REAL conversion store closed → predicate emits conversion_close apply',
  );
} catch (err) {
  assert(false, 'conversion store integration threw: ' + (err && err.message));
}
try {
  const { usePersonalizationStore } = require('@/stores/personalization-store');
  const gprev = { ...usePersonalizationStore.getState() };
  usePersonalizationStore.getState().setGoal('recomp');
  const gstate = { ...usePersonalizationStore.getState() };
  assert(
    JSON.stringify(goalTransitionEvent(gstate, gprev)) === JSON.stringify(goalSelect('recomp')),
    'driving the REAL personalization store setGoal → predicate emits goal_select recomp',
  );
} catch (err) {
  assert(false, 'personalization store integration threw: ' + (err && err.message));
}

// =============================================================================
// 8. NO PER-FRAME ANALYTICS — bridge reads scroll via a SELECTOR, never per-frame.
// =============================================================================
console.log('\nNo per-frame analytics (scroll observed by selector, not a frame subscribe):');
assert(
  /useScrollStore\(\(s\)\s*=>\s*s\.activeChapter\)/.test(BRIDGE_SRC),
  'bridge reads scroll via the discrete activeChapter SELECTOR',
);
assert(
  !/useScrollStore\.subscribe/.test(BRIDGE_SRC),
  'bridge NEVER uses a raw useScrollStore.subscribe (which would fire per frame)',
);
assert(
  !/(requestAnimationFrame|useFrame|setProgress|targetProgress|velocity|chapterLocalProgress|s\.progress)/.test(
    BRIDGE_SRC,
  ),
  'bridge observes NO per-frame field (no progress/velocity/rAF/frame loop)',
);
assert(
  !/(scroll_progress|mousemove|pointermove|deviceorientation|per_frame|tick)/.test(EVENTS_SRC),
  'the event vocabulary has no per-frame / pointer / gyro event',
);

// =============================================================================
// 9. PROVIDER SEAM — no provider/creds invented; no third-party / cookie / net / storage.
// =============================================================================
console.log('\nProvider seam (isolated, swappable, no real integration wired):');
assert(
  !/(document\.cookie|localStorage|sessionStorage)/.test(SEAM_SRC),
  'the seam sets NO cookie and uses NO localStorage/sessionStorage',
);
assert(
  !/(fetch\(|XMLHttpRequest|sendBeacon|new Image\()/.test(SEAM_SRC),
  'the seam makes NO network request (no fetch/XHR/beacon/pixel)',
);
assert(
  !/(gtag\(|ga\(|<script|googletagmanager|window\.dataLayer)/.test(SEAM_SRC),
  'the seam loads NO third-party analytics script',
);
assert(
  /featureFlags\.analytics/.test(SEAM_SRC) && /consent/i.test(SEAM_SRC),
  'the seam gates on BOTH featureFlags.analytics (M0 provider seam) and consent',
);
assert(
  /try\s*\{[\s\S]*\}\s*catch/.test(SEAM_SRC),
  'the sink is wrapped in try/catch — analytics can never throw into the experience',
);

// =============================================================================
// 10. OBSERVE-ONLY BRIDGE — existing signals only; no PII/forms; mounted in runtime.
// =============================================================================
console.log('\nBridge observes existing signals only; touches no PII; is mounted:');
assert(
  /atlas:begin/.test(BRIDGE_SRC) && /atlas:lead/.test(BRIDGE_SRC),
  'bridge observes the EXISTING CTA window events (atlas:begin / atlas:lead)',
);
assert(
  /useConversionStore\.subscribe/.test(BRIDGE_SRC) &&
    /usePersonalizationStore\.subscribe/.test(BRIDGE_SRC),
  'bridge observes the EXISTING conversion + personalization stores',
);
assert(
  /removeEventListener\('atlas:begin'/.test(BRIDGE_SRC) &&
    /removeEventListener\('atlas:lead'/.test(BRIDGE_SRC) &&
    /unsubscribeConversion\(\)/.test(BRIDGE_SRC) &&
    /unsubscribeGoal\(\)/.test(BRIDGE_SRC),
  'bridge tears down every listener/subscription on unmount (no leak, no StrictMode dup)',
);
assert(
  !/(submit-application|submit-lead|validate-|ApplicationValues|conversion-apply-form|conversion-lead-form|\.email|\.values)/.test(
    BRIDGE_SRC,
  ),
  'bridge references NO form, submit seam, email, or field value (observes no PII)',
);
assert(
  !/(conversionOpen|conversionClose|goalSelect|chapterView)/.test(BRIDGE_SRC),
  'bridge builds funnel/goal/chapter events ONLY via the pure predicates (no double-source with CTA path)',
);
assert(
  /import\s*\{\s*AnalyticsBridge\s*\}\s*from\s*'@\/analytics\/analytics-bridge'/.test(
    DOMCTRL_SRC,
  ) && /<AnalyticsBridge\s*\/>/.test(DOMCTRL_SRC),
  'AnalyticsBridge is mounted in the non-visual runtime (DomControllers)',
);

console.log(
  '\n' +
    (failures === 0
      ? 'ALL M4 ANALYTICS SMOKE ASSERTIONS PASSED ✅'
      : failures + ' ASSERTION(S) FAILED ❌'),
);
process.exit(failures === 0 ? 0 : 1);
