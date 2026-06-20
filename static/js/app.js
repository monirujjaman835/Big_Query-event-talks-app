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

// Detail Panel Elements
const panelEmptyState = document.getElementById('panel-empty-state');
const panelContent = document.getElementById('panel-content');
const detailBadge = document.getElementById('detail-badge');
const detailDate = document.getElementById('detail-date');
const detailHtml = document.getElementById('detail-html');
const detailSourceLink = document.getElementById('detail-source-link');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const tweetBtn = document.getElementById('tweet-btn');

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
                alert(data.error);
            }
        } else {
            alert(`Error: ${data.error || 'Failed to fetch release notes.'}`);
        }
    } catch (err) {
        console.error('Fetch error:', err);
        alert('Failed to connect to the server.');
    } finally {
        setLoading(false);
        applyFiltersAndRender();
    }
}

function setLoading(isLoading) {
    state.loading = isLoading;
    if (isLoading) {
        loadingState.classList.remove('hidden');
        emptyState.classList.add('hidden');
        cardsGrid.innerHTML = '';
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
    } else {
        loadingState.classList.add('hidden');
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
    
    // Color states for counter
    charCounter.className = 'char-counter';
    if (length > 280) {
        charCounter.classList.add('error');
        tweetBtn.disabled = true;
    } else if (length > 250) {
        charCounter.classList.add('warning');
        tweetBtn.disabled = false;
    } else {
        tweetBtn.disabled = false;
    }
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
    
    // Type badges
    detailBadge.textContent = item.type;
    detailBadge.className = `type-badge ${item.type.toLowerCase()}`;
    detailDate.textContent = item.date;
    detailHtml.innerHTML = item.html || `<p>${item.text}</p>`;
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
    
    state.filteredItems.forEach(item => {
        const card = document.createElement('div');
        card.className = `release-card ${item.type.toLowerCase()}`;
        card.dataset.id = item.id;
        if (state.selectedItem && state.selectedItem.id === item.id) {
            card.classList.add('selected');
        }
        
        card.innerHTML = `
            <div class="card-header">
                <span class="type-badge ${item.type.toLowerCase()}">${item.type}</span>
                <span class="card-date">${item.date}</span>
            </div>
            <p class="card-preview">${item.text}</p>
        `;
        
        card.addEventListener('click', () => selectItem(item));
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
        // Date parsing helper: RSS date titles are strings like "June 17, 2026"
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
    }
}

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

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
});
