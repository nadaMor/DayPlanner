
import { useEffect, useMemo, useState } from "react";
import "./App.css";
import type { SavedPlan, Topic, Video, View } from "./types/types";
import VideoCard from "./components/VideoCard";
import DayPlanner from "./components/DayPlanner";
import { getMenus } from "./services/api";

const topics: { id: Topic; label: string }[] = [
  { id: "ai", label: "AI & ML" },
  { id: "engineering", label: "How software works" },
  { id: "creative", label: "Creative coding" },
  { id: "diy", label: "Cute DIY & gadgets" },
];

function readSavedVideos(): Video[] {
  try {
    return JSON.parse(
      localStorage.getItem("curio-saved") ?? "[]"
    ) as Video[];
  } catch {
    return [];
  }
}

function readSavedPlans(): SavedPlan[] {
  try {
    return JSON.parse(
      localStorage.getItem("curio-plans") ?? "[]"
    ) as SavedPlan[];
  } catch {
    return [];
  }
}

export default function App() {
  const [menus, setMenus] = useState<Video[][]>([]);
  const [menuIndex, setMenuIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [view, setView] = useState<View>("plan");

  const [activeTopics, setActiveTopics] = useState<Topic[]>([
    "ai",
    "engineering",
    "creative",
    "diy",
  ]);

  const [savedVideos, setSavedVideos] =
    useState<Video[]>(readSavedVideos);
  const [savedPlans, setSavedPlans] =
    useState<SavedPlan[]>(readSavedPlans);
  const [activeSavedPlan, setActiveSavedPlan] =
    useState<SavedPlan | null>(null);

  const [reflection, setReflection] = useState(
    () => localStorage.getItem("curio-reflection") ?? ""
  );

  const [toast, setToast] = useState("");

  // Fetch menus through the API service
  useEffect(() => {
    async function loadMenus() {
      try {
        const data = await getMenus();

        setMenus(data);
        setMenuIndex(new Date().getDate() % data.length);
      } catch (error) {
        setApiError("Unable to load menus from the server.");
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    loadMenus();
  }, []);

  // Save favorite videos
  useEffect(() => {
    localStorage.setItem("curio-saved", JSON.stringify(savedVideos));
  }, [savedVideos]);

  useEffect(() => {
    localStorage.setItem("curio-plans", JSON.stringify(savedPlans));
  }, [savedPlans]);

  // Save daily reflection
  useEffect(() => {
    localStorage.setItem("curio-reflection", reflection);
  }, [reflection]);

  // Filter today's videos by selected topics
  const todaysVideos = useMemo(
    () =>
      menus[menuIndex]?.filter((video) =>
        activeTopics.includes(video.topic)
      ) ?? [],
    [menus, menuIndex, activeTopics]
  );

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 1800);
  }

  function toggleTopic(topic: Topic) {
    setActiveTopics((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : [...current, topic]
    );
  }

  function toggleSave(video: Video) {
    const alreadySaved = savedVideos.some(
      (item) => item.id === video.id
    );

    setSavedVideos((current) =>
      alreadySaved
        ? current.filter((item) => item.id !== video.id)
        : [...current, video]
    );

    showToast(
      alreadySaved
        ? "Removed from your watchlist"
        : "Saved for later ♥"
    );
  }

  function savePlan(savedPlan: SavedPlan) {
    setSavedPlans((current) => {
      const exists = current.some((item) => item.id === savedPlan.id);
      return exists
        ? current.map((item) =>
            item.id === savedPlan.id ? savedPlan : item
          )
        : [savedPlan, ...current];
    });
    setActiveSavedPlan(savedPlan);
    showToast("Plan saved for later ♥");
  }

  function deleteSavedPlan(id: string) {
    setSavedPlans((current) => current.filter((item) => item.id !== id));
    if (activeSavedPlan?.id === id) setActiveSavedPlan(null);
    showToast("Saved plan removed");
  }

  const dateLabel = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <main className="app-shell">
      <div className="page-container">

        <header className="topbar">
          <a className="brand" href="#" aria-label="Curio Café home">
            <span className="brand-icon">☕</span>
            <span>curio café</span>
          </a>

          <div className="topbar-right">
            <span className="desktop-note">
              Curiosity, served daily
            </span>

            <button
              className="secondary-button"
              disabled={loading || menus.length === 0}
              onClick={() => {
                setMenuIndex(
                  (current) => (current + 1) % menus.length
                );
                setView("today");
                showToast("A fresh menu, coming right up ☕");
              }}
            >
              ↻ Fresh menu
            </button>
          </div>
        </header>

        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              Your tiny corner of the internet
            </span>

            <h1>
              Make space for
              <br />
              what <span>matters.</span>
            </h1>

            <p>
              A thoughtful plan for the time you have, shaped around what you
              want to do. No pressure, just a little more room for wonder.
            </p>

            <p className="date-note">
              {dateLabel} · Take what you like.
            </p>
          </div>

          <div className="hero-art" aria-hidden="true">
            <span className="spark spark-one">✦</span>
            <span className="spark spark-two">✿</span>
            <span className="spark spark-three">♡</span>
            <span className="hero-flower">🌷</span>
          </div>
        </section>

        <nav className="view-tabs" aria-label="Video views">
          <button
            className={view === "plan" ? "tab active" : "tab"}
            onClick={() => setView("plan")}
          >
            Plan my day
          </button>

          <button
            className={view === "today" ? "tab active" : "tab"}
            onClick={() => setView("today")}
          >
            Explore videos
          </button>

          <button
            className={view === "saved" ? "tab active" : "tab"}
            onClick={() => setView("saved")}
          >
            Saved for later{" "}
            <span className="count">{savedVideos.length}</span>
          </button>

          <button
            className={view === "plans" ? "tab active" : "tab"}
            onClick={() => setView("plans")}
          >
            Saved plans{" "}
            <span className="count">{savedPlans.length}</span>
          </button>
        </nav>

        {view === "plan" ? (
          <DayPlanner
            onSavePlan={savePlan}
            initialPlan={activeSavedPlan}
          />
        ) : view === "today" ? (
          <>
            <section className="menu-section">
              <div className="section-heading">
                <div>
                  <h2>On today's menu</h2>
                  <p>Pick whichever video matches your mood.</p>
                </div>

                <span className="soft-note">
                  A menu, not a checklist ✨
                </span>
              </div>

              {loading && (
                <p>Brewing your menu… ☕</p>
              )}

              {!loading && apiError && (
                <p className="empty-state">{apiError}</p>
              )}

              {!loading && !apiError && (
                <>
                  <div className="video-grid">
                    {todaysVideos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        isSaved={savedVideos.some(
                          (item) => item.id === video.id
                        )}
                        onToggleSave={toggleSave}
                      />
                    ))}
                  </div>

                  {todaysVideos.length === 0 && (
                    <p className="empty-state">
                      Your menu is empty. Pick a topic below to add
                      something back.
                    </p>
                  )}
                </>
              )}
            </section>

            <div className="bottom-grid">
              <section className="panel">
                <h2>What are you curious about?</h2>
                <p>Choose your interests to shape the menu.</p>

                <div className="topic-list">
                  {topics.map((topic) => {
                    const isActive = activeTopics.includes(topic.id);

                    return (
                      <button
                        key={topic.id}
                        className={`topic-chip ${
                          isActive ? "selected" : ""
                        }`}
                        aria-pressed={isActive}
                        onClick={() => toggleTopic(topic.id)}
                      >
                        {topic.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="panel">
                <h2>A tiny thought to keep</h2>
                <p>What's one thing you discovered today?</p>

                <label
                  className="reflection-label"
                  htmlFor="reflection"
                >
                  Your daily note
                </label>

                <textarea
                  id="reflection"
                  value={reflection}
                  onChange={(event) =>
                    setReflection(event.target.value)
                  }
                  maxLength={500}
                  placeholder="Today I learned that…"
                  rows={3}
                />

                <span className="character-count">
                  {reflection.length}/500
                </span>
              </section>
            </div>
          </>
        ) : view === "saved" ? (
          <section className="menu-section saved-section">
            <div className="section-heading">
              <div>
                <h2>Your little watchlist</h2>
                <p>Good finds worth coming back to.</p>
              </div>
            </div>

            {savedVideos.length > 0 ? (
              <div className="video-grid">
                {savedVideos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isSaved
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
            ) : (
              <p className="empty-state">
                Nothing saved yet. Tap ♡ on a video to keep it here.
              </p>
            )}
          </section>
        ) : view === "plans" ? (
          <section className="menu-section saved-section">
            <div className="section-heading">
              <div>
                <h2>Your saved plans</h2>
                <p>Reopen a plan and continue where you left off.</p>
              </div>
            </div>

            {savedPlans.length > 0 ? (
              <div className="saved-plan-list">
                {savedPlans.map((savedPlan) => (
                  <article className="saved-plan-card" key={savedPlan.id}>
                    <div>
                      <h3>{savedPlan.name}</h3>
                      <p>
                        {savedPlan.plan.blocks.filter(
                          (block) => block.kind === "task"
                        ).length}{" "}
                        focus blocks · {savedPlan.completed_indexes.length}{" "}
                        completed
                      </p>
                    </div>
                    <div className="saved-plan-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSavedPlan(savedPlan);
                          setView("plan");
                        }}
                      >
                        Reopen
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedPlan(savedPlan.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="empty-state">
                No saved plans yet. Generate a plan and choose “Save this plan”.
              </p>
            )}
          </section>
        ) : (
          <p className="empty-state">This view is unavailable.</p>
        )}

        <footer className="footer">
          Made for curious minds · No streaks, no guilt, no productivity Olympics.
        </footer>
      </div>

      <div
        className={`toast ${toast ? "visible" : ""}`}
        role="status"
      >
        {toast}
      </div>
    </main>
  );
}
