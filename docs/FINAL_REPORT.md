# Final Project Report – Implementation Details

**Team:** TriCore  
**Course:** SENG 383 – Software Project III  
**Report date:** 17 December 2026

> This document records the implementation details for the requested modules. Endpoint behavior and role restrictions are described in line with the project requirements and API design.

## 4.4 Tasks API and Task Form (M4)

The Tasks module allows parents and linked specialists to assign development tasks to a child, while the child can view their own tasks and mark them as completed. The backend enforces these permissions; hiding a control in the frontend is not treated as an authorization mechanism.

### Tasks API

The task endpoints are scoped to a child:

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/api/children/:childId/tasks` | Retrieve the child's tasks | Parent, linked specialist, and the corresponding child |
| POST | `/api/children/:childId/tasks` | Create/assign a task | Parent or linked specialist |
| PATCH | `/api/children/:childId/tasks/:taskId/done` | Mark a task as done | The corresponding child |

A task contains a title, optional description, development area, due date, status and the identifier of the user who assigned it. The supported development areas are **language**, **social** and **motor**. A newly created task has the **open** status. The child completion operation changes the status to **done**.

The API validates task input. A missing title, an unsupported development area or an invalid due date is rejected with HTTP 400. A child attempting to create a task, or a parent/specialist attempting to use the child-only completion operation, is rejected with HTTP 403. Child-scoped requests are also checked against the authenticated user's relationship with that child.

### Task form and user flow

The task form collects the task title, description, development area and due date. It is intended for parent and linked-specialist users. After submission, the task appears in the child's task list with its initial **open** status. The child sees only their own tasks and can mark an open task as done. The assigning user can then see the task's current status.

This separation keeps task assignment with the responsible adults and task completion with the child, while the API remains the source of truth for permissions and status.

## 4.5 M5 – Specialist Entries

The Entries module provides a dated record of a specialist's observations about a child. It gives parents and linked specialists a shared view of the observations while preserving the specialist-only write permissions.

### Data and API

Each entry is associated with a child and the specialist who created it. The entry data includes its date, observation text and an `edited` flag.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/api/children/:childId/entries` | List the child's entries | Parent and linked specialists |
| POST | `/api/children/:childId/entries` | Add a dated observation | Linked specialist only |
| PUT | `/api/children/:childId/entries/:entryId` | Update an existing observation | Linked specialist only |

The parent can read all entries for their child but cannot create or edit them. A linked specialist can add an observation and edit entries for a child to whom they are linked. The API denies child-account access to entries with HTTP 403. Requests from an unlinked specialist or a user who does not have access to the child are also denied.

When an entry is changed, the backend sets `edited=true`. This flag makes it possible for readers to distinguish an original observation from one that has subsequently been updated. The requirements identify a full version-by-version edit history as a **Could** requirement; the `edited` flag should not be described as a complete audit history.

### User flow

A linked specialist selects a child, enters the observation date and text, and submits the entry. The entry is then available in the shared list to the child's parent and all linked specialists. When an authorized specialist edits an entry, the updated content is saved and its edited indicator is set. The parent uses the list as a read-only view.

## 4.8 M8 – Role-based AI Summary (Backend)

The AI summary backend generates a weekly, role-aware summary from the child's available records. The summary is intended to help parents and specialists review information; it does not make decisions and must not provide diagnoses or treatment recommendations.

### AI client and execution modes

AI provider communication is centralized in the `aiClient` module. The summary service uses this client rather than calling a provider directly from route handlers. This separation keeps provider-specific communication out of the API layer and allows the project to use a deterministic mock implementation during development, automated tests and CI.

The `AI_MODE` environment setting selects the execution mode. **`AI_MODE=mock`** is the safe default for tests and CI. In mock mode, the application can exercise the summary flow without depending on an external AI provider or requiring a live API key. Real-provider mode is intended for environments where the provider configuration is available.

### Role-specific prompts

The backend selects a prompt according to the authenticated reader's role:

- **Parent prompt:** produces a clear, accessible overview for a parent, focusing on the child's weekly activities and recorded observations.
- **Specialist prompt:** produces a more professionally oriented overview for a linked specialist, organizing relevant observations and progress information.

The role is derived from the authenticated session, not accepted as an unrestricted client instruction. The prompts constrain the AI to summarize the supplied records. They explicitly prohibit diagnoses, treatment plans, clinical conclusions and decisions about the child. The generated text is supporting information only; parents and specialists remain responsible for their own decisions.

### Record selection and filtering

Before a prompt is assembled, the backend selects records belonging to the requested child and the relevant week. The summary input is limited to records the requesting user is permitted to access. This prevents records from another child, another week or an unrelated account from being included in the model context.

The summary response associates its text with source records. Its structured shape is:

```json
{
  "summary": {
    "id": 1,
    "text": "Weekly summary text",
    "readerRole": "parent",
    "weekStart": "YYYY-MM-DD",
    "sources": [
      {
        "recordType": "entry",
        "recordId": 12,
        "title": "Observation title"
      }
    ]
  }
}
```

The `sources` collection provides traceability: readers can identify which records were used to prepare the summary. The summary therefore supplements the original schedule, tasks and entries rather than replacing them.

### Safety and limitations

The AI component is a summarization aid, not an autonomous decision-maker. It must not diagnose a condition, prescribe treatment or make decisions on behalf of a parent or specialist. Mock mode supports repeatable testing of the integration path, but a mock response is not evidence of the quality or behavior of a live provider. The underlying records remain the authoritative source.

