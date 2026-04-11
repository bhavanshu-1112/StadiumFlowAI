const { onRequest } = require("firebase-functions/v2/https");
const { GoogleGenAI } = require("@google/genai");

// Initialize GoogleGenAI. It gracefully uses ADC on GCP/Firebase.
const ai = new GoogleGenAI({});

exports.optimizeCrowd = onRequest({ cors: true }, async (req, res) => {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method Not Allowed" });
    }

    try {
        const state = req.body;

        const promptText = `
You are the StadiumFlow AI Copilot. Analyze the provided real-time stadium state and provide operational recommendations.
Return EXACTLY a JSON structure conforming to the specified schema.

Stadium State:
${JSON.stringify(state, null, 2)}
`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-pro',
            contents: promptText,
            config: {
                temperature: 0.2,
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        riskLevel: { type: "STRING", enum: ["Low", "Medium", "High", "Critical"], description: "Overall congestion risk" },
                        problemsDetected: { type: "ARRAY", items: { type: "STRING" }, description: "Identified bottlenecks" },
                        tenMinutePrediction: { type: "STRING", description: "What happens in 10 minutes" },
                        recommendedActions: { type: "ARRAY", items: { type: "STRING" }, description: "Specific steps staff should take right now" },
                        messageToAttendees: { type: "STRING", description: "A friendly, helpful native PA or push notification message" },
                        operationalSuggestions: { type: "ARRAY", items: { type: "STRING" }, description: "Longer term tweaks for the next event" }
                    },
                    required: ["riskLevel", "problemsDetected", "tenMinutePrediction", "recommendedActions", "messageToAttendees", "operationalSuggestions"]
                }
            }
        });

        const parsedData = JSON.parse(response.text);
        res.status(200).json(parsedData);
    } catch (error) {
        console.error("AI Generation Error:", error);
        res.status(500).json({ error: "Failed to generate recommendations. Ensure ADC or API key is correctly configured." });
    }
});
