import { useRef, useState, useCallback, useEffect } from 'react';
import { analyze } from '../lib/api';

const DEBOUNCE_MS = 900; // wait this long after the professor pauses before calling the API
const MIN_WORDS = 6; // ignore tiny fragments ("okay", "so", "um yes")
const COOLDOWN_MS = 2500; // minimum gap between two API calls, even if speech is nonstop
const SAFETY_NET_MS = 12000; // fire anyway if buffered speech has been sitting unsent this long

/**
 * Replaces the old fixed-interval polling loop. Instead of waiting up to
 * 30 (then 7) seconds no matter what, this fires shortly after the
 * professor finishes a sentence — using the speech engine's own natural
 * pause detection (see useSpeechRecognition's onFinalSegment) — which is
 * what "no delay" actually looks like in practice.
 *
 * @param {(result: object|null) => void} onResult
 */
export function useAutoAnalysis(onResult) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const bufferRef = useRef('');
  const debounceTimerRef = useRef(null);
  const safetyTimerRef = useRef(null);
  const lastRunAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const pendingRerunRef = useRef(false);

  const runAnalysis = useCallback(async () => {
    const chunk = bufferRef.current.trim();
    bufferRef.current = '';
    clearTimeout(safetyTimerRef.current);

    if (!chunk || chunk.split(/\s+/).length < MIN_WORDS) {
      return;
    }

    if (inFlightRef.current) {
      // A call is already running — put this chunk back and let the
      // in-flight call's completion trigger a follow-up run.
      bufferRef.current = `${chunk} ${bufferRef.current}`.trim();
      pendingRerunRef.current = true;
      return;
    }

    inFlightRef.current = true;
    lastRunAtRef.current = Date.now();
    setIsAnalyzing(true);

    try {
      const result = await analyze(chunk);
      if (result && result.topic && result.confidence >= 0.4) {
        onResult(result);
      } else {
        onResult(null);
      }
    } catch (err) {
      console.error('Auto-analysis failed:', err);
      onResult(null);
    } finally {
      inFlightRef.current = false;
      setIsAnalyzing(false);
      if (pendingRerunRef.current) {
        pendingRerunRef.current = false;
        scheduleRun(0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onResult]);

  const scheduleRun = useCallback(
    (delay = DEBOUNCE_MS) => {
      clearTimeout(debounceTimerRef.current);
      const sinceLastRun = Date.now() - lastRunAtRef.current;
      const effectiveDelay = Math.max(delay, COOLDOWN_MS - sinceLastRun, 0);
      debounceTimerRef.current = setTimeout(runAnalysis, effectiveDelay);
    },
    [runAnalysis]
  );

  // Called by App.jsx every time a new finalized speech segment arrives.
  const pushSegment = useCallback(
    (segment) => {
      if (!segment) return;
      bufferRef.current = bufferRef.current ? `${bufferRef.current} ${segment}` : segment;
      scheduleRun(DEBOUNCE_MS);

      // Safety net: some browsers/inputs never fire isFinal for long
      // stretches. Make sure buffered speech is never silently stuck.
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = setTimeout(runAnalysis, SAFETY_NET_MS);
    },
    [runAnalysis, scheduleRun]
  );

  const triggerNow = useCallback(() => {
    scheduleRun(0);
  }, [scheduleRun]);

  // Call when the lecture is stopped/paused to drop any buffered-but-unsent
  // speech instead of firing an analysis for a session that just ended.
  const reset = useCallback(() => {
    clearTimeout(debounceTimerRef.current);
    clearTimeout(safetyTimerRef.current);
    bufferRef.current = '';
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(debounceTimerRef.current);
      clearTimeout(safetyTimerRef.current);
    };
  }, []);

  return { pushSegment, triggerNow, isAnalyzing, reset };
}
