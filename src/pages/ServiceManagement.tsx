import React, { useState, useEffect } from 'react'
import {
  Plus,
  MoreVertical,
  CheckCircle,
  XCircle,
  Loader2,
  HelpCircle,
  Trash2,
  Edit3,
  Sparkles,
  Clock,
  UtensilsCrossed
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import apiClient from '../services/apiClient'
import {
  fetchHelpCards,
  createHelpCard,
  updateHelpCard,
  toggleHelpCardStatus,
  deleteHelpCard,
  type AdminHelpCard
} from '../services/gyorsApi'

// Define types based on backend models
interface ServiceCategory {
  id: string
  name: string
  icon: string
  active: boolean
  _count?: {
    items: number
  }
}

export interface ServiceDurationOption {
  minutes: number
  label: string
  price: number | string
  originalPrice?: number | string
  peopleText?: string
  dishesText?: string
  isSoldOut?: boolean
}

interface ServiceItem {
  id: string
  name: string
  description: string
  price: number | string
  categoryId: string
  category?: ServiceCategory
  durationMinutes: number
  imageUrl?: string
  durations?: ServiceDurationOption[]
}

const getFullImageUrl = (url?: string) => {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url
  const apiUrl = import.meta.env.VITE_API_URL || 'https://backend-311476989793.asia-south1.run.app/api'
  const backendOrigin = apiUrl.replace(/\/api\/?$/, '')
  return `${backendOrigin}${url.startsWith('/') ? '' : '/'}${url}`
}

const parseActivityItems = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    } catch {}
  }
  return []
}

const getActivityLabel = (item: any): string => {
  if (!item) return ''
  if (typeof item === 'string') return item.trim()
  if (typeof item === 'object') {
    return (item.title || item.name || item.text || item.description || '').trim()
  }
  return String(item).trim()
}

export default function ServiceManagement() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([])
  const [helpCards, setHelpCards] = useState<AdminHelpCard[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'categories' | 'items' | 'helpcards'>('categories')

  // Modal states
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [showItemModal, setShowItemModal] = useState(false)
  const [showHelpCardModal, setShowHelpCardModal] = useState(false)

  // Form states
  const [newCategory, setNewCategory] = useState({ name: '', icon: 'briefcase', active: true })
  
  // Track editing service item & help card
  const [editingItem, setEditingItem] = useState<ServiceItem | null>(null)
  const [editingHelpCard, setEditingHelpCard] = useState<AdminHelpCard | null>(null)

  const [helpCardForm, setHelpCardForm] = useState({
    serviceItemId: '',
    title: '',
    description: '',
    imageUrl: '',
    coveredActivitiesText: '',
    excludedActivitiesText: '',
    dosText: '',
    dontsText: '',
    isActive: true,
  })
  
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    price: '',
    categoryId: '',
    durationMinutes: 60,
    imageUrl: '',
    durations: [] as ServiceDurationOption[]
  })

  useEffect(() => {
    fetchData()
  }, [])

  const loadHelpCards = async () => {
    try {
      const cards = await fetchHelpCards(true)
      setHelpCards(cards)
    } catch (err) {
      console.error('Error fetching help cards:', err)
    }
  }

  const fetchData = async () => {
    setIsLoading(true)
    try {
      const catResponse = await apiClient.get<ServiceCategory[]>('/admin/service-categories')
      if (catResponse.success && catResponse.data) {
        setCategories(catResponse.data)
      }

      const itemResponse = await apiClient.get<ServiceItem[]>('/admin/service-items')
      if (itemResponse.success && itemResponse.data) {
        setServiceItems(itemResponse.data)
      }

      await loadHelpCards()
    } catch (error) {
      console.error('Error fetching service data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleEditHelpCard = (card: AdminHelpCard) => {
    setEditingHelpCard(card)
    const extractText = (val: any) => {
      const arr = parseActivityItems(val)
      return arr.map((item: any) => getActivityLabel(item)).filter(Boolean).join('\n')
    }

    setHelpCardForm({
      serviceItemId: card.serviceItemId || '',
      title: card.title || '',
      description: card.description || '',
      imageUrl: card.imageUrl || '',
      coveredActivitiesText: extractText(card.coveredActivities),
      excludedActivitiesText: extractText(card.excludedActivities),
      dosText: extractText(card.dos),
      dontsText: extractText(card.donts),
      isActive: card.isActive ?? true,
    })
    setShowHelpCardModal(true)
  }

  const handleCloseHelpCardModal = () => {
    setShowHelpCardModal(false)
    setEditingHelpCard(null)
    setHelpCardForm({
      serviceItemId: '',
      title: '',
      description: '',
      imageUrl: '',
      coveredActivitiesText: '',
      excludedActivitiesText: '',
      dosText: '',
      dontsText: '',
      isActive: true,
    })
  }

  const handleSaveHelpCard = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const parseLines = (text: string) => text.split('\n').map(s => s.trim()).filter(Boolean)
      
      const existingCovered = editingHelpCard ? parseActivityItems(editingHelpCard.coveredActivities) : []
      const existingExcluded = editingHelpCard ? parseActivityItems(editingHelpCard.excludedActivities) : []

      const covered = parseLines(helpCardForm.coveredActivitiesText).map((line, idx) => {
        const found = existingCovered.find((ex: any) => getActivityLabel(ex) === line) || existingCovered[idx]
        return {
          title: line,
          imageUrl: found && typeof found === 'object' && found.imageUrl ? found.imageUrl : ''
        }
      })

      const excluded = parseLines(helpCardForm.excludedActivitiesText).map((line, idx) => {
        const found = existingExcluded.find((ex: any) => getActivityLabel(ex) === line) || existingExcluded[idx]
        return {
          title: line,
          imageUrl: found && typeof found === 'object' && found.imageUrl ? found.imageUrl : ''
        }
      })

      const payload = {
        serviceItemId: helpCardForm.serviceItemId || undefined,
        title: helpCardForm.title.trim(),
        description: helpCardForm.description.trim(),
        imageUrl: helpCardForm.imageUrl || undefined,
        coveredActivities: covered,
        excludedActivities: excluded,
        dos: parseLines(helpCardForm.dosText),
        donts: parseLines(helpCardForm.dontsText),
        isActive: helpCardForm.isActive,
      }

      if (editingHelpCard) {
        await updateHelpCard(editingHelpCard.id, payload)
      } else {
        await createHelpCard(payload)
      }
      handleCloseHelpCardModal()
      loadHelpCards()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save help card')
    }
  }

  const handleToggleHelpCardStatus = async (id: string, currentActive: boolean) => {
    try {
      await toggleHelpCardStatus(id, !currentActive)
      loadHelpCards()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update help card status')
    }
  }

  const handleDeleteHelpCard = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this Help Card?')) return
    try {
      await deleteHelpCard(id)
      loadHelpCards()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete help card')
    }
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await apiClient.post('/admin/service-categories', newCategory)
      if (response.success) {
        setShowCategoryModal(false)
        setNewCategory({ name: '', icon: 'briefcase', active: true })
        fetchData()
      }
    } catch (error) {
      console.error('Error creating category:', error)
    }
  }

  const handleEditItem = (item: ServiceItem) => {
    setEditingItem(item)
    let parsedDurations: ServiceDurationOption[] = []
    if (Array.isArray(item.durations)) {
      parsedDurations = item.durations
    } else if (typeof item.durations === 'string') {
      try {
        parsedDurations = JSON.parse(item.durations)
      } catch (e) {
        console.error('Failed to parse durations:', e)
      }
    }

    setNewItem({
      name: item.name,
      description: item.description,
      price: item.price.toString(),
      categoryId: item.categoryId,
      durationMinutes: item.durationMinutes,
      imageUrl: item.imageUrl || '',
      durations: parsedDurations
    })
    setShowItemModal(true)
  }

  const handleCloseItemModal = () => {
    setShowItemModal(false)
    setEditingItem(null)
    setNewItem({
      name: '',
      description: '',
      price: '',
      categoryId: '',
      durationMinutes: 60,
      imageUrl: '',
      durations: []
    })
  }

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const sanitizedDurations = (newItem.durations || []).map(d => ({
        minutes: Number(d.minutes),
        label: (d.label || '').trim() || `${d.minutes} min`,
        price: Number(d.price) || 0,
        originalPrice: d.originalPrice != null && Number(d.originalPrice) > 0 ? Number(d.originalPrice) : undefined,
        peopleText: (d.peopleText || '').trim() || undefined,
        dishesText: (d.dishesText || '').trim() || undefined,
        isSoldOut: d.isSoldOut === true,
      }))

      const payload = {
        ...newItem,
        price: parseFloat(newItem.price as string),
        durations: sanitizedDurations
      }

      let response
      if (editingItem) {
        response = await apiClient.patch(`/admin/service-items/${editingItem.id}`, payload)
      } else {
        response = await apiClient.post('/admin/service-items', payload)
      }

      if (response.success) {
        handleCloseItemModal()
        fetchData()
      }
    } catch (error) {
      console.error('Error saving service item:', error)
    }
  }

  const handleAddDurationPreset = (minutes: number, label: string) => {
    const baseP = parseFloat(newItem.price as string) || 299
    const baseMins = newItem.durationMinutes || 60
    const calculatedPrice = Math.round((baseP / baseMins) * minutes)

    const exists = (newItem.durations || []).some(d => d.minutes === minutes)
    if (exists) {
      alert(`Duration "${label}" (${minutes} min) is already in the list.`)
      return
    }

    const updated = [
      ...(newItem.durations || []),
      { minutes, label, price: calculatedPrice }
    ].sort((a, b) => a.minutes - b.minutes)

    setNewItem({ ...newItem, durations: updated })
  }

  const handleAutoGenerateTiers = () => {
    const baseP = parseFloat(newItem.price as string) || 299
    const baseMins = newItem.durationMinutes || 60
    const calc = (mins: number) => Math.round((baseP / baseMins) * mins)

    const tiers: ServiceDurationOption[] = [
      { minutes: 60, label: '60 min', price: calc(60) },
      { minutes: 90, label: '90 min', price: calc(90) },
      { minutes: 120, label: '2 hrs', price: calc(120) },
      { minutes: 150, label: '2.5 hrs', price: calc(150) },
      { minutes: 180, label: '3 hrs', price: calc(180) },
      { minutes: 210, label: '3.5 hrs', price: calc(210) },
      { minutes: 240, label: '4 hrs', price: calc(240) },
    ]

    setNewItem({ ...newItem, durations: tiers })
  }

  const handleAutoGenerateCookTiers = () => {
    const cookTiers: ServiceDurationOption[] = [
      { minutes: 60, label: '60 min', price: 99, originalPrice: 299, peopleText: '1-2', dishesText: '2', isSoldOut: false },
      { minutes: 90, label: '90 min', price: 159, originalPrice: 449, peopleText: '2-3', dishesText: '2', isSoldOut: false },
      { minutes: 120, label: '2 hrs', price: 209, originalPrice: 599, peopleText: '4-5', dishesText: '3', isSoldOut: false },
      { minutes: 150, label: '2.5 hrs', price: 259, originalPrice: 749, peopleText: '5-6', dishesText: '3', isSoldOut: false },
      { minutes: 180, label: '3 hrs', price: 309, originalPrice: 899, peopleText: '6-7', dishesText: '4', isSoldOut: false },
      { minutes: 210, label: '3.5 hrs', price: 359, originalPrice: 999, peopleText: '6-7', dishesText: '4', isSoldOut: true },
      { minutes: 240, label: '4 hrs', price: 409, originalPrice: 1099, peopleText: '7-8', dishesText: '5', isSoldOut: true },
    ]
    setNewItem({ ...newItem, durations: cookTiers })
  }

  const handleUpdateDurationTier = (index: number, field: keyof ServiceDurationOption, value: any) => {
    const updated = [...(newItem.durations || [])]
    updated[index] = { ...updated[index], [field]: value }
    setNewItem({ ...newItem, durations: updated })
  }

  const handleRemoveDurationTier = (index: number) => {
    const updated = (newItem.durations || []).filter((_, i) => i !== index)
    setNewItem({ ...newItem, durations: updated })
  }

  const handleAddCustomDuration = () => {
    const currentCount = (newItem.durations || []).length
    const nextMins = currentCount > 0 ? (newItem.durations[currentCount - 1].minutes + 30) : 60
    const nextLabel = nextMins >= 60 && nextMins % 60 === 0 
      ? `${nextMins / 60} hrs` 
      : nextMins >= 60 
        ? `${(nextMins / 60).toFixed(1)} hrs` 
        : `${nextMins} min`
    const baseP = parseFloat(newItem.price as string) || 299
    const baseMins = newItem.durationMinutes || 60
    const price = Math.round((baseP / baseMins) * nextMins)

    const updated = [
      ...(newItem.durations || []),
      { minutes: nextMins, label: nextLabel, price }
    ]
    setNewItem({ ...newItem, durations: updated })
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Service Catalog</h1>
          <p className="text-gray-500">Manage your service categories and individual offerings</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowCategoryModal(true)}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3.5 py-2 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            <Plus size={18} />
            Add Category
          </button>
          <button
            onClick={() => setShowItemModal(true)}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3.5 py-2 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            <Plus size={18} />
            Add Service Item
          </button>
          <button
            onClick={() => {
              setEditingHelpCard(null)
              setHelpCardForm({
                serviceItemId: '',
                title: '',
                description: '',
                imageUrl: '',
                coveredActivitiesText: '',
                excludedActivitiesText: '',
                dosText: '',
                dontsText: '',
                isActive: true,
              })
              setShowHelpCardModal(true)
            }}
            className="flex items-center gap-2 bg-black text-white px-3.5 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
          >
            <Sparkles size={18} className="text-yellow-400" />
            Add Help Card
          </button>

          <button
            onClick={() => navigate('/cook-menu')}
            className="flex items-center gap-2 bg-purple-700 text-white px-3.5 py-2 rounded-lg hover:bg-purple-800 transition-colors text-sm font-medium shadow-sm"
          >
            <UtensilsCrossed size={18} />
            Cook Menu Items
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('categories')}
            className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'categories'
              ? 'border-black text-black'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            Categories ({categories.length})
          </button>
          <button
            onClick={() => setActiveTab('items')}
            className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'items'
              ? 'border-black text-black'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            Service Items ({serviceItems.length})
          </button>
          <button
            onClick={() => setActiveTab('helpcards')}
            className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-1.5 ${activeTab === 'helpcards'
              ? 'border-black text-black'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            <HelpCircle size={16} />
            One Help (Who Can Do It All) ({helpCards.length})
          </button>
        </nav>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      ) : activeTab === 'categories' ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Category Name</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Icon</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="text-sm font-medium text-gray-900">{cat.name}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-gray-500">{cat.icon}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${cat.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                      {cat.active ? <CheckCircle size={12} /> : <XCircle size={12} />}
                      {cat.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="text-gray-400 hover:text-gray-600 transition-colors">
                      <MoreVertical size={20} />
                    </button>
                  </td>
                </tr>
              ))}
              {categories.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                    No categories found. Create one to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : activeTab === 'items' ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Service Name</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Price</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Duration</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {serviceItems.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {item.imageUrl ? (
                        <img 
                          src={item.imageUrl} 
                          alt={item.name} 
                          className="w-10 h-10 rounded-lg object-cover border border-gray-100 bg-gray-50"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-center text-lg">
                          🛠️
                        </div>
                      )}
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-gray-900">{item.name}</span>
                        <span className="text-xs text-gray-500 truncate max-w-xs">{item.description}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-gray-500">{item.category?.name || 'N/A'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-gray-900">₹{item.price}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-gray-800">{item.durationMinutes} min base</span>
                      {(() => {
                        let count = 0
                        if (Array.isArray(item.durations)) count = item.durations.length
                        else if (typeof item.durations === 'string') {
                          try { count = JSON.parse(item.durations).length } catch (e) {}
                        }
                        return count > 0 ? (
                          <span className="inline-block mt-1 text-[11px] px-2 py-0.5 bg-purple-50 text-purple-700 rounded-md font-semibold border border-purple-200 w-fit">
                            ⚡ {count} duration rates
                          </span>
                        ) : (
                          <span className="text-[11px] text-gray-400 mt-0.5">Single rate</span>
                        )
                      })()}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => handleEditItem(item)}
                      className="text-black font-semibold hover:text-gray-600 transition-colors text-sm px-3 py-1.5 border border-gray-200 rounded-lg bg-white hover:bg-gray-50"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {serviceItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    No service items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Help Cards (Who Can Do It All) Grid View */
        <div className="space-y-6">
          {!Array.isArray(helpCards) || helpCards.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
              <HelpCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-900 mb-1">No Help Cards Created Yet</h3>
              <p className="text-gray-500 text-sm max-w-md mx-auto mb-6">
                Create "One Help Who Can Do It All" cards to detail covered activities, excluded activities, do's & don'ts linked directly to service items.
              </p>
              <button
                onClick={() => {
                  setEditingHelpCard(null)
                  setHelpCardForm({
                    serviceItemId: '',
                    title: '',
                    description: '',
                    imageUrl: '',
                    coveredActivitiesText: '',
                    excludedActivitiesText: '',
                    dosText: '',
                    dontsText: '',
                    isActive: true,
                  })
                  setShowHelpCardModal(true)
                }}
                className="inline-flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
              >
                <Plus size={18} /> Add First Help Card
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {helpCards.map((card) => {
                const covered = parseActivityItems(card.coveredActivities)
                const excluded = parseActivityItems(card.excludedActivities)
                const dos = parseActivityItems(card.dos)
                const donts = parseActivityItems(card.donts)

                const linkedServiceName =
                  card.serviceItem?.name ||
                  serviceItems.find((s) => s.id === card.serviceItemId)?.name ||
                  'All Services'

                return (
                  <div key={card.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                    {/* Header Image & Badge */}
                    <div className="relative h-44 bg-gray-100 border-b border-gray-100">
                      {card.imageUrl ? (
                        <img
                          src={getFullImageUrl(card.imageUrl)}
                          alt={card.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            ;(e.target as HTMLElement).style.display = 'none'
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 bg-gray-50">
                          <HelpCircle size={40} />
                          <span className="text-xs mt-1 font-medium">No Image</span>
                        </div>
                      )}
                      
                      {/* Active Status Badge */}
                      <button
                        onClick={() => handleToggleHelpCardStatus(card.id, card.isActive)}
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm transition ${
                          card.isActive ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-800 text-gray-200 hover:bg-black'
                        }`}
                      >
                        {card.isActive ? 'Active' : 'Disabled'}
                      </button>

                      {/* Linked Service Item Badge */}
                      <div className="absolute bottom-3 left-3 bg-black/80 backdrop-blur-sm text-white px-3 py-1 rounded-md text-xs font-semibold max-w-[85%] truncate">
                        🏷️ {linkedServiceName}
                      </div>
                    </div>

                    {/* Card Body Content */}
                    <div className="p-5 flex-1 space-y-4">
                      <div>
                        <h3 className="font-bold text-gray-900 text-lg leading-snug">{card.title}</h3>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{card.description}</p>
                      </div>

                      {/* Covered Activities Preview */}
                      {covered.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-green-700 mb-1.5 flex items-center gap-1">
                            <CheckCircle size={12} /> Covered ({covered.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {covered.slice(0, 3).map((act, i) => {
                              const label = getActivityLabel(act)
                              if (!label) return null
                              return (
                                <span key={i} className="bg-green-50 text-green-800 text-xs px-2 py-0.5 rounded border border-green-200">
                                  {label}
                                </span>
                              )
                            })}
                            {covered.length > 3 && (
                              <span className="text-xs text-gray-400 self-center">+{covered.length - 3} more</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Excluded Activities Preview */}
                      {excluded.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 mb-1.5 flex items-center gap-1">
                            <XCircle size={12} /> Excluded ({excluded.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {excluded.slice(0, 3).map((act, i) => {
                              const label = getActivityLabel(act)
                              if (!label) return null
                              return (
                                <span key={i} className="bg-red-50 text-red-800 text-xs px-2 py-0.5 rounded border border-red-200">
                                  {label}
                                </span>
                              )
                            })}
                            {excluded.length > 3 && (
                              <span className="text-xs text-gray-400 self-center">+{excluded.length - 3} more</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Do's & Don'ts Counts */}
                      {(dos.length > 0 || donts.length > 0) && (
                        <div className="flex gap-4 pt-2 border-t border-gray-100 text-xs text-gray-600">
                          <span>👍 <strong>{dos.length}</strong> Do&apos;s</span>
                          <span>👎 <strong>{donts.length}</strong> Don&apos;ts</span>
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                      <button
                        onClick={() => handleEditHelpCard(card)}
                        className="text-xs font-bold text-gray-700 hover:text-black flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-200 bg-white hover:bg-gray-100 transition"
                      >
                        <Edit3 size={14} /> Edit Card
                      </button>

                      <button
                        onClick={() => handleDeleteHelpCard(card.id)}
                        className="text-xs font-bold text-red-600 hover:text-red-800 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-red-100 bg-red-50 hover:bg-red-100 transition"
                        title="Delete Help Card"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-xl animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h3 className="text-lg font-bold">Add Service Category</h3>
              <button onClick={() => setShowCategoryModal(false)} className="text-gray-400 hover:text-gray-600">
                <XCircle size={24} />
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                  placeholder="e.g. Cleaning, Plumbing"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Icon Identifier</label>
                <input
                  type="text"
                  required
                  value={newCategory.icon}
                  onChange={(e) => setNewCategory({ ...newCategory, icon: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                  placeholder="e.g. cleaning_icon"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="cat-active"
                  checked={newCategory.active}
                  onChange={(e) => setNewCategory({ ...newCategory, active: e.target.checked })}
                  className="w-4 h-4 text-black border-gray-300 rounded focus:ring-black"
                />
                <label htmlFor="cat-active" className="text-sm text-gray-700">Active and visible to customers</label>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Service Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200 flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{editingItem ? 'Edit Service Item' : 'Add Service Item'}</h3>
                <p className="text-xs text-gray-500">Configure service details and dynamic duration rates</p>
              </div>
              <button onClick={handleCloseItemModal} className="text-gray-400 hover:text-gray-600">
                <XCircle size={24} />
              </button>
            </div>
            <form onSubmit={handleCreateItem} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Service Name</label>
                <input
                  type="text"
                  required
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                  placeholder="e.g. Full House Deep Cleaning"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  required
                  value={newItem.categoryId}
                  onChange={(e) => setNewItem({ ...newItem, categoryId: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all appearance-none"
                >
                  <option value="">Select Category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Base Price (₹)</label>
                  <input
                    type="number"
                    required
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                    placeholder="499"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Base Duration (min)</label>
                  <input
                    type="number"
                    required
                    value={newItem.durationMinutes}
                    onChange={(e) => setNewItem({ ...newItem, durationMinutes: parseInt(e.target.value) || 60 })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                    placeholder="60"
                  />
                </div>
              </div>

              {/* Dynamic Service Durations & Rates (Visible to Customer) */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-black" />
                    <span className="text-sm font-bold text-gray-900">Service Duration Options & Rates</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoGenerateCookTiers}
                      className="text-xs bg-pink-50 text-pink-700 hover:bg-pink-100 border border-pink-200 px-3 py-1 rounded-md font-semibold transition shadow-sm"
                      title="Apply Cook screenshot 7-tier schedule configuration (People, Dishes, Rates, Sold Out)"
                    >
                      🍲 Cook Schedule Preset
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoGenerateTiers}
                      className="text-xs bg-black text-white hover:bg-gray-800 px-3 py-1 rounded-md font-medium transition shadow-sm"
                    >
                      ✨ Auto-Generate All Tiers
                    </button>
                  </div>
                </div>
                <p className="text-xs text-gray-500">
                  Configure how many durations should be displayed to the customer (e.g. 60 min, 90 min, 2 hrs, 2.5 hrs, 3 hrs, 3.5 hrs, 4 hrs) with their specific prices.
                </p>

                {/* Quick Presets */}
                <div>
                  <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">
                    Click to Add Duration Presets:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { minutes: 60, label: '60 min' },
                      { minutes: 90, label: '90 min' },
                      { minutes: 120, label: '2 hrs' },
                      { minutes: 150, label: '2.5 hrs' },
                      { minutes: 180, label: '3 hrs' },
                      { minutes: 210, label: '3.5 hrs' },
                      { minutes: 240, label: '4 hrs' },
                    ].map(preset => {
                      const alreadyAdded = (newItem.durations || []).some(d => d.minutes === preset.minutes)
                      return (
                        <button
                          key={preset.minutes}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => handleAddDurationPreset(preset.minutes, preset.label)}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition ${
                            alreadyAdded 
                              ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                              : 'bg-white text-gray-700 border-gray-300 hover:border-black hover:text-black'
                          }`}
                        >
                          + {preset.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Configured Durations List */}
                <div className="space-y-2 pt-1">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-gray-700">
                      Active Customer Duration Tiers ({newItem.durations?.length || 0})
                    </span>
                    <button
                      type="button"
                      onClick={handleAddCustomDuration}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      <Plus size={13} /> Add Custom Duration
                    </button>
                  </div>

                  {(!newItem.durations || newItem.durations.length === 0) ? (
                    <div className="text-center py-4 bg-white rounded-lg border border-dashed border-gray-300 text-xs text-gray-500">
                      No custom duration tiers added yet. Default single base rate will be shown.
                      <div className="mt-1 text-[11px] text-gray-400">
                        Click preset buttons above or &quot;Auto-Generate All Tiers&quot; to configure multiple duration options for customers!
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {newItem.durations.map((tier, idx) => (
                        <div key={idx} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm space-y-2">
                          <div className="flex items-center gap-2">
                            <div className="w-20">
                              <label className="text-[10px] text-gray-400 font-semibold uppercase block">Minutes</label>
                              <input
                                type="number"
                                required
                                value={tier.minutes}
                                onChange={(e) => handleUpdateDurationTier(idx, 'minutes', parseInt(e.target.value) || 0)}
                                className="w-full px-2 py-1 text-xs border border-gray-200 rounded focus:ring-1 focus:ring-black outline-none"
                                placeholder="60"
                              />
                            </div>
                            <div className="flex-1 min-w-[90px]">
                              <label className="text-[10px] text-gray-400 font-semibold uppercase block">Label</label>
                              <input
                                type="text"
                                required
                                value={tier.label}
                                onChange={(e) => handleUpdateDurationTier(idx, 'label', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-gray-200 rounded focus:ring-1 focus:ring-black outline-none"
                                placeholder="60 min"
                              />
                            </div>
                            <div className="w-20">
                              <label className="text-[10px] text-gray-400 font-semibold uppercase block">Rate (₹)</label>
                              <input
                                type="number"
                                required
                                value={tier.price}
                                onChange={(e) => handleUpdateDurationTier(idx, 'price', parseFloat(e.target.value) || 0)}
                                className="w-full px-2 py-1 text-xs border border-gray-200 rounded font-bold text-gray-900 focus:ring-1 focus:ring-black outline-none"
                                placeholder="99"
                              />
                            </div>
                            <div className="w-20">
                              <label className="text-[10px] text-gray-400 font-semibold uppercase block">Orig ₹</label>
                              <input
                                type="number"
                                value={tier.originalPrice ?? ''}
                                onChange={(e) => handleUpdateDurationTier(idx, 'originalPrice', e.target.value ? parseFloat(e.target.value) : undefined)}
                                className="w-full px-2 py-1 text-xs border border-gray-200 rounded text-gray-500 focus:ring-1 focus:ring-black outline-none"
                                placeholder="299"
                              />
                            </div>
                            <div className="pt-3">
                              <button
                                type="button"
                                onClick={() => handleRemoveDurationTier(idx)}
                                className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition"
                                title="Remove tier"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          {/* Extra Dynamic Metadata: People, Dishes, Sold Out */}
                          <div className="flex items-center gap-3 pt-1 border-t border-gray-100 text-xs">
                            <div className="flex items-center gap-1.5 flex-1">
                              <span className="text-[11px] text-gray-500 font-medium">👤 Person:</span>
                              <input
                                type="text"
                                value={tier.peopleText || ''}
                                onChange={(e) => handleUpdateDurationTier(idx, 'peopleText', e.target.value)}
                                className="flex-1 px-2 py-0.5 text-xs border border-gray-200 rounded focus:ring-1 focus:ring-black outline-none"
                                placeholder="e.g. 1-2, 4-5"
                              />
                            </div>
                            <div className="flex items-center gap-1.5 flex-1">
                              <span className="text-[11px] text-gray-500 font-medium">🍲 Dishes:</span>
                              <input
                                type="text"
                                value={tier.dishesText || ''}
                                onChange={(e) => handleUpdateDurationTier(idx, 'dishesText', e.target.value)}
                                className="flex-1 px-2 py-0.5 text-xs border border-gray-200 rounded focus:ring-1 focus:ring-black outline-none"
                                placeholder="e.g. 2, 3, 4"
                              />
                            </div>
                            <label className="flex items-center gap-1 text-[11px] font-medium text-gray-600 cursor-pointer pl-1">
                              <input
                                type="checkbox"
                                checked={tier.isSoldOut === true}
                                onChange={(e) => handleUpdateDurationTier(idx, 'isSoldOut', e.target.checked)}
                                className="rounded text-pink-600 focus:ring-pink-500"
                              />
                              <span className={tier.isSoldOut ? 'text-red-600 font-semibold' : ''}>Sold Out</span>
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  required
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all resize-none"
                  placeholder="Describe the service details..."
                />
              </div>

              {/* Service Photo Upload Field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Service Photo</label>
                <div className="flex gap-4 items-center">
                  {newItem.imageUrl ? (
                    <div className="relative w-24 h-24 rounded-xl border border-gray-200 overflow-hidden group">
                      <img src={newItem.imageUrl} className="w-full h-full object-cover" alt="Preview" />
                      <button
                        type="button"
                        onClick={() => setNewItem({ ...newItem, imageUrl: '' })}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity font-medium text-xs"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <label className="w-24 h-24 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-400 cursor-pointer flex flex-col items-center justify-center text-gray-400 transition-colors bg-gray-50">
                      <Plus size={20} />
                      <span className="text-[10px] font-semibold mt-1">Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.readAsDataURL(file);
                            reader.onload = (event) => {
                              const dataUrl = event.target?.result as string;
                              if (file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif') || file.type === 'image/webp') {
                                setNewItem({ ...newItem, imageUrl: dataUrl });
                                return;
                              }
                              const img = new Image();
                              img.src = dataUrl;
                              img.onload = () => {
                                const canvas = document.createElement('canvas');
                                const MAX_WIDTH = 800;
                                const MAX_HEIGHT = 600;
                                let width = img.width;
                                let height = img.height;

                                if (width > height) {
                                  if (width > MAX_WIDTH) {
                                    height *= MAX_WIDTH / width;
                                    width = MAX_WIDTH;
                                  }
                                } else {
                                  if (height > MAX_HEIGHT) {
                                    width *= MAX_HEIGHT / height;
                                    height = MAX_HEIGHT;
                                  }
                                }

                                canvas.width = width;
                                canvas.height = height;
                                const ctx = canvas.getContext('2d');
                                ctx?.drawImage(img, 0, 0, width, height);

                                // Compress to 70% quality JPEG
                                const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
                                setNewItem({ ...newItem, imageUrl: compressedDataUrl });
                              };
                            };
                          }
                        }}
                      />
                    </label>
                  )}
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Or paste an Image URL here..."
                      value={newItem.imageUrl}
                      onChange={(e) => setNewItem({ ...newItem, imageUrl: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all text-xs"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">
                      Supports JPEG, PNG, or Data URL.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={handleCloseItemModal}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  {editingItem ? 'Save Changes' : 'Create Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Help Card Create / Edit Modal */}
      {showHelpCardModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-900 text-white">
              <div className="flex items-center gap-2">
                <Sparkles size={20} className="text-yellow-400" />
                <h3 className="text-lg font-bold">
                  {editingHelpCard ? 'Edit One Help (Who Can Do It All) Card' : 'Add One Help (Who Can Do It All) Card'}
                </h3>
              </div>
              <button onClick={handleCloseHelpCardModal} className="text-gray-400 hover:text-white transition">
                <XCircle size={22} />
              </button>
            </div>

            <form onSubmit={handleSaveHelpCard} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Service Item Selector (Referential Integrity!) */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Select Service Item <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={helpCardForm.serviceItemId}
                  onChange={(e) => setHelpCardForm({ ...helpCardForm, serviceItemId: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all text-sm font-medium"
                >
                  <option value="">-- Choose Service Item from Dropdown --</option>
                  {serviceItems.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.category?.name || 'General'}) - ₹{item.price}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Connects this Help Card with strict referential integrity to the chosen Service Item.
                </p>
              </div>

              {/* Card Title & Status Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-800 mb-1">
                    Card Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={helpCardForm.title}
                    onChange={(e) => setHelpCardForm({ ...helpCardForm, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all text-sm"
                    placeholder="e.g. What is covered in House Cleaning"
                  />
                </div>
                <div className="flex items-end mb-1">
                  <label className="flex items-center gap-2 cursor-pointer bg-gray-50 p-2.5 rounded-lg border border-gray-200 w-full">
                    <input
                      type="checkbox"
                      checked={helpCardForm.isActive}
                      onChange={(e) => setHelpCardForm({ ...helpCardForm, isActive: e.target.checked })}
                      className="w-4 h-4 text-black border-gray-300 rounded focus:ring-black"
                    />
                    <span className="text-xs font-semibold text-gray-800">Card Active & Visible</span>
                  </label>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={helpCardForm.description}
                  onChange={(e) => setHelpCardForm({ ...helpCardForm, description: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all text-sm"
                  placeholder="Overview of what professional does in this service..."
                />
              </div>

              {/* Photo Upload (Saved to imageUrl column like Banner table) */}
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Card Photo / Image (Saved to imageUrl)
                </label>
                <div className="flex gap-4 items-center">
                  {helpCardForm.imageUrl ? (
                    <div className="relative w-28 h-28 rounded-xl border border-gray-200 overflow-hidden group">
                      <img src={helpCardForm.imageUrl} className="w-full h-full object-cover" alt="Preview" />
                      <button
                        type="button"
                        onClick={() => setHelpCardForm({ ...helpCardForm, imageUrl: '' })}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity font-medium text-xs"
                      >
                        Remove Photo
                      </button>
                    </div>
                  ) : (
                    <label className="w-28 h-28 rounded-xl border-2 border-dashed border-gray-300 hover:border-gray-500 cursor-pointer flex flex-col items-center justify-center text-gray-400 transition-colors bg-gray-50">
                      <Plus size={24} />
                      <span className="text-xs font-semibold mt-1">Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.readAsDataURL(file);
                            reader.onload = (event) => {
                              const img = new Image();
                              img.src = event.target?.result as string;
                              img.onload = () => {
                                const canvas = document.createElement('canvas');
                                const MAX_WIDTH = 800;
                                const MAX_HEIGHT = 600;
                                let width = img.width;
                                let height = img.height;

                                if (width > height) {
                                  if (width > MAX_WIDTH) {
                                    height *= MAX_WIDTH / width;
                                    width = MAX_WIDTH;
                                  }
                                } else {
                                  if (height > MAX_HEIGHT) {
                                    width *= MAX_HEIGHT / height;
                                    height = MAX_HEIGHT;
                                  }
                                }

                                canvas.width = width;
                                canvas.height = height;
                                const ctx = canvas.getContext('2d');
                                ctx?.drawImage(img, 0, 0, width, height);

                                // Compress to JPEG data URL (Saved to imageUrl like Banner table)
                                if (file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif') || file.type === 'image/webp') {
                                  setHelpCardForm({ ...helpCardForm, imageUrl: event.target?.result as string });
                                  return;
                                }
                                const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
                                setHelpCardForm({ ...helpCardForm, imageUrl: compressedDataUrl });
                              };
                            };
                          }
                        }}
                      />
                    </label>
                  )}
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Or paste an Image URL here..."
                      value={helpCardForm.imageUrl}
                      onChange={(e) => setHelpCardForm({ ...helpCardForm, imageUrl: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black outline-none transition-all text-xs"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Uploaded photo will be stored in the <code>imageUrl</code> column like the Banner table.
                    </p>
                  </div>
                </div>
              </div>

              {/* Covered & Excluded Activities Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-green-800 uppercase tracking-wider mb-1">
                    Covered Activities (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={helpCardForm.coveredActivitiesText}
                    onChange={(e) => setHelpCardForm({ ...helpCardForm, coveredActivitiesText: e.target.value })}
                    className="w-full px-3 py-2 border border-green-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition-all text-xs font-mono bg-green-50/30"
                    placeholder="Floor mopping and sweeping&#10;Bathroom deep sanitization&#10;Kitchen counter wipe"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-red-700 uppercase tracking-wider mb-1">
                    Excluded Activities (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={helpCardForm.excludedActivitiesText}
                    onChange={(e) => setHelpCardForm({ ...helpCardForm, excludedActivitiesText: e.target.value })}
                    className="w-full px-3 py-2 border border-red-200 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all text-xs font-mono bg-red-50/30"
                    placeholder="Washing external windows above 2nd floor&#10;Heavy furniture moving&#10;Paint stain removal"
                  />
                </div>
              </div>

              {/* Do's & Don'ts Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-blue-800 uppercase tracking-wider mb-1">
                    Do's for Customer & Operator (One per line)
                  </label>
                  <textarea
                    rows={3}
                    value={helpCardForm.dosText}
                    onChange={(e) => setHelpCardForm({ ...helpCardForm, dosText: e.target.value })}
                    className="w-full px-3 py-2 border border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-xs font-mono bg-blue-50/30"
                    placeholder="Keep electricity & water supply active&#10;Verify OTP before job start"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1">
                    Don'ts (One per line)
                  </label>
                  <textarea
                    rows={3}
                    value={helpCardForm.dontsText}
                    onChange={(e) => setHelpCardForm({ ...helpCardForm, dontsText: e.target.value })}
                    className="w-full px-3 py-2 border border-orange-200 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none transition-all text-xs font-mono bg-orange-50/30"
                    placeholder="Do not offer cash payments directly to provider&#10;Do not share OTP before provider arrival"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex gap-3">
                <button
                  type="button"
                  onClick={handleCloseHelpCardModal}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
                >
                  {editingHelpCard ? 'Update Help Card' : 'Create Help Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

