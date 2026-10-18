
import { useEffect, useMemo, useState } from "react";
import "./App.css";

type Topic = "ai" | "engineering" | "creative" | "diy";
type Meal = "BREAKFAST" | "LUNCH" | "DINNER";
type View = "today" | "saved";

type Video = {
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

const topics: { id: Topic; label: string }[] = [
  { id: "ai", label: "AI & ML" },
  { id: "engineering", label: "How software works" },
  { id: "creative", label: "Creative coding" },
  { id: "diy", label: "Cute DIY & gadgets" },
];

const menus: Video[][] = [
  [
    {
      id: "neural-networks",
      meal: "BREAKFAST",
      emoji: "🧠",
      topic: "ai",
      topicLabel: "AI & ML",
      title: "But what is a neural network?",
      creator: "3Blue1Brown",
      description: "A visual introduction to the ideas behind neural networks.",
      duration: "19 min",
      url: "https://www.youtube.com/watch?v=aircAruvnKk",
    },
    {
      id: "clean-code",
      meal: "LUNCH",
      emoji: "🛠️",
      topic: "engineering",
      topicLabel: "Software engineering",
      title: "Make your code easier to change",
      creator: "ArjanCodes",
      description: "Explore clean code, design choices, and maintainability.",
      duration: "12 min",
      url: "https://www.youtube.com/@ArjanCodes",
    },
    {
      id: "diy-camera",
      meal: "DINNER",
      emoji: "🌼",
      topic: "diy",
      topicLabel: "Cute DIY & gadgets",
      title: "A tiny DIY digital camera",
      creator: "Creative maker inspiration",
      description: "Discover cute camera projects and clever handmade gadgets.",
      duration: "Cozy watch",
      url: "https://www.youtube.com/results?search_query=mewtru+DIY+digital+camera",
    },
  ],
  [
    {
      id: "ai-research",
      meal: "BREAKFAST",
      emoji: "✨",
      topic: "ai",
      topicLabel: "AI research",
      title: "AI research that makes you say wow",
      creator: "Two Minute Papers",
      description: "Discover surprising ideas from recent AI research.",
      duration: "Short videos",
      url: "https://www.youtube.com/@TwoMinutePapers",
    },
    {
      id: "url-journey",
      meal: "LUNCH",
      emoji: "⚡",
      topic: "engineering",
      topicLabel: "How software works",
      title: "What happens when you type a URL?",
      creator: "Fireship",
      description: "Follow the journey from your browser to a website.",
      duration: "Quick watch",
      url: "https://www.youtube.com/results?search_query=Fireship+what+happens+when+you+type+a+URL",
    },
    {
      id: "creative-code",
      meal: "DINNER",
      emoji: "🎨",
      topic: "creative",
      topicLabel: "Creative coding",
      title: "Turn code into something playful",
      creator: "Creative coding",
      description: "Explore interactive art, web toys, and visual experiments.",
      duration: "Creative break",
      url: "https://www.youtube.com/results?search_query=creative+coding+interactive+web+art",
    },
  ],
  [
    {
      id: "ml-intuition",
      meal: "BREAKFAST",
      emoji: "📊",
      topic: "ai",
      topicLabel: "AI & ML",
      title: "Machine learning, made intuitive",
      creator: "StatQuest",
      description: "Build your understanding of machine learning concepts.",
      duration: "Video menu",
      url: "https://www.youtube.com/@statquest",
    },
    {
      id: "database-internals",
      meal: "LUNCH",
      emoji: "🧩",
      topic: "engineering",
      topicLabel: "Backend & performance",
      title: "What happens inside a database?",
      creator: "Hussein Nasser",
      description: "Explore the systems and trade-offs behind backend software.",
      duration: "Deep dive",
      url: "https://www.youtube.com/@hnasr",
    },
    {
      id: "cute-gadgets",
      meal: "DINNER",
      emoji: "🤖",
      topic: "diy",
      topicLabel: "Cute DIY & gadgets",
      title: "Tiny gadgets worth dreaming about",
      creator: "DIY electronics inspiration",
      description: "Collect ideas for a future project of your own.",
      duration: "Maker inspo",
      url: "https://www.youtube.com/results?search_query=cute+DIY+desk+gadgets",
    },
  ],
];

function readSavedVideos(): Video[] {
  try {
    return JSON.parse(localStorage.getItem("curio-saved") ?? "[]") as Video[];
  } catch {
    return [];
  }
}

function VideoCard({
  video,
  isSaved,
  onToggleSave,
}: {
  video: Video;
  isSaved: boolean;
  onToggleSave: (video: Video) => void;
}) {
  return (
    <article className="video-card">
      <div className={`thumbnail ${video.meal.toLowerCase()}`}>
        <span className="meal-tag">{video.meal}</span>
        <span className="thumbnail-emoji" aria-hidden="true">
          {video.emoji}
        </span>
        <span className="duration">{video.duration}</span>
      </div>

      <div className="card-content">
        <span className="topic-label">{video.topicLabel}</span>
        <h3>{video.title}</h3>
        <p className="description">{video.description}</p>
        <p className="creator">A little pick from · {video.creator}</p>

        <div className="card-actions">
          <a
            className="watch-button"
            href={video.url}
            target="_blank"
            rel="noreferrer"
          >
            Watch video ↗
          </a>
          <button
            className={`save-button ${isSaved ? "is-saved" : ""}`}
            onClick={() => onToggleSave(video)}
            aria-label={isSaved ? "Remove saved video" : "Save video"}
            aria-pressed={isSaved}
          >
            {isSaved ? "♥" : "♡"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [menuIndex, setMenuIndex] = useState(
    new Date().getDate() % menus.length,
  );
  const [view, setView] = useState<View>("today");
  const [activeTopics, setActiveTopics] = useState<Topic[]>([
    "ai",
    "engineering",
    "creative",
    "diy",
  ]);
  const [savedVideos, setSavedVideos] = useState<Video[]>(readSavedVideos);
  const [reflection, setReflection] = useState(
    () => localStorage.getItem("curio-reflection") ?? "",
  );
  const [toast, setToast] = useState("");

  useEffect(() => {
    localStorage.setItem("curio-saved", JSON.stringify(savedVideos));
  }, [savedVideos]);

  useEffect(() => {
    localStorage.setItem("curio-reflection", reflection);
  }, [reflection]);

  const todaysVideos = useMemo(
    () => menus[menuIndex].filter((video) => activeTopics.includes(video.topic)),
    [menuIndex, activeTopics],
  );

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 1800);
  }

  function toggleTopic(topic: Topic) {
    setActiveTopics((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : [...current, topic],
    );
  }

  function toggleSave(video: Video) {
    const alreadySaved = savedVideos.some((item) => item.id === video.id);

    setSavedVideos((current) =>
      alreadySaved
        ? current.filter((item) => item.id !== video.id)
        : [...current, video],
    );

    showToast(alreadySaved ? "Removed from your watchlist" : "Saved for later ♥");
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
            <span className="desktop-note">Curiosity, served daily</span>
            <button
              className="secondary-button"
              onClick={() => {
                setMenuIndex((current) => (current + 1) % menus.length);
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
            <span className="eyebrow">Your tiny corner of the internet</span>
            <h1>
              A little less scrolling.
              <br />
              A little more <span>wonder.</span>
            </h1>
            <p>
              Three little invitations to explore. Something for breakfast,
              something for lunch, something for winding down. No homework.
              Just curiosity.
            </p>
            <p className="date-note">{dateLabel} · Take what you like.</p>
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
            className={view === "today" ? "tab active" : "tab"}
            onClick={() => setView("today")}
          >
            Today's menu
          </button>
          <button
            className={view === "saved" ? "tab active" : "tab"}
            onClick={() => setView("saved")}
          >
            Saved for later <span className="count">{savedVideos.length}</span>
          </button>
        </nav>

        {view === "today" ? (
          <>
            <section className="menu-section">
              <div className="section-heading">
                <div>
                  <h2>On today's menu</h2>
                  <p>Pick whichever video matches your mood.</p>
                </div>
                <span className="soft-note">A menu, not a checklist ✨</span>
              </div>

              <div className="video-grid">
                {todaysVideos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isSaved={savedVideos.some((item) => item.id === video.id)}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
              {todaysVideos.length === 0 && (
                <p className="empty-state">
                  Your menu is empty. Pick a topic below to add something back.
                </p>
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
                        className={`topic-chip ${isActive ? "selected" : ""}`}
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
                <label className="reflection-label" htmlFor="reflection">
                  Your daily note
                </label>
                <textarea
                  id="reflection"
                  value={reflection}
                  onChange={(event) => setReflection(event.target.value)}
                  maxLength={500}
                  placeholder="Today I learned that…"
                  rows={3}
                />
                <span className="character-count">{reflection.length}/500</span>
              </section>
            </div>
          </>
        ) : (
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
        )}

        <footer className="footer">
          Made for curious minds · No streaks, no guilt, no productivity Olympics.
        </footer>
      </div>

      <div className={`toast ${toast ? "visible" : ""}`} role="status">
        {toast}
      </div>
    </main>
  );
}
