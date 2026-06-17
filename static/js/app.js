// Global State
let allReleases = [];
let activeFilters = {
    search: '',
    type: 'all'
};
let selectedRelease = null;

// Constant Constants
const TWITTER_URL_LEN = 23; // Twitter counts all URLs as 23 characters
const TWEET_MAX_CHARS = 280;

// DOM Elements
const elements = {
    btnRefresh: document.getElementById('btn-refresh'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
    themeIconSun: document.getElementById('theme-icon-sun'),
    themeIconMoon: document.getElementById('theme-icon-moon'),
    syncStatus: document.getElementById('sync-status'),
    statusText: document.getElementById('status-text'),
    searchInput: document.getElementById('search-input'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    filterContainer: document.getElementById('filter-container'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    btnRetry: document.getElementById('btn-retry'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    timeline: document.getElementById('timeline'),
    
    // Tweet Drawer Elements
    tweetDrawer: document.getElementById('tweet-drawer'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    btnCloseDrawer: document.getElementById('btn-close-drawer'),
    btnCancelTweet: document.getElementById('btn-cancel-tweet'),
    btnShareTwitter: document.getElementById('btn-share-twitter'),
    tweetPreviewBadge: document.getElementById('tweet-preview-badge'),
    tweetPreviewDate: document.getElementById('tweet-preview-date'),
    tweetPreviewText: document.getElementById('tweet-preview-text'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    charProgress: document.getElementById('char-progress'),
    lengthWarning: document.getElementById('length-warning')
};

// ==========================================================================
// Theme Management
// ==========================================================================
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
}

function setTheme(theme) {
    if (theme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        elements.themeIconSun.classList.remove('hidden');
        elements.themeIconMoon.classList.add('hidden');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.themeIconMoon.classList.remove('hidden');
        elements.themeIconSun.classList.add('hidden');
    }
    localStorage.setItem('theme', theme);
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark-theme');
    setTheme(isDark ? 'light' : 'dark');
}

// ==========================================================================
// Data Fetching & Sync
// ==========================================================================
async function fetchReleases(forceRefresh = false) {
    showState('loading');
    setSyncingState(true);
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            allReleases = result.data;
            updateSyncStatus(result.source, result.last_updated, result.warning);
            renderTimeline();
        } else {
            throw new Error(result.error || 'Unknown error occurred.');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        elements.errorMessage.textContent = error.message || 'Failed to fetch release notes from server.';
        showState('error');
    } finally {
        setSyncingState(false);
    }
}

function setSyncingState(isSyncing) {
    const syncIcon = elements.btnRefresh.querySelector('svg');
    const btnText = elements.btnRefresh.querySelector('.btn-text');
    const indicator = elements.syncStatus.querySelector('.status-indicator');
    
    if (isSyncing) {
        elements.btnRefresh.disabled = true;
        syncIcon.classList.add('loading');
        btnText.textContent = 'Syncing...';
        indicator.className = 'status-indicator loading';
        elements.statusText.textContent = 'Fetching feed...';
    } else {
        elements.btnRefresh.disabled = false;
        syncIcon.classList.remove('loading');
        btnText.textContent = 'Refresh';
        indicator.className = 'status-indicator success';
    }
}

function updateSyncStatus(source, timeStr, warning) {
    let displayText = `Last synced: ${timeStr} (${source})`;
    if (warning) {
        displayText = `⚠️ Cached (offline): ${timeStr}`;
        elements.syncStatus.querySelector('.status-indicator').className = 'status-indicator error';
        console.warn('Backend warning:', warning);
    }
    elements.statusText.textContent = displayText;
}

// ==========================================================================
// Card Rendering & Filter System
// ==========================================================================
function renderTimeline() {
    // Apply filters
    const filtered = allReleases.filter(release => {
        // Type filter
        if (activeFilters.type !== 'all' && release.type.toLowerCase() !== activeFilters.type.toLowerCase()) {
            return false;
        }
        
        // Search filter
        if (activeFilters.search) {
            const query = activeFilters.search.toLowerCase();
            const inDate = release.date.toLowerCase().includes(query);
            const inType = release.type.toLowerCase().includes(query);
            const inText = release.text.toLowerCase().includes(query);
            return inDate || inType || inText;
        }
        
        return true;
    });

    // Clear timeline container
    elements.timeline.innerHTML = '';
    
    if (filtered.length === 0) {
        showState('empty');
        return;
    }

    showState('timeline');
    
    filtered.forEach((release, index) => {
        const card = document.createElement('div');
        const typeClass = `type-${release.type.toLowerCase()}`;
        card.className = `timeline-card ${typeClass}`;
        
        // Stagger animation timing slightly for smooth initial transition
        card.style.animationDelay = `${Math.min(index * 0.05, 1)}s`;
        
        card.innerHTML = `
            <div class="card-content-wrapper" style="--color-type: var(--color-${release.type.toLowerCase()}, var(--color-general))">
                <div class="card-header">
                    <div class="card-meta">
                        <span class="badge">${release.type}</span>
                        <span class="card-date">${release.date}</span>
                    </div>
                </div>
                <div class="card-body">
                    ${release.html}
                </div>
                <div class="card-footer">
                    <a href="${release.url}" target="_blank" rel="noopener noreferrer" class="btn-card-action" aria-label="Read original documentation for update on ${release.date}">
                        <svg viewBox="0 0 24 24" width="14" height="14">
                            <path fill="currentColor" d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/>
                        </svg>
                        <span>GCP Docs</span>
                    </a>
                    <button class="btn-card-action btn-card-tweet" aria-label="Compose a Tweet about this update">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            </div>
        `;
        
        // Hook Tweet Button Event
        const tweetBtn = card.querySelector('.btn-card-tweet');
        tweetBtn.addEventListener('click', () => openTweetDrawer(release));
        
        elements.timeline.appendChild(card);
    });
}

function showState(state) {
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.timeline.classList.add('hidden');
    
    if (state === 'loading') {
        elements.loadingState.classList.remove('hidden');
    } else if (state === 'error') {
        elements.errorState.classList.remove('hidden');
    } else if (state === 'empty') {
        elements.emptyState.classList.remove('hidden');
    } else if (state === 'timeline') {
        elements.timeline.classList.remove('hidden');
    }
}

// ==========================================================================
// Filter and Search Action Listeners
// ==========================================================================
function setupFilters() {
    // Search input
    elements.searchInput.addEventListener('input', (e) => {
        activeFilters.search = e.target.value;
        if (activeFilters.search) {
            elements.btnClearSearch.classList.remove('hidden');
        } else {
            elements.btnClearSearch.classList.add('hidden');
        }
        renderTimeline();
    });
    
    // Clear search
    elements.btnClearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        activeFilters.search = '';
        elements.btnClearSearch.classList.add('hidden');
        renderTimeline();
        elements.searchInput.focus();
    });
    
    // Category chips
    elements.filterContainer.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        
        // Remove active class from all chips
        elements.filterContainer.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        
        // Add active class to clicked chip
        chip.classList.add('active');
        
        activeFilters.type = chip.dataset.type;
        renderTimeline();
    });
    
    // Retry button
    elements.btnRetry.addEventListener('click', () => fetchReleases(true));
    
    // Reset filters empty state
    elements.btnResetFilters.addEventListener('click', () => {
        elements.searchInput.value = '';
        activeFilters.search = '';
        elements.btnClearSearch.classList.add('hidden');
        
        elements.filterContainer.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        elements.filterContainer.querySelector('[data-type="all"]').classList.add('active');
        activeFilters.type = 'all';
        
        renderTimeline();
    });
}

// ==========================================================================
// Tweet Drawer Compose Engine
// ==========================================================================
function openTweetDrawer(release) {
    selectedRelease = release;
    
    // Setup preview
    elements.tweetPreviewBadge.textContent = release.type;
    elements.tweetPreviewBadge.className = `preview-badge badge`;
    elements.tweetPreviewBadge.style.setProperty('--color-type', `var(--color-${release.type.toLowerCase()})`);
    elements.tweetPreviewBadge.style.setProperty('--color-type-bg', `var(--color-${release.type.toLowerCase()}-bg)`);
    elements.tweetPreviewBadge.style.setProperty('--color-type-border', `var(--color-${release.type.toLowerCase()}-border)`);
    
    elements.tweetPreviewDate.textContent = release.date;
    elements.tweetPreviewText.textContent = release.text;
    
    // Generate draft
    const draftText = draftTweet(release);
    elements.tweetTextarea.value = draftText;
    
    // Open drawer
    elements.tweetDrawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden'; // prevent scrolling main dashboard
    
    // Initial char count check
    updateCharCounter();
    elements.tweetTextarea.focus();
}

function closeTweetDrawer() {
    elements.tweetDrawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = ''; // restore scrolling
    selectedRelease = null;
}

function draftTweet(release) {
    const typeTag = release.type;
    const dateTag = release.date;
    
    // Compose metadata tags
    const prefix = `🚀 BigQuery Update (${typeTag} - ${dateTag}):\n`;
    const suffix = `\n\n${release.url} #BigQuery #GoogleCloud`;
    
    // Calculate total character footprint of meta fields (Twitter URLs count as 23)
    const suffixLenForCount = 2 + TWITTER_URL_LEN + 24; // '\n\n' (2) + URL (23) + ' #BigQuery #GoogleCloud' (24)
    const occupiedLength = prefix.length + suffixLenForCount;
    
    const availableForDescription = TWEET_MAX_CHARS - occupiedLength;
    
    // Clean and collapse double lines/whitespaces
    let cleanText = release.text.replace(/\s+/g, ' ').trim();
    
    if (cleanText.length > availableForDescription) {
        cleanText = cleanText.substring(0, availableForDescription - 3).trim() + '...';
    }
    
    return `${prefix}${cleanText}${suffix}`;
}

function updateCharCounter() {
    const text = elements.tweetTextarea.value;
    
    // Standard Twitter calculation
    // Matches URLs to count them as 23 characters regardless of length
    const urlRegex = /https?:\/\/[^\s]+/g;
    let computedLength = text.length;
    
    const urls = text.match(urlRegex) || [];
    urls.forEach(url => {
        computedLength = computedLength - url.length + TWITTER_URL_LEN;
    });
    
    elements.charCounter.textContent = `${computedLength} / ${TWEET_MAX_CHARS}`;
    
    // Update SVG progress circle ring
    const radius = 9;
    const circumference = 2 * Math.PI * radius; // 56.548
    
    const percent = Math.min((computedLength / TWEET_MAX_CHARS) * 100, 100);
    const strokeOffset = circumference - (percent / 100) * circumference;
    elements.charProgress.style.strokeDashoffset = strokeOffset;
    
    // Color states based on length warnings
    if (computedLength > TWEET_MAX_CHARS) {
        elements.charProgress.style.stroke = '#f43f5e'; // red
        elements.charCounter.style.color = '#f43f5e';
        elements.lengthWarning.classList.remove('hidden');
    } else if (computedLength > TWEET_MAX_CHARS - 20) {
        elements.charProgress.style.stroke = '#f97316'; // orange warnings
        elements.charCounter.style.color = '#f97316';
        elements.lengthWarning.classList.add('hidden');
    } else {
        elements.charProgress.style.stroke = 'var(--primary-color)';
        elements.charCounter.style.color = 'var(--text-muted)';
        elements.lengthWarning.classList.add('hidden');
    }
}

function setupDrawerEvents() {
    // Close actions
    elements.btnCloseDrawer.addEventListener('click', closeTweetDrawer);
    elements.btnCancelTweet.addEventListener('click', closeTweetDrawer);
    elements.drawerBackdrop.addEventListener('click', closeTweetDrawer);
    
    // Close on Escape Key
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.tweetDrawer.getAttribute('aria-hidden') === 'false') {
            closeTweetDrawer();
        }
    });
    
    // Live input counter
    elements.tweetTextarea.addEventListener('input', updateCharCounter);
    
    // Quick hashtags click
    const tagButtons = document.querySelectorAll('.hashtag-chip');
    tagButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const hashtag = btn.dataset.tag;
            const currentText = elements.tweetTextarea.value;
            
            // Check if hashtag already exists in the text
            if (currentText.includes(hashtag)) return;
            
            // Append with proper spaces
            if (currentText.endsWith(' ')) {
                elements.tweetTextarea.value = currentText + hashtag;
            } else {
                elements.tweetTextarea.value = currentText + ' ' + hashtag;
            }
            updateCharCounter();
        });
    });
    
    // Share on Twitter Action
    elements.btnShareTwitter.addEventListener('click', () => {
        const text = elements.tweetTextarea.value;
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
    });
}

// ==========================================================================
// App Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupFilters();
    setupDrawerEvents();
    
    // Toggle theme button
    elements.btnThemeToggle.addEventListener('click', toggleTheme);
    
    // Refresh action
    elements.btnRefresh.addEventListener('click', () => fetchReleases(true));
    
    // Load initial feed (cache-first standard)
    fetchReleases(false);
});
