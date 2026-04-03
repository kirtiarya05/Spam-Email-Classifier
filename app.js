/**
 * MailGuard AI - Application Logic
 */

// Initialize AI Core
const classifier = new NaiveBayes();

// DOM Elements
const emailInput = document.getElementById('email-input');
const verdictPanel = document.getElementById('verdict-panel');
const gaugeFill = document.getElementById('gauge-fill');
const spamPercentage = document.getElementById('spam-percentage');
const finalVerdict = document.getElementById('final-verdict');
const verdictDesc = document.getElementById('verdict-desc');
const wordBreakdown = document.getElementById('word-breakdown');
const statWords = document.getElementById('stat-words');
const statVocab = document.getElementById('stat-vocab');

// Pre-load default training dataset
const BASE_DATASET = [
    // SPAM EXAMPLES
    { label: 'spam', text: "URGENT: Your account has been compromised. Click here to verify your details immediately." },
    { label: 'spam', text: "Congratulations! You have been selected as the winner of our $1,000,000 lottery payload. Reply to claim." },
    { label: 'spam', text: "Cheap pharmacy pills! Buy viagra and cialis fast shipping guarantee discount." },
    { label: 'spam', text: "You have a pending package delivery. Pay the shipping fee via the bitcoin link below." },
    { label: 'spam', text: "Make money fast working from home! No experience needed, guarantee thousands weekly." },
    { label: 'spam', text: "Exclusive member offer: claim your free cruise vacation by filling this survey." },
    // HAM (SAFE) EXAMPLES
    { label: 'ham', text: "Hi team, attached are the meeting notes from our sprint planning session. Let me know if I missed anything." },
    { label: 'ham', text: "Can we reschedule our 1-on-1 sync to 3 PM? I have a conflict." },
    { label: 'ham', text: "Thanks for the heads up, I will review the Github pull request shortly." },
    { label: 'ham', text: "Mom, I'll be coming home for dinner tonight around 7. Need me to pick up groceries?" },
    { label: 'ham', text: "Your invoice #45920 for the software subscription has been paid successfully. Receipt attached." },
    { label: 'ham', text: "Looking forward to our coffee chat on Wednesday. Let's meet at the downtown cafe." }
];

// Initialize Model
function initApp() {
    const savedBrain = localStorage.getItem('mailGuardBrain');
    
    if (savedBrain) {
        try {
            classifier.fromJSON(JSON.parse(savedBrain));
            console.log("Memory core restored.");
        } catch (e) {
            console.error("Failed to parse memory", e);
            loadBaseDataset();
        }
    } else {
        loadBaseDataset();
    }
    
    updateSystemStats();
    
    // Bind Event Listeners
    emailInput.addEventListener('input', debounce(analyzeText, 300));
}

function loadBaseDataset() {
    BASE_DATASET.forEach(item => {
        classifier.train(item.text, item.label);
    });
}

/**
 * Main Analysis Pipeline
 */
function analyzeText() {
    const text = emailInput.value.trim();
    
    // UI Effects
    document.querySelector('.textarea-wrapper').classList.add('scan-active');
    setTimeout(() => {
        document.querySelector('.textarea-wrapper').classList.remove('scan-active');
    }, 1000);

    if (!text) {
        resetUI();
        return;
    }

    // AI Prediction
    const prediction = classifier.predict(text);
    const probPct = (prediction.probability * 100).toFixed(1);

    // Update Score Gauge
    spamPercentage.innerText = `${probPct}%`;
    
    // DashArray is 125. DashOffset 125 means empty. 0 means full.
    const offset = 125 - (125 * (probPct / 100));
    gaugeFill.style.strokeDashoffset = offset;

    // Detect Phishing Links
    const linksPanel = document.getElementById('links-panel');
    const detectedUrls = document.getElementById('detected-urls');
    const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;
    const links = text.match(urlRegex) || [];

    if (links.length > 0) {
        linksPanel.style.display = 'block';
        detectedUrls.innerHTML = links.map(l => `<li class="phishing-link"><i class="bi bi-exclamation-triangle"></i> ${l}</li>`).join('');
        // Override verdict if links found in spam text
        if (prediction.isSpam) {
            verdictDesc.innerText = 'High probability of malicious content and external payloads detected.';
        }
    } else {
        linksPanel.style.display = 'none';
        detectedUrls.innerHTML = '';
    }

    // Update States
    if (prediction.isSpam) {
        verdictPanel.className = 'glass-panel score-card state-spam';
        finalVerdict.innerText = 'THREAT DETECTED';
        if (links.length === 0) verdictDesc.innerText = 'High probability of malicious or spam content.';
    } else {
        verdictPanel.className = 'glass-panel score-card state-safe';
        finalVerdict.innerText = 'SAFE';
        verdictDesc.innerText = 'No significant linguistic threats detected.';
    }

    // Render Word Breakdown
    renderWordBreakdown(prediction.wordScores, prediction.tokens);
}

/**
 * Renders the linguistic breakdown of flagged words
 */
function renderWordBreakdown(wordScores, currentTokens) {
    wordBreakdown.innerHTML = '';
    
    if (currentTokens.length === 0) return;

    // Deduplicate tokens for the display
    const uniqueTokens = [...new Set(currentTokens)];
    
    uniqueTokens.forEach(word => {
        const ratio = wordScores[word] || 1;
        const span = document.createElement('span');
        span.className = 'word-tag';
        span.innerText = word;

        // Visual logic based on Spam/Ham ratio risk
        // ratio > 2 means it appeared twice as often in spam
        if (ratio > 3) {
            span.classList.add('spam-high');
        } else if (ratio > 1.5) {
            span.classList.add('spam-med');
        } else if (ratio < 0.5) {
            span.classList.add('safe');
        }

        wordBreakdown.appendChild(span);
    });
}

/**
 * Manual UI Training correction
 */
function trainFromUI(label) {
    const text = emailInput.value.trim();
    if (!text) {
        alert("Please paste an email first to train the AI.");
        return;
    }

    classifier.train(text, label);
    updateSystemStats();
    analyzeText(); // Re-evaluate with new knowledge
    saveMemory();  // Persist knowledge
    
    // Feedback
    const btn = event.currentTarget;
    const ogHtml = btn.innerHTML;
    btn.innerHTML = `<i class="bi bi-check-lg"></i> Learned!`;
    setTimeout(() => btn.innerHTML = ogHtml, 2000);
}

/**
 * Utilities, Persistence & Reset
 */
function saveMemory() {
    localStorage.setItem('mailGuardBrain', JSON.stringify(classifier.toJSON()));
}

function wipeMemory() {
    if (confirm("Are you sure you want to wipe the AI's custom memory? This will factory reset to the base dataset.")) {
        localStorage.removeItem('mailGuardBrain');
        window.location.reload();
    }
}

function updateSystemStats() {
    statVocab.innerText = classifier.vocabulary.size;
    statWords.innerText = classifier.totalWords.spam + classifier.totalWords.ham;
}

function clearText() {
    emailInput.value = '';
    resetUI();
}

function resetUI() {
    spamPercentage.innerText = `0%`;
    gaugeFill.style.strokeDashoffset = 125;
    verdictPanel.className = 'glass-panel score-card state-safe';
    finalVerdict.innerText = 'SAFE';
    verdictDesc.innerText = 'Awaiting payload analysis.';
    wordBreakdown.innerHTML = '<p class="text-dim text-center py-2">Paste text to analyze individual word triggers.</p>';
    document.getElementById('links-panel').style.display = 'none';
}

function debounce(func, wait) {
    let timeout;
    return function() {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, arguments), wait);
    };
}

// Start Engine
initApp();
