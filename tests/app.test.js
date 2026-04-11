/**
 * @jest-environment jsdom
 */

const { gatherStadiumState, callBackendCloudFunction, cacheDOM } = require('../app.js');

describe('StadiumFlow AI - Logic and Validation Tests', () => {
    
    beforeEach(() => {
        // Setup a mock DOM for the test utilizing our exact slider IDs
        document.body.innerHTML = `
            <select id="eventPhase">
                <option value="Match-Time" selected>Match-Time</option>
            </select>
            <input type="range" id="gateA" min="0" max="5000">
            <input type="range" id="gateB" min="0" max="5000">
            <input type="range" id="food1" min="0" max="50">
            <input type="range" id="food2" min="0" max="50">
            <input type="range" id="washroomA" min="0" max="20">
        `;
        cacheDOM();
        document.getElementById('gateA').value = "4500";
        document.getElementById('gateB').value = "1500";
        document.getElementById('food1').value = "25";
        document.getElementById('food2').value = "10";
        document.getElementById('washroomA').value = "8";
    });

    afterEach(() => {
        document.body.innerHTML = '';
        jest.clearAllMocks();
        delete global.fetch;
    });

    test('gatherStadiumState correctly parses numeric inputs from DOM', () => {
        const state = gatherStadiumState();
        
        expect(state).toHaveProperty('timestamp');
        expect(state.eventPhase).toBe("Match-Time");
        
        // Assert Gates logic
        expect(state.gates.length).toBe(2);
        expect(state.gates[0].occupancy).toBe(4500);
        expect(state.gates[1].occupancy).toBe(1500);

        // Assert Food stalls logic
        expect(state.concessions.length).toBe(2);
        expect(state.concessions[0].waitTimeMinutes).toBe(25);
        expect(state.concessions[1].waitTimeMinutes).toBe(10);

        // Assert Facility logic
        expect(state.facilities.length).toBe(1);
        expect(state.facilities[0].waitTimeMinutes).toBe(8);
    });

    test('callBackendCloudFunction perfectly formats POST request to backend', async () => {
        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ riskLevel: "Critical" }),
            })
        );
        
        const mockState = { eventPhase: "Match-Time", gates: [] };
        const data = await callBackendCloudFunction(mockState, null);
        
        expect(global.fetch).toHaveBeenCalledWith('/api/optimizeCrowd', expect.objectContaining({
            method: 'POST',
            body: JSON.stringify(mockState)
        }));
        expect(data.riskLevel).toBe("Critical");
    });
});
