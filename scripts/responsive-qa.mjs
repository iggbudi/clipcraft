import { chromium } from 'playwright'

const baseUrl = process.env.QA_BASE_URL || 'http://127.0.0.1:3000'
const response = await fetch(`${baseUrl}/api/projects`)
const projects = await response.json()
const projectId = process.env.QA_PROJECT_ID || projects[0]?.id

if (!projectId) throw new Error('Responsive QA requires at least one project')

const browser = await chromium.launch({ headless: true })
const failures = []

try {
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 375, height: 812 },
  ]) {
    const page = await browser.newPage({ viewport })
    await page.addInitScript((id) => localStorage.setItem('clipcraft_selected_project', id), projectId)

    for (const path of [`/projects/${projectId}`, '/audio']) {
      await page.goto(`${baseUrl}${path}`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1500)
      const result = await page.evaluate(() => ({
        path: location.pathname,
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        briefColumns: document.querySelector('.brief-grid')
          ? getComputedStyle(document.querySelector('.brief-grid')).gridTemplateColumns.split(' ').length
          : null,
        editorWidth: document.querySelector('.creative-editor')?.getBoundingClientRect().width || null,
      }))

      const overflow = result.documentWidth > result.viewportWidth
      const wrongMobileGrid = viewport.name === 'mobile' && result.briefColumns && result.briefColumns !== 1
      const editorOverflow = result.editorWidth && result.editorWidth > result.viewportWidth
      console.log(JSON.stringify({ viewport: viewport.name, ...result, overflow }))
      if (overflow || wrongMobileGrid || editorOverflow) failures.push({ viewport: viewport.name, ...result })
    }

    await page.close()
  }
} finally {
  await browser.close()
}

if (failures.length) {
  console.error(JSON.stringify({ failures }, null, 2))
  process.exitCode = 1
}
