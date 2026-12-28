import json
import unittest
from io import BytesIO
from urllib.error import URLError
from unittest.mock import patch

from fastapi import HTTPException

from app.main import PlanRequest, generate_day_plan


def ollama_response(content):
    payload = {"message": {"content": json.dumps(content)}}
    return BytesIO(json.dumps(payload).encode("utf-8"))


class DayPlannerTests(unittest.TestCase):
    def setUp(self):
        self.request = PlanRequest(
            goals="Finish a project",
            available_minutes=120,
            interests=["ai"],
            include_video_breaks=True,
        )

    @patch("app.main.urlopen")
    def test_generates_plan_with_optional_menu_video(self, mock_urlopen):
        mock_urlopen.return_value = ollama_response({"duration_minutes": 60})

        plan = generate_day_plan(self.request)

        self.assertEqual(
            [block.kind for block in plan.blocks],
            ["task", "break", "task", "video"],
        )
        self.assertEqual(plan.blocks[3].video.id, "neural-networks")
        self.assertEqual(sum(block.duration_minutes for block in plan.blocks), 84)
        self.assertEqual(plan.available_minutes, 120)

    @patch("app.main.urlopen")
    def test_estimates_each_requested_activity(self, mock_urlopen):
        request = PlanRequest(
            goals="Finish my project, take a walk, and learn about AI",
            available_minutes=120,
            interests=["ai"],
            include_video_breaks=False,
        )
        mock_urlopen.side_effect = [
            ollama_response({"duration_minutes": 50}),
            ollama_response({"duration_minutes": 30}),
            ollama_response({"duration_minutes": 30}),
        ]

        plan = generate_day_plan(request)

        self.assertEqual(
            [block.title for block in plan.blocks if block.kind == "task"],
            ["Finish my project", "take a walk", "learn about AI"],
        )
        self.assertEqual(
            [block.kind for block in plan.blocks],
            ["task", "break", "task", "break", "task"],
        )
        self.assertEqual(mock_urlopen.call_count, 3)

    @patch("app.main.urlopen")
    def test_adds_video_only_when_it_fits_after_reset_breaks(self, mock_urlopen):
        request = PlanRequest(
            goals="Finish the project\nTake a walk",
            available_minutes=120,
            interests=["ai"],
            include_video_breaks=True,
        )
        mock_urlopen.side_effect = [
            ollama_response({"duration_minutes": 45}),
            ollama_response({"duration_minutes": 45}),
        ]

        plan = generate_day_plan(request)

        self.assertEqual(
            [block.kind for block in plan.blocks],
            ["task", "break", "task", "video"],
        )
        self.assertEqual(sum(block.duration_minutes for block in plan.blocks), 114)
        self.assertEqual(
            plan.available_minutes
            - sum(block.duration_minutes for block in plan.blocks),
            6,
        )

    @patch("app.main.urlopen")
    def test_keeps_video_out_when_it_does_not_fit_after_break(self, mock_urlopen):
        request = PlanRequest(
            goals="Finish the project\nTake a walk",
            available_minutes=120,
            interests=["ai"],
            include_video_breaks=True,
        )
        mock_urlopen.side_effect = [
            ollama_response({"duration_minutes": 49}),
            ollama_response({"duration_minutes": 49}),
        ]

        plan = generate_day_plan(request)

        self.assertEqual(
            [block.kind for block in plan.blocks],
            ["task", "break", "task"],
        )
        self.assertEqual(sum(block.duration_minutes for block in plan.blocks), 103)
        self.assertEqual(
            plan.available_minutes
            - sum(block.duration_minutes for block in plan.blocks),
            17,
        )

    @patch("app.main.urlopen")
    def test_splits_long_activity_into_focus_sessions(self, mock_urlopen):
        request = PlanRequest(
            goals="Finish the project",
            available_minutes=200,
            include_video_breaks=False,
        )
        mock_urlopen.return_value = ollama_response({"duration_minutes": 120})

        plan = generate_day_plan(request)

        self.assertEqual(
            [block.kind for block in plan.blocks],
            ["task", "break", "task", "break", "task"],
        )
        self.assertEqual(
            [block.duration_minutes for block in plan.blocks],
            [50, 5, 50, 5, 20],
        )
        self.assertEqual(
            [block.reason for block in plan.blocks if block.kind == "task"],
            [
                "Focus session 1 of 3.",
                "Focus session 2 of 3.",
                "Focus session 3 of 3.",
            ],
        )

    @patch("app.main.urlopen")
    def test_priority_goals_are_scheduled_first(self, mock_urlopen):
        request = PlanRequest(
            goals="Take a walk\nFinish my project",
            available_minutes=120,
            priority_goals="Finish my project",
            fixed_commitments="Dinner after 5 PM",
            include_video_breaks=False,
        )
        mock_urlopen.side_effect = [
            ollama_response({"duration_minutes": 60}),
            ollama_response({"duration_minutes": 30}),
        ]

        plan = generate_day_plan(request)

        task_titles = [
            block.title for block in plan.blocks if block.kind == "task"
        ]
        first_task_index = task_titles.index("Finish my project")
        walk_index = task_titles.index("Take a walk")
        self.assertLess(first_task_index, walk_index)
        self.assertIn("Priority goals", plan.summary)
        self.assertIn("Dinner after 5 PM", plan.summary)

    @patch("app.main.urlopen")
    def test_retries_a_duration_larger_than_the_available_time(self, mock_urlopen):
        mock_urlopen.side_effect = [
            ollama_response({"duration_minutes": 150}),
            ollama_response({"duration_minutes": 90}),
        ]

        plan = generate_day_plan(self.request)

        self.assertEqual(
            sum(block.duration_minutes for block in plan.blocks if block.kind == "task"),
            90,
        )
        self.assertEqual(mock_urlopen.call_count, 2)

    @patch("app.main.urlopen")
    def test_fits_estimates_into_the_available_time(self, mock_urlopen):
        request = PlanRequest(
            goals="Finish the project\nTake a walk",
            available_minutes=60,
            interests=["ai"],
            include_video_breaks=False,
        )
        mock_urlopen.side_effect = [
            ollama_response({"duration_minutes": 45}),
            ollama_response({"duration_minutes": 45}),
        ]

        plan = generate_day_plan(request)

        self.assertEqual(
            [block.title for block in plan.blocks],
            ["Finish the project", "Take a walk"],
        )
        self.assertEqual(
            sum(block.duration_minutes for block in plan.blocks),
            request.available_minutes,
        )
        self.assertIn("adjusted to fit", plan.summary)

    @patch("app.main.urlopen")
    def test_retries_an_invalid_duration_response(self, mock_urlopen):
        mock_urlopen.side_effect = [
            ollama_response({"unexpected": "value"}),
            ollama_response({"duration_minutes": 60}),
        ]

        plan = generate_day_plan(self.request)

        self.assertEqual(
            sum(block.duration_minutes for block in plan.blocks if block.kind == "task"),
            60,
        )
        self.assertEqual(mock_urlopen.call_count, 2)

    @patch("app.main.urlopen")
    def test_skips_optional_video_when_no_time_remains(self, mock_urlopen):
        mock_urlopen.return_value = ollama_response({"duration_minutes": 120})

        plan = generate_day_plan(self.request)

        self.assertEqual(
            [block.kind for block in plan.blocks],
            ["task", "task", "task"],
        )
        self.assertEqual(sum(block.duration_minutes for block in plan.blocks), 120)

    @patch("app.main.urlopen", side_effect=URLError("Ollama is not running"))
    def test_reports_when_ollama_is_unavailable(self, _mock_urlopen):
        with self.assertRaises(HTTPException) as error:
            generate_day_plan(self.request)

        self.assertEqual(error.exception.status_code, 503)
        self.assertIn("Cannot reach Ollama", error.exception.detail)

    @patch("app.main.urlopen")
    def test_rejects_more_activities_than_the_plan_supports(self, mock_urlopen):
        request = PlanRequest(
            goals="\n".join(f"Activity {index}" for index in range(13)),
            available_minutes=120,
            include_video_breaks=False,
        )

        with self.assertRaises(HTTPException) as error:
            generate_day_plan(request)

        self.assertEqual(error.exception.status_code, 422)
        self.assertIn("no more than 12", error.exception.detail)
        mock_urlopen.assert_not_called()


if __name__ == "__main__":
    unittest.main()
