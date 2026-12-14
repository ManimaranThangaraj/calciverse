import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { tools } from '../src/data/tools.js'
import { articles } from '../src/data/articles.js'
import { categories } from '../src/data/categories.js'
import { toolGuides } from '../src/data/toolGuides.js'
import { TOOL_SEO, CATEGORY_SEO, ARTICLE_SEO, STATIC_SEO } from '../src/data/seo.js'
import { parseArticleToNodes, renderInlineMarkdownHtml } from '../src/utils/markdownParser.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const ROOT = resolve(__dirname, '..')
const DIST = resolve(ROOT, 'dist')

const SITE_URL = 'https://calciverse.in'
const SITE_NAME = 'Calciverse'
const LOGO_URL = `${SITE_URL}/logo.png`

const esc = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

function formatTitle(title) {
  if (!title) return 'Free Online Calculators & Tools | Calciverse'
  const str = String(title).replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
  if (str.length <= 65) return str
  const parts = str.split(/\s+[\|\—\–\-]\s+/)
  if (parts.length > 1) {
    const mainPart = parts[0].trim()
    if (mainPart.length + 13 <= 65) {
      return `${mainPart} | Calciverse`
    }
    if (mainPart.length <= 65) {
      return mainPart
    }
    return `${mainPart.substring(0, 62).trim()}...`
  }
  return `${str.substring(0, 62).trim()}...`
}

function getToolSEO(tool) {
  const mapped = TOOL_SEO[tool.slug]
  if (mapped) return { ...mapped, title: formatTitle(mapped.title) }
  return {
    title: formatTitle(`${tool.name} | Calciverse`),
    description:
      tool.description ||
      `Use the free ${tool.name} online from Calciverse for fast and accurate calculations.`
  }
}

function getArticleSEO(article) {
  const mapped = ARTICLE_SEO[article.slug]
  if (mapped) return { ...mapped, title: formatTitle(mapped.title) }
  const description =
    article.metaDescription ||
    article.description ||
    article.excerpt ||
    `Learn ${article.title.toLowerCase()} with clear explanations, examples, formulas, and practical guidance from Calciverse.`

  return {
    title: formatTitle(`${article.title} | Calciverse`),
    description: description.length > 160
      ? `${description.substring(0, 157).trim()}...`
      : description
  }
}

function renderStaticHeaderHtml() {
  return `
    <header style="border-bottom: 1px solid #e2e8f0; padding: 12px 20px;">
      <div style="max-width: 1100px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;">
        <a href="/" style="font-weight: 700; font-size: 18px; text-decoration: none; color: #0f172a;">Calciverse</a>
        <nav aria-label="Main navigation" style="display: flex; flex-wrap: wrap; gap: 14px; font-size: 14px;">
          <a href="/">All Tools</a>
          ${categories.map((c) => `<a href="/category/${c.slug}">${esc(c.name)}</a>`).join('')}
          <a href="/articles">Articles</a>
          <a href="/about">About</a>
          <a href="/contact">Contact</a>
        </nav>
      </div>
    </header>
  `
}

function renderBodyHtml(path, seo, article = null) {
  const headerHtml = renderStaticHeaderHtml()
  if (path.startsWith('/tool/')) {
    const slug = path.replace('/tool/', '')
    const tool = tools.find((t) => t.slug === slug) || { name: 'Tool', description: seo.description }
    const guide = toolGuides[slug]
    const relatedTools = tools
      .filter((t) => t.category === tool.category && t.slug !== slug && t.status === 'live')
      .slice(0, 6)
    const matchingArticle = articles.find((a) => a.status === 'live' && a.relatedTool === slug)
    const categoryObj = categories.find((c) => c.slug === tool.category)
    const categoryName = categoryObj ? categoryObj.name : 'Tools'

    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-8">
        <nav style="font-size: 14px; margin-bottom: 16px; color: #64748b;">
          <a href="/" style="color: #2563eb; text-decoration: none;">Home</a> / 
          <a href="/category/${esc(tool.category || 'finance')}" style="color: #2563eb; text-decoration: none;">${esc(categoryName)}</a> / 
          <span>${esc(tool.name)}</span>
        </nav>
        <h1>${esc(tool.name)}</h1>
        <p>${esc(tool.description || seo.description)}</p>
    `

    if (tool.category === 'finance') {
      content += `<aside><p><strong>Educational Financial Disclaimer:</strong> This calculator provides mathematical estimates for educational and planning purposes only. Actual bank loan EMIs, interest rates, tax liabilities, or mutual fund returns may vary depending on institution processing fees, compounding schedules, or statutory updates.</p></aside>`
    } else if (tool.category === 'health') {
      content += `<aside><p><strong>Informational Medical Disclaimer:</strong> This health tool provides population-level physiological estimations based on standard clinical guidelines (such as WHO adult cutoffs and Mifflin-St Jeor formulas) and does not substitute professional medical diagnosis or advice.</p></aside>`
    }

    if (guide) {
      if (guide.overview) {
        content += `<section><h2>Understanding the ${esc(tool.name)}</h2><p>${esc(guide.overview)}</p></section>`
      }
      if (guide.formula) {
        content += `<section><h2>Formula &amp; Calculation Methodology</h2><p><code>${esc(guide.formula)}</code></p><p>${esc(guide.explanation || '')}</p></section>`
      }
      if (guide.example) {
        content += `
          <section>
            <h2>${esc(guide.example.title || 'Worked Real-World Example')}</h2>
            <p><strong>Sample Parameters:</strong> ${esc(guide.example.inputs || '')}</p>
            <ul>
              ${(guide.example.steps || []).map((step) => `<li>${esc(step)}</li>`).join('')}
            </ul>
            <p><strong>Summary:</strong> ${esc(guide.example.summary || '')}</p>
          </section>
        `
      }
      if (guide.useCases && guide.useCases.length) {
        content += `
          <section>
            <h2>Real-World Applications &amp; Use Cases</h2>
            <ul>
              ${guide.useCases.map((uc) => `<li>${esc(uc)}</li>`).join('')}
            </ul>
          </section>
        `
      }
      if (guide.commonMistakes && guide.commonMistakes.length) {
        content += `
          <section>
            <h2>Common Calculation Pitfalls to Avoid</h2>
            <ul>
              ${guide.commonMistakes.map((cm) => `<li>${esc(cm)}</li>`).join('')}
            </ul>
          </section>
        `
      }
      if (guide.metricsText) {
        content += `<section><h2>How to Interpret Your Results</h2><p>${esc(guide.metricsText)}</p></section>`
      }
      if (guide.sources && guide.sources.length) {
        content += `
          <section>
            <h2>Authoritative Sources &amp; Regulatory References</h2>
            <ul>
              ${guide.sources.map((src) => `<li><a href="${esc(src.url)}" rel="noopener noreferrer">${esc(src.name)}</a></li>`).join('')}
            </ul>
          </section>
        `
      }
      if (guide.faqs && guide.faqs.length) {
        content += `
          <section>
            <h2>Frequently Asked Questions</h2>
            ${guide.faqs
              .map(
                (f) => `
              <article>
                <h3>${esc(f.question)}</h3>
                <p>${esc(f.answer)}</p>
              </article>
            `
              )
              .join('')}
          </section>
        `
      }
    }

    if (matchingArticle) {
      content += `
        <section>
          <h2>In-Depth Editorial Guide</h2>
          <p><a href="/articles/${matchingArticle.slug}">${esc(matchingArticle.title)}</a> — ${esc(matchingArticle.excerpt)}</p>
        </section>
      `
    }

    content += `
      <section>
        <p>Formula &amp; methodology verified by <a href="/about">Manimaran Thangaraj</a> • Updated November 2026 • <a href="/about">Editorial Standards</a></p>
      </section>
    `

    if (relatedTools.length) {
      content += `
        <section>
          <h2>Related Calculators &amp; Tools</h2>
          <ul>
            ${relatedTools
              .map(
                (rt) => `
              <li>
                <a href="/tool/${rt.slug}">${esc(rt.name)}</a> - ${esc(rt.description)}
              </li>
            `
              )
              .join('')}
          </ul>
        </section>
      `
    }

    content += `</main>`
    return content + renderStaticFooterHtml()
  }

  if (path.startsWith('/articles/')) {
    if (!article) return ''
    const nodes = parseArticleToNodes(article.content)

    let content = `
      ${headerHtml}
      <article class="mx-auto max-w-3xl px-5 py-10 font-sans">
        <nav class="text-xs text-ink-soft/60">
          <a href="/">Home</a> / <a href="/articles">Articles</a> / <a href="/category/${esc(article.category)}">${esc(article.category)}</a> / <span class="text-ink font-medium">${esc(article.title)}</span>
        </nav>
        <h1 class="mt-3 font-display text-3xl sm:text-4xl font-bold leading-tight text-ink">${esc(article.title)}</h1>
        <div class="mt-4 flex flex-wrap items-center gap-y-2 gap-x-4 border-b border-line pb-5 text-xs text-ink-soft">
          <div>Written by <strong class="text-ink font-medium"><a href="/about">Manimaran Thangaraj</a></strong></div>
          <span>•</span>
          <div>Updated: November 2026</div>
          <span>•</span>
          <div>${esc(article.readMinutes || 5)} min read</div>
          <span>•</span>
          <span class="inline-flex items-center gap-1 text-emerald-600 font-medium">✓ Fact-Checked &amp; Verified</span>
        </div>
        <p class="mt-4 text-base text-ink-soft leading-relaxed italic">${esc(article.excerpt || '')}</p>
        <div class="prose-content mt-6 space-y-4">
    `

    for (const node of nodes) {
      if (!node) continue
      switch (node.type) {
        case 'h2':
          content += `<h2 class="mt-10 mb-4 font-display text-2xl font-bold leading-tight text-ink">${esc(node.text)}</h2>`
          break
        case 'h3':
          content += `<h3 class="mt-7 mb-2 font-display text-lg font-bold leading-snug text-ink">${esc(node.text)}</h3>`
          break
        case 'formula':
          content += `<div class="my-5 rounded-xl border border-saffron/30 bg-saffron-soft/15 p-4 font-mono text-sm font-semibold text-ink overflow-x-auto"><div class="text-[10px] uppercase font-bold tracking-wider text-saffron mb-1.5 font-sans">Governing Formula / Mathematical Model</div><code>${esc(node.text)}</code></div>`
          break
        case 'ul':
          content += `<ul class="my-4 list-disc space-y-2 pl-6 text-[15px] leading-relaxed text-ink-soft">${node.items.map((it) => `<li>${renderInlineMarkdownHtml(it)}</li>`).join('')}</ul>`
          break
        case 'ol':
          content += `<ol class="my-4 list-decimal space-y-2 pl-6 text-[15px] leading-relaxed text-ink-soft">${node.items.map((it) => `<li>${renderInlineMarkdownHtml(it)}</li>`).join('')}</ol>`
          break
        case 'p':
        default:
          content += `<p class="text-[15px] leading-relaxed text-ink-soft">${renderInlineMarkdownHtml(node.text)}</p>`
          break
      }
    }

    content += `
        </div>
        <div class="mt-12 rounded-2xl border border-line bg-paper-raised p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div class="h-14 w-14 rounded-full bg-saffron/20 border border-saffron/40 flex items-center justify-center text-saffron font-bold text-xl shrink-0">MT</div>
          <div class="space-y-1.5 text-xs text-ink-soft">
            <div class="font-display font-bold text-base text-ink">Manimaran Thangaraj <span class="text-[10px] font-semibold text-signal ml-1">Author &amp; Lead Engineer</span></div>
            <p class="leading-relaxed">Founder and developer of Calciverse.in. Dedicated to building high-precision, privacy-first calculation utilities and transparent educational resources. Financial and statutory models are cross-referenced with Reserve Bank of India (RBI), Indian Income Tax Department (FY 2026-27), and WHO physiological standards.</p>
            <div class="pt-1"><a href="/about" class="text-saffron underline font-medium">Read our methodology and verification standards →</a></div>
          </div>
        </div>
      </article>
    `
    return content + renderStaticFooterHtml()
  }

  if (path.startsWith('/category/')) {
    const slug = path.replace('/category/', '')
    const category = categories.find((c) => c.slug === slug)
    const categoryTools = tools.filter((t) => t.category === slug && t.status === 'live')
    const categoryArticles = articles.filter((a) => a.category === slug && a.status === 'live')

    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-8">
        <h1>${esc(category ? category.name : 'Category')} Calculators &amp; Guides</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>Interactive ${esc(category ? category.name : 'Category')} Calculators &amp; Tools</h2>
          <ul>
            ${categoryTools
              .map(
                (t) => `
              <li>
                <a href="/tool/${t.slug}">${esc(t.name)}</a> - ${esc(t.description)}
              </li>
            `
              )
              .join('')}
          </ul>
        </section>
        ${
          categoryArticles.length
            ? `
        <section>
          <h2>${esc(category ? category.name : 'Category')} Guides &amp; Articles</h2>
          <ul>
            ${categoryArticles
              .map(
                (a) => `
              <li>
                <a href="/articles/${a.slug}">${esc(a.title)}</a> - ${esc(a.excerpt)}
              </li>
            `
              )
              .join('')}
          </ul>
        </section>
        `
            : ''
        }
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/articles') {
    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-8">
        <h1>Calculators & Finance Articles</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>All Published Explainers & Guides</h2>
          <ul>
            ${articles
              .filter((a) => a.status === 'live')
              .map(
                (a) => `
              <li>
                <a href="/articles/${a.slug}">${esc(a.title)}</a> - ${esc(a.excerpt)}
              </li>
            `
              )
              .join('')}
          </ul>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/about') {
    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-10">
        <h1>About Calciverse</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>Welcome to Calciverse.in</h2>
          <p>Calciverse.in is a premium, free web utility platform designed to deliver fast, accurate, and transparent calculation tools across finance, health, education, everyday utilities, and developer tools. Created and engineered by <strong>Manimaran Thangaraj</strong>, Calciverse was built to eliminate bloated, ad-cluttered calculator websites that hide formulas, slow down devices, or harvest user data.</p>
        </section>
        <section>
          <h2>Client-Side Calculator Processing & Data Privacy</h2>
          <p>Every calculator tool executed on Calciverse runs locally within your browser memory using modern JavaScript. Calculator inputs are processed locally in your browser and are not sent to Calciverse's own application server for calculation.</p>
        </section>
        <section>
          <h2>Verified Accuracy & Standards</h2>
          <p>Our financial formulas align strictly with standard banking algorithms, Reserve Bank of India (RBI) reducing-balance loan models, and Income Tax Department of India tax slabs (FY 2026-27). Health calculators adhere to World Health Organization (WHO) and clinical physiological guidelines.</p>
        </section>
        <section>
          <h2>About the Developer</h2>
          <p>Calciverse is independently developed and maintained by <strong>Manimaran Thangaraj</strong>. For feedback, feature requests, or partnership inquiries, reach out through our <a href="/contact">Contact Page</a> or email <a href="mailto:calciverse.in@gmail.com">calciverse.in@gmail.com</a>.</p>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/contact') {
    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-10">
        <h1>Contact Us</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>Get in Touch with Calciverse</h2>
          <p>Have a question, suggestion, wrong formula report, or feature request? We value your input and respond to every message within 24 to 48 business hours.</p>
          <p>Direct Email: <a href="mailto:calciverse.in@gmail.com">calciverse.in@gmail.com</a></p>
          <p>Location: Operated & Managed from Tamil Nadu, India. Serving users globally.</p>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/privacy-policy') {
    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-10">
        <h1>Privacy Policy</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>1. Introduction</h2>
          <p>At <strong>Calciverse.in</strong>, we prioritize the privacy and security of our visitors. This Privacy Policy document outlines the types of information collected and recorded by Calciverse.in and how we use it. If you have questions or require more information, contact us at <a href="mailto:calciverse.in@gmail.com">calciverse.in@gmail.com</a>.</p>
        </section>
        <section>
          <h2>2. Client-Side Calculator Processing</h2>
          <p>All calculator tools—including financial EMI, SIP, Income Tax, GST, health BMI, BMR, and developer generators—execute locally within your browser client memory. Calculator inputs are not sent to Calciverse application servers for calculation, nor stored in database storage.</p>
        </section>
        <section>
          <h2>3. Google AdSense & DoubleClick DART Cookies</h2>
          <p>Calciverse.in displays advertisements served by <strong>Google AdSense</strong> to support our free digital tools platform.</p>
          <ul>
            <li>Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to Calciverse.in or other websites.</li>
            <li>Google's use of the <strong>DoubleClick DART cookie</strong> enables it and its partners to serve ads to users based on their visit to Calciverse.in and/or other sites on the Internet.</li>
            <li>Users may opt out of personalized advertising and the use of DART cookies by visiting <a href="https://www.google.com/settings/ads" target="_blank" rel="noreferrer">Google Ads Settings</a>.</li>
            <li>Alternatively, users can opt out of a third-party vendor's use of cookies for personalized advertising by visiting <a href="https://www.aboutads.info" target="_blank" rel="noreferrer">www.aboutads.info</a>.</li>
          </ul>
        </section>
        <section>
          <h2>4. Log Files and Web Analytics</h2>
          <p>Calciverse.in utilizes Vercel Analytics to gather aggregate, non-personally identifiable website performance telemetry (page view counts, region, viewport size). We do NOT use Google Analytics. Standard web server log files may record IP addresses, browser types, and timestamp data for security and server health maintenance.</p>
        </section>
        <section>
          <h2>5. Cookies and Local Storage</h2>
          <p>Calciverse.in uses standard browser cookies and localStorage exclusively for theme preferences (Dark/Light mode), performance caching, and serving contextually relevant advertisements.</p>
        </section>
        <section>
          <h2>6. CCPA & GDPR Compliance</h2>
          <p>We honor California Consumer Privacy Act (CCPA) rights and General Data Protection Regulation (GDPR) data protection rights. Every user is entitled to access, rectification, erasure, and data portability. Contact <a href="mailto:calciverse.in@gmail.com">calciverse.in@gmail.com</a> to exercise any rights.</p>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/terms') {
    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-10">
        <h1>Terms of Use</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>1. Acceptance of Terms</h2>
          <p>By accessing or using Calciverse.in, you agree to be bound by these Terms of Use and Privacy Policy.</p>
        </section>
        <section>
          <h2>2. Informational & Educational Purpose Only</h2>
          <p>All mathematical tools, financial calculators, health calculators, tax estimators, converters, and articles hosted on Calciverse.in are provided strictly for informational and educational purposes.</p>
          <p><strong>Financial Disclaimer:</strong> Calculation outputs do not constitute formal financial, investment, or credit advice.</p>
          <p><strong>Medical Disclaimer:</strong> Health calculators provide general physiological estimates and do not substitute professional medical diagnosis.</p>
        </section>
        <section>
          <h2>3. Governing Law</h2>
          <p>These Terms shall be governed by and construed in accordance with the laws of India.</p>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/disclaimer') {
    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-4xl px-5 py-10">
        <h1>Accuracy & Legal Disclaimer</h1>
        <p>${esc(seo.description)}</p>
        <section>
          <h2>General Estimation Notice</h2>
          <p>Calculators, converters, generators, and informational content provided on Calciverse.in are mathematical estimates designed to assist users in planning and preliminary decision-making. Outputs generated by this website should be treated as illustrative reference points, not as definitive legal, financial, tax, or medical conclusions.</p>
        </section>
        <section>
          <h2>1. Financial & Investment Calculators</h2>
          <p>Financial calculations rely on simplified mathematical assumptions. Actual results from commercial banks or mutual fund houses may vary due to processing fees or compounding rules.</p>
        </section>
        <section>
          <h2>2. Health & Fitness Calculators</h2>
          <p>Health tools use standard physiological formulas and do not account for individual medical histories or clinical conditions.</p>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  if (path === '/') {
    const POPULAR_SLUGS = [
      'case-converter', 'lcm-hcf-calculator', 'tip-calculator', 'emi-calculator',
      'gst-calculator', 'income-tax-calculator', 'sip-calculator', 'bmi-calculator',
      'age-calculator'
    ]
    const popularTools = POPULAR_SLUGS
      .map((slug) => tools.find((t) => t.slug === slug && t.status === 'live'))
      .filter(Boolean)
    const featuredArticles = articles.filter((a) => a.status === 'live').slice(0, 10)

    let content = `
      ${headerHtml}
      <main class="mx-auto max-w-6xl px-5 py-8">
        <section class="py-4">
          <h1>One tool for the number you need right now.</h1>
          <p>No sign-up, no clutter. Free calculators, converters and generators for money, marks, health and code — plus articles that explain the math behind the numbers.</p>
        </section>

        <section class="py-6">
          <h2>Browse Calculator Categories</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${categories
              .map(
                (c) => `
              <div class="p-4 border border-gray-200 rounded-lg">
                <h3><a href="/category/${c.slug}">${esc(c.name)} Calculators</a></h3>
                <p>${esc(c.tagline || c.description || '')}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </section>

        <section class="py-6">
          <h2>Popular Calculators & Tools</h2>
          <ul>
            ${popularTools
              .map(
                (t) => `
              <li>
                <a href="/tool/${t.slug}">${esc(t.name)}</a> - ${esc(t.description)}
              </li>
            `
              )
              .join('')}
          </ul>
        </section>

        <section class="py-6">
          <h2>Featured Educational Articles</h2>
          <ul>
            ${featuredArticles
              .map(
                (a) => `
              <li>
                <a href="/articles/${a.slug}">${esc(a.title)}</a> - ${esc(a.excerpt)}
              </li>
            `
              )
              .join('')}
          </ul>
        </section>

        <section class="py-6 border-t border-gray-200 mt-6">
          <h2>About Calciverse — Precision Web Utilities Platform</h2>
          <p>Calciverse.in is a free, privacy-first web utility suite engineered by <strong>Manimaran Thangaraj</strong>. Designed to eliminate bloated, ad-cluttered calculator websites that hide formulas, slow down devices, or harvest personal data, Calciverse delivers 143 instant calculators, converters, and generators plus 60 in-depth educational guides across finance, tax planning, biological health, academic scoring, and developer utilities.</p>
          <p>Every calculation runs 100% locally inside your web browser memory using modern JavaScript. Financial numbers, loan details, or personal metrics are never transmitted to Calciverse servers or stored online.</p>
          <p>Financial formulas align strictly with Reserve Bank of India (RBI) reducing-balance loan models, commercial banking algorithms, and official Income Tax Department slabs (FY 2026-27). Health calculators adhere to World Health Organization (WHO) and CDC standards.</p>
        </section>
      </main>
    `
    return content + renderStaticFooterHtml()
  }

  return ''
}

function renderStaticFooterHtml() {
  return `
    <footer style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">
      <div style="max-width: 1100px; margin: 0 auto; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 20px;">
        <div>
          <strong style="color: #0f172a; display: block; margin-bottom: 8px;">Finance & Tax</strong>
          <ul style="list-style: none; padding: 0; margin: 0; line-height: 1.8;">
            <li><a href="/tool/emi-calculator">Home Loan EMI Calculator</a></li>
            <li><a href="/tool/income-tax-calculator">Income Tax FY 2026-27</a></li>
            <li><a href="/tool/sip-calculator">SIP Return Calculator</a></li>
            <li><a href="/tool/gst-calculator">GST Calculator India</a></li>
            <li><a href="/tool/fd-calculator">Fixed Deposit (FD)</a></li>
          </ul>
        </div>
        <div>
          <strong style="color: #0f172a; display: block; margin-bottom: 8px;">Health & Math</strong>
          <ul style="list-style: none; padding: 0; margin: 0; line-height: 1.8;">
            <li><a href="/tool/bmi-calculator">BMI Health Calculator</a></li>
            <li><a href="/tool/ideal-weight-calculator">Ideal Body Weight</a></li>
            <li><a href="/tool/percentage-calculator">Percentage Calculator</a></li>
            <li><a href="/tool/cgpa-calculator">CGPA to % Converter</a></li>
          </ul>
        </div>
        <div>
          <strong style="color: #0f172a; display: block; margin-bottom: 8px;">Company & Trust Pages</strong>
          <ul style="list-style: none; padding: 0; margin: 0; line-height: 1.8;">
            <li><a href="/about">About Calciverse</a></li>
            <li><a href="/contact">Contact & Support</a></li>
            <li><a href="/privacy-policy">Privacy Policy</a></li>
            <li><a href="/terms">Terms of Service</a></li>
            <li><a href="/disclaimer">Accuracy Disclaimer</a></li>
          </ul>
        </div>
      </div>
      <div style="max-width: 1100px; margin: 20px auto 0; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; text-align: center;">
        © 2026 Calciverse.in • Developed by Manimaran Thangaraj • All calculations execute locally for informational reference.
      </div>
    </footer>
  `
}

function createHtml(template, {
  path,
  title,
  description,
  type = 'website',
  article = null
}) {
  title = formatTitle(title)
  const canonical =
    path === '/'
      ? `${SITE_URL}/`
      : `${SITE_URL}${path}`

  const articleMeta = article
    ? `
    <meta name="author" content="Manimaran Thangaraj" />
    <meta property="article:author" content="${SITE_URL}/about" />
    <meta property="article:published_time" content="${esc(article.publishedAt || '2026-01-15T08:00:00+05:30')}" />
    <meta property="article:modified_time" content="${esc(article.updatedAt || '2026-11-12T08:00:00+05:30')}" />
    `
    : ''

  const schema = article
    ? {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        description,
        url: canonical,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonical
        },
        author: {
          '@type': 'Person',
          name: 'Manimaran Thangaraj',
          url: `${SITE_URL}/about`,
          jobTitle: 'Founder & Lead Engineer'
        },
        publisher: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${SITE_URL}/`,
          logo: {
            '@type': 'ImageObject',
            url: LOGO_URL
          }
        },
        datePublished: article.publishedAt || '2026-01-15T08:00:00+05:30',
        dateModified: article.updatedAt || '2026-11-12T08:00:00+05:30'
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        url: canonical,
        isPartOf: {
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${SITE_URL}/`
        }
      }

  const cleanSchema = JSON.stringify(schema, (_, value) =>
    value === undefined ? undefined : value
  )

  let html = template

  html = html.replace(
    /<title[^>]*>[\s\S]*?<\/title>/i,
    `<title data-rh="true">${esc(title)}</title>`
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?name="description"[^>]*>/i,
    `<meta data-rh="true" name="description" content="${esc(description)}" />`
  )

  html = html.replace(
    /<link\s+(?:data-rh="true"\s+)?rel="canonical"[^>]*>/gi,
    ''
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?property="og:title"[^>]*>/i,
    `<meta data-rh="true" property="og:title" content="${esc(title)}" />`
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?property="og:description"[^>]*>/i,
    `<meta data-rh="true" property="og:description" content="${esc(description)}" />`
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?property="og:url"[^>]*>/i,
    `<meta data-rh="true" property="og:url" content="${canonical}" />`
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?name="twitter:title"[^>]*>/i,
    `<meta data-rh="true" name="twitter:title" content="${esc(title)}" />`
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?name="twitter:description"[^>]*>/i,
    `<meta data-rh="true" name="twitter:description" content="${esc(description)}" />`
  )

  html = html.replace(
    /<meta\s+(?:data-rh="true"\s+)?name="robots"[^>]*>/i,
    `<meta data-rh="true" name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`
  )

  if (path !== '/') {
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/gi,
      ''
    )
  }

  let extraSchemasTag = ''
  if (path.startsWith('/tool/')) {
    const toolSlug = path.replace('/tool/', '')
    const guide = toolGuides[toolSlug]
    const tool = tools.find((t) => t.slug === toolSlug)
    const toolName = tool ? tool.name : title
    const categoryObj = tool ? categories.find((c) => c.slug === tool.category) : null
    const categoryName = categoryObj ? categoryObj.name : 'Tools'
    const categoryUrl = categoryObj ? `${SITE_URL}/category/${categoryObj.slug}` : `${SITE_URL}/`

    const softwareSchema = {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: toolName,
      url: canonical,
      applicationCategory: 'UtilityApplication',
      applicationSubCategory: categoryName,
      operatingSystem: 'All',
      browserRequirements: 'Requires JavaScript. Requires HTML5.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR'
      },
      author: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: `${SITE_URL}/`
      },
      description
    }

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${SITE_URL}/`
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: categoryName,
          item: categoryUrl
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: toolName,
          item: canonical
        }
      ]
    }

    let extraSchemas = [softwareSchema, breadcrumbSchema]

    if (guide && Array.isArray(guide.faqs) && guide.faqs.length > 0) {
      extraSchemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: guide.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer
          }
        }))
      })
    }

    extraSchemasTag = extraSchemas
      .map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`)
      .join('\n')
  } else if (path.startsWith('/category/')) {
    const slug = path.replace('/category/', '')
    const category = categories.find((c) => c.slug === slug)
    const categoryName = category ? category.name : 'Category'
    const categoryTools = tools.filter((t) => t.category === slug && t.status === 'live')

    const itemListSchema = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${categoryName} Calculators`,
      description,
      numberOfItems: categoryTools.length,
      itemListElement: categoryTools.map((t, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: t.name,
        url: `${SITE_URL}/tool/${t.slug}`
      }))
    }

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${SITE_URL}/`
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: categoryName,
          item: canonical
        }
      ]
    }

    extraSchemasTag = [itemListSchema, breadcrumbSchema]
      .map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`)
      .join('\n')
  } else if (path.startsWith('/articles/')) {
    const articleTitle = article ? article.title : title
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${SITE_URL}/`
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Articles',
          item: `${SITE_URL}/articles`
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: articleTitle,
          item: canonical
        }
      ]
    }

    extraSchemasTag = `<script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>`
  }

  html = html.replace(
    '</head>',
    `
    <link data-rh="true" rel="canonical" href="${canonical}" />
    ${articleMeta}
    <script type="application/ld+json">${cleanSchema}</script>
    ${extraSchemasTag}
    </head>
    `
  )

  // Inject pre-rendered initial static content inside <div id="root"></div>
  const bodyContent = renderBodyHtml(path, { title, description }, article)
  if (bodyContent) {
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root">${bodyContent}</div>`
    )
  }

  return html
}

function writeRoute(template, path, seo, article = null) {
  const routeDir =
    path === '/'
      ? DIST
      : resolve(DIST, path.replace(/^\/|\/$/g, ''))

  mkdirSync(routeDir, { recursive: true })

  const output = resolve(routeDir, 'index.html')

  writeFileSync(
    output,
    createHtml(template, {
      path,
      title: seo.title,
      description: seo.description,
      type: article ? 'article' : 'website',
      article
    }),
    'utf8'
  )

  console.log(`Generated ${path}`)
}

const templatePath = resolve(DIST, 'index.html')

if (!existsSync(templatePath)) {
  throw new Error('dist/index.html not found. Run vite build first.')
}

const template = readFileSync(templatePath, 'utf8')

// Static pages
for (const [path, seo] of Object.entries(STATIC_SEO)) {
  writeRoute(template, path, seo)
}

// Categories - FIX: Use CATEGORY_SEO from src/data/seo.js
for (const category of categories) {
  const path = `/category/${category.slug}`
  const seo = CATEGORY_SEO[category.slug] || {
    title: `${category.name} Calculators & Tools | Calciverse`,
    description: `Free ${category.name.toLowerCase()} calculators and online tools from Calciverse.`
  }

  writeRoute(template, path, seo)
}

// Tools
for (const tool of tools.filter((t) => t.status === 'live')) {
  const path = `/tool/${tool.slug}`

  writeRoute(
    template,
    path,
    getToolSEO(tool)
  )
}

// Articles
for (const article of articles.filter((a) => a.status === 'live')) {
  const path = `/articles/${article.slug}`

  writeRoute(
    template,
    path,
    getArticleSEO(article),
    article
  )
}

console.log('Route-specific SEO HTML generation complete with static body content.')
