import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('../views/HomeView.vue'), meta: { title: '首页', icon: 'home' } },
  { path: '/analysis', name: 'analysis', component: () => import('../views/AnalysisView.vue'), meta: { title: '命盘分析', icon: 'scroll' } },
  { path: '/synastry', name: 'synastry', component: () => import('../views/SynastryView.vue'), meta: { title: '二人合盘', icon: 'users' } },
  { path: '/chat', name: 'chat', component: () => import('../views/ChatView.vue'), meta: { title: 'AI 聊天', icon: 'message' } },
  { path: '/monthly', name: 'monthly', component: () => import('../views/MonthlyView.vue'), meta: { title: '本月运势', icon: 'calendar' } },
  { path: '/fun', name: 'fun', component: () => import('../views/FunView.vue'), meta: { title: '趣占', icon: 'dices' } },
  { path: '/tarot', name: 'tarot', component: () => import('../views/TarotView.vue'), meta: { title: '塔罗占卜', icon: 'sparkles' } },
  { path: '/people', name: 'people', component: () => import('../views/PeopleView.vue'), meta: { title: '人物管理', icon: 'contact' } },
  { path: '/people/:id/fortune', name: 'person-fortune', component: () => import('../views/PersonFortuneView.vue'), meta: { title: '个人运势', icon: 'contact' } },
  { path: '/settings', name: 'settings', component: () => import('../views/SettingsView.vue'), meta: { title: '设置', icon: 'settings' } },
  { path: '/:pathMatch(.*)*', redirect: { name: 'home' } }
]

export default createRouter({ history: createWebHashHistory(), routes })
