export type Meal = "BREAKFAST" | "LUNCH" | "DINNER";

export type Topic = "ai" | "engineering" | "creative" | "diy";

export type Video = {
  id: string;
  meal: Meal;
  emoji: string;
  topic: Topic;
  topicLabel: string;
  title: string;
  creator: string;
  description: string;
  duration: string;
  url: string;
};

export type View = "plan" | "today" | "saved" | "plans";

export type PlanRequest = {
  goals: string;
  available_minutes: number;
  interests: Topic[];
  include_video_breaks: boolean;
  priority_goals?: string;
  fixed_commitments?: string;
};

export type PlanBlock = {
  kind: "task" | "break" | "video";
  title: string;
  duration_minutes: number;
  reason: string;
  video?: Video;
};

export type DayPlan = {
  title: string;
  summary: string;
  available_minutes: number;
  blocks: PlanBlock[];
};

export type SavedPlan = {
  id: string;
  name: string;
  created_at: string;
  request: PlanRequest;
  plan: DayPlan;
  completed_indexes: number[];
};