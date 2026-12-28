
import type { Video } from "../types/types";

export default function VideoCard({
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