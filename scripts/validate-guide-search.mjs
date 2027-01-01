import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'

// Execute the exact shared browser script with a minimal DOM fixture.
// This check runs in the existing dependency-free guide validation gate.
export function validateGuideSearch(source) {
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
  runInNewContext(
    source,
    {
      document,
      window: { addEventListener() {} },
      mermaid: { initialize() {} },
      MutationObserver: class {
        observe() {}
      },
    },
    { timeout: 1000 },
  )

  events.DOMContentLoaded()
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
  events.DOMContentLoaded()
  assert.equal(header.children.length, 1)
}
