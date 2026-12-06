import { useState, useEffect, useCallback } from 'react'
import {
  Send,
  Users,
  UserCog,
  Search,
  CheckCircle2,
  AlertCircle,
  Bell,
  Clock,
  RefreshCw,
  Wifi,
  Smartphone,
  RotateCcw,
} from 'lucide-react'
import { apiClient } from '../services/apiClient'

type Audience = 'CUSTOMER' | 'PROVIDER'
type TargetMode = 'ALL' | 'ONLINE_ONLY' | 'SPECIFIC'

interface RecipientItem {
  id: string
  userId: string
  name: string
  phoneNumber: string
  city?: string
  status?: string
  kycStatus?: string
  isOnline?: boolean
  hasPushToken: boolean
}

interface RecipientSummary {
  total: number
  withPushToken: number
  onlineCount: number
}

interface SentCampaign {
  id: string
  audience: Audience
  mode?: string
  category?: string
  title: string
  body: string
  recipientCount: number
  totalTargeted?: number
  pushSent?: number
  pushFailed?: number
  noTokenCount?: number
  sampleRecipients: string[]
  createdAt: string
}

interface SendResult {
  audience: Audience
  mode: TargetMode
  title: string
  totalTargeted: number
  pushSent: number
  pushFailed: number
  noTokenCount: number
  sentAt: string
}

const QUICK_TEMPLATES: Record<Audience, Array<{ label: string; title: string; body: string; category: string }>> = {
  CUSTOMER: [
    {
      label: 'Special Offer',
      title: 'Special Discount on Gyors Services!',
      body: 'Book your next Gyors Help or Gyors Cook session today and save big with our exclusive packs.',
      category: 'PROMO',
    },
    {
      label: 'Service Update',
      title: 'Gyors Service Update',
      body: 'We have added more verified experts in your area for even faster doorstep arrivals!',
      category: 'ANNOUNCEMENT',
    },
    {
      label: 'Weekend Reminder',
      title: 'Relax This Weekend!',
      body: 'Leave the cleaning and cooking to Gyors experts. Schedule your booking in just 30 seconds.',
      category: 'GENERAL',
    },
  ],
  PROVIDER: [
    {
      label: 'Go Online Peak Hours',
      title: 'High Demand in Your Area!',
      body: 'More customer bookings are coming in right now. Stay online in the Gyors Expert app to earn more.',
      category: 'ALERT',
    },
    {
      label: 'Shift / Attendance Reminder',
      title: 'Shift Clock-In Reminder',
      body: 'Please remember to clock in on time and keep your GPS & availability active during your shift.',
      category: 'ANNOUNCEMENT',
    },
    {
      label: 'Payout / Bonus Update',
      title: 'Weekly Incentive Announcement',
      body: 'Complete all assigned jobs with 5-star ratings this week to qualify for bonus incentives!',
      category: 'PROMO',
    },
  ],
}

export default function NotificationManagement() {
  const [audience, setAudience] = useState<Audience>('CUSTOMER')
  const [mode, setMode] = useState<TargetMode>('ALL')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState('GENERAL')

  const [recipients, setRecipients] = useState<RecipientItem[]>([])
  const [summary, setSummary] = useState<RecipientSummary>({ total: 0, withPushToken: 0, onlineCount: 0 })
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set())
  const [loadingRecipients, setLoadingRecipients] = useState(false)

  const [sending, setSending] = useState(false)
  const [sendResult, setSendResult] = useState<SendResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [history, setHistory] = useState<SentCampaign[]>([])
  const [historyFilter, setHistoryFilter] = useState<'ALL' | Audience>('ALL')
  const [loadingHistory, setLoadingHistory] = useState(false)

  const fetchRecipients = useCallback(async (targetAudience: Audience, search = '') => {
    setLoadingRecipients(true)
    try {
      const res = await apiClient.get<{
        summary: RecipientSummary
        recipients: RecipientItem[]
      }>('/admin/notifications/recipients', {
        audience: targetAudience,
        search: search.trim() || undefined,
      })
      if (res.success && res.data) {
        setRecipients(Array.isArray(res.data.recipients) ? res.data.recipients : [])
        setSummary(res.data.summary || { total: 0, withPushToken: 0, onlineCount: 0 })
      }
    } catch (e) {
      console.error('Failed to load recipients:', e)
    } finally {
      setLoadingRecipients(false)
    }
  }, [])

  const fetchHistory = useCallback(async (filter: 'ALL' | Audience) => {
    setLoadingHistory(true)
    try {
      const res = await apiClient.get<SentCampaign[]>('/admin/notifications/history', {
        audience: filter,
      })
      if (res.success && Array.isArray(res.data)) {
        setHistory(res.data)
      }
    } catch (e) {
      console.error('Failed to load sent notification history:', e)
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    setSelectedUserIds(new Set())
    setMode('ALL')
    setSearchQuery('')
    setSendResult(null)
    setErrorMsg(null)
    fetchRecipients(audience)
  }, [audience, fetchRecipients])

  useEffect(() => {
    fetchHistory(historyFilter)
  }, [historyFilter, fetchHistory])

  const filteredRecipients = recipients.filter((r) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      r.name.toLowerCase().includes(q) ||
      r.phoneNumber.toLowerCase().includes(q) ||
      (r.city || '').toLowerCase().includes(q)
    )
  })

  const toggleRecipient = (userId: string) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })
  }

  const selectAllVisible = () => {
    setSelectedUserIds(new Set(filteredRecipients.map((r) => r.userId)))
  }

  const clearSelection = () => {
    setSelectedUserIds(new Set())
  }

  const targetCountPreview =
    mode === 'SPECIFIC'
      ? selectedUserIds.size
      : mode === 'ONLINE_ONLY'
        ? summary.onlineCount
        : summary.total

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSendResult(null)

    if (!title.trim() || !body.trim()) {
      setErrorMsg('Please enter both a notification title and message body.')
      return
    }
    if (mode === 'SPECIFIC' && selectedUserIds.size === 0) {
      setErrorMsg(
        `Please select at least one ${audience === 'CUSTOMER' ? 'customer' : 'service provider'}.`,
      )
      return
    }

    const audienceLabel = audience === 'CUSTOMER' ? 'Customer(s)' : 'Service Provider(s)'
    const confirmed = window.confirm(
      `Send this push notification to ${targetCountPreview} ${audienceLabel}?\n\nTitle: ${title.trim()}`,
    )
    if (!confirmed) return

    setSending(true)
    try {
      const res = await apiClient.post<SendResult>('/admin/notifications/send', {
        audience,
        mode,
        recipientIds: mode === 'SPECIFIC' ? Array.from(selectedUserIds) : undefined,
        title: title.trim(),
        body: body.trim(),
        category,
      })

      if (res.success && res.data) {
        setSendResult(res.data)
        setTitle('')
        setBody('')
        setSelectedUserIds(new Set())
        fetchHistory(historyFilter)
      } else {
        setErrorMsg(res.error?.message || 'Failed to send notification.')
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unexpected error while sending notification.')
    } finally {
      setSending(false)
    }
  }

  const loadFromHistory = (item: SentCampaign) => {
    setAudience(item.audience)
    setTitle(item.title)
    setBody(item.body)
    setSendResult(null)
    setErrorMsg(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const isCustomer = audience === 'CUSTOMER'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Bell className="text-purple-700" size={26} />
            Push Notification Center
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Send targeted push notifications to <strong>Customers</strong> and{' '}
            <strong>Service Providers</strong> separately.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            fetchRecipients(audience, searchQuery)
            fetchHistory(historyFilter)
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <RefreshCw size={16} />
          Refresh Data
        </button>
      </div>

      {/* Separate Audience Switcher Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setAudience('CUSTOMER')}
          className={`flex items-center justify-between p-5 rounded-xl border-2 text-left transition-all ${
            isCustomer
              ? 'border-blue-600 bg-blue-50 shadow-sm'
              : 'border-gray-200 bg-white hover:border-gray-300'
          }`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                isCustomer ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-600'
              }`}
            >
              <Users size={24} />
            </div>
            <div>
              <p className="text-base font-bold text-gray-900">Notify Customers</p>
              <p className="text-xs text-gray-600 mt-0.5">
                Send offers, announcements & alerts to Gyors Customer App
              </p>
            </div>
          </div>
          {isCustomer && (
            <span className="px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded-full">
              Active
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAudience('PROVIDER')}
          className={`flex items-center justify-between p-5 rounded-xl border-2 text-left transition-all ${
            !isCustomer
              ? 'border-purple-600 bg-purple-50 shadow-sm'
              : 'border-gray-200 bg-white hover:border-gray-300'
          }`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                !isCustomer ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-600'
              }`}
            >
              <UserCog size={24} />
            </div>
            <div>
              <p className="text-base font-bold text-gray-900">Notify Service Providers</p>
              <p className="text-xs text-gray-600 mt-0.5">
                Send shift reminders, incentives & alerts to Gyors Expert App
              </p>
            </div>
          </div>
          {!isCustomer && (
            <span className="px-2.5 py-1 text-xs font-semibold bg-purple-600 text-white rounded-full">
              Active
            </span>
          )}
        </button>
      </div>

      {/* Audience Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">
              Total {isCustomer ? 'Customers' : 'Service Providers'}
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{summary.total}</p>
          </div>
          {isCustomer ? (
            <Users className="text-blue-500" size={28} />
          ) : (
            <UserCog className="text-purple-500" size={28} />
          )}
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">Push-Enabled Devices</p>
            <p className="text-2xl font-bold text-green-700 mt-1">{summary.withPushToken}</p>
          </div>
          <Smartphone className="text-green-500" size={28} />
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">
              {isCustomer ? 'Targeted Now' : 'Currently Online'}
            </p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">
              {isCustomer ? targetCountPreview : summary.onlineCount}
            </p>
          </div>
          <Wifi className="text-indigo-500" size={28} />
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800">
          <AlertCircle size={20} className="mt-0.5 shrink-0" />
          <div className="text-sm">{errorMsg}</div>
        </div>
      )}

      {sendResult && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-green-50 border border-green-200 text-green-900">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-green-600" />
          <div className="text-sm">
            <p className="font-semibold">
              Notification sent to {sendResult.audience === 'CUSTOMER' ? 'Customers' : 'Service Providers'}!
            </p>
            <p className="mt-1 text-green-800">
              Targeted: <strong>{sendResult.totalTargeted}</strong> &middot; Push Delivered:{' '}
              <strong>{sendResult.pushSent}</strong> &middot; No Device Token:{' '}
              <strong>{sendResult.noTokenCount}</strong>
              {sendResult.pushFailed > 0 ? ` · Failed: ${sendResult.pushFailed}` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Main Composer Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Compose Form */}
        <form
          onSubmit={handleSend}
          className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-gray-900">
              Compose {isCustomer ? 'Customer' : 'Service Provider'} Notification
            </h2>
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                isCustomer ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
              }`}
            >
              Audience: {isCustomer ? 'Customers Only' : 'Providers Only'}
            </span>
          </div>

          {/* Target Mode */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Select Recipients
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode('ALL')}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  mode === 'ALL'
                    ? isCustomer
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                All {isCustomer ? `Customers (${summary.total})` : `Providers (${summary.total})`}
              </button>

              {!isCustomer && (
                <button
                  type="button"
                  onClick={() => setMode('ONLINE_ONLY')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                    mode === 'ONLINE_ONLY'
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Online Providers Only ({summary.onlineCount})
                </button>
              )}

              <button
                type="button"
                onClick={() => setMode('SPECIFIC')}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  mode === 'SPECIFIC'
                    ? isCustomer
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                Select Specific ({selectedUserIds.size} selected)
              </button>
            </div>
          </div>

          {/* Specific Recipient Picker */}
          {mode === 'SPECIFIC' && (
            <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${isCustomer ? 'customer' : 'provider'} by name or phone...`}
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Select All ({filteredRecipients.length})
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-xs font-semibold text-gray-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto divide-y divide-gray-200 bg-white rounded-lg border border-gray-200">
                {loadingRecipients ? (
                  <div className="p-4 text-center text-sm text-gray-500">Loading recipients...</div>
                ) : filteredRecipients.length === 0 ? (
                  <div className="p-4 text-center text-sm text-gray-500">No recipients found.</div>
                ) : (
                  filteredRecipients.map((r) => {
                    const checked = selectedUserIds.has(r.userId)
                    return (
                      <label
                        key={r.userId}
                        className="flex items-center justify-between px-3 py-2.5 hover:bg-gray-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRecipient(r.userId)}
                            className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{r.name}</p>
                            <p className="text-xs text-gray-500">
                              {r.phoneNumber}
                              {r.city ? ` · ${r.city}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isCustomer && r.isOnline && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-700 rounded-full">
                              Online
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${
                              r.hasPushToken
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {r.hasPushToken ? 'Push Ready' : 'No Token'}
                          </span>
                        </div>
                      </label>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* Quick Templates */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">
              Quick Templates
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_TEMPLATES[audience].map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title)
                    setBody(tpl.body)
                    setCategory(tpl.category)
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition-colors"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category & Title */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="GENERAL">General</option>
                <option value="ANNOUNCEMENT">Announcement</option>
                <option value="PROMO">Offer / Promotion</option>
                <option value="ALERT">Important Alert</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Notification Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                placeholder={
                  isCustomer
                    ? 'e.g. Flat 20% Off on Gyors Help Today!'
                    : 'e.g. High Demand Alert — Stay Online!'
                }
                className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Body */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-semibold text-gray-700">
                Message Body <span className="text-red-500">*</span>
              </label>
              <span className="text-xs text-gray-400">{body.length}/300</span>
            </div>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={300}
              placeholder="Write the push notification message that will appear on users' phones..."
              className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={sending || !title.trim() || !body.trim()}
              className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                isCustomer
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              <Send size={16} />
              {sending
                ? 'Sending...'
                : `Send to ${targetCountPreview} ${isCustomer ? 'Customer(s)' : 'Provider(s)'}`}
            </button>
          </div>
        </form>

        {/* Right: Live Mobile Push Preview */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">
              Live Phone Preview
            </h3>
            <div className="rounded-2xl bg-gray-900 p-4 shadow-inner">
              <div className="flex items-center justify-between text-[11px] text-gray-400 mb-3">
                <span>9:41 AM</span>
                <span>5G &middot; 100%</span>
              </div>
              <div className="bg-white rounded-xl p-3.5 shadow-lg">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold text-white ${
                        isCustomer ? 'bg-blue-600' : 'bg-purple-700'
                      }`}
                    >
                      G
                    </div>
                    <span className="text-xs font-semibold text-gray-700">
                      {isCustomer ? 'Gyors' : 'GYORS Expert'}
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-400">now</span>
                </div>
                <p className="text-sm font-bold text-gray-900 break-words">
                  {title.trim() || 'Notification title appears here'}
                </p>
                <p className="text-xs text-gray-600 mt-1 break-words leading-relaxed">
                  {body.trim() ||
                    'Your push notification message preview will update live as you type.'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 p-3.5 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-gray-800">Delivery Notes</p>
            <p>
              &bull; Notifications sent from this tab go{' '}
              <strong>strictly to {isCustomer ? 'Customers' : 'Service Providers'} only</strong>.
            </p>
            <p>
              &bull; Users with an active app login receive instant push alerts via Firebase (FCM) /
              Expo Push.
            </p>
          </div>
        </div>
      </div>

      {/* Sent History Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="p-5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-gray-500" />
            <h2 className="text-base font-bold text-gray-900">Sent Notification History</h2>
          </div>
          <div className="flex items-center gap-2">
            {(['ALL', 'CUSTOMER', 'PROVIDER'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setHistoryFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  historyFilter === f
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {f === 'ALL' ? 'All' : f === 'CUSTOMER' ? 'Customers' : 'Providers'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
                <th className="px-5 py-3">Audience</th>
                <th className="px-5 py-3">Title & Message</th>
                <th className="px-5 py-3">Recipients</th>
                <th className="px-5 py-3">Sent At</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loadingHistory ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-gray-500">
                    Loading history...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-gray-500">
                    No admin notifications sent yet.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          item.audience === 'CUSTOMER'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-purple-100 text-purple-700'
                        }`}
                      >
                        {item.audience === 'CUSTOMER' ? (
                          <Users size={12} />
                        ) : (
                          <UserCog size={12} />
                        )}
                        {item.audience === 'CUSTOMER' ? 'Customer' : 'Provider'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 max-w-md">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-gray-900">{item.title}</p>
                        {item.category && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold uppercase bg-gray-100 text-gray-600 rounded">
                            {item.category}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{item.body}</p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-semibold text-gray-900">
                        {item.totalTargeted ?? item.recipientCount} targeted
                        {item.mode ? ` (${item.mode.replace('_', ' ')})` : ''}
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5">
                        <span className="text-green-700 font-medium">{item.pushSent ?? 0} sent</span>
                        {' · '}
                        <span>{item.noTokenCount ?? 0} no token</span>
                        {(item.pushFailed ?? 0) > 0 && (
                          <span className="text-red-600 font-medium">
                            {' · '}
                            {item.pushFailed} failed
                          </span>
                        )}
                      </p>
                      {item.sampleRecipients?.length > 0 && (
                        <p className="text-xs text-gray-400 truncate max-w-[200px] mt-0.5">
                          {item.sampleRecipients.join(', ')}
                          {(item.totalTargeted ?? item.recipientCount) > item.sampleRecipients.length ? '...' : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-xs text-gray-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => loadFromHistory(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
                      >
                        <RotateCcw size={12} />
                        Reuse
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
