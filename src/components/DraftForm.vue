<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { http } from '../api/client'
import type { Person } from '../stores/app'

const props = defineProps<{ modelValue: Person }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: Person): void }>()

const dateText = ref('')
const timeText = ref('12:00')
const converted = ref('')

const SHICHEN_HINT = computed(() => '时辰不确定可选整点，日柱按当地北京时间推算')

function sync() {
  emit('update:modelValue', { ...props.modelValue })
}

watch(
  () => props.modelValue,
  (v) => {
    if (!v) return
    if (!dateText.value) dateText.value = `${v.birth.year}-${String(v.birth.month).padStart(2, '0')}-${String(v.birth.day).padStart(2, '0')}`
  },
  { immediate: true }
)

watch([dateText, timeText, () => props.modelValue.calendarType, () => props.modelValue.leapMonth], async () => {
  const parts = String(dateText.value || '').split('-').map(Number)
  if (parts.length === 3 && parts.every((x) => x)) {
    props.modelValue.birth.year = parts[0]
    props.modelValue.birth.month = parts[1]
    props.modelValue.birth.day = parts[2]
  }
  const [h, m] = String(timeText.value || '12:00').split(':').map(Number)
  props.modelValue.birth.hour = Number.isFinite(h) ? h : 12
  props.modelValue.birth.minute = Number.isFinite(m) ? m : 0
  converted.value = ''
  sync()
  if (props.modelValue.calendarType === 'lunar' && parts.length === 3 && parts.every((x) => x)) {
    try {
      const signed = props.modelValue.leapMonth ? -parts[1] : parts[1]
      const r: any = await http.post('/calendar/convert', { mode: 'lunar-to-solar', year: parts[0], month: signed, day: parts[2] })
      converted.value = `对应公历 ${r.solar.year} 年 ${r.solar.month} 月 ${r.solar.day} 日`
    } catch (e: any) {
      converted.value = e.message || '农历换算失败'
    }
  }
})
</script>

<template>
  <div class="draft">
    <div class="draft__row">
      <el-input v-model="modelValue.name" maxlength="12" placeholder="称呼" @input="sync" />
      <el-radio-group v-model="modelValue.gender" @change="sync">
        <el-radio-button value="male">男</el-radio-button>
        <el-radio-button value="female">女</el-radio-button>
      </el-radio-group>
    </div>
    <div class="draft__row">
      <el-radio-group v-model="modelValue.calendarType" size="small" @change="sync">
        <el-radio-button value="solar">公历</el-radio-button>
        <el-radio-button value="lunar">农历</el-radio-button>
      </el-radio-group>
      <el-checkbox v-if="modelValue.calendarType === 'lunar'" v-model="modelValue.leapMonth" size="small" @change="sync">闰</el-checkbox>
    </div>
    <div class="draft__row">
      <el-date-picker v-model="dateText" type="date" value-format="YYYY-MM-DD" :placeholder="modelValue.calendarType === 'lunar' ? '农历日期' : '出生日期'" style="flex: 1" />
      <el-time-picker v-model="timeText" value-format="HH:mm" format="HH:mm" placeholder="时辰" style="width: 110px" />
    </div>
    <p class="draft__hint">{{ converted || SHICHEN_HINT }}</p>
  </div>
</template>

<style scoped>
.draft { display: flex; flex-direction: column; gap: 8px; }
.draft__row { display: flex; gap: 8px; align-items: center; }
.draft__hint { margin: 0; font-size: 11px; color: var(--by-ink-3); }
</style>
