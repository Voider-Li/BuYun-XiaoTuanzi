type ThemeMode = 'light' | 'dark' | 'auto'

export function isDarkMode(mode: ThemeMode) {
  return mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
}

/** 不带动画的直切，用于首屏启动 */
export function setTheme(mode: ThemeMode) {
  document.documentElement.classList.toggle('dark', isDarkMode(mode))
}

/**
 * 换主题：从右下角小团子的位置推开一圈边缘羽化的圆盘，铺满全屏即完成切换。
 * 半径要在伪元素上做渐变插值，靠 theme.css 里注册的 --by-reveal-r 动画实现。
 */
export function revealTheme(mode: ThemeMode) {
  const root = document.documentElement
  const doc = root as any
  const dark = isDarkMode(mode)
  // 已经是这套配色就别放动画，存别的设置时也会走到这里
  if (root.classList.contains('dark') === dark) return
  // 关掉星空动效、或浏览器没有 View Transitions 时，退回 body 上的 0.25s 变色
  if (root.dataset.motion === 'off' || typeof doc.startViewTransition !== 'function') {
    root.classList.toggle('dark', dark)
    return
  }

  const dock = document.querySelector('.dock')?.getBoundingClientRect()
  const w = window.innerWidth
  const h = window.innerHeight
  const x = dock ? dock.left + dock.width / 2 : w - 40
  const y = dock ? dock.top + dock.height / 2 : h - 40
  // 圆盘半径要够到离圆心最远的那个角，再多留一点让羽化边也推出屏幕
  const max = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 60
  root.style.setProperty('--by-reveal-x', `${Math.round(x)}px`)
  root.style.setProperty('--by-reveal-y', `${Math.round(y)}px`)
  root.style.setProperty('--by-reveal-max', `${Math.round(max)}px`)

  // data-vt 期间页面自身的换色过渡要停下，否则快照拍到的是半路的颜色
  root.setAttribute('data-vt', '1')
  const t = doc.startViewTransition(() => setTheme(mode))
  if (t) t.finished.finally(() => root.removeAttribute('data-vt')).catch(() => {})
}
