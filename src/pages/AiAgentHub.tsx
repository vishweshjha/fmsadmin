import { useState, useEffect } from 'react'
import {
  Bot,
  BookOpen,
  Search,
  Activity,
  RefreshCw,
  Plus,
  Trash2,
  Send,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  Server,
  Sparkles,
} from 'lucide-react'
import {
  fetchKnowledgeDocs,
  createKnowledgeDoc,
  deleteKnowledgeDoc,
  syncPlatformKnowledge,
  testRagSearch,
  fetchAgentTraces,
  sendAdminCopilotMessage,
  fetchMcpInfo,
  type KnowledgeDoc,
  type RagHit,
  type AgentTraceItem,
} from '../services/aiAgentApi'

type TabKey = 'copilot' | 'knowledge' | 'playground' | 'traces'

export default function AiAgentHub() {
  const [activeTab, setActiveTab] = useState<TabKey>('copilot')

  // Copilot state
  const [copilotMsgs, setCopilotMsgs] = useState<
    Array<{ id: string; sender: 'user' | 'ai'; text: string; sources?: any[]; fallbackUsed?: boolean }>
  >([
    {
      id: 'welcome',
      sender: 'ai',
      text: "Hello Admin! I'm the **Gyors Ops Copilot** (temperature=0.0, grounded in live DB & RAG). Ask me about today's KPIs, unassigned bookings, online providers, or recent cancellations.",
    },
  ])
  const [copilotInput, setCopilotInput] = useState('')
  const [copilotSessionId, setCopilotSessionId] = useState<string | undefined>(undefined)
  const [copilotBusy, setCopilotBusy] = useState(false)

  // Knowledge Base state
  const [docs, setDocs] = useState<KnowledgeDoc[]>([])
  const [docsLoading, setDocsLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncBanner, setSyncBanner] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newAudience, setNewAudience] = useState<'CUSTOMER' | 'PROVIDER' | 'ADMIN' | 'ALL'>('CUSTOMER')
  const [newCategory, setNewCategory] = useState<'FAQ' | 'POLICY' | 'SERVICE' | 'COOK_GUIDE' | 'SOP'>('FAQ')
  const [newContent, setNewContent] = useState('')
  const [savingDoc, setSavingDoc] = useState(false)

  // RAG Playground state
  const [ragQuery, setRagQuery] = useState('What is the cancellation and refund fee policy?')
  const [ragAudience, setRagAudience] = useState('CUSTOMER')
  const [ragHits, setRagHits] = useState<RagHit[]>([])
  const [ragSearching, setRagSearching] = useState(false)

  // Traces & MCP state
  const [traces, setTraces] = useState<AgentTraceItem[]>([])
  const [traceSummary, setTraceSummary] = useState({ total: 0, fallbackCount: 0, blockedCount: 0, avgLatencyMs: 0 })
  const [tracesLoading, setTracesLoading] = useState(false)
  const [mcpInfo, setMcpInfo] = useState<any>(null)

  const loadDocs = async () => {
    setDocsLoading(true)
    try {
      const list = await fetchKnowledgeDocs()
      setDocs(list)
    } catch (e) {
      console.error(e)
    } finally {
      setDocsLoading(false)
    }
  }

  const loadTraces = async () => {
    setTracesLoading(true)
    try {
      const [traceRes, mcp] = await Promise.all([fetchAgentTraces({ limit: 50 }), fetchMcpInfo()])
      setTraces(traceRes.traces || [])
      setTraceSummary(traceRes.summary)
      setMcpInfo(mcp)
    } catch (e) {
      console.error(e)
    } finally {
      setTracesLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'knowledge') loadDocs()
    if (activeTab === 'traces') loadTraces()
  }, [activeTab])

  const handleSendCopilot = async (textOverride?: string) => {
    const text = (textOverride ?? copilotInput).trim()
    if (!text || copilotBusy) return
    setCopilotInput('')
    setCopilotMsgs((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text }])
    setCopilotBusy(true)
    try {
      const res = await sendAdminCopilotMessage(text, copilotSessionId)
      if (res.sessionId) setCopilotSessionId(res.sessionId)
      setCopilotMsgs((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'ai',
          text: res.reply,
          sources: res.ragSources,
          fallbackUsed: res.fallbackUsed,
        },
      ])
    } catch (err: any) {
      setCopilotMsgs((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, sender: 'ai', text: `Error: ${err?.message || 'Request failed'}` },
      ])
    } finally {
      setCopilotBusy(false)
    }
  }

  const handleSyncKnowledge = async () => {
    setSyncing(true)
    setSyncBanner(null)
    try {
      const res = await syncPlatformKnowledge()
      setSyncBanner(
        `Synced ${res.documentsSynced} documents (${res.totalChunks} chunks, ${res.totalEmbedded} vector embeddings; mode: ${res.embeddingsActive ? 'Hybrid Vector + Keyword' : 'Keyword-RAG Fallback'}).`,
      )
      await loadDocs()
    } catch (err: any) {
      alert(err?.message || 'Failed to sync platform knowledge')
    } finally {
      setSyncing(false)
    }
  }

  const handleCreateDoc = async () => {
    if (!newTitle.trim() || !newContent.trim()) return
    setSavingDoc(true)
    try {
      await createKnowledgeDoc({
        title: newTitle.trim(),
        audience: newAudience,
        category: newCategory,
        content: newContent.trim(),
      })
      setNewTitle('')
      setNewContent('')
      setShowAddForm(false)
      await loadDocs()
    } catch (err: any) {
      alert(err?.message || 'Failed to save document')
    } finally {
      setSavingDoc(false)
    }
  }

  const handleDeleteDoc = async (id: string) => {
    if (!window.confirm('Delete this knowledge document and all its vector chunks?')) return
    try {
      await deleteKnowledgeDoc(id)
      await loadDocs()
    } catch (err: any) {
      alert(err?.message || 'Failed to delete document')
    }
  }

  const handleTestRag = async () => {
    if (!ragQuery.trim()) return
    setRagSearching(true)
    try {
      const res = await testRagSearch(ragQuery.trim(), ragAudience, 5)
      setRagHits(res.hits || [])
    } catch (err: any) {
      alert(err?.message || 'RAG search failed')
    } finally {
      setRagSearching(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Sparkles className="text-purple-600" size={26} />
            AI Agents, RAG Knowledge Base &amp; Harness
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage Content-Aware RAG documents, test hybrid retrieval, chat with the Ops Copilot, and inspect Agent Harness traces &amp; MCP tools.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        {[
          { key: 'copilot', label: 'Ops Copilot', icon: Bot },
          { key: 'knowledge', label: 'Knowledge Base (RAG)', icon: BookOpen },
          { key: 'playground', label: 'RAG Search Tester', icon: Search },
          { key: 'traces', label: 'Agent Traces & MCP', icon: Activity },
        ].map((t) => {
          const Icon = t.icon
          const active = activeTab === t.key
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key as TabKey)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                active ? 'bg-purple-700 text-white shadow-sm' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Icon size={16} />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: OPS COPILOT */}
      {activeTab === 'copilot' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col h-[620px]">
          <div className="p-4 border-b border-gray-100 flex flex-wrap gap-2">
            {[
              "Summarize today's KPIs & revenue",
              'Show assigned provider bookings',
              'Show unassigned pending bookings',
              'Which providers are online right now?',
              'Breakdown of recent cancellations',
            ].map((prompt) => (
              <button
                key={prompt}
                onClick={() => handleSendCopilot(prompt)}
                className="text-xs px-3 py-1.5 rounded-full bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 transition"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {copilotMsgs.map((m) => (
              <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                    m.sender === 'user'
                      ? 'bg-purple-700 text-white'
                      : 'bg-gray-50 border border-gray-200 text-gray-800'
                  }`}
                >
                  <div>{m.text}</div>
                  {m.sender === 'ai' && (m.sources?.length || m.fallbackUsed) && (
                    <div className="mt-2 pt-2 border-t border-gray-200 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                      {m.fallbackUsed && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                          Keyword-RAG + Live DB Mode
                        </span>
                      )}
                      {m.sources?.slice(0, 3).map((s, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-purple-50 text-purple-700">
                          Source: {s.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {copilotBusy && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 size={16} className="animate-spin text-purple-600" />
                Running Agent Harness tools...
              </div>
            )}
          </div>

          <div className="p-4 border-t border-gray-100 flex gap-2">
            <input
              type="text"
              value={copilotInput}
              onChange={(e) => setCopilotInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendCopilot()}
              placeholder="Ask about bookings, revenue, online providers, or policies..."
              className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              onClick={() => handleSendCopilot()}
              disabled={copilotBusy || !copilotInput.trim()}
              className="px-5 py-2.5 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-50 flex items-center gap-2"
            >
              <Send size={16} /> Send
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: KNOWLEDGE BASE */}
      {activeTab === 'knowledge' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                onClick={handleSyncKnowledge}
                disabled={syncing}
                className="flex items-center gap-2 px-4 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-50"
              >
                <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing & Chunking...' : 'Sync Platform DB & Policies'}
              </button>
              <button
                onClick={() => setShowAddForm((v) => !v)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-800 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                <Plus size={16} /> Add Custom Document
              </button>
            </div>
            <span className="text-xs text-gray-500">{docs.length} active knowledge document(s)</span>
          </div>

          {syncBanner && (
            <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm flex items-center gap-2">
              <CheckCircle2 size={16} /> {syncBanner}
            </div>
          )}

          {showAddForm && (
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 shadow-sm">
              <h3 className="font-semibold text-gray-900">Add Knowledge Document (Auto-Chunked &amp; Embedded)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Document Title (e.g. Festive Booking Policy)"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <select
                  value={newAudience}
                  onChange={(e) => setNewAudience(e.target.value as any)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="CUSTOMER">Audience: CUSTOMER</option>
                  <option value="PROVIDER">Audience: PROVIDER (GYORS Expert)</option>
                  <option value="ADMIN">Audience: ADMIN</option>
                  <option value="ALL">Audience: ALL</option>
                </select>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="FAQ">Category: FAQ</option>
                  <option value="POLICY">Category: POLICY</option>
                  <option value="SERVICE">Category: SERVICE</option>
                  <option value="COOK_GUIDE">Category: COOK_GUIDE</option>
                  <option value="SOP">Category: SOP</option>
                </select>
              </div>
              <textarea
                rows={5}
                placeholder="Paste markdown headings (# Section) or Q&A text here. Structure-Aware Chunking automatically splits by headings and clauses..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateDoc}
                  disabled={savingDoc || !newTitle.trim() || !newContent.trim()}
                  className="px-4 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-50"
                >
                  {savingDoc ? 'Chunking & Saving...' : 'Save & Index'}
                </button>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
            {docsLoading ? (
              <div className="p-10 text-center text-gray-500">Loading knowledge base...</div>
            ) : docs.length === 0 ? (
              <div className="p-10 text-center text-gray-500">
                No documents indexed yet. Click <strong>Sync Platform DB &amp; Policies</strong> above to bootstrap RAG.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Title</th>
                    <th className="px-4 py-3 text-left">Audience</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Source</th>
                    <th className="px-4 py-3 text-left">Chunks</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {docs.map((d) => (
                    <tr key={d.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{d.title}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 text-xs rounded-full bg-purple-50 text-purple-700 font-medium">
                          {d.audience}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{d.category}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{d.sourceType}</td>
                      <td className="px-4 py-3 font-mono text-xs">{d.chunkCount ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteDoc(d.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                          title="Delete document"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RAG SEARCH TESTER */}
      {activeTab === 'playground' && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTestRag()}
              placeholder="Enter any English or Hindi query..."
              className="flex-1 min-w-[260px] px-4 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <select
              value={ragAudience}
              onChange={(e) => setRagAudience(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="CUSTOMER">Audience: CUSTOMER</option>
              <option value="PROVIDER">Audience: PROVIDER</option>
              <option value="ADMIN">Audience: ADMIN</option>
            </select>
            <button
              onClick={handleTestRag}
              disabled={ragSearching}
              className="px-5 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-50"
            >
              {ragSearching ? 'Searching...' : 'Test Retrieval'}
            </button>
          </div>

          <div className="space-y-3">
            {ragHits.length === 0 ? (
              <p className="text-sm text-gray-500">Run a search above to inspect top-K retrieved chunks &amp; scores.</p>
            ) : (
              ragHits.map((h, i) => (
                <div key={h.chunkId} className="p-4 rounded-lg border border-gray-200 bg-gray-50 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-sm text-gray-900">
                      #{i + 1} {h.documentTitle} {h.sectionTitle ? `— ${h.sectionTitle}` : ''}
                    </div>
                    <div className="flex gap-2 text-xs font-mono">
                      <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                        Score: {h.score}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">{h.mode}</span>
                      <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700">{h.audience}</span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{h.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TRACES & MCP */}
      {activeTab === 'traces' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-gray-200">
              <div className="text-xs text-gray-500">Recent Turns</div>
              <div className="text-2xl font-bold text-gray-900 mt-1">{traceSummary.total}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200">
              <div className="text-xs text-gray-500">Avg Latency</div>
              <div className="text-2xl font-bold text-purple-700 mt-1">{traceSummary.avgLatencyMs} ms</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200">
              <div className="text-xs text-gray-500">Fallback Mode Turns</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">{traceSummary.fallbackCount}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200">
              <div className="text-xs text-gray-500">Guardrail Blocks</div>
              <div className="text-2xl font-bold text-red-600 mt-1">{traceSummary.blockedCount}</div>
            </div>
          </div>

          {mcpInfo && (
            <div className="bg-gray-900 text-gray-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Server className="text-purple-400" size={22} />
                <div>
                  <div className="text-sm font-semibold">
                    Gyors MCP Server ({mcpInfo.name} v{mcpInfo.version}) — <span className="text-green-400">Active</span>
                  </div>
                  <div className="text-xs text-gray-400">
                    Endpoint: <code>POST {mcpInfo.endpoint}</code> ({mcpInfo.transport}) • {mcpInfo.tools?.length || 0} tools, {mcpInfo.resources?.length || 0} policy resources
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {mcpInfo.tools?.map((t: string) => (
                  <span key={t} className="text-[11px] font-mono px-2 py-0.5 rounded bg-gray-800 text-purple-300 border border-gray-700">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto shadow-sm">
            {tracesLoading ? (
              <div className="p-8 text-center text-gray-500">Loading traces...</div>
            ) : traces.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No Agent Harness traces recorded yet.</div>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-gray-50 text-gray-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">Audience</th>
                    <th className="px-4 py-3 text-left">Prompt (PII-Masked)</th>
                    <th className="px-4 py-3 text-left">Model / Temp</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Latency</th>
                    <th className="px-4 py-3 text-left">Guardrails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {traces.map((tr) => (
                    <tr key={tr.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 whitespace-nowrap text-gray-500">
                        {new Date(tr.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-purple-700">{tr.audience}</td>
                      <td className="px-4 py-2.5 max-w-xs truncate text-gray-800">{tr.userMessage || '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-gray-600">
                        {tr.model} (t={tr.temperature})
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium ${
                            tr.status === 'SUCCESS'
                              ? 'bg-green-100 text-green-700'
                              : tr.status === 'BLOCKED'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {tr.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">{tr.totalLatencyMs} ms</td>
                      <td className="px-4 py-2.5">
                        {tr.guardrailFlags?.length ? (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <ShieldAlert size={13} /> {tr.guardrailFlags.join(', ')}
                          </span>
                        ) : (
                          <span className="text-gray-400">Clean</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
