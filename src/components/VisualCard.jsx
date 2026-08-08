import React, { useState, useEffect } from 'react';

// How often to rotate to the next fallback photo when we don't have a
// single purpose-made Gemini image but do have a handful of real stock
// photos to cycle through instead.
const STOCK_ROTATE_MS = 2800;

export default function VisualCard({ data, isAnalyzing }) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);

  const stockImages = Array.isArray(data?.images) ? data.images : null;

  // New topic (or a fresh single Gemini image) — reset back to frame 0.
  useEffect(() => {
    setImgIndex(0);
    setImageLoaded(false);
  }, [data?.topic, data?.image]);

  // Rotate through the live-fetched stock photos every couple of seconds
  // so the card keeps feeling "live" even without a bespoke Gemini image.
  useEffect(() => {
    if (!stockImages || stockImages.length < 2) return undefined;
    const interval = setInterval(() => {
      setImageLoaded(false);
      setImgIndex((i) => (i + 1) % stockImages.length);
    }, STOCK_ROTATE_MS);
    return () => clearInterval(interval);
  }, [stockImages]);

  // Nothing to show yet and nothing in flight — parent renders the empty slate instead.
  if (!data && !isAnalyzing) return null;

  // Loading skeleton: shown the instant a topic is being analyzed, well
  // before the image is ready, so the wait never feels dead or delayed.
  if (!data || !data.topic || data.confidence < 0.4) {
    if (!isAnalyzing) return null;
    return (
      <div className="visual-card slide-in">
        <div className="card-chalk-border skeleton">
          <div className="skeleton-badge shimmer" />
          <div className="skeleton-title shimmer" />
          <div className="skeleton-image shimmer" />
          <div className="skeleton-line shimmer" />
          <div className="skeleton-line shimmer short" />
        </div>
        <VisualCardStyles />
      </div>
    );
  }

  const currentImage = stockImages && stockImages.length ? stockImages[imgIndex] : data.image;
  const hasImage = !!currentImage;
  const isStock = data.imageSource === 'stock';
  const showOfflineHint = !hasImage && data.offline;
  const showErrorHint = !hasImage && !data.offline && data.imageError;

  return (
    <div className="visual-card slide-in">
      <div className="card-chalk-border">
        <div className="topic-header">
          <span className="live-badge">Topic Spotted</span>
          <h2 className="topic-title">{data.topic}</h2>
        </div>

        {hasImage ? (
          <div className="image-frame">
            {!imageLoaded && <div className="image-placeholder shimmer" />}
            <img
              key={currentImage}
              src={currentImage}
              alt={data.topic}
              className={`generated-image ${imageLoaded ? 'loaded' : ''}`}
              onLoad={() => setImageLoaded(true)}
              onError={(e) => {
                // If a rotated stock photo 404s, just skip to the next one
                // instead of leaving a broken image on screen.
                if (stockImages && stockImages.length > 1) {
                  setImgIndex((i) => (i + 1) % stockImages.length);
                } else {
                  e.target.style.display = 'none';
                }
              }}
            />
            <span className="ai-tag">{isStock ? '🔎 Live photo' : '✨ Gemini generated'}</span>
          </div>
        ) : showOfflineHint ? (
          <div className="hint-box">
            Add a <code>GEMINI_API_KEY</code> to see real AI-generated illustrations here.
          </div>
        ) : showErrorHint ? (
          <div className="hint-box error">Image generation hit a snag — the fact below is still live.</div>
        ) : (
          isAnalyzing && <div className="image-placeholder shimmer" />
        )}

        <div className="fact-box">
          <h4 className="fact-title">Did You Know?</h4>
          <p className="fact-text">{data.fun_fact}</p>
        </div>
      </div>

      <VisualCardStyles />
    </div>
  );
}

function VisualCardStyles() {
  return (
    <style>{`
        .visual-card {
          margin-bottom: 2.5rem;
          animation: slideInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .card-chalk-border {
          background: linear-gradient(165deg, rgba(251, 249, 242, 0.05), rgba(251, 249, 242, 0.02));
          border: 3px solid var(--chalk);
          border-radius: 16px;
          padding: 1.5rem;
          position: relative;
          box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
        }

        .card-chalk-border::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: 13px;
          border: 1px dashed rgba(242, 239, 227, 0.15);
          pointer-events: none;
        }

        .topic-header {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          margin-bottom: 1.25rem;
        }

        .live-badge {
          font-family: var(--font-mono);
          font-size: 0.75rem;
          background-color: var(--marker);
          color: var(--paper);
          padding: 0.2rem 0.6rem;
          border-radius: 99px;
          text-transform: uppercase;
          font-weight: bold;
          letter-spacing: 0.05em;
          margin-bottom: 0.5rem;
        }

        .topic-title {
          color: var(--highlight);
          font-family: var(--font-display);
          font-size: 2rem;
          line-height: 1.2;
        }

        .image-frame {
          position: relative;
          width: 100%;
          min-height: 220px;
          max-height: 360px;
          overflow: hidden;
          border-radius: 12px;
          margin-bottom: 1.25rem;
          border: 1px solid rgba(242, 239, 227, 0.12);
          background: rgba(0, 0, 0, 0.2);
        }

        .generated-image {
          width: 100%;
          height: 100%;
          min-height: 220px;
          max-height: 360px;
          object-fit: cover;
          display: block;
          opacity: 0;
          transition: opacity 0.4s ease;
        }

        .generated-image.loaded {
          opacity: 1;
          position: relative;
          z-index: 1;
        }

        .ai-tag {
          position: absolute;
          bottom: 10px;
          right: 10px;
          font-family: var(--font-mono);
          font-size: 0.7rem;
          background-color: rgba(0, 0, 0, 0.55);
          color: var(--chalk);
          padding: 0.2rem 0.55rem;
          border-radius: 99px;
          letter-spacing: 0.02em;
          z-index: 2;
        }

        .image-placeholder {
          position: absolute;
          inset: 0;
          border-radius: 12px;
        }

        .skeleton .image-placeholder,
        .skeleton-image {
          position: relative;
          width: 100%;
          min-height: 220px;
          border-radius: 12px;
          margin-bottom: 1.25rem;
        }

        .hint-box {
          font-family: var(--font-body);
          font-size: 0.85rem;
          color: var(--slate);
          background: rgba(0, 0, 0, 0.15);
          border: 1px dashed rgba(242, 239, 227, 0.15);
          border-radius: 10px;
          padding: 1rem;
          text-align: center;
          margin-bottom: 1.25rem;
        }

        .hint-box code {
          font-family: var(--font-mono);
          color: var(--highlight);
        }

        .hint-box.error {
          border-color: rgba(217, 105, 79, 0.4);
          color: var(--marker);
        }

        .fact-box {
          background-color: rgba(251, 249, 242, 0.03);
          border-left: 4px solid var(--highlight);
          padding: 1rem;
          border-radius: 0 10px 10px 0;
          margin-top: 1rem;
        }

        .fact-title {
          font-family: var(--font-display);
          color: var(--chalk);
          font-size: 1.1rem;
          margin-bottom: 0.25rem;
        }

        .fact-text {
          font-family: var(--font-body);
          color: var(--chalk);
          font-size: 1rem;
          line-height: 1.5;
        }

        /* Skeleton loading state */
        .skeleton-badge {
          width: 110px;
          height: 20px;
          border-radius: 99px;
          margin: 0 auto 0.75rem;
        }

        .skeleton-title {
          width: 60%;
          height: 28px;
          border-radius: 6px;
          margin: 0 auto 1.25rem;
        }

        .skeleton-line {
          width: 100%;
          height: 14px;
          border-radius: 4px;
          margin-bottom: 0.6rem;
        }

        .skeleton-line.short {
          width: 60%;
        }

        .shimmer {
          background: linear-gradient(
            100deg,
            rgba(242, 239, 227, 0.06) 30%,
            rgba(242, 239, 227, 0.16) 50%,
            rgba(242, 239, 227, 0.06) 70%
          );
          background-size: 200% 100%;
          animation: shimmerMove 1.4s ease-in-out infinite;
        }

        @keyframes shimmerMove {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }

        @keyframes slideInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
  );
}
