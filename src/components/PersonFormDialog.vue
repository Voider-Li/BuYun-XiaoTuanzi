<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { http } from '../api/client'
import { useAppStore, type Person } from '../stores/app'

const store = useAppStore()
const open = computed({
  get: () => store.addDialogOpen,
  set: (v: boolean) => { store.addDialogOpen = v }
})

const CITY: Record<string, number> = {
  北京: 116.4, 上海: 121.47, 天津: 117.2, 重庆: 106.55, 哈尔滨: 126.53, 长春: 125.32, 沈阳: 123.43,
  石家庄: 114.52, 济南: 117.0, 郑州: 113.63, 西安: 108.95, 兰州: 103.83, 银川: 106.27, 西宁: 101.78,
  成都: 104.07, 贵阳: 106.63, 昆明: 102.73, 拉萨: 91.13, 武汉: 114.3, 长沙: 112.94, 南昌: 115.86,
  南京: 118.8, 杭州: 120.15, 合肥: 117.27, 福州: 119.3, 台北: 121.5, 广州: 113.26, 南宁: 108.37,
  海口: 110.35, 呼和浩特: 111.75, 包头: 110.0, 太原: 112.55, 乌鲁木齐: 87.62, 喀什: 75.99, 芒市: 98.59
}

const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

const form = reactive<Person>({
  name: '',
  gender: 'male',
  relation: '',
  calendarType: 'solar',
  leapMonth: false,
  birth: { year: 1995, month: 8, day: 12, hour: 12, minute: 0 },
  birthPlace: '',
  longitude: null as any,
  birthTimeKnown: true,
  note: ''
})

const dateText = ref('1995-08-12')
const timeText = ref('12:00')
const converted = ref('')
const converting = ref(false)
const saving = ref(false)

function fill(src: Person | null) {
  const b = src?.birth
  Object.assign(form, {
    id: src?.id,
    name: src?.name || '',
    gender: src?.gender || 'male',
    relation: src?.relation || '',
    calendarType: src?.calendarType || 'solar',
    leapMonth: !!src?.leapMonth,
    birth: { year: b?.year ?? 1995, month: b?.month ?? 1, day: b?.day ?? 1, hour: b?.hour ?? 12, minute: b?.minute ?? 0 },
    birthPlace: src?.birthPlace || '',
    longitude: typeof src?.longitude === 'number' ? src.longitude : null,
    birthTimeKnown: src?.birthTimeKnown !== false,
    note: src?.note || ''
  })
  dateText.value = pad(form.birth.year) + '-' + pad(form.birth.month) + '-' + pad(form.birth.day)
  timeText.value = pad(form.birth.hour) + ':' + pad(form.birth.minute)
  converted.value = ''
}

function pad(n: number) { return String(n).padStart(2, '0') }

watch(() => store.addDialogOpen, (v) => { if (v) fill(store.editing) })

watch([dateText, () => form.calendarType, () => form.leapMonth], async ([d, cal]) => {
  converted.value = ''
  const parts = String(d || '').split('-').map(Number)
  if (parts.length < 3 || parts.some((x) => !x)) return
  const [y, m, day] = parts
  form.birth.year = y
  form.birth.month = m
  form.birth.day = day
  if (cal === 'lunar') {
    converting.value = true
    try {
      const signed = form.leapMonth ? -m : m
      const r: any = await http.post('/calendar/convert', { mode: 'lunar-to-solar', year: y, month: signed, day })
      const s = r.solar
      converted.value = `对应公历 ${s.year} 年 ${pad(s.month)} 月 ${pad(s.day)} 日`
    } catch (e: any) {
      converted.value = e.message || '农历日期换算失败，请检查该年是否有此闰月'
    } finally {
      converting.value = false
    }
  }
})

watch(timeText, (v) => {
  const [h, mi] = String(v || '').split(':').map(Number)
  form.birth.hour = Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 12
  form.birth.minute = Number.isFinite(mi) ? Math.min(59, Math.max(0, mi)) : 0
})

function onPlace(v: string) {
  const lng = CITY[String(v).trim()]
  if (lng) form.longitude = lng
}

async function save() {
  if (!form.name.trim()) return ElMessage.warning('请填写姓名')
  saving.value = true
  try {
    await store.savePerson({ ...form })
    open.value = false
    ElMessage.success('已保存')
  } catch (e: any) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

const shichenHint = computed(() => {
  const idx = Math.floor(((form.birth.hour + 1) % 24) / 2)
  return `当前时辰：${SHICHEN[idx]}时（${pad(form.birth.hour)}:${pad(form.birth.minute)}）`
})
</script>

<template>
  <el-dialog v-model="open" :title="form.id ? '编辑人物' : '添加人物'" width="560px" append-to-body :close-on-click-modal="false">
    <el-form label-position="top" class="pform">
      <div class="pform__row">
        <el-form-item label="姓名" class="flex1">
          <el-input v-model="form.name" maxlength="20" placeholder="怎么称呼这个人" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="form.gender">
            <el-radio-button value="male">男</el-radio-button>
            <el-radio-button value="female">女</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="与你的关系" class="w120">
          <el-input v-model="form.relation" maxlength="12" placeholder="如：我自己" />
        </el-form-item>
      </div>

      <el-form-item label="历法">
        <el-radio-group v-model="form.calendarType">
          <el-radio-button value="solar">公历</el-radio-button>
          <el-radio-button value="lunar">农历</el-radio-button>
        </el-radio-group>
        <el-checkbox v-if="form.calendarType === 'lunar'" v-model="form.leapMonth" class="leap">闰月</el-checkbox>
      </el-form-item>

      <div class="pform__row">
        <el-form-item :label="form.calendarType === 'lunar' ? '农历日期' : '出生日期'" class="flex1">
          <el-date-picker
            v-model="dateText"
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="form.calendarType === 'lunar' ? '按农历选择年月日' : '选择出生日期'"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="出生时辰" class="w150">
          <el-time-picker v-model="timeText" value-format="HH:mm" format="HH:mm" placeholder="时:分" style="width: 100%" />
        </el-form-item>
      </div>
      <p class="pform__hint">
        {{ shichenHint }}
        <el-checkbox v-model="form.birthTimeKnown" class="leap">出生时间不确定（按 12:00 午时占位）</el-checkbox>
        <template v-if="converted"> · {{ converted }}</template>
        <template v-if="converting"> · 换算中…</template>
      </p>

      <div class="pform__row">
        <el-form-item label="出生地（选填）" class="flex1">
          <el-select v-model="form.birthPlace" filterable allow-create default-first-option clearable placeholder="城市名，自动填经度" style="width: 100%" @change="onPlace">
            <el-option v-for="(_, city) in CITY" :key="city" :label="city" :value="city" />
          </el-select>
        </el-form-item>
        <el-form-item label="经度（选填）" class="w150">
          <el-input-number v-model="form.longitude" :precision="2" :step="0.01" :controls="false" placeholder="东经为正" style="width: 100%" />
        </el-form-item>
      </div>
      <p class="pform__hint">填写出生地或经度后，排盘会按真太阳时校正时辰；留空则直接用北京时间。</p>

      <el-form-item label="备注（选填）">
        <el-input v-model="form.note" maxlength="60" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="open = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存并开始推算</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.pform__row { display: flex; gap: 12px; }
.pform__row :deep(.el-form-item) { margin-bottom: 12px; }
.flex1 { flex: 1; min-width: 0; }
.w120 { width: 120px; flex: none; }
.w150 { width: 160px; flex: none; }
.pform__hint { margin: -4px 0 12px; font-size: 12px; color: var(--by-ink-3); line-height: 1.7; }
.leap { margin-left: 14px; }
</style>
