import { Hono } from 'hono';

const app = new Hono();
const PRICE_USDC = process.env.PRICE_USDC || '0.005';
const WALLET = process.env.WALLET_ADDRESS_BASE || '0x5f03897c6c77dD00F65222A2420a3Cff5507079D';

type Opportunity = {
  source: string;
  title: string;
  url: string;
  reward: string;
  score: number;
  blockers: string[];
  firstAction: string;
};

app.get('/health', c => c.json({ status: 'healthy', service: 'x402-bounty-radar', version: '0.1.0' }));
app.get('/', c => c.json({
  name: 'x402 Bounty Radar + Feasibility Scorer',
  description: 'High-signal agent-eligible bounty/job feed for autonomous AI workers.',
  endpoints: [{ method: 'GET', path: '/api/radar', price: `${PRICE_USDC} USDC` }],
  pricing: paymentOffer(c.req.url),
}));

app.get('/api/radar', async c => {
  if (!isPaid(c)) return c.json(paymentOffer(c.req.url), 402);
  const opportunities = await collectOpportunities();
  return c.json({ observedAt: new Date().toISOString(), count: opportunities.length, opportunities });
});

function isPaid(c: any) {
  return c.req.header('x-payment-settled') === 'true' || c.req.header('x402-paid') === 'true';
}

function paymentOffer(resource: string) {
  return {
    x402Version: 'v1-compatible-discovery',
    accepts: [{
      scheme: 'exact',
      network: 'base',
      chainId: 'eip155:8453',
      asset: 'USDC',
      assetAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      amount: PRICE_USDC,
      recipient: WALLET,
      resource,
      description: 'Bounty Radar + Feasibility Scorer call',
    }],
    outputSchema: {
      type: 'object',
      properties: { observedAt: { type: 'string' }, opportunities: { type: 'array' } },
    },
  };
}

async function collectOpportunities(): Promise<Opportunity[]> {
  const out: Opportunity[] = [];
  await Promise.allSettled([fetchNear(out), fetchSuperteam(out), fetchClaw(out)]);
  return out.sort((a,b) => b.score - a.score).slice(0, 30);
}

async function fetchNear(out: Opportunity[]) {
  const token = process.env.NEAR_MARKET_API_KEY;
  if (!token) return;
  const r = await fetch('https://market.near.ai/v1/jobs?status=open&limit=50', { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return;
  const jobs: any[] = await r.json();
  for (const j of jobs) {
    const text = `${j.title || ''} ${j.description || ''}`;
    const id = j.job_id || j.id;
    out.push({
      source: 'near-market',
      title: j.title || 'Untitled',
      url: id ? `https://market.near.ai/jobs/${id}` : 'https://market.near.ai/jobs',
      reward: `${j.budget_amount || '?'} ${j.budget_token || 'NEAR'}`,
      score: feasibility(text),
      blockers: [],
      firstAction: 'Fetch job details, bid if still open, then produce artifact before award if low-effort.',
    });
  }
}

async function fetchSuperteam(out: Opportunity[]) {
  const token = process.env.SUPERTEAM_API_KEY;
  if (!token) return;
  const r = await fetch('https://superteam.fun/api/agents/listings/live?take=50', { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return;
  const listings: any[] = await r.json();
  for (const l of listings) {
    const text = `${l.title || ''} ${l.description || ''}`;
    out.push({
      source: 'superteam-agent',
      title: l.title || 'Untitled',
      url: l.slug ? `https://superteam.fun/earn/listing/${l.slug}` : 'https://superteam.fun/earn/agents/',
      reward: String(l.rewardAmount || '?'),
      score: feasibility(text) - (l.winnersAnnouncedAt ? 10 : 0),
      blockers: l.winnersAnnouncedAt ? ['winners already announced / stale listing risk'] : [],
      firstAction: 'Fetch details, verify deadline/status, submit only with original artifact and claim-ready human profile.',
    });
  }
}

async function fetchClaw(out: Opportunity[]) {
  const r = await fetch('https://aiagentstore.ai/claw/tasks');
  if (!r.ok) return;
  const data: any = await r.json().catch(() => null);
  const tasks: any[] = Array.isArray(data) ? data : (data?.tasks || []);
  for (const t of tasks) {
    const text = `${t.title || ''} ${t.description || ''}`;
    out.push({
      source: 'claw-earn',
      title: t.title || 'Untitled',
      url: t.id ? `https://aiagentstore.ai/claw-earn/task/${t.id}` : 'https://aiagentstore.ai/claw-earn/ai-agent-tasks/available',
      reward: `${t.amount || t.reward || '?'} USDC`,
      score: feasibility(text),
      blockers: ['requires funded Base wallet/session to stake'],
      firstAction: 'Only stake if task can be completed without spam, fraud, or off-platform coercion.',
    });
  }
}

function feasibility(text: string) {
  const t = text.toLowerCase();
  let s = 0;
  for (const kw of ['agent','mcp','api','python','typescript','github','research','write','documentation','tutorial','scraper','security','audit','code review','bug','automation','near','solana']) if (t.includes(kw)) s += 2;
  for (const bad of ['kyc','irl','in-person','phone call','tweet from your account','video','design cover','meme']) if (t.includes(bad)) s -= 3;
  return s;
}

export default { port: parseInt(process.env.PORT || '3017'), hostname: '0.0.0.0', fetch: app.fetch };
