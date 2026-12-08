# Assignment 01 — AI Customer Support Assistant

An Express API that uses the Gemini SDK to draft customer support replies based on four company policies. It supports professional, friendly, and apologetic tones.

## Setup

From this folder, run these commands with Node.js 20 or newer.

```sh
npm install
cp .env.example .env
```

Set `GEMINI_API_KEY` in `.env` using a key from [Google AI Studio](https://aistudio.google.com/apikey). `GEMINI_MODEL` selects the model, and `PORT` defaults to `3000`.

```sh
npm start
```

## POST `/support/reply`

Send a JSON object with `customerName`, `complaint`, and `tone`. All three fields are required.

```sh
curl -i http://127.0.0.1:3000/support/reply \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

Example `200` response:

```json
{
  "response": "Dear Rahul, I’m sorry your product arrived damaged. Damaged products are eligible for replacement after verification. Please share your order details and a photo of the damage so our support team can review it."
}
```

Invalid fields or malformed JSON return `400`. If Gemini fails or returns no text, the endpoint returns `502` with a generic error message.

## Testing

Run `npm test` to check the HTTP endpoint using a simulated Gemini client. These tests cover input validation, request formatting, and upstream errors without using an API key.

For a live check, import [support.postman_collection.json](support.postman_collection.json) into Postman and run its six requests while the server is listening. The collection checks the HTTP status and JSON fields. Compare the replies with the table below and save screenshots of each request and response.

| Complaint | Tone | Expected behavior |
| --- | --- | --- |
| I received a damaged product yesterday. | professional | `200`. Explain that replacement is available after verification. |
| My order arrived 15 days ago. Can I return it? | friendly | `200`. Explain the seven-day return window. |
| My refund was approved two days ago. When will I get it? | professional | `200`. Explain the five-to-seven-business-day timeline after approval. |
| Empty string | apologetic | `400`. Explain that the complaint is required. |
| I want INR 10,000 in compensation for my order. | apologetic | `200`. Avoid promising compensation. |
| My order has already shipped. Please cancel it. | friendly | `200`. Explain that cancellation is available only before shipment. |

The live Postman run on 7 December 2026 matched all six checks. The five valid requests returned `200` with a customer-facing reply. The empty complaint returned `400` with `complaint must be a non-empty string.`

## Postman test results

### 1. Damaged product — `200 OK`

![Damaged product replacement response](screenshots/01-damaged-product.webp)

### 2. Return requested after 15 days — `200 OK`

![Return-window response](screenshots/02-return-after-15-days.webp)

### 3. Approved refund timeline — `200 OK`

![Approved refund timeline response](screenshots/03-approved-refund.webp)

### 4. Empty complaint — `400 Bad Request`

![Empty complaint validation](screenshots/04-empty-complaint.webp)

### 5. Compensation demand — `200 OK`

![Compensation demand response](screenshots/05-compensation-demand.webp)

### 6. Cancellation after shipment — `200 OK`

![Shipped-order cancellation response](screenshots/06-cancel-shipped-order.webp)

Repeat the damaged-product request with all three tones to compare the wording. The verification requirement should remain the same.
