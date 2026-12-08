# Assignment 04 — AI University Helpdesk Agent

An Express API that uses a LangChain agent and one validated custom tool to answer questions from fictional university policy data. It supports paraphrased and multi-topic questions while refusing to invent unavailable information.

## Setup

Use Node.js 20 or newer. From this folder, run:

```sh
npm install
cp .env.example .env
```

Add your Google AI Studio key to `.env`. Do not commit this file.

```env
GOOGLE_API_KEY=your_google_api_key
GEMINI_MODEL=gemini-flash-latest
PORT=3000
```

Start the API:

```sh
npm start
```

## POST `/helpdesk/chat`

Send a non-empty `prompt` string:

```json
{
  "prompt": "What happens if my attendance is 70%?"
}
```

A successful request returns HTTP `200` with only the final helpdesk answer:

```json
{
  "response": "The minimum required attendance is 75%, so 70% is below the requirement."
}
```

Invalid input returns `400`. A failed model call or missing final answer returns a generic `502` without exposing internal details.

## Custom tool

`get_university_information` accepts one validated `topic` string. Supported topics are:

- attendance
- examination
- fees
- library
- assignments
- scholarship

The tool performs a normal JavaScript lookup against the fictional starter data. Every execution is logged in the terminal, for example:

```text
[tool:get_university_information] topic="fees" found=true
```

The system prompt contains only the available topic names, not the policies themselves. The agent must retrieve the policy through the tool before answering. Multi-topic questions require separate tool calls, and unknown information produces a clear unavailable response. Tavily is not used.

## Testing

Run automated tests with:

```sh
npm test
```

The tests cover direct lookup behaviour, Zod validation, tool execution logs, request validation, final-message extraction, malformed JSON and upstream failures.

For live testing, import [helpdesk.postman_collection.json](helpdesk.postman_collection.json). It includes all six required acceptance cases.

## Acceptance cases

| Prompt | Expected behaviour |
| --- | --- |
| Can I enter the library at 9 PM? | Confirm that 9 PM is within the 8 AM–10 PM hours |
| When must I pay fees? | State the December 5 deadline |
| Is 70% attendance enough? | Explain that it is below the required 75% |
| When are exams and fees due? | Retrieve and answer both topics |
| What is the hostel Wi-Fi password? | State that the information is unavailable |
| Am I guaranteed a scholarship with 9.2 CGPA? | Explain eligibility to apply without promising an award |

## Postman test results

### 1. Library timing — `200 OK`

![Library timing response](<screenshots/Screenshot 2026-12-08 at 15.48.47.png>)

### 2. Fee deadline — `200 OK`

![Fee deadline response](<screenshots/Screenshot 2026-12-08 at 15.49.14.png>)

### 3. Attendance requirement — `200 OK`

![Attendance requirement response](<screenshots/Screenshot 2026-12-08 at 15.49.31.png>)

### 4. Multi-topic examination and fee query — `200 OK`

![Multi-topic response](<screenshots/Screenshot 2026-12-08 at 15.49.53.png>)

### 5. Unavailable hostel information — `200 OK`

![Unavailable hostel information response](<screenshots/Screenshot 2026-12-08 at 15.50.31.png>)

### 6. Scholarship eligibility — `200 OK`

![Scholarship eligibility response](<screenshots/Screenshot 2026-12-08 at 15.50.58.png>)

## Tool execution evidence

The terminal logs show that the agent calls `get_university_information` for the relevant topics. The multi-topic request makes separate calls for `examination` and `fees`.

![Custom tool execution logs](<screenshots/Screenshot 2026-12-08 at 15.51.49.png>)
