import { useState, type FormEvent } from "react";
import { generateDayPlan } from "../services/api";
import type {
  DayPlan,
  PlanRequest,
  SavedPlan,
  Topic,
} from "../types/types";

const topics: { id: Topic; label: string }[] = [
  { id: "ai", label: "AI & ML" },
  { id: "engineering", label: "How software works" },
  { id: "creative", label: "Creative coding" },
  { id: "diy", label: "Cute DIY & gadgets" },
];

type DayPlannerProps = {
  onSavePlan: (savedPlan: SavedPlan) => void;
  initialPlan?: SavedPlan | null;
};

export default function DayPlanner({
  onSavePlan,
  initialPlan,
}: DayPlannerProps) {
  const [goals, setGoals] = useState(initialPlan?.request.goals ?? "");
  const [availableMinutes, setAvailableMinutes] = useState(
    initialPlan?.request.available_minutes.toString() ?? ""
  );
  const [interests, setInterests] = useState<Topic[]>(
    initialPlan?.request.interests ?? topics.map((topic) => topic.id)
  );
  const [includeVideoBreaks, setIncludeVideoBreaks] = useState(
    initialPlan?.request.include_video_breaks ?? true
  );
  const [plan, setPlan] = useState<DayPlan | null>(
    initialPlan?.plan ?? null
  );
  const [request, setRequest] = useState<PlanRequest | null>(
    initialPlan?.request ?? null
  );
  const [priorityGoals, setPriorityGoals] = useState(
    initialPlan?.request.priority_goals ?? ""
  );
  const [fixedCommitments, setFixedCommitments] = useState(
    initialPlan?.request.fixed_commitments ?? ""
  );
  const [completedIndexes, setCompletedIndexes] = useState<number[]>(
    initialPlan?.completed_indexes ?? []
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const plannedMinutes =
    plan?.blocks.reduce((total, block) => total + block.duration_minutes, 0) ??
    0;
  const bufferMinutes = plan
    ? plan.available_minutes - plannedMinutes
    : 0;

  function toggleInterest(topic: Topic) {
    setInterests((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : [...current, topic]
    );
  }

  function toggleCompleted(index: number) {
    setCompletedIndexes((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index]
    );
  }

  function removeBlock(index: number) {
    if (!plan) return;
    setPlan({
      ...plan,
      blocks: plan.blocks.filter((_, blockIndex) => blockIndex !== index),
    });
    setCompletedIndexes((current) =>
      current
        .filter((item) => item !== index)
        .map((item) => (item > index ? item - 1 : item))
    );
  }

  function moveBlock(index: number, direction: -1 | 1) {
    if (!plan) return;
    const target = index + direction;
    if (target < 0 || target >= plan.blocks.length) return;
    const blocks = [...plan.blocks];
    [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
    setPlan({ ...plan, blocks });
  }

  function savePlan() {
    if (!plan || !request) return;
    onSavePlan({
      id: initialPlan?.id ?? crypto.randomUUID(),
      name: initialPlan?.name ?? `My plan · ${new Date().toLocaleDateString()}`,
      created_at: initialPlan?.created_at ?? new Date().toISOString(),
      request,
      plan,
      completed_indexes: completedIndexes,
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setPlan(null);

    const request: PlanRequest = {
      goals,
      available_minutes: Number(availableMinutes),
      interests,
      include_video_breaks: includeVideoBreaks,
      priority_goals: priorityGoals.trim() || undefined,
      fixed_commitments: fixedCommitments.trim() || undefined,
    };

    try {
      const nextPlan = await generateDayPlan(request);
      setRequest(request);
      setPlan(nextPlan);
      setCompletedIndexes([]);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to generate your plan."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="planner-section">
      <div className="section-heading">
        <div>
          <h2>Make room for what matters today</h2>
          <p>Tell us what you want to do and how much time you really have.</p>
        </div>
        <span className="soft-note">Your day, at your pace ✨</span>
      </div>

      <form className="planner-form" onSubmit={handleSubmit}>
        <label htmlFor="plan-goals">What would you like to get done?</label>
        <textarea
          id="plan-goals"
          value={goals}
          onChange={(event) => setGoals(event.target.value)}
          placeholder={"Finish my project\nTake a walk\nLearn a little about AI"}
          maxLength={2000}
          rows={4}
          required
        />
        <span className="field-hint">
          Add up to 12 activities, one per line, in the order you want to do them.
        </span>

        <div>
          <label htmlFor="available-minutes">
            How much free time do you have?
          </label>
          <div className="minutes-input">
            <input
              id="available-minutes"
              type="number"
              min={15}
              max={720}
              step={15}
              value={availableMinutes}
              onChange={(event) =>
                setAvailableMinutes(event.target.value)
              }
              placeholder="120"
              required
            />
            <span>minutes</span>
          </div>
          <span className="field-hint">
            Enter only the time left after work or other commitments.
          </span>
        </div>

        <div>
          <label htmlFor="priority-goals">
            Which goals are highest priority? (optional)
          </label>
          <input
            id="priority-goals"
            value={priorityGoals}
            onChange={(event) => setPriorityGoals(event.target.value)}
            placeholder="Finish my project"
            maxLength={500}
          />
          <span className="field-hint">
            Match a goal name to place it earlier in the plan.
          </span>
        </div>

        <div>
          <label htmlFor="fixed-commitments">
            Any fixed commitments? (optional)
          </label>
          <input
            id="fixed-commitments"
            value={fixedCommitments}
            onChange={(event) => setFixedCommitments(event.target.value)}
            placeholder="After 5 PM: dinner"
            maxLength={500}
          />
          <span className="field-hint">
            These are considered as planning constraints, not additional goals.
          </span>
        </div>

        <fieldset className="planner-topics">
          <legend>What would you enjoy exploring?</legend>
          <div className="topic-list">
            {topics.map((topic) => {
              const selected = interests.includes(topic.id);

              return (
                <button
                  key={topic.id}
                  className={`topic-chip ${selected ? "selected" : ""}`}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleInterest(topic.id)}
                >
                  {topic.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="video-break-option">
          <input
            type="checkbox"
            checked={includeVideoBreaks}
            onChange={(event) => setIncludeVideoBreaks(event.target.checked)}
          />
          Include an optional video or learning break
        </label>

        <button className="planner-submit" type="submit" disabled={loading}>
          {loading ? "Planning your day…" : "Plan my day ✨"}
        </button>
      </form>

      {error && (
        <p className="planner-error" role="alert">
          {error}
        </p>
      )}

      {plan && (
        <section className="generated-plan" aria-live="polite">
          <h3>{plan.title}</h3>
          <p className="plan-summary">{plan.summary}</p>
          <p className="plan-time-summary">
            {plannedMinutes} of {plan.available_minutes} minutes scheduled.
            {bufferMinutes > 0 &&
              ` ${bufferMinutes} minutes kept free as a buffer.`}
          </p>
          {request && (
            <button className="plan-save-button" type="button" onClick={savePlan}>
              Save this plan
            </button>
          )}
          <ol className="plan-blocks">
            {plan.blocks.map((block, index) => (
              <li
                className={`plan-block ${
                  completedIndexes.includes(index) ? "completed" : ""
                }`}
                key={`${block.title}-${index}`}
              >
                <div className="plan-block-heading">
                  <div className="plan-kind-group">
                    <span className="plan-order">{index + 1}</span>
                    <span className={`plan-kind ${block.kind}`}>
                      {block.kind === "task"
                        ? "Focus"
                        : block.kind === "break"
                          ? "Break"
                          : "Video break"}
                    </span>
                  </div>
                  <span>{block.duration_minutes} min</span>
                </div>
                <h4>{block.title}</h4>
                {block.reason && <p>{block.reason}</p>}
                {block.kind === "task" && (
                  <div className="plan-block-actions">
                    <button
                      type="button"
                      aria-pressed={completedIndexes.includes(index)}
                      onClick={() => toggleCompleted(index)}
                    >
                      {completedIndexes.includes(index)
                        ? "Completed"
                        : "Mark complete"}
                    </button>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveBlock(index, -1)}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      disabled={index === plan.blocks.length - 1}
                      onClick={() => moveBlock(index, 1)}
                    >
                      Move down
                    </button>
                    <button type="button" onClick={() => removeBlock(index)}>
                      Remove
                    </button>
                  </div>
                )}
                {block.video && (
                  <a
                    className="watch-button"
                    href={block.video.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Watch {block.video.creator} ↗
                  </a>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </section>
  );
}
