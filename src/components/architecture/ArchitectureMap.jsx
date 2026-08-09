import { useState, useMemo } from 'react';
import { Tag } from './primitives';
import {
    IconMonitor, IconAgent, IconMcp, IconFileText, IconChip, IconDatabase,
    IconGitBranch, IconUser, IconSkills,
    IconRag, IconMemory, IconShield, IconPlugLink,
} from './icons';

// ── Isometric box geometry ──────────────────────────────────────────────
// A box is drawn as three flat polygons (top / left / right faces) around a
// center point — no CSS 3D transforms, so text placed separately on top
// stays perfectly horizontal and legible. Shading is a black overlay at
// increasing opacity per face (works unmodified in both light and dark
// theme, since it darkens whatever the real surface color already is).
function isoFaces(cx, cy, halfW, halfH, depth) {
    const top = [
        [cx, cy - halfH],
        [cx + halfW, cy],
        [cx, cy + halfH],
        [cx - halfW, cy],
    ];
    const left = [
        [cx - halfW, cy],
        [cx, cy + halfH],
        [cx, cy + halfH + depth],
        [cx - halfW, cy + depth],
    ];
    const right = [
        [cx, cy + halfH],
        [cx + halfW, cy],
        [cx + halfW, cy + depth],
        [cx, cy + halfH + depth],
    ];
    const toPts = (pts) => pts.map((p) => p.join(',')).join(' ');
    return { top: toPts(top), left: toPts(left), right: toPts(right) };
}

function IsoBox({ x, y, w = 85, h = 42, depth = 36, active, dim, onClick, label }) {
    const { top, left, right } = isoFaces(x, y, w, h, depth);
    return (
        <g
            onClick={onClick}
            style={{ cursor: 'pointer', opacity: dim ? 0.4 : 1, transition: 'opacity .25s' }}
            role="button"
            aria-label={label}
        >
            <polygon points={top} fill="var(--arch-bg-raised-2)" />
            <polygon points={top} fill="#000" opacity={active ? 0 : 0.02} />
            <polygon points={left} fill="var(--arch-bg-raised-2)" />
            <polygon points={left} fill="#000" opacity={0.14} />
            <polygon points={right} fill="var(--arch-bg-raised-2)" />
            <polygon points={right} fill="#000" opacity={0.3} />
            <polygon
                points={top}
                fill="none"
                stroke={active ? 'var(--arch-accent)' : 'var(--arch-line-strong)'}
                strokeWidth={active ? 1.6 : 1}
                style={{ transition: 'stroke .2s' }}
            />
            <polygon points={left} fill="none" stroke="var(--arch-line)" strokeWidth="1" />
            <polygon points={right} fill="none" stroke="var(--arch-line)" strokeWidth="1" />
        </g>
    );
}

// ── Node registry: position, icon, and short/long content ──────────────
const NODES = {
    frontend: {
        title: 'Frontend', sub: 'Vercel · agentx.ankitrajai.in', icon: IconMonitor,
        x: 600, y: 150, w: 95, h: 46, depth: 30,
        blurb: 'The React app you\'re looking at right now. Ships on its own — no build step to babysit.',
        facts: [
            'Auto-deploys straight from GitHub on every push to main.',
            'Talks to the backend over HTTPS + Server-Sent Events for streaming chat.',
            'No server-side rendering — a static bundle served from Vercel\'s edge network.',
        ],
        tags: ['Vercel', 'auto-deploy on push', 'React + Vite'],
    },
    backend: {
        title: 'Backend & Agent', sub: 'AWS EC2 · 54.197.111.73', icon: IconAgent,
        x: 600, y: 320, w: 128, h: 58, depth: 46,
        emphasis: true,
        blurb: 'FastAPI plus a single ReAct LangGraph agent — the actual "brain." Everything else on this map exists to serve it.',
        tabs: true,
    },
    cicd: {
        title: 'CI/CD', sub: 'GitHub Actions', icon: IconGitBranch,
        x: 260, y: 230, w: 78, h: 38, depth: 28,
        blurb: 'Tests gate every deploy. A push that fails pytest never reaches the server.',
        facts: [
            'Backend tests (full pytest suite) run on every push or PR to main.',
            'Deploy only triggers after tests pass — rsyncs to a fresh versioned directory, docker builds, swaps the running container.',
            'Old container is kept, renamed, not deleted — instant rollback.',
            'A health check after swap automatically rolls back to the previous container on failure.',
        ],
        tags: ['tests gate deploy', 'auto-rollback', 'versioned, not just "latest"'],
    },
    omniroute: {
        title: 'OmniRoute', sub: 'AWS EC2 · 52.207.56.41', icon: IconMcp,
        x: 350, y: 490, w: 82, h: 40, depth: 34,
        blurb: 'A gateway I built that sits between the backend and Google Gemini, so the app talks to one stable API instead of the model provider directly.',
        facts: [
            'A Node service, always-on via systemd, auto-restarts if it crashes.',
            'Gated by a shared API key — nothing reaches it without one.',
            'One indirection point means swapping or load-balancing model providers later doesn\'t touch backend code.',
        ],
        tags: ['LLM gateway', 'systemd, auto-restart', 'API-key gated'],
    },
    parser: {
        title: 'PDF Parser', sub: 'same host · 52.207.56.41', icon: IconFileText,
        x: 600, y: 520, w: 82, h: 40, depth: 34,
        blurb: 'A standalone microservice that extracts text, tables, and figures from uploaded documents for retrieval, instead of relying only on a third-party parsing API.',
        facts: [
            'Runs as its own Docker container, independently deployable from the backend.',
            'Detects layout (tables, figures, columns) before extracting text, not just raw text dumps.',
            'Has its own self-contained admin dashboard for inspecting past parse runs.',
        ],
        tags: ['Docker container', 'layout-aware', 'own admin dashboard'],
    },
    sandbox: {
        title: 'Sandbox', sub: 'same host · gVisor', icon: IconChip,
        x: 850, y: 490, w: 82, h: 40, depth: 34,
        blurb: 'Where the agent\'s code actually executes — a separate, network-isolated host, inside a gVisor container per run. Not a subprocess in the app.',
        facts: [
            'gVisor intercepts syscalls in userspace — kernel-level isolation, not just a dropped-capabilities subprocess.',
            'Never exposed to the public internet — only reachable from the backend box.',
            'Fail-closed by design: if unreachable, the tool call errors out instead of silently running locally.',
        ],
        tags: ['gVisor container per run', 'fail-closed', 'not internet-reachable'],
    },
    data: {
        title: 'Data Layer', sub: 'managed, not self-hosted', icon: IconDatabase,
        x: 600, y: 660, w: 105, h: 44, depth: 32,
        blurb: 'Everything that needs to persist lives in managed services. Nothing stateful runs on the app box itself, so the app container can be rebuilt from scratch at any time.',
        facts: [
            'MongoDB Atlas — users, conversations, messages, credit ledger.',
            'Qdrant — vector store for document retrieval (RAG).',
            'Redis — history cache, rate limiting, job state, credit-spend cache. The app degrades gracefully if it\'s unreachable.',
            'Cloudinary — generated images and uploaded attachments.',
        ],
        tags: ['MongoDB Atlas', 'Qdrant', 'Redis (optional)', 'Cloudinary'],
    },
};

const CONNECTIONS = [
    ['frontend', 'backend', 'HTTPS + SSE'],
    ['cicd', 'backend', 'deploys'],
    ['backend', 'omniroute', 'LLM calls'],
    ['backend', 'parser', 'parse requests'],
    ['backend', 'sandbox', 'code execution'],
    ['backend', 'data', 'reads / writes'],
];

// ── The backend node's internal architecture, shown as tabs ────────────
const BACKEND_TABS = [
    {
        id: 'loop', label: 'Agent loop', icon: IconAgent,
        body: 'A single two-node ReAct graph, not a supervisor routing between subgraphs. agent_node assembles one flat tool list and calls the model; agent_tool_node runs every requested tool in parallel and loops back. Replaced an earlier design that routed between 7 specialized subgraphs via an intent classifier — simpler to reason about, no single point of misrouting.',
        tags: ['2-node LangGraph', 'no supervisor', 'Redis-backed checkpointing'],
    },
    {
        id: 'tools', label: 'Tools & skills', icon: IconSkills,
        body: 'Always-on sandbox tools (run Python, run shell, edit files, read files natively) plus a skills system: markdown manuals the agent discovers by name and description first, then loads in full only when a task actually needs one — so the system prompt stays small instead of every skill\'s instructions being inlined on every turn.',
        tags: ['sandbox_* tools', 'skills loaded on demand', 'two-level disclosure'],
    },
    {
        id: 'rag', label: 'RAG', icon: IconRag,
        body: 'Vector search (Qdrant) and web search (Tavily) run in parallel, not sequentially — one source failing doesn\'t sink retrieval. Followed by relevance grading and a groundedness check before the answer is trusted. Uploads are async: an upload returns a job ID instantly while parsing/chunking/embedding happens in the background.',
        tags: ['parallel retrieval', 'groundedness check', 'async ingestion'],
    },
    {
        id: 'mcp', label: 'MCP', icon: IconMcp,
        body: 'External tool servers connect over stdio, SSE, or Streamable HTTP, with OAuth 2.1 or API-key auth. Tool discovery is cached 5 minutes per server so the agent doesn\'t pay a network round trip every turn. Google Drive access deliberately uses the narrow, non-sensitive scope, not full account access, to stay outside Google\'s paid security-assessment tier.',
        tags: ['5-min tool cache', 'OAuth 2.1 + PKCE', 'narrow Drive scope'],
    },
    {
        id: 'memory', label: 'Memory & context', icon: IconMemory,
        body: 'Two systems: a memory bank that extracts durable facts about the user in the background after each turn, and cross-turn summarization that folds messages aging out of the raw 30-message window into a running, word-capped summary instead of just dropping them. Compaction, not hard truncation.',
        tags: ['background extraction', 'batched summarization', 'compaction over truncation'],
    },
    {
        id: 'guardrails', label: 'Guardrails & cost', icon: IconShield,
        body: 'One centralized pre-tool hook checks every sandbox call for path escapes and destructive shell patterns, instead of each tool re-implementing its own check. A free-tier credit cap ($5 default) tracks real per-turn cost from actual token counts, with a $1 grace buffer so an in-flight turn finishes instead of cutting off mid-answer.',
        tags: ['centralized hook', 'real token-based cost', 'grace buffer, not hard cutoff'],
    },
    {
        id: 'lifecycle', label: 'Turn lifecycle', icon: IconPlugLink,
        body: 'A chat turn runs as a detached background task, not tied to the HTTP request that started it. Closing the tab or a network drop doesn\'t stop generation — a later request can resume and replay everything already produced. Explicitly single-process: if the server itself crashes, the turn is lost, a tradeoff accepted for the current scale.',
        tags: ['detached asyncio.Task', 'survives disconnects', 'single-process by design'],
    },
];

function DetailPanel({ node, onClose }) {
    const [tab, setTab] = useState(BACKEND_TABS[0].id);
    if (!node) return null;
    const Icon = node.icon;
    const activeTab = node.tabs ? BACKEND_TABS.find((t) => t.id === tab) : null;

    return (
        <div className="arch-map-panel">
            <div className="flex items-start justify-between gap-3 p-5 pb-4" style={{ borderBottom: '1px solid var(--arch-line)' }}>
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg grid place-items-center flex-shrink-0" style={{ background: 'var(--arch-accent-wash)', border: '1px solid var(--arch-accent-line)', color: 'var(--arch-accent)' }}>
                        <Icon width={18} height={18} />
                    </div>
                    <div className="min-w-0">
                        <div className="text-[15.5px] font-semibold truncate" style={{ color: 'var(--arch-text)' }}>{node.title}</div>
                        <div className="arch-mono text-[10.5px] truncate" style={{ color: 'var(--arch-text-faint)' }}>{node.sub}</div>
                    </div>
                </div>
                <button onClick={onClose} aria-label="Close" className="arch-lift flex-shrink-0 w-7 h-7 rounded-md grid place-items-center" style={{ border: '1px solid var(--arch-line-strong)', color: 'var(--arch-text-dim)' }}>
                    ✕
                </button>
            </div>

            <div className="p-5 overflow-y-auto" style={{ maxHeight: 'calc(100% - 76px)' }}>
                <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--arch-text-dim)' }}>{node.blurb}</p>

                {node.tabs && (
                    <>
                        <div className="flex flex-wrap gap-1.5 mt-5">
                            {BACKEND_TABS.map((t) => {
                                const TIcon = t.icon;
                                const isActive = t.id === tab;
                                return (
                                    <button
                                        key={t.id}
                                        onClick={() => setTab(t.id)}
                                        className="arch-lift flex items-center gap-1.5 text-[11.5px] px-2.5 py-1.5 rounded-md"
                                        style={{
                                            border: `1px solid ${isActive ? 'var(--arch-accent-line)' : 'var(--arch-line)'}`,
                                            background: isActive ? 'var(--arch-accent-wash)' : 'var(--arch-bg-inset)',
                                            color: isActive ? 'var(--arch-accent-bright)' : 'var(--arch-text-dim)',
                                        }}
                                    >
                                        <TIcon width={13} height={13} />
                                        {t.label}
                                    </button>
                                );
                            })}
                        </div>
                        {activeTab && (
                            <div className="mt-4">
                                <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--arch-text-dim)' }}>{activeTab.body}</p>
                                <div className="flex flex-wrap gap-1.5 mt-3">
                                    {activeTab.tags.map((t) => <Tag key={t}>{t}</Tag>)}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {node.facts && (
                    <ul className="mt-4 space-y-2.5">
                        {node.facts.map((f) => (
                            <li key={f} className="flex items-start gap-2.5 text-[13px]" style={{ color: 'var(--arch-text)' }}>
                                <span className="mt-[7px] w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--arch-accent)' }} />
                                <span>{f}</span>
                            </li>
                        ))}
                    </ul>
                )}

                {node.tags && (
                    <div className="flex flex-wrap gap-1.5 mt-5 pt-4" style={{ borderTop: '1px solid var(--arch-line)' }}>
                        {node.tags.map((t) => <Tag key={t} tone="accent">{t}</Tag>)}
                    </div>
                )}
            </div>
        </div>
    );
}

export function ArchitectureMap() {
    const [selected, setSelected] = useState(null);

    const linePaths = useMemo(() => {
        return CONNECTIONS.map(([fromId, toId, label]) => {
            const from = NODES[fromId];
            const to = NODES[toId];
            const x1 = from.x, y1 = from.y + from.h + from.depth / 2;
            const x2 = to.x, y2 = to.y - to.h;
            const midY = (y1 + y2) / 2;
            return { fromId, toId, label, d: `M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}`, mx: (x1 + x2) / 2, my: midY };
        });
    }, []);

    const isDim = (id) => selected && selected !== id;

    return (
        <div className="arch-map-wrap">
            <div className="arch-map-canvas-outer">
                <svg viewBox="0 0 1200 760" className="arch-map-canvas" role="img" aria-label="AgentX system map — click any box for detail">
                    <defs>
                        <marker id="mapArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                            <path d="M1,1 L6,4 L1,7" fill="none" stroke="var(--arch-line-strong)" strokeWidth="1.3" />
                        </marker>
                    </defs>

                    {/* shared platform base under the second EC2 host's three services */}
                    <rect x="255" y="555" width="640" height="18" rx="9" fill="var(--arch-bg-inset)" stroke="var(--arch-line)" />
                    <text x="575" y="600" textAnchor="middle" className="arch-mono" fontSize="10.5" fill="var(--arch-text-faint)">
                        one AWS EC2 host · 52.207.56.41 · three services, one nginx gate
                    </text>

                    {/* connections */}
                    {linePaths.map((c) => (
                        <g key={`${c.fromId}-${c.toId}`} opacity={selected && selected !== c.fromId && selected !== c.toId ? 0.25 : 1} style={{ transition: 'opacity .25s' }}>
                            <path d={c.d} fill="none" stroke="var(--arch-line-strong)" strokeWidth="1.2" markerEnd="url(#mapArrow)" />
                            <rect x={c.mx - 38} y={c.my - 9} width="76" height="16" rx="8" fill="var(--arch-bg)" opacity="0.85" />
                            <text x={c.mx} y={c.my + 3.5} textAnchor="middle" className="arch-mono" fontSize="9" fill="var(--arch-text-faint)">{c.label}</text>
                        </g>
                    ))}

                    {/* nodes */}
                    {Object.entries(NODES).map(([id, n]) => (
                        <IsoBox key={id} x={n.x} y={n.y} w={n.w} h={n.h} depth={n.depth}
                            active={selected === id} dim={isDim(id)}
                            onClick={() => setSelected(id)} label={n.title} />
                    ))}

                    {/* flat, always-horizontal labels — kept off the tilted faces on purpose */}
                    {Object.entries(NODES).map(([id, n]) => {
                        const Icon = n.icon;
                        const labelY = n.y + n.depth + n.h + 22;
                        return (
                            <g key={`label-${id}`} opacity={isDim(id) ? 0.4 : 1} style={{ transition: 'opacity .25s', pointerEvents: 'none' }}>
                                <foreignObject x={n.x - 60} y={n.y - 11} width="22" height="22">
                                    <div style={{ color: selected === id ? 'var(--arch-accent)' : 'var(--arch-text)' }}>
                                        <Icon width={18} height={18} />
                                    </div>
                                </foreignObject>
                                <text x={n.x} y={labelY} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--arch-text)">{n.title}</text>
                                <text x={n.x} y={labelY + 15} textAnchor="middle" className="arch-mono" fontSize="9.5" fill="var(--arch-text-faint)">{n.sub}</text>
                            </g>
                        );
                    })}
                </svg>
            </div>

            {selected && <div className="arch-map-scrim" onClick={() => setSelected(null)} />}
            <DetailPanel node={selected ? NODES[selected] : null} onClose={() => setSelected(null)} />

            {!selected && (
                <div className="arch-map-hint">
                    <IconUser width={14} height={14} />
                    Click any box to see what it does, why it's built that way, and what it costs to skip.
                </div>
            )}
        </div>
    );
}
