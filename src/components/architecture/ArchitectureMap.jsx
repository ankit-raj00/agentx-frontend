import { useState, useMemo, useEffect } from 'react';
import { Tag } from './primitives';
import {
    IconMonitor, IconAgent, IconMcp, IconFileText, IconChip, IconDatabase,
    IconGitBranch, IconUser, IconSkills, IconRag, IconMemory, IconShield,
    IconPlugLink, IconArrowRight,
} from './icons';

// ── Isometric box geometry ──────────────────────────────────────────────
// Three flat polygons (top / left / right) around a center point — no CSS
// 3D transforms, so text placed separately stays perfectly horizontal.
// Shading is a black overlay at increasing opacity per face, which darkens
// whatever the real surface color is without needing theme-specific values.
function isoFaces(cx, cy, halfW, halfH, depth) {
    const top = [[cx, cy - halfH], [cx + halfW, cy], [cx, cy + halfH], [cx - halfW, cy]];
    const left = [[cx - halfW, cy], [cx, cy + halfH], [cx, cy + halfH + depth], [cx - halfW, cy + depth]];
    const right = [[cx, cy + halfH], [cx + halfW, cy], [cx + halfW, cy + depth], [cx, cy + halfH + depth]];
    const toPts = (pts) => pts.map((p) => p.join(',')).join(' ');
    return { top: toPts(top), left: toPts(left), right: toPts(right) };
}

function IsoBox({ x, y, w = 85, h = 42, depth = 36, active, dim, hub, onClick, label }) {
    const { top, left, right } = isoFaces(x, y, w, h, depth);
    return (
        <g
            onClick={onClick}
            style={{ cursor: 'pointer', opacity: dim ? 0.35 : 1, transition: 'opacity .25s, transform .2s', transform: active ? 'translateY(-3px)' : 'none' }}
            role="button"
            aria-label={label}
        >
            {/* floor shadow */}
            <ellipse cx={x} cy={y + depth + h + 5} rx={w * 0.8} ry={h * 0.32} fill="#000" opacity={active ? 0.16 : 0.09} />

            <polygon points={top} fill={hub ? 'var(--arch-accent-wash)' : 'var(--arch-bg-raised-2)'} />
            <polygon points={left} fill={hub ? 'var(--arch-accent-wash)' : 'var(--arch-bg-raised-2)'} />
            <polygon points={left} fill="#000" opacity={0.15} />
            <polygon points={right} fill={hub ? 'var(--arch-accent-wash)' : 'var(--arch-bg-raised-2)'} />
            <polygon points={right} fill="#000" opacity={0.32} />
            <polygon points={top} fill="none" stroke={active ? 'var(--arch-accent)' : hub ? 'var(--arch-accent-line)' : 'var(--arch-line-strong)'} strokeWidth={active ? 1.8 : 1.1} style={{ transition: 'stroke .2s' }} />
            <polygon points={left} fill="none" stroke="var(--arch-line)" strokeWidth="1" />
            <polygon points={right} fill="none" stroke="var(--arch-line)" strokeWidth="1" />
        </g>
    );
}

// ── Node registry — layout, no IPs, generous spacing to avoid collisions ─
const NODES = {
    frontend: {
        title: 'Frontend', sub: 'Vercel', icon: IconMonitor,
        x: 620, y: 70, w: 92, h: 44, depth: 28,
        blurb: 'The React app you\'re looking at right now. Ships on its own, no build step to babysit.',
        flow: [
            { label: 'Your browser' }, { label: 'Frontend (Vercel)' }, { label: 'Backend API' },
        ],
        facts: [
            'Auto-deploys straight from GitHub on every push to main.',
            'Talks to the backend over HTTPS, and Server-Sent Events for streamed chat responses.',
            'A static bundle served from Vercel\'s edge network — no server-side rendering.',
        ],
        tags: ['Vercel', 'auto-deploy on push', 'React + Vite'],
    },
    backend: {
        title: 'Backend & Agent', sub: 'AWS EC2 · production host', icon: IconAgent,
        x: 620, y: 300, w: 145, h: 66, depth: 52, hub: true,
        blurb: 'FastAPI plus a single ReAct LangGraph agent — the actual "brain." Everything else on this map exists to serve it.',
        loop: ['agent_node', 'agent_tool_node'],
        loopNote: 'Binds tools + calls the model, then executes every requested tool in parallel and loops back — until there\'s nothing left to call.',
        tabs: true,
    },
    cicd: {
        title: 'CI/CD', sub: 'GitHub Actions', icon: IconGitBranch,
        x: 230, y: 210, w: 78, h: 36, depth: 26,
        blurb: 'Tests gate every deploy. A push that fails the test suite never reaches the server.',
        flow: [
            { label: 'Push to main' }, { label: 'Run tests' }, { label: 'Deploy + swap' }, { label: 'Health check' },
        ],
        facts: [
            'Full test suite runs on every push or pull request to main.',
            'Deploy only triggers after tests pass — builds fresh, swaps the running container.',
            'Old container is kept, renamed, not deleted — instant rollback.',
            'A health check after swap automatically rolls back on failure.',
        ],
        tags: ['tests gate deploy', 'auto-rollback', 'versioned, not just "latest"'],
    },
    omniroute: {
        title: 'OmniRoute', sub: 'LLM gateway', icon: IconMcp,
        x: 300, y: 580, w: 84, h: 40, depth: 32,
        blurb: 'A gateway that sits between the backend and Google Gemini, so the app talks to one stable API instead of the model provider directly.',
        flow: [{ label: 'Backend' }, { label: 'OmniRoute' }, { label: 'Google Gemini' }],
        facts: [
            'Always-on background service, auto-restarts if it crashes.',
            'Gated by a shared key — nothing reaches it without one.',
            'One indirection point means swapping model providers later doesn\'t touch backend code.',
        ],
        tags: ['LLM gateway', 'auto-restart', 'key-gated'],
    },
    parser: {
        title: 'PDF Parser', sub: 'document microservice', icon: IconFileText,
        x: 620, y: 610, w: 84, h: 40, depth: 32,
        blurb: 'A standalone service that extracts text, tables, and figures from uploaded documents, instead of relying only on a third-party parsing API.',
        flow: [
            { label: 'Upload' }, { label: 'Layout detect' }, { label: 'Extract text/tables' }, { label: 'Send to Qdrant' },
        ],
        facts: [
            'Runs as its own container, independently deployable from the backend.',
            'Detects layout — tables, figures, columns — before extracting text.',
            'Has its own self-contained dashboard for inspecting past parse runs.',
        ],
        tags: ['own container', 'layout-aware', 'own dashboard'],
    },
    sandbox: {
        title: 'Sandbox', sub: 'isolated execution', icon: IconChip,
        x: 940, y: 580, w: 84, h: 40, depth: 32,
        blurb: 'Where the agent\'s code actually executes — a separate, network-isolated host, inside a gVisor container per run. Not a subprocess in the app.',
        flow: [
            { label: 'Backend' }, { label: 'Network hop' }, { label: 'gVisor container' }, { label: 'Result back' },
        ],
        facts: [
            'gVisor intercepts syscalls in userspace — kernel-level isolation, not just a dropped-capabilities subprocess.',
            'Never reachable from the public internet — only from the backend.',
            'Fail-closed: if unreachable, the tool call errors out instead of silently running locally.',
        ],
        tags: ['gVisor per run', 'fail-closed', 'not internet-reachable'],
    },
    data: {
        title: 'Data Layer', sub: 'managed, not self-hosted', icon: IconDatabase,
        x: 620, y: 800, w: 165, h: 46, depth: 30, quadrant: true,
        blurb: 'Everything that needs to persist lives in four managed services, split by what each is actually good at. Nothing stateful runs on the app box itself.',
        quadrants: [
            { label: 'MongoDB', note: 'users, chats, credit ledger' },
            { label: 'Qdrant', note: 'document vectors (RAG)' },
            { label: 'Redis', note: 'cache, jobs, rate limit' },
            { label: 'Cloudinary', note: 'images & attachments' },
        ],
        tags: ['MongoDB Atlas', 'Qdrant', 'Redis (optional)', 'Cloudinary'],
    },
};

const PLATFORM_GROUP = { x1: 200, x2: 1040, y: 500, label: 'One shared host · three services behind one gate' };

const CONNECTIONS = [
    ['frontend', 'backend', 'HTTPS + SSE'],
    ['cicd', 'backend', 'deploys'],
    ['backend', 'omniroute', 'LLM calls'],
    ['backend', 'parser', 'parse requests'],
    ['backend', 'sandbox', 'code execution'],
    ['backend', 'data', 'reads / writes'],
];

// ── Backend node's internal architecture — shown as tabs in the dialog ──
const BACKEND_TABS = [
    { id: 'loop', label: 'Agent loop', icon: IconAgent, body: 'A single two-node ReAct graph, not a supervisor routing between subgraphs. agent_node assembles one flat tool list and calls the model; agent_tool_node runs every requested tool in parallel and loops back. Replaced an earlier design that routed between 7 specialized subgraphs via an intent classifier — simpler to reason about, no single point of misrouting.', tags: ['2-node LangGraph', 'no supervisor', 'Redis-backed checkpointing'] },
    { id: 'tools', label: 'Tools & skills', icon: IconSkills, body: 'Always-on sandbox tools (run Python, run shell, edit files, read files natively) plus a skills system: markdown manuals the agent discovers by name and description first, then loads in full only when a task actually needs one — so the system prompt stays small instead of every skill\'s instructions being inlined every turn.', tags: ['sandbox_* tools', 'skills loaded on demand', 'two-level disclosure'] },
    { id: 'rag', label: 'RAG', icon: IconRag, body: 'Vector search (Qdrant) and web search run in parallel, not sequentially — one source failing doesn\'t sink retrieval. Followed by relevance grading and a groundedness check before the answer is trusted. Uploads are async: an upload returns a job ID instantly while parsing/chunking/embedding happens in the background.', tags: ['parallel retrieval', 'groundedness check', 'async ingestion'] },
    { id: 'mcp', label: 'MCP', icon: IconMcp, body: 'External tool servers connect over stdio, SSE, or Streamable HTTP, with OAuth 2.1 or API-key auth. Tool discovery is cached 5 minutes per server so the agent doesn\'t pay a network round trip every turn. Google Drive access deliberately uses a narrow, non-sensitive scope, not full account access.', tags: ['5-min tool cache', 'OAuth 2.1 + PKCE', 'narrow Drive scope'] },
    { id: 'memory', label: 'Memory & context', icon: IconMemory, body: 'Two systems: a memory bank that extracts durable facts about the user in the background after each turn, and cross-turn summarization that folds messages aging out of the raw 30-message window into a running, word-capped summary instead of just dropping them. Compaction, not hard truncation.', tags: ['background extraction', 'batched summarization', 'compaction over truncation'] },
    { id: 'guardrails', label: 'Guardrails & cost', icon: IconShield, body: 'One centralized pre-tool hook checks every sandbox call for path escapes and destructive shell patterns, instead of each tool re-implementing its own check. A free-tier credit cap tracks real per-turn cost from actual token counts, with a grace buffer so an in-flight turn finishes instead of cutting off mid-answer.', tags: ['centralized hook', 'real token-based cost', 'grace buffer, not hard cutoff'] },
    { id: 'lifecycle', label: 'Turn lifecycle', icon: IconPlugLink, body: 'A chat turn runs as a detached background task, not tied to the HTTP request that started it. Closing the tab or a network drop doesn\'t stop generation — a later request can resume and replay everything already produced. Explicitly single-process: if the server itself crashes, the turn is lost, a tradeoff accepted at the current scale.', tags: ['detached asyncio.Task', 'survives disconnects', 'single-process by design'] },
];

function MiniFlow({ steps }) {
    return (
        <div className="flex flex-wrap items-center gap-2 justify-center">
            {steps.map((s, i) => (
                <div key={s.label} className="flex items-center gap-2">
                    <div className="arch-panel-inset px-3 py-2 text-center" style={{ minWidth: 92 }}>
                        <div className="text-[12px] font-medium" style={{ color: 'var(--arch-text)' }}>{s.label}</div>
                    </div>
                    {i < steps.length - 1 && <IconArrowRight width={15} height={15} style={{ color: 'var(--arch-text-faint)' }} />}
                </div>
            ))}
        </div>
    );
}

function DetailDialog({ node, onClose }) {
    const [tab, setTab] = useState(BACKEND_TABS[0].id);
    useEffect(() => setTab(BACKEND_TABS[0].id), [node]);
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    if (!node) return null;
    const Icon = node.icon;
    const activeTab = node.tabs ? BACKEND_TABS.find((t) => t.id === tab) : null;

    return (
        <div className="arch-map-scrim" onClick={onClose}>
            <div className="arch-map-dialog" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start justify-between gap-3 p-6 pb-5" style={{ borderBottom: '1px solid var(--arch-line)' }}>
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl grid place-items-center flex-shrink-0" style={{ background: 'var(--arch-accent-wash)', border: '1px solid var(--arch-accent-line)', color: 'var(--arch-accent)' }}>
                            <Icon width={20} height={20} />
                        </div>
                        <div className="min-w-0">
                            <div className="text-[18px] font-semibold" style={{ color: 'var(--arch-text)' }}>{node.title}</div>
                            <div className="arch-mono text-[11px]" style={{ color: 'var(--arch-text-faint)' }}>{node.sub}</div>
                        </div>
                    </div>
                    <button onClick={onClose} aria-label="Close" className="arch-lift flex-shrink-0 w-8 h-8 rounded-lg grid place-items-center" style={{ border: '1px solid var(--arch-line-strong)', color: 'var(--arch-text-dim)' }}>✕</button>
                </div>

                <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(85vh - 90px)' }}>
                    <p className="text-[14.5px] leading-relaxed max-w-2xl" style={{ color: 'var(--arch-text-dim)' }}>{node.blurb}</p>

                    {/* internal diagram: what's inside this box */}
                    {(node.flow || node.loop) && (
                        <div className="arch-panel mt-6 p-5">
                            <div className="arch-mono text-[10.5px] mb-4 text-center" style={{ color: 'var(--arch-text-faint)' }}>how this box works, inside</div>
                            {node.loop ? (
                                <>
                                    <div className="flex items-center justify-center gap-3">
                                        <div className="arch-panel-inset px-4 py-3 text-center"><span className="arch-mono text-[12.5px]" style={{ color: 'var(--arch-text)' }}>{node.loop[0]}</span></div>
                                        <div className="flex flex-col items-center gap-0.5" style={{ color: 'var(--arch-accent)' }}>
                                            <IconArrowRight width={16} height={16} />
                                            <IconArrowRight width={16} height={16} style={{ transform: 'rotate(180deg)' }} />
                                        </div>
                                        <div className="arch-panel-inset px-4 py-3 text-center"><span className="arch-mono text-[12.5px]" style={{ color: 'var(--arch-text)' }}>{node.loop[1]}</span></div>
                                    </div>
                                    <p className="text-[12.5px] leading-relaxed mt-4 text-center max-w-md mx-auto" style={{ color: 'var(--arch-text-dim)' }}>{node.loopNote}</p>
                                </>
                            ) : <MiniFlow steps={node.flow} />}
                        </div>
                    )}

                    {node.quadrants && (
                        <div className="arch-panel mt-6 p-5">
                            <div className="arch-mono text-[10.5px] mb-4 text-center" style={{ color: 'var(--arch-text-faint)' }}>four services, four jobs</div>
                            <div className="grid grid-cols-2 gap-3">
                                {node.quadrants.map((q) => (
                                    <div key={q.label} className="arch-panel-inset p-4">
                                        <div className="text-[13.5px] font-semibold" style={{ color: 'var(--arch-text)' }}>{q.label}</div>
                                        <div className="text-[12px] mt-1" style={{ color: 'var(--arch-text-dim)' }}>{q.note}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {node.tabs && (
                        <>
                            <div className="flex flex-wrap gap-1.5 mt-6">
                                {BACKEND_TABS.map((t) => {
                                    const TIcon = t.icon;
                                    const isActive = t.id === tab;
                                    return (
                                        <button key={t.id} onClick={() => setTab(t.id)}
                                            className="arch-lift flex items-center gap-1.5 text-[11.5px] px-2.5 py-1.5 rounded-md"
                                            style={{ border: `1px solid ${isActive ? 'var(--arch-accent-line)' : 'var(--arch-line)'}`, background: isActive ? 'var(--arch-accent-wash)' : 'var(--arch-bg-inset)', color: isActive ? 'var(--arch-accent-bright)' : 'var(--arch-text-dim)' }}>
                                            <TIcon width={13} height={13} />{t.label}
                                        </button>
                                    );
                                })}
                            </div>
                            {activeTab && (
                                <div className="mt-4">
                                    <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--arch-text-dim)' }}>{activeTab.body}</p>
                                    <div className="flex flex-wrap gap-1.5 mt-3">{activeTab.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>
                                </div>
                            )}
                        </>
                    )}

                    {node.facts && (
                        <ul className="mt-6 space-y-2.5">
                            {node.facts.map((f) => (
                                <li key={f} className="flex items-start gap-2.5 text-[13px]" style={{ color: 'var(--arch-text)' }}>
                                    <span className="mt-[7px] w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--arch-accent)' }} />
                                    <span>{f}</span>
                                </li>
                            ))}
                        </ul>
                    )}

                    {node.tags && (
                        <div className="flex flex-wrap gap-1.5 mt-6 pt-5" style={{ borderTop: '1px solid var(--arch-line)' }}>
                            {node.tags.map((t) => <Tag key={t} tone="accent">{t}</Tag>)}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export function ArchitectureMap() {
    const [selected, setSelected] = useState(null);

    const linePaths = useMemo(() => {
        return CONNECTIONS.map(([fromId, toId, label], i) => {
            const from = NODES[fromId];
            const to = NODES[toId];

            // backend → data shares an x-coordinate with parser sitting between
            // them, so a straight vertical curve would visually cut through it.
            // Bow this one connection out to the left, clear of the whole row.
            if (fromId === 'backend' && toId === 'data') {
                const x1 = from.x - 90, y1 = from.y + from.h;
                const x2 = to.x - to.w - 15, y2 = to.y;
                const bowX = 150;
                const d = `M${x1},${y1} C${bowX},${y1 + 70} ${bowX},${y2 - 70} ${x2},${y2}`;
                return { key: `${fromId}-${toId}`, label, d, mx: bowX, my: (y1 + y2) / 2, fromId, toId };
            }

            // Offset the start point around the hub's bottom edge instead of a
            // shared center point, so multiple lines fanning out don't pinch.
            const fanOffset = (i - (CONNECTIONS.length - 1) / 2) * 26;
            const x1 = from.x + (fromId === 'backend' ? fanOffset : 0);
            const y1 = from.y + from.h + from.depth * 0.55;
            const x2 = to.x, y2 = to.y - to.h;
            const midY = (y1 + y2) / 2;
            return { key: `${fromId}-${toId}`, label, d: `M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}`, mx: (x1 + x2) / 2, my: midY, fromId, toId };
        });
    }, []);

    const isDim = (id) => selected && selected !== id;

    return (
        <div className="arch-map-wrap">
            <div className="arch-map-canvas-outer">
                <svg viewBox="0 0 1240 960" className="arch-map-canvas" role="img" aria-label="AgentX system map — click any box for detail">
                    <defs>
                        <marker id="mapArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                            <path d="M1,1 L6,4 L1,7" fill="none" stroke="var(--arch-line-strong)" strokeWidth="1.3" />
                        </marker>
                        <pattern id="mapGrid" width="34" height="34" patternUnits="userSpaceOnUse">
                            <circle cx="1" cy="1" r="1" fill="var(--arch-line)" />
                        </pattern>
                    </defs>
                    <rect x="0" y="0" width="1240" height="960" fill="url(#mapGrid)" opacity="0.6" />

                    {/* shared platform group behind omniroute / parser / sandbox */}
                    <rect x={PLATFORM_GROUP.x1} y={PLATFORM_GROUP.y} width={PLATFORM_GROUP.x2 - PLATFORM_GROUP.x1} height="16" rx="8" fill="var(--arch-bg-inset)" stroke="var(--arch-line)" />
                    <text x={(PLATFORM_GROUP.x1 + PLATFORM_GROUP.x2) / 2} y={PLATFORM_GROUP.y - 15} textAnchor="middle" className="arch-mono" fontSize="10.5" fill="var(--arch-text-faint)">
                        {PLATFORM_GROUP.label}
                    </text>

                    {linePaths.map((c) => (
                        <g key={c.key} opacity={selected && selected !== c.fromId && selected !== c.toId ? 0.22 : 1} style={{ transition: 'opacity .25s' }}>
                            <path d={c.d} fill="none" stroke="var(--arch-line-strong)" strokeWidth="1.3" markerEnd="url(#mapArrow)" />
                            <rect x={c.mx - 40} y={c.my - 9} width="80" height="17" rx="8.5" fill="var(--arch-bg)" opacity="0.92" />
                            <text x={c.mx} y={c.my + 4} textAnchor="middle" className="arch-mono" fontSize="9.5" fill="var(--arch-text-dim)">{c.label}</text>
                        </g>
                    ))}

                    {Object.entries(NODES).map(([id, n]) => (
                        <IsoBox key={id} x={n.x} y={n.y} w={n.w} h={n.h} depth={n.depth}
                            active={selected === id} dim={isDim(id)} hub={n.hub}
                            onClick={() => setSelected(id)} label={n.title} />
                    ))}

                    {Object.entries(NODES).map(([id, n]) => {
                        const Icon = n.icon;
                        const labelY = n.y + n.depth + n.h + 26;
                        return (
                            <g key={`label-${id}`} opacity={isDim(id) ? 0.4 : 1} style={{ transition: 'opacity .25s', pointerEvents: 'none' }}>
                                <foreignObject x={n.x - 12} y={n.y - 12} width="24" height="24">
                                    <div style={{ color: selected === id || n.hub ? 'var(--arch-accent)' : 'var(--arch-text)' }}>
                                        <Icon width={20} height={20} />
                                    </div>
                                </foreignObject>
                                <text x={n.x} y={labelY} textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--arch-text)">{n.title}</text>
                                <text x={n.x} y={labelY + 16} textAnchor="middle" className="arch-mono" fontSize="9.5" fill="var(--arch-text-faint)">{n.sub}</text>
                            </g>
                        );
                    })}
                </svg>
            </div>

            <DetailDialog node={selected ? NODES[selected] : null} onClose={() => setSelected(null)} />

            {!selected && (
                <div className="arch-map-hint">
                    <IconUser width={14} height={14} />
                    Click any box, a big detail view opens showing how it works inside and how it connects to everything else.
                </div>
            )}
        </div>
    );
}
