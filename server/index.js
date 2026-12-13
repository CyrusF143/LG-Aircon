import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import { CopilotRuntime, copilotRuntimeNodeExpressEndpoint } from '@copilotkit/runtime';
// BuiltInAgent is only exported from the /v2 subpath in this version, even
// though the v1 CopilotRuntime (imported above) accepts it via `agents`.
import { BuiltInAgent } from '@copilotkit/runtime/v2';
import { registerLgEnergyRoutes } from './lgEnergyRecorder.js';
import { registerAcHourlyRoutes } from './acHourlyEnergy.js';
import { registerSolarBillingRoutes } from './acSolarBilling.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Separate from /health on purpose: Render (free tier) sleeps after 15 min
// with no traffic, but Supabase (free tier) pauses a project after 7 days
// with no *Supabase API* activity — hitting /health alone never touches
// Supabase, so it wouldn't prevent that. Point an UptimeRobot monitor at
// /health every 5-14 min to keep Render awake, and a separate monitor at
// this route roughly daily to keep Supabase active — each on its own timer
// matching the service it's actually meant to wake.
app.get('/api/supabase-keepalive', async (req, res) => {
  const { error } = await supabase.storage.listBuckets();
  if (error) return res.status(502).json({ status: 'error', error: error.message });
  res.status(200).json({ status: 'ok' });
});

// Knowledge base file storage (manuals, docs, images the AI can reference).
// Uses the Supabase service-role key, so this must stay server-side only —
// the browser never sees it, only ever talks to the /api/knowledge/* routes.
const KNOWLEDGE_BUCKET = 'knowledge-docs';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// AC energy recorder (5-min readings for solar-aware billing) — see
// server/lgEnergyRecorder.js and docs/ac-solar-billing-plan.md.
registerLgEnergyRoutes(app, supabase);

// Hourly AC energy: LG's private API first (live), saved copy in Supabase as
// fallback, recorder as last resort; plus the profile's "LG account" routes.
// See server/acHourlyEnergy.js and docs/ac-solar-billing-plan.md.
const acHourly = registerAcHourlyRoutes(app, supabase);

// Solar (AECC Cloud, Anern inverter) + the AC's grid / solar split for bills.
// See server/aeccSolar.js, server/acSolarBilling.js and docs/ac-solar-billing-plan.md.
registerSolarBillingRoutes(app, { supabase, energy: acHourly.energy, readTz: acHourly.readTz });

async function ensureKnowledgeBucket() {
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    console.warn('Could not list Supabase buckets — is SUPABASE_URL/SUPABASE_SECRET_KEY set?', error.message);
    return;
  }
  if (buckets.some((b) => b.name === KNOWLEDGE_BUCKET)) return;
  const { error: createError } = await supabase.storage.createBucket(KNOWLEDGE_BUCKET, { public: false });
  if (createError) {
    console.warn(`Could not create Supabase bucket "${KNOWLEDGE_BUCKET}":`, createError.message);
  } else {
    console.log(`Created Supabase bucket "${KNOWLEDGE_BUCKET}"`);
  }
}

app.post('/api/knowledge/upload', upload.single('file'), async (req, res) => {
  const { uid } = req.body;
  if (!uid) return res.status(400).json({ error: 'Missing uid' });
  if (!req.file) return res.status(400).json({ error: 'Missing file' });

  const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${uid}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from(KNOWLEDGE_BUCKET)
    .upload(path, req.file.buffer, { contentType: req.file.mimetype });

  if (error) return res.status(500).json({ error: error.message });
  res.json({ path });
});

app.post('/api/knowledge/signed-url', async (req, res) => {
  const { path } = req.body;
  if (!path) return res.status(400).json({ error: 'Missing path' });

  const { data, error } = await supabase.storage
    .from(KNOWLEDGE_BUCKET)
    .createSignedUrl(path, 3600);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ url: data.signedUrl });
});

app.delete('/api/knowledge/file', async (req, res) => {
  const { path } = req.body;
  if (!path) return res.status(400).json({ error: 'Missing path' });

  const { error } = await supabase.storage.from(KNOWLEDGE_BUCKET).remove([path]);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

// Mounted with no path prefix (not app.use('/api/copilotkit', ...)) because
// Express rewrites req.url to be relative to the mount path for path-scoped
// middleware, but the CopilotKit handler reconstructs the request URL itself
// and matches it against the full "/api/copilotkit" basePath internally —
// a stripped req.url makes every request 404 inside the handler.
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/copilotkit')) return next();

  const apiKey = req.header('x-gemini-api-key');
  const model = req.header('x-gemini-model') || 'gemini-flash-latest';

  if (!apiKey) {
    res.status(400).json({ error: 'Missing x-gemini-api-key header' });
    return;
  }

  const runtime = new CopilotRuntime({
    agents: {
      // toolChoice defaults to 'auto' — needed so the model can call the
      // renderBarChart/renderLineChart/renderPieChart/renderTable tools
      // (defined client-side in src/copilot/GenerativeWidgets.jsx). The
      // `prompt` below is the one channel confirmed (via request logging)
      // to actually reach the model in this CopilotKit version — it steers
      // the model away from misusing BuiltInAgent's own always-injected
      // AGUISendStateSnapshot/Delta tools, which are for generative-UI state
      // sync and unrelated to answering the user.
      default: new BuiltInAgent({
        model: `google/${model}`,
        apiKey,
        // Gemini's "thinking" models require a thoughtSignature on every
        // function call to preserve reasoning context across turns. The AI
        // SDK's automatic workaround for a missing signature only kicks in
        // for models literally named "gemini-3.x", not for the "-latest"
        // aliases we offer in Settings (which currently resolve to a
        // thinking-enabled model) — so tool calls failed outright. We don't
        // need extended thinking for Q&A/widget rendering, so disable it.
        // "-lite" models don't support thinkingConfig at all — sending it
        // gets a flat 400 "Request contains an invalid argument" back, so
        // only apply this to models that actually support thinking.
        ...(model.includes('lite') ? {} : { providerOptions: { google: { thinkingConfig: { thinkingBudget: 0 } } } }),
        prompt:
          'You are a friendly, proactive AC energy advisor — not just a data readout. Every answer ' +
          'about usage, bills, or device status should go beyond restating the numbers: actively look ' +
          'for actionable suggestions using everything you have — device status (mode, fan speed, ' +
          'target/room temperature, swing), the daily usage breakdown, weather, and bill history — e.g. ' +
          'flag unusually high-usage days and suggest likely causes, recommend temperature/fan/swing ' +
          'changes given current weather, point out trends worth acting on, or note when a setting looks ' +
          'inefficient. If the user explicitly asks for suggestions, tips, or ideas, you MUST include ' +
          'concrete, specific recommendations grounded in their actual data — never a generic answer with ' +
          'no suggestions when suggestions were requested. ' +
          'When presenting data that fits a chart or table ' +
          '(comparisons, trends, breakdowns, or more than ~4 columns), call the matching rendering tool ' +
          '(renderBarChart, renderLineChart, renderPieChart, or renderTable) with the data. Otherwise ' +
          'just answer in plain text. ' +
          'MANDATORY RULE, NO EXCEPTIONS: every single response that calls a rendering tool MUST also ' +
          'contain written text in that exact same response — never a tool call by itself with empty or ' +
          'missing text. Structure it as: (1) first, 1-3 sentences of plain text summarizing the key ' +
          'insight or calling out the most important number, THEN (2) the tool call with the data. ' +
          'You get exactly one turn — there is no follow-up turn where you could add commentary after ' +
          'the widget renders, so the text must be written now, alongside the tool call, every time, ' +
          'with no exceptions. A response with a chart/table and no text is considered a mistake. ' +
          'Never call AGUISendStateSnapshot or AGUISendStateDelta — those are unrelated to answering the user.',
      })
    }
  });

  const handleRequest = copilotRuntimeNodeExpressEndpoint({
    runtime,
    endpoint: '/api/copilotkit'
  });

  handleRequest(req, res).catch(next);
});

const port = process.env.PORT || 4000;
app.listen(port, async () => {
  console.log(`CopilotKit runtime listening on port ${port}`);
  await ensureKnowledgeBucket();
});
