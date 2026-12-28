
import json
import os
import re
from pathlib import Path
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError, field_validator

app = FastAPI(title="Curio Café API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = Path(__file__).parent / "videos.json"
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2")
MAX_ACTIVITIES = 12
FOCUS_SESSION_MINUTES = 50
RESET_BREAK_MINUTES = 5


class PlanRequest(BaseModel):
    goals: str = Field(min_length=3, max_length=2000)
    available_minutes: int = Field(ge=15, le=720)
    interests: list[Literal["ai", "engineering", "creative", "diy"]] = Field(
        default_factory=list
    )
    include_video_breaks: bool = False
    priority_goals: str | None = Field(default=None, max_length=500)
    fixed_commitments: str | None = Field(default=None, max_length=500)

    @field_validator("goals")
    @classmethod
    def goals_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Tell us what you would like to do.")
        return value.strip()


class PlanBlockDraft(BaseModel):
    duration_minutes: int = Field(ge=5, le=240)


class PlanDraft(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    summary: str = Field(min_length=1, max_length=500)
    blocks: list[PlanBlockDraft] = Field(min_length=1, max_length=12)


class PlannedVideo(BaseModel):
    id: str
    meal: Literal["BREAKFAST", "LUNCH", "DINNER"]
    emoji: str
    topic: Literal["ai", "engineering", "creative", "diy"]
    topicLabel: str
    title: str
    creator: str
    description: str
    duration: str
    url: str


class PlanBlock(BaseModel):
    kind: Literal["task", "break", "video"]
    title: str
    duration_minutes: int
    reason: str
    video: PlannedVideo | None = None


class DayPlan(BaseModel):
    title: str
    summary: str
    available_minutes: int
    blocks: list[PlanBlock]


def read_menus():
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as file:
            return json.load(file)["menus"]
    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="videos.json file not found"
        )
    except (json.JSONDecodeError, KeyError, TypeError):
        raise HTTPException(
            status_code=500,
            detail="Invalid menu data in videos.json"
        )


def parse_activities(goals: str) -> list[str]:
    activities = [
        " ".join(activity.split()).strip(" .-")
        for activity in re.split(
            r"[,;\n]+|\s+\band\b\s+|\s+\bet\b\s+",
            goals,
            flags=re.IGNORECASE,
        )
    ]
    return [activity for activity in activities if activity]


def prioritize_activities(
    activities: list[str], priority_goals: str | None
) -> list[str]:
    if not priority_goals:
        return activities
    priorities = [
        item.strip().lower()
        for item in re.split(r"[,;\n]+", priority_goals)
        if item.strip()
    ]
    if not priorities:
        return activities

    priority_matches: list[str] = []
    other_matches: list[str] = []
    for activity in activities:
        normalized = activity.lower()
        if any(priority in normalized for priority in priorities):
            priority_matches.append(activity)
        else:
            other_matches.append(activity)
    return priority_matches + other_matches


def fit_tasks_to_budget(
    draft: PlanDraft, available_minutes: int
) -> PlanDraft:
    tasks = draft.blocks
    if not tasks or len(tasks) * 5 > available_minutes:
        raise HTTPException(
            status_code=502,
            detail="There is not enough time to schedule every requested activity.",
        )

    extra_minutes = available_minutes - len(tasks) * 5
    total_weight = sum(block.duration_minutes for block in tasks)
    quotas = [
        extra_minutes * block.duration_minutes / total_weight
        for block in tasks
    ]
    extra_allocations = [int(quota) for quota in quotas]
    remainder = extra_minutes - sum(extra_allocations)
    remainder_order = sorted(
        range(len(tasks)),
        key=lambda index: quotas[index] - extra_allocations[index],
        reverse=True,
    )
    for index in remainder_order[:remainder]:
        extra_allocations[index] += 1

    adjusted_tasks = [
        block.model_copy(
            update={"duration_minutes": 5 + extra_allocations[index]}
        )
        for index, block in enumerate(tasks)
    ]
    summary = (
        draft.summary[:430].rstrip()
        + " Activity times were adjusted to fit your available time."
    )
    return PlanDraft(
        title=draft.title,
        summary=summary,
        blocks=adjusted_tasks,
    )


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "message": "Curio Café is brewing!"
    }


@app.get("/api/menus")
def get_menus():
    return {"menus": read_menus()}


def ask_ollama(
    messages: list[dict[str, str]], response_model: type[BaseModel]
) -> str:
    ollama_request = Request(
        f"{OLLAMA_URL}/api/chat",
        data=json.dumps(
            {
                "model": OLLAMA_MODEL,
                "stream": False,
                "format": response_model.model_json_schema(),
                "options": {"temperature": 0.1},
                "messages": messages,
            }
        ).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(ollama_request, timeout=120) as response:
            ollama_data = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")[:300]
        raise HTTPException(
            status_code=502,
            detail=f"Ollama returned HTTP {error.code}: {detail}",
        ) from error
    except URLError as error:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Cannot reach Ollama at {OLLAMA_URL}. Start Ollama and make sure "
                f"the {OLLAMA_MODEL} model is installed."
            ),
        ) from error
    except TimeoutError as error:
        raise HTTPException(
            status_code=504,
            detail="Ollama took too long to generate the plan. Please try again.",
        ) from error
    except json.JSONDecodeError as error:
        raise HTTPException(
            status_code=502,
            detail="Ollama returned an invalid response.",
        ) from error

    try:
        return ollama_data["message"]["content"]
    except (KeyError, TypeError) as error:
        raise HTTPException(
            status_code=502,
            detail="Ollama returned an invalid response.",
        ) from error


@app.post("/api/plan", response_model=DayPlan)
def generate_day_plan(plan_request: PlanRequest):
    activities = parse_activities(plan_request.goals)
    activities = prioritize_activities(
        activities, plan_request.priority_goals
    )
    if not activities:
        raise HTTPException(
            status_code=422,
            detail="Enter at least one activity to plan your day.",
        )
    if len(activities) > MAX_ACTIVITIES:
        raise HTTPException(
            status_code=422,
            detail=f"Please enter no more than {MAX_ACTIVITIES} activities.",
        )

    videos = [
        video
        for menu in read_menus()
        for video in menu
        if not plan_request.interests or video["topic"] in plan_request.interests
    ]
    video_options = videos if plan_request.include_video_breaks else []

    if len(activities) * 5 > plan_request.available_minutes:
        raise HTTPException(
            status_code=422,
            detail="There is not enough time to give every activity a five-minute block.",
        )

    estimates = []
    estimate_capped = False
    for activity in activities:
        messages = [
            {
                "role": "system",
                "content": (
                    "Estimate a realistic amount of focused time for this single "
                    "activity. Return only JSON with duration_minutes. Do not add "
                    "other tasks, breaks, or videos."
                ),
            },
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "activity": activity,
                        "maximum_available_minutes": plan_request.available_minutes,
                        "priority_goals": plan_request.priority_goals,
                        "fixed_commitments": plan_request.fixed_commitments,
                    }
                ),
            },
        ]

        for attempt in range(2):
            estimate_content = ask_ollama(messages, PlanBlockDraft)
            try:
                estimate = PlanBlockDraft.model_validate_json(estimate_content)
            except ValidationError as error:
                if attempt == 1:
                    raise HTTPException(
                        status_code=502,
                        detail="Ollama returned an invalid time estimate. Please try again.",
                    ) from error
                messages.extend(
                    [
                        {"role": "assistant", "content": estimate_content},
                        {
                            "role": "user",
                            "content": (
                                "Return valid JSON containing only an integer "
                                "duration_minutes between 5 and 240."
                            ),
                        },
                    ]
                )
                continue

            if estimate.duration_minutes > plan_request.available_minutes:
                if attempt == 1:
                    estimates.append(
                        PlanBlockDraft(
                            duration_minutes=plan_request.available_minutes
                        )
                    )
                    estimate_capped = True
                    break
                messages.extend(
                    [
                        {"role": "assistant", "content": estimate_content},
                        {
                            "role": "user",
                            "content": (
                                "Revise this estimate so it is no greater than "
                                f"{plan_request.available_minutes} minutes."
                            ),
                        },
                    ]
                )
                continue

            estimates.append(estimate)
            break

    draft = PlanDraft(
        title="A plan for today",
        summary=(
            "Some activity estimates were capped at your available time."
            if estimate_capped
            else "Activities are scheduled in the order you entered."
        ),
        blocks=estimates,
    )

    if (
        sum(block.duration_minutes for block in draft.blocks)
        > plan_request.available_minutes
    ):
        draft = fit_tasks_to_budget(draft, plan_request.available_minutes)

    blocks = []
    remaining_minutes = plan_request.available_minutes - sum(
        block.duration_minutes for block in draft.blocks
    )
    reset_breaks_added = 0
    for index, (activity, block) in enumerate(zip(activities, draft.blocks)):
        session_count = (
            block.duration_minutes + FOCUS_SESSION_MINUTES - 1
        ) // FOCUS_SESSION_MINUTES
        remaining_activity_minutes = block.duration_minutes
        for session_index in range(session_count):
            session_minutes = min(
                FOCUS_SESSION_MINUTES, remaining_activity_minutes
            )
            blocks.append(
                PlanBlock(
                    kind="task",
                    title=activity,
                    duration_minutes=session_minutes,
                    reason=(
                        f"Focus session {session_index + 1} of {session_count}."
                        if session_count > 1
                        else ""
                    ),
                )
            )
            remaining_activity_minutes -= session_minutes

            more_focus_work = (
                remaining_activity_minutes > 0 or index < len(activities) - 1
            )
            if more_focus_work and remaining_minutes >= RESET_BREAK_MINUTES:
                blocks.append(
                    PlanBlock(
                        kind="break",
                        title="Take a short break",
                        duration_minutes=RESET_BREAK_MINUTES,
                        reason="Step away, stretch, or get some water.",
                    )
                )
                remaining_minutes -= RESET_BREAK_MINUTES
                reset_breaks_added += 1

    if plan_request.include_video_breaks:
        for video in video_options:
            match = re.search(r"\b(\d+)\s*min", video["duration"], re.IGNORECASE)
            if match and int(match.group(1)) <= remaining_minutes:
                blocks.append(
                    PlanBlock(
                        kind="video",
                        title=video["title"],
                        duration_minutes=int(match.group(1)),
                        reason="Optional curiosity break, if it suits your day.",
                        video=video,
                    )
                )
                remaining_minutes -= int(match.group(1))
                break

    summary_parts = [draft.summary]
    if plan_request.priority_goals:
        summary_parts.append("Priority goals were placed earlier in the plan.")
    if plan_request.fixed_commitments:
        summary_parts.append(
            f"Fixed commitments considered: {plan_request.fixed_commitments[:180]}."
        )
    if reset_breaks_added:
        summary_parts.append(
            f"Added {reset_breaks_added} five-minute reset "
            f"{'break' if reset_breaks_added == 1 else 'breaks'}."
        )

    return DayPlan(
        title=draft.title,
        summary=" ".join(summary_parts),
        available_minutes=plan_request.available_minutes,
        blocks=blocks,
    )
