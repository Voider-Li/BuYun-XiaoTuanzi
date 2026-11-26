import { defineStore } from 'pinia'
import { http } from '../api/client'
import { isDarkMode, revealTheme, setTheme } from '../composables/useThemeTransition'

export type Gender = 'male' | 'female'

export interface Person {
  id?: string
  name: string
  gender: Gender
  relation?: string
  calendarType: 'solar' | 'lunar'
  leapMonth?: boolean
  birth: { year: number; month: number; day: number; hour: number; minute: number }
  birthPlace?: string
  longitude?: number | null
  birthTimeKnown?: boolean
  note?: string
  createdAt?: string
  updatedAt?: string
}

export type ThemeMode = 'dark' | 'light' | 'auto'

export interface Settings {
  ui: { theme: ThemeMode; fontScale: number; analysisFontScale: number; ziShiSect: number; centralMeridian: number; star: number; motion: number }
  ai: { provider: string; baseURL: string; apiKey: string; model: string; temperature: number; maxTokens: number }
  persona: { name: string; style: string; framework: string; rubric: string; signature: string }
  knowledge: { enabled: boolean; topK: number; embedding: { provider: string; baseURL: string; apiKey: string; model: string } }
  chat?: { sessions: Record<string, any[]> }
  activePersonId: string | null
}

export interface Provider {
  id: string
  name: string
  baseURL: string
  web?: string
  models: string[]
  recommend: string
  keyUrl?: string
  note?: string
  keyOptional?: boolean
}

export const useAppStore = defineStore('app', {
  state: () => ({
    loaded: false,
    bootError: '' as string,
    settings: null as Settings | null,
    people: [] as Person[],
    defaultPersonId: null as string | null,
    activePersonId: null as string | null,
    providers: [] as Provider[],
    embedProviders: [] as Provider[],
    aiReady: false,
    personaDefaults: null as any,
    suggestedQuestions: [] as string[],
    disclaimer: '',
    dataDir: '',
    today: '',
    addDialogOpen: false,
    editing: null as Person | null
  }),
  getters: {
    hasPeople: (s) => s.people.length > 0,
    // 主题按钮的图标和文字要看这个：直接读 classList 不是响应式的，切完不会变
    isDark: (s) => (s.settings ? isDarkMode(s.settings.ui.theme) : false),
    activePerson(s): Person | null {
      return s.people.find((p) => p.id === s.activePersonId) || s.people.find((p) => p.id === s.defaultPersonId) || s.people[0] || null
    },
    personById: (s) => (id: string | null | undefined) => s.people.find((p) => p.id === id) || null
  },
  actions: {
    async bootstrap() {
      try {
        const d: any = await http.get('/bootstrap')
        this.settings = d.settings
        this.people = d.people || []
        this.defaultPersonId = d.defaultPersonId
        this.activePersonId = d.activePersonId
        this.providers = d.providers || []
        this.embedProviders = d.embedProviders || []
        this.aiReady = !!d.aiReady
        this.personaDefaults = d.personaDefaults
        this.suggestedQuestions = d.suggestedQuestions || []
        this.disclaimer = d.disclaimer
        this.dataDir = d.dataDir
        this.today = d.today
        this.loaded = true
        this.applyUi()
      } catch (e: any) {
        this.bootError = e.message || '无法连接本地服务，请先运行 npm run dev:server'
        throw e
      }
    },
    applyUi(animate = false) {
      if (!this.settings) return
      const ui = this.settings.ui
      if (animate) revealTheme(ui.theme || 'dark')
      else setTheme(ui.theme || 'dark')
      document.documentElement.style.setProperty('--fs', String(ui.fontScale || 1))
      document.documentElement.style.setProperty('--by-star-opacity', String((ui.star ?? 80) / 100))
      document.documentElement.dataset.motion = ui.motion === 0 ? 'off' : 'on'
    },
    toggleTheme() {
      if (!this.settings) return
      const dark = !document.documentElement.classList.contains('dark')
      this.settings.ui.theme = dark ? 'dark' : 'light'
      this.applyUi(true)
      this.persist()
    },
    async persist() {
      const d: any = await http.put('/settings', this.settings)
      this.settings = d.settings
      this.aiReady = !!d.aiReady
      this.applyUi(true)
      return d
    },
    setActive(id: string) {
      this.activePersonId = id
      http.post('/active', { personId: id }).catch(() => {})
    },
    async savePerson(payload: Person) {
      const d: any = payload.id ? await http.put(`/people/${payload.id}`, payload) : await http.post('/people', payload)
      this.people = d.people
      if (!payload.id && d.person) {
        this.defaultPersonId = this.defaultPersonId || d.person.id
        this.activePersonId = this.activePersonId || d.person.id
      }
      return d
    },
    async deletePerson(id: string) {
      const d: any = await http.del(`/people/${id}`)
      this.people = d.people
      if (this.activePersonId === id) this.activePersonId = d.people[0]?.id || null
      return d
    },
    async setDefault(id: string) {
      const d: any = await http.post(`/people/${id}/default`)
      this.people = d.people
      this.defaultPersonId = id
      this.activePersonId = id
    }
  }
})
