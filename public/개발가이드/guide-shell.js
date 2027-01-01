// Search is a JavaScript-only interaction. Mount it once in the common shell
// and leave the static list of document links available without JavaScript.
function mountGuideSearch(doc) {
  const header = doc.querySelector('.sidebar-header')
  if (!header || doc.getElementById('search-input')) return

  const container = doc.createElement('div')
  container.className = 'search-container'
  const svgNamespace = 'http://www.w3.org/2000/svg'
  const svgElement = (tag, attributes) => {
    const element = doc.createElementNS(svgNamespace, tag)
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
    return element
  }
  const icon = svgElement('svg', {
    class: 'search-icon',
    width: '16',
    height: '16',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  })
  icon.append(
    svgElement('circle', { cx: '11', cy: '11', r: '8' }),
    svgElement('line', { x1: '21', y1: '21', x2: '16.65', y2: '16.65' }),
  )

  const searchInput = doc.createElement('input')
  searchInput.type = 'text'
  searchInput.id = 'search-input'
  searchInput.className = 'search-input'
  searchInput.setAttribute('aria-label', '가이드 검색')
  searchInput.placeholder = '가이드 검색...'
  const docItems = doc.querySelectorAll('.doc-item')
  searchInput.addEventListener('input', () => {
    const query = searchInput.value.toLowerCase().trim()
    docItems.forEach((item) => {
      const titleText = item.querySelector('.doc-title').textContent.toLowerCase()
      const numText = item.querySelector('.doc-number').textContent.toLowerCase()
      item.style.display = titleText.includes(query) || numText.includes(query) ? '' : 'none'
    })
  })
  container.append(icon, searchInput)
  header.append(container)
}

document.addEventListener('DOMContentLoaded', function () {
  // 1. Generate TOC Dynamically
  const headers = document.querySelectorAll('.content-wrapper h2, .content-wrapper h3')
  const tocList = document.getElementById('toc-list')

  if (tocList && headers.length > 0) {
    headers.forEach((header, index) => {
      if (!header.id) {
        header.id = 'header-' + index
      }

      const li = document.createElement('li')
      li.className = 'toc-item'

      const a = document.createElement('a')
      a.href = '#' + header.id
      a.className = 'toc-link'
      if (header.tagName.toLowerCase() === 'h3') {
        a.classList.add('level-3')
      }

      // Clean up text
      let text = header.textContent.trim()
      a.textContent = text

      li.appendChild(a)
      tocList.appendChild(li)
    })

    // TOC Scroll Offset
    document.querySelectorAll('.toc-link').forEach((anchor) => {
      anchor.addEventListener('click', function (e) {
        e.preventDefault()
        const targetId = this.getAttribute('href')
        const targetElement = document.querySelector(targetId)

        if (targetElement) {
          window.scrollTo({
            top: targetElement.offsetTop - 30,
            behavior: 'smooth',
          })

          document.querySelectorAll('.toc-link').forEach((l) => l.classList.remove('active'))
          this.classList.add('active')
        }
      })
    })

    // Active item highlighting on scroll
    window.addEventListener('scroll', function () {
      let currentActive = ''
      headers.forEach((header) => {
        const top = header.offsetTop
        if (window.scrollY >= top - 120) {
          currentActive = '#' + header.id
        }
      })

      if (currentActive) {
        document.querySelectorAll('.toc-link').forEach((link) => {
          if (link.getAttribute('href') === currentActive) {
            link.classList.add('active')
          } else {
            link.classList.remove('active')
          }
        })
      }
    })
  }

  mountGuideSearch(document)

  // 3. Adjust Mermaid Node Text Contrast Dynamically
  function adjustMermaidContrast() {
    const nodes = document.querySelectorAll('.mermaid .node')
    nodes.forEach((node) => {
      const bgEl = node.querySelector('rect, polygon, circle, ellipse, path')
      if (!bgEl) return

      const fill = bgEl.style.fill || bgEl.getAttribute('fill')
      if (fill && fill !== 'none' && fill !== 'transparent') {
        let isLight = true

        // Check RGB format
        const rgb = fill.match(/\d+/g)
        if (rgb && rgb.length >= 3) {
          const r = Number.parseInt(rgb[0])
          const g = Number.parseInt(rgb[1])
          const b = Number.parseInt(rgb[2])
          const yiq = (r * 299 + g * 587 + b * 114) / 1000
          isLight = yiq > 128
        } else if (fill.startsWith('#')) {
          // Check Hex format
          let hex = fill.slice(1)
          if (hex.length === 3) {
            hex = hex
              .split('')
              .map((c) => c + c)
              .join('')
          }
          if (hex.length === 6) {
            const r = Number.parseInt(hex.substr(0, 2), 16)
            const g = Number.parseInt(hex.substr(2, 2), 16)
            const b = Number.parseInt(hex.substr(4, 2), 16)
            const yiq = (r * 299 + g * 587 + b * 114) / 1000
            isLight = yiq > 128
          }
        }

        if (isLight) {
          const labels = node.querySelectorAll(
            'text, .label, .label *, foreignObject div, foreignObject span',
          )
          labels.forEach((label) => {
            label.style.setProperty('color', '#0b0f19', 'important')
            label.style.setProperty('fill', '#0b0f19', 'important')
          })
        }
      }
    })
  }

  // Observe DOM changes to catch async Mermaid rendering
  const observer = new MutationObserver((mutations) => {
    let shouldAdjust = false
    mutations.forEach((mutation) => {
      if (mutation.addedNodes.length > 0) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (
              node.classList.contains('mermaid') ||
              node.querySelector('.mermaid') ||
              node.tagName.toLowerCase() === 'svg'
            ) {
              shouldAdjust = true
            }
          }
        })
      }
    })
    if (shouldAdjust) {
      adjustMermaidContrast()
    }
  })

  observer.observe(document.body, { childList: true, subtree: true })

  window.addEventListener('load', () => {
    adjustMermaidContrast()
    setTimeout(adjustMermaidContrast, 300)
    setTimeout(adjustMermaidContrast, 800)
    setTimeout(adjustMermaidContrast, 1500)
  })
})

// Initialize Mermaid
mermaid.initialize({
  startOnLoad: true,
  theme: 'dark',
  themeVariables: {
    background: '#030611',
    primaryColor: '#6366f1',
    primaryTextColor: '#f8fafc',
    lineColor: '#64748b',
  },
  gantt: {
    axisFormat: '%m-%d',
    tickInterval: '1 week',
    useWidth: 1000,
    barHeight: 30,
    barGap: 8,
    topPadding: 50,
    sidePadding: 100,
  },
})
