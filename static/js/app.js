// State Management
let state = {
    items: [],
    filteredItems: [],
    selectedItem: null,
    searchQuery: '',
    selectedType: 'all',
    sortBy: 'newest',
    loading: false
};

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = refreshBtn.querySelector('.spinner-icon');
const lastUpdatedText = document.getElementById('last-updated-text');
const cardsGrid = document.getElementById('cards-grid');
const itemCountBadge = document.getElementById('item-count');
const loadingState = document.getElementById('loading-state');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const filterChips = document.getElementById('filter-chips');
const sortSelect = document.getElementById('sort-select');
const clearSearchBtn = document.getElementById('clear-search-btn');

// Detail Panel Elements
const detailPanel = document.getElementById('detail-panel');
const panelEmptyState = document.getElementById('panel-empty-state');
const panelContent = document.getElementById('panel-content');
const detailBadge = document.getElementById('detail-badge');
const detailDate = document.getElementById('detail-date');
const detailHtml = document.getElementById('detail-html');
const detailSourceLink = document.getElementById('detail-source-link');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const tweetBtn = document.getElementById('tweet-btn');
const copyBtn = document.getElementById('copy-btn');
const backToFeedBtn = document.getElementById('back-to-feed-btn');
const progressCircle = document.querySelector('.progress-ring__circle');

// Theme Switch Elements
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const sunIcon = themeToggleBtn.querySelector('.sun-icon');
const moonIcon = themeToggleBtn.querySelector('.moon-icon');

// Progress Ring Configuration
const radius = 8;
const circumference = 2 * Math.PI * radius;
if (progressCircle) {
    progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    progressCircle.style.strokeDashoffset = circumference;
}

function setProgress(percent) {
    if (!progressCircle) return;
    const offset = circumference - (percent / 100) * circumference;
    progressCircle.style.strokeDashoffset = offset;
}

// Toast Notifications System
function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${message}</span>
        <button class="toast-close" aria-label="Close message">&times;</button>
    `;
    
    container.appendChild(toast);
    
    // Trigger transition
    setTimeout(() => toast.classList.add('show'), 10);
    
    const closeToast = () => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    };
    
    toast.querySelector('.toast-close').addEventListener('click', closeToast);
    
    // Auto dismiss
    setTimeout(closeToast, 4000);
}

// Fetch data from Flask API
async function fetchReleases() {
    if (state.loading) return;
    
    setLoading(true);
    try {
        const response = await fetch('/api/releases');
        const data = await response.json();
        
        if (data.success) {
            state.items = data.items;
            lastUpdatedText.textContent = `Updated: ${data.last_fetched}`;
            if (data.error) {
                // If there's an error message but success=true, it means we got cached data on fetch failure
                showToast(data.error, 'warning');
            } else {
                showToast('Release feed updated successfully!', 'success');
            }
        } else {
            showToast(`Error: ${data.error || 'Failed to fetch release notes.'}`, 'error');
        }
    } catch (err) {
        console.error('Fetch error:', err);
        showToast('Failed to connect to the server.', 'error');
    } finally {
        setLoading(false);
        applyFiltersAndRender();
    }
}

function setLoading(isLoading) {
    state.loading = isLoading;
    if (isLoading) {
        loadingState.classList.add('hidden');
        emptyState.classList.add('hidden');
        
        // Show shimmer cards during load
        cardsGrid.innerHTML = Array(3).fill().map(() => `
            <div class="skeleton-card">
                <div class="skeleton-header">
                    <div class="skeleton-badge"></div>
                    <div class="skeleton-date"></div>
                </div>
                <div class="skeleton-line"></div>
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
            </div>
        `).join('');
        
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
    } else {
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Generate X/Twitter optimized default tweet string
function generateDefaultTweet(item) {
    const prefix = `📢 BigQuery Update (${item.date}) - ${item.type}:\n\n`;
    const suffix = `\n\nRead more: ${item.link}`;
    
    const urlLength = 23; // X/Twitter wraps all links to 23 chars
    const staticLength = prefix.length + "\n\nRead more: ".length + urlLength;
    const availableLength = 280 - staticLength;
    
    let bodyText = item.text;
    if (bodyText.length > availableLength) {
        bodyText = bodyText.substring(0, availableLength - 3) + "...";
    }
    
    return `${prefix}${bodyText}${suffix}`;
}

// Calculate Twitter/X character length accurately (handling URL standard length)
function calculateXLength(text) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlRegex) || [];
    
    let length = text.length;
    for (const url of urls) {
        length = length - url.length + 23;
    }
    return length;
}

function updateCharCounter() {
    const text = tweetTextarea.value;
    const length = calculateXLength(text);
    charCounter.textContent = `${length} / 280`;
    
    // Progress calculation
    const percent = Math.min((length / 280) * 100, 100);
    setProgress(percent);
    
    // Color states for counter and progress ring
    charCounter.className = 'char-counter';
    if (progressCircle) {
        progressCircle.setAttribute('stroke', 'var(--color-accent)');
    }
    
    if (length > 280) {
        charCounter.classList.add('error');
        if (progressCircle) progressCircle.setAttribute('stroke', 'var(--color-danger)');
        tweetBtn.disabled = true;
        copyBtn.disabled = true;
    } else if (length > 250) {
        charCounter.classList.add('warning');
        if (progressCircle) progressCircle.setAttribute('stroke', 'var(--color-warning)');
        tweetBtn.disabled = false;
        copyBtn.disabled = false;
    } else {
        tweetBtn.disabled = false;
        copyBtn.disabled = false;
    }
}

// Search highlighting helper
function highlightText(text, query) {
    if (!query || !query.trim()) return text;
    const escapedQuery = query.trim().replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    return text.replace(regex, '<mark class="search-highlight">$1</mark>');
}

// Select a release card
function selectItem(item) {
    state.selectedItem = item;
    
    // Highlight card in UI
    document.querySelectorAll('.release-card').forEach(card => {
        if (card.dataset.id === item.id) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    // Update Detail Panel content
    panelEmptyState.classList.add('hidden');
    panelContent.classList.remove('hidden');
    
    // Activate Mobile Drawer
    detailPanel.classList.add('active');
    
    // Type badges
    detailBadge.textContent = item.type;
    detailBadge.className = `type-badge ${item.type.toLowerCase()}`;
    detailDate.textContent = item.date;
    detailHtml.innerHTML = highlightText(item.html || `<p>${item.text}</p>`, state.searchQuery);
    detailSourceLink.href = item.link;
    
    // Generate and set default tweet
    tweetTextarea.value = generateDefaultTweet(item);
    updateCharCounter();
}

// Render the list of cards
function renderCards() {
    cardsGrid.innerHTML = '';
    itemCountBadge.textContent = state.filteredItems.length;
    
    if (state.filteredItems.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    state.filteredItems.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = `release-card ${item.type.toLowerCase()}`;
        card.dataset.id = item.id;
        card.dataset.index = index;
        card.tabIndex = 0; // Accessibility: Make focusable
        
        if (state.selectedItem && state.selectedItem.id === item.id) {
            card.classList.add('selected');
        }
        
        const highlightedPreview = highlightText(item.text, state.searchQuery);
        
        card.innerHTML = `
            <div class="card-header">
                <span class="type-badge ${item.type.toLowerCase()}">${item.type}</span>
                <span class="card-date">${item.date}</span>
            </div>
            <p class="card-preview">${highlightedPreview}</p>
        `;
        
        card.addEventListener('click', () => selectItem(item));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectItem(item);
            }
        });
        cardsGrid.appendChild(card);
    });
}

// Filter, Sort and Search operations
function applyFiltersAndRender() {
    let result = [...state.items];
    
    // Filter by type
    if (state.selectedType !== 'all') {
        result = result.filter(item => item.type.toLowerCase() === state.selectedType);
    }
    
    // Search filter
    if (state.searchQuery.trim() !== '') {
        const query = state.searchQuery.toLowerCase().trim();
        result = result.filter(item => 
            item.text.toLowerCase().includes(query) || 
            item.type.toLowerCase().includes(query) || 
            item.date.toLowerCase().includes(query)
        );
    }
    
    // Sort
    result.sort((a, b) => {
        const dateA = new Date(a.updated || a.date);
        const dateB = new Date(b.updated || b.date);
        
        if (state.sortBy === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });
    
    state.filteredItems = result;
    renderCards();
    
    // Auto-select the first item if none is selected, or if the selected item is no longer visible
    if (result.length > 0) {
        const stillVisible = state.selectedItem && result.some(item => item.id === state.selectedItem.id);
        if (!stillVisible) {
            selectItem(result[0]);
        }
    } else {
        state.selectedItem = null;
        panelEmptyState.classList.remove('hidden');
        panelContent.classList.add('hidden');
        detailPanel.classList.remove('active');
    }
}

// Theme management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcons(savedTheme);
}

function updateThemeIcons(theme) {
    if (theme === 'light') {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    } else {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    }
}

// Keyboard navigation (Arrow Keys)
document.addEventListener('keydown', (e) => {
    // Prevent Arrow keys navigation when writing text
    if (document.activeElement === searchInput || document.activeElement === tweetTextarea) {
        return;
    }
    
    if (state.filteredItems.length === 0) return;
    
    let currentIndex = -1;
    if (state.selectedItem) {
        currentIndex = state.filteredItems.findIndex(item => item.id === state.selectedItem.id);
    }
    
    if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIndex = (currentIndex + 1) % state.filteredItems.length;
        const nextItem = state.filteredItems[nextIndex];
        selectItem(nextItem);
        // Scroll target card into view if needed
        const cardElement = document.querySelector(`.release-card[data-id="${nextItem.id}"]`);
        if (cardElement) cardElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIndex = currentIndex <= 0 ? state.filteredItems.length - 1 : currentIndex - 1;
        const prevItem = state.filteredItems[prevIndex];
        selectItem(prevItem);
        // Scroll target card into view if needed
        const cardElement = document.querySelector(`.release-card[data-id="${prevItem.id}"]`);
        if (cardElement) cardElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
});

// Event Listeners
refreshBtn.addEventListener('click', fetchReleases);

searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    applyFiltersAndRender();
});

filterChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    
    // Update active status
    filterChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    
    state.selectedType = chip.dataset.type;
    applyFiltersAndRender();
});

sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    applyFiltersAndRender();
});

tweetTextarea.addEventListener('input', updateCharCounter);

tweetBtn.addEventListener('click', () => {
    if (!state.selectedItem) return;
    const tweetText = encodeURIComponent(tweetTextarea.value);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${tweetText}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
});

// Copy tweet text to clipboard
copyBtn.addEventListener('click', async () => {
    if (!state.selectedItem) return;
    try {
        await navigator.clipboard.writeText(tweetTextarea.value);
        showToast('Tweet text copied to clipboard!', 'success');
    } catch (err) {
        showToast('Failed to copy tweet to clipboard.', 'error');
    }
});

// Clear Search & Reset Filters on Empty State
if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.searchQuery = '';
        
        filterChips.querySelectorAll('.chip').forEach(c => {
            if (c.dataset.type === 'all') c.classList.add('active');
            else c.classList.remove('active');
        });
        state.selectedType = 'all';
        
        applyFiltersAndRender();
        showToast('Filters cleared', 'info');
    });
}

// Back to feed on mobile layout
if (backToFeedBtn) {
    backToFeedBtn.addEventListener('click', () => {
        detailPanel.classList.remove('active');
    });
}

// Theme toggler click event
themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcons(newTheme);
    showToast(`Switched to ${newTheme} theme`, 'success');
});

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases();
});
