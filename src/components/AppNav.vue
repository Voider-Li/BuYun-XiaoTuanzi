<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '../stores/app'
import IconHome from '~icons/lucide/home'
import IconScroll from '~icons/lucide/scroll-text'
import IconUsers from '~icons/lucide/users'
import IconMessage from '~icons/lucide/message-circle'
import IconCalendar from '~icons/lucide/calendar-days'
import IconDices from '~icons/lucide/dices'
import IconSparkles from '~icons/lucide/sparkles'
import IconContact from '~icons/lucide/contact'
import IconSettings from '~icons/lucide/settings'
import IconSun from '~icons/lucide/sun'
import IconMoon from '~icons/lucide/moon'
import IconGithub from '~icons/simple-icons/github'
import IconQQ from '~icons/simple-icons/qq'
import mascot from '../assets/xiaotuanzi.png'

const store = useAppStore()
const route = useRoute()

const groups = [
  { label: '命理', items: [
    { name: 'home', label: '首页', icon: IconHome },
    { name: 'analysis', label: '命盘分析', icon: IconScroll },
    { name: 'synastry', label: '二人合盘', icon: IconUsers },
    { name: 'monthly', label: '本月运势', icon: IconCalendar }
  ] },
  { label: '闲趣', items: [
    { name: 'chat', label: 'AI 聊天', icon: IconMessage },
    { name: 'fun', label: '趣占', icon: IconDices },
    { name: 'tarot', label: '塔罗占卜', icon: IconSparkles }
  ] }
]
// 底栏之外还要露出人物管理，手机栏一共九项正好三行
const extras = [{ name: 'people', label: '人物管理', icon: IconContact }]
const mobile = [...groups.flatMap((g) => g.items), ...extras, { name: 'settings', label: '设置', icon: IconSettings }]

const isDark = computed(() => store.isDark)
const activeName = computed(() => (route.name === 'person-fortune' ? 'people' : String(route.name || 'home')))
</script>

<template>
  <aside class="by-nav">
    <div class="by-nav__brand">
      <img class="by-nav__mascot" :src="mascot" alt="小团子" />
      <span class="by-nav__title">卜云</span>
    </div>

    <nav class="by-nav__list">
      <div v-for="g in groups" :key="g.label" class="by-nav__group">
        <div class="by-nav__label">{{ g.label }}</div>
        <RouterLink
          v-for="it in g.items"
          :key="it.name"
          :to="{ name: it.name }"
          class="by-nav__item"
          :class="{ 'is-active': activeName === it.name }"
        >
          <component :is="it.icon" class="by-nav__ico" />
          <span>{{ it.label }}</span>
        </RouterLink>
      </div>
      <RouterLink
        v-for="it in extras"
        :key="it.name"
        :to="{ name: it.name }"
        class="by-nav__item"
        :class="{ 'is-active': activeName === it.name }"
      >
        <component :is="it.icon" class="by-nav__ico" />
        <span>{{ it.label }}</span>
      </RouterLink>
    </nav>

    <div class="by-nav__foot">
      <div class="by-nav__about">
        <span class="by-nav__author">清辉 Voider-LYH</span>
        <span class="by-nav__social">
          <a href="https://github.com/Voider-Li" target="_blank" rel="noreferrer" title="GitHub：Voider-Li" aria-label="GitHub">
            <IconGithub />
          </a>
          <a href="mailto:2054652403@qq.com" title="QQ 邮箱：2054652403@qq.com" aria-label="QQ 邮箱">
            <IconQQ />
          </a>
        </span>
      </div>
      <RouterLink :to="{ name: 'settings' }" class="by-nav__item" :class="{ 'is-active': activeName === 'settings' }">
        <IconSettings class="by-nav__ico" />
        <span>设置</span>
      </RouterLink>
      <button class="by-nav__item" @click="store.toggleTheme()">
        <component :is="isDark ? IconMoon : IconSun" class="by-nav__ico" />
        <span>{{ isDark ? '暗色' : '亮色' }}</span>
      </button>
    </div>
  </aside>

  <div class="by-mobilebar">
    <RouterLink v-for="it in mobile" :key="it.name" :to="{ name: it.name }" :class="{ 'is-active': activeName === it.name }">
      <component :is="it.icon" />
      <em>{{ it.label }}</em>
    </RouterLink>
  </div>
</template>

<style scoped>
.by-nav {
  width: var(--by-nav-w); flex: none; position: fixed; z-index: 2;
  top: var(--by-float); left: var(--by-float); bottom: var(--by-float);
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--by-bg-soft); border: 1px solid var(--by-line);
  border-radius: 20px; box-shadow: var(--by-shadow);
}
.by-nav__brand { display: flex; align-items: center; gap: 10px; padding: 18px 18px 12px; }
.by-nav__mascot { width: 34px; height: 34px; object-fit: contain; }
.by-nav__title { font-family: var(--font-serif); font-size: 20px; letter-spacing: 0.24em; }
.by-nav__list { display: flex; flex-direction: column; gap: 3px; padding: 6px 12px; flex: 1; overflow-y: auto; }
.by-nav__group + .by-nav__group,
.by-nav__group + .by-nav__item { margin-top: 12px; }
.by-nav__label {
  padding: 0 12px 4px; font-size: calc(10.5px * var(--fs)); letter-spacing: 0.22em;
  color: var(--by-ink-3); opacity: 0.85;
}
.by-nav__foot { margin: 6px 12px 12px; padding-top: 10px; border-top: 1px solid var(--by-line-soft); display: flex; flex-direction: column; gap: 3px; }
.by-nav__about { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 12px 8px; }
.by-nav__author { font-family: var(--font-serif); font-size: calc(12px * var(--fs)); color: var(--by-ink-2); letter-spacing: 0.04em; white-space: nowrap; }
.by-nav__social { display: inline-flex; gap: 4px; }
.by-nav__social a { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; color: var(--by-ink-3); transition: 0.16s; }
.by-nav__social a:hover { color: var(--by-accent); background: var(--by-bg-2); }
.by-nav__social svg { width: 14px; height: 14px; }
.by-nav__item {
  position: relative; display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 12px;
  color: var(--by-ink-2); font-size: calc(14px * var(--fs)); text-decoration: none; border: none;
  background: transparent; cursor: pointer; width: 100%; font-family: inherit; transition: 0.16s;
}
.by-nav__item:hover { background: var(--by-bg-2); color: var(--by-ink); }
.by-nav__item.is-active {
  background: var(--by-accent-soft); color: var(--by-accent); font-weight: 600;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--by-accent) 22%, transparent);
}
.by-nav__item.is-active .by-nav__ico { color: var(--by-accent); }
.by-nav__ico { font-size: 16px; flex: none; }
.by-mobilebar { display: none; }
@media (max-width: 860px) {
  .by-nav { display: none; }
  .by-mobilebar {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px;
    position: fixed; left: var(--by-float); right: var(--by-float);
    bottom: calc(var(--by-float) + env(safe-area-inset-bottom)); z-index: 20;
    background: var(--by-glass); border: 1px solid var(--by-line);
    border-radius: 18px; box-shadow: var(--by-shadow); padding: 6px;
    backdrop-filter: blur(10px) saturate(1.15);
  }
  .by-mobilebar a { display: grid; justify-items: center; gap: 2px; font-size: 14px; color: var(--by-ink-3); text-decoration: none; padding: 4px 0; border-radius: 12px; transition: 0.16s; }
  .by-mobilebar a em { font-style: normal; font-size: 10px; line-height: 1.2; }
  .by-mobilebar a.is-active { color: var(--by-accent); background: var(--by-accent-soft); }
}
</style>
