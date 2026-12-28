import type { DayPlan, PlanRequest, Video } from "../types/types";

const API_URL = import.meta.env.VITE_API_URL;

export async function getMenus(): Promise<Video[][]> {
  const response = await fetch(`${API_URL}/api/menus`);

  if (!response.ok) {
    throw new Error("Failed to fetch menus");
  }

  const data: { menus: Video[][] } = await response.json();

  if (!data.menus || data.menus.length === 0) {
    throw new Error("No menus found");
  }

  return data.menus;
}

export async function generateDayPlan(
  planRequest: PlanRequest
): Promise<DayPlan> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(planRequest),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Cannot connect to the planner. Make sure the backend and Ollama are running, then try again.",
        { cause: error }
      );
    }
    throw error;
  }

  if (!response.ok) {
    const errorData: { detail?: string } = await response.json();
    throw new Error(errorData.detail ?? "Unable to generate your plan.");
  }

  return response.json() as Promise<DayPlan>;
}

export async function checkApiHealth(): Promise<boolean> {
  const response = await fetch(`${API_URL}/api/health`);

  if (!response.ok) {
    throw new Error("API is unavailable");
  }

  return true;
}