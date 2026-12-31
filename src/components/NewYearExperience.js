"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  Send,
  Video,
  CheckCircle2,
  ArrowRight,
  Pause,
  Play,
  X,
  RotateCw,
} from "lucide-react";
import confetti from "canvas-confetti";
import { db } from "../lib/firebase";
import { doc, updateDoc } from "firebase/firestore";

// ─────────────────────────────────────────────────────────────────────────────
// 🎆 NEW YEAR 2027 EXPERIENCE — 100% Isolated & Unique Flow
// Scenes (Standard/VIP):
//   1. countdown-intro  (Tap to ring in 2027)
//   2. sky-lanterns     (5 free-floating lanterns across screen; closing reveals WELCOME -> TO -> 20 -> 27 -> 0 drops lower!)
//   3. rewind-lane      (Images of the past appear slowly one by one)
//   4. finale-letter    (Big seamless HAPPY NEW YEAR popup + confetti + Final Letter with stickers)
//   5. reaction-booth   (Video + text reply to creator's inbox)
// Free tier: flat-card (no countdown, no lanterns, no music, no reaction booth)
// ─────────────────────────────────────────────────────────────────────────────

const LANTERN_WISHES = (giftData) => [
  {
    id: 0,
    icon: "🥂",
    title: "2026 Highlight",
    subtitle: "Memory I",
    text:
      giftData?.reasons?.[0] ||
      "Every laugh, late night, and quiet win we shared in 2026 is a memory I will always treasure.",
  },
  {
    id: 1,
    icon: "✨",
    title: "2027 Blessing",
    subtitle: "Hope II",
    text:
      giftData?.reasons?.[1] ||
      "May 2027 bring you calm mornings, bold breakthroughs, and peace in everything you touch.",
  },
  {
    id: 2,
    icon: "🚀",
    title: "Big Wins Ahead",
    subtitle: "Dream III",
    text:
      giftData?.reasons?.[2] ||
      "Here is to watching every single goal you worked toward in 2026 unfold in 2027.",
  },
  {
    id: 3,
    icon: "🌟",
    title: "Health & Light",
    subtitle: "Wish IV",
    text: "May every room you walk into this year reflect back the warmth and kindness you give.",
  },
  {
    id: 4,
    icon: "🎆",
    title: "Into the New Year",
    subtitle: "Final Lantern",
    text: "365 brand-new pages waiting to be written — and I'm cheering for you on every single one.",
  },
];

// Free-floating paths across the entire viewport (not fixed in a circle/pentagon)
const FLOATING_PATHS = [
  { left: "14%", top: "28%", dx: [0, 48, -18, 22, 0], dy: [0, -34, 24, -18, 0], dur: 11 },
  { left: "74%", top: "24%", dx: [0, -52, 20, -28, 0], dy: [0, 32, -26, 18, 0], dur: 13 },
  { left: "22%", top: "68%", dx: [0, 56, -24, 34, 0], dy: [0, -40, 16, -24, 0], dur: 12 },
  { left: "78%", top: "64%", dx: [0, -46, 26, -18, 0], dy: [0, -30, 26, -16, 0], dur: 10.5 },
  { left: "48%", top: "48%", dx: [0, 38, -42, 16, 0], dy: [0, -36, 22, -28, 0], dur: 14 },
];

function GoldEmbers() {
  const [embers, setEmbers] = useState([]);

  useEffect(() => {
    setEmbers(
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        size: Math.random() * 2.6 + 0.8,
        duration: Math.random() * 4 + 3,
        delay: Math.random() * 3,
      }))
    );
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {embers.map((s) => (
        <motion.div
          key={s.id}
          className="absolute rounded-full bg-amber-200"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size }}
          animate={{ opacity: [0.1, 0.85, 0.1], y: [0, -14, 0] }}
          transition={{ duration: s.duration, delay: s.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

const SCENE_TRANSITION = { duration: 1.0, ease: [0.22, 1, 0.36, 1] };

export default function NewYearExperience({ giftData, actualGiftId, onStartAudio }) {
  const isFree = giftData?.tier === "free";

  const rawPhotoUrls = giftData?.photoUrls || [];
  const rawCaptions = giftData?.photoCaptions || [];
  const photoUrls = isFree ? rawPhotoUrls.slice(0, 1) : rawPhotoUrls;
  const photoCaptions = isFree ? rawCaptions.slice(0, 1) : rawCaptions;

  const recipient = giftData?.recipientName || "Friend";
  const creator = giftData?.creatorName || "Someone who appreciates you";

  // Scene machine — free tier never leaves flat-card
  const [scene, setScene] = useState(isFree ? "flat-card" : "countdown-intro");
  const [hasInteracted, setHasInteracted] = useState(false);

  // Countdown intro
  const [countdownStep, setCountdownStep] = useState(null);

  // Sky Lanterns & Word Reveal state
  const wishes = LANTERN_WISHES(giftData);
  const [litLanterns, setLitLanterns] = useState({ 0: false, 1: false, 2: false, 3: false, 4: false });
  const [activeLantern, setActiveLantern] = useState(null);
  // Count increments when a lantern modal is CLOSED: 1=WELCOME, 2=TO, 3=20, 4=27, 5=zero drops down!
  const [closedCount, setClosedCount] = useState(0);
  const [zeroDropped, setZeroDropped] = useState(false);

  // Slow One-by-One Past Memories state
  const [photoIdx, setPhotoIdx] = useState(0);
  const [isPhotoPaused, setIsPhotoPaused] = useState(false);

  // Finale + Letter state
  const [showLetterCard, setShowLetterCard] = useState(false);

  // Reaction Booth state
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideo, setRecordedVideo] = useState(null);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const autoStopTimerRef = useRef(null);

  useEffect(() => {
    if (!recordedVideo) {
      setRecordedVideoUrl(null);
      return;
    }
    const url = URL.createObjectURL(recordedVideo);
    setRecordedVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recordedVideo]);

  useEffect(() => {
    if (scene !== "reaction-booth" && streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, [scene]);

  // Auto-advance past photos slowly one by one in rewind-lane
  useEffect(() => {
    if (scene !== "rewind-lane" || isPhotoPaused || photoUrls.length === 0) return;

    const timer = setTimeout(() => {
      if (photoIdx < photoUrls.length - 1) {
        setPhotoIdx((prev) => prev + 1);
      } else {
        fireGoldFireworks();
        setScene("finale-letter");
      }
    }, 4500);

    return () => clearTimeout(timer);
  }, [scene, photoIdx, isPhotoPaused, photoUrls.length]);

  // Reveal Final Letter smoothly right after HAPPY NEW YEAR banner pops up
  useEffect(() => {
    if (scene !== "finale-letter") return;
    fireGoldFireworks();
    const t = setTimeout(() => setShowLetterCard(true), 1200);
    return () => clearTimeout(t);
  }, [scene]);

  const handleFirstInteraction = () => {
    if (hasInteracted) return;
    setHasInteracted(true);
    if (!isFree && onStartAudio) onStartAudio();

    const targetId = actualGiftId || giftData?.id;
    if (targetId && targetId !== "demo-gift" && targetId !== "draft") {
      try {
        const ref = doc(db, "gifts", targetId);
        updateDoc(ref, {
          lastOpened: new Date().toISOString(),
          firstOpenedAt: giftData?.firstOpenedAt || new Date().toISOString(),
        }).catch(console.warn);

        if (!giftData?.firstOpenedAt) {
          fetch("/api/notify-reaction", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ giftId: targetId, reactionType: "opened" }),
          }).catch(console.warn);
        }
      } catch (e) {
        console.warn("New Year open tracking error", e);
      }
    }
  };

  const fireGoldFireworks = () => {
    try {
      confetti({
        particleCount: 120,
        spread: 110,
        origin: { y: 0.5 },
        colors: ["#fde047", "#f59e0b", "#ec4899", "#ffffff"],
      });
      setTimeout(() => {
        confetti({ particleCount: 60, angle: 60, spread: 75, origin: { x: 0, y: 0.6 }, colors: ["#fde047", "#f59e0b"] });
        confetti({ particleCount: 60, angle: 120, spread: 75, origin: { x: 1, y: 0.6 }, colors: ["#fde047", "#ec4899"] });
      }, 280);
    } catch (e) {}
  };

  const handleStartCountdown = () => {
    if (countdownStep !== null) return;
    handleFirstInteraction();
    setCountdownStep(3);
    setTimeout(() => setCountdownStep(2), 750);
    setTimeout(() => setCountdownStep(1), 1500);
    setTimeout(() => {
      setCountdownStep("2027!");
      fireGoldFireworks();
    }, 2250);
    setTimeout(() => {
      setScene("sky-lanterns");
    }, 3550);
  };

  const handleLanternTap = (idx) => {
    setActiveLantern({ idx, wasNew: !litLanterns[idx] });
    if (!litLanterns[idx]) {
      setLitLanterns((prev) => ({ ...prev, [idx]: true }));
      try {
        confetti({
          particleCount: 45,
          spread: 70,
          origin: { y: 0.5 },
          colors: ["#fde047", "#f59e0b", "#ffffff"],
        });
      } catch (e) {}
    }
  };

  const handleCloseLanternModal = () => {
    if (!activeLantern) return;
    const wasNew = activeLantern.wasNew;
    setActiveLantern(null);

    if (wasNew) {
      setClosedCount((prev) => {
        const next = prev + 1;
        if (next === 5) {
          // 5th lantern closed: drop the '0' lower, then smoothly advance to past memories / finale
          setTimeout(() => setZeroDropped(true), 250);
          setTimeout(() => {
            if (photoUrls.length > 0) {
              setPhotoIdx(0);
              setScene("rewind-lane");
            } else {
              setScene("finale-letter");
            }
          }, 2100);
        }
        return next;
      });
    }
  };

  // Reaction Booth handlers (cross-browser + compressed <= 900KB)
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 360 } },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      recordedChunksRef.current = [];

      const candidateTypes = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
      const supportedMime =
        typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
          ? candidateTypes.find((t) => MediaRecorder.isTypeSupported(t))
          : "";
      const recorderOptions = {
        ...(supportedMime ? { mimeType: supportedMime } : {}),
        videoBitsPerSecond: 280000,
        audioBitsPerSecond: 64000,
      };
      const mr = new MediaRecorder(stream, recorderOptions);
      const outputType = mr.mimeType || supportedMime || "video/webm";
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        clearTimeout(autoStopTimerRef.current);
        setRecordedVideo(new Blob(recordedChunksRef.current, { type: outputType }));
      };
      mr.start(250);
      setIsRecording(true);

      autoStopTimerRef.current = setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          mediaRecorderRef.current.stop();
          setIsRecording(false);
          streamRef.current?.getTracks().forEach((t) => t.stop());
        }
      }, 12000);
    } catch (err) {
      console.warn("Camera error:", err);
      alert("Camera access was not permitted or is unavailable — you can type your 2027 reply below instead!");
    }
  };

  const stopRecording = () => {
    clearTimeout(autoStopTimerRef.current);
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    }
  };

  const handleSendReply = async () => {
    if (!replyText.trim() && !recordedVideo) {
      alert("Please record a video or write a 2027 message!");
      return;
    }
    setIsSendingReply(true);
    try {
      let videoContent = null;
      if (recordedVideo) {
        const reader = new FileReader();
        videoContent = await new Promise((res, rej) => {
          reader.onloadend = () => res(reader.result);
          reader.onerror = rej;
          reader.readAsDataURL(recordedVideo);
        });
        if (videoContent && videoContent.length > 900000) {
          alert("That video clip is a little too large to send. Please record a shorter clip (under 10 seconds) or send a text message!");
          setIsSendingReply(false);
          return;
        }
      }
      const targetId = actualGiftId || giftData?.id;
      if (targetId && targetId !== "demo-gift" && targetId !== "draft") {
        const ref = doc(db, "gifts", targetId);
        await updateDoc(ref, {
          response: {
            type: recordedVideo ? "video" : "text",
            content: videoContent || replyText.trim(),
            message: replyText.trim() || "",
            createdAt: new Date().toISOString(),
          },
        });
        await fetch("/api/notify-reaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ giftId: targetId, reactionType: recordedVideo ? "video" : "text" }),
        }).catch(console.warn);
      }
      setReplySent(true);
      fireGoldFireworks();
    } catch (e) {
      console.error("New Year reaction error:", e);
      alert("Failed to send reaction: " + (e?.message || "Please try again."));
    } finally {
      setIsSendingReply(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // FREE TIER — Flat 2027 Greeting Card (No Countdown, No Lanterns, No Music, No Booth)
  // ══════════════════════════════════════════════════════════════════════════
  if (isFree) {
    return (
      <div
        className="relative w-full min-h-[92vh] flex flex-col items-center justify-center px-4 py-10 overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-black text-white"
        onClick={handleFirstInteraction}
      >
        <div className="relative z-10 w-full max-w-sm mx-auto rounded-3xl border border-amber-400/20 bg-slate-900/85 backdrop-blur-xl p-6 text-center space-y-5 shadow-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold">
            <span>🎆 Happy New Year 2027</span>
          </div>

          <h1 className="text-3xl font-serif italic font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-pink-300 bg-clip-text text-transparent">
            For {recipient}
          </h1>

          {photoUrls[0] && (
            <div className="mx-auto w-60 h-60 rounded-2xl overflow-hidden border border-amber-400/25 shadow-lg">
              <img src={photoUrls[0]} alt="2026 memory" className="w-full h-full object-cover" />
            </div>
          )}

          {giftData?.letter && (
            <p className="text-sm text-white/80 italic leading-relaxed whitespace-pre-line font-serif px-1">
              "{giftData.letter.substring(0, 350)}{giftData.letter.length > 350 ? "…" : ""}"
            </p>
          )}

          <p className="text-xs text-amber-300/80 font-medium pt-2 border-t border-white/10">
            — Cheers to 2027, {creator} 🥂
          </p>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // STANDARD / VIP TIER — 5-Scene Midnight-into-2027 Experience
  // ══════════════════════════════════════════════════════════════════════════
  const sceneProgressMap = {
    "countdown-intro": 20,
    "sky-lanterns": 45,
    "rewind-lane": 70,
    "finale-letter": 88,
    "reaction-booth": 100,
  };

  return (
    <div className="relative w-full min-h-[92vh] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-black text-white">
      {/* Seamless 2px Top Progress Hairline */}
      <div className="fixed top-0 left-0 right-0 h-0.5 bg-white/10 z-50 pointer-events-none">
        <motion.div
          className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-pink-500"
          initial={{ width: "20%" }}
          animate={{ width: `${sceneProgressMap[scene] || 20}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <GoldEmbers />

      <AnimatePresence mode="wait">
        {/* ── SCENE 1: 2026 → 2027 MIDNIGHT COUNTDOWN ─────────────────────── */}
        {scene === "countdown-intro" && (
          <motion.div
            key="countdown-intro"
            initial={{ opacity: 0, scale: 0.97, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 1.04, filter: "blur(12px)" }}
            transition={SCENE_TRANSITION}
            onClick={handleStartCountdown}
            className="relative z-10 w-full min-h-[92vh] flex flex-col items-center justify-center cursor-pointer select-none px-6 text-center"
          >
            <div className="absolute w-72 h-72 rounded-full bg-amber-500/15 blur-[90px] pointer-events-none" />

            <AnimatePresence mode="wait">
              {countdownStep === null ? (
                <motion.div
                  key="pre-countdown"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, filter: "blur(8px)" }}
                  transition={{ duration: 0.6 }}
                  className="flex flex-col items-center space-y-5"
                >
                  <div className="px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-mono tracking-widest uppercase">
                    2026 ➔ 2027
                  </div>
                  <div className="text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.65)]">🎆</div>
                  <h1 className="text-3xl sm:text-4xl font-serif italic font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-pink-300 bg-clip-text text-transparent">
                    For {recipient}
                  </h1>
                  <p className="text-xs text-white/60 max-w-xs">
                    {creator} sealed a New Year 2027 keepsake for you.
                  </p>
                  <motion.p
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 2.2, repeat: Infinity }}
                    className="pt-3 text-xs text-amber-300 tracking-widest uppercase font-semibold"
                  >
                    Tap anywhere to ring in 2027 ✨
                  </motion.p>
                </motion.div>
              ) : (
                <motion.div
                  key={`step-${countdownStep}`}
                  initial={{ opacity: 0, scale: 0.6, filter: "blur(10px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, scale: 1.35, filter: "blur(10px)" }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center"
                >
                  <span className="text-7xl sm:text-8xl font-black font-serif italic bg-gradient-to-b from-amber-200 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(251,191,36,0.75)]">
                    {countdownStep}
                  </span>
                  {countdownStep === "2027!" && (
                    <p className="mt-3 text-sm tracking-widest uppercase text-amber-200">
                      Happy New Year, {recipient} 🥂
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* ── SCENE 2: FREE-FLOATING SKY LANTERNS + WORD REVEAL ────────────── */}
        {scene === "sky-lanterns" && (
          <motion.div
            key="sky-lanterns"
            initial={{ opacity: 0, scale: 0.96, filter: "blur(10px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 1.03, filter: "blur(10px)" }}
            transition={SCENE_TRANSITION}
            className="relative z-10 w-full min-h-[92vh] flex flex-col items-center justify-between px-4 py-14 overflow-hidden"
          >
            {/* Progressive Word Reveal Banner: WELCOME -> TO -> 20 -> 27 (and the '0' drops lower on 5th!) */}
            <div className="relative z-20 text-center space-y-2 mt-4">
              <p className="text-[11px] uppercase tracking-widest text-amber-300/80 font-semibold">
                Tap each floating lantern ({closedCount} / 5)
              </p>

              <div className="min-h-[56px] flex items-center justify-center flex-wrap gap-3 text-2xl sm:text-4xl font-serif italic font-black tracking-wide">
                {closedCount >= 1 && (
                  <motion.span
                    initial={{ opacity: 0, y: -14, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.6 }}
                    className="bg-gradient-to-r from-amber-200 to-yellow-400 bg-clip-text text-transparent drop-shadow"
                  >
                    WELCOME
                  </motion.span>
                )}
                {closedCount >= 2 && (
                  <motion.span
                    initial={{ opacity: 0, y: -14, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.6 }}
                    className="text-pink-300 drop-shadow"
                  >
                    TO
                  </motion.span>
                )}
                {closedCount >= 3 && (
                  <motion.span
                    initial={{ opacity: 0, y: -14, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.6 }}
                    className="inline-flex items-baseline text-amber-300 drop-shadow"
                  >
                    <span>2</span>
                    <motion.span
                      animate={
                        zeroDropped
                          ? { y: 34, rotate: -14, opacity: 0.65, scale: 0.92 }
                          : { y: 0, rotate: 0, opacity: 1, scale: 1 }
                      }
                      transition={{ type: "spring", stiffness: 160, damping: 12 }}
                      className="inline-block"
                    >
                      0
                    </motion.span>
                  </motion.span>
                )}
                {closedCount >= 4 && (
                  <motion.span
                    initial={{ opacity: 0, y: -14, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.6 }}
                    className="bg-gradient-to-r from-yellow-300 via-amber-400 to-pink-400 bg-clip-text text-transparent drop-shadow"
                  >
                    27
                  </motion.span>
                )}
              </div>
            </div>

            {/* Free-Floating Lanterns Across the Entire Screen */}
            <div className="relative w-full max-w-2xl h-[56vh]">
              {wishes.map((w, idx) => {
                const path = FLOATING_PATHS[idx];
                const isLit = litLanterns[idx];
                return (
                  <motion.button
                    key={w.id}
                    type="button"
                    onClick={() => handleLanternTap(idx)}
                    style={{ left: path.left, top: path.top }}
                    animate={{
                      x: path.dx,
                      y: path.dy,
                      rotate: [-3, 3, -2, 2, -3],
                    }}
                    transition={{
                      duration: path.dur,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    whileTap={{ scale: 0.88 }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-16 h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer z-20 ${
                      isLit
                        ? "bg-gradient-to-b from-amber-300/95 via-orange-400/90 to-rose-500/85 border-amber-200 shadow-[0_0_32px_rgba(251,191,36,0.85)] text-slate-950"
                        : "bg-amber-500/10 border-amber-300/35 hover:border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.25)] text-amber-100 backdrop-blur-md"
                    }`}
                  >
                    <span className="text-2xl">{isLit ? w.icon : "🏮"}</span>
                    <span className="text-[10px] font-bold tracking-wider uppercase">
                      {isLit ? "Lit" : "Open"}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <p className="text-xs text-white/45 text-center z-20">
              {closedCount < 5
                ? "Catch and open each drifting lantern to unlock 2027 ✨"
                : "Stepping into our memories..."}
            </p>
          </motion.div>
        )}

        {/* ── SCENE 3: SLOW ONE-BY-ONE IMAGES OF THE PAST ──────────────────── */}
        {scene === "rewind-lane" && (
          <motion.div
            key="rewind-lane"
            initial={{ opacity: 0, scale: 0.96, filter: "blur(10px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 1.03, filter: "blur(10px)" }}
            transition={SCENE_TRANSITION}
            className="relative z-10 w-full min-h-[92vh] flex flex-col items-center justify-center px-4 py-10"
          >
            <div className="w-full max-w-sm text-center space-y-5">
              <div>
                <p className="text-xs uppercase tracking-widest text-amber-400 font-semibold mb-1">
                  Memories of the Past
                </p>
                <h2 className="text-2xl font-serif italic font-bold text-white">Looking Back at 2026 📸</h2>
              </div>

              {photoUrls.length > 0 && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`past-photo-${photoIdx}`}
                    initial={{ opacity: 0, scale: 0.92, filter: "blur(8px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
                    transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                    className="mx-auto w-68 bg-white p-3 pb-8 rounded-sm shadow-2xl"
                  >
                    <div className="w-full h-60 overflow-hidden rounded-sm bg-gray-200">
                      <img
                        src={photoUrls[photoIdx]}
                        alt={`Memory ${photoIdx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {photoCaptions[photoIdx] && (
                      <p className="mt-3 text-center text-xs text-gray-700 font-serif italic leading-snug">
                        {photoCaptions[photoIdx]}
                      </p>
                    )}
                  </motion.div>
                </AnimatePresence>
              )}

              <p className="text-xs text-white/50">
                Memory {photoIdx + 1} of {photoUrls.length}
              </p>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPhotoPaused((p) => !p)}
                  className="px-4 py-2 rounded-full bg-white/10 border border-white/20 text-xs font-semibold flex items-center gap-1.5 hover:bg-white/20 transition-all"
                >
                  {isPhotoPaused ? <><Play className="w-3.5 h-3.5" /> Resume</> : <><Pause className="w-3.5 h-3.5" /> Pause</>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (photoIdx < photoUrls.length - 1) {
                      setPhotoIdx((p) => p + 1);
                    } else {
                      setScene("finale-letter");
                    }
                  }}
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg hover:opacity-95 transition-all"
                >
                  {photoIdx < photoUrls.length - 1 ? "Next Photo" : "Enter 2027"} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── SCENE 4: BIG SEAMLESS HAPPY NEW YEAR + CONFETTI + FINAL LETTER ─ */}
        {scene === "finale-letter" && (
          <motion.div
            key="finale-letter"
            initial={{ opacity: 0, scale: 0.94, filter: "blur(12px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 1.03, filter: "blur(10px)" }}
            transition={SCENE_TRANSITION}
            className="relative z-10 w-full min-h-[92vh] flex flex-col items-center justify-center px-4 py-12"
          >
            <div className="w-full max-w-md text-center space-y-6">
              {/* Big Seamless HAPPY NEW YEAR Pop-up */}
              <motion.div
                initial={{ opacity: 0, scale: 0.72, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2"
              >
                <div className="text-4xl">🎆🥂🎆</div>
                <h1 className="text-4xl sm:text-5xl font-serif italic font-black tracking-tight bg-gradient-to-r from-amber-200 via-yellow-400 to-pink-400 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(251,191,36,0.55)]">
                  HAPPY NEW YEAR!
                </h1>
                <p className="text-xs uppercase tracking-[0.25em] text-amber-300/90 font-semibold">
                  Welcome to 2027, {recipient} ✨
                </p>
              </motion.div>

              {/* Final Letter unfolds seamlessly below */}
              <AnimatePresence>
                {showLetterCard && (
                  <motion.div
                    initial={{ opacity: 0, y: 28, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-5"
                  >
                    <div className="relative mx-auto w-full max-w-sm bg-gradient-to-br from-amber-50 to-rose-50 rounded-2xl p-6 shadow-2xl border-2 border-amber-300/70 text-left">
                      {/* Lively 2027 Stickers */}
                      <motion.span animate={{ rotate: [-8, 8, -8], y: [0, -3, 0] }} transition={{ duration: 3, repeat: Infinity }} className="absolute -top-4 -left-3 text-3xl select-none pointer-events-none">🎆</motion.span>
                      <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 2.5, repeat: Infinity }} className="absolute -top-4 -right-3 text-2xl select-none pointer-events-none">✨</motion.span>
                      <motion.span animate={{ y: [0, -4, 0] }} transition={{ duration: 3.2, repeat: Infinity }} className="absolute -bottom-3 -left-3 text-2xl select-none pointer-events-none">🥂</motion.span>
                      <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 2.8, repeat: Infinity }} className="absolute -bottom-3 -right-3 text-2xl select-none pointer-events-none">🚀</motion.span>

                      <p className="text-xs text-amber-600 uppercase tracking-widest font-bold mb-3 text-center">
                        A Final Note for 2027
                      </p>
                      <p className="text-gray-800 text-sm font-serif italic leading-relaxed whitespace-pre-line">
                        {giftData?.letter || `Dear ${recipient},\n\nWishing you a joyful, peaceful, and unforgettable 2027!`}
                      </p>
                      <div className="mt-4 pt-3 border-t border-amber-200 flex items-center justify-between">
                        <span className="text-xs bg-amber-100 text-amber-700 px-2.5 py-0.5 rounded-full font-semibold">
                          2027 Edition 🎆
                        </span>
                        <p className="text-right text-xs text-amber-700 font-serif italic">— {creator} 🥂</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setScene("reaction-booth")}
                      className="mx-auto px-8 py-3 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-xl hover:opacity-95 active:scale-95 transition-all"
                    >
                      Record Your 2027 Reaction <Video className="w-4 h-4" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* ── SCENE 5: NEW YEAR REACTION BOOTH ─────────────────────────────── */}
        {scene === "reaction-booth" && (
          <motion.div
            key="reaction-booth"
            initial={{ opacity: 0, scale: 0.96, filter: "blur(10px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(10px)" }}
            transition={SCENE_TRANSITION}
            className="relative z-10 w-full min-h-[92vh] flex flex-col items-center justify-center px-4 py-10"
          >
            <div className="w-full max-w-sm text-center space-y-5">
              <div>
                <p className="text-xs uppercase tracking-widest text-amber-400 font-semibold mb-1">2027 Reaction Booth</p>
                <h2 className="text-2xl font-serif italic font-bold text-white">Send Your New Year Love 🎆</h2>
                <p className="text-xs text-white/50 mt-1">Goes straight to {creator}&apos;s inbox</p>
              </div>

              {replySent ? (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4 py-8">
                  <div className="w-16 h-16 bg-emerald-500/20 rounded-full border border-emerald-500/40 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white">2027 Love Sent! 🥂</h3>
                  <p className="text-sm text-white/60 leading-relaxed">
                    {creator} will see your reaction in their inbox. Happy New Year 2027!
                  </p>
                </motion.div>
              ) : (
                <>
                  <div className="mx-auto w-64 h-48 rounded-2xl overflow-hidden bg-black/50 border border-white/10 shadow-xl relative">
                    {recordedVideoUrl ? (
                      <video src={recordedVideoUrl} controls className="w-full h-full object-cover" />
                    ) : (
                      <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                    )}
                    {isRecording && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 bg-red-500/80 rounded-full px-2 py-1">
                        <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                        <span className="text-white text-[10px] font-bold">REC</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-3 flex-wrap">
                    {!recordedVideo ? (
                      <button
                        type="button"
                        onClick={isRecording ? stopRecording : startRecording}
                        className={`px-5 py-2.5 rounded-full font-semibold text-sm flex items-center gap-2 transition-all active:scale-95 ${
                          isRecording
                            ? "bg-red-600 hover:bg-red-700 text-white"
                            : "bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 font-bold"
                        }`}
                      >
                        {isRecording ? (
                          <><div className="w-3 h-3 rounded bg-white animate-pulse" /> Stop Recording</>
                        ) : (
                          <><Camera className="w-4 h-4" /> Start Recording</>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRecordedVideo(null)}
                        className="px-5 py-2.5 rounded-full font-semibold text-sm flex items-center gap-2 bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-all"
                      >
                        <RotateCw className="w-4 h-4" /> Re-record
                      </button>
                    )}
                  </div>

                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Write a 2027 message to ${creator}... 🎆`}
                    rows={3}
                    className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white text-sm placeholder:text-white/30 resize-none focus:outline-none focus:border-amber-400/50 transition-all"
                  />

                  <button
                    type="button"
                    onClick={handleSendReply}
                    disabled={isSendingReply || (!replyText.trim() && !recordedVideo)}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-xl hover:opacity-95 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSendingReply ? (
                      <><div className="w-4 h-4 border-2 border-slate-900/40 border-t-slate-900 rounded-full animate-spin" /> Sending...</>
                    ) : (
                      <><Send className="w-4 h-4" /> Send 2027 Reaction 🎆</>
                    )}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lantern Wish Modal — Closing reveals the next word (WELCOME -> TO -> 20 -> 27 -> 0 drops!) */}
      <AnimatePresence>
        {activeLantern !== null && scene === "sky-lanterns" && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 15 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-sm bg-gradient-to-br from-slate-900 via-indigo-950 to-black border border-amber-400/25 rounded-3xl p-6 text-white shadow-2xl text-center space-y-4"
            >
              <button
                type="button"
                onClick={handleCloseLanternModal}
                className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="text-5xl">{wishes[activeLantern.idx].icon}</div>
              <p className="text-xs uppercase tracking-widest text-amber-400 font-semibold">
                {wishes[activeLantern.idx].subtitle}
              </p>
              <h3 className="text-xl font-serif font-bold text-white">{wishes[activeLantern.idx].title}</h3>
              <p className="text-sm text-white/85 leading-relaxed italic">"{wishes[activeLantern.idx].text}"</p>
              <button
                type="button"
                onClick={handleCloseLanternModal}
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 font-bold text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all"
              >
                Release Lantern ✨
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
