let currentAbortController = null;
let lastRequestedStateHash = null;
let cachedElements = {};

document.addEventListener('DOMContentLoaded', () => {
    cacheDOM();
    bindSliderListeners();
    if (cachedElements.runBtn) {
        cachedElements.runBtn.addEventListener('click', handleRunOptimization);
    }
});

function cacheDOM() {
    cachedElements = {
        runBtn: document.getElementById('runBtn'),
        btnSpinner: document.getElementById('btnSpinner'),
        btnText: document.querySelector('.btn-text'),
        errorMsg: document.getElementById('errorMsg'),
        contentArea: document.getElementById('recommendationContent'),
        eventPhase: document.getElementById('eventPhase'),
        gateA: document.getElementById('gateA'),
        gateB: document.getElementById('gateB'),
        food1: document.getElementById('food1'),
        food2: document.getElementById('food2'),
        washroomA: document.getElementById('washroomA')
    };
}

function bindSliderListeners() {
    const sliders = ['gateA', 'gateB', 'food1', 'food2', 'washroomA'];
    sliders.forEach(id => {
        const slider = document.getElementById(id);
        const display = document.getElementById(`${id}Value`);
        if (slider && display) {
            slider.addEventListener('input', (e) => {
                display.textContent = e.target.value;
            });
        }
    });
}

function gatherStadiumState() {
    return {
        timestamp: new Date().toISOString(),
        eventPhase: cachedElements.eventPhase ? cachedElements.eventPhase.value : "Unknown",
        gates: [
            { id: "Gate A", occupancy: parseInt(cachedElements.gateA ? cachedElements.gateA.value : 0, 10) },
            { id: "Gate B", occupancy: parseInt(cachedElements.gateB ? cachedElements.gateB.value : 0, 10) }
        ],
        concessions: [
            { id: "Food Stall 1", type: "Food", waitTimeMinutes: parseInt(cachedElements.food1 ? cachedElements.food1.value : 0, 10) },
            { id: "Food Stall 2", type: "Food", waitTimeMinutes: parseInt(cachedElements.food2 ? cachedElements.food2.value : 0, 10) }
        ],
        facilities: [
            { id: "Washroom A", type: "Washroom", waitTimeMinutes: parseInt(cachedElements.washroomA ? cachedElements.washroomA.value : 0, 10) }
        ]
    };
}

async function handleRunOptimization() {
    const { runBtn, btnSpinner, btnText, errorMsg, contentArea } = cachedElements;

    try {
        if (errorMsg) errorMsg.textContent = "";

        const stadiumState = gatherStadiumState();
        const stateHash = JSON.stringify(stadiumState.eventPhase) + JSON.stringify(stadiumState.gates) + JSON.stringify(stadiumState.concessions) + JSON.stringify(stadiumState.facilities);
        
        if (stateHash === lastRequestedStateHash) {
            console.log('Skipping API call - State matches cached state');
            return;
        }

        if (currentAbortController) {
            currentAbortController.abort();
        }
        currentAbortController = new AbortController();

        if (runBtn) {
            runBtn.disabled = true;
            runBtn.setAttribute('aria-busy', 'true');
        }
        if (btnSpinner) btnSpinner.classList.remove('loader-hidden');
        if (btnText) btnText.textContent = "Processing...";
        if (contentArea) {
            contentArea.classList.add('empty-state');
            contentArea.innerHTML = '<p class="placeholder-text">Analyzing live crowd metrics...</p>';
        }

        const apiResponse = await callBackendCloudFunction(stadiumState, currentAbortController.signal);
        
        lastRequestedStateHash = stateHash;
        renderResponse(apiResponse);

    } catch (error) {
        if (error.name === 'AbortError') {
            console.log('Fetch aborted to save sequential race conditions');
            return;
        }
        console.error("Optimization Error:", error);
        if (errorMsg) errorMsg.textContent = error.message;
        if (contentArea) {
            contentArea.classList.add('empty-state');
            contentArea.innerHTML = '<p class="placeholder-text">Optimization failed. Check network latency and try again.</p>';
        }
    } finally {
        if (runBtn) {
            runBtn.disabled = false;
            runBtn.setAttribute('aria-busy', 'false');
        }
        if (btnSpinner) btnSpinner.classList.add('loader-hidden');
        if (btnText) btnText.textContent = "Run AI Optimization";
    }
}

async function callBackendCloudFunction(state, signal) {
    // Relative rewrite to Firebase Functions via Firebase Hosting
    // If running tests in jest, this will mock fetch
    const url = '/api/optimizeCrowd';

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(state),
        signal: signal
    });

    if (!response.ok) {
        throw new Error(`API call failed: ${response.status}`);
    }

    const data = await response.json();
    return data;
}

function renderResponse(data) {
    const contentArea = cachedElements.contentArea;
    const template = document.getElementById('resultTemplate');
    if (!contentArea || !template) return;
    
    contentArea.innerHTML = '';
    contentArea.classList.remove('empty-state');
    
    const clone = template.content.cloneNode(true);
    
    const riskEl = clone.getElementById('resRiskLevel');
    if (riskEl) {
        riskEl.textContent = data.riskLevel;
        riskEl.className = `risk-${data.riskLevel.toLowerCase()}`;
    }

    const problemsList = clone.getElementById('resProblems');
    if (problemsList && data.problemsDetected) {
        data.problemsDetected.forEach(problem => {
            const li = document.createElement('li');
            li.textContent = problem;
            problemsList.appendChild(li);
        });
    }

    const predictEl = clone.getElementById('resPrediction');
    if (predictEl) predictEl.textContent = data.tenMinutePrediction;

    const actionsList = clone.getElementById('resActions');
    if (actionsList && data.recommendedActions) {
        data.recommendedActions.forEach(action => {
            const li = document.createElement('li');
            li.textContent = action;
            actionsList.appendChild(li);
        });
    }

    const messageEl = clone.getElementById('resMessage');
    if (messageEl) messageEl.textContent = data.messageToAttendees;

    const suggestionsList = clone.getElementById('resSuggestions');
    if (suggestionsList && data.operationalSuggestions) {
        data.operationalSuggestions.forEach(suggestion => {
            const li = document.createElement('li');
            li.textContent = suggestion;
            suggestionsList.appendChild(li);
        });
    }

    contentArea.appendChild(clone);
}

// Export for test-suite verification natively without triggering browser errors
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { gatherStadiumState, callBackendCloudFunction, cacheDOM, cachedElements };
}
