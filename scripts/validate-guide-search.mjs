import assert from 'node:assert/strict'

function element(tag) {
  return {
    tag,
    attributes: {},
    children: [],
    events: {},
    style: {},
    append(...children) {
      this.children.push(...children)
    },
    setAttribute(name, value) {
      this.attributes[name] = value
    },
    addEventListener(name, callback) {
      this.events[name] = callback
    },
  }
}

function installBrowserFixture(browserGlobals) {
  const original = Object.entries(browserGlobals).map(([name]) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ])
  Object.assign(globalThis, browserGlobals)
  return () => {
    for (const [name, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
}

function assertSearchWidget(header, docItems) {
  assert.equal(header.children.length, 1)
  const [icon, input] = header.children[0].children
  assert.equal(icon.tag, 'svg')
  assert.equal(icon.attributes['aria-hidden'], 'true')
  assert.equal(input.tag, 'input')
  assert.equal(input.type, 'text')
  assert.equal(input.id, 'search-input')
  assert.equal(input.attributes['aria-label'], '가이드 검색')
  const visible = (query) => {
    input.value = query
    input.events.input()
    return docItems.map((item) => item.style.display !== 'none')
  }
  assert.deepEqual(visible('  ReAcT  '), [false, true, false])
  assert.deepEqual(visible('07'), [false, false, true])
  assert.deepEqual(visible('가이드'), [true, false, true])
  assert.deepEqual(visible('없음'), [false, false, false])
  assert.deepEqual(visible(''), [true, true, true])
}

// Import the exact checked-in browser module by its literal path. The fixture
// supplies browser globals only for this test and restores them afterwards.
export async function validateGuideSearch() {
  const header = element('header')
  const docItems = [
    ['00', 'AI-First 개발 표준 가이드'],
    ['02', 'React 19 실무'],
    ['07', '테스팅 가이드'],
  ].map(([number, title]) => ({
    style: {},
    querySelector(selector) {
      return { textContent: selector === '.doc-title' ? title : number }
    },
  }))
  const events = {}
  const windowEvents = {}
  const observations = []
  const document = {
    body: element('body'),
    addEventListener(name, callback) {
      events[name] = callback
    },
    createElement: element,
    createElementNS(namespace, tag) {
      assert.equal(namespace, 'http://www.w3.org/2000/svg')
      return element(tag)
    },
    querySelector(selector) {
      return selector === '.sidebar-header' ? header : null
    },
    querySelectorAll(selector) {
      return selector === '.doc-item' ? docItems : []
    },
    getElementById(id) {
      return (
        header.children
          .flatMap((container) => container.children)
          .find((child) => child.id === id) ?? null
      )
    },
  }
  const restore = installBrowserFixture({
    document,
    window: {
      addEventListener(name, callback) {
        windowEvents[name] = callback
      },
    },
    mermaid: {
      initialize(options) {
        assert.equal(options.theme, 'dark')
      },
    },
    MutationObserver: class {
      constructor(callback) {
        assert.equal(typeof callback, 'function')
      }
      observe(target, options) {
        observations.push({ target, options })
      }
    },
  })
  try {
    await import('../public/개발가이드/guide-shell.js')
    events.DOMContentLoaded()
    assert.equal(typeof windowEvents.load, 'function')
    assert.deepEqual(observations, [
      { target: document.body, options: { childList: true, subtree: true } },
    ])
    assertSearchWidget(header, docItems)
    events.DOMContentLoaded()
    assert.equal(header.children.length, 1)
  } finally {
    restore()
  }
}
