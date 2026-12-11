import apiClient from './apiClient'

export interface KnowledgeDoc {
  id: string
  title: string
  audience: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' | 'ALL'
  category: string
  content: string
  sourceType: 'MANUAL' | 'DB_SYNC'
  sourceKey?: string | null
  isActive: boolean
  chunkCount?: number
  updatedAt?: string
}

export interface RagHit {
  chunkId: string
  documentId: string
  documentTitle: string
  sectionTitle: string | null
  category: string
  audience: string
  content: string
  score: number
  vectorScore: number
  keywordScore: number
  mode: 'HYBRID' | 'KEYWORD'
}

export interface AgentTraceItem {
  id: string
  sessionId?: string | null
  audience: string
  userMessage?: string | null
  model: string
  temperature: number
  ragHits?: any
  toolCalls?: any
  guardrailFlags: string[]
  totalLatencyMs: number
  fallbackUsed: boolean
  status: string
  errorMessage?: string | null
  createdAt: string
}

export async function fetchKnowledgeDocs(): Promise<KnowledgeDoc[]> {
  const res = await apiClient.get<KnowledgeDoc[]>('/admin/knowledge')
  if (!res.success) throw new Error(res.error?.message || 'Failed to load knowledge documents')
  return Array.isArray(res.data) ? res.data : []
}

export async function createKnowledgeDoc(payload: {
  title: string
  audience: string
  category: string
  content: string
}): Promise<KnowledgeDoc> {
  const res = await apiClient.post<KnowledgeDoc>('/admin/knowledge', payload)
  if (!res.success) throw new Error(res.error?.message || 'Failed to create knowledge document')
  return res.data!
}

export async function deleteKnowledgeDoc(id: string): Promise<void> {
  const res = await apiClient.delete(`/admin/knowledge/${id}`)
  if (!res.success) throw new Error(res.error?.message || 'Failed to delete knowledge document')
}

export async function syncPlatformKnowledge(): Promise<{
  documentsSynced: number
  totalChunks: number
  totalEmbedded: number
  embeddingsActive: boolean
}> {
  const res = await apiClient.post<any>('/admin/knowledge/sync', {})
  if (!res.success) throw new Error(res.error?.message || 'Failed to sync knowledge base')
  return res.data
}

export async function testRagSearch(
  query: string,
  audience = 'CUSTOMER',
  topK = 5,
): Promise<{ count: number; hits: RagHit[] }> {
  const res = await apiClient.post<any>('/admin/knowledge/test-search', { query, audience, topK })
  if (!res.success) throw new Error(res.error?.message || 'RAG test search failed')
  return res.data || { count: 0, hits: [] }
}

export async function fetchAgentTraces(params?: {
  audience?: string
  limit?: number
}): Promise<{
  summary: { total: number; fallbackCount: number; blockedCount: number; avgLatencyMs: number }
  traces: AgentTraceItem[]
}> {
  const res = await apiClient.get<any>('/admin/agent-traces', params)
  if (!res.success) throw new Error(res.error?.message || 'Failed to load agent traces')
  return res.data || { summary: { total: 0, fallbackCount: 0, blockedCount: 0, avgLatencyMs: 0 }, traces: [] }
}

export async function sendAdminCopilotMessage(
  message: string,
  sessionId?: string,
): Promise<{
  sessionId: string
  reply: string
  ragSources?: any[]
  fallbackUsed?: boolean
  traceId?: string
}> {
  const res = await apiClient.post<any>('/admin/copilot/chat', { message, sessionId })
  if (!res.success) throw new Error(res.error?.message || 'Copilot request failed')
  return res.data
}

export async function fetchMcpInfo(): Promise<any> {
  const res = await apiClient.get<any>('/mcp/info')
  return res.success ? res.data : null
}
