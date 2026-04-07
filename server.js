require('dotenv').config();

const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || 'localhost';

const CRAWLER_TIMEOUT = parseInt(process.env.CRAWLER_TIMEOUT) || 30000;
const CRAWLER_DYNAMIC_TIMEOUT = parseInt(process.env.CRAWLER_DYNAMIC_TIMEOUT) || 45000;
const CRAWLER_DETECT_TIMEOUT = parseInt(process.env.CRAWLER_DETECT_TIMEOUT) || 15000;
const USER_AGENT = process.env.USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
const PUPPETEER_HEADLESS = process.env.PUPPETEER_HEADLESS || 'new';
const PUPPETEER_ARGS = (process.env.PUPPETEER_ARGS || '--no-sandbox,--disable-setuid-sandbox,--disable-dev-shm-usage').split(',');
const MAX_HISTORY = parseInt(process.env.MAX_HISTORY) || 50;
const REPORTS_DIR = path.join(__dirname, process.env.REPORTS_DIR || 'reports');
if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function extractLinks($) {
    const links = [];
    $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
            links.push(href);
        }
    });
    return [...new Set(links)];
}

function extractMeta($) {
    const meta = {};
    $('meta').each((_, el) => {
        const name = $(el).attr('name') || $(el).attr('property');
        const content = $(el).attr('content');
        if (name && content) {
            meta[name] = content;
        }
    });
    meta.title = $('title').text() || '';
    return meta;
}

function extractSEO($) {
    const seo = {
        h1: [],
        h2: [],
        h3: [],
        canonical: '',
        robots: '',
        keywords: ''
    };
    $('h1').each((_, el) => { seo.h1.push($(el).text().trim()); });
    $('h2').each((_, el) => { seo.h2.push($(el).text().trim()); });
    $('h3').each((_, el) => { seo.h3.push($(el).text().trim()); });
    $('link[rel="canonical"]').each((_, el) => { seo.canonical = $(el).attr('href') || ''; });
    $('meta[name="robots"]').each((_, el) => { seo.robots = $(el).attr('content') || ''; });
    $('meta[name="keywords"]').each((_, el) => { seo.keywords = $(el).attr('content') || ''; });
    return seo;
}

function extractText($) {
    $('script, style, noscript').remove();
    return $('body').text().replace(/\s+/g, ' ').trim();
}

function extractImages($) {
    const images = [];
    $('img').each((_, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src');
        const alt = $(el).attr('alt') || '';
        if (src) {
            images.push({ src, alt });
        }
    });
    return images;
}

async function crawlDynamicPage(url, timeout = CRAWLER_DYNAMIC_TIMEOUT) {
    const browser = await puppeteer.launch({
        headless: PUPPETEER_HEADLESS,
        args: PUPPETEER_ARGS
    });
    try {
        const page = await browser.newPage();
        await page.setUserAgent(USER_AGENT);
        await page.goto(url, { waitUntil: 'networkidle0', timeout });
        const html = await page.content();
        return { html, success: true };
    } catch (error) {
        return { html: null, success: false, error: error.message };
    } finally {
        await browser.close();
    }
}

async function detectPageType(url) {
    try {
        const response = await axios.get(url, {
            timeout: CRAWLER_DETECT_TIMEOUT,
            headers: { 'User-Agent': USER_AGENT }
        });
        const $ = cheerio.load(response.data);
        const bodyText = $('body').text().trim();
        const bodyChildren = $('body').children().length;
        const hasAngular = /ng-app|angular\.module|x-ng-app/i.test(response.data);
        const hasReact = /react-root|react-dom|__REACT__|data-reactroot/i.test(response.data);
        const hasVue = /v-app|#app|vue-app/i.test(response.data);
        const hasFramework = hasAngular || hasReact || hasVue;
        
        const isDynamic = !bodyText || bodyChildren < 3 || hasFramework;
        return isDynamic ? 'dynamic' : 'static';
    } catch (error) {
        return 'dynamic';
    }
}

function generateHTMLReport(url, data, options, timestamp) {
    let html = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Crawl Report - ${url}</title>
    <style>
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 1200px; margin: 0 auto; padding: 20px; background: #f8f9fa; color: #333; line-height: 1.6; }
        .header { background: #fff; padding: 30px; border-radius: 8px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        h1 { color: #1a1a1a; margin: 0 0 15px 0; font-size: 28px; }
        .meta-info { display: flex; flex-wrap: wrap; gap: 20px; }
        .meta-item { background: #e9ecef; padding: 8px 16px; border-radius: 20px; font-size: 14px; }
        h2 { color: #495057; margin: 30px 0 15px 0; padding-bottom: 10px; border-bottom: 2px solid #dee2e6; display: flex; align-items: center; gap: 10px; cursor: pointer; user-select: none; }
        h2:hover { color: #228be6; }
        h2 .count { background: #228be6; color: #fff; padding: 2px 10px; border-radius: 12px; font-size: 14px; font-weight: normal; }
        h2 .chevron { transition: transform 0.2s; font-size: 18px; }
        h2.collapsed .chevron { transform: rotate(-90deg); }
        h2.collapsed + .data-section { display: none; }
        .data-section { background: #fff; border-radius: 8px; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .links-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; }
        .links-grid a { display: block; padding: 8px 12px; background: #f1f3f5; border-radius: 4px; text-decoration: none; color: #228be6; word-break: break-all; font-size: 13px; }
        .links-grid a:hover { background: #e9ecef; }
        .meta-table { width: 100%; border-collapse: collapse; }
        .meta-table td { padding: 10px; border-bottom: 1px solid #e9ecef; }
        .meta-table td:first-child { font-weight: bold; width: 180px; color: #495057; background: #f8f9fa; }
        .seo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 15px; }
        .seo-card { background: #f8f9fa; padding: 15px; border-radius: 8px; }
        .seo-card h4 { margin: 0 0 10px 0; color: #495057; }
        .seo-card ul { margin: 0; padding-left: 20px; }
        .seo-card li { margin: 4px 0; font-size: 14px; }
        .text-content { white-space: pre-wrap; word-wrap: break-word; max-height: none; font-size: 14px; background: #f8f9fa; padding: 20px; border-radius: 8px; }
        .img-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 15px; }
        .img-card { background: #f8f9fa; border-radius: 8px; overflow: hidden; }
        .img-card img { width: 100%; height: 150px; object-fit: cover; }
        .img-card .img-info { padding: 10px; font-size: 12px; color: #666; word-break: break-all; }
        .empty { color: #868e96; font-style: italic; }
    </style>
    <script>
        document.addEventListener('DOMContentLoaded', function() {
            document.querySelectorAll('h2').forEach(function(h2) {
                h2.addEventListener('click', function() {
                    this.classList.toggle('collapsed');
                });
            });
        });
    </script>
</head>
<body>
    <div class="header">
        <h1>Crawl Report</h1>
        <div class="meta-info">
            <div class="meta-item"><strong>URL:</strong> ${url}</div>
            <div class="meta-item"><strong>Date:</strong> ${new Date(timestamp).toLocaleString()}</div>
        </div>
    </div>`;

    if (options.links && data.links && data.links.length > 0) {
        html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> Links <span class="count">${data.links.length}</span></h2><div class="data-section"><div class="links-grid">`;
        data.links.forEach(link => {
            html += `<a href="${link}" target="_blank">${link}</a>`;
        });
        html += `</div></div>`;
    } else if (options.links) {
        html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> Links <span class="count">0</span></h2><div class="data-section"><p class="empty">No links found</p></div>`;
    }

    if (options.meta && data.meta) {
        const metaKeys = Object.keys(data.meta).filter(k => data.meta[k]);
        if (metaKeys.length > 0) {
            html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> Meta Tags <span class="count">${metaKeys.length}</span></h2><div class="data-section"><table class="meta-table">`;
            metaKeys.forEach(key => {
                const value = data.meta[key].length > 200 ? data.meta[key].substring(0, 200) + '...' : data.meta[key];
                html += `<tr><td>${key}</td><td>${value}</td></tr>`;
            });
            html += `</table></div>`;
        }
    }

    if (options.seo && data.seo) {
        html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> SEO Data</h2><div class="data-section"><div class="seo-grid">`;
        if (data.seo.canonical) {
            html += `<div class="seo-card"><h4>Canonical URL</h4><p>${data.seo.canonical}</p></div>`;
        }
        if (data.seo.robots) {
            html += `<div class="seo-card"><h4>Robots</h4><p>${data.seo.robots}</p></div>`;
        }
        if (data.seo.keywords) {
            html += `<div class="seo-card"><h4>Keywords</h4><p>${data.seo.keywords}</p></div>`;
        }
        if (data.seo.h1 && data.seo.h1.length > 0) {
            html += `<div class="seo-card"><h4>H1 Headings</h4><ul>${data.seo.h1.map(h => `<li>${h}</li>`).join('')}</ul></div>`;
        }
        if (data.seo.h2 && data.seo.h2.length > 0) {
            html += `<div class="seo-card"><h4>H2 Headings</h4><ul>${data.seo.h2.map(h => `<li>${h}</li>`).join('')}</ul></div>`;
        }
        if (data.seo.h3 && data.seo.h3.length > 0) {
            html += `<div class="seo-card"><h4>H3 Headings</h4><ul>${data.seo.h3.map(h => `<li>${h}</li>`).join('')}</ul></div>`;
        }
        html += `</div></div>`;
    }

    if (options.text && data.text) {
        const textLen = data.text.length;
        html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> Text Content <span class="count">${textLen} chars</span></h2><div class="data-section"><pre class="text-content">${escapeHtml(data.text)}</pre></div>`;
    }

    if (options.images && data.images && data.images.length > 0) {
        html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> Images <span class="count">${data.images.length}</span></h2><div class="data-section"><div class="img-grid">`;
        data.images.forEach(img => {
            html += `<div class="img-card"><img src="${img.src}" alt="${escapeHtml(img.alt)}" onerror="this.style.display='none'"><div class="img-info">${img.alt || img.src}</div></div>`;
        });
        html += `</div></div>`;
    } else if (options.images) {
        html += `<h2 class="collapsed"><span class="chevron">&#9660;</span> Images <span class="count">0</span></h2><div class="data-section"><p class="empty">No images found</p></div>`;
    }

    html += `</body></html>`;
    return html;
}

function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

app.post('/api/crawl', async (req, res) => {
    try {
        const { url, options, mode, timeout } = req.body;
        
        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }

        const actualTimeout = Math.min(Math.max(timeout || CRAWLER_TIMEOUT, 15000), 60000);
        
        let pageMode = mode || 'auto';
        if (pageMode === 'auto') {
            pageMode = await detectPageType(url);
        }

        let html;
        let usedMode = pageMode;

        if (pageMode === 'dynamic') {
            const result = await crawlDynamicPage(url, actualTimeout);
            if (!result.success) {
                return res.status(500).json({ error: `Dynamic crawl failed: ${result.error}` });
            }
            html = result.html;
        } else {
            const response = await axios.get(url, {
                timeout: CRAWLER_TIMEOUT,
                headers: { 'User-Agent': USER_AGENT }
            });
            html = response.data;
        }

        const $ = cheerio.load(html);
        const data = {};

        if (options.links) data.links = extractLinks($);
        if (options.meta) data.meta = extractMeta($);
        if (options.seo) data.seo = extractSEO($);
        if (options.text) data.text = extractText($);
        if (options.images) data.images = extractImages($);

        const timestamp = Date.now();
        const filename = `report-${timestamp}.html`;
        const filepath = path.join(REPORTS_DIR, filename);
        
        const reportHTML = generateHTMLReport(url, data, options, timestamp);
        fs.writeFileSync(filepath, reportHTML);

        res.json({
            success: true,
            url,
            options,
            mode: usedMode,
            data,
            filename,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/reports/:filename', (req, res) => {
    const filepath = path.join(REPORTS_DIR, req.params.filename);
    if (fs.existsSync(filepath)) {
        res.sendFile(filepath);
    } else {
        res.status(404).send('Report not found');
    }
});

app.listen(PORT, HOST, () => {
    console.log(`Crawler running at http://${HOST}:${PORT}`);
});