let currentAbortController = null;

document.addEventListener('DOMContentLoaded', () => {
    bindSliderListeners();
    const runBtn = document.getElementById('runBtn');
    if (runBtn) {
        runBtn.addEventListener('click', handleRunOptimization);
    }
});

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
        gates: [
            { id: "Gate A", occupancy: parseInt(document.getElementById('gateA').value, 10) },
            { id: "Gate B", occupancy: parseInt(document.getElementById('gateB').value, 10) }
        ],
        concessions: [
            { id: "Food Stall 1", type: "Food", waitTimeMinutes: parseInt(document.getElementById('food1').value, 10) },
            { id: "Food Stall 2", type: "Food", waitTimeMinutes: parseInt(document.getElementById('food2').value, 10) }
        ],
        facilities: [
            { id: "Washroom A", type: "Washroom", waitTimeMinutes: parseInt(document.getElementById('washroomA').value, 10) }
        ]
    };
}

function validateCredentials(projectId, region, accessToken) {
    if (!projectId || !region || !accessToken) {
        throw new Error("Please provide Project ID, Region, and Access Token.");
    }
}

async function handleRunOptimization() {
    const runBtn = document.getElementById('runBtn');
    const btnSpinner = document.getElementById('btnSpinner');
    const btnText = document.querySelector('.btn-text');
    const errorMsg = document.getElementById('errorMsg');
    const contentArea = document.getElementById('recommendationContent');

    const projectId = document.getElementById('projectId').value.trim();
    const region = document.getElementById('region').value.trim();
    const accessToken = document.getElementById('accessToken').value.trim();

    try {
        errorMsg.textContent = "";
        validateCredentials(projectId, region, accessToken);

        // Cancel previous request if any
        if (currentAbortController) {
            currentAbortController.abort();
        }
        currentAbortController = new AbortController();

        // UI Loading State (Accessibility focused)
        runBtn.disabled = true;
        runBtn.setAttribute('aria-busy', 'true');
        btnSpinner.classList.remove('loader-hidden');
        btnText.textContent = "Processing...";
        contentArea.classList.add('empty-state');
        contentArea.innerHTML = '<p class="placeholder-text">Analyzing live crowd metrics...</p>';

        const stadiumState = gatherStadiumState();
        const apiResponse = await callVertexAI(projectId, region, accessToken, stadiumState, currentAbortController.signal);
        
        renderResponse(apiResponse);

    } catch (error) {
        if (error.name === 'AbortError') {
            console.log('Fetch aborted to save sequential race conditions');
            return;
        }
        console.error("Optimization Error:", error);
        errorMsg.textContent = error.message;
        contentArea.classList.add('empty-state');
        contentArea.innerHTML = '<p class="placeholder-text">Optimization failed. Check credentials and try again.</p>';
    } finally {
        runBtn.disabled = false;
        runBtn.setAttribute('aria-busy', 'false');
        btnSpinner.classList.add('loader-hidden');
        btnText.textContent = "Run AI Optimization";
    }
}

async function callVertexAI(projectId, region, accessToken, state, signal) {
    const modelId = "gemini-2.5-pro"; 
    const url = `https://${region}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${region}/publishers/google/models/${modelId}:generateContent`;

    const authHeader = `Bearer ${accessToken}`;

    const promptText = `
You are the StadiumFlow AI Copilot. Analyze the provided real-time stadium state and provide operational recommendations.
Return EXACTLY a JSON structure conforming to the specified schema.

Stadium State:
${JSON.stringify(state, null, 2)}
`;

    const payload = {
        contents: [
            {
                role: "user",
                parts: [{ text: promptText }]
            }
        ],
        generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
                type: "OBJECT",
                properties: {
                    riskLevel: { type: "STRING", enum: ["Low", "Medium", "High", "Critical"], description: "Overall congestion risk" },
                    problemsDetected: { type: "ARRAY", items: { type: "STRING" }, description: "List of identified bottlenecks or issues" },
                    tenMinutePrediction: { type: "STRING", description: "What will happen in 10 minutes if no action is taken" },
                    recommendedActions: { type: "ARRAY", items: { type: "STRING" }, description: "Specific steps staff should take right now" },
                    messageToAttendees: { type: "STRING", description: "A friendly, helpful native PA or push notification message" },
                    operationalSuggestions: { type: "ARRAY", items: { type: "STRING" }, description: "Longer term tweaks for the next event" }
                },
                required: ["riskLevel", "problemsDetected", "tenMinutePrediction", "recommendedActions", "messageToAttendees", "operationalSuggestions"]
            }
        }
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: signal
    });

    if (!response.ok) {
        const errObj = await response.json().catch(() => ({}));
        throw new Error(`API call failed: ${response.status}`);
    }

    const data = await response.json();
    const rawContent = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawContent) {
        throw new Error("Invalid response structure from Gemini API.");
    }

    return JSON.parse(rawContent);
}

function renderResponse(data) {
    const contentArea = document.getElementById('recommendationContent');
    const template = document.getElementById('resultTemplate');
    
    // Clear and prepare content area
    contentArea.innerHTML = '';
    contentArea.classList.remove('empty-state');
    
    const clone = template.content.cloneNode(true);
    
    const riskEl = clone.getElementById('resRiskLevel');
    riskEl.textContent = data.riskLevel;
    riskEl.className = `risk-${data.riskLevel}`;

    const problemsList = clone.getElementById('resProblems');
    data.problemsDetected.forEach(problem => {
        const li = document.createElement('li');
        li.textContent = problem;
        problemsList.appendChild(li);
    });

    clone.getElementById('resPrediction').textContent = data.tenMinutePrediction;

    const actionsList = clone.getElementById('resActions');
    data.recommendedActions.forEach(action => {
        const li = document.createElement('li');
        li.textContent = action;
        actionsList.appendChild(li);
    });

    clone.getElementById('resMessage').textContent = data.messageToAttendees;

    const suggestionsList = clone.getElementById('resSuggestions');
    data.operationalSuggestions.forEach(suggestion => {
        const li = document.createElement('li');
        li.textContent = suggestion;
        suggestionsList.appendChild(li);
    });

    contentArea.appendChild(clone);
}

// Export for test-suite verification natively without triggering browser errors
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { gatherStadiumState, validateCredentials, callVertexAI };
}
