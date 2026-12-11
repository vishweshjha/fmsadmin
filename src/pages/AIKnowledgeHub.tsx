import { useState, useEffect } from 'react'
import {
  Bot,
  BookOpen,
  Search,
  RefreshCw,
  Plus,
  Trash2,
  Send,
  Activity,
  ShieldAlert,
  Loader2,
  CheckCircle,
  Cpu,
  Edit3,
  X,
} from 'lucide-react'
import {
  fetchKnowledgeDocs,
  createKnowledgeDoc,
  updateKnowledgeDoc,
  deleteKnowledgeDoc,
  syncPlatformKnowledge,
  testRagSearch,
  fetchAgentTraces,
  sendAdminCopilotChat,
  type KnowledgeDocItem,
  type RagTestHit,
  type AgentTraceItem,
} from '../services/gyorsApi'

type ActiveTab = 'knowledge' | 'playground' | 'copilot' | 'traces'

export default function AIKnowledgeHub() {
  const [tab, setTab] = useState<ActiveTab>('knowledge')

  // Knowledge Docs state
  const [docs, setDocs] = useState<KnowledgeDocItem[]>([])
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [editingDoc, setEditingDoc] = useState<KnowledgeDocItem | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formAudience, setFormAudience] = useState<'CUSTOMER' | 'PROVIDER' | 'ADMIN' | 'ALL'>('CUSTOMER')
  const [formCategory, setFormCategory] = useState<'POLICY' | 'SERVICE' | 'COOK_GUIDE' | 'FAQ' | 'SOP'>('FAQ')
  const [formContent, setFormContent] = useState('')
  const [savingDoc, setSavingDoc] = useState(false)

  // RAG Playground state
  const [testQuery, setTestQuery] = useState('')
  const [testAudience, setTestAudience] = useState('CUSTOMER')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<RagTestHit[]>([])

  // Copilot state
  const [copilotSessionId, setCopilotSessionId] = useState<string | undefined>(undefined)
  const [copilotInput, setCopilotInput] = useState('')
  const [copilotSending, setCopilotSending] = useState(false)
  const [copilotMessages, setCopilotMessages] = useState<
    Array<{ sender: 'user' | 'ai'; text: string; sources?: any[]; fallback?: boolean }>
  >([
    {
      sender: 'ai',
      text: 'Welcome to the Gyors Admin Ops Copilot (temperature=0.0). Ask about today’s KPIs, unassigned bookings, online providers, or recent cancellations.',
    },
  ])

  // Traces state
  const [traceAudience, setTraceAudience] = useState('ALL')
  const [loadingTraces, setLoadingTraces] = useState(false)
  const [traceSummary, setTraceSummary] = useState({ total: 0, fallbackCount: 0, blockedCount: 0, avgLatencyMs: 0 })
  const [traces, setTraces] = useState<AgentTraceItem[]>([])

  const loadDocs = async () => {
    setLoadingDocs(true)
    try {
      const data = await fetchKnowledgeDocs()
      setDocs(data)
    } catch (e: any) {
      setBanner({ type: 'error', text: e?.message || 'Failed to load knowledge documents' })
    } finally {
      setLoadingDocs(false)
    }
  }

  const loadTraces = async (aud = traceAudience) => {
    setLoadingTraces(true)
    try {
      const data = await fetchAgentTraces(aud, 50)
      setTraceSummary(data.summary)
      setTraces(data.traces)
    } catch (e: any) {
      setBanner({ type: 'error', text: e?.message || 'Failed to load agent traces' })
    } finally {
      setLoadingTraces(false)
    }
  }

  useEffect(() => {
    loadDocs()
  }, [])

  useEffect(() => {
    if (tab === 'traces') loadTraces(traceAudience)
  }, [tab, traceAudience])

  const handleSyncPlatform = async () => {
    setSyncing(true)
    setBanner(null)
    try {
      const res = await syncPlatformKnowledge()
      setBanner({
        type: 'success',
        text: `Synced ${res?.documentsSynced ?? 0} documents (${res?.totalChunks ?? 0} chunks, ${res?.totalEmbedded ?? 0} vector embeddings${res?.embeddingsActive ? ' via gemini-embedding-001' : ' — Keyword-RAG mode active until GEMINI_API_KEY is set'}).`,
      })
      await loadDocs()
    } catch (e: any) {
      setBanner({ type: 'error', text: e?.message || 'Failed to sync platform knowledge' })
    } finally {
      setSyncing(false)
    }
  }

  const openCreateModal = () => {
    setEditingDoc(null)
    setFormTitle('')
    setFormAudience('CUSTOMER')
    setFormCategory('FAQ')
    setFormContent('')
    setShowModal(true)
  }

  const openEditModal = (doc: KnowledgeDocItem) => {
    setEditingDoc(doc)
    setFormTitle(doc.title)
    setFormAudience(doc.audience)
    setFormCategory(doc.category)
    setFormContent(doc.content)
    setShowModal(true)
  }

  const handleSaveDoc = async () => {
    if (!formTitle.trim() || !formContent.trim()) return
    setSavingDoc(true)
    try {
      if (editingDoc) {
        await updateKnowledgeDoc(editingDoc.id, {
          title: formTitle.trim(),
          audience: formAudience,
          category: formCategory,
          content: formContent.trim(),
        })
        setBanner({ type: 'success', text: `Updated "${formTitle.trim()}" and re-indexed chunks.` })
      } else {
        await createKnowledgeDoc({
          title: formTitle.trim(),
          audience: formAudience,
          category: formCategory,
          content: formContent.trim(),
        })
        setBanner({ type: 'success', text: `Created "${formTitle.trim()}" and indexed chunks.` })
      }
      setShowModal(false)
      await loadDocs()
    } catch (e: any) {
      alert(e?.message || 'Failed to save document')
    } finally {
      setSavingDoc(false)
    }
  }

  const handleDeleteDoc = async (doc: KnowledgeDocItem) => {
    if (!window.confirm(`Delete "${doc.title}" and all its RAG chunks?`)) return
    try {
      await deleteKnowledgeDoc(doc.id)
      setBanner({ type: 'success', text: `Deleted "${doc.title}".` })
      await loadDocs()
    } catch (e: any) {
      alert(e?.message || 'Failed to delete document')
    }
  }

  const handleTestRag = async () => {
    if (!testQuery.trim()) return
    setSearching(true)
    try {
      const res = await testRagSearch(testQuery.trim(), testAudience, 5)
      setHits(res.hits || [])
    } catch (e: any) {
      alert(e?.message || 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  const handleSendCopilot = async (overrideMsg?: string) => {
    const text = (overrideMsg ?? copilotInput).trim()
    if (!text || copilotSending) return
    setCopilotInput('')
    setCopilotMessages((prev) => [...prev, { sender: 'user', text }])
    setCopilotSending(true)
    try {
      const res = await sendAdminCopilotChat(text, copilotSessionId)
      setCopilotSessionId(res.sessionId)
      setCopilotMessages((prev) => [
        ...prev,
        { sender: 'ai', text: res.reply, sources: res.ragSources, fallback: res.fallbackUsed },
      ])
    } catch (e: any) {
      setCopilotMessages((prev) => [
        ...prev,
        { sender: 'ai', text: `Error: ${e?.message || 'Unable to reach copilot.'}` },
      ])
    } finally {
      setCopilotSending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Bot className="text-purple-700" size={26} />
            AI Agents, RAG Knowledge Base &amp; MCP Hub
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage content-aware RAG documents, test retrieval, query the Admin Ops Copilot, and inspect Agent Harness traces.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSyncPlatform}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-60"
          >
            {syncing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Sync Platform DB to RAG
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800"
          >
            <Plus size={16} />
            Add Document
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-lg border px-4 py-3 flex items-center justify-between text-sm ${
            banner.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? <CheckCircle size={18} /> : <ShieldAlert size={18} />}
            <span>{banner.text}</span>
          </div>
          <button onClick={() => setBanner(null)} className="p-1 hover:bg-black/5 rounded">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 flex gap-2 overflow-x-auto">
        {[
          { id: 'knowledge', label: `Knowledge Base (${docs.length})`, icon: BookOpen },
          { id: 'playground', label: 'RAG Search Tester', icon: Search },
          { id: 'copilot', label: 'Admin Ops Copilot', icon: Bot },
          { id: 'traces', label: 'Agent Traces & MCP', icon: Activity },
        ].map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as ActiveTab)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
                active
                  ? 'border-purple-700 text-purple-700'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              <Icon size={16} />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: Knowledge Base */}
      {tab === 'knowledge' && (
        <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
          {loadingDocs ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="animate-spin text-purple-700" size={28} />
            </div>
          ) : docs.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              No knowledge documents indexed yet. Click <strong>Sync Platform DB to RAG</strong> to index services, cook guides, policies, and partner SOPs automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3 text-left">Document Title</th>
                    <th className="px-5 py-3 text-left">Audience</th>
                    <th className="px-5 py-3 text-left">Category</th>
                    <th className="px-5 py-3 text-left">Source</th>
                    <th className="px-5 py-3 text-left">Chunks</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {docs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 font-medium text-gray-900">
                        <div>{doc.title}</div>
                        <div className="text-xs text-gray-400 truncate max-w-md">{doc.content.slice(0, 110)}…</div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700">
                          {doc.audience}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-700">{doc.category}</td>
                      <td className="px-5 py-3 text-xs text-gray-500">{doc.sourceType}</td>
                      <td className="px-5 py-3 font-mono text-gray-700">{doc.chunkCount ?? 0}</td>
                      <td className="px-5 py-3 text-right space-x-2">
                        <button
                          onClick={() => openEditModal(doc)}
                          className="p-1.5 text-gray-600 hover:text-purple-700 hover:bg-purple-50 rounded"
                          title="Edit document"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteDoc(doc)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                          title="Delete document"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RAG Search Tester */}
      {tab === 'playground' && (
        <div className="bg-white rounded-xl shadow border border-gray-100 p-6 space-y-4">
          <div className="flex flex-wrap gap-3">
            <select
              value={testAudience}
              onChange={(e) => setTestAudience(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="CUSTOMER">Audience: CUSTOMER</option>
              <option value="PROVIDER">Audience: PROVIDER</option>
              <option value="ADMIN">Audience: ADMIN</option>
            </select>
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTestRag()}
              placeholder="e.g. What is the cancellation fee? or Cook time for 4 people?"
              className="flex-1 min-w-[260px] px-4 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <button
              onClick={handleTestRag}
              disabled={searching}
              className="px-5 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 flex items-center gap-2"
            >
              {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              Test Retrieval
            </button>
          </div>

          <div className="space-y-3">
            {hits.length === 0 ? (
              <p className="text-sm text-gray-400">Run a query to inspect top-K retrieved chunks, similarity scores, and audience isolation.</p>
            ) : (
              hits.map((h, i) => (
                <div key={h.chunkId} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="font-semibold text-gray-900 text-sm">
                      #{i + 1} {h.documentTitle}
                      {h.sectionTitle && h.sectionTitle !== h.documentTitle ? ` — ${h.sectionTitle}` : ''}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                        Score: {h.score} ({h.mode})
                      </span>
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

      {/* TAB 3: Admin Ops Copilot */}
      {tab === 'copilot' && (
        <div className="bg-white rounded-xl shadow border border-gray-100 flex flex-col h-[560px]">
          <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap gap-2 bg-gray-50">
            {[
              "Summarize today's KPIs & revenue",
              'Show unassigned pending bookings',
              'Which providers are online right now?',
              'Breakdown of recent cancellations',
            ].map((q) => (
              <button
                key={q}
                onClick={() => handleSendCopilot(q)}
                className="text-xs px-3 py-1.5 rounded-full bg-white border border-purple-200 text-purple-700 hover:bg-purple-50"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {copilotMessages.map((m, idx) => (
              <div key={idx} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${
                    m.sender === 'user'
                      ? 'bg-purple-700 text-white'
                      : 'bg-gray-100 text-gray-900 border border-gray-200'
                  }`}
                >
                  <div>{m.text}</div>
                  {m.sender === 'ai' && m.fallback && (
                    <div className="mt-2 text-[11px] text-gray-500">
                      Mode: Keyword-RAG + Deterministic Ops Engine (live DB)
                    </div>
                  )}
                </div>
              </div>
            ))}
            {copilotSending && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Loader2 size={14} className="animate-spin" /> Querying live Gyors operations…
              </div>
            )}
          </div>

          <div className="p-4 border-t border-gray-100 flex gap-2">
            <input
              type="text"
              value={copilotInput}
              onChange={(e) => setCopilotInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendCopilot()}
              placeholder="Ask Admin Ops Copilot anything about bookings, providers, or policies…"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <button
              onClick={() => handleSendCopilot()}
              disabled={copilotSending || !copilotInput.trim()}
              className="px-4 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-50 flex items-center gap-1.5"
            >
              <Send size={15} /> Send
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Agent Traces & MCP */}
      {tab === 'traces' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-4 shadow border border-gray-100">
              <div className="text-xs text-gray-500">Recent Traced Turns</div>
              <div className="text-2xl font-bold text-gray-900 mt-1">{traceSummary.total}</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow border border-gray-100">
              <div className="text-xs text-gray-500">Avg Latency</div>
              <div className="text-2xl font-bold text-purple-700 mt-1">{traceSummary.avgLatencyMs} ms</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow border border-gray-100">
              <div className="text-xs text-gray-500">Fallback Mode Turns</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">{traceSummary.fallbackCount}</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow border border-gray-100">
              <div className="text-xs text-gray-500">Guardrail Blocks</div>
              <div className="text-2xl font-bold text-red-600 mt-1">{traceSummary.blockedCount}</div>
            </div>
          </div>

          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Cpu className="text-purple-700" size={22} />
              <div className="text-sm">
                <div className="font-semibold text-purple-950">Gyors MCP Server (Streamable HTTP)</div>
                <div className="text-purple-800 text-xs">
                  Endpoint: <code>POST /api/mcp</code> • Info: <code>GET /api/mcp/info</code> • 7 read/RAG tools + 2 policy resources (protected by <code>MCP_API_KEY</code> or Bearer JWT)
                </div>
              </div>
            </div>
            <select
              value={traceAudience}
              onChange={(e) => setTraceAudience(e.target.value)}
              className="px-3 py-1.5 border border-purple-300 bg-white rounded-lg text-xs"
            >
              <option value="ALL">All Audiences</option>
              <option value="CUSTOMER">CUSTOMER</option>
              <option value="PROVIDER">PROVIDER</option>
              <option value="ADMIN">ADMIN</option>
              <option value="MCP">MCP</option>
            </select>
          </div>

          <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
            {loadingTraces ? (
              <div className="p-10 flex justify-center">
                <Loader2 className="animate-spin text-purple-700" size={26} />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Time</th>
                      <th className="px-4 py-3 text-left">Audience</th>
                      <th className="px-4 py-3 text-left">Message (PII Masked)</th>
                      <th className="px-4 py-3 text-left">Model / Temp</th>
                      <th className="px-4 py-3 text-left">RAG / Flags</th>
                      <th className="px-4 py-3 text-left">Latency</th>
                      <th className="px-4 py-3 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {traces.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                          No agent traces recorded yet.
                        </td>
                      </tr>
                    ) : (
                      traces.map((tr) => (
                        <tr key={tr.id} className="hover:bg-gray-50">
                          <td className="px-4 py-2.5 text-gray-500 whitespace-nowrap">
                            {new Date(tr.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-purple-700">{tr.audience}</td>
                          <td className="px-4 py-2.5 text-gray-800 max-w-xs truncate">{tr.userMessage || '—'}</td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {tr.model} (t={tr.temperature})
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="text-gray-600">RAG: {Array.isArray(tr.ragHits) ? tr.ragHits.length : 0}</span>
                            {tr.guardrailFlags?.length > 0 && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold">
                                {tr.guardrailFlags.join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono">{tr.totalLatencyMs} ms</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold ${
                                tr.status === 'SUCCESS'
                                  ? 'bg-green-100 text-green-700'
                                  : tr.status === 'BLOCKED'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tr.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Knowledge Document Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {editingDoc ? 'Edit Knowledge Document' : 'Add Knowledge Document'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Holiday Surge & Cancellation FAQ"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Audience</label>
                  <select
                    value={formAudience}
                    onChange={(e) => setFormAudience(e.target.value as any)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="CUSTOMER">CUSTOMER</option>
                    <option value="PROVIDER">PROVIDER</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="ALL">ALL</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="FAQ">FAQ</option>
                    <option value="POLICY">POLICY</option>
                    <option value="SOP">SOP</option>
                    <option value="SERVICE">SERVICE</option>
                    <option value="COOK_GUIDE">COOK_GUIDE</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Content (Supports Markdown `# Section` headings for Content-Aware Chunking)
                </label>
                <textarea
                  rows={7}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="# Section Heading&#10;Write clear Gyors policies, FAQs, or Hindi/English partner SOPs..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveDoc}
                disabled={savingDoc || !formTitle.trim() || !formContent.trim()}
                className="px-4 py-2 bg-purple-700 text-white rounded-lg text-sm font-medium hover:bg-purple-800 disabled:opacity-50"
              >
                {savingDoc ? 'Chunking & Indexing…' : 'Save & Index'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
