<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ card?: any; mode?: 'back' | 'face'; size?: 'sm' | 'md' }>(), {
  mode: 'back',
  size: 'sm',
  card: null
})

/** 四花色自绘符号，大阿卡纳用日轮；不引外部牌面图，和星空主题一套语言 */
const GLYPH: Record<string, string> = {
  wands: 'M12 4v16M12 8c2.3 0 3.6-1.3 3.8-3.4C13.5 4.4 12.2 5.7 12 8Zm0 0c-2.3 0-3.6-1.3-3.8-3.4.8-.2 2.1.9 3.8 3.4Zm0 6c2.3 0 3.6-1.3 3.8-3.4-.8-.2-2.1.9-3.8 3.4Zm0 0c-2.3 0-3.6-1.3-3.8-3.4.8-.2 2.1.9 3.8 3.4Z',
  cups: 'M6.5 4h11c0 5.2-2.4 8.4-5.5 8.4S6.5 9.2 6.5 4Zm5.5 8.4V18M8 20.5h8',
  swords: 'M12 3l2.1 8.2L12 13.4l-2.1-2.2L12 3ZM7 13.4h10M12 13.4v7.6',
  pentacles: 'M12 3.4a8.6 8.6 0 100 17.2 8.6 8.6 0 000-17.2Zm0 2.9l1.9 3.8 4.2.6-3 2.9.7 4.2-3.8-2-3.8 2 .7-4.2-3-2.9 4.2-.6L12 6.3Z',
  major: 'M12 6.6a5.4 5.4 0 100 10.8 5.4 5.4 0 000-10.8ZM12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M19.1 4.9l-1.9 1.9M6.8 17.2l-1.9 1.9'
}

const glyph = computed(() => GLYPH[props.card?.arcana === 'major' ? 'major' : props.card?.suit || 'major'] || GLYPH.major)
const isMajor = computed(() => props.card?.arcana === 'major')
</script>

<template>
  <div class="tc" :class="[`tc--${size}`, mode === 'back' ? 'tc--back' : 'tc--face', { 'is-rev': mode === 'face' && card?.reversed }]">
    <div v-if="mode === 'back'" class="tcb">
      <span class="tcb__mark">✦</span>
    </div>
    <div v-else class="tcf">
      <div class="tcf__art" :class="isMajor ? 'tone-major' : 'tone-' + card.suit">
        <span class="tcf__num">{{ card.label }}</span>
        <svg class="tcf__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path :d="glyph" />
        </svg>
      </div>
      <div class="tcf__name">{{ card.name }}</div>
      <span v-if="card.reversed" class="tcf__rev">逆</span>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.tc {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center;
  border-radius: 9px; overflow: hidden; user-select: none;
  background: var(--by-bg-2); border: 1px solid var(--by-line);
}
.tc--sm { aspect-ratio: 5 / 7; min-height: 54px; }
.tc--md { aspect-ratio: 5 / 7; min-height: 140px; border-radius: 12px; }

/* 牌背：叠两层斜纹 + 中央一枚星，纯 CSS，没有外部图片 */
.tcb {
  position: absolute; inset: 0; display: grid; place-items: center;
  background:
    repeating-linear-gradient(45deg, color-mix(in srgb, var(--by-gold) 9%, transparent) 0 3px, transparent 3px 8px),
    repeating-linear-gradient(-45deg, color-mix(in srgb, var(--by-jade) 7%, transparent) 0 3px, transparent 3px 8px),
    linear-gradient(160deg, var(--by-bg-elev), var(--by-bg-2));
}
.tcb__mark { font-size: 13px; color: color-mix(in srgb, var(--by-gold) 70%, transparent); }
.tc--sm .tcb__mark { font-size: 15px; }
.tc--back:hover .tcb { filter: brightness(1.22); }

.tcf { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px; }
.tcf__art { display: flex; flex-direction: column; align-items: center; gap: 1px; transition: transform 0.2s; }
/* 逆位：牌面图案整组倒过来，牌名保持可读，右下角另贴「逆」 */
.tc.is-rev .tcf__art { transform: rotate(180deg); }
.tcf__num { font-family: var(--font-serif); font-size: calc(10px * var(--fs)); letter-spacing: 0.04em; color: var(--by-ink-3); }
.tc--md .tcf__num { font-size: calc(13px * var(--fs)); }
.tcf__glyph { width: 46%; max-width: 42px; height: auto; }
.tc--md .tcf__glyph { max-width: 50px; }
.tcf__name { font-family: var(--font-serif); font-size: calc(10.5px * var(--fs)); color: var(--by-ink-2); text-align: center; line-height: 1.25; }
.tc--md .tcf__name { font-size: calc(14px * var(--fs)); }
.tcf__rev {
  position: absolute; right: 4px; bottom: 3px; font-size: 10px; line-height: 1; padding: 2px 4px;
  border-radius: 5px; color: var(--by-danger); background: color-mix(in srgb, var(--by-danger) 14%, transparent);
}
.tc--md .tcf__rev { font-size: 11px; padding: 3px 6px; }
.tone-major { color: var(--by-gold); }
.tone-wands { color: var(--by-accent); }
.tone-cups { color: var(--by-jade); }
.tone-swords { color: color-mix(in srgb, var(--by-ink-2) 70%, var(--by-jade)); }
.tone-pentacles { color: var(--by-gold); }
</style>
