import { useLayoutEffect, useState } from 'react'

/** Loads a screen's legacy stylesheets and removes them on leave (login.css and outer.css style the same tags). */
export function useStylesheets(hrefs: readonly string[]) {
  const [ready, setReady] = useState(false)
  const key = hrefs.join('|')
  useLayoutEffect(() => {
    let alive = true
    const links = key.split('|').map((href) => {
      const el = document.createElement('link')
      el.rel = 'stylesheet'
      el.href = href
      return el
    })
    Promise.all(links.map((el) => new Promise<void>((done) => { el.onload = el.onerror = () => done() }))).then(() => { if (alive) setReady(true) })
    links.forEach((el) => document.head.appendChild(el))
    return () => { alive = false; links.forEach((el) => el.remove()) }
  }, [key])
  return ready
}
