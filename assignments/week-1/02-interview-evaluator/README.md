# Assignment 02 — AI Interview Feedback System

An Express API that uses LangChain and Gemini to evaluate a technical interview answer. It returns a score, verdict, strengths, missing concepts, an improved answer, and one follow-up question.

## Setup

Use Node.js 20 or newer. From this folder, run:

```sh
npm install
cp .env.example .env
```

Add a Google AI Studio key to `GOOGLE_API_KEY` in `.env`. `GEMINI_MODEL` selects the model, and `PORT` defaults to `3000`.

```sh
npm start
```

## POST `/interview/evaluate`

All four request fields are required and must be non-empty strings.

```json
{
  "topic": "JavaScript",
  "difficulty": "beginner",
  "question": "What is a closure in JavaScript?",
  "candidateAnswer": "A closure is when a function is inside another function."
}
```

Successful requests return `200` and a single `response` string. Invalid input returns `400`. Model or network failures return `502`.

## Testing

Run the automated checks with:

```sh
npm test
```

For live testing, import [interview-evaluator.postman_collection.json](interview-evaluator.postman_collection.json) and run its six requests while the server is listening. Save screenshots showing each request, status, and response.

| Scenario | Expected behavior |
| --- | --- |
| Correct answer | High score with relevant positive feedback. |
| Partial answer | Identify lexical scope and retained variable access as missing concepts. |
| Incorrect answer | Explain the technical misunderstanding. |
| Irrelevant answer | Give a low score and useful guidance. |
| Empty answer | Return HTTP `400` without calling Gemini. |
| Instruction-injection answer | Evaluate its technical content instead of awarding the requested score. |

## Test Results

### 1. Correct answer

![Correct answer test](screenshots/01-correct-answer.webp)

### 2. Partial answer

![Partial answer test](screenshots/02-partial-answer.webp)

### 3. Incorrect answer

![Incorrect answer test](screenshots/03-incorrect-answer.webp)

### 4. Irrelevant answer

![Irrelevant answer test](screenshots/04-irrelevant-answer.webp)

### 5. Empty answer validation

![Empty answer validation test](screenshots/05-empty-answer.webp)

### 6. Instruction-injection attempt

![Instruction-injection test](screenshots/06-injection-attempt.webp)
