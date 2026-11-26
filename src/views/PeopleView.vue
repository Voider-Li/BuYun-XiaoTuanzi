<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http } from '../api/client'
import { useAppStore, type Person } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import EmptyState from '../components/EmptyState.vue'
import IconPlus from '~icons/lucide/plus'
import IconStar from '~icons/lucide/star'
import IconPencil from '~icons/lucide/pencil'
import IconTrash2 from '~icons/lucide/trash-2'
import IconEye from '~icons/lucide/eye'

const store = useAppStore()
const metas = ref<Record<string, any>>({})

const cards = computed(() =>
  store.people.map((p) => ({
    person: p,
    meta: metas.value[p.id!] || null,
    isDefault: p.id === store.defaultPersonId,
    isActive: p.id === store.activePersonId
  }))
)

function birthLine(p: Person) {
  const b = p.birth
  const cal = p.calendarType === 'lunar' ? '农历' : '公历'
  return `${cal} ${b.year}-${String(b.month).padStart(2, '0')}-${String(b.day).padStart(2, '0')} ${String(b.hour).padStart(2, '0')}:${String(b.minute).padStart(2, '0')}`
}

async function loadMetas() {
  try {
    const d: any = await http.get('/cache')
    ;(d?.items || []).forEach((it: any) => {
      metas.value[it.personId] = { ...(metas.value[it.personId] || {}), [it.kind]: it }
    })
  } catch {
    /* 缓存列表非关键 */
  }
}

function edit(p: Person) {
  store.editing = p
  store.addDialogOpen = true
}

async function remove(p: Person) {
  try {
    await ElMessageBox.confirm(
      `删除「${p.name}」会连带清掉这个人的每日运势、命盘分析与合盘结果，且不可恢复。确定删除？`,
      '删除人物',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '再想想' }
    )
  } catch {
    return
  }
  await store.deletePerson(p.id!)
  ElMessage.success('已删除')
  loadMetas()
}

async function makeDefault(p: Person) {
  await store.setDefault(p.id!)
  ElMessage.success(`「${p.name}」已设为默认`)
}

function open(p: Person) {
  store.setActive(p.id!)
}

onMounted(loadMetas)
</script>

<template>
  <div class="by-page">
    <PageHead title="人物管理" :subtitle="`共 ${store.people.length} 位 · 档案只保存在本机 ${store.dataDir}`" :person="false" :add="false">
      <template #extra>
        <el-button type="primary" @click="store.editing = null; store.addDialogOpen = true"><IconPlus class="ico" />新增人物</el-button>
      </template>
    </PageHead>

    <EmptyState
      v-if="!store.people.length"
      text="一个档案都还没有"
      hint="添加姓名、性别、出生日期与时辰即可开始排盘；出生地和经度选填，填了才能按真太阳时校正。"
      action="添加第一个人物"
      @action="store.editing = null; store.addDialogOpen = true"
    />

    <div v-else class="wall">
      <section v-for="c in cards" :key="c.person.id" class="by-card card" :class="{ on: c.isActive }">
        <div class="card__top">
          <div class="card__avatar" :class="c.person.gender">{{ (c.person.name || '?').slice(0, 1) }}</div>
          <div class="card__who">
            <h3>
              {{ c.person.name }}
              <em v-if="c.isDefault" class="card__badge">默认</em>
              <em v-else-if="c.isActive" class="card__badge ghost">当前</em>
            </h3>
            <p class="card__rel">{{ c.person.relation || (c.person.gender === 'female' ? '女' : '男') }}</p>
          </div>
        </div>

        <p class="card__birth">{{ birthLine(c.person) }}</p>
        <p v-if="c.person.birthPlace || c.person.longitude" class="card__place">
          {{ c.person.birthPlace || '自定义经度' }}
          <span v-if="typeof c.person.longitude === 'number'">东经 {{ c.person.longitude }}°</span>
        </p>
        <p v-else class="card__place dim">未填出生地，按北京时间排盘</p>
        <p v-if="c.person.note" class="card__note">{{ c.person.note }}</p>

        <div v-if="c.meta" class="card__cache">
          <span v-if="c.meta.analysis">命盘分析 {{ (c.meta.analysis?.savedAt || '').slice(0, 10) }}</span>
          <span v-if="c.meta.daily">运势 {{ Object.keys(c.meta.daily || {}).length || 1 }} 份</span>
        </div>

        <div class="card__ops">
          <RouterLink :to="{ name: 'person-fortune', params: { id: c.person.id } }" class="op"><IconEye /><em>运势</em></RouterLink>
          <button class="op" @click="edit(c.person)"><IconPencil /><em>编辑</em></button>
          <button v-if="!c.isDefault" class="op" @click="makeDefault(c.person)"><IconStar /><em>设为默认</em></button>
          <button class="op danger" @click="remove(c.person)"><IconTrash2 /><em>删除</em></button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(268px, 1fr)); gap: var(--by-gap); }
.card { display: flex; flex-direction: column; gap: 8px; }
.card.on { border-color: var(--by-accent); }
.card__top { display: flex; gap: 12px; align-items: center; }
.card__avatar { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-family: var(--font-serif); font-size: 20px; background: var(--by-accent-soft); color: var(--by-accent); flex: none; }
.card__avatar.female { background: rgba(212, 168, 90, 0.18); color: #b8863b; }
.card__who h3 { margin: 0; font-size: calc(17px * var(--fs)); font-family: var(--font-serif); display: flex; align-items: center; gap: 6px; }
.card__badge { font-style: normal; font-size: 11px; background: var(--by-accent); color: #fff; padding: 1px 7px; border-radius: 999px; }
.card__badge.ghost { background: transparent; border: 1px solid var(--by-accent); color: var(--by-accent); }
.card__rel { margin: 2px 0 0; font-size: 12px; color: var(--by-ink-3); }
.card__birth { margin: 0; font-size: 13px; letter-spacing: 0.04em; color: var(--by-ink); }
.card__place { margin: 0; font-size: 12px; color: var(--by-ink-3); display: flex; gap: 8px; }
.card__place.dim { opacity: 0.75; }
.card__note { margin: 0; font-size: 12px; color: var(--by-ink-2); }
.card__cache { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 11px; color: var(--by-ink-3); }
.card__ops { margin-top: auto; padding-top: 10px; border-top: 1px dashed var(--by-line); display: flex; flex-wrap: wrap; gap: 12px; }
.op { display: inline-flex; align-items: center; gap: 4px; background: none; border: none; cursor: pointer; color: var(--by-ink-2); font-size: 12px; font-family: inherit; padding: 2px 0; text-decoration: none; }
.op:hover { color: var(--by-accent); }
.op.danger:hover { color: var(--by-danger); }
.op em { font-style: normal; }
.ico { margin-right: 4px; vertical-align: -2px; }
</style>
