# 🏟️ StadiumFlow AI – Crowd Optimization Copilot

StadiumFlow AI is an elite, client-side web application engineered to simulate large sporting venue crowd operations and provide actionable, AI-driven recommendations in real-time. By fiercely leveraging the **Google Cloud Vertex AI** REST API and the **Gemini 2.5 Pro** model, this dashboard generates highly structured operational adjustments to mitigate bottlenecks securely and powerfully.

*(Developed and optimized for AI Hackathons)*

---

## 🏗️ Architecture & Security Model

To balance hackathon velocity with enterprise security, StadiumFlow implements a strict **Zero-Trust Frontend Strategy**.

### Secure Flow Architecture
```mermaid
graph TD
    UI[Frontend Client<br/>index.html] --> |1. User captures raw stadium metrics| GatherState(app.js - gatherStadiumState)
    GatherState --> |2. Input sanitization| Auth(app.js - validateCredentials)
    Auth --> |3. Secure Fetch call| GCPProxy[Google Cloud / Node.js Proxy<br/>*Theoretical Edge Gateway*]
    GCPProxy --> |4. REST POST with ADC or Service Account| VertexAI((Vertex AI<br/>Gemini 2.5 Pro))
    VertexAI --> |5. Structured JSON Output| GCPProxy
    GCPProxy --> |6. Return validated data| UI
```

> [!CAUTION]  
> **Security Imperative:** The current codebase utilizes Header Input fields to accept your GCP Bearer Token natively in the browser for rapid prototyping. **In a physical production scenario, the `callVertexAI` logic MUST execute securely within a Node.js Express server or a Firebase Cloud Function.** This guarantees your private Access Tokens are never intercepted in local network payloads.

## 🛠️ Google Services Utilization

StadiumFlow leans entirely into the GCP Ecosystem:
1. **Vertex AI REST API**: Facilitates low-latency prompt exchanges.
2. **Gemini 2.5 Pro Foundation Model**: Acts as the cognitive reasoning engine processing complex crowd flow schemas.
3. **Application Default Credentials (ADC)** / **gcloud auth**: Natively utilized to generate hyper-secure, rolling 1-hour expiration Access Tokens for maximum payload security.
4. **Firebase Hosting**: Fully configured (via `firebase.json`) to serve the static frontend onto Google's high CDN fabric while explicitly ignoring local `.env` secret footprints.

## ⚡ Setup & Deployment

### Local Rapid Testing
1. Clone the repository and execute immediately (No Webpack/Vite bundlers required!), or use:
   ```bash
   npx serve
   ```
2. Generate your live token natively utilizing the gcloud toolkit:
   ```bash
   gcloud auth print-access-token
   ```
3. Copy/paste the Access Token, Project ID, and Region strictly into the top-right Copilot menu, and run an optimization.

### Deploying to Firebase
We have provided a native `firebase.json` equipped with heavy `.env` blocklists.
1. Authenticate with Firebase via CLI:
   ```bash
   npx firebase-tools login
   ```
2. Link your live Google Project:
   ```bash
   npx firebase-tools init hosting
   ```
3. Go Live:
   ```bash
   npx firebase-tools deploy
   ```

## 🧪 Testing Coverage

StadiumFlow operates with rigorous, hackathon-friendly **Jest** Unit Testing pipelines ensuring strict data reliability before touching the API fabric.

### Run Tests
```bash
npm install
npm test
```
**Test Pipeline Validates:**
- Mathematical HTML slider input parsing (Type coercion).
- Credential block validation (Ensures no blank tokens hit Google Cloud blindly).
- Strict AI prompt payload generation mapping.

## ♿ WCAG Accessibility Standards
Our HTML framework complies securely with modern WCAG 2.1 specs:
- Fully integrated `aria-live` components so AI background fetch states gracefully alert visually impaired power users.
- Native `<label class="sr-only">` binding mapping.
- High-contrast visual cues with clear fallback native HTML tags.
