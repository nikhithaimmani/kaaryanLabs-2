import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const VALID_ROLES = new Set([
  'super_admin',
  'security_admin',
  'security_guard',
  'faculty_approver',
  'management',
]);

interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantRequestBody {
  query?: unknown;
  role?: unknown;
  department?: unknown;
  history?: unknown;
  erpContext?: unknown;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeContextForRole(rawContext: unknown, role: string, department: string): Record<string, unknown> {
  if (!rawContext || typeof rawContext !== 'object') {
    return {};
  }
  const ctx = rawContext as Record<string, unknown>;

  // Redact sensitive personal contact fields for management or faculty_approver roles
  const stripContactPII = (items: unknown, fields: string[]) => {
    if (!Array.isArray(items)) return [];
    return items.slice(0, 60).map((item) => {
      if (!item || typeof item !== 'object') return item;
      const copy = { ...(item as Record<string, unknown>) };
      for (const f of fields) {
        if (f in copy) delete copy[f];
      }
      return copy;
    });
  };

  if (role === 'faculty_approver') {
    const filterDept = (items: unknown) => {
      if (!Array.isArray(items)) return [];
      return items.filter(
        (it) => it && typeof it === 'object' && (it as Record<string, unknown>).department === department
      );
    };
    return {
      roleScope: `Department-scoped (${department || 'Unassigned'})`,
      summary: ctx.summary ?? {},
      visitors: stripContactPII(filterDept(ctx.visitors), ['mobile', 'email', 'address', 'idProofLast4']),
      studentGatePasses: filterDept(ctx.studentGatePasses),
      gates: ctx.gates ?? [],
      emergencyAlerts: ctx.emergencyAlerts ?? [],
    };
  }

  if (role === 'management') {
    return {
      roleScope: 'Executive Analytics & Aggregated Telemetry (Contact PII redacted)',
      summary: ctx.summary ?? {},
      visitors: stripContactPII(ctx.visitors, ['mobile', 'email', 'address', 'idProofLast4']),
      studentGatePasses: ctx.studentGatePasses ?? [],
      vehicles: stripContactPII(ctx.vehicles, ['driverPhone']),
      vendors: stripContactPII(ctx.vendors, ['contactPhone']),
      materials: ctx.materials ?? [],
      guards: stripContactPII(ctx.guards, ['phone']),
      gates: ctx.gates ?? [],
      incidents: ctx.incidents ?? [],
      emergencyAlerts: ctx.emergencyAlerts ?? [],
    };
  }

  return {
    roleScope: role,
    summary: ctx.summary ?? {},
    visitors: Array.isArray(ctx.visitors) ? ctx.visitors.slice(0, 80) : [],
    studentGatePasses: Array.isArray(ctx.studentGatePasses) ? ctx.studentGatePasses.slice(0, 80) : [],
    staffMovements: Array.isArray(ctx.staffMovements) ? ctx.staffMovements.slice(0, 60) : [],
    vehicles: Array.isArray(ctx.vehicles) ? ctx.vehicles.slice(0, 60) : [],
    vendors: Array.isArray(ctx.vendors) ? ctx.vendors.slice(0, 50) : [],
    materials: Array.isArray(ctx.materials) ? ctx.materials.slice(0, 50) : [],
    guards: Array.isArray(ctx.guards) ? ctx.guards.slice(0, 40) : [],
    gates: Array.isArray(ctx.gates) ? ctx.gates.slice(0, 20) : [],
    incidents: Array.isArray(ctx.incidents) ? ctx.incidents.slice(0, 50) : [],
    emergencyAlerts: Array.isArray(ctx.emergencyAlerts) ? ctx.emergencyAlerts.slice(0, 20) : [],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'university-erp-gate-security' });
  });

  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    try {
      const body = req.body as AssistantRequestBody;
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      const role = typeof body.role === 'string' && VALID_ROLES.has(body.role) ? body.role : 'management';
      const department = typeof body.department === 'string' ? body.department.slice(0, 100) : '';

      if (!query || query.length > 1000) {
        res.status(400).json({ error: 'Please enter a valid security query (1 to 1000 characters).' });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const historyTurns: AssistantHistoryTurn[] = rawHistory
        .filter(
          (t): t is AssistantHistoryTurn =>
            Boolean(t) &&
            typeof t === 'object' &&
            ((t as AssistantHistoryTurn).role === 'user' || (t as AssistantHistoryTurn).role === 'assistant') &&
            typeof (t as AssistantHistoryTurn).text === 'string'
        )
        .slice(-6)
        .map((t) => ({ role: t.role, text: t.text.slice(0, 800) }));

      const scopedContext = sanitizeContextForRole(body.erpContext, role, department);
      const ai = createGeminiClient();

      const systemInstruction = [
        'You are the University ERP Main Gate Security Assistant.',
        'Strict Grounding Policy:',
        '1. Answer ONLY using the verified ERP and gate security records supplied in the JSON snapshot.',
        '2. NEVER invent, guess, or fabricate visitor names, pass IDs, approvals, vehicle registration numbers, guard assignments, or incident counts.',
        '3. Clearly note when records are tagged as sample_demo / sample_erp vs live_erp / connected_erp if relevant to accuracy.',
        '4. If a user requests restricted PII not available to their role scope, state that access is restricted by role permissions.',
        '5. Be concise, factual, and use structured bullet points or compact tables when listing multiple records.',
      ].join('\n');

      const promptContents = [
        {
          role: 'user' as const,
          parts: [
            {
              text: `Current Connected ERP & Gate Security Snapshot (JSON):\n${JSON.stringify(scopedContext)}\n\nConversation Context:\n${historyTurns.map((h) => `${h.role.toUpperCase()}: ${h.text}`).join('\n')}\n\nUser Question: ${query}`,
            },
          ],
        },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptContents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The AI assistant returned an empty response. Please try again.' });
        return;
      }

      res.json({
        answer,
        model: 'gemini-4-hydrogen',
        roleScope: scopedContext.roleScope,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected server error querying AI assistant.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`University ERP Main Gate Security server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
