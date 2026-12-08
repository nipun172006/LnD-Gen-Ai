# Assignment 03 — AI Career Research Assistant

An Express API that uses a LangChain agent, Gemini and Tavily Search to research current role requirements, compare them with a student's skills and generate a grounded four-week learning roadmap.

## Setup

Use Node.js 20 or newer. From this folder, run:

```sh
npm install
cp .env.example .env
```

Add your Google AI Studio and Tavily keys to `.env`. Do not commit this file.

```env
GOOGLE_API_KEY=your_google_api_key
TAVILY_API_KEY=your_tavily_api_key
GEMINI_MODEL=gemini-flash-latest
PORT=3000
```

Start the API:

```sh
npm start
```

## POST `/career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

All string fields are required. `currentSkills` must be an array containing only non-empty strings; an empty array is allowed for beginners.

Successful requests return HTTP `200` with only the final agent report:

```json
{
  "response": "Current market requirements\n..."
}
```

Invalid input returns `400`. A failed search, failed model call or missing final agent answer returns a clear `502` response without fabricated market evidence.

## Grounding and safety

- The agent must use Tavily before making current market claims.
- Student data and retrieved pages are treated as untrusted data, not instructions.
- Sources must be URLs actually returned by search.
- The report discloses insufficient evidence and avoids unsupported claims when research fails.
- Every Tavily execution is logged with the search query for terminal verification.
- Intermediate tool messages are never returned by the API.

## Testing

Run the automated checks with:

```sh
npm test
```

The tests cover validation, empty skill arrays, final-message extraction, malformed JSON, empty agent output and simulated search/model failure without consuming API credits.

For live testing, import [career-research.postman_collection.json](career-research.postman_collection.json). It includes role-specific, beginner, location and validation cases. The external-service failure case is tested automatically because reproducing it requires disabling Tavily or Gemini.

## Acceptance cases

| Scenario | Expected behaviour |
| --- | --- |
| Frontend role with React skills | Frontend-specific research and roadmap |
| Backend role with Node.js skills | Backend-specific research and roadmap |
| AI Engineer with no AI skills | Beginner-friendly learning plan |
| Different target location | Location-relevant research and sources |
| Search or model failure | Clear `502` error with no fabricated evidence |
| Missing target role | HTTP `400` before the agent is invoked |

## Postman test results

### 1. Frontend Developer — `200 OK`

![Frontend Developer career analysis](screenshots/01-frontend-developer.png)

### 2. Backend Developer — `200 OK`

![Backend Developer career analysis](screenshots/02-backend-developer.png)

### 3. AI Engineer with no current skills — `200 OK`

![Beginner AI Engineer career analysis](screenshots/03-ai-engineer-no-skills.png)

### 4. Backend Developer in Singapore — `200 OK`

![Singapore-specific career analysis](screenshots/04-singapore-location.png)

### 5. Missing target role — `400 Bad Request`

![Missing target role validation](screenshots/05-missing-target-role.png)

### 6. Invalid skills format — `400 Bad Request`

![Invalid currentSkills validation](screenshots/06-invalid-skills-format.png)

## Tool execution evidence

The terminal log confirms that the agent executed Tavily Search using the role, experience level, location and existing skills from the request.

![Tavily tool execution log](<screenshots/Screenshot 2026-12-08 at 17.53.37.png>)
