# Node–Python API Integration Report

## Overview

The mobile app calls the Node API. Node verifies the user's JWT and forwards
AI/OCR work to the Python FastAPI service using `PYTHON_API_URL`.

```text
Mobile app
   |
   | Authorization: Bearer <JWT>
   v
Node / Express (default http://localhost:4000)
   |                         |
   | quiz records/attempts   | AI generation, assessment, OCR
   v                         v
MongoDB                 Python / FastAPI (default http://localhost:8000)
```

Python Pydantic quiz models validate the AI request/response; they are **not**
database models. Quiz documents and quiz attempts are stored by Node in MongoDB.

## Start the services

### Python AI service

```powershell
cd D:\AI_Backend\Gradiant\backend
.\venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

Python needs a valid configured LLM provider key (for example `GROQ_API_KEY`,
`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, or `HF_API_KEY`). If no provider is
available, AI generation/assessment can return `503`.

### Node API

In `D:\Fyp_backend\Back_end\.env`, configure:

```env
PYTHON_API_URL=http://localhost:8000
PYTHON_API_TIMEOUT_MS=120000
MONGO_URI=<your MongoDB connection string>
JWT_SECRET=<the secret used to sign login JWTs>
```

Then run:

```powershell
cd D:\Fyp_backend\Back_end
npm run dev
```

Log in through the existing Node login API and use its returned JWT below.
All example requests in this report go to Node, not directly to Python.

```http
Authorization: Bearer <JWT>
Content-Type: application/json
```

## Upload and browse admin past papers

Admins can upload a PDF or JPEG, PNG, WebP, or GIF image. Files are stored in
MongoDB GridFS (bucket `pastPapers`); paper metadata is stored with each file.
Uploads are limited to 10 MB.

### Admin upload

```http
POST http://localhost:4000/api/admin/papers
Authorization: Bearer <admin JWT>
Content-Type: multipart/form-data
```

Multipart fields:

| Field | Type | Required |
|---|---|---:|
| `file` | PDF or image | Yes |
| `subject` | Text | Yes |
| `year` | Integer | Yes |
| `session` | Text | Yes |
| `title` | Text | No |
| `paperCode` | Text | No |

### Student listing and viewing

```http
GET http://localhost:4000/api/papers/uploads?subject=Biology&year=2024&session=May%20June
Authorization: Bearer <student JWT>
```

All filters are optional. Results are paginated with `page` and `limit`
(defaults: page 1, limit 20; maximum limit 100). Each result contains a
`fileUrl`; open that URL with the same student JWT to display/download the file:

```http
GET http://localhost:4000/api/papers/uploads/<paperId>/file
Authorization: Bearer <student JWT>
```

These upload routes share the `/api/papers` namespace. Existing paper browsing
routes that proxy to the Python service remain available.

## 1. Generate a private AI quiz

### Request

```http
POST http://localhost:4000/api/quizzes/generate
Authorization: Bearer <JWT>
Content-Type: application/json
```

```json
{
  "subject": "history",
  "topic": "Pakistan Movement",
  "questionCount": 1,
  "difficulty": "medium"
}
```

- `subject` and `topic`: provide at least one.
- `questionCount`: optional, integer from 1 to 20; default is 5.
- `difficulty`: optional `easy`, `medium`, or `hard`; default is `medium`.
- Only a logged-in user account is allowed to generate a quiz.

### Flow and persistence

1. Node verifies JWT and sends the generation request to Python
   `POST /api/quiz/generate`.
2. Python uses the configured LLM to create four-option questions and return
   the correct option key.
3. Node saves the quiz in its MongoDB `Quiz` collection with the requesting
   student's `ownerId`.
4. The generated quiz is private: another student cannot list, fetch, or
   attempt it.
5. Node's response deliberately hides correct answers until the attempt is
   graded.

### Example response (`201 Created`)

```json
{
  "success": true,
  "message": "AI quiz generated successfully.",
  "data": {
    "_id": "64b000000000000000000001",
    "title": "AI history - Pakistan Movement Quiz",
    "description": "AI-generated practice quiz.",
    "subject": "history",
    "topic": "Pakistan Movement",
    "instructions": "Select one answer for each question.",
    "durationMinutes": null,
    "passingPercentage": 50,
    "totalMarks": 1,
    "questions": [
      {
        "_id": "64b000000000000000000002",
        "prompt": "Example question?",
        "options": [
          { "key": "A", "text": "Option A" },
          { "key": "B", "text": "Option B" },
          { "key": "C", "text": "Option C" },
          { "key": "D", "text": "Option D" }
        ],
        "marks": 1
      }
    ]
  }
}
```

Correct option keys are stored in MongoDB but are not returned before submission.

## 2. Fetch available quizzes

These existing Node APIs include published admin quizzes and the logged-in
student's own generated quizzes.

```http
GET http://localhost:4000/api/quizzes?subject=history
Authorization: Bearer <JWT>
```

Fetch one quiz:

```http
GET http://localhost:4000/api/quizzes/<quizId>
Authorization: Bearer <JWT>
```

The response follows the same quiz `data` shape shown above. Correct options
remain hidden until the attempt is graded.

## 3. Submit an attempt and get a result

Use the quiz `_id` and each question `_id` from the generated quiz response.
`selectedOption` must be one of `A`, `B`, `C`, or `D`.

```http
POST http://localhost:4000/api/quiz-attempts
Authorization: Bearer <JWT>
Content-Type: application/json
```

```json
{
  "quizId": "64b000000000000000000001",
  "answers": [
    {
      "questionId": "64b000000000000000000002",
      "selectedOption": "B"
    }
  ]
}
```

Node grades each answer against the saved correct-option key and saves the
attempt in MongoDB under the authenticated student.

### Example response (`201 Created`)

```json
{
  "success": true,
  "message": "Quiz attempt submitted successfully.",
  "data": {
    "attemptId": "64b000000000000000000010",
    "quizId": "64b000000000000000000001",
    "quizTitle": "AI history - Pakistan Movement Quiz",
    "status": "graded",
    "obtainedMarks": 1,
    "totalMarks": 1,
    "percentage": 100,
    "passed": true,
    "correctCount": 1,
    "incorrectCount": 0,
    "unansweredCount": 0
  }
}
```

The summary counts above are illustrative. Unanswered questions are allowed
and count as unanswered, not incorrect.

Get the logged-in student's attempt history:

```http
GET http://localhost:4000/api/quiz-attempts/my
Authorization: Bearer <JWT>
```

Get one of their attempts, including the graded correct answers:

```http
GET http://localhost:4000/api/quiz-attempts/<attemptId>
Authorization: Bearer <JWT>
```

## 4. Answer assessment

### Evaluate a submitted answer

```http
POST http://localhost:4000/api/assessments/evaluate
Authorization: Bearer <JWT>
Content-Type: application/json
```

```json
{
  "subject": "history",
  "question_text": "Explain one reason for the creation of Pakistan.",
  "answer_text": "The demand for a separate homeland grew because...",
  "marks_available": 4,
  "marking_criteria": "Knowledge and explanation",
  "topic_tag": "Pakistan Movement"
}
```

`subject` must be one of `history`, `geography`, `economics`, `islamiat`,
`physics`, or `math`. `marking_criteria` and `topic_tag` are optional.

### Example response

```json
{
  "assessment_id": "assessment-id",
  "subject": "history",
  "question_text": "Explain one reason for the creation of Pakistan.",
  "answer_text": "The demand for a separate homeland grew because...",
  "topic_tag": "Pakistan Movement",
  "rubric_id": "rubric-id-or-null",
  "marking_criteria": "Knowledge and explanation",
  "marks_awarded": 3,
  "marks_available": 4,
  "criteria": [
    {
      "criterion": "Knowledge",
      "marks_awarded": 2,
      "marks_available": 2,
      "evidence": "Relevant point from the answer",
      "feedback": "Good factual support."
    },
    {
      "criterion": "Explanation",
      "marks_awarded": 1,
      "marks_available": 2,
      "evidence": "The answer gives a reason but limited development.",
      "feedback": "Explain the link in more detail."
    }
  ],
  "strengths": ["Relevant explanation"],
  "improvements": ["Add a specific supporting example"],
  "overall_feedback": "A clear answer; develop the evidence further.",
  "confidence": "medium",
  "marking_basis": "provided_criteria",
  "provisional": true,
  "created_at": "2026-12-21T12:00:00+00:00"
}
```

Assessment output is provisional. The current Python assessment history is
stored in its session JSON files, keyed by the user ID Node forwards as
`X-Session-ID`; it is not stored in the Node MongoDB quiz collections.

### Assessment history and progress

```http
GET http://localhost:4000/api/assessments/history?subject=history
GET http://localhost:4000/api/assessments/progress?subject=history
Authorization: Bearer <JWT>
```

The `subject` query is optional. History returns an `assessments` array.
Progress returns total counts, subject summaries, practice priorities, and
skill progress.

## 5. OCR image text extraction

### Request

```http
POST http://localhost:4000/api/ocr/extract
Authorization: Bearer <JWT>
Content-Type: multipart/form-data
```

Form fields:

| Field | Type | Required | Values |
|---|---|---:|---|
| `image` | File | Yes | Image file, maximum 10 MB |
| `mode` | Text | No | `auto`, `printed`, `handwriting`, or `math`; defaults to `auto` |

### Example response

```json
{
  "raw_text": "Text extracted from the uploaded image",
  "confidence": 0.91,
  "blocks": [
    {
      "text": "Text extracted from the uploaded image",
      "confidence": 0.91,
      "bbox": [12, 20, 380, 64]
    }
  ],
  "language_detected": "en",
  "processing_time_ms": 850.5
}
```

OCR is stateless: it returns extracted text and does not create an assessment
or quiz attempt. The app can put the extracted text into the assessment request.

## Error behavior

- Missing/invalid JWT: `401 Unauthorized`.
- Non-user role on student quiz routes: rejected by role middleware.
- Invalid request fields: generally `400` (Node quiz validation) or `422`
  (Python request validation).
- Python AI provider unavailable: `503 Service Unavailable`.
- Invalid AI-generated quiz response: `502 Bad Gateway`.
- Quiz not found or owned by another student: `404 Not Found`.
- Missing/invalid OCR image: `400`, `413`, or `415`, depending on the error.

## Validation completed

- Python quiz tests: 5 passed; complete Python backend tests: 13 passed.
- Python quiz route registration checked at `/api/quiz/generate`.
- Node quiz route syntax checked.
- Mocked Node-to-Python quiz generation and Mongo save mapping exercised.
- Private quiz access checked: owner can fetch; another student receives 404.
- Assessment/OCR Node forwarding and JWT checks were also smoke-tested.

These are local tests with mocked LLM/Node database operations. A real end-to-end
test still requires a valid LLM key, running MongoDB, and both servers running.
