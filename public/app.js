const urlInput = document.getElementById('urlInput');
const crawlBtn = document.getElementById('crawlBtn');
const loading = document.getElementById('loading');
const result = document.getElementById('result');
const resultContent = document.getElementById('resultContent');
const downloadBtn = document.getElementById('downloadBtn');
const historyList = document.getElementById('historyList');

let currentReport = null;

function getOptions() {
    return {
        links: document.getElementById('optLinks').checked,
        meta: document.getElementById('optMeta').checked,
        seo: document.getElementById('optSEO').checked,
        text: document.getElementById('optText').checked,
        images: document.getElementById('optImages').checked,
        spa: document.getElementById('optSPA')?.checked || false,
        pwa: document.getElementById('optPWA')?.checked || false
    };
}

function getMode() {
    return document.querySelector('input[name="mode"]:checked').value;
}

function getTimeout() {
    return parseInt(document.getElementById('timeout').value) || CONFIG.DEFAULT_TIMEOUT || 30000;
}

function getHistory() {
    return JSON.parse(localStorage.getItem('crawlHistory') || '[]');
}

function saveHistory(record) {
    const history = getHistory();
    history.unshift(record);
    localStorage.setItem('crawlHistory', JSON.stringify(history.slice(0, CONFIG.MAX_HISTORY)));
}

function escapeHtml(text) {
    if (!text) return '';
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderHistory() {
    const history = getHistory();
    historyList.innerHTML = history.length ? '' : '<p>No crawl history yet.</p>';
    
    history.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <div class="info">
                <div class="url">${escapeHtml(item.url)}</div>
                <div class="meta">${new Date(item.timestamp).toLocaleString()} | ${Object.entries(item.options).filter(([_, v]) => v).map(([k]) => k).join(', ')}</div>
            </div>
            <div class="actions">
                <button onclick="viewReport('${item.filename}')">View</button>
                <button onclick="deleteHistory(${index})">Delete</button>
            </div>
        `;
        historyList.appendChild(div);
    });
}

function displayResult(data) {
    let html = '';
    
    if (data.data.links && data.data.links.length > 0) {
        html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> Links (${data.data.links.length})</h3><div class="collapsible-content"><div class="link-list">`;
        data.data.links.forEach(link => {
            html += `<a href="${escapeHtml(link)}" target="_blank" class="link-item">${escapeHtml(link)}</a>`;
        });
        html += `</div></div></div>`;
    } else if (data.options.links) {
        html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> Links</h3><div class="collapsible-content"><p class="empty">No links found</p></div></div>`;
    }
    
    if (data.data.meta) {
        const metaKeys = Object.keys(data.data.meta).filter(k => data.data.meta[k]);
        if (metaKeys.length > 0) {
            html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> Meta Tags (${metaKeys.length})</h3><div class="collapsible-content"><table class="meta-table">`;
            metaKeys.forEach(key => {
                const value = data.data.meta[key].length > 150 ? data.data.meta[key].substring(0, 150) + '...' : data.data.meta[key];
                html += `<tr><td>${escapeHtml(key)}</td><td>${escapeHtml(value)}</td></tr>`;
            });
            html += `</table></div></div>`;
        }
    }
    
    if (data.data.seo) {
        html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> SEO Data</h3><div class="collapsible-content"><div class="seo-grid">`;
        if (data.data.seo.canonical) html += `<div class="seo-card"><h4>Canonical URL</h4><p>${escapeHtml(data.data.seo.canonical)}</p></div>`;
        if (data.data.seo.robots) html += `<div class="seo-card"><h4>Robots</h4><p>${escapeHtml(data.data.seo.robots)}</p></div>`;
        if (data.data.seo.keywords) html += `<div class="seo-card"><h4>Keywords</h4><p>${escapeHtml(data.data.seo.keywords)}</p></div>`;
        if (data.data.seo.h1 && data.data.seo.h1.length > 0) html += `<div class="seo-card"><h4>H1 Headings</h4><ul>${data.data.seo.h1.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul></div>`;
        if (data.data.seo.h2 && data.data.seo.h2.length > 0) html += `<div class="seo-card"><h4>H2 Headings</h4><ul>${data.data.seo.h2.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul></div>`;
        if (data.data.seo.h3 && data.data.seo.h3.length > 0) html += `<div class="seo-card"><h4>H3 Headings</h4><ul>${data.data.seo.h3.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul></div>`;
        html += `</div></div></div>`;
    }
    
    if (data.data.text) {
        const text = data.data.text.length > 3000 ? data.data.text.substring(0, 3000) : data.data.text;
        html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> Text Content (${data.data.text.length} chars)</h3><div class="collapsible-content"><pre class="text-content">${escapeHtml(text)}${data.data.text.length > 3000 ? '\n\n... (truncated for display, see full report)' : ''}</pre></div></div>`;
    }
    
    if (data.data.images && data.data.images.length > 0) {
        html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> Images (${data.data.images.length})</h3><div class="collapsible-content"><div class="img-grid">`;
        data.data.images.forEach(img => {
            html += `<div class="img-card"><img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.alt)}" onerror="this.style.display='none'"><div class="img-info">${escapeHtml(img.alt) || escapeHtml(img.src)}</div></div>`;
        });
        html += `</div></div></div>`;
    } else if (data.options.images) {
        html += `<div class="result-section"><h3 class="collapsible"><span class="chevron">&#9660;</span> Images</h3><div class="collapsible-content"><p class="empty">No images found</p></div></div>`;
    }
    
    resultContent.innerHTML = html;
    attachCollapsibleHandlers();
}

crawlBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) return alert('Please enter a URL');
    
    const options = getOptions();
    if (!Object.values(options).some(v => v)) return alert('Select at least one option');
    
    const mode = getMode();
    const timeout = getTimeout();
    
    crawlBtn.disabled = true;
    loading.classList.remove('hidden');
    result.classList.add('hidden');
    
    try {
        const res = await fetch('/api/crawl', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, options, mode, timeout })
        });
        
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Crawl failed');
        
        currentReport = data;
        displayResult(data);
        saveHistory(data);
        renderHistory();
        result.classList.remove('hidden');
    } catch (err) {
        resultContent.innerHTML = `<div class="error">${err.message}</div>`;
        result.classList.remove('hidden');
    } finally {
        crawlBtn.disabled = false;
        loading.classList.add('hidden');
    }
});

downloadBtn.addEventListener('click', () => {
    if (currentReport) {
        window.open(`/api/reports/${currentReport.filename}`, '_blank');
    }
});

window.viewReport = (filename) => {
    window.open(`/api/reports/${filename}`, '_blank');
};

window.deleteHistory = (index) => {
    const history = getHistory();
    history.splice(index, 1);
    localStorage.setItem('crawlHistory', JSON.stringify(history));
    renderHistory();
}

function attachCollapsibleHandlers() {
    document.querySelectorAll('.collapsible').forEach(h3 => {
        h3.addEventListener('click', function() {
            this.classList.toggle('collapsed');
            const content = this.nextElementSibling;
            content.style.display = content.style.display === 'none' ? 'block' : 'none';
        });
    });
    document.querySelectorAll('.collapsible').forEach(h => h.classList.add('collapsed'));
    document.querySelectorAll('.collapsible-content').forEach(c => c.style.display = 'none');
};

function clearInput() {
    document.getElementById('urlInput').value = '';
    document.getElementById('clearBtn').style.display = 'none';
    document.getElementById('urlInput').focus();
}

document.getElementById('urlInput').addEventListener('input', function () {
    document.getElementById('clearBtn').style.display = this.value ? 'inline' : 'none';
});

function setUrl(url) {
    const input = document.getElementById('urlInput');
    input.value = url;
    input.dispatchEvent(new Event('input'));
}

renderHistory();